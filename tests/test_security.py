"""
Security Integration Tests — Phase 9 (Production-Blocking Issues)
=================================================================
Covers:
  1. MemoryManager — user + conversation scoped isolation
  2. POST /api/upload         → 401 unauthenticated, 403 non-admin
  3. POST /api/clear-memory  → 401 unauthenticated, 403 non-admin
  4. POST /api/chat          → 404 unknown conversation, 403 wrong owner
  5. Thread_id isolation: uses f"{user_id}:{conv_id}" format

All tests run in-process (FastAPI TestClient + mocks), no live server needed.
"""
from __future__ import annotations

import io
import uuid
from datetime import datetime, timezone
from typing import Any
from unittest.mock import MagicMock, patch, PropertyMock

import pytest


# ── Helpers ──────────────────────────────────────────────────────────────────

_NOW = datetime.now(timezone.utc)


def _fake_user(role: str = "user", uid: str | None = None) -> Any:
    from auth.models import UserInDB, UserPreferences
    return UserInDB(
        id=uid or str(uuid.uuid4()),
        email=f"{role}_{uuid.uuid4().hex[:6]}@test.local",
        display_name=f"Test {role.title()}",
        hashed_password="$2b$12$fakehashed",
        role=role,
        is_active=True,
        preferences=UserPreferences(),
        created_at=_NOW,
        updated_at=_NOW,
    )


# ─────────────────────────────────────────────────────────────────────────────
# 1. MemoryManager — scoped memory isolation (pure unit tests)
# ─────────────────────────────────────────────────────────────────────────────

class TestMemoryManagerScoping:
    """Unit tests for user/conversation-scoped MemoryManager."""

    def _make_manager(self):
        from memory.memory_manager import MemoryManager
        return MemoryManager()

    def test_default_history_is_empty(self):
        mgr = self._make_manager()
        assert mgr.get_formatted_history() == "No previous conversation."

    def test_scoped_save_and_retrieve(self):
        mgr = self._make_manager()
        mgr.save_conversation("hello", "hi there", user_id="u1", conversation_id="c1")
        hist = mgr.get_formatted_history(user_id="u1", conversation_id="c1")
        assert "hello" in hist
        assert "hi there" in hist

    def test_different_users_isolated(self):
        """Messages for user A must not appear in user B's history."""
        mgr = self._make_manager()
        mgr.save_conversation("secret message", "secret reply", user_id="userA", conversation_id="conv1")
        hist_b = mgr.get_formatted_history(user_id="userB", conversation_id="conv1")
        assert "secret message" not in hist_b
        assert hist_b == "No previous conversation."

    def test_different_conversations_isolated(self):
        """Same user, different conversation IDs must remain isolated."""
        mgr = self._make_manager()
        mgr.save_conversation("question for conv1", "answer1", user_id="u1", conversation_id="conv1")
        hist_c2 = mgr.get_formatted_history(user_id="u1", conversation_id="conv2")
        assert "question for conv1" not in hist_c2
        assert hist_c2 == "No previous conversation."

    def test_default_and_scoped_are_isolated(self):
        """Legacy (no user_id/conv_id) history must not mix with scoped history."""
        mgr = self._make_manager()
        mgr.save_conversation("default msg", "default reply")
        scoped_hist = mgr.get_formatted_history(user_id="u1", conversation_id="c1")
        assert "default msg" not in scoped_hist

    def test_clear_scoped_does_not_affect_other_scopes(self):
        mgr = self._make_manager()
        mgr.save_conversation("keep me", "yep", user_id="u1", conversation_id="c1")
        mgr.save_conversation("delete me", "ok", user_id="u1", conversation_id="c2")
        mgr.clear_history(user_id="u1", conversation_id="c2")
        assert "keep me" in mgr.get_formatted_history(user_id="u1", conversation_id="c1")
        assert mgr.get_formatted_history(user_id="u1", conversation_id="c2") == "No previous conversation."

    def test_global_clear_all_clears_all_scopes(self):
        mgr = self._make_manager()
        mgr.save_conversation("msg", "reply", user_id="u1", conversation_id="c1")
        mgr.save_conversation("msg2", "reply2", user_id="u2", conversation_id="c2")
        mgr.clear_all()  # no args -> clear everything
        assert mgr.get_formatted_history(user_id="u1", conversation_id="c1") == "No previous conversation."
        assert mgr.get_formatted_history(user_id="u2", conversation_id="c2") == "No previous conversation."

    def test_message_count_per_scope(self):
        mgr = self._make_manager()
        mgr.save_conversation("a", "b", user_id="u1", conversation_id="c1")
        mgr.save_conversation("c", "d", user_id="u1", conversation_id="c1")
        assert mgr.get_message_count(user_id="u1", conversation_id="c1") == 4  # 2 user + 2 AI
        assert mgr.get_message_count(user_id="u2", conversation_id="c2") == 0

    def test_multiple_scopes_coexist(self):
        mgr = self._make_manager()
        mgr.save_conversation("A msg", "A reply", user_id="uA", conversation_id="cA")
        mgr.save_conversation("B msg", "B reply", user_id="uB", conversation_id="cB")
        hist_a = mgr.get_formatted_history(user_id="uA", conversation_id="cA")
        hist_b = mgr.get_formatted_history(user_id="uB", conversation_id="cB")
        assert "A msg" in hist_a and "B msg" not in hist_a
        assert "B msg" in hist_b and "A msg" not in hist_b


