"""认证流程集成测试 — TestClient + 真实 service 调用 + mock Redis/DB

覆盖 AC1.1-AC1.7 共 7 个场景。
使用 FakeRedis（有状态）模拟验证码存储/校验/黑名单全流程。
使用 TestClient 走完整请求管道（middleware + 路由 + response 序列化）。
"""
import sys
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import jwt as pyjwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.core.database import get_db
from backend.models.user import User

# ---------------------------------------------------------------------------
# Redis mocks
# ---------------------------------------------------------------------------


class FakeRedis:
    """In-memory Redis mock with stateful operations for integration tests.

    Supports setex / set(nx=True) / getdel / exists / incr / expire 等操作，
    状态在同一个实例内持久化，可模拟 send-code → login 的完整验证码流程。
    """

    def __init__(self):
        self._data = {}

    async def setex(self, key, time, value):
        self._data[key] = value.encode() if isinstance(value, str) else value
        return True

    async def set(self, key, value, nx=False, ex=None):
        v = value.encode() if isinstance(value, str) else value
        if nx and key in self._data:
            return None
        self._data[key] = v
        return True

    async def get(self, key):
        return self._data.get(key)

    async def getdel(self, key):
        return self._data.pop(key, None)

    async def exists(self, key):
        return key in self._data

    async def incr(self, key):
        v = int(self._data.get(key, b'0'))
        v += 1
        self._data[key] = str(v).encode()
        return v

    async def expire(self, key, time):
        return key in self._data

    async def delete(self, *keys):
        count = 0
        for k in keys:
            count += 1 if self._data.pop(k, None) is not None else 0
        return count

    async def ping(self):
        return True

    async def close(self):
        self._data.clear()

    def __bool__(self):
        return True


