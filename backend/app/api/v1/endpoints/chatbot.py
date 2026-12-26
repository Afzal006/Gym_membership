"""Public AI-powered Gym FAQ Chatbot endpoint."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.chatbot import ChatbotMessageRequest, ChatbotMessageResponse
from app.services.chatbot_service import generate_chatbot_reply

router = APIRouter(prefix="/chatbot", tags=["Chatbot"])


@router.post(
    "/message",
    response_model=ChatbotMessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Send a visitor question to the grounded FITZONE FAQ chatbot",
)
def chatbot_message(
    payload: ChatbotMessageRequest,
    db: Session = Depends(get_db),
) -> ChatbotMessageResponse:
    """Answer visitor questions strictly from published public gym data."""
    return generate_chatbot_reply(
        message=payload.message,
        language=payload.language,
        db=db,
    )
