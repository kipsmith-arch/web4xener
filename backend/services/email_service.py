"""邮件服务 — SMTP 验证码发送"""
import logging
from email.mime.text import MIMEText

from aiosmtplib import SMTP

from backend.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    """通过外部 SMTP 服务发送邮件"""

    async def send_verification_code(self, to_email: str, code: str) -> None:
        """发送 6 位验证码 HTML 邮件"""
        html = (
            "<html><body>"
            "<p>您的验证码是：</p>"
            f'<h2 style="font-size:28px;letter-spacing:6px;color:#1E3A5F">{code}</h2>'
            "<p>验证码 10 分钟内有效。</p>"
            "</body></html>"
        )

        message = MIMEText(html, "html", "utf-8")
        message["From"] = settings.email_from
        message["To"] = to_email
        message["Subject"] = "Xener 验证码"

        smtp = SMTP(
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            use_tls=settings.smtp_port == 465,
            start_tls=settings.smtp_port == 587,
        )
        async with smtp:
            if settings.smtp_user and settings.smtp_password:
                await smtp.login(settings.smtp_user, settings.smtp_password)
            await smtp.send_message(message)

        logger.info("Verification code sent to %s", to_email)


# 服务单例
email_service = EmailService()
