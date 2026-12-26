"""Trial Slot Management, Concurrency-Safe Booking & Verified Payment Endpoints.

BUSINESS & SECURITY RULES:
  - Reuses existing tables: trial_slots, trial_bookings, booking_status_history,
    payments, refunds, payment_webhook_events, customers.
  - Row-level locking (`SELECT ... FOR UPDATE`) prevents double-booking the final slot.
  - Trial fee is ₹199 (INR, stored as Decimal / Numeric(10, 2)).
  - Paid booking is confirmed ONLY after server-side signature/webhook verification.
  - Reschedule & cancel allowed up to 2 hours before slot start.
  - Refund requested ONLY for PAID cancellations > 24 hours before slot start (no duplicates).
  - Membership ₹199 fee adjustment allowed ONCE within 7 days after trial date.
  - Webhook idempotency enforced via unique `payment_webhook_events.provider_event_id`.
  - Visitors cannot list or enumerate other customers' bookings or payments.
"""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import json
import secrets
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import AuthenticatedUser, require_owner
from app.database.session import get_db
from app.models import (
    AuditLog,
    BookingStatusHistory,
    Customer,
    Payment,
    PaymentWebhookEvent,
    Refund,
    TrialBooking,
    TrialSlot,
)
from app.schemas.trials import (
    PaymentOrderCreateRequest,
    PaymentOrderCreateResponse,
    PaymentVerifyRequest,
    TrialBookingCancelRequest,
    TrialBookingCreateRequest,
    TrialBookingLookupRequest,
    TrialBookingPublicResponse,
    TrialBookingRescheduleRequest,
    TrialSlotCreateRequest,
    TrialSlotPublicResponse,
    TrialSlotUpdateRequest,
)
from app.services.payment_service import (
    create_razorpay_refund,
    create_razorpay_order,
    verify_payment_signature,
    verify_webhook_signature,
)

router = APIRouter(tags=["Trials & Payments"])

_IST_OFFSET = timezone(timedelta(hours=5, minutes=30))
_ACTIVE_BOOKING_STATUSES = ("PENDING_VERIFICATION", "CONFIRMED", "RESCHEDULED", "COMPLETED")
_RESCHEDULE_CANCEL_CUTOFF = timedelta(hours=2)
_REFUND_ELIGIBILITY_CUTOFF = timedelta(hours=24)
_MEMBERSHIP_ADJUSTMENT_WINDOW = timedelta(days=7)


def _trial_fee() -> Decimal:
    return Decimal(str(get_settings().TRIAL_FEE_INR))


def _slot_start_utc(slot: TrialSlot) -> datetime:
    """Interpret gym slot date/time as IST (Asia/Kolkata) and convert to UTC."""
    return datetime.combine(slot.slot_date, slot.start_time, tzinfo=_IST_OFFSET).astimezone(
        timezone.utc
    )


def _booked_count(db: Session, slot_id: uuid.UUID) -> int:
    return int(
        db.scalar(
            select(func.count(TrialBooking.id)).where(
                TrialBooking.trial_slot_id == slot_id,
                TrialBooking.booking_status.in_(_ACTIVE_BOOKING_STATUSES),
            )
        )
        or 0
    )


def _to_slot_response(db: Session, slot: TrialSlot) -> TrialSlotPublicResponse:
    booked = _booked_count(db, slot.id)
    remaining = max(0, slot.capacity - booked)
    return TrialSlotPublicResponse(
        id=slot.id,
        slot_date=slot.slot_date,
        start_time=slot.start_time.strftime("%H:%M"),
        end_time=slot.end_time.strftime("%H:%M"),
        capacity=slot.capacity,
        booked_count=booked,
        remaining_capacity=remaining,
        is_active=slot.is_active,
    )


def _generate_booking_reference() -> str:
    return f"FZ-TR-{secrets.token_hex(3).upper()}"