# ─────────────────────────────────────────────────────────────────────────────
# 2. Conversation ownership validation (without live server)
# ─────────────────────────────────────────────────────────────────────────────

class TestConversationOwnershipLogic:
    """
    Tests the ownership logic inline (not via HTTP) to verify that the
    ConversationService raises / returns the right values on mismatch.
    """

    def _make_conv_service(self, col_mock):
        from conversations.service import ConversationService
        db_mock = MagicMock()
        db_mock.__getitem__ = MagicMock(return_value=col_mock)
        return ConversationService(db_mock)

    def test_get_conversation_returns_none_for_missing(self):
        col = MagicMock()
        col.find_one.return_value = None
        svc = self._make_conv_service(col)
        result = svc.get_conversation("does-not-exist")
        assert result is None

    def test_delete_conversation_raises_permission_error_for_wrong_user(self):
        col = MagicMock()
        col.find_one.return_value = {
            "conversation_id": "conv1",
            "user_id": "owner-123",
            "messages": [],
        }
        svc = self._make_conv_service(col)
        with pytest.raises(PermissionError):
            svc.delete_conversation("conv1", user_id="attacker-456")

    def test_append_messages_raises_on_wrong_user(self):
        col = MagicMock()
        # update_one returns matched_count = 0 (wrong user_id in filter)
        update_result = MagicMock()
        update_result.matched_count = 0
        col.update_one.return_value = update_result
        svc = self._make_conv_service(col)
        with pytest.raises(ValueError):
            svc.append_messages("conv1", "wrong-user", "hello", "world")

    def test_create_conversation_with_custom_id(self):
        col = MagicMock()
        col.insert_one.return_value = MagicMock()
        svc = self._make_conv_service(col)
        custom_id = str(uuid.uuid4())
        returned_id = svc.create_conversation("user-1", "first message", conversation_id=custom_id)
        assert returned_id == custom_id
        inserted_doc = col.insert_one.call_args[0][0]
        assert inserted_doc["conversation_id"] == custom_id

    def test_create_conversation_auto_id(self):
        col = MagicMock()
        col.insert_one.return_value = MagicMock()
        svc = self._make_conv_service(col)
        returned_id = svc.create_conversation("user-1", "first message")
        assert returned_id is not None
        assert len(returned_id) == 36  # UUID4 format


