"""认证相关 Pydantic schemas"""
import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(
    r"^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r"@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
)


class SendCodeRequest(BaseModel):
    email: str = Field(..., max_length=254, description="用户邮箱")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        """去除首尾空白并统一转为小写"""
        v = v.strip()
        if not v:
            raise ValueError("邮箱不能为空")
        if len(v) > 254:
            raise ValueError("邮箱长度不能超过 254 字符")
        if not EMAIL_RE.match(v):
            raise ValueError("邮箱格式无效")
        return v.lower()


class SendCodeResponse(BaseModel):
    success: bool
    message: str


# ---- Story 12.3: 登录/登出接口 Schema 扩展 ----


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=254)
    code: str = Field(..., min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("邮箱不能为空")
        if len(v) > 254:
            raise ValueError("邮箱长度不能超过 254 字符")
        if not EMAIL_RE.match(v):
            raise ValueError("邮箱格式无效")
        return v.lower()


class UserData(BaseModel):
    id: int
    email: str
    is_admin: bool
    created_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None


class LoginData(BaseModel):
    token: str
    user: UserData


class LoginResponse(BaseModel):
    success: bool
    data: LoginData


class LogoutResponse(BaseModel):
    success: bool
    message: str


class MeResponse(BaseModel):
    success: bool
    data: UserData
