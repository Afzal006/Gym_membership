"""Isolated tests for Trial Slots, Booking Rules, Razorpay Test Mode, Webhooks, and Refunds.

Never touches live Supabase or makes real Razorpay network calls.
"""

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
import hashlib
import hmac
import json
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
from app.models import Payment, Profile, Refund, StaffProfile, TrialBooking, TrialSlot


def _setup_env(tmp_path: Path):
    db_file = tmp_path / "trials_payments_test.db"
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


def _seed_owner_and_staff(Session):
    owner_uid = uuid.uuid4()
    staff_uid = uuid.uuid4()
    with Session() as db:
        owner = Profile(
            auth_user_id=owner_uid,
            full_name="Owner Admin",
            email="owner@test.local",
            role="OWNER",
            is_active=True,
        )
        staff = Profile(
            auth_user_id=staff_uid,
            full_name="Staff One",
            email="staff@test.local",
            role="STAFF",
            is_active=True,
        )
        db.add_all([owner, staff])
        db.flush()
        sp = StaffProfile(
            profile_id=staff.id,
            employee_id="EMP-T1",
            designation="Front-desk Executive",
            joining_date=date(2026, 1, 1),
            is_active=True,
        )
        db.add(sp)
        db.commit()
    return {"owner_uid": str(owner_uid), "staff_uid": str(staff_uid)}


def _fake_verify(token_to_sub: dict[str, str]):
    def _verify(token: str, settings=None):
        if token not in token_to_sub:
            from fastapi import HTTPException

            raise HTTPException(status_code=401, detail="Invalid token.")
        return {"sub": token_to_sub[token], "iss": "https://example.supabase.co/auth/v1"}

    return _verify


def _test_rzp_settings() -> Settings:
    return Settings(
        PAYMENT_PROVIDER="razorpay",
        PAYMENT_KEY_ID="rzp_test_unit_key_id",
        PAYMENT_KEY_SECRET="unit_test_secret_value",
        PAYMENT_WEBHOOK_SECRET="unit_webhook_secret_value",
        TRIAL_FEE_INR="199.00",
    )


