"""邮件服务 — SMTP 验证码发送"""
import logging
from email.mime.text import MIMEText

from aiosmtplib import SMTP

from backend.core.config import settings

logger = logging.getLogger(__name__)


def _mask_email(email: str) -> str:
    """遮蔽邮箱地址用于日志输出"""
    if "@" in email:
        local, domain = email.split("@", 1)
        if len(local) > 2:
            local = local[0] + "***" + local[-1]
        else:
            local = local[0] + "***"
        return f"{local}@{domain}"
    return email[:1] + "***"


class EmailService:
    """通过外部 SMTP 服务发送邮件"""

    async def _send_email(self, to_email: str, subject: str, html: str) -> None:
        """底层 SMTP 发送（提取公共逻辑）"""
        if not settings.smtp_host:
            raise RuntimeError("SMTP 未配置（smtp_host 为空）")

        message = MIMEText(html, "html", "utf-8")
        message["From"] = settings.email_from
        message["To"] = to_email
        message["Subject"] = subject

        smtp = SMTP(
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            use_tls=settings.smtp_use_tls,
            start_tls=settings.smtp_start_tls,
            timeout=settings.smtp_timeout,
        )
        async with smtp:
            if settings.smtp_user and settings.smtp_password:
                await smtp.login(settings.smtp_user, settings.smtp_password)
            await smtp.send_message(message)

    async def send_verification_code(self, to_email: str, code: str) -> None:
        """发送 6 位验证码 HTML 邮件"""
        if settings.dev_mode:
            logger.info("DEV_MODE: skip sending code %s to %s", code, _mask_email(to_email))
            return
        html = (
            "<html><body>"
            "<p>您的验证码是：</p>"
            f'<h2 style="font-size:28px;letter-spacing:6px;color:#1E3A5F">{code}</h2>'
            "<p>验证码 10 分钟内有效。</p>"
            "</body></html>"
        )
        await self._send_email(to_email, "Xener 验证码", html)
        logger.info("Verification code sent to %s", _mask_email(to_email))

    async def send_custom_email(self, to_email: str, subject: str, html: str) -> None:
        """发送自定义内容的 HTML 邮件（用于过期通知等）"""
        if settings.dev_mode:
            logger.info("DEV_MODE: skip sending custom email '%s' to %s", subject, _mask_email(to_email))
            return
        await self._send_email(to_email, subject, html)
        logger.info("Custom email sent to %s: %s", _mask_email(to_email), subject)


# 服务单例
email_service = EmailService()
