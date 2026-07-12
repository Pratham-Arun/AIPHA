"""
FastAPI dependencies for authentication and role-based access control.

Usage:
    @router.get("/api/profile")
    async def profile(user = Depends(get_current_user)):
        ...

    @router.post("/api/admin/upload")
    async def upload(user = Depends(require_admin)):
        ...
"""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import config
from database import MongoConnection
from .models import UserInDB
from .service import (
    AuthService,
    TokenExpiredError,
    TokenInvalidError,
    decode_token,
    is_denylisted,
)

_security = HTTPBearer(auto_error=False)


def _get_db():
    return MongoConnection().get_database()


def _log_auth_failure(request: Request, reason: str) -> None:
    """Log failed auth attempts to the analytics logger — no token/password values."""
    try:
        from analytics.logger import get_logger
        logger = get_logger()
        client_ip = request.client.host if request.client else "unknown"
        logger.warning(
            "AUTH_FAILURE",
            extra={
                "event": "auth_failure",
                "endpoint": str(request.url.path),
                "ip": client_ip,
                "reason": reason,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    except Exception:
        pass  # Never let logging break a request


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_security),
) -> UserInDB:
    """
    FastAPI dependency — validates the Bearer token and returns the UserInDB.

    Raises:
        401 – missing/malformed header, expired token, invalid signature, or
              denylisted token.
    """
    if credentials is None or credentials.scheme.lower() != "bearer":
        _log_auth_failure(request, "missing_or_malformed_header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Authorization header is missing or not in Bearer format."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    db = _get_db()

    try:
        payload = decode_token(token)
    except TokenExpiredError:
        _log_auth_failure(request, "expired_token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "expired_token", "message": "Access token has expired."},
            headers={"WWW-Authenticate": "Bearer"},
        )
    except TokenInvalidError:
        _log_auth_failure(request, "invalid_token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Access token is invalid."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Validate issuer if configured
    if config.JWT_ISSUER and payload.get("iss") != config.JWT_ISSUER:
        _log_auth_failure(request, "invalid_issuer")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Token issuer is invalid."},
        )

    # Check denylist (logout / rotation)
    jti = payload.get("jti")
    if jti and is_denylisted(db, jti):
        _log_auth_failure(request, "denylisted_token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Token has been revoked."},
        )

    # Load user from DB
    user_id = payload.get("sub")
    if not user_id:
        _log_auth_failure(request, "missing_sub_claim")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Token is missing required claims."},
        )

    auth_svc = AuthService(db)
    user = auth_svc.get_user_by_id(user_id)
    if not user or not user.is_active:
        _log_auth_failure(request, "user_not_found_or_inactive")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "User account not found or inactive."},
        )

    return user


async def require_admin(
    request: Request,
    current_user: UserInDB = Depends(get_current_user),
) -> UserInDB:
    """
    FastAPI dependency — requires the authenticated user to have role 'admin'.

    Raises:
        403 – authenticated but not an admin.
    """
    if current_user.role != "admin":
        _log_auth_failure(request, "insufficient_role")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "forbidden", "message": "Admin role required."},
        )
    return current_user
