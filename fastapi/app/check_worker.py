"""Background worker for automated data checks.

Mirrors email_worker.py: polls the database for runs with status = 'running'
and works through their pending items, a few at a time (worker_concurrency).

Run as a standalone process:
    python check_worker.py

Stopping behaviour - the whole point of the design:
    * admin sets status to 'cancelling'  -> stops between items, queue kept
    * run or monthly budget reached      -> status 'paused_budget', queue kept
    * OpenRouter returns 402 (no credit) -> status 'paused_no_credit', queue kept
    * one offer errors                   -> that item is marked failed, run continues

In every pause case the pending items stay pending, so resuming continues
exactly where it stopped and never pays twice for the same offer.

Environment variables (same .env as FastAPI):
    POSTGRES_*            database connection
    OPENROUTER_API_KEY    required for the billed stage
    CHECK_WORKER_POLL     seconds between poll cycles when idle (default 10)
    CHECKER_*             fetching politeness, see checker/settings.py

How many offers run at once is the "worker_concurrency" setting in the admin UI,
not an environment variable, so it can be tuned without a redeploy.
"""

import sys
import time
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

from checker.openrouter import LLMError, NoCreditError, NotConfiguredError
from checker.runner import (
    BudgetExceeded,
    Cancelled,
    RunNotActive,
    check_budget,
    fail_item,
    process_item,
    set_run_status,
)
from checker.settings import WORKER_POLL, as_float, get_setting
from dependencies import execute_query


def claim_next_item(run_id: int):
    """Take the next pending item.

    SKIP LOCKED keeps this correct if a second worker is ever started; the row
    is claimed atomically so two workers cannot bill for the same offer.
    """
    rows = execute_query(
        """UPDATE app_check_item
           SET status = 'processing'
           WHERE id = (
               SELECT id FROM app_check_item
               WHERE run_id = :run_id AND status = 'pending'
               ORDER BY id
               FOR UPDATE SKIP LOCKED
               LIMIT 1
           )
           RETURNING id, run_id, offer_id;""",
        {"run_id": run_id},
        has_results=True,
    )
    return rows[0] if rows else None


def release_item(item_id: int) -> None:
    """Put a claimed item back on the queue (used when a run pauses)."""
    execute_query(
        "UPDATE app_check_item SET status = 'pending' WHERE id = :id AND status = 'processing';",
        {"id": item_id},
        has_results=False,
    )


# Terminal conditions, in the order they win if several happen at once. A run
# that is out of credit and over budget is reported as out of credit, because
# that is the one the admin has to act on.
# "detached" is last because it is the weakest signal, and it is the one state
# the worker never writes: the run already has a status somebody else set.
_STOP_PRIORITY = ("failed", "paused_no_credit", "paused_budget", "cancelled", "detached")


def _stop_state_for(exc) -> str:
    if isinstance(exc, NoCreditError):
        return "paused_no_credit"
    if isinstance(exc, NotConfiguredError):
        return "failed"
    if isinstance(exc, BudgetExceeded):
        return "paused_budget"
    if isinstance(exc, RunNotActive):
        return "detached"
    return "cancelled"


