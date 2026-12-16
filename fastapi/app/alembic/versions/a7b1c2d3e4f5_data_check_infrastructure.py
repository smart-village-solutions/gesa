"""Data check infrastructure: offer sources, check runs, field flags, AI usage

Adds the tables the automated data check needs:
  app_offer_source  - one row per checkable URL of an offer (replaces the
                      single information_source / website string for *checking*
                      purposes only; the offer columns stay untouched so the
                      public frontend and app_edit keep working unchanged)
  app_check_run     - one run of the checker, with budget + status
  app_check_item    - the run's work queue, one row per offer (resumable)
  app_field_flag    - machine findings awaiting human review
  app_ai_usage      - per-call token + cost accounting
  app_ai_setting    - key/value config (model, prices, caps)

Also creates the "GESA Datenpruefung" bot user used as created_by on edits
promoted from flags, so apply_edit does not mail an external submitter.

Revision ID: a7b1c2d3e4f5
Revises: f6a7b8c9dab1
Create Date: 2026-09-16 11:00:00.000000

"""
import secrets
from typing import Sequence, Union

from alembic import op
import bcrypt
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a7b1c2d3e4f5'
down_revision: Union[str, None] = 'f6a7b8c9dab1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


BOT_USER_EMAIL = "datenpruefung@gesa-havelland.de"


