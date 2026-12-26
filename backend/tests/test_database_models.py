"""Isolated database model & constraint tests using in-memory SQLite.

These tests NEVER touch the real Supabase database.
"""

from datetime import date, time
from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.database.base import Base
import app.models  # noqa: F401
from app.models import (
    Customer,
    Enquiry,
    MembershipPlan,
    PaymentWebhookEvent,
    Profile,
    StaffProfile,
    TrialBooking,
    TrialSlot,
)


def make_test_session():
    engine = create_engine("sqlite:///:memory:")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _connection_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)()


EXPECTED_TABLES = {
    "profiles",
    "staff_profiles",
    "customers",
    "enquiries",
    "enquiry_history",
    "lead_assignments",
    "lead_notes",
    "follow_ups",
    "lead_status_history",
    "trial_slots",
    "trial_bookings",
    "booking_status_history",
    "payments",
    "payment_webhook_events",
    "refunds",
    "website_content",
    "website_content_versions",
    "membership_plans",
    "offers",
    "trainers",
    "facilities",
    "gallery_images",
    "faqs",
    "gym_settings",
    "ai_analysis_results",
    "ai_message_drafts",
    "audit_logs",
}


def test_all_27_tables_registered() -> None:
    assert EXPECTED_TABLES.issubset(set(Base.metadata.tables.keys()))
    assert len(EXPECTED_TABLES) == 27


def test_profile_role_constraint_blocks_sales_manager() -> None:
    db = make_test_session()
    db.add(
        Profile(
            full_name="Invalid Role User",
            email="sales@fitzone.demo",
            role="SALES_MANAGER",
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()


def test_customer_phone_unique_and_multiple_enquiries() -> None:
    db = make_test_session()
    customer = Customer(full_name="Ananya", phone="9840123456")
    db.add(customer)
    db.flush()

    db.add(Enquiry(customer_id=customer.id, message="First enquiry", status="NEW"))
    db.add(Enquiry(customer_id=customer.id, message="Second enquiry", status="CONTACTED"))
    db.commit()
    assert len(customer.enquiries) == 2

    db.add(Customer(full_name="Duplicate", phone="9840123456"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_enquiry_status_check_constraint() -> None:
    db = make_test_session()
    customer = Customer(full_name="Test User", phone="9840999999")
    db.add(customer)
    db.flush()

    db.add(Enquiry(customer_id=customer.id, message="Hi", status="INVALID_STATUS"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_trial_booking_uses_decimal_and_valid_slot() -> None:
    db = make_test_session()
    customer = Customer(full_name="Vikram", phone="9840555555")
    slot = TrialSlot(
        slot_date=date(2026, 12, 24),
        start_time=time(6, 0),
        end_time=time(7, 0),
        capacity=6,
    )
    db.add_all([customer, slot])
    db.flush()

    booking = TrialBooking(
        booking_reference="TR-TEST-001",
        customer_id=customer.id,
        trial_slot_id=slot.id,
        amount=Decimal("199.00"),
    )
    db.add(booking)
    db.commit()
    assert booking.amount == Decimal("199.00")
    assert booking.booking_status == "PENDING_VERIFICATION"


def test_webhook_event_idempotency_unique_constraint() -> None:
    db = make_test_session()
    db.add(PaymentWebhookEvent(provider_event_id="evt_123", event_type="payment.captured"))
    db.commit()

    db.add(PaymentWebhookEvent(provider_event_id="evt_123", event_type="payment.captured"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_membership_plan_price_must_be_non_negative() -> None:
    db = make_test_session()
    db.add(
        MembershipPlan(
            name="Bad Plan",
            price=Decimal("-100.00"),
            duration_months=1,
            includes_json=[],
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()


def test_rls_file_enables_rls_on_all_27_tables() -> None:
    rls_path = Path(__file__).resolve().parent.parent / "supabase" / "rls_policies.sql"
    sql = rls_path.read_text(encoding="utf-8")
    for table in EXPECTED_TABLES:
        assert f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY;" in sql
    # Must never grant anon access to sensitive tables
    assert "ON public.customers" not in sql
    assert "ON public.enquiries" not in sql
    assert "ON public.payments" not in sql


def test_staff_profile_relationship_works() -> None:
    db = make_test_session()
    profile = Profile(full_name="Kavya", email="staff@fitzone.demo", role="STAFF")
    db.add(profile)
    db.flush()

    sp = StaffProfile(
        profile_id=profile.id,
        employee_id="EMP-001",
        designation="Front-desk Executive",
        joining_date=date(2025, 1, 15),
    )
    db.add(sp)
    db.commit()
    assert profile.staff_profile is not None
    assert profile.staff_profile.employee_id == "EMP-001"
