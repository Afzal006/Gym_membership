"""Isolated Stage 3 tests for Supabase JWT Auth, RBAC, and RLS policy structure."""

from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app import models as _models  # noqa: F401
from app.database.base import Base
from app.database.session import get_db
from app.main import app as fastapi_app
from app.models import Customer, Enquiry, Profile, StaffProfile


def _setup_env(tmp_path: Path):
    db_file = tmp_path / "auth_rbac_test.db"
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


def _seed_auth_data(Session):
    owner_uid = uuid.uuid4()
    staff1_uid = uuid.uuid4()
    staff2_uid = uuid.uuid4()
    inactive_uid = uuid.uuid4()

    with Session() as db:
        owner = Profile(
            auth_user_id=owner_uid,
            full_name="Owner User",
            email="owner@test.local",
            role="OWNER",
            is_active=True,
        )
        p1 = Profile(
            auth_user_id=staff1_uid,
            full_name="Staff One",
            email="staff1@test.local",
            role="STAFF",
            is_active=True,
        )
        p2 = Profile(
            auth_user_id=staff2_uid,
            full_name="Staff Two",
            email="staff2@test.local",
            role="STAFF",
            is_active=True,
        )
        p_in = Profile(
            auth_user_id=inactive_uid,
            full_name="Inactive Staff",
            email="inactive@test.local",
            role="STAFF",
            is_active=False,
        )
        db.add_all([owner, p1, p2, p_in])
        db.flush()

        sp1 = StaffProfile(
            profile_id=p1.id,
            employee_id="EMP-101",
            designation="Front-desk Executive",
            joining_date=date(2026, 1, 1),
            is_active=True,
        )
        sp2 = StaffProfile(
            profile_id=p2.id,
            employee_id="EMP-102",
            designation="Front-desk Executive",
            joining_date=date(2026, 1, 2),
            is_active=True,
        )
        sp_in = StaffProfile(
            profile_id=p_in.id,
            employee_id="EMP-103",
            designation="Front-desk Executive",
            joining_date=date(2026, 1, 3),
            is_active=False,
        )
        db.add_all([sp1, sp2, sp_in])
        db.flush()

        c1 = Customer(full_name="Lead A Customer", phone="9840111001")
        c2 = Customer(full_name="Lead B Customer", phone="9840111002")
        db.add_all([c1, c2])
        db.flush()

        e1 = Enquiry(
            customer_id=c1.id,
            message="Interested in monthly plan",
            assigned_staff_id=sp1.id,
            enquiry_source="Website",
            status="NEW",
        )
        e2 = Enquiry(
            customer_id=c2.id,
            message="Interested in quarterly plan",
            assigned_staff_id=sp2.id,
            enquiry_source="Website",
            status="NEW",
        )
        db.add_all([e1, e2])
        db.commit()

        return {
            "owner_uid": str(owner_uid),
            "staff1_uid": str(staff1_uid),
            "staff2_uid": str(staff2_uid),
            "inactive_uid": str(inactive_uid),
            "sp1_id": str(sp1.id),
            "sp2_id": str(sp2.id),
            "e1_id": str(e1.id),
            "e2_id": str(e2.id),
        }


def _fake_verify(token_to_sub: dict[str, str]):
    def _verify(token: str, settings=None):
        if token not in token_to_sub:
            from fastapi import HTTPException

            raise HTTPException(status_code=401, detail="Invalid authentication token.")
        return {"sub": token_to_sub[token], "iss": "https://example.supabase.co/auth/v1"}

    return _verify


