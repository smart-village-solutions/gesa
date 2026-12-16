"""Sources are derived from the offer's own fields

app_offer_source stops being something an admin edits and becomes pure
bookkeeping for the checker, rebuilt from app_offer.website and
app_offer.information_source (which now holds one URL per line).

Consequences:
  * "enabled" goes away - a source that is not checked serves no purpose, since
    being checked is the only reason the URL is recorded.
  * app_source_change goes away - removing or replacing a source URL is now an
    ordinary change to an offer column, so it is an ordinary app_edit and is
    approved in the queue that already exists.

Revision ID: d4e5f6a7b8c1
Revises: c9d3e4f5a6b7
Create Date: 2026-09-16 14:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4e5f6a7b8c1'
down_revision: Union[str, None] = 'c9d3e4f5a6b7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # A disabled source would simply never be looked at again - drop the rows
    # rather than silently keeping dead bookkeeping around.
    op.execute("DELETE FROM app_offer_source WHERE enabled = FALSE;")
    op.drop_column('app_offer_source', 'enabled')

    op.drop_index('ix_app_source_change_status', table_name='app_source_change')
    op.drop_table('app_source_change')

    # Rows with no URL were never checkable; the original text is still in
    # app_offer.information_source, so nothing is lost by dropping them.
    op.execute("DELETE FROM app_offer_source WHERE url IS NULL;")


def downgrade() -> None:
    op.add_column(
        'app_offer_source',
        sa.Column('enabled', sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_table(
        'app_source_change',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('offer_id', sa.Integer(), nullable=False),
        sa.Column('source_id', sa.Integer(), nullable=True),
        sa.Column('flag_id', sa.Integer(), nullable=True),
        sa.Column('change_type', sa.String(), nullable=False),
        sa.Column('old_url', sa.String(), nullable=True),
        sa.Column('new_url', sa.String(), nullable=True),
        sa.Column('reason', sa.String(), nullable=True),
        sa.Column('status', sa.String(), nullable=False, server_default='pending'),
        sa.Column('created_at', sa.DateTime(True), server_default=sa.func.now(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.Column('resolved_at', sa.DateTime(True), nullable=True),
        sa.Column('resolved_by', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['offer_id'], ['app_offer.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['source_id'], ['app_offer_source.id'], ondelete='CASCADE', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['flag_id'], ['app_field_flag.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['created_by'], ['app_user.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.ForeignKeyConstraint(['resolved_by'], ['app_user.id'], ondelete='SET NULL', onupdate='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_app_source_change_status', 'app_source_change', ['status'])
