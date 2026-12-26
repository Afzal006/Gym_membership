"""Central router for API v1."""

from fastapi import APIRouter

from app.api.v1.endpoints import auth, chatbot, cms, enquiries, health, leads, reports, trials

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(enquiries.router)
api_router.include_router(chatbot.router)
api_router.include_router(auth.router)
api_router.include_router(leads.router)
api_router.include_router(reports.router)
api_router.include_router(trials.router)
api_router.include_router(cms.router)
