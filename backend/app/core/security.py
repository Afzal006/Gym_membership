"""Supabase Auth JWT verification and RBAC dependencies for FITZONE.

SECURITY RULES:
  - Verifies JWT signature using Supabase's JWKS endpoint (asymmetric ES256/RS256).
  - Validates issuer (`{SUPABASE_URL}/auth/v1`) and expiry (`exp`).
  - Identifies the authenticated user strictly by `sub` -> `profiles.auth_user_id`.
  - Reads `role` strictly from the protected `profiles` table (never trusts client claims).
  - Supports ONLY two internal roles: STAFF and OWNER (no Sales Manager role).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.models import Profile, StaffProfile

_bearer_scheme = HTTPBearer(auto_error=False)
_jwk_clients: dict[str, PyJWKClient] = {}


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified internal user loaded from the protected `profiles` table."""

    profile: Profile
    staff_profile: Optional[StaffProfile] = None

    @property
    def role(self) -> str:
        return self.profile.role

    @property
    def is_owner(self) -> bool:
        return self.profile.role == "OWNER"

    @property
    def is_staff(self) -> bool:
        return self.profile.role == "STAFF"


def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    client = _jwk_clients.get(jwks_url)
    if client is None:
        client = PyJWKClient(jwks_url, cache_keys=True, lifespan=3600)
        _jwk_clients[jwks_url] = client
    return client


def verify_supabase_jwt(token: str, settings: Optional[Settings] = None) -> dict:
    """Verify a Supabase Auth access token signature, issuer, and expiration."""
    cfg = settings or get_settings()
    supabase_url = cfg.SUPABASE_URL.strip().rstrip("/")
    if not supabase_url or "YOUR_PROJECT_REF" in supabase_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is not configured.",
        )

    issuer = f"{supabase_url}/auth/v1"
    jwks_url = f"{issuer}/.well-known/jwks.json"

    try:
        jwk_client = _get_jwk_client(jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            issuer=issuer,
            options={"verify_aud": False, "require": ["exp", "sub", "iss"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not verify authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    return payload


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """Verify Bearer token and resolve the matching `profiles` record."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    claims = verify_supabase_jwt(credentials.credentials)
    raw_sub = claims.get("sub")
    try:
        auth_user_id = uuid.UUID(str(raw_sub))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    profile = db.scalar(select(Profile).where(Profile.auth_user_id == auth_user_id))
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No internal FITZONE profile is linked to this account.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if profile.role not in {"STAFF", "OWNER"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unsupported account role.",
        )

    staff_profile = None
    if profile.role == "STAFF":
        staff_profile = db.scalar(
            select(StaffProfile).where(StaffProfile.profile_id == profile.id)
        )

    return AuthenticatedUser(profile=profile, staff_profile=staff_profile)


def require_active_user(
    user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Ensure the authenticated profile (and linked staff profile) is active."""
    if not user.profile.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact the Gym Owner.",
        )
    if user.is_staff and (user.staff_profile is None or not user.staff_profile.is_active):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your staff profile is inactive. Contact the Gym Owner.",
        )
    return user


def require_staff(
    user: AuthenticatedUser = Depends(require_active_user),
) -> AuthenticatedUser:
    """Allow active Front-desk Staff (scoped to assigned leads) or Gym Owner."""
    if user.role not in {"STAFF", "OWNER"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff or Owner permission required.",
        )
    return user


def require_owner(
    user: AuthenticatedUser = Depends(require_active_user),
) -> AuthenticatedUser:
    """Allow active Gym Owner ONLY."""
    if not user.is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Gym Owner permission required.",
        )
    return user
