"""Trial booking models (Tables 10–12)."""

import uuid
from datetime import date, datetime, time
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Time,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin, utc_now

if TYPE_CHECKING:
    from app.models.crm import Customer, Enquiry
    from app.models.payments import Payment


class TrialSlot(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Bookable gym trial slot with enforced positive capacity."""

    __tablename__ = "trial_slots"
    __table_args__ = (
        CheckConstraint("capacity > 0", name="ck_trial_slots_capacity_positive"),
    )

    slot_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    bookings: Mapped[List["TrialBooking"]] = relationship(back_populates="trial_slot")


class TrialBooking(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Customer booking for a guided trial pass (monetary amount stored as Numeric)."""

    __tablename__ = "trial_bookings"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_trial_bookings_amount_non_negative"),
        CheckConstraint(
            "booking_status IN ('PENDING_VERIFICATION', 'CONFIRMED', 'COMPLETED', "
            "'NO_SHOW', 'RESCHEDULED', 'CANCELLED')",
            name="ck_trial_bookings_status",
        ),
        CheckConstraint(
            "payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'ADJUSTED')",
            name="ck_trial_bookings_payment_status",
        ),
    )

    booking_reference: Mapped[str] = mapped_column(
        String(40), unique=True, nullable=False, index=True
    )
    customer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    enquiry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    trial_slot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("trial_slots.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    booking_status: Mapped[str] = mapped_column(
        String(30), default="PENDING_VERIFICATION", nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_status: Mapped[str] = mapped_column(
        String(20), default="PENDING", nullable=False
    )
    fitness_goal: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    customer: Mapped["Customer"] = relationship(back_populates="trial_bookings")
    enquiry: Mapped[Optional["Enquiry"]] = relationship(back_populates="trial_bookings")
    trial_slot: Mapped["TrialSlot"] = relationship(back_populates="bookings")
    status_history: Mapped[List["BookingStatusHistory"]] = relationship(
        back_populates="booking", cascade="all, delete-orphan"
    )
    payments: Mapped[List["Payment"]] = relationship(back_populates="booking")


class BookingStatusHistory(UUIDPrimaryKeyMixin, Base):
    """History of booking lifecycle status transitions."""

    __tablename__ = "booking_status_history"

    booking_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("trial_bookings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    previous_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    booking: Mapped["TrialBooking"] = relationship(back_populates="status_history")