def _to_booking_response(
    booking: TrialBooking,
    *,
    message: str,
    refund_eligible: Optional[bool] = None,
    refund_status: Optional[str] = None,
) -> TrialBookingPublicResponse:
    slot = booking.trial_slot
    return TrialBookingPublicResponse(
        booking_reference=booking.booking_reference,
        booking_status=booking.booking_status,
        payment_status=booking.payment_status,
        amount=booking.amount,
        currency="INR",
        slot_date=slot.slot_date if slot else None,
        start_time=slot.start_time.strftime("%H:%M") if slot else None,
        end_time=slot.end_time.strftime("%H:%M") if slot else None,
        fitness_goal=booking.fitness_goal,
        payment_configured=get_settings().is_payment_configured,
        refund_eligible=refund_eligible,
        refund_status=refund_status,
        message=message,
    )


def _load_booking_for_visitor(
    db: Session, booking_reference: str, mobile: str
) -> TrialBooking:
    booking = db.scalar(
        select(TrialBooking)
        .options(
            selectinload(TrialBooking.customer),
            selectinload(TrialBooking.trial_slot),
            selectinload(TrialBooking.payments).selectinload(Payment.refunds),
        )
        .where(TrialBooking.booking_reference == booking_reference.strip().upper())
    )
    if booking is None or booking.customer.phone != mobile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found for this booking reference and mobile number.",
        )
    return booking


# ==============================================================================
# PUBLIC TRIAL SLOT & BOOKING ENDPOINTS
# ==============================================================================


@router.get(
    "/trials/slots",
    response_model=list[TrialSlotPublicResponse],
    summary="List active trial slots with real remaining capacity",
)
def list_public_trial_slots(
    slot_date: Optional[date] = Query(default=None, description="Filter by YYYY-MM-DD"),
    db: Session = Depends(get_db),
) -> list[TrialSlotPublicResponse]:
    stmt = (
        select(TrialSlot)
        .where(TrialSlot.is_active.is_(True))
        .order_by(TrialSlot.slot_date.asc(), TrialSlot.start_time.asc())
    )
    if slot_date is not None:
        stmt = stmt.where(TrialSlot.slot_date == slot_date)
    else:
        today_ist = datetime.now(_IST_OFFSET).date()
        stmt = stmt.where(TrialSlot.slot_date >= today_ist)

    slots = db.scalars(stmt).all()
    return [_to_slot_response(db, s) for s in slots]


@router.post(
    "/trials/bookings",
    response_model=TrialBookingPublicResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Reserve a trial slot safely (row-locked; payment verified server-side)",
)
def create_trial_booking(
    payload: TrialBookingCreateRequest,
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    settings = get_settings()
    fee = _trial_fee()

    # Row-level lock prevents simultaneous bookings from overbooking the last spot.
    slot = db.scalar(
        select(TrialSlot)
        .where(TrialSlot.id == payload.trial_slot_id)
        .with_for_update()
    )
    if slot is None or not slot.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected trial slot is not available.",
        )

    if _slot_start_utc(slot) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book a trial slot that has already started or passed.",
        )

    booked = _booked_count(db, slot.id)
    if booked >= slot.capacity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Selected trial slot is already full. Please choose another slot.",
        )

    # Reuse existing customer record by unique mobile number.
    customer = db.scalar(select(Customer).where(Customer.phone == payload.mobile))
    if customer is None:
        customer = Customer(
            full_name=payload.full_name,
            phone=payload.mobile,
            email=payload.email,
            fitness_goal=payload.fitness_goal,
        )
        db.add(customer)
        db.flush()
    else:
        if payload.email and not customer.email:
            customer.email = payload.email
        if payload.fitness_goal and not customer.fitness_goal:
            customer.fitness_goal = payload.fitness_goal

    # Prevent duplicate active booking for the same customer and slot.
    duplicate = db.scalar(
        select(TrialBooking).where(
            TrialBooking.customer_id == customer.id,
            TrialBooking.trial_slot_id == slot.id,
            TrialBooking.booking_status.in_(_ACTIVE_BOOKING_STATUSES),
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"You already have an active booking ({duplicate.booking_reference}) "
                "for this time slot."
            ),
        )

    booking = TrialBooking(
        booking_reference=_generate_booking_reference(),
        customer_id=customer.id,
        trial_slot_id=slot.id,
        booking_status="PENDING_VERIFICATION",
        amount=fee,
        payment_status="PENDING",
        fitness_goal=payload.fitness_goal,
    )
    db.add(booking)
    db.flush()

    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            previous_status=None,
            new_status="PENDING_VERIFICATION",
        )
    )

    if settings.is_payment_configured:
        db.add(
            Payment(
                booking_id=booking.id,
                provider=settings.PAYMENT_PROVIDER.strip().lower(),
                amount=fee,
                currency="INR",
                payment_status="PENDING",
            )
        )

    db.commit()
    db.refresh(booking)

    msg = (
        "Trial slot reserved. Complete the ₹199 payment to confirm your booking."
        if settings.is_payment_configured
        else (
            "Trial slot reserved with status PENDING_VERIFICATION. "
            "Online payment provider is not configured yet, so no payment has been collected."
        )
    )
    return _to_booking_response(booking, message=msg)


