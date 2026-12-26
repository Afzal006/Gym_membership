"""Isolated tests for AI Lead Analysis and AI Follow-up Message Drafts.

Never touches live Supabase or sends external messages.
"""

from datetime import date
from pathlib import Path
from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app import models as _models  # noqa: F401
from app.core.config import Settings
from app.database.base import Base
from app.database.session import get_db
from app.main import app as fastapi_app
from app.models import Customer, Enquiry, Profile, StaffProfile


def _setup_env(tmp_path: Path):
    db_file = tmp_path / "ai_leads_drafts_test.db"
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


def _seed(Session):
    s1_uid = uuid.uuid4()
    s2_uid = uuid.uuid4()
    with Session() as db:
        p1 = Profile(auth_user_id=s1_uid, full_name="Staff One", email="s1@test.local", role="STAFF", is_active=True)
        p2 = Profile(auth_user_id=s2_uid, full_name="Staff Two", email="s2@test.local", role="STAFF", is_active=True)
        db.add_all([p1, p2])
        db.flush()
        sp1 = StaffProfile(profile_id=p1.id, employee_id="E-1", designation="Exec", joining_date=date(2026, 1, 1), is_active=True)
        sp2 = StaffProfile(profile_id=p2.id, employee_id="E-2", designation="Exec", joining_date=date(2026, 1, 1), is_active=True)
        db.add_all([sp1, sp2])
        db.flush()

        c1 = Customer(full_name="Karthik", phone="9840222333", email="private@example.com", fitness_goal="Fat loss")
        db.add(c1)
        db.flush()
        e1 = Enquiry(
            customer_id=c1.id,
            message="I want to join immediately tomorrow morning!",
            preferred_contact_time="Morning",
            membership_interest="Quarterly",
            enquiry_source="Website",
            assigned_staff_id=sp1.id,
            status="NEW",
        )
        db.add(e1)
        db.commit()
        return {"s1_uid": str(s1_uid), "s2_uid": str(s2_uid), "e1_id": str(e1.id)}


def _fake_verify(token_to_sub: dict[str, str]):
    def _verify(token: str, settings=None):
        if token not in token_to_sub:
            from fastapi import HTTPException

            raise HTTPException(status_code=401, detail="Invalid token.")
        return {"sub": token_to_sub[token], "iss": "https://example.supabase.co/auth/v1"}

    return _verify


