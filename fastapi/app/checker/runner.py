"""Run orchestration: queue, budget guard, and per-offer processing.

A run is a queue of app_check_item rows. Every item carries its own status, so
an interrupted run resumes by picking up the rows still marked 'pending' and
never redoes - or re-pays for - work that already completed.

Nothing in here writes to app_offer. Findings land in app_field_flag and wait
for a human.
"""

import time
from decimal import Decimal

from checker import openrouter
from checker.fetcher import fetch
from checker.openrouter import NotConfiguredError
from checker.settings import as_float, get_settings
from checker.verify import verify_offer
from dependencies import execute_query

# HTTP statuses that mean "gone", as opposed to "temporarily unhappy".
HARD_DEAD_STATUSES = {404, 410}
# Statuses that mean "we were refused", NOT "the page is gone". Measured at ~5%
# of sources - small business sites with bot protection are alive and well, and
# reporting them as dead links would be a standing false positive that teaches
# reviewers to distrust the list.
BLOCKED_STATUSES = {401, 403, 429}
BLOCKED_ERRORS = {"robots_disallowed"}
# Transient failures get one immediate retry before they count against a source.
# The lower-case labels are the ones fetcher.fetch names itself; the CamelCase
# ones are httpx exception class names, which is what it records for every other
# transport failure. Without them a flaky connection skips the retry and two
# runs of read errors put a working link in front of a reviewer as "dead".
TRANSIENT_ERRORS = {
    "connect_timeout", "read_timeout", "connect_error",
    "ConnectError", "ConnectTimeout", "ReadTimeout", "ReadError",
    "WriteTimeout", "WriteError", "PoolTimeout", "RemoteProtocolError",
    "ProxyError", "NetworkError",
}
# A source must fail twice in a row before it is flagged, so one flaky moment
# does not put a working link in front of a reviewer.
FAILURES_BEFORE_FLAG = 2


class BudgetExceeded(Exception):
    """The run hit its own cap or the monthly ceiling."""


class Cancelled(Exception):
    """An admin asked the run to stop."""


class RunNotActive(Cancelled):
    """The run left 'running' by some other route: paused, deleted, finished.

    Distinct from Cancelled on purpose. Whatever moved the run out of 'running'
    already recorded why, so the worker must stop touching it and must NOT
    write a status of its own. Treating this as a cancellation would turn an
    admin's "Pausieren" into "Abgebrochen", which the UI cannot resume from.
    """


# ── Estimation ────────────────────────────────────────────────────────────────
def measured_cost_per_offer(limit: int = 200):
    """Average real spend per offer from past Stage 1 calls, or None.

    The configured prices only describe the provider OpenRouter happens to
    route to. With provider_sort = "throughput" that is frequently not the
    cheapest endpoint, so the estimate built from them can be a long way from
    what a run actually costs. Reporting what was really charged alongside the
    estimate makes that gap visible instead of surprising.
    """
    rows = execute_query(
        """SELECT AVG(cost_usd) AS avg_cost, COUNT(*) AS calls FROM (
               SELECT cost_usd FROM app_ai_usage
               WHERE stage = 'verify' AND cost_usd > 0
               ORDER BY id DESC LIMIT :limit
           ) recent;""",
        {"limit": limit},
        has_results=True,
    )
    if not rows or not rows[0]["calls"]:
        return None, 0
    return float(rows[0]["avg_cost"]), int(rows[0]["calls"])


