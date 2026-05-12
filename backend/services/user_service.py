"""用户服务 — 验证码生成、邮箱校验、管理员判断"""
import logging
import random
import re

from backend.core.config import settings
from backend.core.database import get_redis

logger = logging.getLogger(__name__)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class UserService:
    """用户认证与验证码管理服务"""

    # ---- 邮箱校验 ------------------------------------------------------------

    def validate_email_format(self, email: str) -> bool:
        """基本邮箱格式校验（非空 + 含 @ + 含域名）"""
        return bool(_EMAIL_RE.match(email))

    def is_admin_email(self, email: str) -> bool:
        """检查邮箱是否属于管理员配置。大小写不敏感。"""
        if not settings.admin_emails:
            return False
        admin_list = [
            e.strip().lower()
            for e in settings.admin_emails.split(",")
            if e.strip()
        ]
        return email.strip().lower() in admin_list

    # ---- 验证码 --------------------------------------------------------------

    def generate_code(self) -> str:
        """生成 6 位随机数字验证码"""
        return str(random.randint(100000, 999999))

    async def store_code(self, email: str, code: str) -> None:
        """将验证码存入 Redis，TTL 600 秒（10 分钟）"""
        r = get_redis()
        if r is None:
            raise RuntimeError("Redis unavailable")
        await r.setex(f"verify:{email}", 600, code)

    # ---- 频率限制 ------------------------------------------------------------

    async def check_rate_limit(self, email: str) -> bool:
        """检查 email 是否在 60s 冷却期内。True = 允许发送。"""
        r = get_redis()
        if r is None:
            raise RuntimeError("Redis unavailable")
        return not await r.exists(f"rate:send_code:{email}")

    async def set_rate_limit(self, email: str) -> None:
        """设置 60s 冷却期"""
        r = get_redis()
        if r is not None:
            await r.setex(f"rate:send_code:{email}", 60, "1")


# 服务单例
user_service = UserService()
