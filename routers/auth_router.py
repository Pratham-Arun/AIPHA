"""
Auth Router — registration, login, logout, and token refresh endpoints.

Public:  POST /api/register, POST /api/login
Protected: POST /api/logout, POST /api/token/refresh
"""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import config
from auth.dependencies import _get_db, _log_auth_failure
from auth.models import LoginRequest, RefreshResponse, TokenResponse, UserCreate, UserPublic
from auth.rate_limiter import check_rate_limit, reset_rate_limit
from auth.service import (
    AuthService,
    TokenExpiredError,
    TokenInvalidError,
    create_access_token,
    create_refresh_token,
    denylist_token,
    decode_token,
    is_denylisted,
)

router = APIRouter(tags=["auth"])
_security = HTTPBearer(auto_error=False)

_REFRESH_COOKIE = "refresh_token"


def _set_refresh_cookie(response: Response, token: str) -> None:
    """Attach the Refresh_Token as an HTTP-only cookie."""
    is_production = config.APP_ENV != "development"
    response.set_cookie(
        key=_REFRESH_COOKIE,
        value=token,
        httponly=True,
        secure=is_production,
        samesite="strict",
        max_age=config.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/",
    )


def _clear_refresh_cookie(response: Response) -> None:
    """Clear the Refresh_Token cookie."""
    response.delete_cookie(key=_REFRESH_COOKIE, path="/")


# ── POST /api/register ───────────────────────────────────────────────────────


@router.post("/api/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate):
    """
    Create a new user account.
    All new accounts receive the 'user' role.
    """
    db = _get_db()
    auth_svc = AuthService(db)
    try:
        user = auth_svc.register(payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": "email_conflict", "message": str(exc)},
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error": "database_error", "message": "Registration failed due to a database error. Please try again."},
        )
    return user


# ── POST /api/login ──────────────────────────────────────────────────────────


@router.post("/api/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request, response: Response):
    """
    Authenticate with email + password. Returns an Access_Token in the body
    and sets a Refresh_Token HTTP-only cookie.
    """
    client_ip = request.client.host if request.client else "0.0.0.0"

    # Rate limiting — 10 attempts per IP per 60 seconds
    allowed, retry_after = check_rate_limit(client_ip)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"error": "rate_limited", "message": "Too many login attempts. Please try again later."},
            headers={"Retry-After": str(retry_after)},
        )

    db = _get_db()
    auth_svc = AuthService(db)
    user = auth_svc.authenticate(payload.email, payload.password)

    if not user:
        _log_auth_failure(request, "invalid_credentials")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_credentials", "message": "Invalid email or password."},
        )

    # Successful login — clear rate limit counter for this IP
    reset_rate_limit(client_ip)

    access_token = create_access_token(user)
    refresh_token = create_refresh_token(user)
    _set_refresh_cookie(response, refresh_token)

    return TokenResponse(
        access_token=access_token,
        user=UserPublic(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            role=user.role,
            created_at=user.created_at,
            preferences=user.preferences,
        ),
    )


# ── POST /api/logout ─────────────────────────────────────────────────────────


@router.post("/api/logout", status_code=status.HTTP_200_OK)
async def logout(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(_security),
):
    """
    Denylist the current Access_Token and clear the Refresh_Token cookie.
    Idempotent — returns 200 even if the token was already denylisted.
    """
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Authorization header is missing or not in Bearer format."},
        )

    token = credentials.credentials
    db = _get_db()

    try:
        payload = decode_token(token)
    except (TokenExpiredError, TokenInvalidError):
        _log_auth_failure(request, "invalid_token_on_logout")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Token is invalid or already expired."},
        )

    jti = payload.get("jti")
    if jti and not is_denylisted(db, jti):
        exp = payload.get("exp")
        expires_at = datetime.fromtimestamp(exp, tz=timezone.utc) if exp else datetime.now(timezone.utc)
        denylist_token(db, jti, expires_at)

    # Also denylist the refresh token if present in the cookie
    refresh_token = request.cookies.get(_REFRESH_COOKIE)
    if refresh_token:
        try:
            rt_payload = decode_token(refresh_token)
            rt_jti = rt_payload.get("jti")
            if rt_jti and not is_denylisted(db, rt_jti):
                rt_exp = rt_payload.get("exp")
                rt_expires = datetime.fromtimestamp(rt_exp, tz=timezone.utc) if rt_exp else datetime.now(timezone.utc)
                denylist_token(db, rt_jti, rt_expires)
        except (TokenExpiredError, TokenInvalidError):
            pass  # Already expired — no need to denylist

    _clear_refresh_cookie(response)
    return {"message": "Logged out successfully."}


# ── POST /api/token/refresh ───────────────────────────────────────────────────


@router.post("/api/token/refresh", response_model=RefreshResponse)
async def refresh_token(request: Request, response: Response):
    """
    Rotate the Refresh_Token:
      - Validates the current Refresh_Token cookie
      - Denylist the old refresh token
      - Issues a new Access_Token + new Refresh_Token (cookie)
    """
    raw_refresh = request.cookies.get(_REFRESH_COOKIE)
    if not raw_refresh:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Refresh token cookie is missing."},
        )

    db = _get_db()

    try:
        payload = decode_token(raw_refresh)
    except TokenExpiredError:
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "expired_token", "message": "Refresh token has expired."},
        )
    except TokenInvalidError:
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Refresh token is invalid."},
        )

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Token is not a refresh token."},
        )

    jti = payload.get("jti")
    if jti and is_denylisted(db, jti):
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "Refresh token has been revoked."},
        )

    # Load user
    user_id = payload.get("sub")
    auth_svc = AuthService(db)
    user = auth_svc.get_user_by_id(user_id) if user_id else None
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_token", "message": "User account not found or inactive."},
        )

    # Rotate — denylist the old refresh token
    if jti:
        exp = payload.get("exp")
        from datetime import datetime, timezone
        expires_at = datetime.fromtimestamp(exp, tz=timezone.utc) if exp else datetime.now(timezone.utc)
        denylist_token(db, jti, expires_at)

    # Issue new tokens
    new_access_token = create_access_token(user)
    new_refresh_token = create_refresh_token(user)
    _set_refresh_cookie(response, new_refresh_token)

    return RefreshResponse(access_token=new_access_token)
