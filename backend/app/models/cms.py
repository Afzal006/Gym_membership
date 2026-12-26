"""Website CMS and public gym content models (Tables 16–24)."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import (
    CreatedAtMixin,
    JSONType,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
    utc_now,
)


class WebsiteContent(UUIDPrimaryKeyMixin, Base):
    """Structured CMS sections editable by the Gym Owner."""

    __tablename__ = "website_content"

    section_key: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    content_json: Mapped[dict[str, Any]] = mapped_column(JSONType, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    updated_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    versions: Mapped[List["WebsiteContentVersion"]] = relationship(
        back_populates="website_content", cascade="all, delete-orphan"
    )


class WebsiteContentVersion(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Snapshot history for reverting WebsiteContent sections."""

    __tablename__ = "website_content_versions"

    website_content_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("website_content.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    content_json: Mapped[dict[str, Any]] = mapped_column(JSONType, nullable=False)
    changed_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )

    website_content: Mapped["WebsiteContent"] = relationship(back_populates="versions")


class MembershipPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Membership plans with GST-inclusive Numeric price."""

    __tablename__ = "membership_plans"
    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_membership_plans_price_non_negative"),
        CheckConstraint("duration_months > 0", name="ck_membership_plans_duration_positive"),
    )

    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)  # GST-inclusive
    duration_months: Mapped[int] = mapped_column(Integer, nullable=False)
    includes_json: Mapped[list[Any]] = mapped_column(JSONType, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)


class Offer(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Promotional gym offers."""

    __tablename__ = "offers"

    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    discount: Mapped[str] = mapped_column(String(80), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)


class Trainer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Trainer profiles shown on the public website."""

    __tablename__ = "trainers"

    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    designation: Mapped[str] = mapped_column(String(120), nullable=False)
    experience: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)


class Facility(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Gym zones and facilities."""

    __tablename__ = "facilities"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)


class GalleryImage(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Public gallery images ordered by display_order."""

    __tablename__ = "gallery_images"

    image_url: Mapped[str] = mapped_column(Text, nullable=False)
    caption: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True, index=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)


class FAQ(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Published FAQ entries supporting English, Tamil, and Tanglish."""

    __tablename__ = "faqs"

    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(30), default="English", nullable=False, index=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class GymSetting(UUIDPrimaryKeyMixin, Base):
    """Key/value gym settings (hours, contact metadata, policies)."""

    __tablename__ = "gym_settings"

    setting_key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    setting_value: Mapped[dict[str, Any]] = mapped_column(JSONType, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )
