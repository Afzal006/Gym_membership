"""Owner-only SQL-aggregated Analytics & Reports APIs (IST date boundaries).

SECURITY & ACCURACY RULES:
  - Strictly `require_owner` on every endpoint (STAFF -> 403, Visitors -> 401).
  - Uses SQL aggregations (COUNT / SUM / CASE / GROUP BY) — no N+1 queries.
  - Zero customer PII (no phone numbers, emails, or payment secrets).
  - Uses India Standard Time (Asia/Kolkata, UTC+05:30) for all date boundaries.
  - Purely database-backed (no AI-generated conclusions).
"""

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, require_owner
from app.database.session import get_db
from app.models import (
    Customer,
    Enquiry,
    FollowUp,
    LeadStatusHistory,
    Payment,
    Profile,
    Refund,
    StaffProfile,
    TrialBooking,
)

router = APIRouter(prefix="/owner/reports", tags=["Owner Reports"])

_IST = timezone(timedelta(hours=5, minutes=30))


def _pct(numerator: int, denominator: int) -> float:
    return round((numerator / denominator) * 100.0, 2) if denominator > 0 else 0.0


def _date_bounds_utc(
    start_date: Optional[date], end_date: Optional[date]
) -> tuple[Optional[datetime], Optional[datetime]]:
    if start_date and end_date and end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_date cannot be earlier than start_date.",
        )
    start_utc = (
        datetime.combine(start_date, time.min, tzinfo=_IST).astimezone(timezone.utc)
        if start_date
        else None
    )
    end_utc = (
        datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=_IST).astimezone(
            timezone.utc
        )
        if end_date
        else None
    )
    return start_utc, end_utc


def _apply_dt_range(stmt, col, start_utc: Optional[datetime], end_utc: Optional[datetime]):
    if start_utc is not None:
        stmt = stmt.where(col >= start_utc)
    if end_utc is not None:
        stmt = stmt.where(col < end_utc)
    return stmt


def _ist_bucket_expr(col, granularity: str = "day"):
    """Return a PostgreSQL-compatible IST date_trunc expression."""
    local_ts = func.timezone("Asia/Kolkata", col)
    return func.date_trunc(granularity, local_ts)


# ==============================================================================
# 1. ENQUIRY ANALYTICS
# ==============================================================================


