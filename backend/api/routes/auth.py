"""认证路由 — send-code / login / logout / me"""
import logging

from fastapi import APIRouter, HTTPException, Request

from backend.models.auth_schemas import SendCodeRequest, SendCodeResponse
from backend.middleware.rate_limit import limiter
from backend.services.user_service import user_service
from backend.services.email_service import email_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/send-code", response_model=SendCodeResponse)
@limiter.limit("3/minute")
async def send_code(request: Request, body: SendCodeRequest):
    email = body.email

    # 1. 邮箱格式校验
    if not user_service.validate_email_format(email):
        raise HTTPException(status_code=400, detail="邮箱格式无效")

    # 2. 频率限制检查（60s / email）
    try:
        allowed = await user_service.check_rate_limit(email)
    except RuntimeError:
        raise HTTPException(status_code=500, detail="服务暂不可用")

    if not allowed:
        raise HTTPException(status_code=400, detail="请稍后再试")

    # 3. 管理员邮箱 — 仅设频率限制，不发送邮件
    if user_service.is_admin_email(email):
        await user_service.set_rate_limit(email)
        return SendCodeResponse(success=True, message="验证码已发送")

    # 4. 普通用户 — 生成验证码 → 存 Redis → 发邮件
    code = user_service.generate_code()

    try:
        await user_service.store_code(email, code)
    except RuntimeError:
        raise HTTPException(status_code=500, detail="服务暂不可用")

    try:
        await email_service.send_verification_code(email, code)
    except Exception:
        logger.exception("SMTP send failed for %s", email)
        raise HTTPException(status_code=500, detail="邮件发送失败，请稍后重试")

    # 5. 发送成功后设置频率限制
    await user_service.set_rate_limit(email)

    return SendCodeResponse(success=True, message="验证码已发送")
