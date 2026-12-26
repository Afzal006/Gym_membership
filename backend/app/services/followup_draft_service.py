"""AI Follow-up Message Drafting service (human-in-the-loop, NO auto-sending).

SECURITY & BUSINESS RULES:
  - Reuses existing `call_ai_provider(...)` and `backend/.env` AI config.
  - Sends ONLY minimum context (customer first/full name, enquiry message,
    fitness goal, membership interest, lead status, recent notes, AI analysis).
    NEVER sends phone numbers, emails, or payment records to the AI provider.
  - Drafts are NEVER auto-approved and NEVER auto-sent via WhatsApp/SMS/email.
  - Supports English, Tamil, and Tanglish.
  - Never invents offers, discounts, prices, timings, or facilities.
"""

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models import AIAnalysisResult, AIMessageDraft, AuditLog, Enquiry
from app.services.chatbot_service import _DEFAULT_MODELS, call_ai_provider

_VALID_LANGUAGES = {"English", "Tamil", "Tanglish"}


def _build_system_prompt(language: str) -> str:
    return (
        "You are an internal gym CRM assistant drafting a SINGLE polite, friendly follow-up "
        f"message for a FITZONE gym enquiry.\nRespond ONLY in {language}.\n"
        "- If language is 'Tamil', use natural Tamil script.\n"
        "- If language is 'Tanglish', use natural conversational Tamil in English letters.\n"
        "- If language is 'English', use warm, clear, concise English.\n\n"
        "STRICT RULES:\n"
        "1. NEVER invent offers, discounts, prices, timings, policies, or facilities.\n"
        "2. Keep the message short, helpful, polite, and non-aggressive.\n"
        "3. Use ONLY the provided enquiry context.\n"
        "4. Return ONLY valid JSON with this exact schema:\n"
        "{\n"
        '  "subject": "short message title/subject",\n'
        '  "purpose": "brief communication purpose",\n'
        '  "message": "the ready-to-review follow-up message",\n'
        '  "recommended_follow_up_date": "YYYY-MM-DD or null"\n'
        "}"
    )


def generate_followup_draft(
    *,
    enquiry: Enquiry,
    language: str,
    db: Session,
    actor_profile_id,
    settings: Optional[Settings] = None,
) -> tuple[AIMessageDraft, dict[str, Any]]:
    """Generate and persist a new DRAFT follow-up message (requires human approval)."""
    cfg = settings or get_settings()
    if not cfg.is_ai_configured:
        raise RuntimeError(
            "AI provider is not configured in backend/.env. Cannot generate a draft right now."
        )

    lang = language.strip() if language and language.strip() in _VALID_LANGUAGES else "English"
    provider_name = cfg.AI_PROVIDER.strip().lower()
    model_name = cfg.AI_MODEL.strip() or _DEFAULT_MODELS.get(provider_name, "")

    latest_analysis = db.scalar(
        select(AIAnalysisResult)
        .where(AIAnalysisResult.enquiry_id == enquiry.id)
        .order_by(AIAnalysisResult.created_at.desc())
        .limit(1)
    )
    recent_notes = [n.note for n in sorted(enquiry.notes, key=lambda x: x.created_at, reverse=True)[:3]]

    # Privacy-minimized prompt: NO phone, NO email, NO payment records
    context_lines = [
        f"Customer name: {enquiry.customer.full_name}",
        f"Current lead status: {enquiry.status}",
        f"Enquiry message: {enquiry.message}",
        f"Fitness goal: {enquiry.customer.fitness_goal or 'Not provided'}",
        f"Membership interest: {enquiry.membership_interest or 'Not provided'}",
        f"Recent staff notes: {' | '.join(recent_notes) if recent_notes else 'None'}",
    ]
    if latest_analysis is not None:
        context_lines.append(
            f"AI lead analysis: priority={latest_analysis.lead_priority}, "
            f"reason={latest_analysis.priority_reason or 'N/A'}"
        )

    raw = call_ai_provider(
        settings=cfg,
        system_prompt=_build_system_prompt(lang),
        user_message="\n".join(context_lines),
    )

    message_text = str(raw.get("message") or "").strip()
    if not message_text:
        raise ValueError("AI provider returned an empty follow-up message draft.")

    metadata = {
        "subject": str(raw.get("subject") or "").strip() or None,
        "purpose": str(raw.get("purpose") or "").strip() or None,
        "recommended_follow_up_date": raw.get("recommended_follow_up_date"),
        "provider": provider_name,
        "model": model_name,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    draft = AIMessageDraft(
        enquiry_id=enquiry.id,
        draft_content=message_text,
        language=lang,
        approval_status="DRAFT",  # Never auto-approved
        approved_by=None,
        approved_at=None,
    )
    db.add(draft)
    db.flush()

    db.add(
        AuditLog(
            actor_profile_id=actor_profile_id,
            action="DRAFT_GENERATED",
            entity_type="ai_message_draft",
            entity_id=str(draft.id),
            details=metadata,
        )
    )
    db.commit()
    db.refresh(draft)
    return draft, metadata


def serialize_draft(
    draft: AIMessageDraft,
    metadata: Optional[dict[str, Any]] = None,
    sent_info: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    return {
        "id": str(draft.id),
        "enquiry_id": str(draft.enquiry_id),
        "draft_content": draft.draft_content,
        "language": draft.language,
        "approval_status": draft.approval_status,
        "approved_by": str(draft.approved_by) if draft.approved_by else None,
        "approved_at": draft.approved_at.isoformat() if draft.approved_at else None,
        "created_at": draft.created_at.isoformat(),
        "subject": (metadata or {}).get("subject"),
        "purpose": (metadata or {}).get("purpose"),
        "recommended_follow_up_date": (metadata or {}).get("recommended_follow_up_date"),
        "provider": (metadata or {}).get("provider"),
        "model": (metadata or {}).get("model"),
        "is_marked_sent": sent_info is not None,
        "sent_at": (sent_info or {}).get("sent_at"),
        "sent_by": (sent_info or {}).get("sent_by"),
    }
