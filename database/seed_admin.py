"""
Seed Admin Account
──────────────────
One-time script to create the initial admin account.

Usage:
    python database/seed_admin.py

Reads credentials from environment variables:
    ADMIN_EMAIL          (default: admin@aipha-health.com)
    ADMIN_PASSWORD       (required)
    ADMIN_DISPLAY_NAME   (default: Administrator)
"""
from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Allow running from project root or from database/ directory
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from dotenv import load_dotenv
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env")

import config
from database.connection import MongoConnection
from auth.service import hash_password


def seed_admin():
    email = os.getenv("ADMIN_EMAIL", "admin@aipha-health.com").lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    display_name = os.getenv("ADMIN_DISPLAY_NAME", "Administrator")

    if not password:
        print("❌ ADMIN_PASSWORD is not set in .env — cannot create admin account.")
        sys.exit(1)

    db = MongoConnection().get_database()
    users = db["users"]

    existing = users.find_one({"email": email})
    if existing:
        print(f"✅ Admin account already exists: {email}")
        return

    # Create unique index if not present
    users.create_index("email", unique=True)

    now = datetime.now(timezone.utc)
    users.insert_one({
        "email": email,
        "display_name": display_name,
        "hashed_password": hash_password(password),
        "role": "admin",
        "is_active": True,
        "preferences": {"theme": "teal", "mode": "dark"},
        "created_at": now,
        "updated_at": now,
    })
    print(f"✅ Admin account created: {email}")


if __name__ == "__main__":
    seed_admin()
