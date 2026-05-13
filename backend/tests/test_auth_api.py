"""send-code 端点集成测试"""
import sys
import pytest
from unittest.mock import AsyncMock, patch


@pytest.fixture(scope="module")
def client():
    """创建测试客户端，mock slowapi 限流以避免测试间状态污染。"""
    with patch("backend.middleware.rate_limit.limiter.limit", lambda *a, **kw: lambda f: f):
        sys.modules.pop("backend.api.routes.auth", None)
        from backend.api.routes.auth import router
        from fastapi.testclient import TestClient
        from fastapi import FastAPI

        app = FastAPI()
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
        # SMTP 失败后不应存储验证码，不应设置频率限制
        mock_store.assert_not_called()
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
