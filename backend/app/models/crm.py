"""Customer and enquiry CRM models (Tables 3–9)."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin, utc_now

if TYPE_CHECKING:
    from app.models.users import Profile, StaffProfile
    from app.models.bookings import TrialBooking
    from app.models.ai_audit import AIAnalysisResult, AIMessageDraft

LEAD_STATUS_CHECK = (
    "status IN ('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIAL_DONE', 'JOINED', 'LOST')"
)
LEAD_HISTORY_NEW_STATUS_CHECK = (
    "new_status IN ('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIAL_DONE', 'JOINED', 'LOST')"
)
LEAD_HISTORY_PREV_STATUS_CHECK = (
    "previous_status IS NULL OR previous_status IN "
    "('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIAL_DONE', 'JOINED', 'LOST')"
)


class Customer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Deduplicated customer record keyed uniquely by phone number."""

    __tablename__ = "customers"

    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    fitness_goal: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    enquiries: Mapped[List["Enquiry"]] = relationship(
        back_populates="customer", cascade="all, delete-orphan"
    )
    trial_bookings: Mapped[List["TrialBooking"]] = relationship(back_populates="customer")


class Enquiry(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Customer enquiry / lead record."""

    __tablename__ = "enquiries"
    __table_args__ = (
        CheckConstraint(LEAD_STATUS_CHECK, name="ck_enquiries_status"),
        Index("ix_enquiries_customer_created", "customer_id", "created_at"),
        Index("ix_enquiries_staff_status", "assigned_staff_id", "status"),
    )

    customer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("customers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    message: Mapped[str] = mapped_column(Text, nullable=False)
    preferred_contact_time: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    membership_interest: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    enquiry_source: Mapped[str] = mapped_column(String(50), default="Website", nullable=False)
    assigned_staff_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("staff_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[str] = mapped_column(String(30), default="NEW", nullable=False, index=True)

    customer: Mapped["Customer"] = relationship(back_populates="enquiries")
    assigned_staff: Mapped[Optional["StaffProfile"]] = relationship(
        back_populates="assigned_enquiries"
    )
    history: Mapped[List["EnquiryHistory"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    assignments: Mapped[List["LeadAssignment"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    notes: Mapped[List["LeadNote"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    follow_ups: Mapped[List["FollowUp"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    status_history: Mapped[List["LeadStatusHistory"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    ai_results: Mapped[List["AIAnalysisResult"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    ai_drafts: Mapped[List["AIMessageDraft"]] = relationship(
        back_populates="enquiry", cascade="all, delete-orphan"
    )
    trial_bookings: Mapped[List["TrialBooking"]] = relationship(back_populates="enquiry")


class EnquiryHistory(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Audit trail for updates to an enquiry's message."""

    __tablename__ = "enquiry_history"

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    previous_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_message: Mapped[str] = mapped_column(Text, nullable=False)

    enquiry: Mapped["Enquiry"] = relationship(back_populates="history")


class LeadAssignment(UUIDPrimaryKeyMixin, Base):
    """History of assigning/reassigning an enquiry to a staff member."""

    __tablename__ = "lead_assignments"

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    staff_profile_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("staff_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    assigned_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    enquiry: Mapped["Enquiry"] = relationship(back_populates="assignments")
    staff_profile: Mapped["StaffProfile"] = relationship(back_populates="assignments")
    assigner: Mapped[Optional["Profile"]] = relationship(foreign_keys=[assigned_by])


class LeadNote(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Internal call/visit notes logged by staff or owner on a lead."""

    __tablename__ = "lead_notes"

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    staff_profile_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("staff_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    note: Mapped[str] = mapped_column(Text, nullable=False)

    enquiry: Mapped["Enquiry"] = relationship(back_populates="notes")
    staff_profile: Mapped[Optional["StaffProfile"]] = relationship(back_populates="notes")


class FollowUp(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Scheduled follow-ups for an enquiry."""

    __tablename__ = "follow_ups"
    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'COMPLETED', 'OVERDUE', 'CANCELLED')",
            name="ck_follow_ups_status",
        ),
        Index("ix_follow_ups_due", "staff_profile_id", "follow_up_date", "status"),
    )

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    staff_profile_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("staff_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    follow_up_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    message_draft: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="PENDING", nullable=False)

    enquiry: Mapped["Enquiry"] = relationship(back_populates="follow_ups")
    staff_profile: Mapped[Optional["StaffProfile"]] = relationship(back_populates="follow_ups")


class LeadStatusHistory(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Immutable log of every lead lifecycle status transition."""

    __tablename__ = "lead_status_history"
    __table_args__ = (
        CheckConstraint(LEAD_HISTORY_NEW_STATUS_CHECK, name="ck_lead_status_history_new"),
        CheckConstraint(LEAD_HISTORY_PREV_STATUS_CHECK, name="ck_lead_status_history_prev"),
    )

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    previous_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    enquiry: Mapped["Enquiry"] = relationship(back_populates="status_history")
    changer: Mapped[Optional["Profile"]] = relationship(foreign_keys=[changed_by])
