"""Authentication & Staff Management endpoints (Stage 3 — Supabase Auth + RBAC)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, require_active_user, require_owner
from app.database.session import get_db
from app.models import AuditLog, Enquiry, Profile, StaffProfile
from app.schemas.auth import (
    AuthMeResponse,
    MessageResponse,
    PasswordResetRequest,
    StaffInviteRequest,
    StaffMemberResponse,
)
from app.services.supabase_client import get_supabase_admin_client

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get(
    "/me",
    response_model=AuthMeResponse,
    summary="Return the authenticated user's verified FITZONE profile and role",
)
def get_me(user: AuthenticatedUser = Depends(require_active_user)) -> AuthMeResponse:
    p = user.profile
    sp = user.staff_profile
    return AuthMeResponse(
        profile_id=p.id,
        auth_user_id=p.auth_user_id,
        full_name=p.full_name,
        email=p.email,
        phone=p.phone,
        role=p.role,  # type: ignore[arg-type]
        is_active=p.is_active,
        staff_profile_id=sp.id if sp else None,
        employee_id=sp.employee_id if sp else None,
        designation=sp.designation if sp else None,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Confirm logout (client must clear its Supabase session token)",
)
def logout(_user: AuthenticatedUser = Depends(require_active_user)) -> MessageResponse:
    return MessageResponse(message="Signed out successfully. Please clear your local session.")


@router.post(
    "/password-reset",
    response_model=MessageResponse,
    summary="Request a Supabase Auth password reset email",
)
def request_password_reset(payload: PasswordResetRequest) -> MessageResponse:
    """Trigger Supabase password reset without leaking whether the email exists."""
    try:
        sb = get_supabase_admin_client()
        sb.auth.reset_password_email(payload.email)
    except Exception:  # noqa: BLE001
        pass
    return MessageResponse(
        message="If an account exists for this email, a password reset link has been sent."
    )


@router.get(
    "/staff",
    response_model=list[StaffMemberResponse],
    summary="List all Front-desk Staff members (Owner only)",
)
def list_staff(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[StaffMemberResponse]:
    rows = db.scalars(
        select(StaffProfile).join(Profile).order_by(Profile.full_name.asc())
    ).all()

    results: list[StaffMemberResponse] = []
    for sp in rows:
        count = (
            db.scalar(
                select(func.count(Enquiry.id)).where(Enquiry.assigned_staff_id == sp.id)
            )
            or 0
        )
        results.append(
            StaffMemberResponse(
                staff_profile_id=sp.id,
                profile_id=sp.profile_id,
                full_name=sp.profile.full_name,
                email=sp.profile.email,
                phone=sp.profile.phone,
                employee_id=sp.employee_id,
                designation=sp.designation,
                joining_date=sp.joining_date,
                is_active=sp.is_active and sp.profile.is_active,
                assigned_enquiries_count=count,
                created_at=sp.profile.created_at,
            )
        )
    return results


@router.post(
    "/invite-staff",
    response_model=StaffMemberResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Invite a new Front-desk Staff account via Supabase Auth (Owner only)",
)
def invite_staff(
    payload: StaffInviteRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> StaffMemberResponse:
    if db.scalar(select(Profile).where(Profile.email == payload.email.lower())):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A profile with this email already exists.",
        )
    if db.scalar(select(StaffProfile).where(StaffProfile.employee_id == payload.employee_id)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This employee ID is already in use.",
        )

    try:
        sb = get_supabase_admin_client()
        invite_res = sb.auth.admin.invite_user_by_email(payload.email.lower())
        auth_user_id = uuid.UUID(str(invite_res.user.id))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send Supabase Auth invitation: {type(exc).__name__}",
        ) from exc

    if db.scalar(select(Profile).where(Profile.auth_user_id == auth_user_id)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Supabase Auth user is already linked to a profile.",
        )

    profile = Profile(
        auth_user_id=auth_user_id,
        full_name=payload.full_name,
        email=payload.email.lower(),
        phone=payload.phone,
        role="STAFF",  # Strictly STAFF; Owner cannot be created via public/invite endpoint
        is_active=True,
    )
    db.add(profile)
    db.flush()

    staff_profile = StaffProfile(
        profile_id=profile.id,
        employee_id=payload.employee_id,
        designation=payload.designation,
        joining_date=payload.joining_date,
        is_active=True,
    )
    db.add(staff_profile)
    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action="STAFF_INVITED",
            entity_type="staff_profile",
            entity_id=str(staff_profile.id),
            details={"email": profile.email, "employee_id": staff_profile.employee_id},
        )
    )
    db.commit()
    db.refresh(staff_profile)

    return StaffMemberResponse(
        staff_profile_id=staff_profile.id,
        profile_id=profile.id,
        full_name=profile.full_name,
        email=profile.email,
        phone=profile.phone,
        employee_id=staff_profile.employee_id,
        designation=staff_profile.designation,
        joining_date=staff_profile.joining_date,
        is_active=True,
        assigned_enquiries_count=0,
        created_at=profile.created_at,
    )


@router.post(
    "/staff/{staff_profile_id}/deactivate",
    response_model=MessageResponse,
    summary="Deactivate a Front-desk Staff account (Owner only)",
)
def deactivate_staff(
    staff_profile_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MessageResponse:
    sp = db.scalar(select(StaffProfile).where(StaffProfile.id == staff_profile_id))
    if sp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found.")

    sp.is_active = False
    sp.profile.is_active = False
    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action="STAFF_DEACTIVATED",
            entity_type="staff_profile",
            entity_id=str(sp.id),
            details={"email": sp.profile.email},
        )
    )
    db.commit()
    return MessageResponse(message=f"{sp.profile.full_name} has been deactivated.")


@router.post(
    "/staff/{staff_profile_id}/activate",
    response_model=MessageResponse,
    summary="Reactivate a Front-desk Staff account (Owner only)",
)
def activate_staff(
    staff_profile_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MessageResponse:
    sp = db.scalar(select(StaffProfile).where(StaffProfile.id == staff_profile_id))
    if sp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found.")

    sp.is_active = True
    sp.profile.is_active = True
    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action="STAFF_ACTIVATED",
            entity_type="staff_profile",
            entity_id=str(sp.id),
            details={"email": sp.profile.email},
        )
    )
    db.commit()
    return MessageResponse(message=f"{sp.profile.full_name} has been activated.")