def test_ai_analysis_workflow_privacy_and_failure_resilience(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed(Session)
        tokens = {"tok-s1": ids["s1_uid"], "tok-s2": ids["s2_uid"]}
        s1_h = {"Authorization": "Bearer tok-s1"}
        s2_h = {"Authorization": "Bearer tok-s2"}
        ai_cfg = Settings(AI_PROVIDER="gemini", AI_API_KEY="test-ai-key", AI_MODEL="gemini-3.5-flash-lite")
        captured: dict[str, str] = {}

        def _fake_ai(*, settings, system_prompt, user_message):
            captured["user_message"] = user_message
            return {
                "priority": "HOT",
                "reason": "Visitor wants to join tomorrow morning.",
                "main_requirement": "Immediate fat-loss membership",
                "suggested_next_action": "Call during morning hours to book orientation.",
                "extracted_details": {"urgency": "high"},
            }

        with (
            patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)),
            patch("app.services.lead_analysis_service.get_settings", return_value=ai_cfg),
            patch("app.services.lead_analysis_service.call_ai_provider", side_effect=_fake_ai),
        ):
            # Visitor denied
            assert client.get(f"/api/v1/leads/{ids['e1_id']}/ai-analysis").status_code == 401
            # Staff 2 denied on Staff 1's lead
            assert client.get(f"/api/v1/leads/{ids['e1_id']}/ai-analysis", headers=s2_h).status_code == 403

            # Staff 1 triggers analysis
            resp = client.post(f"/api/v1/leads/{ids['e1_id']}/ai-analysis/analyze", headers=s1_h)
            assert resp.status_code == 200
            analysis = resp.json()["analysis"]
            assert analysis["priority"] == "HOT"
            assert analysis["analysis_status"] == "COMPLETED"
            assert "9840222333" not in captured["user_message"]
            assert "private@example.com" not in captured["user_message"]

            # Lead pipeline status MUST remain NEW (AI is advisory only)
            assert client.get(f"/api/v1/leads/{ids['e1_id']}", headers=s1_h).json()["status"] == "NEW"

        # AI failure during new enquiry submission must NOT block enquiry creation
        with patch(
            "app.services.lead_analysis_service.call_ai_provider",
            side_effect=RuntimeError("Simulated AI timeout"),
        ), patch("app.services.lead_analysis_service.get_settings", return_value=ai_cfg):
            enq_resp = client.post(
                "/api/v1/enquiries",
                json={
                    "full_name": "Resilient User",
                    "mobile": "9840333444",
                    "preferred_contact_time": "Evening",
                    "message": "Testing enquiry succeeds even when AI fails.",
                },
            )
            assert enq_resp.status_code == 201
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def test_ai_followup_draft_approval_and_manual_send_workflow(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed(Session)
        tokens = {"tok-s1": ids["s1_uid"], "tok-s2": ids["s2_uid"]}
        s1_h = {"Authorization": "Bearer tok-s1"}
        s2_h = {"Authorization": "Bearer tok-s2"}
        ai_cfg = Settings(AI_PROVIDER="gemini", AI_API_KEY="test-ai-key", AI_MODEL="gemini-3.5-flash-lite")

        def _fake_draft(*, settings, system_prompt, user_message):
            return {
                "subject": "Follow up on your FITZONE enquiry",
                "purpose": "Share trial booking details",
                "message": "Vanakkam Karthik! Ungal fitness goal pathi pesa ready-ah irukkom.",
                "recommended_follow_up_date": "2026-12-27",
            }

        with (
            patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)),
            patch("app.services.followup_draft_service.get_settings", return_value=ai_cfg),
            patch("app.services.followup_draft_service.call_ai_provider", side_effect=_fake_draft),
        ):
            # Staff 2 cannot generate drafts for Staff 1's lead
            assert (
                client.post(
                    f"/api/v1/leads/{ids['e1_id']}/drafts/generate",
                    json={"language": "Tanglish"},
                    headers=s2_h,
                ).status_code
                == 403
            )

            # Generate Tanglish draft -> DRAFT (never auto-approved)
            gen = client.post(
                f"/api/v1/leads/{ids['e1_id']}/drafts/generate",
                json={"language": "Tanglish"},
                headers=s1_h,
            )
            assert gen.status_code == 201
            draft_id = gen.json()["id"]
            assert gen.json()["approval_status"] == "DRAFT"
            assert gen.json()["is_marked_sent"] is False

            # Cannot mark unapproved draft as sent (400)
            assert (
                client.post(f"/api/v1/leads/{ids['e1_id']}/drafts/{draft_id}/mark-sent", headers=s1_h).status_code
                == 400
            )

            # Approve -> APPROVED
            app_resp = client.post(f"/api/v1/leads/{ids['e1_id']}/drafts/{draft_id}/approve", headers=s1_h)
            assert app_resp.status_code == 200
            assert app_resp.json()["approval_status"] == "APPROVED"

            # Editing an APPROVED draft resets status to PENDING_APPROVAL
            edit_resp = client.patch(
                f"/api/v1/leads/{ids['e1_id']}/drafts/{draft_id}",
                json={"draft_content": "Vanakkam Karthik! Updated polite follow-up message."},
                headers=s1_h,
            )
            assert edit_resp.status_code == 200
            assert edit_resp.json()["approval_status"] == "PENDING_APPROVAL"

            # Re-approve then manually mark sent
            assert client.post(f"/api/v1/leads/{ids['e1_id']}/drafts/{draft_id}/approve", headers=s1_h).status_code == 200
            sent_resp = client.post(f"/api/v1/leads/{ids['e1_id']}/drafts/{draft_id}/mark-sent", headers=s1_h)
            assert sent_resp.status_code == 200
            assert sent_resp.json()["is_marked_sent"] is True
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()
