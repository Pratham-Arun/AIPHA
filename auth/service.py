"""
Auth Service — user registration, login, JWT issuance, token denylist, and
profile/settings updates.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import JWTError, ExpiredSignatureError, jwt
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

import config
from .models import UserCreate, UserInDB, UserPreferences, UserPublic, SettingsUpdate


# ── Password helpers ─────────────────────────────────────────────────────────


def hash_password(plain: str) -> str:
    """Hash a plaintext password with bcrypt (cost factor 12)."""
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(plain: str, hashed: str) -> bool:
    """Timing-safe bcrypt comparison."""
    return bcrypt.checkpw(plain.encode(), hashed.encode())


# ── JWT helpers ──────────────────────────────────────────────────────────────


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def create_access_token(user: UserInDB) -> str:
    """Issue a signed HS256 Access_Token."""
    now = _utcnow()
    expire = now + timedelta(minutes=config.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": user.id,
        "email": user.email,
        "role": user.role,
        "jti": str(uuid.uuid4()),
        "iss": config.JWT_ISSUER,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, config.JWT_SECRET_KEY, algorithm=config.JWT_ALGORITHM)


def create_refresh_token(user: UserInDB) -> str:
    """Issue a signed HS256 Refresh_Token."""
    now = _utcnow()
    expire = now + timedelta(days=config.JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": user.id,
        "type": "refresh",
        "jti": str(uuid.uuid4()),
        "iss": config.JWT_ISSUER,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, config.JWT_SECRET_KEY, algorithm=config.JWT_ALGORITHM)


class TokenExpiredError(Exception):
    pass


class TokenInvalidError(Exception):
    pass


def decode_token(token: str) -> dict:
    """
    Decode and validate a JWT.

    Raises:
        TokenExpiredError  – if the token's 'exp' has passed.
        TokenInvalidError  – for any other validation failure (bad signature,
                             wrong algorithm, 'none' alg, missing claims, etc.).
    """
    try:
        payload = jwt.decode(
            token,
            config.JWT_SECRET_KEY,
            algorithms=[config.JWT_ALGORITHM],
            options={"verify_iss": bool(config.JWT_ISSUER)},
            issuer=config.JWT_ISSUER if config.JWT_ISSUER else None,
        )
        # Reject 'none' algorithm explicitly (defence in depth)
        if payload.get("alg") == "none":
            raise TokenInvalidError("Token algorithm 'none' is not permitted")
        return payload
    except ExpiredSignatureError:
        raise TokenExpiredError("Token has expired")
    except JWTError as exc:
        raise TokenInvalidError(str(exc))


# ── Token denylist ───────────────────────────────────────────────────────────


def _denylist_collection(db: Database):
    return db["token_denylist"]


def denylist_token(db: Database, jti: str, expires_at: datetime) -> None:
    """Add a token's JTI to the denylist so it cannot be reused after logout."""
    col = _denylist_collection(db)
    col.update_one(
        {"jti": jti},
        {"$setOnInsert": {"jti": jti, "expires_at": expires_at}},
        upsert=True,
    )


def is_denylisted(db: Database, jti: str) -> bool:
    """Return True if the JTI is present in the denylist."""
    col = _denylist_collection(db)
    return col.find_one({"jti": jti}) is not None


def ensure_denylist_indexes(db: Database) -> None:
    """Create indexes on token_denylist (called once at startup)."""
    col = _denylist_collection(db)
    col.create_index("jti", unique=True)
    # TTL index — MongoDB auto-purges docs once expires_at passes
    col.create_index("expires_at", expireAfterSeconds=0)


# ── User collection helpers ──────────────────────────────────────────────────


def _users_collection(db: Database):
    return db["users"]


def ensure_user_indexes(db: Database) -> None:
    """Create indexes on users collection (called once at startup)."""
    col = _users_collection(db)
    col.create_index("email", unique=True)
    col.create_index("role")


