"""AI-powered Lead Analysis & Priority classification service.

SECURITY & RELIABILITY RULES:
  - Reuses the existing configurable AI provider (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`).
  - Sends ONLY minimum enquiry details (message, fitness goal, membership interest,
    preferred contact time). NEVER sends phone numbers, emails, other customers,
    or payment records.
  - Strictly advisory: NEVER changes `Enquiry.status`.
  - If AI is unconfigured or fails/times out, records `UNCONFIGURED` / `FAILED`
    with `needs_review=True` and never blocks enquiry submission.
  - Compatible with the existing `ai_analysis_results` CHECK constraint
    (`lead_priority IN ('HOT', 'WARM', 'COLD')`) by mapping `NEEDS_REVIEW` to
    `lead_priority='COLD'` + `needs_review=True` + `extracted_data.analysis_priority='NEEDS_REVIEW'`.
"""

from datetime import datetime, timezone
import logging
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models import AIAnalysisResult, Enquiry
from app.services.chatbot_service import _DEFAULT_MODELS, call_ai_provider

logger = logging.getLogger("fitzone.lead_analysis")

_VALID_PRIORITIES = {"HOT", "WARM", "COLD", "NEEDS_REVIEW"}


def _build_system_prompt() -> str:
    return (
        "You are an internal gym CRM assistant analyzing a SINGLE visitor enquiry for FITZONE.\n"
        "Classify the lead strictly using ONLY the provided enquiry details. NEVER invent facts.\n\n"
        "PRIORITY RULES:\n"
        "- HOT: Strong buying interest, urgent joining requirement, or clear readiness to purchase.\n"
        "- WARM: Interested, asking for details, but needs more information or time.\n"
        "- COLD: General enquiry with no clear immediate joining interest.\n"
        "- NEEDS_REVIEW: Insufficient, unclear, contradictory, or unreliable information.\n\n"
        "Return ONLY valid JSON with this exact schema:\n"
        "{\n"
        '  "priority": "HOT" | "WARM" | "COLD" | "NEEDS_REVIEW",\n'
        '  "reason": "short factual reason",\n'
        '  "main_requirement": "customer main requirement or null",\n'
        '  "suggested_next_action": "recommended staff action",\n'
        '  "extracted_details": {"fitness_goal": null, "membership_interest": null, "preferred_time": null, "urgency": null}\n'
        "}"
    )


def serialize_ai_analysis(record: AIAnalysisResult) -> dict[str, Any]:
    """Return a clean API representation compatible with the existing DB schema."""
    data = record.extracted_data or {}
    effective_priority = data.get("analysis_priority") or (
        "NEEDS_REVIEW" if record.needs_review else record.lead_priority
    )
    return {
        "id": str(record.id),
        "enquiry_id": str(record.enquiry_id),
        "priority": effective_priority,
        "db_priority": record.lead_priority,
        "needs_review": record.needs_review,
        "reason": record.priority_reason,
        "main_requirement": data.get("main_requirement"),
        "suggested_next_action": data.get("suggested_next_action"),
        "extracted_details": data.get("extracted_details") or {},
        "analysis_status": data.get("analysis_status", "COMPLETED"),
        "provider": data.get("provider"),
        "model": data.get("model"),
        "created_at": record.created_at.isoformat(),
        "updated_at": data.get("updated_at") or record.created_at.isoformat(),
    }


