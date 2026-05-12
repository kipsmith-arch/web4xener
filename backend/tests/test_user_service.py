"""UserService 单元测试"""
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from backend.services.user_service import UserService


class TestValidateEmailFormat:
    def test_valid_simple_email(self):
        svc = UserService()
        assert svc.validate_email_format("user@example.com") is True

    def test_valid_email_with_subdomain(self):
        svc = UserService()
        assert svc.validate_email_format("user@mail.example.com") is True

    def test_invalid_no_at(self):
        svc = UserService()
        assert svc.validate_email_format("notanemail") is False

    def test_invalid_no_domain(self):
        svc = UserService()
        assert svc.validate_email_format("user@") is False

    def test_invalid_empty(self):
        svc = UserService()
        assert svc.validate_email_format("") is False

    def test_invalid_no_user(self):
        svc = UserService()
        assert svc.validate_email_format("@example.com") is False


class TestIsAdminEmail:
    @patch("backend.services.user_service.settings")
    def test_admin_email_match(self, mock_settings):
        mock_settings.admin_emails = "admin@example.com,root@example.com"
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True
        assert svc.is_admin_email("root@example.com") is True

    @patch("backend.services.user_service.settings")
    def test_non_admin_email(self, mock_settings):
        mock_settings.admin_emails = "admin@example.com"
        svc = UserService()
        assert svc.is_admin_email("user@example.com") is False

    @patch("backend.services.user_service.settings")
    def test_case_insensitive(self, mock_settings):
        mock_settings.admin_emails = "Admin@Example.com"
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True
        assert svc.is_admin_email("ADMIN@EXAMPLE.COM") is True

    @patch("backend.services.user_service.settings")
    def test_empty_admin_emails(self, mock_settings):
        mock_settings.admin_emails = ""
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is False

    @patch("backend.services.user_service.settings")
    def test_admin_emails_with_whitespace(self, mock_settings):
        mock_settings.admin_emails = " admin@example.com , root@example.com "
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True


class TestGenerateCode:
    def test_code_is_6_digits(self):
        svc = UserService()
        code = svc.generate_code()
        assert len(code) == 6
        assert code.isdigit()

    def test_code_in_range(self):
        svc = UserService()
        for _ in range(100):
            code = svc.generate_code()
            assert 100000 <= int(code) <= 999999


class TestCheckRateLimit:
    @pytest.mark.asyncio
    async def test_allowed_when_key_not_exists(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.exists.return_value = False

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            result = await svc.check_rate_limit("test@example.com")
            assert result is True
            mock_redis.exists.assert_called_once_with("rate:send_code:test@example.com")

    @pytest.mark.asyncio
    async def test_blocked_when_key_exists(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.exists.return_value = True

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            result = await svc.check_rate_limit("test@example.com")
            assert result is False

    @pytest.mark.asyncio
    async def test_redis_unavailable_raises(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            with pytest.raises(RuntimeError, match="Redis unavailable"):
                await svc.check_rate_limit("test@example.com")


class TestSetRateLimit:
    @pytest.mark.asyncio
    async def test_sets_ttl_60(self):
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            await svc.set_rate_limit("test@example.com")
            mock_redis.setex.assert_called_once_with(
                "rate:send_code:test@example.com", 60, "1"
            )

    @pytest.mark.asyncio
    async def test_redis_none_noop(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            await svc.set_rate_limit("test@example.com")  # 不抛异常


class TestStoreCode:
    @pytest.mark.asyncio
    async def test_stores_with_ttl_600(self):
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            await svc.store_code("test@example.com", "123456")
            mock_redis.setex.assert_called_once_with(
                "verify:test@example.com", 600, "123456"
            )

    @pytest.mark.asyncio
    async def test_redis_none_raises(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            with pytest.raises(RuntimeError, match="Redis unavailable"):
                await svc.store_code("test@example.com", "123456")
