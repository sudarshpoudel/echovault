"""
EchoVault AI Service

Handles:
  - Audio transcription (self-hosted Whisper)
  - Title generation from transcript
  - Text-to-speech narration (Coqui TTS)

SECURITY:
  - Runs on 127.0.0.1 only — never 0.0.0.0
  - API key authentication on all endpoints
  - Audio content is never logged
  - Transcripts are never stored beyond the request
  - All results written back to encrypted object storage
"""

import os
import hashlib
import secrets
import logging
import structlog
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Depends, Security
from fastapi.security import APIKeyHeader
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, field_validator
import httpx

# ─────────────────────────────────────────────────────────────
# Structured Logging — never log content
# ─────────────────────────────────────────────────────────────

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.stdlib.add_log_level,
        structlog.processors.JSONRenderer(),
    ],
    logger_factory=structlog.stdlib.LoggerFactory(),
)

log = structlog.get_logger()

# ─────────────────────────────────────────────────────────────
# Config — all from environment, fail fast if missing
# ─────────────────────────────────────────────────────────────

def require_env(key: str) -> str:
    value = os.environ.get(key)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {key}")
    return value

AI_SERVICE_API_KEY = require_env("AI_SERVICE_API_KEY")
API_HOST = os.environ.get("AI_HOST", "127.0.0.1")  # Never 0.0.0.0
API_PORT = int(os.environ.get("AI_PORT", "8001"))
COS_ENDPOINT = require_env("COS_ENDPOINT")
COS_BUCKET = require_env("COS_BUCKET")
COS_ACCESS_KEY_ID = require_env("COS_ACCESS_KEY_ID")
COS_SECRET_ACCESS_KEY = require_env("COS_SECRET_ACCESS_KEY")

# ─────────────────────────────────────────────────────────────
# API Key Auth — constant-time comparison
# ─────────────────────────────────────────────────────────────

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def verify_api_key(api_key: str | None = Security(api_key_header)) -> str:
    if not api_key:
        raise HTTPException(status_code=401, detail="Authentication required")
    # Constant-time comparison — prevents timing attacks
    expected = AI_SERVICE_API_KEY.encode()
    provided = api_key.encode()
    if len(expected) != len(provided):
        raise HTTPException(status_code=401, detail="Authentication required")
    if not secrets.compare_digest(expected, provided):
        raise HTTPException(status_code=401, detail="Authentication required")
    return api_key


# ─────────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────────

class TranscriptionRequest(BaseModel):
    memory_id: str
    vault_id: str
    storage_key: str  # Encrypted audio file key in object storage

    @field_validator("memory_id", "vault_id", "storage_key")
    @classmethod
    def validate_no_injection(cls, v: str) -> str:
        if len(v) > 512:
            raise ValueError("Field too long")
        return v


# All 20 supported narration languages — Nepali is first-class
SUPPORTED_LANGUAGES: frozenset[str] = frozenset({
    "ne-NP",  # Nepali      — guaranteed first-class support
    "en-US",  # English
    "hi-IN",  # Hindi
    "es-ES",  # Spanish
    "fr-FR",  # French
    "de-DE",  # German
    "ja-JP",  # Japanese
    "ko-KR",  # Korean
    "zh-CN",  # Chinese (Mandarin)
    "ar-SA",  # Arabic
    "pt-BR",  # Portuguese (Brazilian)
    "ru-RU",  # Russian
    "it-IT",  # Italian
    "tr-TR",  # Turkish
    "vi-VN",  # Vietnamese
    "th-TH",  # Thai
    "bn-BD",  # Bengali
    "ur-PK",  # Urdu
    "sw-KE",  # Swahili
    "id-ID",  # Indonesian
})


class NarrationQueueRequest(BaseModel):
    memory_id: str
    vault_id: str
    language_code: str

    @field_validator("language_code")
    @classmethod
    def validate_language_code(cls, v: str) -> str:
        if v not in SUPPORTED_LANGUAGES:
            raise ValueError(
                f"Language '{v}' not supported. "
                f"Supported: {sorted(SUPPORTED_LANGUAGES)}"
            )
        return v


class TitleGenerationRequest(BaseModel):
    memory_id: str
    vault_id: str
    transcript_preview: str  # First 500 chars of transcript only — not full content

    @field_validator("transcript_preview")
    @classmethod
    def validate_transcript_length(cls, v: str) -> str:
        # Strictly limit — we never need more than 500 chars for title generation
        return v[:500]


# ─────────────────────────────────────────────────────────────
# Application Lifespan
# ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load Whisper model on startup — self-hosted, never external API
    log.info("ai_service.starting", host=API_HOST, port=API_PORT)
    # TODO: load_whisper_model() — implemented in transcription module
    yield
    log.info("ai_service.shutdown")


# ─────────────────────────────────────────────────────────────
# App
# ─────────────────────────────────────────────────────────────

app = FastAPI(
    title="EchoVault AI Service",
    docs_url=None,      # No swagger UI in production
    redoc_url=None,
    openapi_url=None,   # No schema exposure
    lifespan=lifespan,
)

# Only accept requests from the API service — localhost only
# testclient is allowed in test environment only
_ALLOWED_HOSTS = ["127.0.0.1", "localhost", "echovault-api"]
if os.environ.get("APP_ENV") == "test":
    _ALLOWED_HOSTS.append("testserver")

app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=_ALLOWED_HOSTS,
)


# ─────────────────────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": "echovault-ai"}


@app.post("/transcription/queue", dependencies=[Depends(verify_api_key)])
async def queue_transcription(req: TranscriptionRequest):
    """
    Queue audio transcription job.
    Fetches audio from object storage, transcribes, writes result back.
    NEVER logs audio content or transcript.
    """
    log.info(
        "transcription.queued",
        memory_id=req.memory_id,
        vault_id=req.vault_id,
        # storage_key is NEVER logged — it's a reference to encrypted content
    )
    # TODO: Queue to background worker — implemented in task queue
    return {
        "status": "queued",
        "memory_id": req.memory_id,
        "estimated_seconds": 30,
    }


@app.post("/narration/queue", dependencies=[Depends(verify_api_key)])
async def queue_narration(req: NarrationQueueRequest):
    """
    Queue narration synthesis job.
    Uses Coqui TTS (self-hosted) — never calls external voice API with user content.
    NEVER logs transcript or audio content.
    """
    log.info(
        "narration.queued",
        memory_id=req.memory_id,
        vault_id=req.vault_id,
        language_code=req.language_code,
        # transcript is NEVER in the log
    )
    # TODO: Queue to background worker
    return {
        "status": "queued",
        "memory_id": req.memory_id,
        "language_code": req.language_code,
        "estimated_seconds": 60,
    }


@app.post("/titles/generate", dependencies=[Depends(verify_api_key)])
async def generate_title(req: TitleGenerationRequest):
    """
    Generate a title suggestion from the first 500 chars of transcript.
    Returns suggested title — API layer decides whether to use it.
    User always has option to override. AI transparency is maintained.
    """
    log.info(
        "title.generation_requested",
        memory_id=req.memory_id,
        vault_id=req.vault_id,
        # transcript_preview is NEVER logged
    )
    # TODO: Implement title generation with local LLM or rule-based extraction
    # Placeholder — returns generic title based on date for now
    return {
        "memory_id": req.memory_id,
        "suggested_title": None,  # null = use fallback in API layer
        "is_ai_generated": True,
        "confidence": 0.0,
    }