@router.get("/enquiries", summary="Daily/weekly/monthly enquiry analytics & sources (Owner only)")
def report_enquiries(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    source: Optional[str] = Query(default=None),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    start_utc, end_utc = _date_bounds_utc(start_date, end_date)
    filters = []
    if start_utc is not None:
        filters.append(Enquiry.created_at >= start_utc)
    if end_utc is not None:
        filters.append(Enquiry.created_at < end_utc)
    if source:
        filters.append(Enquiry.enquiry_source == source.strip())

    def _series(granularity: str) -> list[dict]:
        bucket = _ist_bucket_expr(Enquiry.created_at, granularity)
        stmt = (
            select(bucket.label("period"), func.count(Enquiry.id).label("count"))
            .where(*filters)
            .group_by(bucket)
            .order_by(bucket.asc())
        )
        return [
            {"period": row.period.date().isoformat() if hasattr(row.period, "date") else str(row.period), "count": int(row.count)}
            for row in db.execute(stmt).all()
        ]

    by_source_rows = db.execute(
        select(Enquiry.enquiry_source, func.count(Enquiry.id).label("count"))
        .where(*filters)
        .group_by(Enquiry.enquiry_source)
        .order_by(func.count(Enquiry.id).desc())
    ).all()

    # First enquiry timestamp per customer to distinguish new vs returning customer enquiries
    first_enq_sub = (
        select(
            Enquiry.customer_id,
            func.min(Enquiry.created_at).label("first_at"),
        )
        .group_by(Enquiry.customer_id)
        .subquery()
    )
    new_vs_returning = db.execute(
        select(
            func.coalesce(
                func.sum(case((Enquiry.created_at == first_enq_sub.c.first_at, 1), else_=0)), 0
            ).label("new_customer_enquiries"),
            func.coalesce(
                func.sum(case((Enquiry.created_at > first_enq_sub.c.first_at, 1), else_=0)), 0
            ).label("returning_customer_enquiries"),
        )
        .select_from(Enquiry)
        .join(first_enq_sub, Enquiry.customer_id == first_enq_sub.c.customer_id)
        .where(*filters)
    ).one()

    total = int(db.scalar(select(func.count(Enquiry.id)).where(*filters)) or 0)
    return {
        "timezone": "Asia/Kolkata",
        "filters": {
            "start_date": start_date.isoformat() if start_date else None,
            "end_date": end_date.isoformat() if end_date else None,
            "source": source,
        },
        "total_enquiries": total,
        "new_customer_enquiries": int(new_vs_returning.new_customer_enquiries or 0),
        "returning_customer_enquiries": int(new_vs_returning.returning_customer_enquiries or 0),
        "by_source": [{"source": r[0], "count": int(r[1])} for r in by_source_rows],
        "daily": _series("day"),
        "weekly": _series("week"),
        "monthly": _series("month"),
    }


# ==============================================================================
# 2. LEAD CONVERSION ANALYTICS
# ==============================================================================


@router.get("/conversions", summary="Lead funnel & conversion rates (Owner only)")
def report_conversions(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    source: Optional[str] = Query(default=None),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    start_utc, end_utc = _date_bounds_utc(start_date, end_date)
    filters = []
    if start_utc is not None:
        filters.append(Enquiry.created_at >= start_utc)
    if end_utc is not None:
        filters.append(Enquiry.created_at < end_utc)
    if source:
        filters.append(Enquiry.enquiry_source == source.strip())

    totals = db.execute(
        select(
            func.count(Enquiry.id).label("total"),
            func.coalesce(func.sum(case((Enquiry.status == "NEW", 1), else_=0)), 0).label("new"),
            func.coalesce(func.sum(case((Enquiry.status == "CONTACTED", 1), else_=0)), 0).label("contacted"),
            func.coalesce(func.sum(case((Enquiry.status == "TRIAL_BOOKED", 1), else_=0)), 0).label("trial_booked"),
            func.coalesce(func.sum(case((Enquiry.status == "TRIAL_DONE", 1), else_=0)), 0).label("trial_done"),
            func.coalesce(func.sum(case((Enquiry.status == "JOINED", 1), else_=0)), 0).label("joined"),
            func.coalesce(func.sum(case((Enquiry.status == "LOST", 1), else_=0)), 0).label("lost"),
        ).where(*filters)
    ).one()

    total_leads = int(totals.total or 0)
    joined_leads = int(totals.joined or 0)

    by_source_rows = db.execute(
        select(
            Enquiry.enquiry_source,
            func.count(Enquiry.id).label("total"),
            func.coalesce(func.sum(case((Enquiry.status == "JOINED", 1), else_=0)), 0).label("joined"),
        )
        .where(*filters)
        .group_by(Enquiry.enquiry_source)
        .order_by(func.count(Enquiry.id).desc())
    ).all()

    by_staff_rows = db.execute(
        select(
            StaffProfile.id.label("staff_profile_id"),
            Profile.full_name.label("staff_name"),
            func.count(Enquiry.id).label("total"),
            func.coalesce(func.sum(case((Enquiry.status == "JOINED", 1), else_=0)), 0).label("joined"),
        )
        .select_from(Enquiry)
        .join(StaffProfile, Enquiry.assigned_staff_id == StaffProfile.id)
        .join(Profile, StaffProfile.profile_id == Profile.id)
        .where(*filters)
        .group_by(StaffProfile.id, Profile.full_name)
    ).all()

    return {
        "formula_notes": {
            "overall_conversion_rate": "(joined_leads / total_leads) * 100",
            "by_source_conversion_rate": "(source_joined_leads / source_total_leads) * 100",
            "by_staff_conversion_rate": "(staff_joined_leads / staff_assigned_leads) * 100",
        },
        "total_leads": total_leads,
        "new_leads": int(totals.new or 0),
        "contacted_leads": int(totals.contacted or 0),
        "trial_booked_leads": int(totals.trial_booked or 0),
        "trial_completed_leads": int(totals.trial_done or 0),
        "joined_leads": joined_leads,
        "lost_leads": int(totals.lost or 0),
        "overall_conversion_rate": _pct(joined_leads, total_leads),
        "by_source": [
            {
                "source": r.enquiry_source,
                "total_leads": int(r.total),
                "joined_leads": int(r.joined),
                "conversion_rate": _pct(int(r.joined), int(r.total)),
            }
            for r in by_source_rows
        ],
        "by_staff": [
            {
                "staff_profile_id": str(r.staff_profile_id),
                "staff_name": r.staff_name,
                "assigned_leads": int(r.total),
                "joined_leads": int(r.joined),
                "conversion_rate": _pct(int(r.joined), int(r.total)),
            }
            for r in by_staff_rows
        ],
    }


# ==============================================================================
# 3. TRIAL ANALYTICS
# ==============================================================================


@router.get("/trials", summary="Trial booking & show-up analytics (Owner only)")
def report_trials(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    start_utc, end_utc = _date_bounds_utc(start_date, end_date)
    filters = []
    if start_utc is not None:
        filters.append(TrialBooking.created_at >= start_utc)
    if end_utc is not None:
        filters.append(TrialBooking.created_at < end_utc)

    row = db.execute(
        select(
            func.count(TrialBooking.id).label("total"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "CONFIRMED", 1), else_=0)), 0).label("confirmed"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "COMPLETED", 1), else_=0)), 0).label("completed"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "CANCELLED", 1), else_=0)), 0).label("cancelled"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "NO_SHOW", 1), else_=0)), 0).label("no_show"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "RESCHEDULED", 1), else_=0)), 0).label("rescheduled"),
            func.coalesce(func.sum(case((TrialBooking.booking_status == "PENDING_VERIFICATION", 1), else_=0)), 0).label("pending_verification"),
            func.coalesce(func.sum(case((TrialBooking.payment_status == "ADJUSTED", 1), else_=0)), 0).label("adjusted"),
        ).where(*filters)
    ).one()

    completed = int(row.completed or 0)
    no_show = int(row.no_show or 0)
    adjusted = int(row.adjusted or 0)

    return {
        "formula_notes": {
            "show_up_rate": "(completed / (completed + no_show)) * 100",
            "trial_to_membership_conversion_rate": "(adjusted_to_membership / completed) * 100",
        },
        "total_bookings": int(row.total or 0),
        "pending_verification": int(row.pending_verification or 0),
        "confirmed": int(row.confirmed or 0),
        "rescheduled": int(row.rescheduled or 0),
        "completed": completed,
        "cancelled": int(row.cancelled or 0),
        "no_show": no_show,
        "adjusted_to_membership": adjusted,
        "show_up_rate": _pct(completed, completed + no_show),
        "trial_to_membership_conversion_rate": _pct(adjusted, completed),
    }


