"""Environment variable loading and validation using Pydantic Settings."""

from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed backend settings loaded from `backend/.env` or process environment."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "FITZONE API"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # CORS (comma-separated origins in .env)
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:3001"

    # Supabase credentials (NEVER hardcode real values here)
    SUPABASE_URL: str = ""
    SUPABASE_PUBLISHABLE_KEY: str = ""
    SUPABASE_SECRET_KEY: str = ""
    SUPABASE_DB_URL: str = ""
    SUPABASE_DB_USE_NULL_POOL: bool = True
    SUPABASE_STORAGE_BUCKET: str = "fitzone-media"

    # Configurable AI Provider for the Gym FAQ Chatbot (backend ONLY — never expose to frontend)
    # Supported providers: "gemini", "openai", "openai_compatible"
    AI_PROVIDER: str = ""
    AI_API_KEY: str = ""
    AI_MODEL: str = ""
    AI_BASE_URL: str = ""
    AI_TIMEOUT_SECONDS: float = 20.0

    # Configurable Payment Provider (Trial Booking — backend ONLY, NEVER expose secrets)
    # Supported providers: "razorpay" | "stripe" (leave blank until configured)
    PAYMENT_PROVIDER: str = ""
    PAYMENT_KEY_ID: str = ""
    PAYMENT_KEY_SECRET: str = ""
    PAYMENT_WEBHOOK_SECRET: str = ""
    TRIAL_FEE_INR: str = "199.00"

    # Fixed project roles (Stage 2 Auth & RBAC design — no Sales Manager role)
    ALLOWED_AUTH_ROLES: List[str] = ["STAFF", "OWNER"]

    @field_validator("API_V1_PREFIX")
    @classmethod
    def ensure_leading_slash(cls, value: str) -> str:
        value = value.strip() or "/api/v1"
        return value if value.startswith("/") else f"/{value}"

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_supabase_api_configured(self) -> bool:
        return bool(
            self.SUPABASE_URL
            and "YOUR_PROJECT_REF" not in self.SUPABASE_URL
            and self.SUPABASE_PUBLISHABLE_KEY
            and not self.SUPABASE_PUBLISHABLE_KEY.startswith("your_")
            and self.SUPABASE_SECRET_KEY
            and not self.SUPABASE_SECRET_KEY.startswith("your_")
        )

    @property
    def is_database_configured(self) -> bool:
        return bool(
            self.SUPABASE_DB_URL
            and "YOUR_PROJECT_REF" not in self.SUPABASE_DB_URL
            and "YOUR_DB_PASSWORD" not in self.SUPABASE_DB_URL
            and "YOUR_POOLER_HOST" not in self.SUPABASE_DB_URL
        )

    @property
    def is_ai_configured(self) -> bool:
        provider = self.AI_PROVIDER.strip().lower()
        key = self.AI_API_KEY.strip()
        return bool(
            provider in {"gemini", "openai", "openai_compatible"}
            and key
            and not key.lower().startswith("your_")
            and "YOUR_AI_API_KEY" not in key
        )

    @property
    def is_razorpay_live_key_present(self) -> bool:
        return self.PAYMENT_KEY_ID.strip().startswith("rzp_live_")

    @property
    def is_payment_configured(self) -> bool:
        provider = self.PAYMENT_PROVIDER.strip().lower()
        key_id = self.PAYMENT_KEY_ID.strip()
        key_secret = self.PAYMENT_KEY_SECRET.strip()
        if provider != "razorpay":
            return False
        # Strictly Test Mode ONLY — never allow live keys
        if not key_id.startswith("rzp_test_"):
            return False
        return bool(key_secret and not key_secret.lower().startswith("your_"))


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