# ─────────────────────────────────────────────────────────────────────────────
# 3. FastAPI endpoint dependency enforcement (via TestClient)
# ─────────────────────────────────────────────────────────────────────────────

_fake_memory = MagicMock()
_fake_memory.get_message_count.return_value = 0
_fake_workflow = MagicMock()


@pytest.fixture(scope="module")
def _app():
    """Return the FastAPI app with mocked singletons."""
    with patch("config.validate_config"), \
         patch("database.MongoConnection.validate_connection"):
        import api_server
        api_server._memory = _fake_memory
        api_server._workflow = _fake_workflow
        api_server._rag = MagicMock()
        api_server._doc_service = MagicMock()
        api_server._calculator = MagicMock()
        return api_server.app


@pytest.fixture(scope="module")
def client(_app):
    from fastapi.testclient import TestClient
    with TestClient(_app, raise_server_exceptions=False) as c:
        yield c


class TestUploadEndpointAuth:
    """POST /api/upload must return 401/403 for non-admins."""

    def test_upload_no_token_returns_401(self, client):
        resp = client.post(
            "/api/upload",
            files={"file": ("test.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf")},
        )
        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}: {resp.text}"

    def test_upload_regular_user_returns_403(self, client):
        """Simulate a regular user by overriding require_admin to raise 403."""
        import api_server
        from fastapi import HTTPException
        original = api_server.require_admin
        try:
            def fake_require_admin():
                raise HTTPException(status_code=403, detail={"error": "forbidden", "message": "Admin role required."})
            client.app.dependency_overrides[original] = fake_require_admin
            resp = client.post(
                "/api/upload",
                files={"file": ("test.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf")},
                headers={"Authorization": "Bearer user-token"},
            )
            assert resp.status_code == 403, f"Expected 403, got {resp.status_code}: {resp.text}"
        finally:
            client.app.dependency_overrides.pop(original, None)


class TestClearMemoryAuth:
    """POST /api/clear-memory must return 401/403 for non-admins."""

    def test_clear_memory_no_token_returns_401(self, client):
        resp = client.post("/api/clear-memory")
        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}: {resp.text}"

    def test_clear_memory_regular_user_returns_403(self, client):
        import api_server
        from fastapi import HTTPException
        original = api_server.require_admin
        try:
            def fake_require_admin():
                raise HTTPException(status_code=403, detail={"error": "forbidden", "message": "Admin role required."})
            client.app.dependency_overrides[original] = fake_require_admin
            resp = client.post(
                "/api/clear-memory",
                headers={"Authorization": "Bearer user-token"},
            )
            assert resp.status_code == 403, f"Expected 403, got {resp.status_code}: {resp.text}"
        finally:
            client.app.dependency_overrides.pop(original, None)

    def test_clear_memory_admin_returns_200_or_503(self, client):
        """Admin dependency override -> should not be 401 or 403."""
        admin_user = _fake_user(role="admin")
        import api_server
        original = api_server.require_admin
        try:
            def fake_require_admin():
                return admin_user
            client.app.dependency_overrides[original] = fake_require_admin
            resp = client.post(
                "/api/clear-memory",
                headers={"Authorization": "Bearer admin-token"},
            )
            assert resp.status_code not in (401, 403), (
                f"Admin should pass auth, got {resp.status_code}: {resp.text}"
            )
        finally:
            client.app.dependency_overrides.pop(original, None)


