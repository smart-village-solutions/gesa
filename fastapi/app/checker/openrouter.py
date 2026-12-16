"""OpenRouter client.

Plain REST over httpx - httpx is already a dependency for the fetcher, and this
keeps precise control over the two status codes the budget logic depends on:

    402  credits exhausted  -> NoCreditError, the run pauses and keeps its queue
    429  rate limited       -> retried with backoff, never a stop

OpenRouter returns real spend in ``usage.cost`` on every response, so the run's
budget is tracked against money actually charged rather than an estimate.
"""

import json
import random
import time
from dataclasses import dataclass
from typing import Optional

import httpx

from checker.settings import (
    OPENROUTER_API_KEY,
    OPENROUTER_BASE_URL,
    PLATFORM_URL,
)
from dependencies import execute_query


class LLMError(Exception):
    """Generic, non-fatal failure of a single call.

    ``response`` is set when the failure happened *after* OpenRouter answered
    with a 200 and therefore billed us - a truncated or empty answer. The caller
    must still charge it to the budget, so the parsed response travels with the
    exception instead of being lost.
    """

    def __init__(self, message: str, response=None):
        super().__init__(message)
        self.response = response


class NoCreditError(LLMError):
    """HTTP 402 - the key is out of credit. The run must pause, not fail."""


class RateLimitError(LLMError):
    """HTTP 429 that survived all retries."""


class NotConfiguredError(LLMError):
    """No API key set."""


class TruncatedError(LLMError):
    """The model ran out of output budget before finishing its answer.

    Reasoning models spend output tokens on thinking first, so a cap that looks
    generous for the JSON alone can be consumed entirely before any content is
    emitted - which surfaces as empty content or a JSON string cut in half.
    """


@dataclass
class LLMResponse:
    content: str
    model: str
    provider: Optional[str]
    generation_id: Optional[str]
    prompt_tokens: int
    completion_tokens: int
    cached_tokens: int
    total_tokens: int
    cost_usd: float
    finish_reason: Optional[str] = None
    reasoning_tokens: int = 0

    def json(self) -> dict:
        """Parse the content as JSON.

        Never string-match the raw content - some models wrap JSON in a fenced
        block even under a strict schema.
        """
        text = self.content.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1] if "\n" in text else text
            if text.rstrip().endswith("```"):
                text = text.rstrip()[:-3]
        return json.loads(text)


def _headers() -> dict:
    if not OPENROUTER_API_KEY:
        raise NotConfiguredError("OPENROUTER_API_KEY is not set")
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }
    # Optional attribution headers used by OpenRouter's dashboard.
    if PLATFORM_URL:
        headers["HTTP-Referer"] = PLATFORM_URL
    headers["X-Title"] = "GESA Datenpruefung"
    return headers


def get_credits() -> dict:
    """Remaining credit on the key, for the pre-flight check.

    Returns {"limit": float|None, "limit_remaining": float|None, "usage": float}.
    A key with no spending limit reports ``limit_remaining = None``, which the
    caller must read as "unlimited", not as "zero".
    """
    with httpx.Client(timeout=20) as client:
        response = client.get(f"{OPENROUTER_BASE_URL}/key", headers=_headers())
    if response.status_code == 401:
        raise NotConfiguredError("OpenRouter rejected the API key (401)")
    response.raise_for_status()
    data = response.json().get("data", {})
    return {
        "limit": data.get("limit"),
        "limit_remaining": data.get("limit_remaining"),
        "usage": data.get("usage", 0),
        "is_free_tier": data.get("is_free_tier"),
    }


