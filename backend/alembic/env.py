"""Alembic environment configuration wired to FITZONE's Pydantic settings."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core.config import get_settings
from app.database.base import Base
from app.database.session import build_db_connect_config

# Import ORM models so Alembic sees all 27 tables registered on Base.metadata
import app.models  # noqa: F401

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

settings = get_settings()
db_connect_args = {}
if settings.SUPABASE_DB_URL:
    normalized_url, db_connect_args = build_db_connect_config(settings.SUPABASE_DB_URL)
    config.set_main_option("sqlalchemy.url", normalized_url)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode against Supabase PostgreSQL."""
    if not settings.is_database_configured:
        raise RuntimeError(
            "SUPABASE_DB_URL is not configured yet. Copy backend/.env.example to "
            "backend/.env and set your real Supabase PostgreSQL URL before running migrations."
        )

    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        connect_args=db_connect_args,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
