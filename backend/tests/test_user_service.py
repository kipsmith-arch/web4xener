"""UserService 单元测试"""
import hashlib
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import bcrypt
import jwt
import pytest

from backend.core.config import settings
from backend.models.user import User
from backend.services.user_service import UserService, _reset_admin_email_cache


class TestValidateEmailFormat:
    def test_valid_simple_email(self):
        svc = UserService()
        assert svc.validate_email_format("user@example.com") is True

    def test_valid_email_with_subdomain(self):
        svc = UserService()
        assert svc.validate_email_format("user@mail.example.com") is True

    def test_invalid_no_at(self):
        svc = UserService()
        assert svc.validate_email_format("notanemail") is False

    def test_invalid_no_domain(self):
        svc = UserService()
        assert svc.validate_email_format("user@") is False

    def test_invalid_empty(self):
        svc = UserService()
        assert svc.validate_email_format("") is False

    def test_invalid_no_user(self):
        svc = UserService()
        assert svc.validate_email_format("@example.com") is False

    def test_invalid_double_dot(self):
        svc = UserService()
        assert svc.validate_email_format("user..name@example.com") is False

    def test_invalid_leading_dot(self):
        svc = UserService()
        assert svc.validate_email_format(".user@example.com") is False


class TestIsAdminEmail:
    @patch("backend.services.user_service.settings")
    def test_admin_email_match(self, mock_settings):
        _reset_admin_email_cache()
        mock_settings.admin_emails = "admin@example.com,root@example.com"
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True
        assert svc.is_admin_email("root@example.com") is True

    @patch("backend.services.user_service.settings")
    def test_non_admin_email(self, mock_settings):
        _reset_admin_email_cache()
        mock_settings.admin_emails = "admin@example.com"
        svc = UserService()
        assert svc.is_admin_email("user@example.com") is False

    @patch("backend.services.user_service.settings")
    def test_case_insensitive(self, mock_settings):
        _reset_admin_email_cache()
        mock_settings.admin_emails = "Admin@Example.com"
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True
        assert svc.is_admin_email("ADMIN@EXAMPLE.COM") is True

    @patch("backend.services.user_service.settings")
    def test_empty_admin_emails(self, mock_settings):
        _reset_admin_email_cache()
        mock_settings.admin_emails = ""
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is False

    @patch("backend.services.user_service.settings")
    def test_admin_emails_with_whitespace(self, mock_settings):
        _reset_admin_email_cache()
        mock_settings.admin_emails = " admin@example.com , root@example.com "
        svc = UserService()
        assert svc.is_admin_email("admin@example.com") is True


class TestGenerateCode:
    def test_code_is_6_digits(self):
        svc = UserService()
        with patch.object(settings, "dev_mode", False):
            code = svc.generate_code()
        assert len(code) == 6
        assert code.isdigit()

    def test_code_in_range(self):
        svc = UserService()
        with patch.object(settings, "dev_mode", False):
            for _ in range(100):
                code = svc.generate_code()
                assert 100000 <= int(code) <= 999999

    def test_generate_code_randomness(self):
        """连续调用产生的验证码应不同"""
        svc = UserService()
        with patch.object(settings, "dev_mode", False):
            codes = [svc.generate_code() for _ in range(100)]
        # 100 次调用中至少应有 50 个不同的值
        assert len(set(codes)) >= 50