def _doc_to_user(doc: dict) -> UserInDB:
    prefs_raw = doc.get("preferences", {})
    return UserInDB(
        id=str(doc["_id"]),
        email=doc["email"],
        display_name=doc["display_name"],
        hashed_password=doc["hashed_password"],
        role=doc["role"],
        is_active=doc.get("is_active", True),
        preferences=UserPreferences(
            theme=prefs_raw.get("theme", "orange" if doc.get("role") == "user" else "teal"),
            mode=prefs_raw.get("mode", "light"),
        ),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


# ── AuthService ──────────────────────────────────────────────────────────────


class AuthService:
    """All user/auth operations scoped to a MongoDB database."""

    def __init__(self, db: Database):
        self._db = db

    # ── Registration ─────────────────────────────────────────────────────────

    def register(self, payload: UserCreate) -> UserPublic:
        """
        Create a new user account.

        Raises:
            ValueError  – email already registered (409 territory).
        """
        col = _users_collection(self._db)
        now = _utcnow()
        doc = {
            "email": payload.email.lower(),
            "display_name": payload.display_name.strip(),
            "hashed_password": hash_password(payload.password),
            "role": "user",
            "is_active": True,
            "preferences": {"theme": "orange", "mode": "light"},
            "created_at": now,
            "updated_at": now,
        }
        try:
            result = col.insert_one(doc)
        except DuplicateKeyError:
            raise ValueError(f"Email '{payload.email}' is already registered.")

        return UserPublic(
            id=str(result.inserted_id),
            email=doc["email"],
            display_name=doc["display_name"],
            role="user",
            created_at=now,
            preferences=UserPreferences(theme="orange", mode="light"),
        )

    # ── Login ─────────────────────────────────────────────────────────────────

    def authenticate(self, email: str, password: str) -> Optional[UserInDB]:
        """
        Verify credentials and return the UserInDB if valid and active.
        Returns None for any failure (wrong email, wrong password, inactive).
        This is intentionally non-specific to prevent user enumeration.
        """
        col = _users_collection(self._db)
        doc = col.find_one({"email": email.lower()})
        if not doc:
            # Run a dummy comparison to prevent timing attacks revealing missing accounts
            bcrypt.checkpw(b"dummy", bcrypt.hashpw(b"dummy", bcrypt.gensalt(4)))
            return None
        if not doc.get("is_active", True):
            return None
        if not verify_password(password, doc["hashed_password"]):
            return None
        return _doc_to_user(doc)

    # ── Profile ───────────────────────────────────────────────────────────────

    def get_user_by_id(self, user_id: str) -> Optional[UserInDB]:
        from bson import ObjectId
        col = _users_collection(self._db)
        try:
            doc = col.find_one({"_id": ObjectId(user_id)})
        except Exception:
            return None
        return _doc_to_user(doc) if doc else None

    # ── Settings update ───────────────────────────────────────────────────────

    def update_settings(self, user_id: str, payload: SettingsUpdate) -> UserPublic:
        """
        Partial update for profile, password, and theme.

        Raises:
            ValueError   – new email already taken (409 territory).
            PermissionError – current_password mismatch (401 territory).
        """
        from bson import ObjectId
        col = _users_collection(self._db)
        try:
            obj_id = ObjectId(user_id)
        except Exception:
            raise ValueError("Invalid user_id")

        doc = col.find_one({"_id": obj_id})
        if not doc:
            raise ValueError("User not found")

        updates: dict = {"updated_at": _utcnow()}

        if payload.display_name is not None:
            updates["display_name"] = payload.display_name.strip()

        if payload.email is not None:
            new_email = payload.email.lower()
            if new_email != doc["email"]:
                existing = col.find_one({"email": new_email, "_id": {"$ne": obj_id}})
                if existing:
                    raise ValueError(f"Email '{payload.email}' is already in use by another account.")
                updates["email"] = new_email

        if payload.current_password is not None or payload.new_password is not None:
            if not payload.current_password or not payload.new_password:
                raise ValueError("Both current_password and new_password are required to change the password.")
            if not verify_password(payload.current_password, doc["hashed_password"]):
                raise PermissionError("current_password is incorrect.")
            updates["hashed_password"] = hash_password(payload.new_password)

        if payload.theme is not None:
            updates["preferences.theme"] = payload.theme

        col.update_one({"_id": obj_id}, {"$set": updates})
        updated = col.find_one({"_id": obj_id})
        user = _doc_to_user(updated)
        return UserPublic(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            role=user.role,
            created_at=user.created_at,
            preferences=user.preferences,
        )
