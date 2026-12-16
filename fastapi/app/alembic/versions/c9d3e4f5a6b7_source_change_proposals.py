"""Source changes become proposals instead of being applied directly

Accepting a finding must never change anything by itself. Field findings
already became app_edit rows awaiting approval; link findings used to act on
app_offer_source immediately, which broke that rule. They now become rows here
and are approved in "Änderungen Prüfen" alongside edits and deletion requests.

Revision ID: c9d3e4f5a6b7
Revises: b8c2d3e4f5a6
Create Date: 2026-09-16 13:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c9d3e4f5a6b7'
down_revision: Union[str, None] = 'b8c2d3e4f5a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'app_source_change',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('offer_id', sa.Integer(), nullable=False),
        sa.Column('source_id', sa.Integer(), nullable=True),
        sa.Column('flag_id', sa.Integer(), nullable=True),
        # replace_url = point the source at a new address
        # disable     = stop checking this source
        sa.Column('change_type', sa.String(), nullable=False),
        sa.Column('old_url', sa.String(), nullable=True),
        sa.Column('new_url', sa.String(), nullable=True),
        sa.Column('reason', sa.String(), nullable=True),
        # pending | applied | rejected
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


def downgrade() -> None:
    op.drop_index('ix_app_source_change_status', table_name='app_source_change')
    op.drop_table('app_source_change')
