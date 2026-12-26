"""Public visitor enquiry submission endpoint.

SECURITY:
  - Only POST is exposed publicly. Visitors CANNOT list or read enquiries.
  - Enforces max 3 enquiries per phone number per UTC day inside a DB transaction.
  - Reuses existing Customer record when the same phone number submits again.
"""

from datetime import datetime, time, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import Customer, Enquiry, LeadStatusHistory
from app.schemas.enquiries import EnquiryCreateRequest, EnquiryCreateResponse
from app.services.lead_analysis_service import analyze_enquiry

router = APIRouter(prefix="/enquiries", tags=["Enquiries"])

MAX_ENQUIRIES_PER_DAY = 3


@router.post(
    "",
    response_model=EnquiryCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a public visitor enquiry",
)
def submit_enquiry(
    payload: EnquiryCreateRequest,
    db: Session = Depends(get_db),
) -> EnquiryCreateResponse:
    """Validate and save a visitor enquiry to Supabase PostgreSQL."""
    utc_now = datetime.now(timezone.utc)
    day_start = datetime.combine(utc_now.date(), time.min, tzinfo=timezone.utc)

    # 1. Reuse existing customer if phone number already exists
    customer = db.scalar(select(Customer).where(Customer.phone == payload.mobile))
    is_returning = customer is not None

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
        # Fill missing optional fields without overwriting existing staff-verified info
        if payload.email and not customer.email:
            customer.email = payload.email
        if payload.fitness_goal and not customer.fitness_goal:
            customer.fitness_goal = payload.fitness_goal

    # 2. Enforce max 3 enquiries per phone number per UTC day
    today_count = db.scalar(
        select(func.count(Enquiry.id)).where(
            Enquiry.customer_id == customer.id,
            Enquiry.created_at >= day_start,
        )
    ) or 0

    if today_count >= MAX_ENQUIRIES_PER_DAY:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Daily enquiry limit reached ({MAX_ENQUIRIES_PER_DAY} enquiries per "
                "mobile number per day). Please try again tomorrow or call the gym directly."
            ),
        )

    # 3. Create Enquiry with initial lead status = NEW
    enquiry = Enquiry(
        customer_id=customer.id,
        message=payload.message,
        preferred_contact_time=payload.preferred_contact_time,
        membership_interest=payload.membership_interest,
        enquiry_source="Website",
        status="NEW",
    )
    db.add(enquiry)
    db.flush()

    # 4. Record initial status history entry
    db.add(
        LeadStatusHistory(
            enquiry_id=enquiry.id,
            previous_status=None,
            new_status="NEW",
            reason="Initial submission via website enquiry form.",
        )
    )

    db.commit()
    db.refresh(enquiry)

    # Best-effort advisory AI analysis (never blocks enquiry submission)
    try:
        analyze_enquiry(enquiry=enquiry, db=db)
    except Exception:  # noqa: BLE001
        db.rollback()

    return EnquiryCreateResponse(
        success=True,
        message=(
            "Your repeat enquiry has been linked to your existing customer profile."
            if is_returning
            else "Thank you! Your enquiry has been received by FITZONE."
        ),
        enquiry_id=enquiry.id,
        customer_id=customer.id,
        status=enquiry.status,
        is_returning_customer=is_returning,
        enquiries_today_count=today_count + 1,
    )
