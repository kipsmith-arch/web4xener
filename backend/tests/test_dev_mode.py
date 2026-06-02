"""DEV_MODE 功能单元测试

测试 DEV_MODE=true 时所有注入点的行为：验证码生成固定值、跳过 SMTP 发送、
跳过并发限制信号量。
"""
import asyncio
import logging
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from backend.core.config import settings
from backend.middleware.rate_limit import ConcurrencyLimitExceeded, concurrency_limit
from backend.services.email_service import EmailService
from backend.services.user_service import UserService


# ===========================================================================
# Helpers
# ===========================================================================

def _make_mock_settings():
    """创建完整的 mock settings 对象（dev_mode=False）"""
    s = MagicMock()
    s.dev_mode = False
    s.smtp_host = "smtp.test.com"
    s.smtp_port = 587
    s.smtp_user = ""
    s.smtp_password = ""
    s.email_from = "noreply@test.com"
    s.smtp_use_tls = False
    s.smtp_start_tls = True
    s.smtp_timeout = 10
    return s


# ===========================================================================
# [P0] generate_code DEV_MODE 行为
# ===========================================================================

class TestGenerateCodeDevMode:
    """[P0] generate_code() DEV_MODE 行为"""

    def test_dev_mode_returns_fixed_code(self):
        """DEV_MODE=true 时返回 000000"""
        svc = UserService()
        with patch.object(settings, "dev_mode", True):
            code = svc.generate_code()
        assert code == "000000"

    def test_dev_mode_false_returns_random_code(self):
        """DEV_MODE=false 时返回随机 6 位数字（回归保护）"""
        svc = UserService()
        with patch.object(settings, "dev_mode", False):
            code = svc.generate_code()
        assert len(code) == 6
        assert code.isdigit()
        assert 100000 <= int(code) <= 999999

    def test_dev_mode_false_randomness(self):
        """DEV_MODE=false 时连续调用应产生不同值"""
        svc = UserService()
        with patch.object(settings, "dev_mode", False):
            codes = [svc.generate_code() for _ in range(100)]
        assert len(set(codes)) >= 50


# ===========================================================================
# [P1] send_verification_code DEV_MODE 行为
# ===========================================================================

class TestSendVerificationCodeDevMode:
    """[P1] send_verification_code() DEV_MODE=true 跳过 SMTP"""

    @pytest.mark.asyncio
    async def test_dev_mode_skips_smtp(self):
        """DEV_MODE=true 时跳过 SMTP 并返回 None"""
        svc = EmailService()
        with patch.object(settings, "dev_mode", True):
            result = await svc.send_verification_code("user@example.com", "123456")
        assert result is None

    @pytest.mark.asyncio
    async def test_dev_mode_logs_message(self, caplog):
        """DEV_MODE=true 时记录包含验证码的跳过日志"""
        svc = EmailService()
        caplog.set_level(logging.INFO, logger="backend.services.email_service")
        with patch.object(settings, "dev_mode", True):
            await svc.send_verification_code("user@example.com", "123456")
        assert any(
            "DEV_MODE" in rec.message and "123456" in rec.message
            for rec in caplog.records
        ), "日志应包含 DEV_MODE 标记和验证码"

    @pytest.mark.asyncio
    async def test_dev_mode_masks_email_in_log(self, caplog):
        """DEV_MODE=true 时日志中的邮箱被遮蔽"""
        svc = EmailService()
        caplog.set_level(logging.INFO, logger="backend.services.email_service")
        with patch.object(settings, "dev_mode", True):
            await svc.send_verification_code("user@example.com", "123456")
        masked = "u***r@example.com"
        assert any(
            masked in rec.message for rec in caplog.records
        ), f"日志中应包含遮蔽邮箱 {masked}"


# ===========================================================================
# [P1] send_custom_email DEV_MODE 行为
# ===========================================================================

