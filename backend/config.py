"""Configuration loader for NexusProof backend and ML orchestration."""

from pathlib import Path
import os
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent

# Load root .env
load_dotenv(PROJECT_ROOT / ".env", override=False)

DATASET_DIR = Path(os.getenv("NEXUSPROOF_DATASET_DIR", str(PROJECT_ROOT / "dataset"))).resolve()
MODELS_DIR = Path(os.getenv("NEXUSPROOF_MODELS_DIR", str(PROJECT_ROOT / "models"))).resolve()
DB_PATH = Path(os.getenv("NEXUSPROOF_DB_PATH", str(BACKEND_DIR / "nexusproof.db"))).resolve()
UPLOADS_DIR = BACKEND_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)

env_origins = os.getenv("NEXUSPROOF_ALLOWED_ORIGINS")
if env_origins:
    ALLOWED_ORIGINS = [o.strip() for o in env_origins.split(",") if o.strip()]
else:
    ALLOWED_ORIGINS = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ]

FORMAL_STATUSES = (
    "Verified fact",
    "Potential concern",
    "Unverified link",
    "No matching evidence found",
)

NO_MATCH_DISCLAIMER_EN = (
    "\"No matching evidence found\" does not guarantee the absence of irregularity; "
    "it indicates only that no risk linkage matched within the currently available records."
)

INVESTIGATIVE_DISCLAIMER_EN = (
    "Notice: This output is a deterministic, source-cited investigative lead only. "
    "NexusProof never declares guilt or criminal conviction; final determinations rest with "
    "authorized human investigators and legal authorities."
)
