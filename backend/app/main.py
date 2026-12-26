"""FITZONE FastAPI application entrypoint."""

import logging

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.router import api_router
from app.core.config import get_settings

logger = logging.getLogger("fitzone.api")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        description=(
            "Backend API for FITZONE — AI-Powered Gym Website & Customer Enquiry "
            "Management System. Roles: Visitor (no login), Front-desk Staff, Gym Owner."
        ),
        debug=settings.APP_DEBUG,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # CORS configured for the existing Next.js frontend
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Global error handlers (never leak internal stack traces or credentials)
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": True, "message": exc.detail, "status_code": exc.status_code},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": True,
                "message": "Invalid request data.",
                "details": jsonable_encoder(exc.errors()),
                "status_code": 422,
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error: %s", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": "An unexpected server error occurred.",
                "status_code": 500,
            },
        )

    # Root info endpoint
    @app.get("/", tags=["Root"], summary="API Welcome")
    def root() -> dict:
        return {
            "app": settings.APP_NAME,
            "status": "running",
            "docs": "/docs",
            "health": f"{settings.API_V1_PREFIX}/health",
            "db_health": f"{settings.API_V1_PREFIX}/health/db",
        }

    # Mount versioned API routes (matches frontend NEXT_PUBLIC_API_BASE_URL)
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    return app


app = create_app()