def _sign_payment(order_id: str, payment_id: str, secret: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        f"{order_id}|{payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def test_live_razorpay_key_is_strictly_blocked() -> None:
    live_cfg = Settings(
        PAYMENT_PROVIDER="razorpay",
        PAYMENT_KEY_ID="rzp_live_should_be_blocked",
        PAYMENT_KEY_SECRET="secret_value",
    )
    assert live_cfg.is_razorpay_live_key_present is True
    assert live_cfg.is_payment_configured is False


def test_slot_booking_order_verify_refund_and_idempotent_webhook(tmp_path: Path) -> None:
    client, Session, engine = _setup_env(tmp_path)
    try:
        ids = _seed_owner_and_staff(Session)
        tokens = {"tok-owner": ids["owner_uid"], "tok-staff": ids["staff_uid"]}
        owner_h = {"Authorization": "Bearer tok-owner"}
        staff_h = {"Authorization": "Bearer tok-staff"}
        cfg = _test_rzp_settings()
        future_date = (datetime.now(timezone.utc) + timedelta(days=5)).date().isoformat()

        with (
            patch("app.core.security.verify_supabase_jwt", side_effect=_fake_verify(tokens)),
            patch("app.api.v1.endpoints.trials.get_settings", return_value=cfg),
            patch("app.services.payment_service.get_settings", return_value=cfg),
        ):
            # Staff DENIED Owner-only trial slot creation and refunds
            assert (
                client.post(
                    "/api/v1/owner/trial-slots",
                    json={"slot_date": future_date, "start_time": "07:00", "end_time": "08:00", "capacity": 1},
                    headers=staff_h,
                ).status_code
                == 403
            )
            assert client.get("/api/v1/owner/refunds", headers=staff_h).status_code == 403

            # Owner creates slot with capacity 1
            slot_resp = client.post(
                "/api/v1/owner/trial-slots",
                json={"slot_date": future_date, "start_time": "07:00", "end_time": "08:00", "capacity": 1},
                headers=owner_h,
            )
            assert slot_resp.status_code == 201
            slot_id = slot_resp.json()["id"]

            # Visitor books the only spot -> PENDING_VERIFICATION / PENDING
            book_resp = client.post(
                "/api/v1/trials/bookings",
                json={
                    "trial_slot_id": slot_id,
                    "full_name": "Test Visitor",
                    "mobile": "9840123456",
                    "email": "visitor@example.com",
                    "fitness_goal": "Strength",
                },
            )
            assert book_resp.status_code == 201
            ref = book_resp.json()["booking_reference"]
            assert book_resp.json()["booking_status"] == "PENDING_VERIFICATION"
            assert book_resp.json()["payment_status"] == "PENDING"

            # Second visitor blocked because slot is FULL (409)
            full_resp = client.post(
                "/api/v1/trials/bookings",
                json={"trial_slot_id": slot_id, "full_name": "Second Visitor", "mobile": "9840123457"},
            )
            assert full_resp.status_code == 409

            # Create Razorpay Test Mode order (mocked SDK call)
            with patch(
                "app.api.v1.endpoints.trials.create_razorpay_order",
                return_value={"order_id": "order_test_001", "amount_paise": 19900, "currency": "INR"},
            ):
                order_resp = client.post(
                    "/api/v1/payments/create-order",
                    json={"booking_reference": ref, "mobile": "9840123456"},
                )
            assert order_resp.status_code == 200
            order_body = order_resp.json()
            assert order_body["key_id"] == "rzp_test_unit_key_id"
            assert "secret" not in json.dumps(order_body).lower()

            # Invalid signature MUST be rejected (400) and leave booking unconfirmed
            with patch("app.api.v1.endpoints.trials.verify_payment_signature", return_value=False):
                bad_ver = client.post(
                    "/api/v1/payments/verify",
                    json={
                        "booking_reference": ref,
                        "provider_order_id": "order_test_001",
                        "provider_payment_id": "pay_test_001",
                        "signature": "bad_signature_value",
                    },
                )
            assert bad_ver.status_code == 400

            # Valid signature confirms booking -> CONFIRMED / PAID
            with patch("app.api.v1.endpoints.trials.verify_payment_signature", return_value=True):
                good_ver = client.post(
                    "/api/v1/payments/verify",
                    json={
                        "booking_reference": ref,
                        "provider_order_id": "order_test_001",
                        "provider_payment_id": "pay_test_001",
                        "signature": _sign_payment("order_test_001", "pay_test_001", cfg.PAYMENT_KEY_SECRET),
                    },
                )
            assert good_ver.status_code == 200
            assert good_ver.json()["booking_status"] == "CONFIRMED"
            assert good_ver.json()["payment_status"] == "PAID"

            # Owner can see the booking in /owner/trials/bookings
            owner_bookings = client.get("/api/v1/owner/trials/bookings", headers=owner_h)
            assert owner_bookings.status_code == 200
            assert len(owner_bookings.json()) == 1
            assert owner_bookings.json()[0]["booking_reference"] == ref

            # Duplicate webhook idempotency check
            wh_payload = json.dumps(
                {
                    "event": "payment.captured",
                    "payload": {"payment": {"entity": {"id": "pay_test_001", "order_id": "order_test_001", "notes": {"booking_reference": ref}}}},
                }
            ).encode("utf-8")
            wh_sig = hmac.new(cfg.PAYMENT_WEBHOOK_SECRET.encode("utf-8"), wh_payload, hashlib.sha256).hexdigest()
            wh_headers = {"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": "evt_test_001", "Content-Type": "application/json"}
            wh1 = client.post("/api/v1/payments/webhook", content=wh_payload, headers=wh_headers)
            wh2 = client.post("/api/v1/payments/webhook", content=wh_payload, headers=wh_headers)
            assert wh1.status_code == 200 and wh1.json()["duplicate"] is False
            assert wh2.status_code == 200 and wh2.json()["duplicate"] is True

            # Cancel > 24h before trial -> creates single REQUESTED refund
            cancel_resp = client.post(
                f"/api/v1/trials/bookings/{ref}/cancel",
                json={"mobile": "9840123456"},
            )
            assert cancel_resp.status_code == 200
            assert cancel_resp.json()["booking_status"] == "CANCELLED"
            assert cancel_resp.json()["refund_eligible"] is True
            assert cancel_resp.json()["refund_status"] == "REQUESTED"

            # Owner processes refund (mocked Razorpay SDK) -> PROCESSED / REFUNDED
            refunds = client.get("/api/v1/owner/refunds", headers=owner_h).json()
            assert len(refunds) == 1
            refund_id = refunds[0]["id"]
            with patch(
                "app.api.v1.endpoints.trials.create_razorpay_refund",
                return_value={"refund_id": "rfnd_test_001", "amount_paise": 19900, "currency": "INR", "status": "processed"},
            ):
                proc_resp = client.post(f"/api/v1/owner/refunds/{refund_id}/process", headers=owner_h)
            assert proc_resp.status_code == 200
            assert proc_resp.json()["refund_status"] == "PROCESSED"
            assert proc_resp.json()["payment_status"] == "REFUNDED"

            # Duplicate refund processing MUST be blocked (409)
            dup_ref = client.post(f"/api/v1/owner/refunds/{refund_id}/process", headers=owner_h)
            assert dup_ref.status_code == 409
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()
