"""Pydantic schemas for public Visitor Enquiry submission."""

import re
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

INDIAN_MOBILE_REGEX = re.compile(r"^[6-9]\d{9}$")
EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

ALLOWED_CONTACT_TIMES = (
    "Morning (6 AM - 10 AM)",
    "Midday (10 AM - 2 PM)",
    "Afternoon (2 PM - 5 PM)",
    "Evening (5 PM - 9 PM)",
)


class EnquiryCreateRequest(BaseModel):
    """Validated payload accepted by POST /api/v1/enquiries."""

    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(..., min_length=2, max_length=150)
    mobile: str = Field(..., min_length=10, max_length=10)
    preferred_contact_time: str = Field(..., min_length=2, max_length=80)
    message: str = Field(..., min_length=10, max_length=1000)
    email: Optional[str] = Field(default=None, max_length=255)
    fitness_goal: Optional[str] = Field(default=None, max_length=120)
    membership_interest: Optional[str] = Field(default=None, max_length=100)

    @field_validator("mobile")
    @classmethod
    def validate_indian_mobile(cls, value: str) -> str:
        if not INDIAN_MOBILE_REGEX.match(value):
            raise ValueError(
                "Mobile number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
            )
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_optional_email(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Please enter a valid email address.")
        return cleaned.lower()

    @field_validator("fitness_goal", "membership_interest", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None


class EnquiryCreateResponse(BaseModel):
    """Response returned to the visitor after saving an enquiry."""

    success: bool = True
    message: str
    enquiry_id: UUID
    customer_id: UUID
    status: str
    is_returning_customer: bool
    enquiries_today_count: int
