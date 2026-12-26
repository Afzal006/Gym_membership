"""Pydantic schemas for protected Staff & Owner lead management APIs."""

import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

LeadStatus = Literal["NEW", "CONTACTED", "TRIAL_BOOKED", "TRIAL_DONE", "JOINED", "LOST"]
FollowUpStatus = Literal["PENDING", "COMPLETED", "OVERDUE", "CANCELLED"]


class CustomerSummary(BaseModel):
    id: uuid.UUID
    full_name: str
    phone: str
    email: Optional[str] = None
    fitness_goal: Optional[str] = None


class LeadNoteOut(BaseModel):
    id: uuid.UUID
    note: str
    staff_profile_id: Optional[uuid.UUID] = None
    created_at: datetime


class FollowUpOut(BaseModel):
    id: uuid.UUID
    follow_up_date: datetime
    message_draft: Optional[str] = None
    status: FollowUpStatus
    staff_profile_id: Optional[uuid.UUID] = None
    is_overdue: bool = False


class TrialBookingSummaryOut(BaseModel):
    id: uuid.UUID
    booking_reference: str
    booking_status: str
    payment_status: str
    slot_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None


class LeadSummaryResponse(BaseModel):
    id: uuid.UUID
    customer: CustomerSummary
    message: str
    preferred_contact_time: Optional[str] = None
    membership_interest: Optional[str] = None
    enquiry_source: str
    assigned_staff_id: Optional[uuid.UUID] = None
    status: LeadStatus
    overdue_follow_ups_count: int = 0
    created_at: datetime
    updated_at: datetime


class LeadDetailResponse(LeadSummaryResponse):
    notes: list[LeadNoteOut] = Field(default_factory=list)
    follow_ups: list[FollowUpOut] = Field(default_factory=list)
    trial_bookings: list[TrialBookingSummaryOut] = Field(default_factory=list)


class LeadStatusUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    status: LeadStatus
    reason: Optional[str] = Field(default=None, max_length=500)


class LeadAssignRequest(BaseModel):
    staff_profile_id: uuid.UUID


class LeadNoteCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    note: str = Field(..., min_length=1, max_length=1500)


class FollowUpCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    follow_up_date: datetime
    message_draft: Optional[str] = Field(default=None, max_length=1000)


class FollowUpUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    follow_up_date: Optional[datetime] = None
    message_draft: Optional[str] = Field(default=None, max_length=1000)
    status: Optional[FollowUpStatus] = None


class OwnerReportSummaryResponse(BaseModel):
    total_enquiries: int
    total_customers: int
    unassigned_enquiries: int
    active_staff_count: int
    by_status: dict[str, int]
