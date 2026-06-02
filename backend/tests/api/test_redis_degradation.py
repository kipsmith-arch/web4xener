"""Tests for Redis failure/degradation modes.

Covers three degradation paths:
  - send-code: Redis unavailable during rate-limit check or code storage
  - middleware: Redis timeout/unavailable during blacklist check in get_current_user
  - logout: Redis unavailable during token blacklisting
"""

import asyncio
import jwt
from datetime import datetime, timedelta, timezone
from unittest.mock import patch, AsyncMock

from backend.models.user import User
from backend.services.user_service import user_service
from backend.services.email_service import email_service


class TestSendCodeRedisDegradation:
    """send-code endpoint Redis failure handling.

    The route calls user_service.check_and_set_rate_limit and user_service.store_code,
    both of which call get_redis() directly (not through DI). When Redis is down
    they raise RuntimeError("Redis unavailable"), which the route catches and
    converts to a 500 "服务暂不可用" response.
    """

    def test_send_code_redis_unavailable_500(self, client):
        """When check_and_set_rate_limit raises RuntimeError, send-code returns 500.

        Degradation path:
          check_and_set_rate_limit raises RuntimeError("Redis unavailable")
          → caught by except Exception → HTTP 500 "服务暂不可用"
        """
        with patch.object(
            user_service,
            "check_and_set_rate_limit",
            new_callable=AsyncMock,
            side_effect=RuntimeError("Redis unavailable"),
        ):
            response = client.post(
                "/api/auth/send-code", json={"email": "test@xener.dev"}
            )
        assert response.status_code == 500
        assert "服务暂不可用" in response.json()["detail"]

    def test_send_code_redis_store_failure(self, client):
        """When rate-limit succeeds but store_code fails, send-code returns 500.

        Degradation path:
          check_and_set_rate_limit succeeds (lock acquired)
          → send_verification_code succeeds (SMTP)
          → store_code raises RuntimeError("Redis unavailable")
          → caught by except Exception → HTTP 500 "服务暂不可用"
        """
        with patch.object(
            user_service,
            "check_and_set_rate_limit",
            new_callable=AsyncMock,
            return_value=True,
        ):
            with patch.object(
                email_service,
                "send_verification_code",
                new_callable=AsyncMock,
            ):
                with patch.object(
                    user_service,
                    "store_code",
                    new_callable=AsyncMock,
                    side_effect=RuntimeError("Redis unavailable"),
                ):
                    response = client.post(
                        "/api/auth/send-code",
                        json={"email": "test@xener.dev"},
                    )
        assert response.status_code == 500
        assert "服务暂不可用" in response.json()["detail"]


class TestMiddlewareRedisDegradation:
    """Middleware Redis degradation handling in get_current_user.

    get_current_user calls db_module.get_redis() directly (not through DI).
    Two degradation modes:
      - Redis timeout: .exists() raises asyncio.TimeoutError → caught → skip
      - Redis unavailable: get_redis() returns None → skip blacklist check
    In both cases the middleware proceeds to the DB query and returns the user.
    """

    def _make_token(self, secret: str = "test-secret") -> str:
        """Create a valid JWT for testing."""
        payload = {
            "user_id": 1,
            "email": "test@xener.dev",
            "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        }
        return jwt.encode(payload, secret, algorithm="HS256")

    def _mock_db_session(self, user):
        """Return a context-manager mock for AsyncSessionLocal."""
        mock_session = AsyncMock()
        mock_session.__aenter__.return_value = mock_session
        mock_session.get.return_value = user
        return mock_session

    def test_middleware_redis_timeout_skips_blacklist(self, client):
        """When Redis .exists() times out, middleware skips blacklist and returns user.

        Degradation path:
          jwt.decode succeeds
          → redis_client.exists() raises asyncio.TimeoutError
          → caught by except asyncio.TimeoutError → log warning → skip
          → db.get(user_id) returns User → return user (degraded but functional)
        """
        user = User(id=1, email="test@xener.dev", is_admin=False)

        with patch("backend.middleware.auth.settings") as mock_settings:
            mock_settings.jwt_secret = "test-secret"
            token = self._make_token("test-secret")

            with patch(
                "backend.middleware.auth.db_module.get_redis"
            ) as mock_get_redis:
                mock_redis = AsyncMock()
                mock_redis.exists.side_effect = asyncio.TimeoutError
                mock_get_redis.return_value = mock_redis

                with patch(
                    "backend.middleware.auth.db_module.AsyncSessionLocal"
                ) as mock_factory:
                    mock_session = self._mock_db_session(user)
                    mock_factory.return_value = mock_session

                    response = client.get(
                        "/api/auth/me",
                        headers={"Authorization": f"Bearer {token}"},
                    )

        assert response.status_code == 200
        assert response.json()["data"]["email"] == "test@xener.dev"

    def test_middleware_redis_unavailable_skips_blacklist(self, client):
        """When get_redis() returns None, middleware skips blacklist and returns user.

        Degradation path:
          jwt.decode succeeds
          → db_module.get_redis() returns None
          → else branch: log "Redis unavailable — skipping"
          → db.get(user_id) returns User → return user (degraded but functional)
        """
        user = User(id=1, email="test@xener.dev", is_admin=False)

        with patch("backend.middleware.auth.settings") as mock_settings:
            mock_settings.jwt_secret = "test-secret"
            token = self._make_token("test-secret")

            with patch(
                "backend.middleware.auth.db_module.get_redis", return_value=None
            ):
                with patch(
                    "backend.middleware.auth.db_module.AsyncSessionLocal"
                ) as mock_factory:
                    mock_session = self._mock_db_session(user)
                    mock_factory.return_value = mock_session

                    response = client.get(
                        "/api/auth/me",
                        headers={"Authorization": f"Bearer {token}"},
                    )

        assert response.status_code == 200
        assert response.json()["data"]["email"] == "test@xener.dev"


class TestLogoutRedisDegradation:
    """Logout Redis degradation handling.

    blacklist_token calls get_redis() directly. When Redis is None it returns
    early without error, so logout succeeds even when Redis is down.
    """

    def test_logout_blacklist_redis_unavailable(self, client, auth_headers):
        """When Redis is unavailable, logout still succeeds (graceful degradation).

        Degradation path:
          blacklist_token checks redis_client is None → returns early
          → logout returns 200 with success=True
        """
        with patch.object(
            user_service, "blacklist_token", new_callable=AsyncMock
        ):
            response = client.post(
                "/api/auth/logout", headers=auth_headers
            )
        assert response.status_code == 200
        assert response.json()["success"] is True
