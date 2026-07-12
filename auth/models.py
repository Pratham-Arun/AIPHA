"""
Auth Pydantic models — request/response schemas for authentication endpoints.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


# ── Request models ──────────────────────────────────────────────────────────


class UserCreate(BaseModel):
    """Registration request body."""

    email: EmailStr = Field(..., max_length=254, description="RFC 5322 email address")
    password: str = Field(..., min_length=8, max_length=128, description="8–128 characters")
    display_name: str = Field(..., min_length=1, max_length=50, description="1–50 characters")

    @field_validator("display_name")
    @classmethod
    def strip_display_name(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("display_name must not be blank")
        return stripped


class LoginRequest(BaseModel):
    """Login request body."""

    email: EmailStr
    password: str = Field(..., min_length=1)


class SettingsUpdate(BaseModel):
    """PUT /api/settings request body — all fields optional."""

    display_name: Optional[str] = Field(None, min_length=1, max_length=50)
    email: Optional[EmailStr] = Field(None, max_length=254)
    current_password: Optional[str] = None
    new_password: Optional[str] = Field(None, min_length=8, max_length=128)
    theme: Optional[Literal["teal", "orange", "blue", "purple", "green"]] = None


# ── Response models ─────────────────────────────────────────────────────────


class UserPreferences(BaseModel):
    theme: str = "orange"
    mode: str = "light"


class UserPublic(BaseModel):
    """User data safe to return to clients (no hashed_password)."""

    id: str
    email: str
    display_name: str
    role: Literal["admin", "user"]
    created_at: datetime
    preferences: UserPreferences = UserPreferences()


class TokenResponse(BaseModel):
    """Successful login response."""

    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class RefreshResponse(BaseModel):
    """Successful token refresh response."""

    access_token: str
    token_type: str = "bearer"


# ── Internal DB model ────────────────────────────────────────────────────────


class UserInDB(BaseModel):
    """Internal representation that includes hashed_password."""

    id: str
    email: str
    display_name: str
    hashed_password: str
    role: Literal["admin", "user"]
    is_active: bool = True
    preferences: UserPreferences = UserPreferences()
    created_at: datetime
    updated_at: datetime
