"""认证相关 Pydantic schemas"""
from pydantic import BaseModel, Field, field_validator


class SendCodeRequest(BaseModel):
    email: str = Field(..., description="用户邮箱")

    @field_validator("email")
    @classmethod
    def strip_email(cls, v: str) -> str:
        return v.strip()


class SendCodeResponse(BaseModel):
    success: bool
    message: str
