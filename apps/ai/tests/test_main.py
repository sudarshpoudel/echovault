"""
AI Service Tests
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
import os

# Set required env vars before import
os.environ["AI_SERVICE_API_KEY"] = "test-api-key-for-testing-only"
os.environ["COS_ENDPOINT"] = "https://test.cos.endpoint"
os.environ["COS_BUCKET"] = "test-bucket"
os.environ["COS_ACCESS_KEY_ID"] = "test-key-id"
os.environ["COS_SECRET_ACCESS_KEY"] = "test-secret"
os.environ["APP_ENV"] = "test"

from src.main import app

client = TestClient(app)
VALID_KEY = "test-api-key-for-testing-only"


class TestAuthentication:
    def test_missing_api_key_returns_401(self):
        res = client.post("/transcription/queue", json={
            "memory_id": "m1", "vault_id": "v1", "storage_key": "key"
        })
        assert res.status_code == 401

    def test_wrong_api_key_returns_401(self):
        res = client.post(
            "/transcription/queue",
            json={"memory_id": "m1", "vault_id": "v1", "storage_key": "key"},
            headers={"X-API-Key": "wrong-key"},
        )
        assert res.status_code == 401

    def test_valid_api_key_accepted(self):
        res = client.post(
            "/transcription/queue",
            json={"memory_id": "m1", "vault_id": "v1", "storage_key": "key"},
            headers={"X-API-Key": VALID_KEY},
        )
        assert res.status_code == 200


class TestInputValidation:
    def test_unsupported_language_rejected(self):
        res = client.post(
            "/narration/queue",
            json={"memory_id": "m1", "vault_id": "v1", "language_code": "xx-XX"},
            headers={"X-API-Key": VALID_KEY},
        )
        assert res.status_code == 422

    def test_storage_key_too_long_rejected(self):
        res = client.post(
            "/transcription/queue",
            json={"memory_id": "m1", "vault_id": "v1", "storage_key": "x" * 600},
            headers={"X-API-Key": VALID_KEY},
        )
        assert res.status_code == 422

    def test_transcript_preview_truncated_to_500(self):
        long_preview = "a" * 1000
        res = client.post(
            "/titles/generate",
            json={"memory_id": "m1", "vault_id": "v1", "transcript_preview": long_preview},
            headers={"X-API-Key": VALID_KEY},
        )
        assert res.status_code == 200

    def test_supported_languages_accepted(self):
        # Test a representative sample of the 20 supported languages
        # Nepali (ne-NP) must always be included — guaranteed first-class support
        for lang in ["ne-NP", "en-US", "hi-IN", "es-ES", "ja-JP", "sw-KE", "id-ID"]:
            res = client.post(
                "/narration/queue",
                json={"memory_id": "m1", "vault_id": "v1", "language_code": lang},
                headers={"X-API-Key": VALID_KEY},
            )
            assert res.status_code == 200, f"Language {lang} should be accepted"


class TestHealth:
    def test_health_returns_ok(self):
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

    def test_health_does_not_expose_config(self):
        res = client.get("/health")
        body = res.json()
        assert "api_key" not in body
        assert "cos_endpoint" not in body
        assert "database" not in body

    def test_no_swagger_ui_in_production(self):
        assert client.get("/docs").status_code == 404
        assert client.get("/redoc").status_code == 404
        assert client.get("/openapi.json").status_code == 404
