"""Health-check endpoints for verifying API startup and Supabase connectivity."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.database.session import check_database_connection
from app.schemas.health import DatabaseHealthResponse, HealthResponse

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", response_model=HealthResponse, summary="Basic API health check")
def health_check() -> HealthResponse:
    """Confirm that the FastAPI server is running and show configuration status."""
    settings = get_settings()
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        environment=settings.APP_ENV,
        supabase_api_configured=settings.is_supabase_api_configured,
        database_configured=settings.is_database_configured,
        storage_bucket=settings.SUPABASE_STORAGE_BUCKET,
    )


@router.get(
    "/db",
    response_model=DatabaseHealthResponse,
    summary="Supabase PostgreSQL connectivity check",
)
def database_health_check() -> DatabaseHealthResponse:
    """Test connecting to Supabase PostgreSQL using `SELECT 1`."""
    result = check_database_connection()
    return DatabaseHealthResponse(**result)