def estimate_cost(offer_count: int, settings: dict = None) -> dict:
    """Pre-run estimate from the configured token assumptions and prices.

    Also reports the measured cost per offer, so a stale price setting shows up
    as a visible discrepancy rather than a silently wrong number.
    """
    settings = settings or get_settings()
    in_tokens = as_float(settings.get("est_input_tokens_per_offer"), 2100)
    out_tokens = as_float(settings.get("est_output_tokens_per_offer"), 4300)
    price_in = as_float(settings.get("price_input_per_mtok"), 0.58)
    price_out = as_float(settings.get("price_output_per_mtok"), 1.74)

    total_in = offer_count * in_tokens
    total_out = offer_count * out_tokens
    cost = (total_in * price_in + total_out * price_out) / 1_000_000

    measured_per_offer, sample_size = measured_cost_per_offer()
    return {
        "offer_count": offer_count,
        "input_tokens": int(total_in),
        "output_tokens": int(total_out),
        "estimated_cost_usd": round(cost, 4),
        "per_offer_usd": round(cost / offer_count, 6) if offer_count else 0,
        "model": settings.get("model"),
        "measured_per_offer_usd": round(measured_per_offer, 6) if measured_per_offer else None,
        "measured_cost_usd": (round(measured_per_offer * offer_count, 4)
                              if measured_per_offer else None),
        "measured_sample_size": sample_size,
    }


def preflight(run: dict) -> dict:
    """Check there is enough credit before a run starts.

    A key with no spending limit reports limit_remaining = None; that means
    unlimited, not zero.
    """
    settings = get_settings()
    result = {"ok": True, "warnings": [], "credits": None}

    monthly_cap = as_float(settings.get("monthly_budget_usd"), 0)
    spent_this_month = openrouter.month_to_date_spend()
    if monthly_cap and spent_this_month >= monthly_cap:
        result["ok"] = False
        result["warnings"].append(
            f"Monatsbudget bereits ausgeschöpft ({spent_this_month:.2f} / {monthly_cap:.2f} USD)."
        )

    try:
        credits = openrouter.get_credits()
        result["credits"] = credits
        remaining = credits.get("limit_remaining")
        estimate = float(run.get("est_cost_usd") or 0)
        if remaining is not None and estimate and remaining < estimate:
            result["ok"] = False
            result["warnings"].append(
                f"OpenRouter-Guthaben reicht nicht: {remaining:.2f} USD verfügbar, "
                f"{estimate:.2f} USD geschätzt."
            )
    except NotConfiguredError as exc:
        result["ok"] = False
        result["warnings"].append(str(exc))
    except Exception as exc:
        result["warnings"].append(f"Guthaben konnte nicht geprüft werden: {exc}")

    return result


# ── Budget guard ──────────────────────────────────────────────────────────────
def check_budget(run_id: int, billed: bool = True) -> dict:
    """Read the run's live status and spend. Raises if it must stop.

    ``billed`` is False for a link-only run. Such a run never calls the model,
    so neither its own cap nor the monthly ceiling can ever apply to it -
    enforcing them anyway would accept the run and then pause it as
    "Monatsbudget erreicht" without processing a single item, for the rest of
    the month. start_check_run skips preflight for the same reason.
    """
    rows = execute_query(
        "SELECT status, spent_usd, max_cost_usd FROM app_check_run WHERE id = :id;",
        {"id": run_id},
        has_results=True,
    )
    if not rows:
        raise RunNotActive("Lauf existiert nicht mehr.")
    run = rows[0]

    if run["status"] == "cancelling":
        raise Cancelled("Abbruch durch Administrator.")
    if run["status"] != "running":
        raise RunNotActive(f"Lauf ist nicht aktiv (Status: {run['status']}).")

    if not billed:
        return run

    spent = float(run["spent_usd"] or 0)
    cap = run["max_cost_usd"]
    if cap is not None and spent >= float(cap):
        raise BudgetExceeded(f"Budget des Laufs erreicht ({spent:.4f} USD).")

    settings = get_settings()
    monthly_cap = as_float(settings.get("monthly_budget_usd"), 0)
    if monthly_cap:
        month_spend = openrouter.month_to_date_spend()
        if month_spend >= monthly_cap:
            raise BudgetExceeded(
                f"Monatsbudget erreicht ({month_spend:.2f} / {monthly_cap:.2f} USD)."
            )
    return run


def set_run_status(run_id: int, status: str, error: str = None) -> None:
    execute_query(
        """UPDATE app_check_run
           SET status = :status,
               last_error = COALESCE(:error, last_error),
               finished_at = CASE WHEN :status IN ('done','cancelled','failed')
                                  THEN NOW() ELSE finished_at END
           WHERE id = :id;""",
        {"status": status, "error": error, "id": run_id},
        has_results=False,
    )


