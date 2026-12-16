"""Tiered verification: distinguish human, provider and AI checks

Human review is the strongest signal and must never be diluted by an automated
one, so the AI check gets its own column instead of overwriting last_check:

  last_check / last_checked_by  - unchanged, human and provider only
  last_check_kind              - human_edit | human | provider
  last_ai_check                - written only by the automated checker
  last_ai_check_run_id         - which run produced it

An offer that the AI flags, a human accepts and an admin approves goes through
apply_edit, which sets last_check - so it lands in the strongest tier by itself.

Revision ID: b8c2d3e4f5a6
Revises: a7b1c2d3e4f5
Create Date: 2026-09-16 13:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b8c2d3e4f5a6'
down_revision: Union[str, None] = 'a7b1c2d3e4f5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('app_offer', sa.Column('last_check_kind', sa.String(), nullable=True))
    op.add_column('app_offer', sa.Column('last_ai_check', sa.DateTime(True), nullable=True))
    op.add_column('app_offer', sa.Column('last_ai_check_run_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_app_offer_last_ai_check_run', 'app_offer', 'app_check_run',
        ['last_ai_check_run_id'], ['id'], ondelete='SET NULL', onupdate='CASCADE',
    )

    # Backfill the tier for checks that already happened. The review-campaign
    # flow is the only one that records a check with no user, so those are the
    # provider's own confirmations; everything else was done by an admin.
    # "human_edit" cannot be reconstructed retroactively and starts empty.
    op.execute(
        """
        UPDATE app_offer
        SET last_check_kind = CASE
            WHEN last_checked_by IS NULL THEN 'provider'
            ELSE 'human'
        END
        WHERE last_check IS NOT NULL;
        """
    )

    op.create_index('ix_app_offer_last_ai_check', 'app_offer', ['last_ai_check'])


def downgrade() -> None:
    op.drop_index('ix_app_offer_last_ai_check', table_name='app_offer')
    op.drop_constraint('fk_app_offer_last_ai_check_run', 'app_offer', type_='foreignkey')
    op.drop_column('app_offer', 'last_ai_check_run_id')
    op.drop_column('app_offer', 'last_ai_check')
    op.drop_column('app_offer', 'last_check_kind')