@router.post(
    "/trials/bookings/lookup",
    response_model=TrialBookingPublicResponse,
    summary="Look up a visitor's own trial booking by reference + mobile",
)
def lookup_trial_booking(
    payload: TrialBookingLookupRequest,
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    booking = _load_booking_for_visitor(db, payload.booking_reference, payload.mobile)
    refund_status = None
    for p in booking.payments:
        if p.refunds:
            refund_status = p.refunds[0].refund_status
            break
    return _to_booking_response(
        booking,
        refund_status=refund_status,
        message="Booking details retrieved.",
    )


@router.post(
    "/trials/bookings/{booking_reference}/reschedule",
    response_model=TrialBookingPublicResponse,
    summary="Reschedule a trial booking up to 2 hours before the current slot",
)
def reschedule_trial_booking(
    booking_reference: str,
    payload: TrialBookingRescheduleRequest,
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    booking = _load_booking_for_visitor(db, booking_reference, payload.mobile)

    if booking.booking_status in ("CANCELLED", "COMPLETED", "NO_SHOW"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reschedule a booking with status {booking.booking_status}.",
        )

    if booking.trial_slot_id == payload.new_trial_slot_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New slot must be different from your current slot.",
        )

    now_utc = datetime.now(timezone.utc)
    if _slot_start_utc(booking.trial_slot) - now_utc < _RESCHEDULE_CANCEL_CUTOFF:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Rescheduling is allowed only up to 2 hours before the trial slot.",
        )

    # Lock both slots in deterministic UUID order to prevent deadlocks.
    slot_ids = sorted([booking.trial_slot_id, payload.new_trial_slot_id])
    locked_slots = {
        s.id: s
        for s in db.scalars(
            select(TrialSlot).where(TrialSlot.id.in_(slot_ids)).with_for_update()
        ).all()
    }
    new_slot = locked_slots.get(payload.new_trial_slot_id)
    if new_slot is None or not new_slot.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requested new trial slot is not available.",
        )
    if _slot_start_utc(new_slot) <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot reschedule to a slot that has already started or passed.",
        )
    if _booked_count(db, new_slot.id) >= new_slot.capacity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Requested new trial slot is full.",
        )

    previous_status = booking.booking_status
    booking.trial_slot_id = new_slot.id
    booking.booking_status = "RESCHEDULED"
    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            previous_status=previous_status,
            new_status="RESCHEDULED",
        )
    )
    db.commit()
    db.refresh(booking)
    return _to_booking_response(
        booking,
        message="Your trial booking has been rescheduled.",
    )


