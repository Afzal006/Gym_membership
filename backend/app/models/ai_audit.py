"""AI analysis, follow-up message drafts, and audit log models (Tables 25–27)."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import CreatedAtMixin, JSONType, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.crm import Enquiry


class AIAnalysisResult(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Stores structured AI lead extraction and priority classification (future AI stage)."""

    __tablename__ = "ai_analysis_results"
    __table_args__ = (
        CheckConstraint(
            "lead_priority IN ('HOT', 'WARM', 'COLD')",
            name="ck_ai_analysis_lead_priority",
        ),
    )

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    extracted_data: Mapped[dict[str, Any]] = mapped_column(JSONType, default=dict, nullable=False)
    lead_priority: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    priority_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    needs_review: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    enquiry: Mapped["Enquiry"] = relationship(back_populates="ai_results")


class AIMessageDraft(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Stores generated follow-up message drafts requiring human approval before sending."""

    __tablename__ = "ai_message_drafts"
    __table_args__ = (
        CheckConstraint(
            "approval_status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'BLOCKED_DNC')",
            name="ck_ai_drafts_approval_status",
        ),
    )

    enquiry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("enquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    draft_content: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(30), default="English", nullable=False)
    approval_status: Mapped[str] = mapped_column(
        String(25), default="DRAFT", nullable=False, index=True
    )
    approved_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    enquiry: Mapped["Enquiry"] = relationship(back_populates="ai_drafts")


class AuditLog(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Immutable audit log of sensitive administrative and CRM actions."""

    __tablename__ = "audit_logs"

    actor_profile_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    entity_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    details: Mapped[dict[str, Any]] = mapped_column(JSONType, default=dict, nullable=False)
