"""EmailService 单元测试"""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from backend.services.email_service import EmailService


def _make_mock_settings():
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


class TestSendVerificationCode:
    @pytest.mark.asyncio
    async def test_sends_html_email_with_code(self):
        svc = EmailService()
        mock_smtp = AsyncMock()

        with (
            patch("backend.services.email_service.SMTP", return_value=mock_smtp),
            patch("backend.services.email_service.settings", _make_mock_settings()),
        ):
            await svc.send_verification_code("user@example.com", "123456")

        mock_smtp.send_message.assert_called_once()
        message = mock_smtp.send_message.call_args[0][0]
        assert message["To"] == "user@example.com"
        payload = message.get_payload(decode=True)
        assert payload is not None
        assert b"123456" in payload

    @pytest.mark.asyncio
    async def test_raises_on_smtp_failure(self):
        svc = EmailService()
        mock_smtp = AsyncMock()
        mock_smtp.send_message.side_effect = Exception("Connection refused")

        with (
            patch("backend.services.email_service.SMTP", return_value=mock_smtp),
            patch("backend.services.email_service.settings", _make_mock_settings()),
        ):
            with pytest.raises(Exception, match="Connection refused"):
                await svc.send_verification_code("user@example.com", "123456")

    @pytest.mark.asyncio
    async def test_login_when_credentials_configured(self):
        svc = EmailService()
        mock_smtp = AsyncMock()
        mock_settings = _make_mock_settings()
        mock_settings.smtp_user = "noreply@test.com"
        mock_settings.smtp_password = "pass123"

        with (
            patch("backend.services.email_service.SMTP", return_value=mock_smtp),
            patch("backend.services.email_service.settings", mock_settings),
        ):
            await svc.send_verification_code("user@example.com", "654321")

            mock_smtp.login.assert_called_once_with(
                "noreply@test.com", "pass123"
            )

    @pytest.mark.asyncio
    async def test_raises_when_smtp_host_empty(self):
        svc = EmailService()
        mock_settings = _make_mock_settings()
        mock_settings.smtp_host = ""

        with patch("backend.services.email_service.settings", mock_settings):
            with pytest.raises(RuntimeError, match="SMTP 未配置"):
                await svc.send_verification_code("user@example.com", "123456")
