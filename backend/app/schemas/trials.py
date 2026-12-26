"""Pydantic schemas for Trial Slot Management, Booking, and Payment Verification."""

from datetime import date, time
from decimal import Decimal
import re
from typing import Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator

_INDIAN_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_indian_mobile(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if not _INDIAN_MOBILE_RE.match(digits):
        raise ValueError("Please provide a valid 10-digit Indian mobile number starting with 6–9.")
    return digits


class TrialSlotCreateRequest(BaseModel):
    slot_date: date
    start_time: time
    end_time: time
    capacity: int = Field(..., gt=0, le=50)
    is_active: bool = True


class TrialSlotUpdateRequest(BaseModel):
    slot_date: Optional[date] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    capacity: Optional[int] = Field(default=None, gt=0, le=50)
    is_active: Optional[bool] = None


class TrialSlotPublicResponse(BaseModel):
    id: uuid.UUID
    slot_date: date
    start_time: str
    end_time: str
    capacity: int
    booked_count: int
    remaining_capacity: int
    is_active: bool


class TrialBookingCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    trial_slot_id: uuid.UUID
    full_name: str = Field(..., min_length=2, max_length=150)
    mobile: str = Field(..., max_length=20)
    email: Optional[str] = Field(default=None, max_length=255)
    fitness_goal: Optional[str] = Field(default=None, max_length=120)

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value: str) -> str:
        return _validate_indian_mobile(value)

    @field_validator("email")
    @classmethod
    def check_email(cls, value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        cleaned = value.strip().lower()
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Please provide a valid email address.")
        return cleaned


class TrialBookingLookupRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    booking_reference: str = Field(..., min_length=4, max_length=40)
    mobile: str = Field(..., max_length=20)

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value: str) -> str:
        return _validate_indian_mobile(value)


class TrialBookingRescheduleRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    mobile: str = Field(..., max_length=20)
    new_trial_slot_id: uuid.UUID

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value: str) -> str:
        return _validate_indian_mobile(value)


class TrialBookingCancelRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    mobile: str = Field(..., max_length=20)

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value: str) -> str:
        return _validate_indian_mobile(value)


class TrialBookingPublicResponse(BaseModel):
    booking_reference: str
    booking_status: str
    payment_status: str
    amount: Decimal
    currency: str = "INR"
    slot_date: Optional[date] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    fitness_goal: Optional[str] = None
    payment_configured: bool = False
    refund_eligible: Optional[bool] = None
    refund_status: Optional[str] = None
    message: str


class PaymentOrderCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    booking_reference: str = Field(..., min_length=4, max_length=40)
    mobile: str = Field(..., max_length=20)

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value: str) -> str:
        return _validate_indian_mobile(value)


class PaymentOrderCreateResponse(BaseModel):
    """ONLY safe public details required by Razorpay Checkout.js (no secrets)."""

    key_id: str
    order_id: str
    amount_paise: int
    currency: str = "INR"
    booking_reference: str
    customer_name: str
    customer_email: Optional[str] = None
    customer_phone: str


class PaymentVerifyRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    booking_reference: str = Field(..., min_length=4, max_length=40)
    provider_order_id: str = Field(..., min_length=2, max_length=120)
    provider_payment_id: str = Field(..., min_length=2, max_length=120)
    signature: str = Field(..., min_length=8, max_length=256)