@router.post(
    "/trials/bookings/{booking_reference}/cancel",
    response_model=TrialBookingPublicResponse,
    summary="Cancel a trial booking up to 2 hours before slot (refund request if > 24h & paid)",
)
def cancel_trial_booking(
    booking_reference: str,
    payload: TrialBookingCancelRequest,
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    booking = _load_booking_for_visitor(db, booking_reference, payload.mobile)

    if booking.booking_status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This booking is already cancelled.",
        )
    if booking.booking_status in ("COMPLETED", "NO_SHOW"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel a booking with status {booking.booking_status}.",
        )

    now_utc = datetime.now(timezone.utc)
    time_until_slot = _slot_start_utc(booking.trial_slot) - now_utc
    if time_until_slot < _RESCHEDULE_CANCEL_CUTOFF:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cancellation is allowed only up to 2 hours before the trial slot.",
        )

    previous_status = booking.booking_status
    booking.booking_status = "CANCELLED"
    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            previous_status=previous_status,
            new_status="CANCELLED",
        )
    )

    refund_eligible = False
    refund_status: Optional[str] = None
    paid_payment = next((p for p in booking.payments if p.payment_status == "PAID"), None)
    if paid_payment is not None and time_until_slot > _REFUND_ELIGIBILITY_CUTOFF:
        refund_eligible = True
        existing_refund = db.scalar(
            select(Refund).where(Refund.payment_id == paid_payment.id)
        )
        if existing_refund is None:
            refund = Refund(
                payment_id=paid_payment.id,
                refund_reference=f"FZ-RF-{secrets.token_hex(4).upper()}",
                amount=paid_payment.amount,
                refund_status="REQUESTED",
            )
            db.add(refund)
            refund_status = "REQUESTED"
        else:
            refund_status = existing_refund.refund_status

    db.commit()
    db.refresh(booking)

    msg = (
        "Booking cancelled. Because you cancelled more than 24 hours in advance, "
        "a ₹199 refund request has been created."
        if refund_eligible
        else (
            "Booking cancelled. No automatic refund applies because either payment was not "
            "completed or cancellation was within 24 hours of the trial."
        )
    )
    return _to_booking_response(
        booking,
        refund_eligible=refund_eligible,
        refund_status=refund_status,
        message=msg,
    )


# ==============================================================================
# SERVER-SIDE PAYMENT VERIFICATION & IDEMPOTENT WEBHOOK
# ==============================================================================


@router.post(
    "/payments/create-order",
    response_model=PaymentOrderCreateResponse,
    summary="Create a Razorpay Test Mode order for a ₹199 trial booking",
)
def create_payment_order(
    payload: PaymentOrderCreateRequest,
    db: Session = Depends(get_db),
) -> PaymentOrderCreateResponse:
    settings = get_settings()
    if settings.is_razorpay_live_key_present:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Live Razorpay keys are blocked. Configure Test Mode credentials (rzp_test_*) in backend/.env.",
        )
    if not settings.is_payment_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Razorpay Test Mode is not configured yet. Add PAYMENT_PROVIDER=razorpay, "
                "PAYMENT_KEY_ID (rzp_test_*), and PAYMENT_KEY_SECRET to backend/.env."
            ),
        )

    booking = _load_booking_for_visitor(db, payload.booking_reference, payload.mobile)
    if booking.booking_status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create a payment order for a cancelled booking.",
        )
    if booking.payment_status == "PAID":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This booking has already been paid and confirmed.",
        )

    try:
        order = create_razorpay_order(
            amount_inr=booking.amount,
            receipt=booking.booking_reference,
            notes={
                "booking_reference": booking.booking_reference,
                "purpose": "FITZONE_TRIAL_FEE",
            },
            settings=settings,
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create Razorpay Test Mode order: {type(exc).__name__}",
        ) from exc

    payment = booking.payments[0] if booking.payments else None
    if payment is None:
        payment = Payment(
            booking_id=booking.id,
            provider="razorpay",
            amount=booking.amount,
            currency=order["currency"],
            payment_status="PENDING",
        )
        db.add(payment)

    # Store the Razorpay order ID safely in the existing unique column while PENDING
    payment.provider = "razorpay"
    payment.provider_payment_id = f"order:{order['order_id']}"
    payment.payment_status = "PENDING"
    db.commit()

    return PaymentOrderCreateResponse(
        key_id=settings.PAYMENT_KEY_ID.strip(),
        order_id=order["order_id"],
        amount_paise=order["amount_paise"],
        currency=order["currency"],
        booking_reference=booking.booking_reference,
        customer_name=booking.customer.full_name,
        customer_email=booking.customer.email,
        customer_phone=booking.customer.phone,
    )


