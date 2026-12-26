"""Response schemas for health-check endpoints."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    supabase_api_configured: bool
    database_configured: bool
    storage_bucket: str


class DatabaseHealthResponse(BaseModel):
    configured: bool
    connected: bool
    detail: str