# ── Source fetching ───────────────────────────────────────────────────────────
def fetch_sources(sources: list) -> list:
    """Fetch every source, persisting status and hash. Returns pairs."""
    results = []
    for source in sources:
        if not source.get("url"):
            continue

        result = fetch(source["url"])
        if (not result.ok) and (result.error in TRANSIENT_ERRORS):
            time.sleep(3)
            result = fetch(source["url"])

        previous_hash = source.get("content_hash")
        if result.ok:
            # The content hash is deliberately NOT written here. It is committed
            # only once the offer has been processed successfully (see
            # commit_hashes). Otherwise a Stage 1 failure would leave the page
            # marked as "seen", and every later run would skip the offer as
            # unchanged - silently never verifying it.
            execute_query(
                """UPDATE app_offer_source
                   SET last_http_status = :status, last_fetch_error = NULL,
                       last_final_url = :final_url, last_fetched_at = NOW(),
                       content_chars = :chars, consecutive_failures = 0
                   WHERE id = :id;""",
                {
                    "status": result.http_status,
                    "final_url": result.final_url,
                    "chars": result.chars,
                    "id": source["id"],
                },
                has_results=False,
            )
        else:
            execute_query(
                """UPDATE app_offer_source
                   SET last_http_status = :status, last_fetch_error = :error,
                       last_fetched_at = NOW(),
                       consecutive_failures = consecutive_failures + 1
                   WHERE id = :id;""",
                {
                    "status": result.http_status,
                    "error": result.error,
                    "id": source["id"],
                },
                has_results=False,
            )

        results.append((source, result, previous_hash))
    return results


def record_ai_check(offer_id: int, run_id) -> None:
    """Note that the automated check looked at this offer.

    Deliberately a separate column from last_check: an AI pass is evidence of
    effort, not of human verification, and must never overwrite the record of
    when a person last looked at the offer.
    """
    execute_query(
        """UPDATE app_offer
           SET last_ai_check = NOW(), last_ai_check_run_id = :run_id
           WHERE id = :id;""",
        {"run_id": run_id, "id": offer_id},
        has_results=False,
    )


def record_ai_attempt(offer_id: int) -> None:
    """Note that the checker finished with this offer, whatever the outcome.

    This is the ordering key for "oldest first" runs. It is separate from
    last_ai_check on purpose: attempting an offer must move it out of the
    queue's way, but only verifying it may count as assurance.
    """
    execute_query(
        "UPDATE app_offer SET last_ai_attempt = NOW() WHERE id = :id;",
        {"id": offer_id},
        has_results=False,
    )


def commit_hashes(fetched: list) -> None:
    """Mark the fetched pages as seen.

    Called only once an offer has been handled successfully, so that a failure
    leaves the previous hash in place and the offer is retried next time rather
    than being skipped as unchanged.
    """
    for source, result, _previous_hash in fetched:
        if not result.ok or not result.content_hash:
            continue
        execute_query(
            """UPDATE app_offer_source
               SET content_hash = :hash, content_hash_at = NOW()
               WHERE id = :id;""",
            {"hash": result.content_hash, "id": source["id"]},
            has_results=False,
        )


