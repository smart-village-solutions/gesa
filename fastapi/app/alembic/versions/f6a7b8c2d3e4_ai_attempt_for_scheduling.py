"""Separate "the checker attempted this offer" from "the checker verified it"

Scope selection ordered by app_offer.last_check, the HUMAN check. The automated
check deliberately never writes that column, so an AI run could not change its
own ordering key: running "the oldest 100" twice picked the same 100 offers
both times and never advanced through the catalogue.

last_ai_check cannot be reused for this. It drives the "KI geprüft" coverage
tier, so it is written only when content was really compared. An offer whose
page could not be read (JS-only, blocked, PDF) must not count as verified, yet
it must still move out of the way, otherwise it sits at the head of the queue
forever and every bounded run re-fetches the same unreadable pages.

Hence two columns with two jobs:
  last_ai_check    - content was verified. Feeds the coverage tier.
  last_ai_attempt  - the checker finished with this offer, whatever the outcome.
                     Feeds scheduling only, and is never shown as assurance.

Revision ID: f6a7b8c2d3e4
Revises: e5f6a7b8c2d3
Create Date: 2026-09-16 17:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f6a7b8c2d3e4'
down_revision: Union[str, None] = 'e5f6a7b8c2d3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('app_offer', sa.Column('last_ai_attempt', sa.DateTime(True), nullable=True))

    # Backfill from the run history, which already records exactly this.
    op.execute(
        """
        UPDATE app_offer o
        SET last_ai_attempt = latest.processed_at
        FROM (
            SELECT offer_id, MAX(processed_at) AS processed_at
            FROM app_check_item
            WHERE processed_at IS NOT NULL
            GROUP BY offer_id
        ) latest
        WHERE latest.offer_id = o.id;
        """
    )

    # The scope query orders on GREATEST(last_check, last_ai_attempt), so both
    # columns want an index for the ordering to stay cheap on 1,359 offers.
    op.create_index('ix_app_offer_last_ai_attempt', 'app_offer', ['last_ai_attempt'])


def downgrade() -> None:
    op.drop_index('ix_app_offer_last_ai_attempt', table_name='app_offer')
    op.drop_column('app_offer', 'last_ai_attempt')
