"""认证中间件单元测试 — get_current_user / require_auth / require_owner"""
import jwt
import pytest
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

from backend.middleware.auth import get_current_user, require_auth, require_owner
from fastapi import HTTPException
from backend.core.config import settings


class TestGetCurrentUser:
    """get_current_user 单元测试"""
    pytestmark = pytest.mark.asyncio

    async def test_no_auth_header(self):
        """无 Authorization 头 → 返回 None"""
        user = await get_current_user(authorization=None)
        assert user is None

    async def test_empty_bearer(self):
        """Authorization: Bearer  → 返回 None"""
        user = await get_current_user(authorization="Bearer ")
        assert user is None

    async def test_not_bearer(self):
        """非 Bearer 格式 → 返回 None"""
        user = await get_current_user(authorization="Basic xxx")
        assert user is None

    @patch("backend.middleware.auth.db_module.get_redis")
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_valid_token(self, mock_async_session_local, mock_get_redis):
        """有效 JWT → 返回 User（Redis 可用，未在黑名单中）"""
        mock_redis = AsyncMock()
        mock_redis.exists.return_value = 0  # 不在黑名单中
        mock_get_redis.return_value = mock_redis
        token = _make_token(user_id=1, email="test@test.com")
        mock_session = AsyncMock()
        mock_session.get.return_value = MagicMock(id=1, email="test@test.com")
        mock_async_session_local.return_value.__aenter__.return_value = mock_session
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is not None
        assert user.id == 1

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    async def test_expired_token(self, mock_get_redis):
        """过期 JWT → 返回 None"""
        token = _make_token(user_id=1, email="test@test.com", expired=True)
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is None

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    async def test_invalid_token(self, mock_get_redis):
        """无效 JWT → 返回 None"""
        user = await get_current_user(
            authorization="Bearer invalid.jwt.token",
        )
        assert user is None

    @patch("backend.middleware.auth.db_module.get_redis")
    async def test_blacklisted_token(self, mock_get_redis):
        """黑名单中的 token → 返回 None"""
        mock_redis = AsyncMock()
        mock_redis.exists.return_value = 1  # 黑名单命中
        mock_get_redis.return_value = mock_redis
        token = _make_token(user_id=1, email="test@test.com")
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is None

    @patch("backend.middleware.auth.db_module.get_redis")
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_redis_timeout(self, mock_async_session_local, mock_get_redis):
        """Redis 超时 → 跳过黑名单检查，返回 User"""
        mock_redis = AsyncMock()
        mock_redis.exists.side_effect = TimeoutError()
        mock_get_redis.return_value = mock_redis
        mock_session = AsyncMock()
        mock_session.get.return_value = MagicMock(id=1, email="test@test.com")
        mock_async_session_local.return_value.__aenter__.return_value = mock_session
        token = _make_token(user_id=1, email="test@test.com")
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is not None

    @patch("backend.middleware.auth.db_module.get_redis")
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_redis_error(self, mock_async_session_local, mock_get_redis):
        """Redis 异常 → 跳过黑名单检查，返回 User"""
        mock_redis = AsyncMock()
        mock_redis.exists.side_effect = Exception("Connection refused")
        mock_get_redis.return_value = mock_redis
        mock_session = AsyncMock()
        mock_session.get.return_value = MagicMock(id=1, email="test@test.com")
        mock_async_session_local.return_value.__aenter__.return_value = mock_session
        token = _make_token(user_id=1, email="test@test.com")
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is not None

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_redis_unavailable(self, mock_async_session_local, mock_get_redis):
        """Redis 不可用（get_redis 返回 None）→ 跳过黑名单检查，返回 User"""
        token = _make_token(user_id=1, email="test@test.com")
        mock_session = AsyncMock()
        mock_session.get.return_value = MagicMock(id=1, email="test@test.com")
        mock_async_session_local.return_value.__aenter__.return_value = mock_session
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is not None
        assert user.id == 1

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_user_not_found(self, mock_async_session_local, mock_get_redis):
        """JWT 有效但 DB 中 User 已删除 → 返回 None"""
        token = _make_token(user_id=999, email="deleted@test.com")
        mock_session = AsyncMock()
        mock_session.get.return_value = None  # User 已被删除
        mock_async_session_local.return_value.__aenter__.return_value = mock_session
        user = await get_current_user(
            authorization=f"Bearer {token}",
        )
        assert user is None


class TestRequireAuth:
    """require_auth 单元测试"""

    def test_require_auth_ok(self):
        user = MagicMock(id=1)
        result = require_auth(user)
        assert result == user

    def test_require_auth_fail(self):
        with pytest.raises(HTTPException) as exc:
            require_auth(None)
        assert exc.value.status_code == 401
        assert exc.value.detail == "请先登录"


class TestRequireOwner:
    """require_owner 单元测试"""

    def test_require_owner_ok(self):
        task = MagicMock(user_id=1)
        user = MagicMock(id=1, is_admin=False)
        require_owner(task, user)  # 不应抛出异常

    def test_require_owner_admin(self):
        task = MagicMock(user_id=2)
        user = MagicMock(id=1, is_admin=True)
        require_owner(task, user)  # 不应抛出异常

    def test_require_owner_fail(self):
        task = MagicMock(user_id=2)
        user = MagicMock(id=1, is_admin=False)
        with pytest.raises(HTTPException) as exc:
            require_owner(task, user)
        assert exc.value.status_code == 403
        assert exc.value.detail == "无权操作此任务"

    def test_require_owner_task_none(self):
        """task=None → 404 任务不存在"""
        user = MagicMock(id=1, is_admin=False)
        with pytest.raises(HTTPException) as exc:
            require_owner(None, user)
        assert exc.value.status_code == 404
        assert exc.value.detail == "任务不存在"

    def test_require_owner_user_none(self):
        """user=None → 401 请先登录"""
        task = MagicMock(user_id=1)
        with pytest.raises(HTTPException) as exc:
            require_owner(task, None)
        assert exc.value.status_code == 401
        assert exc.value.detail == "请先登录"


def _make_token(user_id: int, email: str, expired: bool = False) -> str:
    """生成测试用 JWT"""
    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": False,
        "exp": datetime.utcnow() - timedelta(hours=1) if expired
                else datetime.utcnow() + timedelta(days=7),
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")
