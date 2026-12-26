"""Protected Staff & Owner CRM endpoints (RBAC-enforced).

ACCESS RULES:
  - STAFF: can view/update ONLY enquiries assigned to their `staff_profile_id`.
  - OWNER: can view all enquiries, assign/reassign leads, and view reports.
  - VISITORS: blocked (401 Unauthorized).
"""

from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from pydantic import BaseModel, ConfigDict, Field

from app.core.security import AuthenticatedUser, require_owner, require_staff
from app.database.session import get_db
from app.models import (
    AIAnalysisResult,
    AIMessageDraft,
    AuditLog,
    Customer,
    Enquiry,
    FollowUp,
    LeadAssignment,
    LeadNote,
    LeadStatusHistory,
    Payment,
    Refund,
    StaffProfile,
    TrialBooking,
)
from app.services.followup_draft_service import generate_followup_draft, serialize_draft
from app.services.lead_analysis_service import analyze_enquiry, serialize_ai_analysis
from app.schemas.crm import (
    CustomerSummary,
    FollowUpCreateRequest,
    FollowUpOut,
    FollowUpUpdateRequest,
    LeadAssignRequest,
    LeadDetailResponse,
    LeadNoteCreateRequest,
    LeadNoteOut,
    LeadStatusUpdateRequest,
    LeadSummaryResponse,
    OwnerReportSummaryResponse,
    TrialBookingSummaryOut,
)

router = APIRouter(tags=["Protected CRM"])


def _ensure_lead_access(enquiry: Enquiry, user: AuthenticatedUser) -> None:
    if user.is_owner:
        return
    if user.staff_profile is None or enquiry.assigned_staff_id != user.staff_profile.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this lead.",
        )


def _is_follow_up_overdue(fu: FollowUp, now_utc: datetime) -> bool:
    if fu.status == "OVERDUE":
        return True
    if fu.status != "PENDING":
        return False
    dt = fu.follow_up_date
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt < now_utc


def _to_summary(enq: Enquiry) -> LeadSummaryResponse:
    now_utc = datetime.now(timezone.utc)
    overdue_count = sum(1 for fu in enq.follow_ups if _is_follow_up_overdue(fu, now_utc))
    return LeadSummaryResponse(
        id=enq.id,
        customer=CustomerSummary(
            id=enq.customer.id,
            full_name=enq.customer.full_name,
            phone=enq.customer.phone,
            email=enq.customer.email,
            fitness_goal=enq.customer.fitness_goal,
        ),
        message=enq.message,
        preferred_contact_time=enq.preferred_contact_time,
        membership_interest=enq.membership_interest,
        enquiry_source=enq.enquiry_source,
        assigned_staff_id=enq.assigned_staff_id,
        status=enq.status,  # type: ignore[arg-type]
        overdue_follow_ups_count=overdue_count,
        created_at=enq.created_at,
        updated_at=enq.updated_at,
    )


