"""Exports all 27 FITZONE SQLAlchemy ORM models so Alembic and tests register them."""

from app.models.ai_audit import AIAnalysisResult, AIMessageDraft, AuditLog
from app.models.bookings import BookingStatusHistory, TrialBooking, TrialSlot
from app.models.cms import (
    FAQ,
    Facility,
    GalleryImage,
    GymSetting,
    MembershipPlan,
    Offer,
    Trainer,
    WebsiteContent,
    WebsiteContentVersion,
)
from app.models.crm import (
    Customer,
    Enquiry,
    EnquiryHistory,
    FollowUp,
    LeadAssignment,
    LeadNote,
    LeadStatusHistory,
)
from app.models.mixins import (
    ApprovalStatus,
    BookingStatus,
    FollowUpStatus,
    LeadPriority,
    LeadStatus,
    PaymentStatus,
    RefundStatus,
    UserRole,
    WebhookProcessingStatus,
)
from app.models.payments import Payment, PaymentWebhookEvent, Refund
from app.models.users import Profile, StaffProfile

__all__ = [
    # Enums
    "UserRole",
    "LeadStatus",
    "FollowUpStatus",
    "BookingStatus",
    "PaymentStatus",
    "RefundStatus",
    "WebhookProcessingStatus",
    "LeadPriority",
    "ApprovalStatus",
    # Users & staff (1-2)
    "Profile",
    "StaffProfile",
    # CRM (3-9)
    "Customer",
    "Enquiry",
    "EnquiryHistory",
    "LeadAssignment",
    "LeadNote",
    "FollowUp",
    "LeadStatusHistory",
    # Trial bookings (10-12)
    "TrialSlot",
    "TrialBooking",
    "BookingStatusHistory",
    # Payments (13-15)
    "Payment",
    "PaymentWebhookEvent",
    "Refund",
    # Website CMS (16-24)
    "WebsiteContent",
    "WebsiteContentVersion",
    "MembershipPlan",
    "Offer",
    "Trainer",
    "Facility",
    "GalleryImage",
    "FAQ",
    "GymSetting",
    # AI & Audit (25-27)
    "AIAnalysisResult",
    "AIMessageDraft",
    "AuditLog",
]