@router.post(
    "/payments/verify",
    response_model=TrialBookingPublicResponse,
    summary="Verify Razorpay payment signature server-side and confirm booking",
)
def verify_payment(
    payload: PaymentVerifyRequest,
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    settings = get_settings()
    if settings.is_razorpay_live_key_present:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Live Razorpay keys are blocked. Use Test Mode credentials only.",
        )
    if not settings.is_payment_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay Test Mode is not configured on the backend.",
        )

    booking = db.scalar(
        select(TrialBooking)
        .options(selectinload(TrialBooking.trial_slot), selectinload(TrialBooking.payments))
        .where(TrialBooking.booking_reference == payload.booking_reference.strip().upper())
        .with_for_update()
    )
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if booking.payment_status == "PAID":
        return _to_booking_response(booking, message="Payment already verified and booking confirmed.")

    payment = booking.payments[0] if booking.payments else None
    if payment and payment.provider_payment_id and payment.provider_payment_id.startswith("order:"):
        stored_order_id = payment.provider_payment_id.split("order:", 1)[1]
        if stored_order_id != payload.provider_order_id.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order ID does not match this booking.",
            )

    if not verify_payment_signature(
        order_id=payload.provider_order_id,
        payment_id=payload.provider_payment_id,
        signature=payload.signature,
        settings=settings,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Razorpay payment signature verification failed. Booking remains unconfirmed.",
        )

    existing_paid = db.scalar(
        select(Payment).where(Payment.provider_payment_id == payload.provider_payment_id)
    )
    if existing_paid is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment ID has already been processed.",
        )

    if payment is None:
        payment = Payment(
            booking_id=booking.id,
            provider="razorpay",
            amount=booking.amount,
            currency="INR",
        )
        db.add(payment)

    payment.provider_payment_id = payload.provider_payment_id
    payment.payment_status = "PAID"
    payment.verified_at = datetime.now(timezone.utc)

    previous_status = booking.booking_status
    booking.payment_status = "PAID"
    booking.booking_status = "CONFIRMED"
    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            previous_status=previous_status,
            new_status="CONFIRMED",
        )
    )
    db.commit()
    db.refresh(booking)
    return _to_booking_response(
        booking,
        message="Razorpay Test Mode payment verified server-side. Your trial booking is confirmed!",
    )


