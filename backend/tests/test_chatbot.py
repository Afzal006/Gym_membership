"""Isolated tests for POST /api/v1/chatbot/message (never touches live Supabase)."""

from datetime import date
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app import models as _models  # noqa: F401
from app.core.config import Settings
from app.database.base import Base
from app.database.session import get_db
from app.main import app as fastapi_app
from app.models import (
    Customer,
    Enquiry,
    FAQ,
    Facility,
    GymSetting,
    MembershipPlan,
    Offer,
    Trainer,
    WebsiteContent,
)
from app.services.chatbot_service import build_public_knowledge_context, detect_language


def make_isolated_client(tmp_path: Path):
    db_file = tmp_path / "chatbot_test.db"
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


def _cleanup(engine) -> None:
    fastapi_app.dependency_overrides.clear()
    engine.dispose()


def _seed_public_data(Session) -> None:
    with Session() as db:
        db.add(
            FAQ(
                question="What are the gym opening hours?",
                answer="FITZONE is open 5:30 AM to 10:30 PM on weekdays.",
                language="English",
                is_published=True,
                display_order=1,
            )
        )
        db.add(
            FAQ(
                question="Secret unpublished FAQ?",
                answer="INTERNAL_DRAFT_DO_NOT_EXPOSE",
                language="English",
                is_published=False,
                display_order=2,
            )
        )
        db.add(
            GymSetting(
                setting_key="contact",
                setting_value={"phone": "+91 98400 00000", "city": "Chennai"},
            )
        )
        db.add(
            WebsiteContent(
                section_key="about",
                content_json={"headline": "Build Your Stronger Self"},
                is_published=True,
            )
        )
        db.add(
            MembershipPlan(
                name="Monthly Flex",
                description="Standard monthly access",
                price=Decimal("2499.00"),
                duration_months=1,
                includes_json=["Gym floor", "Locker"],
                is_active=True,
            )
        )
        db.add(
            Offer(
                title="New Year Promo",
                description="Discount on annual plan",
                discount="15% OFF",
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
                is_active=True,
            )
        )
        db.add(
            Trainer(
                full_name="Priya Sundaram",
                designation="Strength Coach",
                experience="7 years",
                bio="Certified coach.",
                is_active=True,
            )
        )
        db.add(
            Facility(
                name="Free Weights Zone",
                description="Power racks and dumbbells.",
                is_active=True,
            )
        )
        db.commit()


def test_language_detection_english_tamil_tanglish() -> None:
    assert detect_language("What are your membership plans?") == "English"
    assert detect_language("உங்கள் ஜிம் உறுப்பினர் திட்டங்கள் என்ன?") == "Tamil"
    assert detect_language("Gym opening time enna?") == "Tanglish"


def test_missing_ai_config_returns_unavailable_honestly(tmp_path: Path) -> None:
    client, Session, engine = make_isolated_client(tmp_path)
    try:
        _seed_public_data(Session)
        unconfigured = Settings(AI_PROVIDER="", AI_API_KEY="")
        with patch("app.services.chatbot_service.get_settings", return_value=unconfigured):
            resp = client.post(
                "/api/v1/chatbot/message",
                json={"message": "What are the gym opening hours?"},
            )
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "unavailable"
        assert body["provider"] is None
        assert body["contact_suggested"] is True
        assert "not configured" in body["reply"].lower()
    finally:
        _cleanup(engine)


def test_known_faq_answered_with_grounded_provider(tmp_path: Path) -> None:
    client, Session, engine = make_isolated_client(tmp_path)
    try:
        _seed_public_data(Session)
        configured = Settings(AI_PROVIDER="gemini", AI_API_KEY="test-key-123")
        captured_prompt: dict[str, str] = {}

        def _fake_provider(*, settings, system_prompt, user_message):
            captured_prompt["text"] = system_prompt
            return {
                "answered": True,
                "reply": "FITZONE is open 5:30 AM to 10:30 PM on weekdays.",
                "sources": ["FAQs", "Gym Settings"],
            }

        with (
            patch("app.services.chatbot_service.get_settings", return_value=configured),
            patch("app.services.chatbot_service.call_ai_provider", side_effect=_fake_provider),
        ):
            resp = client.post(
                "/api/v1/chatbot/message",
                json={"message": "What are the gym opening hours?"},
            )

        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "answered"
        assert body["provider"] == "gemini"
        assert body["language"] == "English"
        assert body["sources"] == ["FAQs", "Gym Settings"]
        assert body["contact_suggested"] is False
        assert "5:30 AM to 10:30 PM" in body["reply"]
        # Unpublished FAQ must NOT enter the AI prompt
        assert "INTERNAL_DRAFT_DO_NOT_EXPOSE" not in captured_prompt["text"]
    finally:
        _cleanup(engine)


def test_unknown_and_unsupported_question_returns_not_found(tmp_path: Path) -> None:
    client, Session, engine = make_isolated_client(tmp_path)
    try:
        _seed_public_data(Session)
        configured = Settings(AI_PROVIDER="openai", AI_API_KEY="test-key-abc")

        def _fake_provider(*, settings, system_prompt, user_message):
            return {
                "answered": False,
                "reply": "I do not have information about a swimming pool. Please contact the gym.",
                "sources": [],
            }

        with (
            patch("app.services.chatbot_service.get_settings", return_value=configured),
            patch("app.services.chatbot_service.call_ai_provider", side_effect=_fake_provider),
        ):
            resp = client.post(
                "/api/v1/chatbot/message",
                json={"message": "Do you have an Olympic swimming pool?"},
            )

        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "not_found"
        assert body["contact_suggested"] is True
        assert body["sources"] == []
    finally:
        _cleanup(engine)


def test_empty_knowledge_base_returns_not_found_without_calling_ai(tmp_path: Path) -> None:
    client, _Session, engine = make_isolated_client(tmp_path)
    try:
        configured = Settings(AI_PROVIDER="gemini", AI_API_KEY="test-key-xyz")
        with (
            patch("app.services.chatbot_service.get_settings", return_value=configured),
            patch("app.services.chatbot_service.call_ai_provider") as mock_call,
        ):
            resp = client.post(
                "/api/v1/chatbot/message",
                json={"message": "Monthly membership price evlo?"},
            )

        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "not_found"
        assert body["language"] == "Tanglish"
        assert body["contact_suggested"] is True
        mock_call.assert_not_called()
    finally:
        _cleanup(engine)


def test_customer_and_enquiry_data_never_enters_chatbot_context(tmp_path: Path) -> None:
    _client, Session, engine = make_isolated_client(tmp_path)
    try:
        _seed_public_data(Session)
        with Session() as db:
            cust = Customer(
                full_name="Private Customer",
                phone="9840999888",
                email="secret.customer@example.com",
            )
            db.add(cust)
            db.flush()
            db.add(
                Enquiry(
                    customer_id=cust.id,
                    message="CONFIDENTIAL_CRM_ENQUIRY_MESSAGE",
                    preferred_contact_time="Morning",
                    enquiry_source="Website",
                    status="NEW",
                )
            )
            db.commit()

            context, sources = build_public_knowledge_context(db)

        assert "Private Customer" not in context
        assert "9840999888" not in context
        assert "secret.customer@example.com" not in context
        assert "CONFIDENTIAL_CRM_ENQUIRY_MESSAGE" not in context
        assert "FAQs" in sources
        assert "Membership Plans" in sources
    finally:
        _cleanup(engine)
