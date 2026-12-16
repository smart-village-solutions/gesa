"""Configuration for the data checker.

Values live in the app_ai_setting table so the model can be swapped from the
admin UI without a deploy. Secrets stay in the environment.
"""

import os

from dependencies import execute_query

# Secrets / infrastructure - environment only, never the database.
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_BASE_URL = os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
PLATFORM_URL = os.environ.get("PLATFORM_URL", "")

# Identify the crawler so site operators can see who we are and get in touch.
USER_AGENT = os.environ.get(
    "CHECKER_USER_AGENT",
    "GESA-Datenpruefung/1.0 (+https://www.gesa-havelland.de; info@gesa-havelland.de)",
)

# Politeness / fetching
FETCH_TIMEOUT = float(os.environ.get("CHECKER_FETCH_TIMEOUT", "20"))
FETCH_MAX_BYTES = int(os.environ.get("CHECKER_FETCH_MAX_BYTES", "2000000"))
PER_DOMAIN_DELAY = float(os.environ.get("CHECKER_PER_DOMAIN_DELAY", "2.0"))
RESPECT_ROBOTS = os.environ.get("CHECKER_RESPECT_ROBOTS", "true").lower() != "false"

# Worker cadence
WORKER_POLL = float(os.environ.get("CHECK_WORKER_POLL", "10"))

DEFAULTS = {
    # Sensible starting point, changed from the admin UI. The two prices are
    # only used for the pre-run estimate; actual spend always comes from
    # OpenRouter's reported usage.cost, so a stale price here cannot overspend.
    "model": "deepseek/deepseek-v4-pro-0813",
    "price_input_per_mtok": "0.58",
    "price_output_per_mtok": "1.74",
    "monthly_budget_usd": "50",
    "default_run_budget_usd": "25",
    "min_confidence": "0.75",
    # Measured over real Stage 1 calls, not guessed: a reasoning model spends
    # most of its output budget thinking before it emits the JSON, so the
    # output figure is several times what the answer alone would suggest.
    "est_input_tokens_per_offer": "2100",
    "est_output_tokens_per_offer": "4300",
    # Reasoning models spend output tokens on thinking before emitting the JSON,
    # so this has to cover both. Measured ~4,100 output tokens per offer on
    # deepseek-v4-pro; 32k leaves generous headroom while still bounding a
    # runaway. Capping lower caused real truncation failures.
    "max_output_tokens": "32000",
    # Empty = the model's own default. "low" makes reasoning models much faster
    # and cheaper, at some risk to precision - worth measuring before adopting.
    "reasoning_effort": "",
    # Which provider OpenRouter picks behind the chosen model:
    #   throughput = fastest, price = cheapest, latency = quickest to respond,
    #   "" = OpenRouter's default load balancing.
    # "price" by default: measured a ~2x spread in output price for the same
    # model ($2.85 to $5.43 per MTok), and the slowest part of a run is the
    # provider's own latency, which sorting by throughput did not reliably fix.
    # Wall clock is better bought with worker_concurrency below.
    "provider_sort": "price",
    # How many offers the check worker processes at once. Each one spends most
    # of its time waiting on the provider (measured ~68 s per offer, up to
    # ~200 s), so a small pool cuts a full pass from days to hours. Kept low on
    # purpose: the per-domain politeness delay still applies, and the run budget
    # can overshoot by at most this many offers' worth before the guard trips.
    "worker_concurrency": "3",
}


def get_settings() -> dict:
    """All checker settings, database values overriding the defaults."""
    values = dict(DEFAULTS)
    try:
        rows = execute_query("SELECT key, value FROM app_ai_setting;", has_results=True)
        for row in rows or []:
            if row["value"] is not None:
                values[row["key"]] = row["value"]
    except Exception as exc:  # table missing before migration - fall back
        print(f"[checker] Could not read app_ai_setting ({exc}); using defaults.")
    return values


def get_setting(key: str, default=None):
    return get_settings().get(key, DEFAULTS.get(key, default))


def set_setting(key: str, value: str) -> None:
    execute_query(
        """INSERT INTO app_ai_setting (key, value, updated_at)
           VALUES (:key, :value, NOW())
           ON CONFLICT (key) DO UPDATE SET value = :value, updated_at = NOW();""",
        {"key": key, "value": str(value)},
        has_results=False,
    )


def as_float(value, fallback: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return fallback
