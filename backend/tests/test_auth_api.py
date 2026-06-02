"""send-code / login / logout / me 端点集成测试"""
import sys
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from backend.core.database import get_db, get_redis


@pytest.fixture(scope="module")
def client():
    """创建测试客户端，mock slowapi 限流以避免测试间状态污染。"""
    with patch("backend.middleware.rate_limit.limiter.limit", lambda *a, **kw: lambda f: f):
        sys.modules.pop("backend.api.routes.auth", None)
        from backend.api.routes.auth import router
        from fastapi.testclient import TestClient
        from fastapi import FastAPI

        app = FastAPI()
        # 重写 get_db 依赖，避免需要真实数据库
        app.dependency_overrides[get_db] = lambda: AsyncMock()
        app.dependency_overrides[get_redis] = lambda: AsyncMock()
        app.include_router(router)
        yield TestClient(app)


class TestSendCodeApi:
    def test_success_non_admin(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.validate_email_format",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.check_and_set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_rate,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.generate_code",
                return_value="123456",
            ),
            patch(
                "backend.api.routes.auth.email_service.send_verification_code",
                new_callable=AsyncMock,
            ) as mock_send,
            patch(
                "backend.api.routes.auth.user_service.store_code",
                new_callable=AsyncMock,
            ) as mock_store,
            patch(
                "backend.api.routes.auth.user_service.set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_set_rate,
        ):
            mock_rate.return_value = True
            response = client.post(
                "/api/auth/send-code", json={"email": "user@example.com"}
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["message"] == "验证码已发送"
        # SMTP 先于 store（防止 SMTP 失败后验证码残留）
        mock_send.assert_called_once_with("user@example.com", "123456")
        mock_store.assert_called_once_with("user@example.com", "123456")
        mock_set_rate.assert_called_once_with("user@example.com")

    def test_success_admin_email(self, client):
        with (
            patch("asyncio.sleep"),
            patch(
                "backend.api.routes.auth.user_service.validate_email_format",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.check_and_set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_rate,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.generate_code",
            ) as mock_gen_code,
            patch(
                "backend.api.routes.auth.email_service.send_verification_code",
                new_callable=AsyncMock,
            ) as mock_send,
            patch(
                "backend.api.routes.auth.user_service.store_code",
                new_callable=AsyncMock,
            ) as mock_store,
            patch(
                "backend.api.routes.auth.user_service.set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_set_rate,
        ):
            mock_rate.return_value = True
            response = client.post(
                "/api/auth/send-code", json={"email": "admin@example.com"}
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["message"] == "验证码已发送"
        mock_set_rate.assert_called_once_with("admin@example.com")
        # 管理员路径不应生成验证码、存储验证码、发送邮件
        mock_gen_code.assert_not_called()
        mock_store.assert_not_called()
        mock_send.assert_not_called()

    def test_invalid_email_format(self, client):
        with patch(
            "backend.api.routes.auth.user_service.validate_email_format",
            return_value=False,
        ):
            response = client.post(
                "/api/auth/send-code", json={"email": "test@example.com"}
            )

        assert response.status_code == 400
        assert response.json()["detail"] == "邮箱格式无效"

    def test_rate_limited(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.validate_email_format",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.check_and_set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_rate,
        ):
            mock_rate.return_value = False
            response = client.post(
                "/api/auth/send-code", json={"email": "user@example.com"}
            )

        assert response.status_code == 400
        assert response.json()["detail"] == "请稍后再试"

    def test_smtp_failure(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.validate_email_format",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.check_and_set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_rate,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.generate_code",
                return_value="123456",
            ),
            patch(
                "backend.api.routes.auth.email_service.send_verification_code",
                new_callable=AsyncMock,
            ) as mock_send,
            patch(
                "backend.api.routes.auth.user_service.store_code",
                new_callable=AsyncMock,
            ) as mock_store,
            patch(
                "backend.api.routes.auth.user_service.set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_set_rate,
        ):
            mock_rate.return_value = True
            mock_send.side_effect = Exception("SMTP error")
            response = client.post(
                "/api/auth/send-code", json={"email": "user@example.com"}
            )

        assert response.status_code == 500
        assert response.json()["detail"] == "邮件发送失败，请稍后重试"
        # SMTP 失败时验证码已存储（store_code 先于 send_email），但不应延长频率限制
        mock_store.assert_called_once()
        mock_set_rate.assert_not_called()

    def test_redis_unavailable(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.validate_email_format",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.check_and_set_rate_limit",
                new_callable=AsyncMock,
            ) as mock_rate,
        ):
            mock_rate.side_effect = RuntimeError("Redis unavailable")
            response = client.post(
                "/api/auth/send-code", json={"email": "user@example.com"}
            )

        assert response.status_code == 500
        assert response.json()["detail"] == "服务暂不可用"


# ---- Story 12.3: 登录/登出/当前用户 API 测试 ----


class TestLoginApi:
    def test_success(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_code",
                new_callable=AsyncMock,
            ) as mock_verify,
            patch(
                "backend.api.routes.auth.user_service.get_or_create_user",
                new_callable=AsyncMock,
            ) as mock_get_or_create,
            patch(
                "backend.api.routes.auth.user_service.create_token",
                return_value="test-jwt-token",
            ),
        ):
            mock_rate_check.return_value = True
            mock_verify.return_value = True
            mock_user = MagicMock()
            mock_user.email = "user@example.com"
            mock_user.is_admin = False
            mock_user.created_at = None
            mock_user.last_login_at = None
            mock_get_or_create.return_value = mock_user

            response = client.post(
                "/api/auth/login", json={"email": "user@example.com", "code": "123456"}
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["token"] == "test-jwt-token"
        assert data["data"]["user"]["email"] == "user@example.com"

    def test_wrong_code(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_code",
                new_callable=AsyncMock,
            ) as mock_verify,
        ):
            mock_rate_check.return_value = True
            mock_verify.return_value = False

            response = client.post(
                "/api/auth/login", json={"email": "user@example.com", "code": "wrong"}
            )

        assert response.status_code == 401
        assert response.json()["detail"] == "验证码错误或已过期"

    def test_code_expired(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_code",
                new_callable=AsyncMock,
            ) as mock_verify,
        ):
            mock_rate_check.return_value = True
            mock_verify.return_value = False

            response = client.post(
                "/api/auth/login", json={"email": "user@example.com", "code": "expired"}
            )

        assert response.status_code == 401
        assert response.json()["detail"] == "验证码错误或已过期"

    def test_admin_password(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_admin_password",
                new_callable=AsyncMock,
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.get_or_create_user",
                new_callable=AsyncMock,
            ) as mock_get_or_create,
            patch(
                "backend.api.routes.auth.user_service.create_token",
                return_value="admin-jwt-token",
            ),
        ):
            mock_rate_check.return_value = True
            mock_user = MagicMock()
            mock_user.email = "admin@example.com"
            mock_user.is_admin = True
            mock_user.created_at = None
            mock_user.last_login_at = None
            mock_get_or_create.return_value = mock_user

            response = client.post(
                "/api/auth/login",
                json={"email": "admin@example.com", "code": "admin-password"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["user"]["is_admin"] is True

    def test_admin_wrong_password(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=True,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_admin_password",
                new_callable=AsyncMock,
                return_value=False,
            ),
        ):
            mock_rate_check.return_value = True

            response = client.post(
                "/api/auth/login",
                json={"email": "admin@example.com", "code": "wrong-password"},
            )

        assert response.status_code == 401
        assert response.json()["detail"] == "验证码错误或已过期"

    def test_auto_create_user(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
            patch(
                "backend.api.routes.auth.user_service.is_admin_email",
                return_value=False,
            ),
            patch(
                "backend.api.routes.auth.user_service.verify_code",
                new_callable=AsyncMock,
            ) as mock_verify,
            patch(
                "backend.api.routes.auth.user_service.get_or_create_user",
                new_callable=AsyncMock,
            ) as mock_get_or_create,
            patch(
                "backend.api.routes.auth.user_service.create_token",
                return_value="new-user-token",
            ),
        ):
            mock_rate_check.return_value = True
            mock_verify.return_value = True
            new_user = MagicMock()
            new_user.email = "new@example.com"
            new_user.is_admin = False
            new_user.created_at = None
            new_user.last_login_at = None
            mock_get_or_create.return_value = new_user

            response = client.post(
                "/api/auth/login", json={"email": "new@example.com", "code": "123456"}
            )

        assert response.status_code == 200
        mock_get_or_create.assert_called_once()
        args, _ = mock_get_or_create.call_args
        assert args[1] == "new@example.com"

    def test_rate_limited(self, client):
        with (
            patch(
                "backend.api.routes.auth.user_service.check_and_increment_login_attempt",
                new_callable=AsyncMock,
            ) as mock_rate_check,
        ):
            mock_rate_check.return_value = False

            response = client.post(
                "/api/auth/login", json={"email": "user@example.com", "code": "123456"}
            )

        assert response.status_code == 429


class TestLogoutApi:
    def test_success(self, client):
        with patch(
            "backend.api.routes.auth.user_service.blacklist_token",
            new_callable=AsyncMock,
        ) as mock_blacklist:
            response = client.post(
                "/api/auth/logout",
                headers={"Authorization": "Bearer test-jwt-token"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["message"] == "已登出"
        mock_blacklist.assert_called_once_with("test-jwt-token")

    def test_without_token(self, client):
        response = client.post("/api/auth/logout")

        assert response.status_code == 401
        assert response.json()["detail"] == "请先登录"

    def test_without_bearer_prefix(self, client):
        response = client.post(
            "/api/auth/logout",
            headers={"Authorization": "Basic token"},
        )

        assert response.status_code == 401
        assert response.json()["detail"] == "请先登录"


class TestMeApi:
    def test_authenticated(self, client):
        mock_user = MagicMock()
        mock_user.email = "user@example.com"
        mock_user.is_admin = False
        mock_user.created_at = None
        mock_user.last_login_at = None

        mock_session = AsyncMock()
        mock_session.get.return_value = mock_user

        import jwt as pyjwt
        from datetime import datetime, timedelta

        token = pyjwt.encode(
            {"user_id": 1, "email": "user@example.com", "is_admin": False, "exp": datetime.utcnow() + timedelta(hours=1)},
            "test-secret",
            algorithm="HS256",
        )

        with (
            patch("backend.middleware.auth.db_module.get_redis", return_value=None),
            patch("backend.middleware.auth.settings.jwt_secret", "test-secret"),
            patch("backend.middleware.auth.db_module.AsyncSessionLocal") as mock_async_session_local,
        ):
            mock_async_session_local.return_value.__aenter__.return_value = mock_session
            response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["email"] == "user@example.com"

    def test_unauthenticated(self, client):
        response = client.get("/api/auth/me")

        assert response.status_code == 401
        assert response.json()["detail"] == "请先登录"

    def test_invalid_token(self, client):
        response = client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer invalid-token"},
        )

        assert response.status_code == 401

    def test_blacklisted_token(self, client):
        import jwt as pyjwt
        from datetime import datetime, timedelta

        token = pyjwt.encode(
            {"user_id": 1, "email": "user@example.com", "is_admin": False, "exp": datetime.utcnow() + timedelta(hours=1)},
            "test-secret",
            algorithm="HS256",
        )

        mock_redis = AsyncMock()
        mock_redis.exists.return_value = True

        with (
            patch("backend.middleware.auth.db_module.get_redis", return_value=mock_redis),
            patch("backend.middleware.auth.settings.jwt_secret", "test-secret"),
        ):
            response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )

        assert response.status_code == 401
        assert response.json()["detail"] == "请先登录"


# ---- Story 12.4: 统一认证中间件替换验证 ----


class TestMeWithUnifiedMiddleware:
    """验证 GET /me 替换为统一 get_current_user 后行为不变"""

    def test_me_with_valid_token(self, client):
        """有效 token → 正常返回用户信息"""
        import jwt as pyjwt
        from datetime import datetime, timedelta

        token = _make_token(user_id=1, email="user@test.com")

        mock_user = MagicMock()
        mock_user.email = "user@test.com"
        mock_user.is_admin = False
        mock_user.created_at = None
        mock_user.last_login_at = None

        mock_session = AsyncMock()
        mock_session.get.return_value = mock_user

        with (
            patch("backend.middleware.auth.db_module.get_redis", return_value=None),
            patch("backend.middleware.auth.settings.jwt_secret", "test-secret"),
            patch("backend.middleware.auth.db_module.AsyncSessionLocal") as mock_async_session_local,
        ):
            mock_async_session_local.return_value.__aenter__.return_value = mock_session
            response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["email"] == "user@test.com"

    def test_me_with_expired_token(self, client):
        """过期 token → get_current_user 返回 None, require_auth 抛出 401"""
        expired_token = _make_token(user_id=1, email="test@test.com", expired=True)

        with (
            patch("backend.middleware.auth.db_module.get_redis", return_value=None),
            patch("backend.middleware.auth.settings.jwt_secret", "test-secret"),
        ):
            response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {expired_token}"},
            )

        assert response.status_code == 401
        assert response.json()["detail"] == "请先登录"


def _make_token(user_id: int, email: str, expired: bool = False) -> str:
    """生成测试用 JWT"""
    import jwt as pyjwt
    from datetime import datetime, timedelta

    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": False,
        "exp": datetime.utcnow() - timedelta(hours=1) if expired
                else datetime.utcnow() + timedelta(days=7),
        "iat": datetime.utcnow(),
    }
    return pyjwt.encode(payload, "test-secret", algorithm="HS256")