@router.post(
    "/payments/webhook",
    summary="Idempotent Razorpay webhook handler",
)
async def payment_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(default=None),
    x_razorpay_event_id: Optional[str] = Header(default=None),
    x_webhook_signature: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    if not settings.PAYMENT_WEBHOOK_SECRET.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="PAYMENT_WEBHOOK_SECRET is not configured in backend/.env.",
        )

    raw_body = await request.body()
    sig = x_razorpay_signature or x_webhook_signature or ""
    if not verify_webhook_signature(
        raw_body=raw_body,
        signature_header=sig,
        settings=settings,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay webhook signature.",
        )

    try:
        event_data = json.loads(raw_body.decode("utf-8"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON webhook payload.",
        ) from exc

    provider_event_id = (
        (x_razorpay_event_id or "").strip()
        or str(event_data.get("event_id") or "").strip()
    )
    event_type = str(event_data.get("event") or event_data.get("event_type") or "unknown").strip()
    if not provider_event_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook missing X-Razorpay-Event-Id / event_id.",
        )

    # Idempotency guard using unique provider_event_id
    webhook_event = PaymentWebhookEvent(
        provider_event_id=provider_event_id,
        event_type=event_type,
        processing_status="RECEIVED",
    )
    db.add(webhook_event)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        return {"received": True, "duplicate": True, "event_id": provider_event_id}

    # Reconcile Razorpay payment entity against stored booking/payment records
    pay_entity = (
        event_data.get("payload", {})
        .get("payment", {})
        .get("entity", {})
    )
    order_id = pay_entity.get("order_id")
    rzp_payment_id = pay_entity.get("id")
    notes = pay_entity.get("notes") or {}
    booking_ref = notes.get("booking_reference")

    booking: Optional[TrialBooking] = None
    if booking_ref:
        booking = db.scalar(
            select(TrialBooking)
            .options(selectinload(TrialBooking.payments))
            .where(TrialBooking.booking_reference == str(booking_ref).strip().upper())
            .with_for_update()
        )
    elif order_id:
        pay_row = db.scalar(
            select(Payment).where(Payment.provider_payment_id == f"order:{order_id}")
        )
        if pay_row:
            booking = db.scalar(
                select(TrialBooking)
                .options(selectinload(TrialBooking.payments))
                .where(TrialBooking.id == pay_row.booking_id)
                .with_for_update()
            )

    if booking is not None:
        payment = booking.payments[0] if booking.payments else None
        if event_type in ("payment.captured", "order.paid") and booking.payment_status != "PAID":
            if payment is None:
                payment = Payment(
                    booking_id=booking.id,
                    provider="razorpay",
                    amount=booking.amount,
                    currency="INR",
                )
                db.add(payment)
            if rzp_payment_id:
                payment.provider_payment_id = str(rzp_payment_id)
            payment.payment_status = "PAID"
            payment.verified_at = datetime.now(timezone.utc)
            prev = booking.booking_status
            booking.payment_status = "PAID"
            booking.booking_status = "CONFIRMED"
            db.add(
                BookingStatusHistory(
                    booking_id=booking.id,
                    previous_status=prev,
                    new_status="CONFIRMED",
                )
            )
        elif event_type == "payment.failed" and booking.payment_status == "PENDING":
            if payment is not None:
                payment.payment_status = "FAILED"
            booking.payment_status = "FAILED"

    # Reconcile Razorpay refund webhook events idempotently
    if event_type in ("refund.processed", "refund.failed"):
        refund_entity = (
            event_data.get("payload", {})
            .get("refund", {})
            .get("entity", {})
        )
        rzp_refund_id = str(refund_entity.get("id") or "").strip()
        rzp_pay_id = str(refund_entity.get("payment_id") or "").strip()
        refund_row: Optional[Refund] = None
        if rzp_refund_id:
            refund_row = db.scalar(
                select(Refund)
                .options(selectinload(Refund.payment).selectinload(Payment.booking))
                .where(Refund.refund_reference == rzp_refund_id)
                .with_for_update()
            )
        if refund_row is None and rzp_pay_id:
            pay_match = db.scalar(
                select(Payment).where(Payment.provider_payment_id == rzp_pay_id)
            )
            if pay_match is not None:
                refund_row = db.scalar(
                    select(Refund)
                    .options(selectinload(Refund.payment).selectinload(Payment.booking))
                    .where(Refund.payment_id == pay_match.id)
                    .with_for_update()
                )

        if refund_row is not None and refund_row.refund_status != "PROCESSED":
            if event_type == "refund.processed":
                refund_row.refund_status = "PROCESSED"
                if rzp_refund_id:
                    refund_row.refund_reference = rzp_refund_id
                refund_row.payment.payment_status = "REFUNDED"
                refund_row.payment.booking.payment_status = "REFUNDED"
            elif event_type == "refund.failed":
                refund_row.refund_status = "REJECTED"

    webhook_event.processing_status = "PROCESSED"
    webhook_event.processed_at = datetime.now(timezone.utc)
    db.commit()
    return {"received": True, "duplicate": False, "event_id": provider_event_id, "event": event_type}


# ==============================================================================
# OWNER-ONLY TRIAL SLOT MANAGEMENT & 7-DAY MEMBERSHIP ADJUSTMENT
# ==============================================================================