def test_unauthenticated_and_invalid_token_rejected(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        _seed_auth_data(Session)
        assert client.get("/api/v1/auth/me").status_code == 401
        assert client.get("/api/v1/leads").status_code == 401
        assert client.get("/api/v1/owner/reports/summary").status_code == 401

        with patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify({})):
            r = client.get(
                "/api/v1/auth/me",
                headers={"Authorization": "Bearer bogus-token"},
            )
            assert r.status_code == 401
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def test_staff_and_owner_me_and_inactive_rejection(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed_auth_data(Session)
        tokens = {
            "tok-owner": ids["owner_uid"],
            "tok-staff1": ids["staff1_uid"],
            "tok-inactive": ids["inactive_uid"],
        }
        with patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)):
            r_staff = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-staff1"})
            assert r_staff.status_code == 200
            assert r_staff.json()["role"] == "STAFF"

            r_owner = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-owner"})
            assert r_owner.status_code == 200
            assert r_owner.json()["role"] == "OWNER"

            r_in = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-inactive"})
            assert r_in.status_code == 403
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def test_staff_assigned_only_and_denied_owner_routes(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed_auth_data(Session)
        tokens = {
            "tok-staff1": ids["staff1_uid"],
        }
        headers = {"Authorization": "Bearer tok-staff1"}
        with patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)):
            # Staff 1 sees ONLY e1
            leads = client.get("/api/v1/leads", headers=headers)
            assert leads.status_code == 200
            data = leads.json()
            assert len(data) == 1
            assert data[0]["id"] == ids["e1_id"]

            # Staff 1 can view/update own lead
            assert client.get(f"/api/v1/leads/{ids['e1_id']}", headers=headers).status_code == 200
            assert (
                client.patch(
                    f"/api/v1/leads/{ids['e1_id']}/status",
                    json={"status": "CONTACTED", "reason": "Called customer"},
                    headers=headers,
                ).status_code
                == 200
            )
            assert (
                client.post(
                    f"/api/v1/leads/{ids['e1_id']}/notes",
                    json={"note": "Interested in evening batch"},
                    headers=headers,
                ).status_code
                == 201
            )
            fu_dt = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
            fu_resp = client.post(
                f"/api/v1/leads/{ids['e1_id']}/follow-ups",
                json={"follow_up_date": fu_dt, "message_draft": "Follow up call"},
                headers=headers,
            )
            assert fu_resp.status_code == 201
            assert fu_resp.json()["is_overdue"] is True

            # Staff 1 can update own follow-up to COMPLETED (no delete)
            fu_id = fu_resp.json()["id"]
            fu_upd = client.patch(
                f"/api/v1/leads/{ids['e1_id']}/follow-ups/{fu_id}",
                json={"status": "COMPLETED"},
                headers=headers,
            )
            assert fu_upd.status_code == 200
            assert fu_upd.json()["status"] == "COMPLETED"
            assert fu_upd.json()["is_overdue"] is False

            # Lead list includes overdue_follow_ups_count = 0 now
            assert client.get("/api/v1/leads", headers=headers).json()[0]["overdue_follow_ups_count"] == 0

            # Staff 1 is DENIED access to Staff 2's lead (e2)
            assert client.get(f"/api/v1/leads/{ids['e2_id']}", headers=headers).status_code == 403
            assert (
                client.patch(
                    f"/api/v1/leads/{ids['e2_id']}/status",
                    json={"status": "LOST"},
                    headers=headers,
                ).status_code
                == 403
            )

            # Staff 1 is DENIED Owner-only endpoints
            assert client.get("/api/v1/owner/reports/summary", headers=headers).status_code == 403
            assert client.get("/api/v1/auth/staff", headers=headers).status_code == 403
            assert (
                client.patch(
                    f"/api/v1/leads/{ids['e1_id']}/assign",
                    json={"staff_profile_id": ids["sp2_id"]},
                    headers=headers,
                ).status_code
                == 403
            )
            assert (
                client.post(
                    f"/api/v1/auth/staff/{ids['sp2_id']}/deactivate",
                    headers=headers,
                ).status_code
                == 403
            )
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def test_owner_full_access_assign_and_deactivate(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed_auth_data(Session)
        tokens = {
            "tok-owner": ids["owner_uid"],
            "tok-staff1": ids["staff1_uid"],
        }
        owner_headers = {"Authorization": "Bearer tok-owner"}
        staff_headers = {"Authorization": "Bearer tok-staff1"}

        with patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)):
            # Owner sees ALL leads
            leads = client.get("/api/v1/leads", headers=owner_headers)
            assert leads.status_code == 200
            assert len(leads.json()) == 2

            # Owner sees reports summary
            report = client.get("/api/v1/owner/reports/summary", headers=owner_headers)
            assert report.status_code == 200
            assert report.json()["total_enquiries"] == 2
            assert report.json()["active_staff_count"] == 2

            # Owner reassigns e2 -> staff1
            reassign = client.patch(
                f"/api/v1/leads/{ids['e2_id']}/assign",
                json={"staff_profile_id": ids["sp1_id"]},
                headers=owner_headers,
            )
            assert reassign.status_code == 200
            assert reassign.json()["assigned_staff_id"] == ids["sp1_id"]

            # Now Staff 1 sees both e1 and e2
            assert len(client.get("/api/v1/leads", headers=staff_headers).json()) == 2

            # Owner deactivates Staff 1 -> Staff 1 immediately blocked (403)
            deact = client.post(
                f"/api/v1/auth/staff/{ids['sp1_id']}/deactivate",
                headers=owner_headers,
            )
            assert deact.status_code == 200
            assert client.get("/api/v1/leads", headers=staff_headers).status_code == 403
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def test_stage3_rls_sql_is_non_recursive_and_strict() -> None:
    sql_path = Path(__file__).resolve().parent.parent / "supabase" / "rls_policies_stage3.sql"
    content = sql_path.read_text(encoding="utf-8")
    assert "SECURITY DEFINER" in content
    assert "SET search_path = public" in content
    assert "public.current_user_role()" in content
    assert "public.current_staff_profile_id()" in content
    assert "assigned_staff_id = public.current_staff_profile_id()" in content
    sql_only = "\n".join(
        line for line in content.splitlines() if not line.strip().startswith("--")
    )
    assert "using (true)" not in sql_only.lower()
    assert "SALES_MANAGER" not in sql_only