def link_flags(fetched: list) -> list:
    """Stage 0 findings: dead links and off-domain redirects. No tokens spent."""
    flags = []
    for source, result, _previous_hash in fetched:
        failures = (source.get("consecutive_failures") or 0) + (0 if result.ok else 1)

        if not result.ok:
            blocked = (result.http_status in BLOCKED_STATUSES
                       or result.error in BLOCKED_ERRORS)
            if blocked:
                # Raised once (the supersede in save_flags keeps it to one open
                # flag per source) so the admin can disable it or check by hand.
                flags.append({
                    "field": "_source",
                    "verdict": "source_blocked",
                    "db_value": source["url"],
                    "found_value": "",
                    "evidence_quote": "",
                    "evidence_url": source["url"],
                    "source_id": source["id"],
                    "confidence": 0.5,
                    "reasoning": (
                        "Die Seite verweigert den automatischen Abruf "
                        f"({result.error or result.http_status}). Sie existiert "
                        "vermutlich weiterhin und muss manuell geprüft werden."
                    ),
                    "stage": "link",
                })
                continue

            hard_dead = result.http_status in HARD_DEAD_STATUSES
            if hard_dead or failures >= FAILURES_BEFORE_FLAG:
                flags.append({
                    "field": "_source",
                    "verdict": "source_dead",
                    "db_value": source["url"],
                    "found_value": "",
                    "evidence_quote": "",
                    "evidence_url": source["url"],
                    "source_id": source["id"],
                    "confidence": 0.99 if hard_dead else 0.8,
                    "reasoning": (
                        f"Quelle nicht erreichbar "
                        f"({result.error or result.http_status}), "
                        f"{failures}. Fehlversuch in Folge."
                    ),
                    "stage": "link",
                })
            continue

        if result.redirected_off_domain:
            flags.append({
                "field": "_source",
                "verdict": "source_moved",
                "db_value": source["url"],
                "found_value": result.final_url,
                "evidence_quote": "",
                "evidence_url": result.final_url,
                "source_id": source["id"],
                "confidence": 0.85,
                "reasoning": (
                    "Die Quelle leitet auf eine andere Domain weiter - oft ein "
                    "Hinweis auf Trägerwechsel oder Umbenennung."
                ),
                "stage": "link",
            })
        elif result.redirected_path:
            flags.append({
                "field": "_source",
                "verdict": "source_moved",
                "db_value": source["url"],
                "found_value": result.final_url,
                "evidence_quote": "",
                "evidence_url": result.final_url,
                "source_id": source["id"],
                "confidence": 0.6,
                "reasoning": (
                    "Die hinterlegte Unterseite existiert nicht mehr und wurde auf "
                    "eine andere Seite derselben Domain umgeleitet."
                ),
                "stage": "link",
            })
    return flags


def resolve_link_flags(offer_id: int, fetched: list, flags: list) -> int:
    """Close open link findings for sources that answered normally again.

    link_flags only reports a source that is failing right now, and save_flags
    only supersedes the flags it is about to replace - so a source_dead flag
    raised on a night the server was down stayed open forever once the site came
    back, and the reviewer kept seeing "Quelle nicht erreichbar" for a working
    link. A source that is flagged again in this very run keeps its new flag.
    """
    still_flagged = {flag.get("source_id") for flag in flags
                     if flag["field"] == "_source"}
    healthy = [source["id"] for source, result, _previous_hash in fetched
               if result.ok and source["id"] not in still_flagged]
    if not healthy:
        return 0
    rows = execute_query(
        """UPDATE app_field_flag
           SET status = 'resolved', resolved_at = NOW()
           WHERE offer_id = :offer_id AND field = '_source' AND status = 'open'
             AND source_id = ANY(:ids)
           RETURNING id;""",
        {"offer_id": offer_id, "ids": healthy},
        has_results=True,
    ) or []
    return len(rows)