# ==============================================================================
# 4. STAFF PERFORMANCE
# ==============================================================================


@router.get("/staff-performance", summary="Per-staff CRM performance report (Owner only)")
def report_staff_performance(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[dict]:
    now_utc = datetime.now(timezone.utc)

    lead_agg = (
        select(
            Enquiry.assigned_staff_id.label("staff_id"),
            func.count(Enquiry.id).label("assigned"),
            func.coalesce(func.sum(case((Enquiry.status == "CONTACTED", 1), else_=0)), 0).label("contacted"),
            func.coalesce(func.sum(case((Enquiry.status == "TRIAL_BOOKED", 1), else_=0)), 0).label("trials_booked"),
            func.coalesce(func.sum(case((Enquiry.status == "JOINED", 1), else_=0)), 0).label("joined"),
            func.coalesce(func.sum(case((Enquiry.status == "LOST", 1), else_=0)), 0).label("lost"),
        )
        .where(Enquiry.assigned_staff_id.is_not(None))
        .group_by(Enquiry.assigned_staff_id)
        .subquery()
    )

    overdue_agg = (
        select(
            FollowUp.staff_profile_id.label("staff_id"),
            func.count(FollowUp.id).label("overdue"),
        )
        .where(
            FollowUp.staff_profile_id.is_not(None),
            (
                (FollowUp.status == "OVERDUE")
                | and_(FollowUp.status == "PENDING", FollowUp.follow_up_date < now_utc)
            ),
        )
        .group_by(FollowUp.staff_profile_id)
        .subquery()
    )

    rows = db.execute(
        select(
            StaffProfile.id,
            Profile.full_name,
            StaffProfile.employee_id,
            StaffProfile.is_active,
            func.coalesce(lead_agg.c.assigned, 0).label("assigned"),
            func.coalesce(lead_agg.c.contacted, 0).label("contacted"),
            func.coalesce(lead_agg.c.trials_booked, 0).label("trials_booked"),
            func.coalesce(lead_agg.c.joined, 0).label("joined"),
            func.coalesce(lead_agg.c.lost, 0).label("lost"),
            func.coalesce(overdue_agg.c.overdue, 0).label("overdue"),
        )
        .select_from(StaffProfile)
        .join(Profile, StaffProfile.profile_id == Profile.id)
        .outerjoin(lead_agg, lead_agg.c.staff_id == StaffProfile.id)
        .outerjoin(overdue_agg, overdue_agg.c.staff_id == StaffProfile.id)
        .order_by(Profile.full_name.asc())
    ).all()

    return [
        {
            "staff_profile_id": str(r.id),
            "full_name": r.full_name,
            "employee_id": r.employee_id,
            "is_active": bool(r.is_active),
            "assigned_leads": int(r.assigned),
            "leads_contacted": int(r.contacted),
            "trials_booked": int(r.trials_booked),
            "joined_leads": int(r.joined),
            "lost_leads": int(r.lost),
            "overdue_follow_ups": int(r.overdue),
            "conversion_rate": _pct(int(r.joined), int(r.assigned)),
        }
        for r in rows
    ]


# ==============================================================================
# 5. LOST LEAD ANALYSIS
# ==============================================================================


@router.get("/lost-leads", summary="Lost lead reasons & trends (Owner only)")
def report_lost_leads(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    start_utc, end_utc = _date_bounds_utc(start_date, end_date)
    filters = [LeadStatusHistory.new_status == "LOST"]
    if start_utc is not None:
        filters.append(LeadStatusHistory.created_at >= start_utc)
    if end_utc is not None:
        filters.append(LeadStatusHistory.created_at < end_utc)

    reason_expr = func.coalesce(
        func.nullif(func.trim(LeadStatusHistory.reason), ""), "Unspecified"
    )
    reason_rows = db.execute(
        select(reason_expr.label("reason"), func.count(LeadStatusHistory.id).label("count"))
        .where(*filters)
        .group_by(reason_expr)
        .order_by(func.count(LeadStatusHistory.id).desc())
    ).all()

    bucket = _ist_bucket_expr(LeadStatusHistory.created_at, "day")
    trend_rows = db.execute(
        select(bucket.label("period"), func.count(LeadStatusHistory.id).label("count"))
        .where(*filters)
        .group_by(bucket)
        .order_by(bucket.asc())
    ).all()

    total_lost = sum(int(r.count) for r in reason_rows)
    return {
        "timezone": "Asia/Kolkata",
        "total_lost_events": total_lost,
        "by_reason": [{"reason": r.reason, "count": int(r.count)} for r in reason_rows],
        "daily_trend": [
            {"period": r.period.date().isoformat() if hasattr(r.period, "date") else str(r.period), "count": int(r.count)}
            for r in trend_rows
        ],
    }


# ==============================================================================
# 6. REVENUE & PAYMENT REPORTS
# ==============================================================================


@router.get("/revenue", summary="Verified PAID revenue, failures & refunds (Owner only)")
def report_revenue(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    start_utc, end_utc = _date_bounds_utc(start_date, end_date)
    pay_filters = []
    if start_utc is not None:
        pay_filters.append(Payment.created_at >= start_utc)
    if end_utc is not None:
        pay_filters.append(Payment.created_at < end_utc)

    # Strictly count only verified PAID (or ADJUSTED, which originated as verified PAID)
    pay_summary = db.execute(
        select(
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                Payment.payment_status.in_(("PAID", "ADJUSTED")),
                                Payment.verified_at.is_not(None),
                            ),
                            Payment.amount,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("verified_paid_revenue"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                Payment.payment_status.in_(("PAID", "ADJUSTED")),
                                Payment.verified_at.is_not(None),
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("successful_count"),
            func.coalesce(
                func.sum(case((Payment.payment_status == "FAILED", 1), else_=0)), 0
            ).label("failed_count"),
        ).where(*pay_filters)
    ).one()

    refund_summary = db.execute(
        select(
            func.coalesce(
                func.sum(case((Refund.refund_status == "PROCESSED", Refund.amount), else_=0)), 0
            ).label("refunded_amount"),
            func.coalesce(
                func.sum(
                    case(
                        (Refund.refund_status.in_(("REQUESTED", "APPROVED")), Refund.amount),
                        else_=0,
                    )
                ),
                0,
            ).label("pending_refund_amount"),
        )
    ).one()

    def _rev_series(granularity: str) -> list[dict]:
        bucket = _ist_bucket_expr(Payment.verified_at, granularity)
        stmt = (
            select(
                bucket.label("period"),
                func.coalesce(func.sum(Payment.amount), 0).label("amount"),
                func.count(Payment.id).label("count"),
            )
            .where(
                Payment.payment_status.in_(("PAID", "ADJUSTED")),
                Payment.verified_at.is_not(None),
                *([Payment.verified_at >= start_utc] if start_utc else []),
                *([Payment.verified_at < end_utc] if end_utc else []),
            )
            .group_by(bucket)
            .order_by(bucket.asc())
        )
        return [
            {
                "period": r.period.date().isoformat() if hasattr(r.period, "date") else str(r.period),
                "amount": str(Decimal(str(r.amount))),
                "count": int(r.count),
            }
            for r in db.execute(stmt).all()
        ]

    return {
        "currency": "INR",
        "timezone": "Asia/Kolkata",
        "total_paid_revenue": str(Decimal(str(pay_summary.verified_paid_revenue))),
        "successful_payment_count": int(pay_summary.successful_count or 0),
        "failed_payment_count": int(pay_summary.failed_count or 0),
        "refunded_amount": str(Decimal(str(refund_summary.refunded_amount))),
        "pending_refund_amount": str(Decimal(str(refund_summary.pending_refund_amount))),
        "daily": _rev_series("day"),
        "weekly": _rev_series("week"),
        "monthly": _rev_series("month"),
    }
