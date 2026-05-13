"""用户服务 — 验证码生成、邮箱校验、管理员判断"""
import logging
import re
import secrets

from backend.core.config import settings
from backend.core.database import get_redis

logger = logging.getLogger(__name__)

# 邮箱本地部分：不能以点开头/结尾，不能有连续点
_EMAIL_RE = re.compile(
    r"^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r"@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
)

# 缓存管理员邮箱列表（模块加载时解析一次）
_ADMIN_EMAILS_CACHE: set[str] | None = None


def _get_admin_emails() -> set[str]:
    """懒加载并缓存管理员邮箱集合（大小写不敏感）"""
    global _ADMIN_EMAILS_CACHE
    if _ADMIN_EMAILS_CACHE is not None:
        return _ADMIN_EMAILS_CACHE
    if not settings.admin_emails:
        _ADMIN_EMAILS_CACHE = set()
    else:
        _ADMIN_EMAILS_CACHE = {
            e.strip().lower()
            for e in settings.admin_emails.split(",")
            if e.strip()
        }
    return _ADMIN_EMAILS_CACHE


def _reset_admin_email_cache() -> None:
    """仅供测试使用：重置管理员邮箱缓存"""
    global _ADMIN_EMAILS_CACHE
    _ADMIN_EMAILS_CACHE = None


class UserService:
    """用户认证与验证码管理服务"""

    # ---- 邮箱校验 ------------------------------------------------------------

    def validate_email_format(self, email: str) -> bool:
        """基本邮箱格式校验"""
        if not email or len(email) > 254:
            return False
        return bool(_EMAIL_RE.match(email))

    def is_admin_email(self, email: str) -> bool:
        """检查邮箱是否属于管理员配置。大小写不敏感。"""
        admins = _get_admin_emails()
        if not admins:
            return False
        return email.strip().lower() in admins

    # ---- 验证码 --------------------------------------------------------------

    def generate_code(self) -> str:
        """生成 6 位密码学安全随机数字验证码"""
        return str(secrets.randbelow(900000) + 100000)

    async def store_code(self, email: str, code: str) -> None:
        """将验证码存入 Redis，TTL 600 秒（10 分钟）"""
        r = get_redis()
        if r is None:
            raise RuntimeError("Redis unavailable")
        key = f"verify:{email}"
        await r.setex(key, 600, code)

    # ---- 频率限制 ------------------------------------------------------------

    async def check_and_set_rate_limit(self, email: str) -> bool:
        """原子检查并获取发送锁（SET NX，10s 短锁）。

        Returns True 表示获取锁成功（允许发送），False 表示已被限制。
        若当前锁不存在则设为 10s TTL；SMTP 成功后由 set_rate_limit 扩展至 60s。
        SMTP 失败时锁在 10s 后自动过期，允许用户重试。
        """
        r = get_redis()
        if r is None:
            raise RuntimeError("Redis unavailable")
        key = f"rate:send_code:{email}"
        acquired = await r.set(key, "1", nx=True, ex=10)
        return bool(acquired)

    async def set_rate_limit(self, email: str) -> None:
        """将已有的发送锁延长至 60s（SMTP 成功后调用）"""
        r = get_redis()
        if r is None:
            logger.error("Redis unavailable, cannot set rate limit for %s", email[:3] + "***")
            return
        key = f"rate:send_code:{email}"
        await r.setex(key, 60, "1")


# 服务单例
user_service = UserService()
