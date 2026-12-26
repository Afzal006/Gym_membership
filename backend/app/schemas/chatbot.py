"""Pydantic schemas for the public AI-powered Gym FAQ Chatbot."""

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ChatLanguage = Literal["English", "Tamil", "Tanglish"]
ChatStatus = Literal["answered", "not_found", "unavailable"]


class ChatbotMessageRequest(BaseModel):
    """Visitor message sent to POST /api/v1/chatbot/message."""

    model_config = ConfigDict(str_strip_whitespace=True)

    message: str = Field(..., min_length=1, max_length=1000, description="Visitor question.")
    language: Optional[ChatLanguage] = Field(
        default=None,
        description="Optional preferred response language; auto-detected if omitted.",
    )

    @field_validator("message")
    @classmethod
    def ensure_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class ChatbotMessageResponse(BaseModel):
    """Structured response returned by POST /api/v1/chatbot/message."""

    reply: str
    language: ChatLanguage
    status: ChatStatus
    provider: Optional[str] = None
    sources: list[str] = Field(default_factory=list)
    contact_suggested: bool = False