def complete(
    model: str,
    messages: list,
    json_schema: Optional[dict] = None,
    max_tokens: int = 32000,
    temperature: float = 0,
    reasoning_effort: Optional[str] = None,
    provider_sort: Optional[str] = "price",
    timeout: float = 180.0,
    max_retries: int = 4,
) -> LLMResponse:
    """One chat completion.

    When ``json_schema`` is given we also send ``provider.require_parameters``
    so OpenRouter only routes to endpoints that actually support structured
    outputs - without it the same model name can silently land on a provider
    that rejects ``response_format`` and the call fails intermittently.
    """
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        # Providers behind one model differ enormously: measured 11 s to 143 s
        # for the same prompt, and a ~2x spread in output price ($2.85 to $5.43
        # per MTok). Sorting removes that lottery in whichever direction the
        # operator cares about; "" restores OpenRouter's own load balancing.
        "provider": {},
    }
    if provider_sort:
        payload["provider"]["sort"] = provider_sort
    if reasoning_effort:
        payload["reasoning"] = {"effort": reasoning_effort}
    if json_schema is not None:
        payload["response_format"] = {
            "type": "json_schema",
            "json_schema": {
                "name": json_schema.get("name", "result"),
                "strict": True,
                "schema": json_schema["schema"],
            },
        }
        payload["provider"]["require_parameters"] = True

    last_error = None
    for attempt in range(max_retries):
        try:
            with httpx.Client(timeout=timeout) as client:
                response = client.post(
                    f"{OPENROUTER_BASE_URL}/chat/completions",
                    headers=_headers(),
                    json=payload,
                )
        except httpx.HTTPError as exc:
            last_error = LLMError(f"transport: {type(exc).__name__}")
            _sleep_backoff(attempt)
            continue

        if response.status_code == 402:
            raise NoCreditError(_error_message(response) or "OpenRouter: out of credit (402)")

        if response.status_code == 429:
            last_error = RateLimitError(_error_message(response) or "rate limited")
            retry_after = response.headers.get("retry-after")
            if retry_after:
                try:
                    time.sleep(min(float(retry_after), 60))
                    continue
                except ValueError:
                    pass
            _sleep_backoff(attempt)
            continue

        if response.status_code >= 500:
            last_error = LLMError(f"upstream {response.status_code}")
            _sleep_backoff(attempt)
            continue

        if response.status_code >= 400:
            # 4xx other than 402/429 are our fault (bad schema, unknown model) -
            # retrying cannot help.
            raise LLMError(f"{response.status_code}: {_error_message(response)}")

        parsed = _parse(response.json(), model)
        # Both failures below are billed: the request reached the provider and
        # produced output tokens. They carry the parsed response so the caller
        # can record_usage() it before giving up.
        if parsed.finish_reason == "length":
            raise TruncatedError(
                "Antwort unvollständig: das Token-Limit wurde erreicht "
                f"({parsed.completion_tokens} Ausgabe-Token, davon "
                f"{parsed.reasoning_tokens} fürs Nachdenken). "
                "Bitte 'max_output_tokens' in den Einstellungen erhöhen.",
                response=parsed,
            )
        if not parsed.content.strip():
            raise LLMError(
                "Das Modell hat eine leere Antwort geliefert "
                f"(finish_reason={parsed.finish_reason!r}, "
                f"{parsed.completion_tokens} Ausgabe-Token).",
                response=parsed,
            )
        return parsed

    raise last_error or LLMError("request failed")


def _sleep_backoff(attempt: int) -> None:
    time.sleep(min(2 ** attempt + random.random(), 30))


def _error_message(response: httpx.Response) -> str:
    try:
        return str(response.json().get("error", {}).get("message", ""))[:400]
    except Exception:
        return response.text[:400]


def _parse(data: dict, requested_model: str) -> LLMResponse:
    choices = data.get("choices") or []
    message = (choices[0].get("message") or {}) if choices else {}
    usage = data.get("usage") or {}
    details = usage.get("prompt_tokens_details") or {}
    completion_details = usage.get("completion_tokens_details") or {}
    parsed = LLMResponse(
        finish_reason=choices[0].get("finish_reason") if choices else None,
        reasoning_tokens=completion_details.get("reasoning_tokens") or 0,
        content=message.get("content") or "",
        model=data.get("model") or requested_model,
        provider=data.get("provider"),
        generation_id=data.get("id"),
        prompt_tokens=usage.get("prompt_tokens") or 0,
        completion_tokens=usage.get("completion_tokens") or 0,
        cached_tokens=details.get("cached_tokens") or 0,
        total_tokens=usage.get("total_tokens") or 0,
        cost_usd=float(usage.get("cost") or 0.0),
    )
    if not choices:
        # A 200 with no choices was still billed, so hand the (empty) response
        # to the caller rather than dropping the cost on the floor.
        raise LLMError(f"no choices returned: {str(data)[:300]}", response=parsed)
    return parsed


def record_usage(response: LLMResponse, stage: str, run_id=None, offer_id=None) -> None:
    """Persist one call's tokens and real cost, and charge it to the run.

    The run's budget is bumped here rather than after a successful parse, so a
    call that is billed but whose answer we cannot use still counts against the
    cap. Otherwise repeated failures could quietly overspend it.
    """
    execute_query(
        """INSERT INTO app_ai_usage
             (run_id, offer_id, stage, model, provider, generation_id,
              prompt_tokens, completion_tokens, cached_tokens, total_tokens,
              cost_usd, created_at)
           VALUES (:run_id, :offer_id, :stage, :model, :provider, :generation_id,
                   :prompt_tokens, :completion_tokens, :cached_tokens, :total_tokens,
                   :cost_usd, NOW());""",
        {
            "run_id": run_id,
            "offer_id": offer_id,
            "stage": stage,
            "model": response.model,
            "provider": response.provider,
            "generation_id": response.generation_id,
            "prompt_tokens": response.prompt_tokens,
            "completion_tokens": response.completion_tokens,
            "cached_tokens": response.cached_tokens,
            "total_tokens": response.total_tokens,
            "cost_usd": response.cost_usd,
        },
        has_results=False,
    )
    if run_id is not None and response.cost_usd:
        execute_query(
            "UPDATE app_check_run SET spent_usd = spent_usd + :amount WHERE id = :id;",
            {"amount": response.cost_usd, "id": run_id},
            has_results=False,
        )


def month_to_date_spend() -> float:
    rows = execute_query(
        """SELECT COALESCE(SUM(cost_usd), 0) AS spend FROM app_ai_usage
           WHERE created_at >= date_trunc('month', NOW());""",
        has_results=True,
    )
    return float(rows[0]["spend"]) if rows else 0.0
