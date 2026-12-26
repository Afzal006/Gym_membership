"""Initial FITZONE schema (27 tables) and constraints.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.database.base import Base
import app.models  # noqa: F401  -- registers all 27 tables on Base.metadata

# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create all 27 FITZONE tables with PKs, FKs, uniques, checks, and indexes.

    Uses checkfirst=True so existing tables are never dropped or overwritten.
    Note: Once your local Python venv and Supabase DB URL are active, you can
    also generate incremental migrations for future schema changes using:
        alembic revision --autogenerate -m "describe change"
    """
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind, checkfirst=True)


def downgrade() -> None:
    """Drop all 27 FITZONE tables in reverse foreign-key order (dev rollback only)."""
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind, checkfirst=True)
