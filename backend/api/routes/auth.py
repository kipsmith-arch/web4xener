"""认证路由 — send-code / login / logout / me"""
import asyncio
import logging

from fastapi import APIRouter, HTTPException, Request

from backend.models.auth_schemas import SendCodeRequest, SendCodeResponse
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

    # 4. 普通用户 — 生成验证码 → 发邮件 → 存 Redis → 延长锁至 60s
    code = user_service.generate_code()

    try:
        await email_service.send_verification_code(email, code)
    except Exception:
        logger.exception("SMTP send failed for %s", _mask_email(email))
        raise HTTPException(status_code=500, detail="邮件发送失败，请稍后重试")

    try:
        await user_service.store_code(email, code)
    except Exception:
        logger.exception("Redis store failed for %s", _mask_email(email))
        raise HTTPException(status_code=500, detail="服务暂不可用")

    try:
        await user_service.set_rate_limit(email)
    except Exception:
        logger.exception("Failed to extend rate limit for %s", _mask_email(email))

    return SendCodeResponse(success=True, message="验证码已发送")