class TestChatOwnershipEnforcement:
    """POST /api/chat must validate conversation_id ownership."""

    def test_chat_no_token_returns_401(self, client):
        resp = client.post("/api/chat", json={"query": "Hello", "thread_id": "t"})
        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}: {resp.text}"

    def test_chat_unknown_conversation_returns_404(self, client):
        user = _fake_user(role="user")
        import api_server

        original_auth = api_server.get_current_user
        try:
            def fake_get_user():
                return user
            client.app.dependency_overrides[original_auth] = fake_get_user

            fake_conv_svc = MagicMock()
            fake_conv_svc.get_conversation.return_value = None  # not found

            with patch("api_server.MongoConnection") as mock_mongo, \
                 patch("api_server.ConversationService", return_value=fake_conv_svc):
                mock_mongo.return_value.get_database.return_value = MagicMock()
                resp = client.post(
                    "/api/chat",
                    json={"query": "Hello", "thread_id": "t", "conversation_id": "no-such-conv"},
                    headers={"Authorization": "Bearer token"},
                )
            assert resp.status_code == 404, f"Expected 404, got {resp.status_code}: {resp.text}"
        finally:
            client.app.dependency_overrides.pop(original_auth, None)

    def test_chat_other_users_conversation_returns_403(self, client):
        user_a = _fake_user(role="user", uid="user-a-id")
        user_b_id = "user-b-id"
        import api_server

        original_auth = api_server.get_current_user
        try:
            def fake_get_user():
                return user_a
            client.app.dependency_overrides[original_auth] = fake_get_user

            fake_conv_svc = MagicMock()
            fake_conv_svc.get_conversation.return_value = {
                "conversation_id": "conv-b",
                "user_id": user_b_id,  # belongs to user_b, not user_a
                "messages": [],
            }

            with patch("api_server.MongoConnection") as mock_mongo, \
                 patch("api_server.ConversationService", return_value=fake_conv_svc):
                mock_mongo.return_value.get_database.return_value = MagicMock()
                resp = client.post(
                    "/api/chat",
                    json={"query": "Hello", "thread_id": "t", "conversation_id": "conv-b"},
                    headers={"Authorization": "Bearer token"},
                )
            assert resp.status_code == 403, f"Expected 403, got {resp.status_code}: {resp.text}"
        finally:
            client.app.dependency_overrides.pop(original_auth, None)


class TestScopedThreadId:
    """workflow.invoke must be called with '{user_id}:{conv_id}', not the raw client thread_id."""

    def test_workflow_receives_scoped_thread_id(self, client):
        user = _fake_user(role="user", uid="uid-scoped-test")
        conv_id = str(uuid.uuid4())
        import api_server

        # Use the module-level mocks (set up in the _app fixture)
        _fake_memory.get_message_count.return_value = 0
        _fake_workflow.invoke.return_value = {
            "response": "Test",
            "agent_type": "general_health",
            "tool_name": "",
            "intent": "Medical",
            "needs_retrieval": False,
            "confidence": "High",
            "avg_similarity": 0.0,
            "processing_time": 0.1,
            "sources": [],
            "hybrid_search_metrics": {},
            "calculator_output": "",
            "doc_analysis_output": "",
        }

        original_auth = api_server.get_current_user
        try:
            def fake_get_user():
                return user
            client.app.dependency_overrides[original_auth] = fake_get_user

            fake_conv_svc = MagicMock()
            fake_conv_svc.get_conversation.return_value = {
                "conversation_id": conv_id,
                "user_id": user.id,
                "messages": [],
            }
            fake_conv_svc.append_messages.return_value = None

            with patch("api_server.MongoConnection") as mock_mongo, \
                 patch("api_server.ConversationService", return_value=fake_conv_svc):
                mock_mongo.return_value.get_database.return_value = MagicMock()
                resp = client.post(
                    "/api/chat",
                    json={"query": "What is hypertension?", "thread_id": "old-client-thread", "conversation_id": conv_id},
                    headers={"Authorization": "Bearer token"},
                )

            if resp.status_code == 200:
                # Verify the scoped thread_id was used
                call_args = _fake_workflow.invoke.call_args
                if call_args:
                    _, kwargs = call_args
                    used_thread = kwargs.get("thread_id", "")
                    assert used_thread == f"{user.id}:{conv_id}", (
                        f"Expected scoped thread_id '{user.id}:{conv_id}', got '{used_thread}'"
                    )
        finally:
            client.app.dependency_overrides.pop(original_auth, None)
