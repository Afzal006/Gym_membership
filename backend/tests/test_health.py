"""Basic startup and health-check tests for the FITZONE FastAPI app."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint_starts() -> None:
    response = client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "running"
    assert body["health"] == "/api/v1/health"


def test_health_endpoint() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "app_name" in body
    assert "supabase_api_configured" in body
    assert "database_configured" in body


def test_database_health_endpoint_handles_missing_env() -> None:
    response = client.get("/api/v1/health/db")
    assert response.status_code == 200
    body = response.json()
    assert "configured" in body
    assert "connected" in body
    assert "detail" in body


def test_unknown_route_returns_structured_404() -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"] is True
    assert body["status_code"] == 404


def test_db_url_normalization_for_pg8000() -> None:
    from app.database.session import build_db_connect_config

    url, connect_args = build_db_connect_config(
        "postgresql+psycopg://user:pass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require"
    )
    assert url.startswith("postgresql+pg8000://")
    assert "sslmode" not in url
    assert "ssl_context" in connect_args


def test_db_url_rejects_brackets_with_clear_message() -> None:
    import pytest
    from app.database.session import build_db_connect_config

    with pytest.raises(ValueError, match="square brackets"):
        build_db_connect_config(
            "postgresql://postgres.ref:[my-password]@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require"
        )

