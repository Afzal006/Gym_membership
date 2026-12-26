"""Shared mixins, enums, and portable column types for FITZONE models."""

import uuid
from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, JSON, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column


def utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


# Uses native JSONB on PostgreSQL (Supabase) and standard JSON on SQLite tests.
JSONType = JSONB().with_variant(JSON(), "sqlite")


class UUIDPrimaryKeyMixin:
    """UUID primary key mixin compatible with PostgreSQL and SQLite."""

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )


class CreatedAtMixin:
    """UTC created_at timestamp mixin."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )


class TimestampMixin(CreatedAtMixin):
    """UTC created_at and updated_at timestamp mixin."""

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )


class UserRole(str, Enum):
    """Allowed authenticated roles. No Sales Manager role exists."""

    STAFF = "STAFF"
    OWNER = "OWNER"


class LeadStatus(str, Enum):
    """Allowed enquiry/lead lifecycle statuses."""

    NEW = "NEW"
    CONTACTED = "CONTACTED"
    TRIAL_BOOKED = "TRIAL_BOOKED"
    TRIAL_DONE = "TRIAL_DONE"
    JOINED = "JOINED"
    LOST = "LOST"


class FollowUpStatus(str, Enum):
    PENDING = "PENDING"
    COMPLETED = "COMPLETED"
    OVERDUE = "OVERDUE"
    CANCELLED = "CANCELLED"


class BookingStatus(str, Enum):
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    CONFIRMED = "CONFIRMED"
    COMPLETED = "COMPLETED"
    NO_SHOW = "NO_SHOW"
    RESCHEDULED = "RESCHEDULED"
    CANCELLED = "CANCELLED"


class PaymentStatus(str, Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    FAILED = "FAILED"
    REFUNDED = "REFUNDED"
    ADJUSTED = "ADJUSTED"


class RefundStatus(str, Enum):
    REQUESTED = "REQUESTED"
    APPROVED = "APPROVED"
    PROCESSED = "PROCESSED"
    REJECTED = "REJECTED"


class WebhookProcessingStatus(str, Enum):
    RECEIVED = "RECEIVED"
    PROCESSED = "PROCESSED"
    IGNORED = "IGNORED"
    FAILED = "FAILED"


class LeadPriority(str, Enum):
    HOT = "HOT"
    WARM = "WARM"
    COLD = "COLD"


class ApprovalStatus(str, Enum):
    DRAFT = "DRAFT"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    BLOCKED_DNC = "BLOCKED_DNC"
