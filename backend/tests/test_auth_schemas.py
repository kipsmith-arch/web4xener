"""auth_schemas Pydantic 模型测试"""
import pytest
from pydantic import ValidationError
from backend.models.auth_schemas import SendCodeRequest, SendCodeResponse


class TestSendCodeRequest:
    def test_valid_email(self):
        req = SendCodeRequest(email="user@example.com")
        assert req.email == "user@example.com"

    def test_email_with_plus(self):
        req = SendCodeRequest(email="user+tag@example.com")
        assert req.email == "user+tag@example.com"

    def test_email_stripped_whitespace(self):
        req = SendCodeRequest(email=" user@example.com ")
        assert req.email == "user@example.com"

    def test_missing_email_raises(self):
        with pytest.raises(ValidationError):
            SendCodeRequest()

    def test_empty_email(self):
        req = SendCodeRequest(email="")
        assert req.email == ""

    def test_email_without_at(self):
        req = SendCodeRequest(email="notanemail")
        assert req.email == "notanemail"


class TestSendCodeResponse:
    def test_success_response(self):
        resp = SendCodeResponse(success=True, message="验证码已发送")
        assert resp.success is True
        assert resp.message == "验证码已发送"

    def test_model_dump(self):
        resp = SendCodeResponse(success=True, message="验证码已发送")
        data = resp.model_dump()
        assert data == {"success": True, "message": "验证码已发送"}
