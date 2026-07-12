import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables relative to this file's directory
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path)

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
print(f"[CONFIG] [OK] Loaded GOOGLE_API_KEY ending with: ...{GOOGLE_API_KEY[-6:] if GOOGLE_API_KEY else 'NOT SET'}")

# ── Paths ──
PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
MEDICAL_DOCS_DIR = PROJECT_ROOT / "Medical Documents"
CHROMA_PERSIST_DIR = DATA_DIR / "chroma_db"

# ── Environment & MongoDB Settings ──
APP_ENV = os.getenv("APP_ENV", "development")
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb+srv://prathamarun7_db_user:<db_password>@aipha.rrhobx7.mongodb.net/?appName=AIPHA")
DATABASE_NAME = os.getenv("DATABASE_NAME", "health_assistant")

# ── RAG Settings ──
CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200
RETRIEVER_TOP_K = 6
RETRIEVER_DISTANCE_THRESHOLD = 1.25

# ── Model Settings ──
LLM_MODEL = "gemini-2.5-flash"
LLM_TEMPERATURE = 0.3
EMBEDDING_MODEL = "all-MiniLM-L6-v2"

# ── Authentication Settings ──
# JWT_SECRET_KEY must be at least 32 characters. Generate with:
#   python -c "import secrets; print(secrets.token_hex(32))"
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
JWT_ALGORITHM = "HS256"
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
JWT_REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("JWT_REFRESH_TOKEN_EXPIRE_DAYS", "7"))
JWT_ISSUER = os.getenv("JWT_ISSUER", "aipha")


def validate_config():
    if not GOOGLE_API_KEY or GOOGLE_API_KEY == "your_api_key_here":
        raise ValueError(
            "GOOGLE_API_KEY is not set. Please update the .env file "
            "in the HealthAssistant directory."
        )

    # JWT_SECRET_KEY is required and must be at least 32 characters for security.
    if not JWT_SECRET_KEY or len(JWT_SECRET_KEY) < 32:
        print(
            "[CONFIG] ❌ FATAL: JWT_SECRET_KEY is not set or is fewer than 32 characters.\n"
            "         Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\"\n"
            "         Then add it to your .env file as JWT_SECRET_KEY=<value>",
            file=sys.stderr,
        )
        sys.exit(1)
