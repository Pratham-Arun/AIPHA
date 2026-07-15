"""
Conversation Service — CRUD operations for the conversations collection.
All operations are scoped to a user_id to enforce data isolation.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import List, Optional

from pymongo.database import Database

from .models import ConversationDocument, ConversationSummary, MessageItem


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_conversation_indexes(db: Database) -> None:
    """Create indexes on conversations collection (called once at startup)."""
    col = db["conversations"]
    col.create_index("conversation_id", unique=True)
    col.create_index([("user_id", 1), ("updated_at", -1)])


class ConversationService:
    """All conversation operations scoped to a MongoDB database."""

    def __init__(self, db: Database):
        self._col = db["conversations"]

    # ── Create ────────────────────────────────────────────────────────────────

    def create_conversation(self, user_id: str, first_message: str, conversation_id: Optional[str] = None) -> str:
        """
        Create a new conversation document.
        Title is set to the first 60 characters of the first user message.
        Returns the new conversation_id (UUID).
        """
        now = _utcnow()
        title = first_message[:60] if len(first_message) > 60 else first_message
        conv_id = conversation_id or str(uuid.uuid4())
        self._col.insert_one({
            "conversation_id": conv_id,
            "user_id": user_id,
            "title": title,
            "messages": [],
            "created_at": now,
            "updated_at": now,
        })
        return conv_id

    # ── Append message ────────────────────────────────────────────────────────

    def append_messages(
        self,
        conversation_id: str,
        user_id: str,
        user_message: str,
        assistant_message: str,
    ) -> None:
        """
        Append a user+assistant message pair to the conversation.
        Raises ValueError if the conversation does not exist or belongs to another user.
        """
        now = _utcnow()
        messages = [
            {"role": "user", "content": user_message, "timestamp": now},
            {"role": "assistant", "content": assistant_message, "timestamp": now},
        ]
        result = self._col.update_one(
            {"conversation_id": conversation_id, "user_id": user_id},
            {
                "$push": {"messages": {"$each": messages}},
                "$set": {"updated_at": now},
            },
        )
        if result.matched_count == 0:
            raise ValueError(f"Conversation '{conversation_id}' not found or does not belong to this user.")

    # ── Read ──────────────────────────────────────────────────────────────────

    def list_conversations(self, user_id: str) -> List[ConversationSummary]:
        """List all conversations for a user, ordered by updated_at descending."""
        cursor = self._col.find(
            {"user_id": user_id},
            {"conversation_id": 1, "title": 1, "created_at": 1, "updated_at": 1, "messages": 1},
        ).sort("updated_at", -1)

        results = []
        for doc in cursor:
            results.append(ConversationSummary(
                conversation_id=doc["conversation_id"],
                title=doc.get("title", "Untitled"),
                created_at=doc["created_at"],
                updated_at=doc["updated_at"],
                message_count=len(doc.get("messages", [])),
            ))
        return results

    def get_conversation(self, conversation_id: str) -> Optional[dict]:
        """Return the raw conversation document, or None if not found."""
        return self._col.find_one({"conversation_id": conversation_id})

    # ── Delete ────────────────────────────────────────────────────────────────

    def delete_conversation(self, conversation_id: str, user_id: str) -> bool:
        """
        Delete a conversation owned by user_id.
        Returns True on success, False if not found.
        Raises PermissionError if the conversation exists but belongs to another user.
        """
        doc = self._col.find_one({"conversation_id": conversation_id})
        if not doc:
            return False
        if doc["user_id"] != user_id:
            raise PermissionError("Conversation does not belong to this user.")
        self._col.delete_one({"conversation_id": conversation_id})
        return True
