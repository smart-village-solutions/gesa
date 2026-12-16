"""Add is_test flag to review email

Revision ID: f6a7b8c9dab1
Revises: e5f6a7b8c9da
Create Date: 2026-03-25 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f6a7b8c9dab1'
down_revision: Union[str, None] = 'e5f6a7b8c9da'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('app_review_email',
        sa.Column('is_test', sa.Boolean(), nullable=False, server_default=sa.false())
    )


def downgrade() -> None:
    op.drop_column('app_review_email', 'is_test')