def upgrade() -> None:
    # ── Sources ───────────────────────────────────────────────────────────────
    op.create_table(
        'app_offer_source',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('offer_id', sa.Integer(), nullable=False),
        sa.Column('url', sa.String(), nullable=True),
        sa.Column('label', sa.String(), nullable=True),
        # website | source | pdf | other
        sa.Column('kind', sa.String(), nullable=False, server_default='source'),
        sa.Column('position', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('enabled', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('last_http_status', sa.Integer(), nullable=True),
        sa.Column('last_fetch_error', sa.String(), nullable=True),
        sa.Column('last_final_url', sa.String(), nullable=True),
        sa.Column('last_fetched_at', sa.DateTime(True), nullable=True),
        sa.Column('content_hash', sa.String(length=64), nullable=True),
        sa.Column('content_hash_at', sa.DateTime(True), nullable=True),
        sa.Column('content_chars', sa.Integer(), nullable=True),
        sa.Column('consecutive_failures', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(['offer_id'], ['app_offer.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_app_offer_source_offer_id', 'app_offer_source', ['offer_id'])

    # ── Runs ──────────────────────────────────────────────────────────────────
    op.create_table(
        'app_check_run',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        # draft | running | paused_budget | paused_no_credit | cancelling
        # | cancelled | done | failed
        sa.Column('status', sa.String(), nullable=False, server_default='draft'),
        # link_only (stage 0, free) | full (stage 0 + stage 1 LLM)
        sa.Column('mode', sa.String(), nullable=False, server_default='full'),
        sa.Column('model', sa.String(), nullable=True),
        sa.Column('scope_description', sa.String(), nullable=True),
        sa.Column('only_changed', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('total_items', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('processed_items', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('flagged_items', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('failed_items', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('est_cost_usd', sa.Numeric(12, 6), nullable=False, server_default='0'),
        sa.Column('max_cost_usd', sa.Numeric(12, 6), nullable=True),
        sa.Column('spent_usd', sa.Numeric(12, 6), nullable=False, server_default='0'),
        sa.Column('started_at', sa.DateTime(True), nullable=True),
        sa.Column('finished_at', sa.DateTime(True), nullable=True),
        sa.Column('last_error', sa.String(), nullable=True),
        sa.ForeignKeyConstraint(['created_by'], ['app_user.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'app_check_item',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('run_id', sa.Integer(), nullable=False),
        sa.Column('offer_id', sa.Integer(), nullable=False),
        # pending | processing | done | skipped | failed
        sa.Column('status', sa.String(), nullable=False, server_default='pending'),
        sa.Column('skip_reason', sa.String(), nullable=True),
        sa.Column('http_summary', sa.String(), nullable=True),
        sa.Column('content_changed', sa.Boolean(), nullable=True),
        sa.Column('flags_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('cost_usd', sa.Numeric(12, 6), nullable=False, server_default='0'),
        sa.Column('error', sa.String(), nullable=True),
        sa.Column('processed_at', sa.DateTime(True), nullable=True),
        sa.ForeignKeyConstraint(['run_id'], ['app_check_run.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['offer_id'], ['app_offer.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('run_id', 'offer_id', name='uq_check_item_run_offer'),
    )
    op.create_index('ix_app_check_item_run_status', 'app_check_item', ['run_id', 'status'])

    # ── Flags ─────────────────────────────────────────────────────────────────
    op.create_table(
        'app_field_flag',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('run_id', sa.Integer(), nullable=True),
        sa.Column('offer_id', sa.Integer(), nullable=False),
        sa.Column('source_id', sa.Integer(), nullable=True),
        # offer column name, or '_source' for link-level findings
        sa.Column('field', sa.String(), nullable=False),
        # contradicted | source_dead | source_blocked | source_moved | offer_gone
        # | research_proposal
        sa.Column('verdict', sa.String(), nullable=False),
        sa.Column('db_value', sa.String(), nullable=True),
        sa.Column('found_value', sa.String(), nullable=True),
        sa.Column('evidence_quote', sa.String(), nullable=True),
        sa.Column('evidence_url', sa.String(), nullable=True),
        sa.Column('confidence', sa.Numeric(4, 3), nullable=True),
        sa.Column('reasoning', sa.String(), nullable=True),
        # open | accepted | rejected | acknowledged | resolved | superseded
        sa.Column('status', sa.String(), nullable=False, server_default='open'),
        sa.Column('resolved_by', sa.Integer(), nullable=True),
        sa.Column('resolved_at', sa.DateTime(True), nullable=True),
        sa.Column('edit_id', sa.Integer(), nullable=True),
        sa.Column('stage', sa.String(), nullable=False, server_default='verify'),
        sa.Column('created_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(['run_id'], ['app_check_run.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['offer_id'], ['app_offer.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['source_id'], ['app_offer_source.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['resolved_by'], ['app_user.id'], ondelete='SET NULL', onupdate='CASCADE'),
        # app_edit rows are deleted once applied - the flag's own status is the
        # durable record, so this link is allowed to go null.
        sa.ForeignKeyConstraint(['edit_id'], ['app_edit.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_app_field_flag_status', 'app_field_flag', ['status'])
    op.create_index('ix_app_field_flag_offer_id', 'app_field_flag', ['offer_id'])

    # ── Usage accounting ──────────────────────────────────────────────────────
    op.create_table(
        'app_ai_usage',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('run_id', sa.Integer(), nullable=True),
        sa.Column('offer_id', sa.Integer(), nullable=True),
        sa.Column('stage', sa.String(), nullable=True),
        sa.Column('model', sa.String(), nullable=True),
        sa.Column('provider', sa.String(), nullable=True),
        sa.Column('generation_id', sa.String(), nullable=True),
        sa.Column('prompt_tokens', sa.Integer(), nullable=True),
        sa.Column('completion_tokens', sa.Integer(), nullable=True),
        sa.Column('cached_tokens', sa.Integer(), nullable=True),
        sa.Column('total_tokens', sa.Integer(), nullable=True),
        sa.Column('cost_usd', sa.Numeric(12, 6), nullable=True),
        sa.Column('created_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(['run_id'], ['app_check_run.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['offer_id'], ['app_offer.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_app_ai_usage_created_at', 'app_ai_usage', ['created_at'])

    op.create_table(
        'app_ai_setting',
        sa.Column('key', sa.String(), nullable=False),
        sa.Column('value', sa.String(), nullable=True),
        sa.Column('updated_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.PrimaryKeyConstraint('key'),
    )

    # ── Seed settings ─────────────────────────────────────────────────────────
    op.execute(
        """
        INSERT INTO app_ai_setting (key, value) VALUES
            -- Seeded values win over the code defaults, because get_settings()
            -- lets a database row override DEFAULTS. So this list, not
            -- checker/settings.py, is what a fresh install actually runs on.
            -- The two prices only feed the pre-run estimate; real spend always
            -- comes from OpenRouter's reported usage.cost.
            ('model', 'deepseek/deepseek-v4-pro-0813'),
            ('price_input_per_mtok', '0.58'),
            ('price_output_per_mtok', '1.74'),
            ('monthly_budget_usd', '50'),
            ('default_run_budget_usd', '25'),
            ('min_confidence', '0.75'),
            -- Measured over real Stage 1 calls: ~2100 input tokens per offer,
            -- and ~4300 output tokens because a reasoning model spends most of
            -- its output budget thinking before it emits the JSON.
            ('est_input_tokens_per_offer', '2100'),
            ('est_output_tokens_per_offer', '4300'),
            -- Reasoning models spend output tokens on thinking before emitting
            -- the JSON, so this budget has to cover both.
            ('max_output_tokens', '32000'),
            ('reasoning_effort', ''),
            -- throughput = schnellster Anbieter, price = günstigster
            ('provider_sort', 'price'),
            -- Gleichzeitig geprüfte Angebote. Die Wartezeit auf den Anbieter
            -- dominiert die Laufzeit, daher bringt ein kleiner Pool sehr viel.
            ('worker_concurrency', '3')
        ON CONFLICT (key) DO NOTHING;
        """
    )

    # ── Bot user for flag-derived edits ───────────────────────────────────────
    # disabled, and its password is a bcrypt hash of a random secret that is
    # thrown away here: it exists only for created_by attribution and must never
    # be able to log in. A real hash rather than a placeholder, because
    # authenticate_user hashes before it looks at `disabled`, and a string
    # bcrypt cannot parse would raise there instead of failing the login.
    bot_password_hash = bcrypt.hashpw(
        secrets.token_urlsafe(32).encode(), bcrypt.gensalt()
    ).decode()
    op.execute(
        sa.text(
            """
            INSERT INTO app_user (email, full_name, password, permission_level, disabled)
            SELECT :email, 'GESA Datenpruefung', :password, 0, TRUE
            WHERE NOT EXISTS (SELECT 1 FROM app_user WHERE email = :email);
            """
        ).bindparams(email=BOT_USER_EMAIL, password=bot_password_hash)
    )
    # Repairs a bot row created by an earlier version of this migration, which
    # stored '!' as the password.
    op.execute(
        sa.text(
            """
            UPDATE app_user SET password = :password
            WHERE email = :email AND password NOT LIKE '$2%';
            """
        ).bindparams(email=BOT_USER_EMAIL, password=bot_password_hash)
    )

    # ── Backfill sources from the existing offer columns ──────────────────────
    # website first (position 0), then information_source (position 1), skipping
    # the ~815 offers where the two strings are identical.
    #
    # Even a value that starts with "http" is not necessarily *only* a URL:
    # "https://x.de (Stand 2020)" and two comma-separated links both occur. Pull
    # the first URL out rather than storing the whole field, exactly as
    # checker.sources.extract_urls does at runtime - otherwise the row is
    # unfetchable, fails every run and raises a false source_dead flag.
    first_url = r"rtrim((regexp_match({col}, 'https?://\S+'))[1], ').,;')"
    website_url = first_url.format(col="website")
    source_url = first_url.format(col="information_source")

    op.execute(
        f"""
        INSERT INTO app_offer_source (offer_id, url, label, kind, position)
        SELECT id,
               {website_url},
               NULL,
               'website',
               0
        FROM app_offer
        WHERE website IS NOT NULL
          AND trim(website) <> ''
          AND {website_url} IS NOT NULL;
        """
    )
    op.execute(
        f"""
        INSERT INTO app_offer_source (offer_id, url, label, kind, position)
        SELECT id,
               {source_url},
               NULL,
               'source',
               1
        FROM app_offer
        WHERE information_source IS NOT NULL
          AND trim(information_source) <> ''
          AND trim(information_source) ILIKE 'http%'
          AND {source_url} IS NOT NULL
          AND lower(rtrim({source_url}, '/'))
              IS DISTINCT FROM lower(rtrim(COALESCE({website_url}, ''), '/'));
        """
    )
    # Non-URL information_source values ("PDF", "PDF, Website", ...): keep the
    # raw text so the admin can see what the original reference was. Where the
    # string embeds a URL, pull the first one out so it becomes checkable -
    # either a full http(s) URL, or a schemeless one ("www.aok.de/kindertheater")
    # which gets https:// prepended. Rows where nothing URL-like is found keep
    # url = NULL and are simply skipped by the checker.
    # NOTE: op.execute() wraps the string in sqlalchemy.text(), which reads ":name"
    # as a bind parameter. A non-capturing group followed by letters - "(?:de|com)"
    # - therefore gets eaten as a parameter called "de". Use plain capturing groups
    # for any alternation that starts with a letter. Group 1 stays the full match,
    # so the [1] subscripts below are unaffected.
    op.execute(
        r"""
        INSERT INTO app_offer_source (offer_id, url, label, kind, position)
        SELECT id,
               -- rtrim mirrors extract_urls(), which strips the punctuation a
               -- URL picks up from the sentence around it ("…de/x." or "…de/x),").
               rtrim(COALESCE(
                   (regexp_match(information_source, 'https?://\S+'))[1],
                   'https://' || (regexp_match(information_source, '(?:^|[\s,;])(www\.\S+)'))[1],
                   'https://' || (regexp_match(
                       information_source,
                       '(?:^|[\s,;])([a-z0-9][a-z0-9-]*\.(de|com|org|net|eu|info)(/\S*)?)'
                   ))[1]
               ), ').,;'),
               trim(information_source),
               'other',
               2
        FROM app_offer
        WHERE information_source IS NOT NULL
          AND trim(information_source) <> ''
          AND trim(information_source) NOT ILIKE 'http%';
        """
    )


def downgrade() -> None:
    op.drop_table('app_ai_setting')
    op.drop_index('ix_app_ai_usage_created_at', table_name='app_ai_usage')
    op.drop_table('app_ai_usage')
    op.drop_index('ix_app_field_flag_offer_id', table_name='app_field_flag')
    op.drop_index('ix_app_field_flag_status', table_name='app_field_flag')
    op.drop_table('app_field_flag')
    op.drop_index('ix_app_check_item_run_status', table_name='app_check_item')
    op.drop_table('app_check_item')
    op.drop_table('app_check_run')
    op.drop_index('ix_app_offer_source_offer_id', table_name='app_offer_source')
    op.drop_table('app_offer_source')
    op.execute(f"DELETE FROM app_user WHERE email = '{BOT_USER_EMAIL}';")
