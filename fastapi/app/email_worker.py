"""
Background email worker for review campaigns.

Polls the database for unsent review emails (sent_at IS NULL) belonging to
campaigns with status = 'sending'. Sends them one at a time with a
configurable delay between sends to respect mail-server rate limits.

Run as a standalone process:
    python email_worker.py

Environment variables (same .env as FastAPI):
    POSTGRES_HOST, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_PORT, POSTGRES_DB
    NOTIFICATION_EMAIL_USERNAME, NOTIFICATION_EMAIL_PASSWORD
    PLATFORM_URL
    EMAIL_SEND_DELAY  (seconds between emails, default 2)
    EMAIL_WORKER_POLL  (seconds between poll cycles when idle, default 10)
"""

import os
import sys
import time
import uuid

from redmail import outlook
from sqlalchemy import create_engine, text

# ── Config ────────────────────────────────────────────────────────────────────
POSTGRES_HOST = os.environ["POSTGRES_HOST"]
POSTGRES_USER = os.environ["POSTGRES_USER"]
POSTGRES_PASSWORD = os.environ["POSTGRES_PASSWORD"]
POSTGRES_PORT = os.environ["POSTGRES_PORT"]
POSTGRES_DB = os.environ["POSTGRES_DB"]
NOTIFICATION_EMAIL_USERNAME = os.environ["NOTIFICATION_EMAIL_USERNAME"]
NOTIFICATION_EMAIL_PASSWORD = os.environ["NOTIFICATION_EMAIL_PASSWORD"]
PLATFORM_URL = os.environ.get("PLATFORM_URL", "")
SEND_DELAY = float(os.environ.get("EMAIL_SEND_DELAY", "5"))
POLL_INTERVAL = float(os.environ.get("EMAIL_WORKER_POLL", "10"))

engine = create_engine(
    f"postgresql+psycopg2://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}",
    pool_size=2,
    max_overflow=2,
)


# ── Helpers ───────────────────────────────────────────────────────────────────
def execute_query(query, values=None, has_results=True):
    with engine.connect() as conn:
        if values:
            result = conn.execute(text(query), values)
        else:
            result = conn.execute(text(query))
        conn.commit()
        if has_results:
            cursor = result.cursor
            columns = [col.name for col in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def send_email(subject, recipient, html_template, body_params):
    outlook.username = NOTIFICATION_EMAIL_USERNAME
    outlook.password = NOTIFICATION_EMAIL_PASSWORD
    outlook.set_template_paths(html=SCRIPT_DIR)
    try:
        outlook.send(
            receivers=[recipient],
            subject=subject,
            sender="GESA-Team <info@gesa-havelland.de>",
            html_template=html_template,
            body_params=body_params,
        )
        print(f"[worker] Sent to {recipient}")
        return True
    except Exception as e:
        print(f"[worker] FAILED to send to {recipient}: {e}")
        return False


# ── Main loop ─────────────────────────────────────────────────────────────────
def process_pending_emails():
    """Pick up all unsent rows for 'sending' campaigns and deliver them."""

    # Find campaigns that are in 'sending' state
    campaigns = execute_query(
        "SELECT id, name FROM app_review_campaign WHERE status = 'sending';",
        has_results=True,
    )
    if not campaigns:
        return 0

    total_sent = 0

    for campaign in campaigns:
        campaign_id = campaign["id"]

        # Fetch unsent emails for this campaign (excluding test sends)
        pending = execute_query(
            """SELECT are.id, are.offer_id, are.recipient_email, are.tracking_token,
                      ao.name AS offer_name
               FROM app_review_email are
               LEFT JOIN app_offer ao ON are.offer_id = ao.id
               WHERE are.campaign_id = :cid AND are.sent_at IS NULL AND are.is_test = FALSE
               ORDER BY are.id ASC;""",
            {"cid": campaign_id},
            has_results=True,
        )

        if not pending:
            # All emails sent — finalize the campaign (test rows excluded from count)
            sent_count_rows = execute_query(
                """SELECT COUNT(*) AS cnt FROM app_review_email
                   WHERE campaign_id = :cid AND sent_at IS NOT NULL AND is_test = FALSE;""",
                {"cid": campaign_id},
                has_results=True,
            )
            final_count = sent_count_rows[0]["cnt"] if sent_count_rows else 0
            execute_query(
                "UPDATE app_review_campaign SET status = 'sent', total_sent = :cnt WHERE id = :cid;",
                {"cnt": final_count, "cid": campaign_id},
                has_results=False,
            )
            print(f"[worker] Campaign {campaign_id} finalized — {final_count} emails sent.")
            continue

        for row in pending:
            token = row["tracking_token"]
            edit_link = f"{PLATFORM_URL}/api/track/click/{token}"
            pixel_url = f"{PLATFORM_URL}/api/track/pixel/{token}"

            success = send_email(
                "Überprüfung Ihrer Angaben im GESA (Gesundheits- und Sozialatlas Havelland)",
                row["recipient_email"],
                "email_template.html",
                {
                    "title": "Überprüfung Ihrer Angaben im GESA (Gesundheits- und Sozialatlas Havelland)",
                    "username": row["offer_name"] or "Sehr geehrte Damen und Herren",
                    "has_text": False,
                    "review_offer": True,
                    "offer_name": row["offer_name"] or "",
                    "edit_link": edit_link,
                    "pixel_url": pixel_url,
                    "randomness": str(uuid.uuid4()),
                },
            )

            if success:
                execute_query(
                    "UPDATE app_review_email SET sent_at = NOW() WHERE id = :id;",
                    {"id": row["id"]},
                    has_results=False,
                )
                # Bump the campaign's total_sent so the list page shows live progress
                execute_query(
                    "UPDATE app_review_campaign SET total_sent = total_sent + 1 WHERE id = :cid;",
                    {"cid": campaign_id},
                    has_results=False,
                )
                total_sent += 1

            # Rate-limit delay between emails
            time.sleep(SEND_DELAY)

    return total_sent


def main():
    print(f"[worker] Email worker started. Delay={SEND_DELAY}s, Poll={POLL_INTERVAL}s")
    while True:
        try:
            sent = process_pending_emails()
            if sent > 0:
                print(f"[worker] Cycle done — sent {sent} emails this round.")
        except Exception as e:
            print(f"[worker] Error in processing cycle: {e}", file=sys.stderr)
        time.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    main()
