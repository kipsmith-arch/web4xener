"""认证路由 — send-code / login / logout / me"""
import asyncio
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.database import get_db
from backend.middleware.auth import get_current_user, require_auth
from backend.models.auth_schemas import (
    LoginData,
    LoginRequest,
    LoginResponse,
    LogoutResponse,
    MeResponse,
    SendCodeRequest,
    SendCodeResponse,
    UserData,
)
from backend.models.user import User
from backend.middleware.rate_limit import limiter
from backend.services.user_service import user_service
from backend.services.email_service import email_service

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


router = APIRouter(prefix="/api/auth", tags=["auth"])


# ---- send-code 端点 ----


@router.post("/send-code", response_model=SendCodeResponse)
@limiter.limit("3/minute")
async def send_code(request: Request, body: SendCodeRequest):
    email = body.email

    # 1. 邮箱格式校验
    if not user_service.validate_email_format(email):
        raise HTTPException(status_code=400, detail="邮箱格式无效")

    # 2. 原子频率限制检查 + 获取发送锁（SET NX, 10s）
    try:
        is_allowed = await user_service.check_and_set_rate_limit(email)
    except Exception:
        logger.exception("Redis error for %s", _mask_email(email))
        raise HTTPException(status_code=500, detail="服务暂不可用")

    if not is_allowed:
        raise HTTPException(status_code=400, detail="请稍后再试")

    # 3. 管理员邮箱 — 延长锁至 60s + 固定延迟消除时间侧信道
    if user_service.is_admin_email(email):
        await asyncio.sleep(1.5)
        try:
            await user_service.set_rate_limit(email)
        except Exception:
            logger.exception("Failed to extend rate limit for admin %s", _mask_email(email))
        return SendCodeResponse(success=True, message="验证码已发送")

    # 4. 普通用户 — 生成验证码 → 存 Redis → 发邮件 → 延长锁至 60s
    # 先存 Redis 再发邮件：若 SMTP 失败，Redis 中的验证码会在 10min 后自动过期，用户重试即可
    code = user_service.generate_code()

    try:
        await user_service.store_code(email, code)
    except Exception:
        logger.exception("Redis store failed for %s", _mask_email(email))
        raise HTTPException(status_code=500, detail="服务暂不可用")

    try:
        await email_service.send_verification_code(email, code)
    except Exception:
        logger.exception("SMTP send failed for %s", _mask_email(email))
        raise HTTPException(status_code=500, detail="邮件发送失败，请稍后重试")

    try:
        await user_service.set_rate_limit(email)
    except Exception:
        logger.exception("Failed to extend rate limit for %s", _mask_email(email))

    return SendCodeResponse(success=True, message="验证码已发送")


# ---- Story 12.3: 登录 / 登出 / 当前用户 ----


@router.post("/login", response_model=LoginResponse)
@limiter.limit("5/minute")
async def login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    email = body.email.strip().lower()
    code = body.code.strip()

    # 频率限制检查（原子 INCR + 检查，消除 TOCTOU）
    if not await user_service.check_and_increment_login_attempt(email):
        raise HTTPException(status_code=429, detail="请求过于频繁，请稍后再试")

    is_admin = user_service.is_admin_email(email)

    if is_admin:
        if not await user_service.verify_admin_password(code):
            raise HTTPException(status_code=401, detail="验证码错误或已过期")
    else:
        try:
            valid = await user_service.verify_code(email, code)
        except Exception:
            raise HTTPException(status_code=500, detail="服务暂不可用")
        if not valid:
            raise HTTPException(status_code=401, detail="验证码错误或已过期")

    user = await user_service.get_or_create_user(db, email, is_admin=is_admin)
    user.is_admin = is_admin  # 管理员身份由运行时配置决定
    token = user_service.create_token(user)

    return LoginResponse(
        success=True,
        data=LoginData(
            token=token,
            user=UserData(
                id=user.id,
                email=user.email,
                is_admin=user.is_admin,
                created_at=user.created_at,
                last_login_at=user.last_login_at,
            ),
        ),
    )


@router.post("/logout", response_model=LogoutResponse)
async def logout(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="请先登录")
    token = authorization[7:]
    await user_service.blacklist_token(token)
    return LogoutResponse(success=True, message="已登出")


@router.get("/me", response_model=MeResponse)
async def get_me(current_user: Optional[User] = Depends(get_current_user)):
    require_auth(current_user)
    return MeResponse(
        success=True,
        data=UserData(
            id=current_user.id,
            email=current_user.email,
            is_admin=current_user.is_admin,
            created_at=current_user.created_at,
            last_login_at=current_user.last_login_at,
        ),
    )