def process_run(run: dict) -> int:
    """Work through a run's queue, several offers at a time.

    Almost all of an offer's wall clock is spent waiting for the provider
    (measured ~68 s per offer, with a long tail past 200 s), so processing them
    one at a time makes a full pass take days. A small pool cuts that to hours
    without touching the cost, since the number of calls is unchanged.

    Two things make this safe rather than merely faster:
      * claim_next_item uses FOR UPDATE SKIP LOCKED, so two threads can never
        claim, and therefore never pay for, the same offer.
      * the counters this updates (processed_items, spent_usd) are all
        incremented in SQL rather than read-modify-written in Python.

    The run budget can be overshot by at most (concurrency - 1) offers, because
    calls already in flight cannot be recalled. At a few cents an offer that is
    deliberately accepted; the hard stop remains OpenRouter returning 402.
    """
    run_id = run["id"]
    # Only a content check advances an offer's place in the "oldest first"
    # queue; a free link check must not.
    billed = run.get("mode") != "link_only"
    concurrency = max(1, int(as_float(get_setting("worker_concurrency"), 3)))
    processed = 0
    stop_state = None
    stop_message = None

    def note_stop(state: str, message: str) -> None:
        """Record the strongest terminal condition seen so far."""
        nonlocal stop_state, stop_message
        if stop_state is None or _STOP_PRIORITY.index(state) < _STOP_PRIORITY.index(stop_state):
            stop_state, stop_message = state, str(message)[:400]

    with ThreadPoolExecutor(max_workers=concurrency, thread_name_prefix="check") as pool:
        in_flight = {}
        queue_drained = False

        while True:
            # Top up the pool, but never claim new work once we know we stop.
            while stop_state is None and not queue_drained and len(in_flight) < concurrency:
                try:
                    check_budget(run_id, billed=run.get("mode") != "link_only")
                except (BudgetExceeded, Cancelled) as exc:
                    # Covers RunNotActive too, which is a Cancelled subclass.
                    note_stop(_stop_state_for(exc), exc)
                    break

                item = claim_next_item(run_id)
                if item is None:
                    queue_drained = True
                    break
                in_flight[pool.submit(process_item, run, item)] = item

            if not in_flight:
                break

            # Wait for at least one offer, then handle everything that finished.
            done, _pending = wait(in_flight.keys(), return_when=FIRST_COMPLETED)
            for future in done:
                item = in_flight.pop(future)
                try:
                    future.result()
                    processed += 1
                except (NoCreditError, NotConfiguredError, BudgetExceeded, Cancelled) as exc:
                    # Nothing was billed for this offer, or the run must stop
                    # regardless, so put it back for the next attempt.
                    release_item(item["id"])
                    note_stop(_stop_state_for(exc), exc)
                    print(f"[check-worker] Run {run_id} stopping - {exc}")
                except LLMError as exc:
                    # One bad offer must not kill the run.
                    print(f"[check-worker] Offer {item['offer_id']} failed: {exc}")
                    fail_item(item["id"], run_id, exc, record_attempt=billed)
                except Exception as exc:
                    print(f"[check-worker] Offer {item['offer_id']} errored: {exc}",
                          file=sys.stderr)
                    fail_item(item["id"], run_id, exc, record_attempt=billed)

    if stop_state == "detached":
        print(f"[check-worker] Run {run_id} left alone - {stop_message}")
    elif stop_state:
        set_run_status(run_id, stop_state, stop_message)
        print(f"[check-worker] Run {run_id} -> {stop_state}: {stop_message}")
    else:
        set_run_status(run_id, "done")
        print(f"[check-worker] Run {run_id} finished - {processed} items this cycle.")
    return processed


def process_active_runs() -> int:
    runs = execute_query(
        """SELECT * FROM app_check_run
           WHERE status IN ('running', 'cancelling')
           ORDER BY id;""",
        has_results=True,
    )
    total = 0
    for run in runs or []:
        if run["status"] == "cancelling":
            set_run_status(run["id"], "cancelled", "Abbruch durch Administrator.")
            execute_query(
                """UPDATE app_check_item SET status = 'pending'
                   WHERE run_id = :id AND status = 'processing';""",
                {"id": run["id"]},
                has_results=False,
            )
            print(f"[check-worker] Run {run['id']} cancelled.")
            continue
        total += process_run(run)
    return total


def release_orphaned_items():
    """Put items claimed by a previous worker process back on the queue.

    A worker that is restarted or killed mid-item leaves it as 'processing',
    where nothing would ever pick it up again. This process starting means
    nothing can genuinely be in flight, so reclaiming them is safe.

    This assumes a single check-worker PROCESS, exactly like email_worker.py.
    Several threads inside this process are fine, because they all stop when it
    does. A second container would need this call removed, since it would steal
    items the first one is actively working on.
    """
    rows = execute_query(
        """UPDATE app_check_item SET status = 'pending'
           WHERE status = 'processing'
           RETURNING id;""",
        has_results=True,
    )
    if rows:
        print(f"[check-worker] Reclaimed {len(rows)} item(s) left over from a previous run.")


def main():
    print(f"[check-worker] Started. Poll={WORKER_POLL}s")
    # The reclaim runs inside the loop, not before it, so a database that is not
    # reachable yet cannot kill the process. email_worker.py survives a bad cycle
    # the same way, but this container has no restart policy, so an exception out
    # here would leave it dead while still reporting "running" - and the data
    # check would silently never run again.
    reclaimed = False
    while True:
        try:
            if not reclaimed:
                release_orphaned_items()
                reclaimed = True
            done = process_active_runs()
            if done:
                print(f"[check-worker] Cycle done - {done} offers processed.")
        except Exception as exc:
            print(f"[check-worker] Error in cycle: {exc}", file=sys.stderr)
        time.sleep(WORKER_POLL)


if __name__ == "__main__":
    main()
