"""Tests for the complete auth lifecycle: send-code, login, JWT, logout, blacklist."""

from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from backend.models.user import User
from backend.services.email_service import email_service
from backend.services.user_service import user_service


class TestAuthFlow:
    """Tests for the auth code send and verification flow."""

    def test_send_code_success(self, client):
        """Verify send-code returns 200 and '验证码已发送' when rate limit allows and email sends."""
        email = "test@xener.dev"

        with (
            patch.object(user_service, "validate_email_format", return_value=True),
            patch.object(user_service, "check_and_set_rate_limit", new_callable=AsyncMock, return_value=True),
            patch.object(email_service, "send_verification_code", new_callable=AsyncMock),
            patch.object(user_service, "store_code", new_callable=AsyncMock),
            patch.object(user_service, "set_rate_limit", new_callable=AsyncMock),
        ):
            response = client.post("/api/auth/send-code", json={"email": email})

        assert response.status_code == 200
        data = response.json()
        assert "验证码已发送" in data.get("message", data.get("detail", ""))

    def test_send_code_rate_limited(self, client):
        """Verify send-code returns 400 with '请稍后再试' when rate limited."""
        email = "test@xener.dev"

        with (
            patch.object(user_service, "check_and_set_rate_limit", new_callable=AsyncMock, return_value=False),
            patch.object(user_service, "validate_email_format", return_value=True),
        ):
            response = client.post("/api/auth/send-code", json={"email": email})

        assert response.status_code == 400
        data = response.json()
        assert "请稍后再试" in data.get("message", data.get("detail", ""))

    def test_send_code_redis_error(self, client):
        """Verify send-code returns 500 when Redis raises an unexpected error."""
        email = "test@xener.dev"

        with (
            patch.object(
                user_service, "check_and_set_rate_limit", new_callable=AsyncMock, side_effect=Exception("Redis down")
            ),
            patch.object(user_service, "validate_email_format", return_value=True),
        ):
            response = client.post("/api/auth/send-code", json={"email": email})

        assert response.status_code == 500

    def test_login_success(self, client):
        """Verify login returns 200 with a JWT token and correct user data on valid credentials."""
        email = "test@xener.dev"
        mock_user = User(
            id=1,
            email=email,
            is_admin=False,
            created_at=datetime.utcnow(),
            last_login_at=datetime.utcnow(),
        )

        with (
            patch.object(user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "verify_code", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "get_or_create_user", new_callable=AsyncMock, return_value=mock_user),
            patch.object(user_service, "create_token", return_value="test-jwt-token"),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "123456"})

        assert response.status_code == 200
        data = response.json()
        assert data["data"]["token"] == "test-jwt-token"
        assert data["data"]["user"]["email"] == email
        assert data["data"]["user"]["is_admin"] is False

    def test_login_wrong_code(self, client):
        """Verify login returns 401 when the verification code is incorrect."""
        email = "test@xener.dev"

        with (
            patch.object(user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "verify_code", new_callable=AsyncMock, return_value=False),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "000000"})

        assert response.status_code == 401
        data = response.json()
        assert "验证码错误或已过期" in data.get("message", data.get("detail", ""))

    def test_login_rate_limited(self, client):
        """Verify login returns 429 when too many login attempts are detected."""
        email = "test@xener.dev"

        with (
            patch.object(
                user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=False
            ),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "123456"})

        assert response.status_code == 429

    def test_login_redis_error(self, client):
        """Verify login returns 500 when Redis is unavailable during code verification."""
        email = "test@xener.dev"

        with (
            patch.object(user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=True),
            patch.object(
                user_service, "verify_code", new_callable=AsyncMock, side_effect=Exception("Redis down")
            ),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "123456"})

        assert response.status_code == 500


class TestAdminAuth:
    """Tests for the admin authentication path."""

    def test_admin_login(self, client):
        """Verify admin login returns 200 with a JWT token and is_admin=True."""
        email = "admin@xener.dev"
        mock_user = User(
            id=1,
            email=email,
            is_admin=True,
            created_at=datetime.utcnow(),
            last_login_at=datetime.utcnow(),
        )

        with (
            patch.object(user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "is_admin_email", return_value=True),
            patch.object(user_service, "verify_admin_password", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "get_or_create_user", new_callable=AsyncMock, return_value=mock_user),
            patch.object(user_service, "create_token", return_value="admin-jwt"),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "adminpass"})

        assert response.status_code == 200
        data = response.json()
        assert data["data"]["token"] == "admin-jwt"
        assert data["data"]["user"]["email"] == email
        assert data["data"]["user"]["is_admin"] is True

    def test_admin_login_wrong_password(self, client):
        """Verify admin login returns 401 when the admin password is incorrect."""
        email = "admin@xener.dev"

        with (
            patch.object(user_service, "check_and_increment_login_attempt", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "is_admin_email", return_value=True),
            patch.object(user_service, "verify_admin_password", new_callable=AsyncMock, return_value=False),
        ):
            response = client.post("/api/auth/login", json={"email": email, "code": "wrongpass"})

        assert response.status_code == 401
        data = response.json()
        assert "验证码错误或已过期" in data.get("message", data.get("detail", ""))


class TestLogout:
    """Tests for the logout and token blacklist flow."""

    def test_logout_success(self, client, auth_headers):
        """Verify logout returns 200 when a valid Authorization header is provided."""
        with patch.object(user_service, "blacklist_token", new_callable=AsyncMock):
            response = client.post("/api/auth/logout", headers=auth_headers)

        assert response.status_code == 200


class TestSendCodeSMTPFailure:
    """SMTP unavailable → send-code returns 500 (12.2-AC7)."""

    def test_send_code_smtp_unavailable_500(self, client):
        """When SMTP send raises Exception, send-code returns 500."""
        from backend.services.email_service import email_service

        email = "test@xener.dev"

        with (
            patch.object(user_service, "validate_email_format", return_value=True),
            patch.object(user_service, "check_and_set_rate_limit", new_callable=AsyncMock, return_value=True),
            patch.object(email_service, "send_verification_code", new_callable=AsyncMock, side_effect=Exception("SMTP connection refused")),
            patch.object(user_service, "store_code", new_callable=AsyncMock),
        ):
            response = client.post("/api/auth/send-code", json={"email": email})

        assert response.status_code == 500
        assert "邮件发送失败" in response.json()["detail"]


class TestAdminEmailNoSMTP:
    """Admin emails bypass SMTP (12.2-AC4)."""

    def test_admin_email_skips_smtp(self, client):
        """When is_admin_email returns True, no email is sent and 200 is returned."""
        from backend.services.email_service import email_service

        email = "admin@xener.dev"

        with (
            patch.object(user_service, "validate_email_format", return_value=True),
            patch.object(user_service, "check_and_set_rate_limit", new_callable=AsyncMock, return_value=True),
            patch.object(user_service, "is_admin_email", return_value=True),
            patch.object(user_service, "set_rate_limit", new_callable=AsyncMock),
        ):
            with patch.object(email_service, "send_verification_code", new_callable=AsyncMock) as mock_send:
                response = client.post("/api/auth/send-code", json={"email": email})

        assert response.status_code == 200
        data = response.json()
        assert "验证码已发送" in data.get("message", data.get("detail", ""))
        mock_send.assert_not_called()