@router.get(
    "/owner/trial-slots",
    response_model=list[TrialSlotPublicResponse],
    summary="List all trial slots including inactive ones (Owner only)",
)
def owner_list_trial_slots(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[TrialSlotPublicResponse]:
    slots = db.scalars(
        select(TrialSlot).order_by(TrialSlot.slot_date.desc(), TrialSlot.start_time.asc())
    ).all()
    return [_to_slot_response(db, s) for s in slots]


@router.get(
    "/owner/trials/bookings",
    summary="List all trial bookings with customer and slot details (Owner only)",
)
def owner_list_trial_bookings(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[dict]:
    bookings = db.scalars(
        select(TrialBooking)
        .options(selectinload(TrialBooking.customer), selectinload(TrialBooking.trial_slot))
        .order_by(TrialBooking.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [
        {
            "id": str(b.id),
            "booking_reference": b.booking_reference,
            "customer_name": b.customer.full_name if b.customer else "Unknown",
            "customer_mobile": b.customer.phone if b.customer else "",
            "slot_id": str(b.trial_slot_id),
            "slot_date": b.trial_slot.slot_date.isoformat() if b.trial_slot else None,
            "start_time": b.trial_slot.start_time.strftime("%H:%M") if b.trial_slot else None,
            "end_time": b.trial_slot.end_time.strftime("%H:%M") if b.trial_slot else None,
            "booking_status": b.booking_status,
            "payment_status": b.payment_status,
            "amount": str(b.amount),
            "fitness_goal": b.fitness_goal,
            "created_at": b.created_at.isoformat(),
        }
        for b in bookings
    ]


@router.post(
    "/owner/trial-slots",
    response_model=TrialSlotPublicResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a trial slot (Owner only)",
)
def owner_create_trial_slot(
    payload: TrialSlotCreateRequest,
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> TrialSlotPublicResponse:
    if payload.end_time <= payload.start_time:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_time must be after start_time.",
        )
    slot = TrialSlot(
        slot_date=payload.slot_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        capacity=payload.capacity,
        is_active=payload.is_active,
    )
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return _to_slot_response(db, slot)


@router.patch(
    "/owner/trial-slots/{slot_id}",
    response_model=TrialSlotPublicResponse,
    summary="Update a trial slot (Owner only)",
)
def owner_update_trial_slot(
    slot_id: uuid.UUID,
    payload: TrialSlotUpdateRequest,
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> TrialSlotPublicResponse:
    slot = db.scalar(select(TrialSlot).where(TrialSlot.id == slot_id))
    if slot is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trial slot not found.")

    if payload.slot_date is not None:
        slot.slot_date = payload.slot_date
    if payload.start_time is not None:
        slot.start_time = payload.start_time
    if payload.end_time is not None:
        slot.end_time = payload.end_time
    if payload.capacity is not None:
        booked = _booked_count(db, slot.id)
        if payload.capacity < booked:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Capacity cannot be lower than current active bookings ({booked}).",
            )
        slot.capacity = payload.capacity
    if payload.is_active is not None:
        slot.is_active = payload.is_active

    if slot.end_time <= slot.start_time:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_time must be after start_time.",
        )

    db.commit()
    db.refresh(slot)
    return _to_slot_response(db, slot)


@router.post(
    "/owner/trial-slots/{slot_id}/deactivate",
    response_model=TrialSlotPublicResponse,
    summary="Deactivate a trial slot (Owner only)",
)
def owner_deactivate_trial_slot(
    slot_id: uuid.UUID,
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> TrialSlotPublicResponse:
    slot = db.scalar(select(TrialSlot).where(TrialSlot.id == slot_id))
    if slot is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trial slot not found.")

    slot.is_active = False
    db.commit()
    db.refresh(slot)
    return _to_slot_response(db, slot)


@router.post(
    "/owner/trials/bookings/{booking_reference}/adjust-membership",
    response_model=TrialBookingPublicResponse,
    summary="Adjust ₹199 trial fee against membership once within 7 days (Owner only)",
)
def owner_adjust_trial_fee_to_membership(
    booking_reference: str,
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> TrialBookingPublicResponse:
    booking = db.scalar(
        select(TrialBooking)
        .options(selectinload(TrialBooking.trial_slot), selectinload(TrialBooking.payments))
        .where(TrialBooking.booking_reference == booking_reference.strip().upper())
        .with_for_update()
    )
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if booking.payment_status == "ADJUSTED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This ₹199 trial fee has already been adjusted against a membership.",
        )
    if booking.payment_status != "PAID":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PAID trial bookings are eligible for membership fee adjustment.",
        )

    trial_time = _slot_start_utc(booking.trial_slot)
    if datetime.now(timezone.utc) - trial_time > _MEMBERSHIP_ADJUSTMENT_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The 7-day window to adjust the ₹199 trial fee has expired.",
        )

    booking.payment_status = "ADJUSTED"
    for p in booking.payments:
        if p.payment_status == "PAID":
            p.payment_status = "ADJUSTED"
            break

    db.commit()
    db.refresh(booking)
    return _to_booking_response(
        booking,
        message="₹199 trial fee has been adjusted against membership (one-time).",
    )


# ==============================================================================
# OWNER-ONLY: RAZORPAY REFUND MANAGEMENT (Test Mode)
# ==============================================================================


@router.get(
    "/owner/refunds",
    summary="List all refund requests linked to trial bookings and payments (Owner only)",
)
def owner_list_refunds(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[dict]:
    rows = db.scalars(
        select(Refund)
        .options(selectinload(Refund.payment).selectinload(Payment.booking))
        .order_by(Refund.created_at.desc())
    ).all()
    return [
        {
            "id": str(r.id),
            "refund_reference": r.refund_reference,
            "payment_id": str(r.payment_id),
            "provider_payment_id": r.payment.provider_payment_id if r.payment else None,
            "booking_reference": (
                r.payment.booking.booking_reference
                if r.payment and r.payment.booking
                else None
            ),
            "amount": str(r.amount),
            "refund_status": r.refund_status,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post(
    "/owner/refunds/{refund_id}/process",
    summary="Process an eligible ₹199 refund request via Razorpay Test Mode (Owner only)",
)
def owner_process_refund(
    refund_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    if settings.is_razorpay_live_key_present:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Live Razorpay keys are blocked. Use Test Mode credentials (rzp_test_*) only.",
        )
    if not settings.is_payment_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay Test Mode is not configured in backend/.env.",
        )

    refund = db.scalar(
        select(Refund)
        .options(selectinload(Refund.payment).selectinload(Payment.booking))
        .where(Refund.id == refund_id)
        .with_for_update()
    )
    if refund is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Refund request not found.")

    if refund.refund_status == "PROCESSED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This refund has already been processed.",
        )
    if refund.refund_status not in ("REQUESTED", "APPROVED"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot process a refund with status {refund.refund_status}.",
        )

    payment = refund.payment
    booking = payment.booking if payment else None
    if payment is None or booking is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Refund is not linked to a valid payment and booking.",
        )
    if payment.payment_status != "PAID" or payment.verified_at is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only verified PAID payments can be refunded.",
        )
    if not payment.provider_payment_id or payment.provider_payment_id.startswith("order:"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment does not have a verified Razorpay payment ID.",
        )
    if booking.booking_status != "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Refunds can be processed only for cancelled bookings.",
        )

    try:
        rzp_refund = create_razorpay_refund(
            payment_id=payment.provider_payment_id,
            amount_inr=refund.amount,
            receipt=booking.booking_reference,
            notes={
                "booking_reference": booking.booking_reference,
                "refund_record_id": str(refund.id),
            },
            settings=settings,
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay refund initiation failed: {type(exc).__name__}",
        ) from exc

    refund.refund_reference = rzp_refund["refund_id"]
    rzp_status = rzp_refund["status"]

    # Never mark a refund PROCESSED before provider confirms it.
    if rzp_status == "processed":
        refund.refund_status = "PROCESSED"
        payment.payment_status = "REFUNDED"
        booking.payment_status = "REFUNDED"
        audit_action = "REFUND_PROCESSED"
    elif rzp_status == "failed":
        refund.refund_status = "REJECTED"
        audit_action = "REFUND_FAILED"
    else:
        refund.refund_status = "APPROVED"
        audit_action = "REFUND_PENDING"

    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action=audit_action,
            entity_type="refund",
            entity_id=str(refund.id),
            details={
                "booking_reference": booking.booking_reference,
                "razorpay_refund_id": rzp_refund["refund_id"],
                "provider_status": rzp_status,
                "amount": str(refund.amount),
            },
        )
    )
    db.commit()
    db.refresh(refund)

    return {
        "id": str(refund.id),
        "booking_reference": booking.booking_reference,
        "razorpay_refund_id": refund.refund_reference,
        "provider_status": rzp_status,
        "refund_status": refund.refund_status,
        "payment_status": payment.payment_status,
        "amount": str(refund.amount),
    }


@router.post(
    "/owner/refunds/{refund_id}/reject",
    summary="Reject a refund request (Owner only)",
)
def owner_reject_refund(
    refund_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    refund = db.scalar(select(Refund).where(Refund.id == refund_id).with_for_update())
    if refund is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Refund request not found.")
    if refund.refund_status == "PROCESSED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot reject a refund that has already been processed.",
        )

    refund.refund_status = "REJECTED"
    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action="REFUND_REJECTED",
            entity_type="refund",
            entity_id=str(refund.id),
            details={"refund_reference": refund.refund_reference},
        )
    )
    db.commit()
    return {"id": str(refund.id), "refund_status": refund.refund_status}