class TestCheckAndSetRateLimit:
    @pytest.mark.asyncio
    async def test_acquired_when_key_not_exists(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.set.return_value = True  # SET NX 成功

        with (
            patch("backend.services.user_service.get_redis", return_value=mock_redis),
            patch.object(settings, "dev_mode", False),
        ):
            result = await svc.check_and_set_rate_limit("test@example.com")
            assert result is True
            mock_redis.set.assert_called_once_with(
                "rate:send_code:test@example.com", "1", nx=True, ex=10
            )

    @pytest.mark.asyncio
    async def test_blocked_when_key_exists(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.set.return_value = None  # SET NX 失败（key 已存在）

        with (
            patch("backend.services.user_service.get_redis", return_value=mock_redis),
            patch.object(settings, "dev_mode", False),
        ):
            result = await svc.check_and_set_rate_limit("test@example.com")
            assert result is False

    @pytest.mark.asyncio
    async def test_redis_unavailable_raises(self):
        svc = UserService()
        with (
            patch("backend.services.user_service.get_redis", return_value=None),
            patch.object(settings, "dev_mode", False),
        ):
            with pytest.raises(RuntimeError, match="Redis unavailable"):
                await svc.check_and_set_rate_limit("test@example.com")


class TestSetRateLimit:
    @pytest.mark.asyncio
    async def test_sets_ttl_60(self):
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            await svc.set_rate_limit("test@example.com")
            mock_redis.setex.assert_called_once_with(
                "rate:send_code:test@example.com", 60, "1"
            )

    @pytest.mark.asyncio
    async def test_redis_none_logs_and_returns(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            await svc.set_rate_limit("test@example.com")  # 不抛异常，仅记录日志


class TestStoreCode:
    @pytest.mark.asyncio
    async def test_stores_with_ttl_600(self):
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            await svc.store_code("test@example.com", "123456")
            mock_redis.setex.assert_called_once_with(
                "verify:test@example.com", 600, "123456"
            )

    @pytest.mark.asyncio
    async def test_redis_none_raises(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            with pytest.raises(RuntimeError, match="Redis unavailable"):
                await svc.store_code("test@example.com", "123456")


# ---- Story 12.3: 登录/登出 Service 单元测试 ----


class TestVerifyCode:
    @pytest.mark.asyncio
    async def test_success(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.getdel.return_value = b"123456"

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            result = await svc.verify_code("test@example.com", "123456")
            assert result is True
            mock_redis.getdel.assert_called_once_with("verify:test@example.com")

    @pytest.mark.asyncio
    async def test_wrong_code(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.getdel.return_value = b"654321"

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            result = await svc.verify_code("test@example.com", "123456")
            assert result is False

    @pytest.mark.asyncio
    async def test_expired_code(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.getdel.return_value = None

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            result = await svc.verify_code("test@example.com", "123456")
            assert result is False

    @pytest.mark.asyncio
    async def test_delete_after_use(self):
        """验证无论成功还是失败，验证码都被删除（GETDEL 原子操作）"""
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            mock_redis.getdel.return_value = b"123456"
            await svc.verify_code("test@example.com", "123456")
            assert mock_redis.getdel.call_count == 1

            mock_redis.getdel.return_value = b"654321"
            await svc.verify_code("test@example.com", "000000")
            assert mock_redis.getdel.call_count == 2

    @pytest.mark.asyncio
    async def test_redis_unavailable_raises(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            with pytest.raises(RuntimeError, match="Redis unavailable"):
                await svc.verify_code("test@example.com", "123456")


class TestCreateToken:
    def test_contains_claims(self):
        svc = UserService()
        user = MagicMock(spec=User)
        user.id = 1
        user.email = "test@example.com"
        user.is_admin = False

        with patch.object(settings, "jwt_secret", "test-secret"):
            token = svc.create_token(user)
            payload = jwt.decode(token, "test-secret", algorithms=["HS256"])
            assert payload["user_id"] == 1
            assert payload["email"] == "test@example.com"
            assert payload["is_admin"] is False

    def test_expiry(self):
        svc = UserService()
        user = MagicMock(spec=User)
        user.id = 1
        user.email = "test@example.com"
        user.is_admin = False

        with (
            patch.object(settings, "jwt_secret", "test-secret"),
            patch("backend.services.user_service.datetime") as mock_dt,
        ):
            fixed_now = datetime(2026, 1, 1, 12, 0, 0)
            mock_dt.utcnow.return_value = fixed_now

            token = svc.create_token(user)
            payload = jwt.decode(token, "test-secret", algorithms=["HS256"], options={"verify_exp": False})

            expected_exp = (fixed_now - datetime(1970, 1, 1)).total_seconds() + 7 * 86400
            assert abs(payload["exp"] - expected_exp) < 5


class TestHashToken:
    def test_sha256(self):
        svc = UserService()
        token = "test-token"
        expected = hashlib.sha256(token.encode()).hexdigest()
        assert svc.hash_token(token) == expected

    def test_different_tokens_different_hashes(self):
        svc = UserService()
        assert svc.hash_token("token-a") != svc.hash_token("token-b")


class TestBlacklistToken:
    @pytest.mark.asyncio
    async def test_sets_blacklist_key(self):
        svc = UserService()
        mock_redis = AsyncMock()
        token = jwt.encode(
            {"exp": datetime.utcnow() + timedelta(hours=1)},
            "test-secret",
            algorithm="HS256",
        )

        with (
            patch("backend.services.user_service.get_redis", return_value=mock_redis),
            patch.object(settings, "jwt_secret", "test-secret"),
        ):
            await svc.blacklist_token(token)
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            args, _ = mock_redis.setex.call_args
            assert args[0] == f"blacklist:{token_hash}"

    @pytest.mark.asyncio
    async def test_redis_unavailable_does_not_raise(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            await svc.blacklist_token("any-token")


class TestVerifyAdminPassword:
    @pytest.mark.asyncio
    async def test_correct_password(self):
        svc = UserService()
        password = "admin123"
        hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

        with (
            patch.object(settings, "admin_password_hash", hashed),
            patch.object(settings, "dev_mode", False),
        ):
            assert await svc.verify_admin_password(password) is True

    @pytest.mark.asyncio
    async def test_wrong_password(self):
        svc = UserService()
        hashed = bcrypt.hashpw(b"correct-password", bcrypt.gensalt()).decode()

        with patch.object(settings, "admin_password_hash", hashed):
            assert await svc.verify_admin_password("wrong-password") is False

    @pytest.mark.asyncio
    async def test_empty_config(self):
        svc = UserService()
        with patch.object(settings, "admin_password_hash", ""):
            assert await svc.verify_admin_password("anything") is False

    @pytest.mark.asyncio
    async def test_invalid_hash_format(self):
        svc = UserService()
        with patch.object(settings, "admin_password_hash", "not-a-valid-hash"):
            assert await svc.verify_admin_password("anything") is False


class TestGetOrCreateUser:
    @pytest.mark.asyncio
    async def test_existing_user(self):
        svc = UserService()
        mock_db = MagicMock()
        mock_db.execute = AsyncMock()
        mock_db.commit = AsyncMock()
        mock_db.refresh = AsyncMock()
        mock_result = MagicMock()
        existing_user = MagicMock(spec=User)
        existing_user.email = "test@example.com"
        mock_result.scalar_one_or_none.return_value = existing_user
        mock_db.execute.return_value = mock_result

        result = await svc.get_or_create_user(mock_db, "test@example.com")
        assert result is existing_user
        assert existing_user.last_login_at is not None
        mock_db.commit.assert_called_once()

    @pytest.mark.asyncio
    async def test_new_user(self):
        svc = UserService()
        mock_db = MagicMock()
        mock_db.execute = AsyncMock()
        mock_db.commit = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None
        mock_db.execute.return_value = mock_result

        async def refresh_side_effect(obj):
            obj.id = 1

        mock_db.refresh = AsyncMock(side_effect=refresh_side_effect)

        result = await svc.get_or_create_user(mock_db, "new@example.com")
        mock_db.add.assert_called_once()
        mock_db.commit.assert_called_once()
        assert result.email == "new@example.com"
        assert result.is_admin is False

    @pytest.mark.asyncio
    async def test_concurrent_create_integrity_error(self):
        """并发创建时 IntegrityError → 回滚后重查，返回并发插入的用户"""
        from sqlalchemy.exc import IntegrityError

        svc = UserService()
        mock_db = MagicMock()
        mock_db.add = MagicMock()
        mock_db.refresh = AsyncMock()

        existing_user = MagicMock(spec=User)
        existing_user.email = "race@example.com"

        # 第一次 execute 返回 None（用户不存在），第二次返回并发插入的用户
        first_result = MagicMock()
        first_result.scalar_one_or_none.return_value = None
        second_result = MagicMock()
        second_result.scalar_one_or_none.return_value = existing_user
        mock_db.execute = AsyncMock(side_effect=[first_result, second_result])

        # commit 第一次抛 IntegrityError（并发插入），第二次成功
        mock_db.commit = AsyncMock(
            side_effect=[IntegrityError("", "", ""), None]
        )
        mock_db.rollback = AsyncMock()

        result = await svc.get_or_create_user(mock_db, "race@example.com")

        assert result is existing_user
        assert mock_db.execute.call_count == 2
        assert mock_db.commit.call_count == 2
        mock_db.rollback.assert_called_once()


class TestCheckLoginRateLimit:
    @pytest.mark.asyncio
    async def test_allowed_when_below_limit(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.get.return_value = b"3"

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            assert await svc.check_login_rate_limit("test@example.com") is True

    @pytest.mark.asyncio
    async def test_blocked_when_at_limit(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.get.return_value = b"5"

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            assert await svc.check_login_rate_limit("test@example.com") is False

    @pytest.mark.asyncio
    async def test_allowed_when_no_key(self):
        svc = UserService()
        mock_redis = AsyncMock()
        mock_redis.get.return_value = None

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            assert await svc.check_login_rate_limit("test@example.com") is True

    @pytest.mark.asyncio
    async def test_redis_unavailable_allowed(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            assert await svc.check_login_rate_limit("test@example.com") is True


class TestIncrementLoginAttempt:
    @pytest.mark.asyncio
    async def test_increments_and_sets_expiry(self):
        svc = UserService()
        mock_redis = AsyncMock()

        with patch("backend.services.user_service.get_redis", return_value=mock_redis):
            await svc.increment_login_attempt("test@example.com")
            mock_redis.incr.assert_called_once_with("rate:login:test@example.com")
            mock_redis.expire.assert_called_once_with("rate:login:test@example.com", 60)

    @pytest.mark.asyncio
    async def test_redis_unavailable_does_not_raise(self):
        svc = UserService()
        with patch("backend.services.user_service.get_redis", return_value=None):
            await svc.increment_login_attempt("test@example.com")
