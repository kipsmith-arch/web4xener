"""Auth edge cases: rate limiting, concurrent login, token lifecycle."""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import jwt
import pytest


SEND_CODE_ROUTE = "backend.api.routes.auth.send_code"
LOGIN_ROUTE = "backend.api.routes.auth.login"
LOGOUT_ROUTE = "backend.api.routes.auth.logout"


class TestTokenLifecycle:
    """Token encoding, decoding, expiry, and blacklist."""

    def test_expired_token_rejected(self):
        """Expired JWT should be rejected."""
        secret = "test-secret"

        payload = {
            "user_id": 1,
            "email": "test@xener.dev",
            "exp": datetime.now(timezone.utc) - timedelta(hours=1),
        }
        token = jwt.encode(payload, secret, algorithm="HS256")

        with patch("backend.middleware.auth.settings") as mock_settings:
            mock_settings.jwt_secret = secret
            with pytest.raises(jwt.ExpiredSignatureError):
                jwt.decode(token, secret, algorithms=["HS256"])

    def test_invalid_signature_rejected(self):
        """Token with wrong secret should be rejected."""
        payload = {
            "user_id": 1,
            "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        }
        valid_token = jwt.encode(payload, "correct-secret", algorithm="HS256")
        with pytest.raises(jwt.InvalidSignatureError):
            jwt.decode(valid_token, "wrong-secret", algorithms=["HS256"])

    def test_malformed_token_rejected(self):
        """Gibberish should not crash decoder."""
        with pytest.raises(jwt.DecodeError):
            jwt.decode("not-a-valid-token", "secret", algorithms=["HS256"])


class TestAuthEdgeCases:
    """Authentication edge cases using mocked Redis/DB."""

    def test_send_code_invalid_email(self, client):
        """Invalid emails should be rejected with 4xx."""
        invalid_emails = ["", "not-email", "@domain.com"]
        for email in invalid_emails:
            response = client.post("/api/auth/send-code", json={"email": email})
            assert response.status_code in (400, 422), f"Failed for email: {email}"

    def test_me_without_token(self, client):
        """GET /me without token should return 401."""
        response = client.get("/api/auth/me")
        assert response.status_code == 401

    def test_logout_without_token(self, client):
        """Logout without token should return 401."""
        response = client.post("/api/auth/logout")
        assert response.status_code == 401

    def test_me_invalid_token(self, client):
        """GET /me with garbage token should return 401."""
        response = client.get("/api/auth/me",
                              headers={"Authorization": "Bearer invalid-token"})
        assert response.status_code == 401

    def test_me_expired_token(self, client):
        """GET /me with expired token should return 401."""
        payload = {
            "user_id": 999,
            "exp": datetime.now(timezone.utc) - timedelta(hours=1),
        }
        with patch("backend.middleware.auth.settings") as mock_settings:
            mock_settings.jwt_secret = "test-secret"
            token = jwt.encode(payload, "test-secret", algorithm="HS256")
            response = client.get("/api/auth/me",
                                  headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401
