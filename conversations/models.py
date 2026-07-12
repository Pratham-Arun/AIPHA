"""Pydantic models for conversations."""
from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel


class MessageItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    timestamp: datetime


class ConversationSummary(BaseModel):
    """Lightweight representation returned by GET /api/history."""
    conversation_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int


class ConversationDocument(BaseModel):
    """Full conversation including all messages."""
    conversation_id: str
    user_id: str
    title: str
    messages: List[MessageItem]
    created_at: datetime
    updated_at: datetime