def save_flags(offer_id: int, run_id: int, flags: list) -> int:
    """Insert flags, superseding any still-open flag for the same field.

    Without the supersede step a monthly run would stack five identical flags
    for the same unresolved problem.

    What counts as "the same" depends on the stage. A link finding is about one
    specific URL, so it only replaces a flag about that same source. A verify
    finding's source_id is an attribution guess - _locate_quote picks whichever
    page the model's quote happens to be found on, and falls back to the first
    source - so keying on it would let the same unresolved contradiction reappear
    every run under a different source_id instead of superseding its predecessor.
    """
    saved = 0
    for flag in flags:
        per_source = flag.get("stage") == "link"
        execute_query(
            f"""UPDATE app_field_flag SET status = 'superseded'
                WHERE offer_id = :offer_id AND field = :field AND status = 'open'
                  {"AND source_id IS NOT DISTINCT FROM :source_id" if per_source else ""};""",
            {"offer_id": offer_id, "field": flag["field"],
             **({"source_id": flag.get("source_id")} if per_source else {})},
            has_results=False,
        )
        execute_query(
            """INSERT INTO app_field_flag
                 (run_id, offer_id, source_id, field, verdict, db_value, found_value,
                  evidence_quote, evidence_url, confidence, reasoning, status, stage,
                  created_at)
               VALUES (:run_id, :offer_id, :source_id, :field, :verdict, :db_value,
                       :found_value, :evidence_quote, :evidence_url, :confidence,
                       :reasoning, 'open', :stage, NOW());""",
            {
                "run_id": run_id,
                "offer_id": offer_id,
                "source_id": flag.get("source_id"),
                "field": flag["field"],
                "verdict": flag["verdict"],
                "db_value": flag.get("db_value"),
                "found_value": flag.get("found_value"),
                "evidence_quote": flag.get("evidence_quote"),
                "evidence_url": flag.get("evidence_url"),
                "confidence": flag.get("confidence"),
                "reasoning": flag.get("reasoning"),
                "stage": flag.get("stage", "verify"),
            },
            has_results=False,
        )
        saved += 1
    return saved


# ── Per-item processing ───────────────────────────────────────────────────────
def process_item(run: dict, item: dict) -> None:
    """Process one offer. Raises BudgetExceeded / NoCreditError / Cancelled."""
    run_id = run["id"]
    offer_id = item["offer_id"]

    offer_rows = execute_query(
        "SELECT * FROM app_offer WHERE id = :id;", {"id": offer_id}, has_results=True
    )
    if not offer_rows:
        _finish_item(item["id"], run_id, "skipped", skip_reason="offer_deleted")
        return
    offer = offer_rows[0]

    sources = execute_query(
        """SELECT * FROM app_offer_source
           WHERE offer_id = :id AND url IS NOT NULL
           ORDER BY position, id;""",
        {"id": offer_id},
        has_results=True,
    ) or []

    if not sources:
        _finish_item(item["id"], run_id, "skipped", skip_reason="no_sources")
        return

    # ── Stage 0 (free) ────────────────────────────────────────────────────────
    fetched = fetch_sources(sources)
    ok_count = sum(1 for _s, r, _p in fetched if r.ok)
    summary = f"{ok_count}/{len(fetched)} erreichbar"

    flags = link_flags(fetched)

    changed = False
    for source, result, previous_hash in fetched:
        if result.ok and result.content_hash and result.content_hash != previous_hash:
            changed = True

    if run.get("mode") == "link_only":
        count = save_flags(offer_id, run_id, flags)
        resolve_link_flags(offer_id, fetched, flags)
        # Neither commit_hashes() nor record_ai_check() here. A link check says
        # the URL still resolves, not that the record matches what the page says:
        #   * last_ai_check drives the "KI geprüft" coverage tier, so writing it
        #     would report content verification that never happened;
        #   * content_hash means "this text has been verified", so storing it
        #     would make the next only_changed run skip the page as unchanged and
        #     the content would never be checked at all.
        _finish_item(item["id"], run_id, "done", http_summary=summary,
                     content_changed=changed, flags_count=count,
                     record_attempt=False)
        return

    # "Unchanged" only means something when at least one source answered. When
    # every source is dead nothing was fetched, so changed stays False, and
    # without the ok_count guard the offer would be recorded as AI-checked and
    # counted in the "KI geprüft" coverage tier on the strength of nothing at
    # all. It falls through to no_readable_text instead, which records nothing.
    if run.get("only_changed") and not changed and ok_count:
        count = save_flags(offer_id, run_id, flags)
        resolve_link_flags(offer_id, fetched, flags)
        # The sources are byte-for-byte what a previous run already verified, so
        # the offer counts as checked again - that is the whole point of the
        # change detection, and coverage should not decay just because we saved
        # the tokens.
        record_ai_check(offer_id, run_id)
        _finish_item(item["id"], run_id, "skipped", skip_reason="unchanged",
                     http_summary=summary, content_changed=False, flags_count=count)
        return

    readable = [(s, r) for s, r, _p in fetched if r.ok and r.text]
    if not readable:
        count = save_flags(offer_id, run_id, flags)
        resolve_link_flags(offer_id, fetched, flags)
        commit_hashes(fetched)
        _finish_item(item["id"], run_id, "skipped", skip_reason="no_readable_text",
                     http_summary=summary, content_changed=changed, flags_count=count)
        return

    # ── Stage 1 (billed) ──────────────────────────────────────────────────────
    check_budget(run_id)  # re-read status and spend immediately before spending

    model = run.get("model") or get_settings().get("model")
    # Spend is charged inside record_usage(), so a billed-but-unusable answer
    # still counts against the run's budget.
    verify_result, response = verify_offer(offer, readable, model=model, run_id=run_id)

    flags.extend(verify_result)
    count = save_flags(offer_id, run_id, flags)
    resolve_link_flags(offer_id, fetched, flags)
    commit_hashes(fetched)   # only now is the page genuinely "checked"
    record_ai_check(offer_id, run_id)
    _finish_item(item["id"], run_id, "done", http_summary=summary,
                 content_changed=changed, flags_count=count, cost=response.cost_usd)


