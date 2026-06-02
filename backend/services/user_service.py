"""用户服务 — 验证码生成、邮箱校验、管理员判断"""
import asyncio
import hashlib
import logging
import secrets
from datetime import datetime, timedelta

import bcrypt
import jwt
from sqlalchemy import select

from backend.core.config import settings
from backend.core.database import get_redis
from backend.models.user import User

logger = logging.getLogger(__name__)

from backend.models.auth_schemas import EMAIL_RE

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
        return bool(EMAIL_RE.match(email))

    def is_admin_email(self, email: str) -> bool:
        """检查邮箱是否属于管理员配置。大小写不敏感。"""
        admins = _get_admin_emails()
        if not admins:
            return False
        return email.strip().lower() in admins

    # ---- 验证码 --------------------------------------------------------------

    def generate_code(self) -> str:
        """生成 6 位密码学安全随机数字验证码"""
        if settings.dev_mode:
            return "000000"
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
        DEV_MODE=true 时直接返回 True。

        Returns True 表示获取锁成功（允许发送），False 表示已被限制。
        若当前锁不存在则设为 10s TTL；SMTP 成功后由 set_rate_limit 扩展至 60s。
        SMTP 失败时锁在 10s 后自动过期，允许用户重试。
        """
        if settings.dev_mode:
            return True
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


    # ---- Story 12.3: 验证码校验 / 用户 CRUD / JWT / 管理员密码 -----------------

    async def verify_code(self, email: str, code: str) -> bool:
        """校验验证码，一次性使用。原子 GETDEL 避免 TOCTOU。"""
        redis_client = get_redis()
        if redis_client is None:
            raise RuntimeError("Redis unavailable")
        stored = await redis_client.getdel(f"verify:{email}")
        if stored is None:
            return False
        return secrets.compare_digest(stored.decode(), code)

    async def get_or_create_user(self, db, email: str, is_admin: bool = False) -> User:
        """查询用户，不存在则创建。更新 last_login_at。捕获 IntegrityError 处理并发。"""
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()
        if user is None:
            from sqlalchemy.exc import IntegrityError
            try:
                user = User(email=email, is_admin=is_admin, last_login_at=datetime.utcnow())
                db.add(user)
                await db.commit()
                await db.refresh(user)
            except IntegrityError:
                await db.rollback()
                result = await db.execute(select(User).where(User.email == email))
                user = result.scalar_one_or_none()
                if user is None:
                    raise
                user.last_login_at = datetime.utcnow()
                await db.commit()
                await db.refresh(user)
        else:
            user.last_login_at = datetime.utcnow()
            await db.commit()
            await db.refresh(user)
        return user

    def create_token(self, user: User) -> str:
        """签发 JWT，7 天过期。"""
        payload = {
            "user_id": user.id,
            "email": user.email,
            "is_admin": user.is_admin,
            "exp": datetime.utcnow() + timedelta(days=settings.jwt_expiration_days),
            "iat": datetime.utcnow(),
        }
        return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")

    def hash_token(self, token: str) -> str:
        """SHA256 哈希（用于黑名单 key）。"""
        return hashlib.sha256(token.encode()).hexdigest()

    async def blacklist_token(self, token: str):
        """将 JWT 加入 Redis 黑名单，TTL = token 剩余有效期。"""
        redis_client = get_redis()
        if redis_client is None:
            return
        token_hash = self.hash_token(token)
        try:
            payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
            remaining = max(1, int(payload["exp"] - datetime.utcnow().timestamp()))
            await redis_client.setex(f"blacklist:{token_hash}", remaining, "1")
        except jwt.PyJWTError:
            logger.warning("Attempt to blacklist invalid/expired token")

    async def verify_admin_password(self, password: str) -> bool:
        """bcrypt 比对管理员密码（异步执行避免阻塞事件循环）。
        DEV_MODE=true 时直接比对固定值 "000000"。"""
        if settings.dev_mode:
            return password == "000000"
        if not settings.admin_password_hash:
            return False
        try:
            return await asyncio.to_thread(
                bcrypt.checkpw,
                password.encode(),
                settings.admin_password_hash.encode(),
            )
        except (ValueError, TypeError):
            return False

    async def check_and_increment_login_attempt(self, email: str) -> bool:
        """原子检查并递增登录尝试次数（60s TTL）。DEV_MODE=true 时直接返回 True。"""
        if settings.dev_mode:
            return True
        redis_client = get_redis()
        if redis_client is None:
            return True
        key = f"rate:login:{email.lower()}"
        count = await redis_client.incr(key)
        if count == 1:
            await redis_client.expire(key, 60)
        if count > 5:
            return False
        return True

    async def check_login_rate_limit(self, email: str) -> bool:
        """检查 login 频率限制，返回 True = 允许。"""
        redis_client = get_redis()
        if redis_client is None:
            return True
        key = f"rate:login:{email.lower()}"
        count = await redis_client.get(key)
        if count:
            try:
                if int(count) >= 5:
                    return False
            except (ValueError, TypeError):
                logger.warning("Invalid rate limit count value: %s", count)
        return True

    async def increment_login_attempt(self, email: str):
        """递增 login 尝试次数（60s TTL）。"""
        redis_client = get_redis()
        if redis_client is None:
            return
        key = f"rate:login:{email.lower()}"
        await redis_client.incr(key)
        await redis_client.expire(key, 60)


# 服务单例
user_service = UserService()
