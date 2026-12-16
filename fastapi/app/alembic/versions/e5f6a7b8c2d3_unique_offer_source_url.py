"""One row per (offer, URL) in app_offer_source

app_offer_source is derived from the offer's own columns, so the same URL must
never be present twice for one offer: a duplicate is fetched twice, flagged
twice and shows up twice in the review list, while sync_offer_sources can only
ever keep track of one of them.

Duplicates arise from spelling differences that only the normalisation catches
("https://x.de" vs "https://x.de/"), so the index is on the same normalised form
sync_offer_sources uses, not on the raw column.

Revision ID: e5f6a7b8c2d3
Revises: d4e5f6a7b8c1
Create Date: 2026-09-16 16:05:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c2d3'
down_revision: Union[str, None] = 'd4e5f6a7b8c1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Repair rows written by the original backfill, which stored the whole field
    # value when it merely started with "http" - "https://x.de (Stand 2020)" and
    # comma-separated pairs became one unfetchable URL that fails every run.
    # Harmless on a database created after that backfill was fixed.
    op.execute(
        r"""
        UPDATE app_offer_source
        SET url = rtrim((regexp_match(url, 'https?://\S+'))[1], ').,;')
        WHERE url IS NOT NULL
          AND url ~ 'https?://'
          -- Only rewrite when something usable comes out. "https:// www.x.de"
          -- (a stray space) extracts to nothing, and blanking the row would lose
          -- the only record of what the source was meant to be.
          AND rtrim((regexp_match(url, 'https?://\S+'))[1], ').,;') IS NOT NULL
          AND url IS DISTINCT FROM
              rtrim((regexp_match(url, 'https?://\S+'))[1], ').,;');
        """
    )

    # Keep the oldest row per (offer, normalised URL): it holds the content hash
    # and failure count, and app_field_flag.source_id is ON DELETE SET NULL, so
    # the findings themselves survive losing the duplicate they pointed at.
    op.execute(
        """
        DELETE FROM app_offer_source a
        USING app_offer_source b
        WHERE a.offer_id = b.offer_id
          AND a.url IS NOT NULL AND b.url IS NOT NULL
          AND lower(rtrim(a.url, '/')) = lower(rtrim(b.url, '/'))
          AND a.id > b.id;
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX uq_app_offer_source_offer_url
        ON app_offer_source (offer_id, lower(rtrim(url, '/')))
        WHERE url IS NOT NULL;
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_app_offer_source_offer_url;")