@router.get(
    "/leads",
    response_model=list[LeadSummaryResponse],
    summary="List enquiries (Staff: assigned only; Owner: all)",
)
def list_leads(
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> list[LeadSummaryResponse]:
    stmt = (
        select(Enquiry)
        .options(selectinload(Enquiry.customer), selectinload(Enquiry.follow_ups))
        .order_by(Enquiry.created_at.desc())
    )
    if user.is_staff:
        assert user.staff_profile is not None
        stmt = stmt.where(Enquiry.assigned_staff_id == user.staff_profile.id)

    enquiries = db.scalars(stmt).all()
    return [_to_summary(e) for e in enquiries]


@router.get(
    "/leads/{enquiry_id}",
    response_model=LeadDetailResponse,
    summary="Get lead details (Staff: assigned only; Owner: all)",
)
def get_lead_detail(
    enquiry_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> LeadDetailResponse:
    enq = db.scalar(
        select(Enquiry)
        .options(
            selectinload(Enquiry.customer),
            selectinload(Enquiry.notes),
            selectinload(Enquiry.follow_ups),
            selectinload(Enquiry.trial_bookings).selectinload(TrialBooking.trial_slot),
        )
        .where(Enquiry.id == enquiry_id)
    )
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    _ensure_lead_access(enq, user)
    now_utc = datetime.now(timezone.utc)
    base = _to_summary(enq)
    return LeadDetailResponse(
        **base.model_dump(),
        notes=[
            LeadNoteOut(
                id=n.id,
                note=n.note,
                staff_profile_id=n.staff_profile_id,
                created_at=n.created_at,
            )
            for n in sorted(enq.notes, key=lambda x: x.created_at, reverse=True)
        ],
        follow_ups=[
            FollowUpOut(
                id=f.id,
                follow_up_date=f.follow_up_date,
                message_draft=f.message_draft,
                status=f.status,  # type: ignore[arg-type]
                staff_profile_id=f.staff_profile_id,
                is_overdue=_is_follow_up_overdue(f, now_utc),
            )
            for f in sorted(enq.follow_ups, key=lambda x: x.follow_up_date)
        ],
        trial_bookings=[
            TrialBookingSummaryOut(
                id=tb.id,
                booking_reference=tb.booking_reference,
                booking_status=tb.booking_status,
                payment_status=tb.payment_status,
                slot_date=tb.trial_slot.slot_date.isoformat() if tb.trial_slot else None,
                start_time=tb.trial_slot.start_time.strftime("%H:%M") if tb.trial_slot else None,
                end_time=tb.trial_slot.end_time.strftime("%H:%M") if tb.trial_slot else None,
            )
            for tb in sorted(enq.trial_bookings, key=lambda x: x.created_at, reverse=True)
        ],
    )


@router.patch(
    "/leads/{enquiry_id}/status",
    response_model=LeadSummaryResponse,
    summary="Update lead status (Staff: assigned only; Owner: all)",
)
def update_lead_status(
    enquiry_id: uuid.UUID,
    payload: LeadStatusUpdateRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> LeadSummaryResponse:
    enq = db.scalar(
        select(Enquiry).options(selectinload(Enquiry.customer)).where(Enquiry.id == enquiry_id)
    )
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    _ensure_lead_access(enq, user)
    previous = enq.status
    enq.status = payload.status
    db.add(
        LeadStatusHistory(
            enquiry_id=enq.id,
            previous_status=previous,
            new_status=payload.status,
            changed_by=user.profile.id,
            reason=payload.reason,
        )
    )
    db.commit()
    db.refresh(enq)
    return _to_summary(enq)


@router.post(
    "/leads/{enquiry_id}/notes",
    response_model=LeadNoteOut,
    status_code=status.HTTP_201_CREATED,
    summary="Add a note to a lead (Staff: assigned only; Owner: all)",
)
def add_lead_note(
    enquiry_id: uuid.UUID,
    payload: LeadNoteCreateRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> LeadNoteOut:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    _ensure_lead_access(enq, user)
    note = LeadNote(
        enquiry_id=enq.id,
        staff_profile_id=user.staff_profile.id if user.staff_profile else None,
        note=payload.note,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return LeadNoteOut(
        id=note.id,
        note=note.note,
        staff_profile_id=note.staff_profile_id,
        created_at=note.created_at,
    )


@router.post(
    "/leads/{enquiry_id}/follow-ups",
    response_model=FollowUpOut,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule a follow-up for a lead (Staff: assigned only; Owner: all)",
)
def create_follow_up(
    enquiry_id: uuid.UUID,
    payload: FollowUpCreateRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> FollowUpOut:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    _ensure_lead_access(enq, user)
    fu = FollowUp(
        enquiry_id=enq.id,
        staff_profile_id=user.staff_profile.id if user.staff_profile else enq.assigned_staff_id,
        follow_up_date=payload.follow_up_date,
        message_draft=payload.message_draft,
        status="PENDING",
    )
    db.add(fu)
    db.commit()
    db.refresh(fu)
    return FollowUpOut(
        id=fu.id,
        follow_up_date=fu.follow_up_date,
        message_draft=fu.message_draft,
        status=fu.status,  # type: ignore[arg-type]
        staff_profile_id=fu.staff_profile_id,
        is_overdue=_is_follow_up_overdue(fu, datetime.now(timezone.utc)),
    )


@router.patch(
    "/leads/{enquiry_id}/follow-ups/{follow_up_id}",
    response_model=FollowUpOut,
    summary="Update a follow-up status or date (Staff: assigned only; no delete)",
)
def update_follow_up(
    enquiry_id: uuid.UUID,
    follow_up_id: uuid.UUID,
    payload: FollowUpUpdateRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> FollowUpOut:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    _ensure_lead_access(enq, user)
    fu = db.scalar(
        select(FollowUp).where(FollowUp.id == follow_up_id, FollowUp.enquiry_id == enquiry_id)
    )
    if fu is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Follow-up not found.")

    if payload.follow_up_date is not None:
        fu.follow_up_date = payload.follow_up_date
    if payload.message_draft is not None:
        fu.message_draft = payload.message_draft
    if payload.status is not None:
        fu.status = payload.status

    db.commit()
    db.refresh(fu)
    return FollowUpOut(
        id=fu.id,
        follow_up_date=fu.follow_up_date,
        message_draft=fu.message_draft,
        status=fu.status,  # type: ignore[arg-type]
        staff_profile_id=fu.staff_profile_id,
        is_overdue=_is_follow_up_overdue(fu, datetime.now(timezone.utc)),
    )


@router.patch(
    "/leads/{enquiry_id}/assign",
    response_model=LeadSummaryResponse,
    summary="Assign or reassign a lead to an active Staff member (Owner only)",
)
def assign_lead(
    enquiry_id: uuid.UUID,
    payload: LeadAssignRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> LeadSummaryResponse:
    enq = db.scalar(
        select(Enquiry).options(selectinload(Enquiry.customer)).where(Enquiry.id == enquiry_id)
    )
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    staff = db.scalar(select(StaffProfile).where(StaffProfile.id == payload.staff_profile_id))
    if staff is None or not staff.is_active or not staff.profile.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Target staff member does not exist or is inactive.",
        )

    enq.assigned_staff_id = staff.id
    db.add(
        LeadAssignment(
            enquiry_id=enq.id,
            staff_profile_id=staff.id,
            assigned_by=owner.profile.id,
        )
    )
    db.commit()
    db.refresh(enq)
    return _to_summary(enq)


@router.get(
    "/owner/reports/summary",
    summary="Return real CRM & verified revenue summary metrics (Owner only)",
)
def owner_reports_summary(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    total_enquiries = db.scalar(select(func.count(Enquiry.id))) or 0
    total_customers = db.scalar(select(func.count(Customer.id))) or 0
    unassigned = (
        db.scalar(
            select(func.count(Enquiry.id)).where(Enquiry.assigned_staff_id.is_(None))
        )
        or 0
    )
    active_staff = (
        db.scalar(
            select(func.count(StaffProfile.id)).where(StaffProfile.is_active.is_(True))
        )
        or 0
    )
    status_rows = db.execute(
        select(Enquiry.status, func.count(Enquiry.id)).group_by(Enquiry.status)
    ).all()
    by_status = {row[0]: int(row[1]) for row in status_rows}
    trial_bookings_count = db.scalar(select(func.count(TrialBooking.id))) or 0
    total_paid_revenue = (
        db.scalar(
            select(func.coalesce(func.sum(Payment.amount), 0)).where(
                Payment.payment_status.in_(("PAID", "ADJUSTED")),
                Payment.verified_at.is_not(None),
            )
        )
        or 0
    )
    pending_refund_amount = (
        db.scalar(
            select(func.coalesce(func.sum(Refund.amount), 0)).where(
                Refund.refund_status.in_(("REQUESTED", "APPROVED"))
            )
        )
        or 0
    )

    return {
        # Backwards-compatible existing fields
        "total_enquiries": int(total_enquiries),
        "total_customers": int(total_customers),
        "unassigned_enquiries": int(unassigned),
        "active_staff_count": int(active_staff),
        "by_status": by_status,
        # Extended summary fields
        "new_enquiries": by_status.get("NEW", 0),
        "contacted_leads": by_status.get("CONTACTED", 0),
        "trial_bookings": int(trial_bookings_count),
        "joined_leads": by_status.get("JOINED", 0),
        "lost_leads": by_status.get("LOST", 0),
        "total_paid_revenue": str(total_paid_revenue),
        "pending_refund_amount": str(pending_refund_amount),
    }


@router.get(
    "/leads/{enquiry_id}/ai-analysis",
    summary="View latest AI lead analysis (Staff: assigned only; Owner: all)",
)
def get_lead_ai_analysis(
    enquiry_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    record = db.scalar(
        select(AIAnalysisResult)
        .where(AIAnalysisResult.enquiry_id == enquiry_id)
        .order_by(AIAnalysisResult.created_at.desc())
        .limit(1)
    )
    if record is None:
        return {"enquiry_id": str(enquiry_id), "analysis": None}
    return {"enquiry_id": str(enquiry_id), "analysis": serialize_ai_analysis(record)}


@router.post(
    "/leads/{enquiry_id}/ai-analysis/analyze",
    summary="Run or re-run AI lead analysis (Staff: assigned only; Owner: all)",
)
def trigger_lead_ai_analysis(
    enquiry_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(
        select(Enquiry)
        .options(selectinload(Enquiry.customer))
        .where(Enquiry.id == enquiry_id)
    )
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    record = analyze_enquiry(enquiry=enq, db=db, force_new=True)
    return {"enquiry_id": str(enquiry_id), "analysis": serialize_ai_analysis(record)}


# ==============================================================================
# AI FOLLOW-UP MESSAGE DRAFTS (Human approval required; NO auto-send)
# ==============================================================================


class DraftGenerateRequest(BaseModel):
    language: str = Field(default="English", max_length=30)


class DraftEditRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    draft_content: str = Field(..., min_length=3, max_length=2000)


def _draft_audit_info(db: Session, draft_id: str) -> tuple[dict, dict | None]:
    logs = db.scalars(
        select(AuditLog)
        .where(AuditLog.entity_type == "ai_message_draft", AuditLog.entity_id == draft_id)
        .order_by(AuditLog.created_at.desc())
    ).all()
    meta: dict = {}
    sent: dict | None = None
    for log in logs:
        if log.action == "DRAFT_GENERATED" and not meta:
            meta = log.details or {}
        if log.action == "DRAFT_MARKED_SENT" and sent is None:
            sent = {
                "sent_at": (log.details or {}).get("sent_at") or log.created_at.isoformat(),
                "sent_by": str(log.actor_profile_id) if log.actor_profile_id else None,
            }
    return meta, sent


@router.post(
    "/leads/{enquiry_id}/drafts/generate",
    status_code=status.HTTP_201_CREATED,
    summary="Generate an AI follow-up draft requiring human review (Staff: assigned; Owner: all)",
)
def generate_lead_followup_draft(
    enquiry_id: uuid.UUID,
    payload: DraftGenerateRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(
        select(Enquiry)
        .options(selectinload(Enquiry.customer), selectinload(Enquiry.notes))
        .where(Enquiry.id == enquiry_id)
    )
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    try:
        draft, meta = generate_followup_draft(
            enquiry=enq,
            language=payload.language,
            db=db,
            actor_profile_id=user.profile.id,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to generate follow-up draft: {type(exc).__name__}",
        ) from exc

    return serialize_draft(draft, meta, None)


@router.get(
    "/leads/{enquiry_id}/drafts",
    summary="List follow-up drafts for a lead (Staff: assigned only; Owner: all)",
)
def list_lead_followup_drafts(
    enquiry_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> list[dict]:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    drafts = db.scalars(
        select(AIMessageDraft)
        .where(AIMessageDraft.enquiry_id == enquiry_id)
        .order_by(AIMessageDraft.created_at.desc())
    ).all()
    results = []
    for d in drafts:
        meta, sent = _draft_audit_info(db, str(d.id))
        results.append(serialize_draft(d, meta, sent))
    return results


@router.get(
    "/leads/{enquiry_id}/drafts/{draft_id}",
    summary="View a specific follow-up draft (Staff: assigned only; Owner: all)",
)
def get_lead_followup_draft(
    enquiry_id: uuid.UUID,
    draft_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    draft = db.scalar(
        select(AIMessageDraft).where(
            AIMessageDraft.id == draft_id, AIMessageDraft.enquiry_id == enquiry_id
        )
    )
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")
    meta, sent = _draft_audit_info(db, str(draft.id))
    return serialize_draft(draft, meta, sent)


@router.patch(
    "/leads/{enquiry_id}/drafts/{draft_id}",
    summary="Edit a draft (resets APPROVED drafts back to PENDING_APPROVAL)",
)
def edit_lead_followup_draft(
    enquiry_id: uuid.UUID,
    draft_id: uuid.UUID,
    payload: DraftEditRequest,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    draft = db.scalar(
        select(AIMessageDraft).where(
            AIMessageDraft.id == draft_id, AIMessageDraft.enquiry_id == enquiry_id
        )
    )
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")

    previous_status = draft.approval_status
    draft.draft_content = payload.draft_content
    # Editing always requires re-review & re-approval
    draft.approval_status = "PENDING_APPROVAL"
    draft.approved_by = None
    draft.approved_at = None

    db.add(
        AuditLog(
            actor_profile_id=user.profile.id,
            action="DRAFT_EDITED",
            entity_type="ai_message_draft",
            entity_id=str(draft.id),
            details={"previous_status": previous_status},
        )
    )
    db.commit()
    db.refresh(draft)
    meta, sent = _draft_audit_info(db, str(draft.id))
    return serialize_draft(draft, meta, sent)


@router.post(
    "/leads/{enquiry_id}/drafts/{draft_id}/approve",
    summary="Explicitly approve a follow-up draft before manual sending",
)
def approve_lead_followup_draft(
    enquiry_id: uuid.UUID,
    draft_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    draft = db.scalar(
        select(AIMessageDraft).where(
            AIMessageDraft.id == draft_id, AIMessageDraft.enquiry_id == enquiry_id
        )
    )
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")
    if draft.approval_status == "BLOCKED_DNC":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot approve a draft blocked by Do-Not-Contact policy.",
        )

    draft.approval_status = "APPROVED"
    draft.approved_by = user.profile.id
    draft.approved_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            actor_profile_id=user.profile.id,
            action="DRAFT_APPROVED",
            entity_type="ai_message_draft",
            entity_id=str(draft.id),
            details={},
        )
    )
    db.commit()
    db.refresh(draft)
    meta, sent = _draft_audit_info(db, str(draft.id))
    return serialize_draft(draft, meta, sent)


@router.post(
    "/leads/{enquiry_id}/drafts/{draft_id}/mark-sent",
    summary="Manually confirm an APPROVED draft was sent (NO auto-sending)",
)
def mark_lead_followup_draft_sent(
    enquiry_id: uuid.UUID,
    draft_id: uuid.UUID,
    user: AuthenticatedUser = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    enq = db.scalar(select(Enquiry).where(Enquiry.id == enquiry_id))
    if enq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")
    _ensure_lead_access(enq, user)

    draft = db.scalar(
        select(AIMessageDraft).where(
            AIMessageDraft.id == draft_id, AIMessageDraft.enquiry_id == enquiry_id
        )
    )
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")
    if draft.approval_status != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only APPROVED drafts can be marked as sent manually.",
        )

    sent_at = datetime.now(timezone.utc).isoformat()
    db.add(
        AuditLog(
            actor_profile_id=user.profile.id,
            action="DRAFT_MARKED_SENT",
            entity_type="ai_message_draft",
            entity_id=str(draft.id),
            details={"sent_at": sent_at, "manual_confirmation": True},
        )
    )
    db.commit()
    meta, sent = _draft_audit_info(db, str(draft.id))
    return serialize_draft(draft, meta, sent)
