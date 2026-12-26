"""Supabase SDK client helpers for Auth and Storage (backend-only).

Keep all secret/service-role keys strictly on the backend. Never import this
module into frontend code.
"""

from typing import Optional

from app.core.config import get_settings

try:
    from supabase import Client, create_client
except ImportError:  # pragma: no cover - allows startup checks before install
    Client = object  # type: ignore[misc,assignment]
    create_client = None  # type: ignore[assignment]

_admin_client: Optional[Client] = None


def get_supabase_admin_client() -> Client:
    """Return a lazily initialized Supabase client using the backend secret key."""
    global _admin_client
    if _admin_client is not None:
        return _admin_client

    if create_client is None:
        raise RuntimeError(
            "The `supabase` Python package is not installed. Run `pip install -r requirements.txt`."
        )

    settings = get_settings()
    if not settings.is_supabase_api_configured:
        raise RuntimeError(
            "Supabase credentials are not configured yet. Copy backend/.env.example "
            "to backend/.env and fill in SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and "
            "SUPABASE_SECRET_KEY."
        )

    _admin_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SECRET_KEY)
    return _admin_client