# An item is "counted" once it reaches one of these.
TERMINAL_ITEM_STATUSES = ("done", "skipped", "failed")


def _finish_item(item_id, run_id, status, skip_reason=None, http_summary=None,
                 content_changed=None, flags_count=0, cost=0.0, error=None,
                 record_attempt=True) -> None:
    # "FROM app_check_item previous" reads the row as it was before this
    # statement, which is what lets us tell a first completion from a repeat.
    # An item released by a pause and processed again on resume must not be
    # counted twice, or the progress bar climbs past 100% and never comes back.
    rows = execute_query(
        """UPDATE app_check_item i
           SET status = :status, skip_reason = :skip_reason, http_summary = :http_summary,
               content_changed = :content_changed, flags_count = :flags_count,
               cost_usd = :cost, error = :error, processed_at = NOW()
           FROM app_check_item previous
           WHERE previous.id = i.id AND i.id = :id
           RETURNING previous.status AS previous_status,
                     previous.flags_count AS previous_flags,
                     i.offer_id AS offer_id;""",
        {
            "status": status, "skip_reason": skip_reason, "http_summary": http_summary,
            "content_changed": content_changed, "flags_count": flags_count,
            "cost": Decimal(str(round(cost, 6))), "error": error, "id": item_id,
        },
        has_results=True,
    )
    if not rows:
        return

    previous = rows[0]

    # Scheduling only. Recorded for every outcome of a content check, including
    # skips and failures, so an offer whose source can never be read cannot sit
    # at the head of the queue and make every bounded run re-fetch the same
    # pages. Deliberately not last_ai_check: that one means "content was
    # verified" and feeds the coverage tier, which a skip must never inflate.
    #
    # A link_only run passes record_attempt=False. It is free and meant to be
    # run over everything at once, so letting it advance this pointer would
    # spend the turn of a billed content check that never happened.
    if record_attempt:
        record_ai_attempt(previous["offer_id"])

    already_counted = previous["previous_status"] in TERMINAL_ITEM_STATUSES
    was_flagged = already_counted and (previous["previous_flags"] or 0) > 0
    was_failed = previous["previous_status"] == "failed"

    # Deltas rather than absolute counts, so concurrent items cannot overwrite
    # each other's progress with a stale total.
    execute_query(
        """UPDATE app_check_run
           SET processed_items = processed_items + :processed_delta,
               flagged_items = flagged_items + :flagged_delta,
               failed_items = failed_items + :failed_delta
           WHERE id = :run_id;""",
        {
            "processed_delta": 0 if already_counted else 1,
            "flagged_delta": (1 if flags_count > 0 else 0) - (1 if was_flagged else 0),
            "failed_delta": (1 if status == "failed" else 0) - (1 if was_failed else 0),
            "run_id": run_id,
        },
        has_results=False,
    )


def fail_item(item_id, run_id, message: str, record_attempt=True) -> None:
    _finish_item(item_id, run_id, "failed", error=str(message)[:500],
                 record_attempt=record_attempt)