def analyze_enquiry(
    *,
    enquiry: Enquiry,
    db: Session,
    settings: Optional[Settings] = None,
    force_new: bool = False,
) -> AIAnalysisResult:
    """Analyze a single enquiry using the configured AI provider and persist safely."""
    cfg = settings or get_settings()
    now_iso = datetime.now(timezone.utc).isoformat()
    provider_name = cfg.AI_PROVIDER.strip().lower() or None
    model_name = (
        cfg.AI_MODEL.strip() or _DEFAULT_MODELS.get(provider_name or "", "")
        if provider_name
        else None
    )

    # Reuse latest non-completed record when not forcing a brand-new history row
    existing_latest = db.scalar(
        select(AIAnalysisResult)
        .where(AIAnalysisResult.enquiry_id == enquiry.id)
        .order_by(AIAnalysisResult.created_at.desc())
        .limit(1)
    )

    def _save_result(
        *,
        api_priority: str,
        reason: str,
        main_requirement: Optional[str],
        suggested_next_action: str,
        extracted_details: dict[str, Any],
        analysis_status: str,
        needs_review: bool,
    ) -> AIAnalysisResult:
        db_priority = api_priority if api_priority in {"HOT", "WARM", "COLD"} else "COLD"
        payload = {
            "analysis_priority": api_priority,
            "analysis_status": analysis_status,
            "main_requirement": main_requirement,
            "suggested_next_action": suggested_next_action,
            "extracted_details": extracted_details,
            "provider": provider_name,
            "model": model_name,
            "updated_at": now_iso,
        }

        if (
            not force_new
            and existing_latest is not None
            and (existing_latest.extracted_data or {}).get("analysis_status")
            in {"UNCONFIGURED", "FAILED"}
        ):
            existing_latest.lead_priority = db_priority
            existing_latest.priority_reason = reason
            existing_latest.needs_review = needs_review
            existing_latest.extracted_data = payload
            db.commit()
            db.refresh(existing_latest)
            return existing_latest

        record = AIAnalysisResult(
            enquiry_id=enquiry.id,
            lead_priority=db_priority,
            priority_reason=reason,
            needs_review=needs_review,
            extracted_data=payload,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    if not cfg.is_ai_configured:
        return _save_result(
            api_priority="NEEDS_REVIEW",
            reason="AI provider is not configured in backend/.env. Manual review required.",
            main_requirement=None,
            suggested_next_action="Review enquiry manually and follow up with the visitor.",
            extracted_details={},
            analysis_status="UNCONFIGURED",
            needs_review=True,
        )

    # Privacy-minimized prompt: NO phone, NO email, NO unrelated customer or payment data
    fitness_goal = enquiry.customer.fitness_goal if enquiry.customer else None
    user_payload = (
        f"Enquiry message: {enquiry.message}\n"
        f"Fitness goal: {fitness_goal or 'Not provided'}\n"
        f"Membership interest: {enquiry.membership_interest or 'Not provided'}\n"
        f"Preferred contact time: {enquiry.preferred_contact_time or 'Not provided'}\n"
        f"Source: {enquiry.enquiry_source}"
    )

    try:
        raw = call_ai_provider(
            settings=cfg,
            system_prompt=_build_system_prompt(),
            user_message=user_payload,
        )
        raw_priority = str(raw.get("priority") or "").strip().upper()
        if raw_priority not in _VALID_PRIORITIES:
            raw_priority = "NEEDS_REVIEW"

        reason = str(raw.get("reason") or "").strip() or "Classified from enquiry content."
        main_req = raw.get("main_requirement")
        next_action = (
            str(raw.get("suggested_next_action") or "").strip()
            or "Follow up with the visitor to clarify their fitness goals."
        )
        extracted = raw.get("extracted_details")
        if not isinstance(extracted, dict):
            extracted = {}

        return _save_result(
            api_priority=raw_priority,
            reason=reason,
            main_requirement=str(main_req).strip() if main_req else None,
            suggested_next_action=next_action,
            extracted_details=extracted,
            analysis_status="COMPLETED",
            needs_review=(raw_priority == "NEEDS_REVIEW"),
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("AI lead analysis failed for enquiry %s: %s", enquiry.id, type(exc).__name__)
        return _save_result(
            api_priority="NEEDS_REVIEW",
            reason=f"AI analysis failed ({type(exc).__name__}). Manual review or retry required.",
            main_requirement=None,
            suggested_next_action="Review enquiry manually or trigger re-analysis later.",
            extracted_details={},
            analysis_status="FAILED",
            needs_review=True,
        )
