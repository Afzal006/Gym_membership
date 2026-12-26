"""Pydantic schemas for Stage 3 Auth & Staff Management APIs."""

import re
import uuid
from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

InternalRole = Literal["STAFF", "OWNER"]
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_email(value: str) -> str:
    cleaned = value.strip().lower()
    if not _EMAIL_RE.match(cleaned):
        raise ValueError("Please provide a valid email address.")
    return cleaned


class AuthMeResponse(BaseModel):
    """Verified profile details returned by GET /api/v1/auth/me."""

    profile_id: uuid.UUID
    auth_user_id: Optional[uuid.UUID] = None
    full_name: str
    email: str
    phone: Optional[str] = None
    role: InternalRole
    is_active: bool
    staff_profile_id: Optional[uuid.UUID] = None
    employee_id: Optional[str] = None
    designation: Optional[str] = None


class PasswordResetRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: str = Field(..., max_length=255)

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        return _validate_email(value)


class StaffInviteRequest(BaseModel):
    """Owner-only request to invite a new Front-desk Staff account."""

    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., max_length=255)
    phone: Optional[str] = Field(default=None, max_length=20)
    employee_id: str = Field(..., min_length=2, max_length=50)
    designation: str = Field(default="Front-desk Executive", min_length=2, max_length=100)
    joining_date: date

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        return _validate_email(value)


class StaffMemberResponse(BaseModel):
    staff_profile_id: uuid.UUID
    profile_id: uuid.UUID
    full_name: str
    email: str
    phone: Optional[str] = None
    employee_id: str
    designation: str
    joining_date: date
    is_active: bool
    assigned_enquiries_count: int = 0
    created_at: Optional[datetime] = None


class MessageResponse(BaseModel):
    success: bool = True
    message: str