class FakeFailingRedis:
    """Redis mock that raises ConnectionError on all operations.

    __bool__ 返回 False，对应 production 中 get_redis() 返回 None 的降级逻辑。
    """
    async def setex(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def set(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def get(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def getdel(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def exists(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def incr(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def expire(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def delete(self, *a, **kw): raise ConnectionError("Redis unavailable")
    async def ping(self): raise ConnectionError("Redis unavailable")
    async def close(self): pass
    def __bool__(self): return False


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

_JWT_SECRET = "test-integration-secret"


def _make_jwt(user_id=1, email="user@test.com", is_admin=False, expired=False):
    """生成测试用 JWT（与 production 使用相同 PyJWT 库）。"""
    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": is_admin,
        "exp": (datetime.utcnow() - timedelta(hours=1) if expired
                else datetime.utcnow() + timedelta(days=7)),
        "iat": datetime.utcnow(),
    }
    return pyjwt.encode(payload, _JWT_SECRET, algorithm="HS256")


def _make_mock_user(user_id=1, email="user@test.com", is_admin=False):
    u = MagicMock(spec=User)
    u.id = user_id
    u.email = email
    u.is_admin = is_admin
    u.created_at = datetime.utcnow()
    u.last_login_at = datetime.utcnow()
    return u


# ---------------------------------------------------------------------------
# Fixture: build a TestClient with mocked infrastructure
# ---------------------------------------------------------------------------


@pytest.fixture
def client():
    """TestClient with rate-limit disabled, FakeRedis, and mocked DB sessions."""
    fake_redis = FakeRedis()

    with patch("backend.middleware.rate_limit.limiter.limit",
               lambda *a, **kw: lambda f: f):
        # Force re-import of modules decorated with @limiter.limit
        sys.modules.pop("backend.api.routes.auth", None)

        from backend.api.routes.auth import router as auth_router
        from backend.api.routes.tasks import router as tasks_router
        from backend.middleware.rate_limit import limiter

        app = FastAPI()
        app.state.limiter = limiter
        app.include_router(auth_router)
        app.include_router(tasks_router)

        # --- Mock DB session for route handlers (get_db dependency) ---
        db_session = AsyncMock()
        db_session.execute = AsyncMock()
        db_session.execute.return_value = MagicMock(
            scalar_one_or_none=MagicMock(return_value=None),
        )
        db_session.add = MagicMock()
        db_session.commit = AsyncMock()
        db_session.rollback = AsyncMock()

        async def _refresh_side_effect(obj, *args, **kwargs):
            if isinstance(obj, User) and obj.id is None:
                obj.id = 1

        db_session.refresh = AsyncMock(side_effect=_refresh_side_effect)

        async def override_get_db():
            yield db_session

        app.dependency_overrides[get_db] = override_get_db

        # --- Mock DB session for middleware (get_current_user) ---
        mw_session = MagicMock()
        mw_session.get = AsyncMock(return_value=_make_mock_user())
        mw_session.__aenter__ = AsyncMock(return_value=mw_session)
        mw_session.__aexit__ = AsyncMock(return_value=None)

        # Set _redis_client directly on the database module so that ALL
        # imports of get_redis() (user_service, middleware/auth, task_service)
        # see the same FakeRedis instance without needing per-module patches.
        import backend.core.database as db_module
        db_module._redis_client = fake_redis

        with patch("backend.core.database.AsyncSessionLocal",
                   return_value=mw_session):
            with patch("backend.core.config.settings.jwt_secret",
                       _JWT_SECRET):
                with patch(
                    "backend.api.routes.auth.email_service."
                    "send_verification_code",
                    new_callable=AsyncMock,
                ) as mock_send:
                    mock_send.return_value = None
                    yield TestClient(app)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


class TestAuthIntegration:
    """AC1: 认证流程集成测试 (7 个场景)"""

    # ---- AC1.1: 完整登录登出流程 --------------------------------------------

    def test_complete_login_logout_flow(self, client):
        """AC1.1: send-code → login → /me → logout → blacklisted 全链路。"""
        email = "user@test.com"

        # 1) send-code — 验证码存入 FakeRedis
        resp = client.post("/api/auth/send-code", json={"email": email})
        assert resp.status_code == 200
        assert resp.json()["success"] is True

        # 2) 从 FakeRedis 读取已存储的验证码（真实流程中由 email 送达用户）
        from backend.core.database import get_redis as _get_redis
        r = _get_redis()
        stored = r._data.get(f"verify:{email}")
        assert stored is not None, "验证码应存在于 Redis"
        code = stored.decode() if isinstance(stored, bytes) else stored

        # 3) login — 提交正确验证码，返回 JWT
        resp = client.post("/api/auth/login", json={"email": email, "code": code})
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        token = data["data"]["token"]
        assert isinstance(token, str) and len(token) > 20

        # 4) /me — 携带 JWT 访问受保护端点
        resp = client.get("/api/auth/me",
                          headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        assert resp.json()["data"]["email"] == email

        # 5) logout — JWT 加入黑名单
        resp = client.post("/api/auth/logout",
                           headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        assert resp.json()["success"] is True

        # 6) /me — 黑名单 token 被拒 → 401
        resp = client.get("/api/auth/me",
                          headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 401
        assert resp.json()["detail"] == "请先登录"

    # ---- AC1.2: 管理员密码登录 ----------------------------------------------

    def test_admin_password_login(self, client):
        """AC1.2: 管理员 code 字段传入密码 → 返回 is_admin=true 的 JWT。"""
        admin_email = "admin@test.com"

        with (
            patch("backend.api.routes.auth.user_service.is_admin_email",
                  return_value=True),
            patch("backend.api.routes.auth.user_service.verify_admin_password",
                  new_callable=AsyncMock, return_value=True),
        ):
            resp = client.post(
                "/api/auth/login",
                json={"email": admin_email, "code": "correct-admin-password"},
            )

        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["data"]["user"]["is_admin"] is True
        assert data["data"]["user"]["email"] == admin_email

    # ---- AC1.3: 验证码错误 → 401 -------------------------------------------

    @pytest.mark.asyncio
    async def test_wrong_code_returns_401(self, client):
        """AC1.3: 错误验证码 → 401 '验证码错误或已过期'。"""
        email = "user@test.com"

        # 先存储一个验证码
        from backend.core.database import get_redis as _get_redis
        r = _get_redis()
        await r.setex(f"verify:{email}", 600, "123456")

        # 提交错误验证码
        resp = client.post("/api/auth/login",
                           json={"email": email, "code": "wrong-code"})
        assert resp.status_code == 401
        assert resp.json()["detail"] == "验证码错误或已过期"

    # ---- AC1.4: 验证码过期 → 401 -------------------------------------------

    def test_expired_code_returns_401(self, client):
        """AC1.4: 验证码已过期（Redis 中不存在）→ 401。"""
        email = "user@test.com"

        # 不存储验证码，直接 login → verify_code 返回 False
        resp = client.post("/api/auth/login",
                           json={"email": email, "code": "any-code"})
        assert resp.status_code == 401
        assert resp.json()["detail"] == "验证码错误或已过期"

    # ---- AC1.5: Redis 不可用降级 -------------------------------------------

    def test_redis_unavailable_degradation(self, client):
        """AC1.5: Redis 连接失败 → 中间件跳过黑名单检查，有效 JWT 仍通过。"""
        token = _make_jwt()

        # 覆盖 Redis 为 FakeFailingRedis — patch middleware 的 db_module.get_redis
        failing_redis = FakeFailingRedis()
        with patch("backend.middleware.auth.db_module.get_redis",
                   return_value=failing_redis):
            resp = client.get("/api/auth/me",
                              headers={"Authorization": f"Bearer {token}"})

        # 降级后有效 JWT 可通过（跳过黑名单检查）
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["data"]["email"] == "user@test.com"

    def test_redis_none_path_degradation(self, client):
        """AC1.5: get_redis() 返回 None → else 分支 → 跳过黑名单检查。"""
        token = _make_jwt()

        with patch("backend.middleware.auth.db_module.get_redis",
                   return_value=None):
            resp = client.get("/api/auth/me",
                              headers={"Authorization": f"Bearer {token}"})

        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["data"]["email"] == "user@test.com"

    def test_redis_degradation_logs_warning(self, client, caplog):
        """AC1.5: 降级时记录 warning 日志。"""
        import logging
        caplog.set_level(logging.WARNING)
        token = _make_jwt()

        failing_redis = FakeFailingRedis()
        with patch("backend.middleware.auth.db_module.get_redis",
                   return_value=failing_redis):
            resp = client.get("/api/auth/me",
                              headers={"Authorization": f"Bearer {token}"})

        assert resp.status_code == 200
        assert "Redis error while checking blacklist" in caplog.text

    # ---- AC1.6: 无 token 访问公开端点 ---------------------------------------

    def test_public_endpoint_without_token(self, client):
        """AC1.6: 无 Authorization 头调用 GET /api/tasks → 不返回 401。"""
        with patch("backend.api.routes.tasks.task_service.list_tasks",
                   new_callable=AsyncMock) as mock_list:
            mock_list.return_value = {"tasks": [], "total": 0}
            resp = client.get("/api/tasks")

        assert resp.status_code == 200
        # 验证 user=None 从中间件正确传播到 service
        mock_list.assert_awaited_once_with(None)

    # ---- AC1.7: 过期 JWT 降级 / 被拒 ---------------------------------------

    def test_expired_jwt_on_public_endpoint(self, client):
        """AC1.7a: 过期 JWT 在公开端点 → get_current_user 返回 None。"""
        expired_token = _make_jwt(expired=True)

        with patch("backend.api.routes.tasks.task_service.list_tasks",
                   new_callable=AsyncMock) as mock_list:
            mock_list.return_value = {"tasks": [], "total": 0}
            resp = client.get(
                "/api/tasks",
                headers={"Authorization": f"Bearer {expired_token}"},
            )

        assert resp.status_code == 200
        # 验证 user=None 从中间件正确传播到 service
        mock_list.assert_awaited_once_with(None)

    def test_expired_jwt_on_protected_endpoint(self, client):
        """AC1.7b: 过期 JWT 在需认证端点（PATCH visibility）→ 401。"""
        expired_token = _make_jwt(expired=True)

        resp = client.patch(
            "/api/tasks/test-task/visibility",
            json={"visibility": "private"},
            headers={"Authorization": f"Bearer {expired_token}"},
        )

        assert resp.status_code == 401
        assert resp.json()["detail"] == "请先登录"

    # ---- DEV_MODE 验证码固定 000000 ------------------------------------------

    def test_dev_mode_login_with_fixed_code(self, client):
        """DEV_MODE=true 时 send-code→login直接使用 000000 成功。"""
        from backend.core.config import settings

        email = "devmode@test.com"

        with patch.object(settings, "dev_mode", True):
            # send-code — 生成 000000 存入 FakeRedis，SMTP 被跳过
            resp = client.post("/api/auth/send-code", json={"email": email})
            assert resp.status_code == 200

            # 直接用 000000 登录（DEV_MODE 固定值）
            resp = client.post("/api/auth/login",
                               json={"email": email, "code": "000000"})
            assert resp.status_code == 200
            assert resp.json()["data"]["user"]["email"] == email

    def test_dev_mode_wrong_code_still_fails(self, client):
        """DEV_MODE=true 时非 000000 的验证码仍然失败。"""
        from backend.core.config import settings

        email = "devmode-wrong@test.com"

        with patch.object(settings, "dev_mode", True):
            resp = client.post("/api/auth/send-code", json={"email": email})
            assert resp.status_code == 200

            # 提交非 000000 验证码 → 401
            resp = client.post("/api/auth/login",
                               json={"email": email, "code": "123456"})
            assert resp.status_code == 401

    # ---- AC1.7c: 黑名单 token 在公开端点降级 --------------------------------

    @pytest.mark.asyncio
    async def test_blacklisted_token_on_public_endpoint(self, client):
        """AC1.7c: 黑名单 token 在公开端点（GET /api/tasks）降级为 None。"""
        token = _make_jwt()

        # 先将 token SHA256 hash 加入黑名单（与 middleware/auth.py 一致）
        import hashlib
        from backend.core.database import get_redis as _get_redis
        r = _get_redis()
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        await r.setex(f"blacklist:{token_hash}", 86400, "1")

        with patch("backend.api.routes.tasks.task_service.list_tasks",
                   new_callable=AsyncMock) as mock_list:
            mock_list.return_value = {"tasks": [], "total": 0}
            resp = client.get(
                "/api/tasks",
                headers={"Authorization": f"Bearer {token}"},
            )

        assert resp.status_code == 200
        # 黑名单 token 在公开端点应降级为 None，不拒绝
        mock_list.assert_awaited_once_with(None)
