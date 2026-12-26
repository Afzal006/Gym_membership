"""SQLAlchemy engine and session management for Supabase PostgreSQL (pg8000)."""

from collections.abc import Generator
import ssl
from typing import Any, Optional
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

_engine: Optional[Engine] = None
_SessionLocal: Optional[sessionmaker[Session]] = None


def _normalize_db_url(raw_url: str) -> str:
    """Return a SQLAlchemy URL normalized to the pure-Python `pg8000` driver."""
    db_url, _ = build_db_connect_config(raw_url)
    return db_url


def build_db_connect_config(raw_url: str) -> tuple[str, dict[str, Any]]:
    """Normalize a PostgreSQL URL for `pg8000` and translate `sslmode` into `ssl_context`.

    `pg8000` is a pure-Python driver (no native `libpq` DLL), which avoids Windows
    Application Control blocks. Unlike `psycopg`, `pg8000` does not accept `sslmode`
    in the query string or `prepare_threshold` in `connect_args`.
    """
    normalized = raw_url.strip()
    for prefix in (
        "postgresql+psycopg2://",
        "postgresql+psycopg://",
        "postgresql://",
        "postgres://",
    ):
        if normalized.startswith(prefix):
            normalized = "postgresql+pg8000://" + normalized[len(prefix) :]
            break

    # Detect literal `[` / `]` in the authority section before urlsplit() throws a
    # confusing IPv6 error (common when Supabase's `[YOUR-PASSWORD]` brackets stay in).
    scheme_sep = normalized.find("://")
    if scheme_sep != -1:
        after_scheme = normalized[scheme_sep + 3 :]
        authority = after_scheme.split("/", 1)[0].split("?", 1)[0]
        if "[" in authority or "]" in authority:
            raise ValueError(
                "SUPABASE_DB_URL contains square brackets ('[' or ']') in the "
                "username/password/host section. Remove the brackets around your "
                "password (or URL-encode them as %5B and %5D if literally part of "
                "your password)."
            )

    parts = urlsplit(normalized)
    query_pairs = parse_qsl(parts.query, keep_blank_values=True)

    sslmode: Optional[str] = None
    filtered_pairs: list[tuple[str, str]] = []
    for key, value in query_pairs:
        key_lower = key.lower()
        if key_lower == "sslmode":
            sslmode = value.lower()
        elif key_lower == "pgbouncer":
            # Prisma/libpq pooler flag; pg8000 rejects it as an unknown kwarg.
            continue
        else:
            filtered_pairs.append((key, value))

    clean_url = urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(filtered_pairs), parts.fragment)
    )

    connect_args: dict[str, Any] = {}
    hostname = (parts.hostname or "").lower()
    effective_sslmode = sslmode or ("require" if "supabase." in hostname else None)
    if effective_sslmode in {"require", "verify-ca", "verify-full"}:
        ssl_context = ssl.create_default_context()
        if effective_sslmode == "verify-ca":
            ssl_context.check_hostname = False
        elif effective_sslmode == "require":
            # Matches PostgreSQL/libpq `sslmode=require`: encrypt TLS without
            # failing on Supabase pooler's self-signed CA chain in Windows Python.
            ssl_context.check_hostname = False
            ssl_context.verify_mode = ssl.CERT_NONE
        connect_args["ssl_context"] = ssl_context

    return clean_url, connect_args


def get_engine() -> Engine:
    """Lazily create and cache the SQLAlchemy Engine."""
    global _engine
    if _engine is not None:
        return _engine

    settings = get_settings()
    if not settings.is_database_configured:
        raise RuntimeError(
            "SUPABASE_DB_URL is not configured yet. Copy backend/.env.example to "
            "backend/.env and enter your real Supabase PostgreSQL connection string."
        )

    db_url, connect_args = build_db_connect_config(settings.SUPABASE_DB_URL)

    # Supabase Transaction Pooler (port 6543) works best with NullPool.
    if settings.SUPABASE_DB_USE_NULL_POOL:
        _engine = create_engine(
            db_url,
            poolclass=NullPool,
            pool_pre_ping=True,
            connect_args=connect_args,
        )
    else:
        _engine = create_engine(
            db_url,
            pool_size=5,
            max_overflow=10,
            pool_pre_ping=True,
            pool_recycle=300,
            connect_args=connect_args,
        )

    return _engine


def get_session_factory() -> sessionmaker[Session]:
    """Return a cached SQLAlchemy sessionmaker."""
    global _SessionLocal
    if _SessionLocal is None:
        _SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=get_engine(),
        )
    return _SessionLocal


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped database session per request."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()


def check_database_connection() -> dict:
    """Run a lightweight `SELECT 1` ping without leaking credentials."""
    settings = get_settings()
    if not settings.is_database_configured:
        return {
            "configured": False,
            "connected": False,
            "detail": "SUPABASE_DB_URL is missing or still uses placeholder values.",
        }

    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "configured": True,
            "connected": True,
            "detail": "Successfully connected to Supabase PostgreSQL.",
        }
    except ValueError as exc:
        return {
            "configured": True,
            "connected": False,
            "detail": f"Database URL configuration error: {exc}",
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "configured": True,
            "connected": False,
            "detail": f"Database connection failed: {type(exc).__name__}",
        }
