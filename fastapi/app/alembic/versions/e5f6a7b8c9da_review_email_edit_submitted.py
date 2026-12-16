"""Add edit_submitted_at to review email

Revision ID: e5f6a7b8c9da
Revises: d4e5f6a7b8c9
Create Date: 2026-03-25 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9da'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('app_review_email',
        sa.Column('edit_submitted_at', sa.DateTime(timezone=True), nullable=True)
    )
    # Remove server_default on sent_at so the worker can insert rows with sent_at = NULL
    op.alter_column('app_review_email', 'sent_at', server_default=None)


def downgrade() -> None:
    op.alter_column('app_review_email', 'sent_at', server_default=sa.func.now())
    op.drop_column('app_review_email', 'edit_submitted_at')
