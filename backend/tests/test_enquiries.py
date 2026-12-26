"""Isolated API tests for POST /api/v1/enquiries (never touches live Supabase)."""

from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.database.base import Base
from app.database.session import get_db
from app.main import app as fastapi_app
from app import models as _models  # noqa: F401
from app.models import Customer, Enquiry, LeadStatusHistory


def make_isolated_client(tmp_path: Path):
    db_file = tmp_path / "enquiries_test.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _enable_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def _override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    return TestClient(fastapi_app), TestingSession, engine


def _cleanup_override(engine) -> None:
    fastapi_app.dependency_overrides.clear()
    engine.dispose()


def test_submit_enquiry_success(tmp_path: Path) -> None:
    client, Session, engine = make_isolated_client(tmp_path)
    try:
        resp = client.post(
            "/api/v1/enquiries",
            json={
                "full_name": "Arjun Kumar",
                "mobile": "9840123456",
                "preferred_contact_time": "Evening (5 PM - 9 PM)",
                "message": "Interested in joining the strength batch next week.",
                "email": "arjun@example.com",
                "fitness_goal": "Muscle gain",
                "membership_interest": "Quarterly Transform",
            },
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["success"] is True
        assert body["status"] == "NEW"
        assert body["is_returning_customer"] is False
        assert body["enquiries_today_count"] == 1
        assert body["enquiry_id"]
        assert body["customer_id"]

        with Session() as db:
            enq = db.scalar(select(Enquiry))
            assert enq is not None and enq.status == "NEW"
            hist = db.scalar(select(LeadStatusHistory))
            assert hist is not None and hist.new_status == "NEW"
    finally:
        _cleanup_override(engine)


def test_submit_enquiry_rejects_invalid_indian_mobile(tmp_path: Path) -> None:
    client, _, engine = make_isolated_client(tmp_path)
    try:
        for bad_phone in ("12345", "5123456789", "98401abcde", "98401234567"):
            resp = client.post(
                "/api/v1/enquiries",
                json={
                    "full_name": "Test User",
                    "mobile": bad_phone,
                    "preferred_contact_time": "Morning (6 AM - 10 AM)",
                    "message": "Testing invalid phone number handling.",
                },
            )
            assert resp.status_code == 422, f"Expected 422 for {bad_phone}"
    finally:
        _cleanup_override(engine)


def test_duplicate_phone_reuses_customer_record(tmp_path: Path) -> None:
    client, Session, engine = make_isolated_client(tmp_path)
    try:
        first = client.post(
            "/api/v1/enquiries",
            json={
                "full_name": "Shalini Menon",
                "mobile": "9840555111",
                "preferred_contact_time": "Morning (6 AM - 10 AM)",
                "message": "First enquiry about ladies-only morning batch.",
            },
        )
        second = client.post(
            "/api/v1/enquiries",
            json={
                "full_name": "Shalini Menon",
                "mobile": "9840555111",
                "preferred_contact_time": "Evening (5 PM - 9 PM)",
                "message": "Second enquiry asking about ₹199 trial fee.",
                "email": "shalini@example.com",
            },
        )
        assert first.status_code == 201
        assert second.status_code == 201
        assert first.json()["customer_id"] == second.json()["customer_id"]
        assert first.json()["is_returning_customer"] is False
        assert second.json()["is_returning_customer"] is True
        assert second.json()["enquiries_today_count"] == 2

        with Session() as db:
            customers = db.scalars(select(Customer)).all()
            enquiries = db.scalars(select(Enquiry)).all()
            assert len(customers) == 1
            assert len(enquiries) == 2
            assert customers[0].email == "shalini@example.com"
    finally:
        _cleanup_override(engine)


def test_daily_limit_max_three_enquiries_per_phone(tmp_path: Path) -> None:
    client, _, engine = make_isolated_client(tmp_path)
    try:
        payload = {
            "full_name": "Limit Tester",
            "mobile": "9840777888",
            "preferred_contact_time": "Afternoon (2 PM - 5 PM)",
            "message": "Checking the daily maximum enquiries limit.",
        }
        for i in range(1, 4):
            r = client.post("/api/v1/enquiries", json=payload)
            assert r.status_code == 201
            assert r.json()["enquiries_today_count"] == i

        fourth = client.post("/api/v1/enquiries", json=payload)
        assert fourth.status_code == 429
        assert "3 enquiries" in fourth.json()["message"]
    finally:
        _cleanup_override(engine)


def test_public_cannot_list_enquiries(tmp_path: Path) -> None:
    client, _, engine = make_isolated_client(tmp_path)
    try:
        resp = client.get("/api/v1/enquiries")
        assert resp.status_code == 405
    finally:
        _cleanup_override(engine)
