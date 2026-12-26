"""User and staff profile models (Tables 1–2)."""

import uuid
from datetime import date
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.crm import Enquiry, LeadAssignment, LeadNote, FollowUp


class Profile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Authenticated user profile (Front-desk Staff or Gym Owner only)."""

    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint("role IN ('STAFF', 'OWNER')", name="ck_profiles_role"),
    )

    auth_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), unique=True, nullable=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    staff_profile: Mapped[Optional["StaffProfile"]] = relationship(
        back_populates="profile", uselist=False, cascade="all, delete-orphan"
    )


class StaffProfile(UUIDPrimaryKeyMixin, Base):
    """Extended operational record for Front-desk Staff accounts."""

    __tablename__ = "staff_profiles"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    designation: Mapped[str] = mapped_column(String(100), nullable=False)
    joining_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    profile: Mapped["Profile"] = relationship(back_populates="staff_profile")
    assigned_enquiries: Mapped[List["Enquiry"]] = relationship(back_populates="assigned_staff")
    assignments: Mapped[List["LeadAssignment"]] = relationship(back_populates="staff_profile")
    notes: Mapped[List["LeadNote"]] = relationship(back_populates="staff_profile")
    follow_ups: Mapped[List["FollowUp"]] = relationship(back_populates="staff_profile")
