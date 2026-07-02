"""WebSocket 安全加固单元测试 — task_id 路径遍历 / Origin 校验 / 鉴权握手。

与 test_websocket_manager.py 的区别：后者只测 ConnectionManager（不接路由），
本文件覆盖路由层的安全控制（task_id 校验、Origin 白名单、token 认证、
任务访问控制）。
"""
import sys
import os
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import jwt
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))

from backend.core.config import settings


def _make_token(user_id: int = 1, email: str = "t@t.com",
                is_admin: bool = False, expired: bool = False) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": is_admin,
        "exp": datetime.utcnow() - timedelta(hours=1) if expired
                else datetime.utcnow() + timedelta(days=7),
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


# =============================================================================
# is_valid_task_id
# =============================================================================

class TestIsValidTaskId:
    """is_valid_task_id：防止路径遍历（.. / / \\）。"""

    def test_normal_id_accepted(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id("task-123") is True
        assert is_valid_task_id("abc_xyz") is True
        assert is_valid_task_id("a") is True

    def test_empty_string_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id("") is False

    def test_none_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id(None) is False

    def test_non_string_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id(123) is False
        assert is_valid_task_id(["x"]) is False
        assert is_valid_task_id({"a": 1}) is False

    def test_dotdot_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id("..") is False
        assert is_valid_task_id("../etc/passwd") is False
        assert is_valid_task_id("foo/../bar") is False
        assert is_valid_task_id("a..b") is False

    def test_slash_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id("foo/bar") is False
        assert is_valid_task_id("/etc/passwd") is False

    def test_backslash_rejected(self):
        from backend.api.routes.websocket import is_valid_task_id
        assert is_valid_task_id("foo\\bar") is False
        assert is_valid_task_id("C:\\Windows") is False


# =============================================================================
# is_origin_allowed
# =============================================================================

class TestIsOriginAllowed:
    """is_origin_allowed：CSWSH 防御 — Origin 不在白名单则拒绝。"""

    def test_allowed_origin(self):
        from backend.api.routes.websocket import is_origin_allowed
        with patch("backend.api.routes.websocket.ALLOWED_ORIGINS",
                   ["http://localhost:5173"]):
            assert is_origin_allowed("http://localhost:5173") is True

    def test_not_in_list_rejected(self):
        from backend.api.routes.websocket import is_origin_allowed
        with patch("backend.api.routes.websocket.ALLOWED_ORIGINS",
                   ["http://localhost:5173"]):
            assert is_origin_allowed("http://evil.com") is False

    def test_none_origin_rejected(self):
        """无 Origin 头（如 wscat 不带 Origin）严格模式拒绝。"""
        from backend.api.routes.websocket import is_origin_allowed
        with patch("backend.api.routes.websocket.ALLOWED_ORIGINS",
                   ["http://localhost:5173"]):
            assert is_origin_allowed(None) is False
            assert is_origin_allowed("") is False

    def test_empty_whitelist_rejects_all(self):
        from backend.api.routes.websocket import is_origin_allowed
        with patch("backend.api.routes.websocket.ALLOWED_ORIGINS", []):
            assert is_origin_allowed("http://localhost:5173") is False

    def test_multiple_origins_supported(self):
        from backend.api.routes.websocket import is_origin_allowed
        with patch("backend.api.routes.websocket.ALLOWED_ORIGINS",
                   ["http://localhost:5173", "https://app.example.com"]):
            assert is_origin_allowed("http://localhost:5173") is True
            assert is_origin_allowed("https://app.example.com") is True
            assert is_origin_allowed("http://other.com") is False


# =============================================================================
# authenticate_from_token
# =============================================================================

class TestAuthenticateFromToken:
    """authenticate_from_token：从 raw JWT token 认证用户。"""

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_valid_token_returns_user(self, mock_session_local, mock_get_redis):
        from backend.middleware.auth import authenticate_from_token
        mock_session = AsyncMock()
        mock_session.get.return_value = MagicMock(id=1, email="t@t.com")
        mock_session_local.return_value.__aenter__.return_value = mock_session
        token = _make_token(user_id=1)
        user = await authenticate_from_token(token)
        assert user is not None
        assert user.id == 1

    async def test_empty_token_returns_none(self):
        from backend.middleware.auth import authenticate_from_token
        assert await authenticate_from_token("") is None
        assert await authenticate_from_token(None) is None

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    async def test_invalid_token_returns_none(self, mock_get_redis):
        from backend.middleware.auth import authenticate_from_token
        assert await authenticate_from_token("invalid.jwt.token") is None

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    async def test_expired_token_returns_none(self, mock_get_redis):
        from backend.middleware.auth import authenticate_from_token
        token = _make_token(user_id=1, expired=True)
        assert await authenticate_from_token(token) is None

    @patch("backend.middleware.auth.db_module.get_redis")
    async def test_blacklisted_token_returns_none(self, mock_get_redis):
        from backend.middleware.auth import authenticate_from_token
        mock_redis = AsyncMock()
        mock_redis.exists.return_value = 1  # 黑名单命中
        mock_get_redis.return_value = mock_redis
        token = _make_token(user_id=1)
        assert await authenticate_from_token(token) is None

    @patch("backend.middleware.auth.db_module.get_redis", return_value=None)
    @patch("backend.middleware.auth.db_module.AsyncSessionLocal")
    async def test_user_deleted_returns_none(self, mock_session_local, mock_get_redis):
        from backend.middleware.auth import authenticate_from_token
        mock_session = AsyncMock()
        mock_session.get.return_value = None  # User 已被删除
        mock_session_local.return_value.__aenter__.return_value = mock_session
        token = _make_token(user_id=999)
        assert await authenticate_from_token(token) is None


# =============================================================================
# check_websocket_task_access
# =============================================================================

class TestCheckWebsocketTaskAccess:
    """check_websocket_task_access：WebSocket 订阅任务的访问控制。"""

    pytestmark = pytest.mark.asyncio

    async def test_yaml_only_task_treated_as_public(self):
        """任务无 PG 记录（YAML-only 旧任务）→ 视为 public → 允许"""
        from backend.api.routes.websocket import check_websocket_task_access
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=None),
        ):
            user = MagicMock(id=1, is_admin=False)
            assert await check_websocket_task_access("task-1", user) is True

    async def test_public_task_allows_any_user(self):
        from backend.api.routes.websocket import check_websocket_task_access
        task = MagicMock(visibility="public", user_id=2)
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=task),
        ):
            user = MagicMock(id=1, is_admin=False)
            assert await check_websocket_task_access("task-1", user) is True

    async def test_private_task_owner_allowed(self):
        from backend.api.routes.websocket import check_websocket_task_access
        task = MagicMock(visibility="private", user_id=1)
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=task),
        ):
            user = MagicMock(id=1, is_admin=False)
            assert await check_websocket_task_access("task-1", user) is True

    async def test_private_task_admin_allowed(self):
        from backend.api.routes.websocket import check_websocket_task_access
        task = MagicMock(visibility="private", user_id=2)
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=task),
        ):
            user = MagicMock(id=1, is_admin=True)
            assert await check_websocket_task_access("task-1", user) is True

    async def test_private_task_non_owner_denied(self):
        from backend.api.routes.websocket import check_websocket_task_access
        task = MagicMock(visibility="private", user_id=2)
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=task),
        ):
            user = MagicMock(id=1, is_admin=False)
            assert await check_websocket_task_access("task-1", user) is False

    async def test_private_task_no_user_denied(self):
        from backend.api.routes.websocket import check_websocket_task_access
        task = MagicMock(visibility="private", user_id=2)
        with patch(
            "backend.api.routes.websocket.task_service.get_task_by_label",
            AsyncMock(return_value=task),
        ):
            assert await check_websocket_task_access("task-1", None) is False
