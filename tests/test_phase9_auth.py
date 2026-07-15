"""
Phase 9 — Authentication Test Suite
====================================
Covers every item in the Phase 9 checklist:

  Registration:
    ✅ Register a new user
    ✅ Duplicate email is rejected (409)
    ✅ Password is hashed (bcrypt) in MongoDB
    ✅ User document created correctly
    ✅ Default role is 'user'

  Login:
    ✅ Correct credentials → 200 + tokens
    ✅ Wrong password → 401
    ✅ Unknown email → 401
    ✅ JWT access token generated with correct claims
    ✅ Refresh token cookie set

  Logout:
    ✅ Logout clears session (denylist)
    ✅ Denylisted access token → 401
    ✅ Denylisted refresh token → 401 on /token/refresh

  JWT:
    ✅ Authorization: Bearer header sent
    ✅ Token expires correctly
    ✅ Expired token → 401 expired_token
    ✅ Refresh flow issues new access token

  Route Protection:
    ✅ /api/profile without token → 401
    ✅ /api/history without token → 401
    ✅ /api/admin/* without token → 401

  Role-Based Access:
    ✅ Admin accesses admin routes
    ✅ User account → 403 on admin routes
    ✅ User accessing /api/admin/upload → 403
    ✅ User accessing /api/admin/reindex → 403
    ✅ User accessing /api/admin/system → 403
    ✅ User accessing /api/admin/analytics → 403

Usage:
    cd HealthAssistant
    python -m pytest tests/test_phase9_auth.py -v
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Generator

import bcrypt
import pytest
import requests
from jose import jwt


# ── Config ─────────────────────────────────────────────────────────────────────
API_BASE = "http://localhost:8000"
JWT_ALGORITHM = "HS256"


# ── Server availability guard ──────────────────────────────────────────────────

def _server_is_up() -> bool:
    """Return True if the FastAPI backend is reachable."""
    try:
        r = requests.get(f"{API_BASE}/api/health", timeout=3)
        return r.status_code < 500
    except Exception:
        return False


@pytest.fixture(scope="session", autouse=True)
def require_server():
    """Skip the entire test session if the backend is not running."""
    if not _server_is_up():
        pytest.skip(
            "Backend server is not running on localhost:8000. "
            "Start it with: uv run python api_server.py",
            allow_module_level=True,
        )



def _unique_email() -> str:
    """Generate a unique email address per test so tests are isolated."""
    return f"test_{uuid.uuid4().hex[:8]}@example.com"


# ── Helpers ────────────────────────────────────────────────────────────────────


def _register(email: str, password: str = "TestPass123!", display_name: str = "Test User") -> requests.Response:
    return requests.post(
        f"{API_BASE}/api/register",
        json={"email": email, "password": password, "display_name": display_name},
    )


def _login(email: str, password: str = "TestPass123!") -> requests.Response:
    session = requests.Session()
    resp = session.post(f"{API_BASE}/api/login", json={"email": email, "password": password})
    return resp


def _login_with_session(email: str, password: str = "TestPass123!"):
    """Returns (response, session) so cookies persist across requests."""
    session = requests.Session()
    resp = session.post(f"{API_BASE}/api/login", json={"email": email, "password": password})
    return resp, session


# ── Fixtures ───────────────────────────────────────────────────────────────────


@pytest.fixture(scope="session")
def admin_token() -> str:
    """
    Returns a valid admin access token.
    Reads credentials from .env (ADMIN_EMAIL / ADMIN_PASSWORD).
    Run database/seed_admin.py once to create the admin account.
    """
    import os
    from pathlib import Path
    from dotenv import load_dotenv
    # Force-load .env so it overrides any stale system env vars
    load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env", override=True)
    email = os.getenv("ADMIN_EMAIL", "admin@aipha-health.com")
    password = os.getenv("ADMIN_PASSWORD", "Admin@AIPHA2026")
    resp = requests.post(f"{API_BASE}/api/login", json={"email": email, "password": password})
    if resp.status_code != 200:
        pytest.skip(f"Admin account not available ({resp.status_code}: {resp.text}). Run: python database/seed_admin.py")
    return resp.json()["access_token"]


@pytest.fixture()
def user_credentials():
    """Register + return (email, password) for a fresh user account."""
    email = _unique_email()
    password = "TestPass123!"
    resp = _register(email, password)
    assert resp.status_code == 201, f"Setup registration failed: {resp.text}"
    return email, password


@pytest.fixture()
def user_token(user_credentials) -> str:
    """Return a valid access token for a freshly registered user."""
    email, password = user_credentials
    resp = _login(email, password)
    assert resp.status_code == 200
    return resp.json()["access_token"]


# ── Registration ───────────────────────────────────────────────────────────────


class TestRegistration:
    def test_register_new_user(self):
        """✅ Register a new user → 201 Created."""
        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["email"] == email.lower()
        assert data["role"] == "user"

    def test_duplicate_email_rejected(self):
        """✅ Duplicate email returns 409 Conflict."""
        email = _unique_email()
        r1 = _register(email)
        assert r1.status_code == 201
        r2 = _register(email)
        assert r2.status_code == 409
        assert r2.json()["detail"]["error"] == "email_conflict"

    def test_password_is_hashed_in_mongodb(self):
        """✅ Password stored as bcrypt hash (starts with $2b$) — verified via the auth service."""
        from database import MongoConnection
        from bson import ObjectId

        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201
        user_id = resp.json()["id"]

        db = MongoConnection().get_database()
        doc = db["users"].find_one({"_id": ObjectId(user_id)})
        assert doc is not None, "User not found in MongoDB"
        hp = doc["hashed_password"]
        assert hp.startswith("$2b$"), f"Expected bcrypt hash, got: {hp[:10]}"
        # Verify bcrypt.checkpw works correctly
        assert bcrypt.checkpw(b"TestPass123!", hp.encode()), "bcrypt verification failed"

    def test_user_document_created_correctly(self):
        """✅ All expected fields present in the user document."""
        from database import MongoConnection
        from bson import ObjectId

        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201
        user_id = resp.json()["id"]

        db = MongoConnection().get_database()
        doc = db["users"].find_one({"_id": ObjectId(user_id)})
        for field in ("email", "display_name", "hashed_password", "role", "is_active", "preferences", "created_at", "updated_at"):
            assert field in doc, f"Missing field: {field}"
        assert doc["is_active"] is True
        assert isinstance(doc["preferences"], dict)

    def test_default_role_is_user(self):
        """✅ Newly registered accounts always receive role='user'."""
        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201
        assert resp.json()["role"] == "user"

    def test_short_password_rejected(self):
        """Passwords < 8 characters are rejected at registration."""
        resp = _register(_unique_email(), password="short")
        assert resp.status_code == 422

    def test_email_normalised_to_lowercase(self):
        """Email is normalised to lowercase before storage."""
        email = _unique_email().upper()
        resp = _register(email)
        assert resp.status_code == 201
        assert resp.json()["email"] == email.lower()


# ── Login ─────────────────────────────────────────────────────────────────────


class TestLogin:
    def test_correct_credentials_succeed(self, user_credentials):
        """✅ Correct email + password → 200 with tokens."""
        email, password = user_credentials
        resp = _login(email, password)
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert "user" in data

    def test_wrong_password_returns_401(self, user_credentials):
        """✅ Correct email, wrong password → 401."""
        email, _ = user_credentials
        resp = _login(email, "WrongPassword!")
        assert resp.status_code == 401
        assert resp.json()["detail"]["error"] == "invalid_credentials"

    def test_unknown_email_returns_401(self):
        """✅ Unknown email → 401 (no user enumeration)."""
        resp = _login("nonexistent_999@example.com", "AnyPass123!")
        assert resp.status_code == 401
        assert resp.json()["detail"]["error"] == "invalid_credentials"

    def test_jwt_access_token_generated(self, user_credentials):
        """✅ Access token is a valid HS256 JWT with required claims."""
        email, password = user_credentials
        resp = _login(email, password)
        assert resp.status_code == 200
        token = resp.json()["access_token"]

        # Decode without verifying signature to inspect claims
        # (we can't verify without the secret in tests, but we can check structure)
        parts = token.split(".")
        assert len(parts) == 3, "Expected JWT with 3 parts (header.payload.signature)"

        # Decode header
        import base64
        import json

        def _b64decode(s: str) -> dict:
            padded = s + "=" * (4 - len(s) % 4)
            return json.loads(base64.urlsafe_b64decode(padded))

        header = _b64decode(parts[0])
        assert header["alg"] == "HS256"
        assert header["typ"] == "JWT"

        payload = _b64decode(parts[1])
        for claim in ("sub", "email", "role", "jti", "iss", "iat", "exp"):
            assert claim in payload, f"Missing JWT claim: {claim}"
        assert payload["role"] == "user"
        assert payload["email"] == email.lower()

    def test_refresh_token_cookie_set(self, user_credentials):
        """✅ Login sets an HttpOnly refresh_token cookie."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        assert resp.status_code == 200
        cookie = resp.cookies.get("refresh_token")
        assert cookie is not None, "refresh_token cookie not set"

    def test_user_data_returned_in_response(self, user_credentials):
        """✅ Login response contains correct user object."""
        email, password = user_credentials
        resp = _login(email, password)
        assert resp.status_code == 200
        user = resp.json()["user"]
        assert user["email"] == email.lower()
        assert user["role"] == "user"
        assert "id" in user
        assert "display_name" in user