class TestSendCustomEmailDevMode:
    """[P1] send_custom_email() DEV_MODE=true 跳过 SMTP"""

    @pytest.mark.asyncio
    async def test_dev_mode_skips_smtp(self):
        """DEV_MODE=true 时跳过 SMTP 并返回 None"""
        svc = EmailService()
        with patch.object(settings, "dev_mode", True):
            result = await svc.send_custom_email(
                "user@example.com", "Test Subject", "<p>content</p>"
            )
        assert result is None

    @pytest.mark.asyncio
    async def test_dev_mode_logs_message(self, caplog):
        """DEV_MODE=true 时记录包含主题的跳过日志"""
        svc = EmailService()
        caplog.set_level(logging.INFO, logger="backend.services.email_service")
        with patch.object(settings, "dev_mode", True):
            await svc.send_custom_email(
                "user@example.com", "Test Subject", "<p>content</p>"
            )
        assert any(
            "DEV_MODE" in rec.message and "Test Subject" in rec.message
            for rec in caplog.records
        ), "日志应包含 DEV_MODE 标记和邮件主题"

    @pytest.mark.asyncio
    async def test_dev_mode_masks_email_in_log(self, caplog):
        """DEV_MODE=true 时日志中的邮箱被遮蔽"""
        svc = EmailService()
        caplog.set_level(logging.INFO, logger="backend.services.email_service")
        with patch.object(settings, "dev_mode", True):
            await svc.send_custom_email(
                "user@example.com", "Test Subject", "<p>content</p>"
            )
        masked = "u***r@example.com"
        assert any(
            masked in rec.message for rec in caplog.records
        ), f"日志中应包含遮蔽邮箱 {masked}"


# ===========================================================================
# [P1] regression — DEV_MODE=false 时 SMTP 正常调用
# ===========================================================================

class TestEmailServiceDevModeFalse:
    """[P1] regression — DEV_MODE=false 时 SMTP 正常调用"""

    @pytest.mark.asyncio
    async def test_send_verification_code_calls_smtp(self):
        """DEV_MODE=false 时 send_verification_code 调用 SMTP.send_message"""
        svc = EmailService()
        mock_smtp = AsyncMock()
        mock_cfg = _make_mock_settings()

        with (
            patch("backend.services.email_service.SMTP", return_value=mock_smtp),
            patch("backend.services.email_service.settings", mock_cfg),
        ):
            await svc.send_verification_code("user@example.com", "123456")

        mock_smtp.send_message.assert_called_once()

    @pytest.mark.asyncio
    async def test_send_custom_email_calls_smtp(self):
        """DEV_MODE=false 时 send_custom_email 调用 SMTP.send_message"""
        svc = EmailService()
        mock_smtp = AsyncMock()
        mock_cfg = _make_mock_settings()

        with (
            patch("backend.services.email_service.SMTP", return_value=mock_smtp),
            patch("backend.services.email_service.settings", mock_cfg),
        ):
            await svc.send_custom_email(
                "user@example.com", "Test Subject", "<p>content</p>"
            )

        mock_smtp.send_message.assert_called_once()


# ===========================================================================
# [P1] concurrency_limit DEV_MODE 行为
# ===========================================================================

class TestConcurrencyLimitDevMode:
    """[P1] concurrency_limit() DEV_MODE=true 跳过信号量获取"""

    @pytest.mark.asyncio
    async def test_dev_mode_skips_semaphore(self):
        """DEV_MODE=true 时直接 yield，不获取信号量"""
        request = MagicMock()
        with patch.object(settings, "dev_mode", True):
            async with concurrency_limit(request):
                pass  # 不应抛出异常

    @pytest.mark.asyncio
    async def test_dev_mode_false_acquires_semaphore(self):
        """DEV_MODE=false 且信号量可用时正常进入（不抛出异常）"""
        request = MagicMock()
        with (
            patch.object(settings, "dev_mode", False),
            patch("backend.middleware.rate_limit.get_remote_address",
                  return_value="10.0.0.1"),
        ):
            async with concurrency_limit(request):
                pass

    @pytest.mark.asyncio
    async def test_dev_mode_false_locked_raises(self):
        """DEV_MODE=false 且信号量锁定时抛出 ConcurrencyLimitExceeded"""
        request = MagicMock()
        mock_sem = MagicMock()
        mock_sem.locked.return_value = True

        with (
            patch.object(settings, "dev_mode", False),
            patch("backend.middleware.rate_limit.get_remote_address",
                  return_value="127.0.0.1"),
            patch.dict("backend.middleware.rate_limit._ip_semaphores",
                       {"127.0.0.1": mock_sem}),
        ):
            with pytest.raises(ConcurrencyLimitExceeded):
                async with concurrency_limit(request):
                    pass
