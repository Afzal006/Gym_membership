"""Grounded AI FAQ chatbot service using ONLY public, approved CMS data.

SECURITY & HONESTY RULES:
  - Queries ONLY public CMS tables (faqs, gym_settings, website_content,
    membership_plans, offers, trainers, facilities).
  - NEVER reads customers, enquiries, lead_notes, payments, profiles, or CRM data.
  - NEVER fabricates fake AI responses when AI_PROVIDER / AI_API_KEY is missing.
  - Instructs the configured AI provider to answer strictly from database facts
    and refuse unsupported questions by suggesting contacting the gym.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Optional

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models import (
    FAQ,
    Facility,
    GymSetting,
    MembershipPlan,
    Offer,
    Trainer,
    WebsiteContent,
)
from app.schemas.chatbot import ChatLanguage, ChatbotMessageResponse

logger = logging.getLogger("fitzone.chatbot")

_TAMIL_SCRIPT_RE = re.compile(r"[\u0B80-\u0BFF]")

_TANGLISH_KEYWORDS = {
    "evlo",
    "evvalavu",
    "irukka",
    "irukku",
    "irukkanga",
    "enna",
    "venum",
    "vanakkam",
    "eppo",
    "epdi",
    "eppadi",
    "enga",
    "engae",
    "naal",
    "kidaikkuma",
    "sollunga",
    "panna",
    "panrathu",
    "pannalaam",
    "mudiyuma",
    "thevai",
    "ulla",
    "theriyuma",
    "velai",
    "vilai",
    "thittam",
    "jym",
    "kelunga",
    "aamam",
    "illai",
    "illa",
    "mattum",
    "dhaan",
    "ungaloda",
    "engaloda",
}

_DEFAULT_MODELS = {
    "gemini": "gemini-2.5-flash",
    "openai": "gpt-4o-mini",
    "openai_compatible": "gpt-4o-mini",
}

_UNAVAILABLE_MESSAGES: dict[ChatLanguage, str] = {
    "English": (
        "The FITZONE AI assistant is currently unavailable because the AI service "
        "is not configured. Please contact our front desk or submit an enquiry on "
        "the Contact page for accurate gym details."
    ),
    "Tamil": (
        "FITZONE AI உதவியாளர் தற்போது கிடைக்கவில்லை (AI சேவை இன்னும் கட்டமைக்கப்படவில்லை). "
        "சரியான ஜிம் விவரங்களுக்கு எங்கள் Contact பக்கம் மூலம் நேரடியாகத் தொடர்புகொள்ளவும்."
    ),
    "Tanglish": (
        "FITZONE AI assistant ippo available illa (AI service innum configure aagala). "
        "Accurate gym details-ku enga front desk-ai contact pannunga allathu Contact page-la enquiry podunga."
    ),
}

_NOT_FOUND_MESSAGES: dict[ChatLanguage, str] = {
    "English": (
        "I don't have that verified information in our approved FITZONE records right now. "
        "Please contact our front desk or send an enquiry via the Contact page."
    ),
    "Tamil": (
        "அந்தக் கேள்விக்கான சரிபார்க்கப்பட்ட தகவல் எங்கள் வெளியிடப்பட்ட FITZONE பதிவுகளில் தற்போது இல்லை. "
        "தயவுசெய்து எங்கள் front desk அல்லது Contact பக்கம் மூலம் தொடர்புகொள்ளவும்."
    ),
    "Tanglish": (
        "Indha kelvikku verified info engaloda approved FITZONE records-la ippo illa. "
        "Please enga front desk-ai contact pannunga allathu Contact page-la enquiry anuppunga."
    ),
}

_PROVIDER_ERROR_MESSAGES: dict[ChatLanguage, str] = {
    "English": (
        "The FITZONE AI assistant is temporarily unable to respond. "
        "Please try again shortly or contact the gym directly."
    ),
    "Tamil": (
        "FITZONE AI உதவியாளரால் தற்காலிகமாகப் பதிலளிக்க முடியவில்லை. "
        "சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும் அல்லது ஜிம்மை நேரடியாகத் தொடர்புகொள்ளவும்."
    ),
    "Tanglish": (
        "FITZONE AI assistant-aal ippo temporarily reply panna mudiyala. "
        "Konja neram kazhichu try pannunga allathu gym-ai direct-ah contact pannunga."
    ),
}


def detect_language(message: str) -> ChatLanguage:
    """Detect whether a message is written in Tamil script, Tanglish, or English."""
    if _TAMIL_SCRIPT_RE.search(message):
        return "Tamil"

    lower = message.lower()
    words = [w for w in re.split(r"[^a-z]+", lower) if w]
    if any(kw in words or (len(kw) >= 5 and kw in lower) for kw in _TANGLISH_KEYWORDS):
        return "Tanglish"

    return "English"


def build_public_knowledge_context(db: Session) -> tuple[str, list[str]]:
    """Build a structured text context strictly from approved public CMS tables."""
    sections: list[str] = []
    sources: list[str] = []

    faqs = db.scalars(
        select(FAQ)
        .where(FAQ.is_published.is_(True))
        .order_by(FAQ.display_order.asc(), FAQ.created_at.asc())
    ).all()
    if faqs:
        lines = [f"- [{f.language}] Q: {f.question}\n  A: {f.answer}" for f in faqs]
        sections.append("APPROVED FAQS:\n" + "\n".join(lines))
        sources.append("FAQs")

    gym_settings = db.scalars(select(GymSetting).order_by(GymSetting.setting_key.asc())).all()
    if gym_settings:
        lines = [
            f"- {s.setting_key}: {json.dumps(s.setting_value, ensure_ascii=False)}"
            for s in gym_settings
        ]
        sections.append("GYM SETTINGS:\n" + "\n".join(lines))
        sources.append("Gym Settings")

    content_rows = db.scalars(
        select(WebsiteContent)
        .where(WebsiteContent.is_published.is_(True))
        .order_by(WebsiteContent.section_key.asc())
    ).all()
    if content_rows:
        lines = [
            f"- {c.section_key}: {json.dumps(c.content_json, ensure_ascii=False)}"
            for c in content_rows
        ]
        sections.append("PUBLISHED WEBSITE CONTENT:\n" + "\n".join(lines))
        sources.append("Website Content")

    plans = db.scalars(
        select(MembershipPlan)
        .where(MembershipPlan.is_active.is_(True))
        .order_by(MembershipPlan.price.asc())
    ).all()
    if plans:
        lines = [
            f"- {p.name}: INR {p.price} (GST-inclusive) for {p.duration_months} month(s). "
            f"Description: {p.description or 'N/A'}. Includes: {json.dumps(p.includes_json, ensure_ascii=False)}"
            for p in plans
        ]
        sections.append("ACTIVE MEMBERSHIP PLANS:\n" + "\n".join(lines))
        sources.append("Membership Plans")

    offers = db.scalars(
        select(Offer)
        .where(Offer.is_active.is_(True))
        .order_by(Offer.start_date.desc())
    ).all()
    if offers:
        lines = [
            f"- {o.title} ({o.discount}): {o.description or 'N/A'} "
            f"[Valid {o.start_date.isoformat()} to {o.end_date.isoformat()}]"
            for o in offers
        ]
        sections.append("ACTIVE OFFERS:\n" + "\n".join(lines))
        sources.append("Offers")

    trainers = db.scalars(
        select(Trainer)
        .where(Trainer.is_active.is_(True))
        .order_by(Trainer.full_name.asc())
    ).all()
    if trainers:
        lines = [
            f"- {t.full_name} — {t.designation} "
            f"(Experience: {t.experience or 'N/A'}). Bio: {t.bio or 'N/A'}"
            for t in trainers
        ]
        sections.append("ACTIVE TRAINERS:\n" + "\n".join(lines))
        sources.append("Trainers")

    facilities = db.scalars(
        select(Facility)
        .where(Facility.is_active.is_(True))
        .order_by(Facility.name.asc())
    ).all()
    if facilities:
        lines = [f"- {fac.name}: {fac.description or 'N/A'}" for fac in facilities]
        sections.append("ACTIVE FACILITIES:\n" + "\n".join(lines))
        sources.append("Facilities")

    return "\n\n".join(sections), sources


def _build_system_prompt(language: ChatLanguage, knowledge_context: str) -> str:
    return (
        "You are the official FITZONE Gym FAQ Assistant.\n"
        f"Respond ONLY in {language}.\n"
        "- If language is 'Tamil', use natural Tamil script.\n"
        "- If language is 'Tanglish', use natural conversational Tamil written in English letters.\n"
        "- If language is 'English', use clear, concise English.\n\n"
        "STRICT GROUNDING RULES:\n"
        "1. Answer ONLY using facts explicitly stated in the APPROVED FITZONE DATA below.\n"
        "2. NEVER invent prices, discounts, offers, timings, policies, trainers, or facilities.\n"
        "3. If the visitor asks for anything NOT explicitly covered below, DO NOT guess. "
        "Set \"answered\" to false and politely state that the information is unavailable and "
        "suggest contacting the gym.\n"
        "4. NEVER reveal or speculate about customer records, enquiries, personal phone numbers, "
        "payments, or internal staff notes.\n"
        "5. Return ONLY valid JSON with this exact shape:\n"
        '{"answered": true/false, "reply": "your grounded answer", "sources": ["FAQs", ...]}\n\n'
        f"APPROVED FITZONE DATA:\n{knowledge_context}"
    )


def _extract_json_payload(raw_text: str) -> dict[str, Any]:
    """Parse JSON from a model response (tolerating optional ```json fences)."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def call_ai_provider(
    *,
    settings: Settings,
    system_prompt: str,
    user_message: str,
) -> dict[str, Any]:
    """Call the configured AI provider and return parsed JSON {answered, reply, sources}."""
    provider = settings.AI_PROVIDER.strip().lower()
    model = settings.AI_MODEL.strip() or _DEFAULT_MODELS.get(provider, "gpt-4o-mini")
    api_key = settings.AI_API_KEY.strip()
    timeout = settings.AI_TIMEOUT_SECONDS

    if provider == "gemini":
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent"
        )
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_message}]}],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(
                url,
                params={"key": api_key},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        return _extract_json_payload(text)

    if provider in {"openai", "openai_compatible"}:
        base_url = settings.AI_BASE_URL.strip().rstrip("/") or "https://api.openai.com/v1"
        url = f"{base_url}/chat/completions"
        payload = {
            "model": model,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
        }
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
        text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        return _extract_json_payload(text)

    raise ValueError(f"Unsupported AI provider: {provider}")


def generate_chatbot_reply(
    *,
    message: str,
    db: Session,
    language: Optional[ChatLanguage] = None,
    settings: Optional[Settings] = None,
) -> ChatbotMessageResponse:
    """Answer a visitor question strictly from approved public DB content."""
    cfg = settings or get_settings()
    resolved_lang: ChatLanguage = language or detect_language(message)

    if not cfg.is_ai_configured:
        return ChatbotMessageResponse(
            reply=_UNAVAILABLE_MESSAGES[resolved_lang],
            language=resolved_lang,
            status="unavailable",
            provider=None,
            sources=[],
            contact_suggested=True,
        )

    knowledge_context, available_sources = build_public_knowledge_context(db)
    if not knowledge_context.strip():
        return ChatbotMessageResponse(
            reply=_NOT_FOUND_MESSAGES[resolved_lang],
            language=resolved_lang,
            status="not_found",
            provider=cfg.AI_PROVIDER.strip().lower(),
            sources=[],
            contact_suggested=True,
        )

    system_prompt = _build_system_prompt(resolved_lang, knowledge_context)

    try:
        result = call_ai_provider(
            settings=cfg,
            system_prompt=system_prompt,
            user_message=message,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("AI provider call failed: %s", type(exc).__name__)
        return ChatbotMessageResponse(
            reply=_PROVIDER_ERROR_MESSAGES[resolved_lang],
            language=resolved_lang,
            status="unavailable",
            provider=cfg.AI_PROVIDER.strip().lower(),
            sources=[],
            contact_suggested=True,
        )

    answered = bool(result.get("answered"))
    reply_text = str(result.get("reply") or "").strip()
    raw_sources = result.get("sources")
    valid_sources = (
        [s for s in raw_sources if isinstance(s, str) and s in available_sources]
        if isinstance(raw_sources, list)
        else []
    )

    if not reply_text:
        return ChatbotMessageResponse(
            reply=_NOT_FOUND_MESSAGES[resolved_lang],
            language=resolved_lang,
            status="not_found",
            provider=cfg.AI_PROVIDER.strip().lower(),
            sources=[],
            contact_suggested=True,
        )

    return ChatbotMessageResponse(
        reply=reply_text,
        language=resolved_lang,
        status="answered" if answered else "not_found",
        provider=cfg.AI_PROVIDER.strip().lower(),
        sources=valid_sources if answered else [],
        contact_suggested=not answered,
    )