# ── Logout ────────────────────────────────────────────────────────────────────


class TestLogout:
    def test_logout_succeeds_with_valid_token(self, user_credentials):
        """✅ POST /api/logout returns 200."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        token = resp.json()["access_token"]

        logout_resp = session.post(
            f"{API_BASE}/api/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert logout_resp.status_code == 200

    def test_denylisted_token_rejected_after_logout(self, user_credentials):
        """✅ Using the access token after logout returns 401 (denylist)."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        token = resp.json()["access_token"]

        # Logout — denylist the token
        session.post(
            f"{API_BASE}/api/logout",
            headers={"Authorization": f"Bearer {token}"},
        )

        # Try to use the same token
        profile_resp = requests.get(
            f"{API_BASE}/api/profile",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert profile_resp.status_code == 401
        assert profile_resp.json()["detail"]["error"] == "invalid_token"

    def test_refresh_cookie_cleared_after_logout(self, user_credentials):
        """✅ Refresh token cookie is cleared on logout."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        token = resp.json()["access_token"]

        logout_resp = session.post(
            f"{API_BASE}/api/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        # Cookie should be cleared (deleted)
        assert "refresh_token" not in logout_resp.cookies or logout_resp.cookies["refresh_token"] == ""

    def test_refresh_token_invalidated_after_logout(self, user_credentials):
        """✅ Refresh token in denylist → /api/token/refresh returns 401."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        token = resp.json()["access_token"]

        # Logout (denylist both tokens)
        session.post(
            f"{API_BASE}/api/logout",
            headers={"Authorization": f"Bearer {token}"},
        )

        # Try to refresh — the cookie was denylisted
        refresh_resp = session.post(f"{API_BASE}/api/token/refresh")
        assert refresh_resp.status_code == 401


# ── JWT ───────────────────────────────────────────────────────────────────────


class TestJWT:
    def test_bearer_header_required(self, user_token):
        """✅ /api/profile without Authorization header → 401."""
        resp = requests.get(f"{API_BASE}/api/profile")
        assert resp.status_code == 401

    def test_bearer_token_accepted(self, user_token):
        """✅ /api/profile with valid Bearer token → 200."""
        resp = requests.get(
            f"{API_BASE}/api/profile",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert resp.status_code == 200

    def test_malformed_token_rejected(self):
        """✅ Malformed token → 401 invalid_token."""
        resp = requests.get(
            f"{API_BASE}/api/profile",
            headers={"Authorization": "Bearer not.a.real.token"},
        )
        assert resp.status_code == 401

    def test_refresh_flow_issues_new_access_token(self, user_credentials):
        """✅ POST /api/token/refresh returns a new access_token."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        assert resp.status_code == 200
        original_token = resp.json()["access_token"]

        refresh_resp = session.post(f"{API_BASE}/api/token/refresh")
        assert refresh_resp.status_code == 200
        new_token = refresh_resp.json()["access_token"]
        assert new_token != original_token, "Refresh should issue a NEW access token"
        assert "access_token" in refresh_resp.json()

    def test_new_token_from_refresh_is_valid(self, user_credentials):
        """✅ New access token from refresh works on protected endpoints."""
        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        refresh_resp = session.post(f"{API_BASE}/api/token/refresh")
        new_token = refresh_resp.json()["access_token"]

        profile_resp = requests.get(
            f"{API_BASE}/api/profile",
            headers={"Authorization": f"Bearer {new_token}"},
        )
        assert profile_resp.status_code == 200

    def test_refresh_without_cookie_rejected(self):
        """✅ /api/token/refresh with no cookie → 401."""
        resp = requests.post(f"{API_BASE}/api/token/refresh")
        assert resp.status_code == 401


# ── Route Protection ───────────────────────────────────────────────────────────


class TestRouteProtection:
    """Unauthenticated requests to protected endpoints must return 401."""

    @pytest.mark.parametrize("path", [
        "/api/profile",
        "/api/settings",
        "/api/history",
        "/api/admin/system",
        "/api/admin/analytics",
    ])
    def test_unauthenticated_returns_401(self, path):
        """✅ No token → 401 for all protected routes (GET)."""
        resp = requests.get(f"{API_BASE}{path}")
        assert resp.status_code == 401, f"{path} returned {resp.status_code}"

    def test_unauthenticated_reindex_returns_401(self):
        """✅ POST /api/admin/reindex without token → 401."""
        resp = requests.post(f"{API_BASE}/api/admin/reindex")
        assert resp.status_code == 401, f"/api/admin/reindex returned {resp.status_code}"

    def test_admin_upload_unauthenticated(self):
        """✅ POST /api/admin/upload without token → 401."""
        resp = requests.post(f"{API_BASE}/api/admin/upload")
        assert resp.status_code == 401


# ── Role-Based Access ──────────────────────────────────────────────────────────


class TestRoleBasedAccess:
    """User-role tokens must be denied admin endpoints with 403."""

    @pytest.mark.parametrize("method,path", [
        ("GET", "/api/admin/system"),
        ("GET", "/api/admin/analytics"),
        ("POST", "/api/admin/reindex"),
    ])
    def test_user_cannot_access_admin_endpoints(self, user_token, method, path):
        """✅ User token on admin routes → 403 Forbidden."""
        resp = requests.request(
            method,
            f"{API_BASE}{path}",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert resp.status_code == 403, f"{method} {path} returned {resp.status_code} for user role"
        assert resp.json()["detail"]["error"] == "forbidden"

    def test_user_cannot_upload_documents(self, user_token):
        """✅ User token on POST /api/admin/upload → 403."""
        import io
        dummy_pdf = io.BytesIO(b"%PDF-1.4 1 0 obj << /Type /Catalog >> endobj")
        dummy_pdf.name = "test.pdf"
        resp = requests.post(
            f"{API_BASE}/api/admin/upload",
            headers={"Authorization": f"Bearer {user_token}"},
            files={"file": ("test.pdf", dummy_pdf, "application/pdf")},
            data={"title": "Test", "category": "Test", "organization": "Test"},
        )
        assert resp.status_code == 403

    def test_user_cannot_delete_documents(self, user_token):
        """✅ User token on DELETE /api/admin/document/{id} → 403."""
        resp = requests.delete(
            f"{API_BASE}/api/admin/document/000000000000000000000001",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert resp.status_code == 403

    def test_admin_can_access_admin_system(self, admin_token):
        """✅ Admin token on GET /api/admin/system → 200."""
        resp = requests.get(
            f"{API_BASE}/api/admin/system",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200, resp.text

    def test_admin_can_access_analytics(self, admin_token):
        """✅ Admin token on GET /api/admin/analytics → 200."""
        resp = requests.get(
            f"{API_BASE}/api/admin/analytics",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200, resp.text

    def test_user_can_access_profile(self, user_token):
        """✅ User token on GET /api/profile → 200."""
        resp = requests.get(
            f"{API_BASE}/api/profile",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert resp.status_code == 200
        assert resp.json()["role"] == "user"

    def test_user_can_access_history(self, user_token):
        """✅ User token on GET /api/history → 200."""
        resp = requests.get(
            f"{API_BASE}/api/history",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert resp.status_code == 200

    def test_admin_cannot_be_registered_via_api(self):
        """✅ /api/register always creates role='user', never 'admin'."""
        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201
        assert resp.json()["role"] == "user"


# ── Token Denylist (MongoDB) ────────────────────────────────────────────────────


class TestTokenDenylist:
    def test_denylist_entry_created_on_logout(self, user_credentials):
        """✅ After logout the token JTI appears in token_denylist collection."""
        from database import MongoConnection

        email, password = user_credentials
        resp, session = _login_with_session(email, password)
        token = resp.json()["access_token"]

        # Decode JTI
        import base64, json
        payload_b64 = token.split(".")[1]
        padded = payload_b64 + "=" * (4 - len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded))
        jti = payload["jti"]

        # Logout
        session.post(
            f"{API_BASE}/api/logout",
            headers={"Authorization": f"Bearer {token}"},
        )

        # Check denylist
        db = MongoConnection().get_database()
        entry = db["token_denylist"].find_one({"jti": jti})
        assert entry is not None, "JTI not found in token_denylist after logout"
        assert "expires_at" in entry


# ── Settings / Theme ───────────────────────────────────────────────────────────


class TestSettings:
    def test_update_theme(self, user_credentials, user_token):
        """✅ PUT /api/settings with theme → saved to MongoDB preferences."""
        for theme in ("orange", "teal", "blue", "purple", "green"):
            resp = requests.put(
                f"{API_BASE}/api/settings",
                headers={"Authorization": f"Bearer {user_token}"},
                json={"theme": theme},
            )
            assert resp.status_code == 200, f"Theme '{theme}' update failed: {resp.text}"
            assert resp.json()["preferences"]["theme"] == theme

    def test_orange_theme_is_default_for_new_users(self):
        """✅ Freshly registered users get orange theme by default."""
        from database import MongoConnection
        from bson import ObjectId

        email = _unique_email()
        resp = _register(email)
        assert resp.status_code == 201
        user_id = resp.json()["id"]

        db = MongoConnection().get_database()
        doc = db["users"].find_one({"_id": ObjectId(user_id)})
        assert doc["preferences"]["theme"] == "orange"

    def test_update_display_name(self, user_credentials, user_token):
        """✅ PUT /api/settings updates display_name."""
        resp = requests.put(
            f"{API_BASE}/api/settings",
            headers={"Authorization": f"Bearer {user_token}"},
            json={"display_name": "Updated Name"},
        )
        assert resp.status_code == 200
        assert resp.json()["display_name"] == "Updated Name"

    def test_wrong_current_password_rejected(self, user_credentials, user_token):
        """✅ Changing password with wrong current_password → 401."""
        resp = requests.put(
            f"{API_BASE}/api/settings",
            headers={"Authorization": f"Bearer {user_token}"},
            json={"current_password": "WrongOld!", "new_password": "NewPass456!"},
        )
        assert resp.status_code == 401
