"""
User Router — profile, settings, and conversation history endpoints.
All routes require a valid JWT (any role).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from auth.models import SettingsUpdate, UserInDB, UserPublic
from auth.service import AuthService
from conversations.models import ConversationDocument, ConversationSummary, MessageItem
from conversations.service import ConversationService
from database import MongoConnection

router = APIRouter(tags=["user"])


def _get_db():
    return MongoConnection().get_database()


# ── GET /api/profile ─────────────────────────────────────────────────────────


@router.get("/api/profile", response_model=UserPublic)
async def get_profile(current_user: UserInDB = Depends(get_current_user)):
    """Return the authenticated user's profile (never includes hashed_password)."""
    from auth.models import UserPreferences
    return UserPublic(
        id=current_user.id,
        email=current_user.email,
        display_name=current_user.display_name,
        role=current_user.role,
        created_at=current_user.created_at,
        preferences=current_user.preferences,
    )


# ── GET /api/settings ────────────────────────────────────────────────────────


@router.get("/api/settings", response_model=UserPublic)
async def get_settings(current_user: UserInDB = Depends(get_current_user)):
    """Return the authenticated user's current settings/preferences."""
    from auth.models import UserPreferences
    return UserPublic(
        id=current_user.id,
        email=current_user.email,
        display_name=current_user.display_name,
        role=current_user.role,
        created_at=current_user.created_at,
        preferences=current_user.preferences,
    )


# ── PUT /api/settings ────────────────────────────────────────────────────────


@router.put("/api/settings", response_model=UserPublic)
async def update_settings(
    payload: SettingsUpdate,
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Partial update for display name, email, password, and theme.
    Returns the updated user profile.
    """
    db = _get_db()
    auth_svc = AuthService(db)

    try:
        updated = auth_svc.update_settings(current_user.id, payload)
    except ValueError as exc:
        msg = str(exc)
        if "already in use" in msg or "already registered" in msg:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"error": "email_conflict", "message": msg},
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"error": "validation_error", "message": msg},
        )
    except PermissionError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "invalid_password", "message": str(exc)},
        )

    return updated


# ── GET /api/history ─────────────────────────────────────────────────────────


@router.get("/api/history", response_model=list[ConversationSummary])
async def list_history(current_user: UserInDB = Depends(get_current_user)):
    """List all conversations for the authenticated user, newest first."""
    db = _get_db()
    conv_svc = ConversationService(db)
    return conv_svc.list_conversations(current_user.id)


# ── GET /api/history/{conversation_id} ────────────────────────────────────────


@router.get("/api/history/{conversation_id}", response_model=ConversationDocument)
async def get_conversation(
    conversation_id: str,
    current_user: UserInDB = Depends(get_current_user),
):
    """Return a full conversation including all messages."""
    db = _get_db()
    conv_svc = ConversationService(db)
    doc = conv_svc.get_conversation(conversation_id)

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "not_found", "message": f"Conversation '{conversation_id}' not found."},
        )

    if doc["user_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "forbidden", "message": "You do not have access to this conversation."},
        )

    messages = [
        MessageItem(
            role=m["role"],
            content=m["content"],
            timestamp=m["timestamp"],
        )
        for m in doc.get("messages", [])
    ]

    return ConversationDocument(
        conversation_id=doc["conversation_id"],
        user_id=doc["user_id"],
        title=doc.get("title", "Untitled"),
        messages=messages,
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


# ── DELETE /api/history/{conversation_id} ─────────────────────────────────────


@router.delete("/api/history/{conversation_id}", status_code=status.HTTP_200_OK)
async def delete_conversation(
    conversation_id: str,
    current_user: UserInDB = Depends(get_current_user),
):
    """Delete a conversation owned by the authenticated user."""
    db = _get_db()
    conv_svc = ConversationService(db)

    try:
        deleted = conv_svc.delete_conversation(conversation_id, current_user.id)
    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "forbidden", "message": "You do not have access to this conversation."},
        )

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "not_found", "message": f"Conversation '{conversation_id}' not found."},
        )

    return {"message": "Conversation deleted successfully."}
