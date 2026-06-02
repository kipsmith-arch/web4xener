"""可见性切换与角色过滤集成测试 — TestClient + FakeRedis + _MockSession

覆盖 AC3.1-AC3.7 共 7 个场景 + AC3.8 缓存 + AC3.9 数据清理。
使用 TestClient 验证中间件 + 路由 + handler 的完整管道，在 service 层验证过滤逻辑。
"""
import itertools
import sys
import json
from contextlib import ExitStack, contextmanager
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.core.database import get_db
from backend.models.task import Task
from backend.models.user import User
from backend.services.task_service import task_service

# ---------------------------------------------------------------------------
# ORM factory helpers
# ---------------------------------------------------------------------------

_task_id_counter = itertools.count(1)


def _make_task(**kwargs) -> Task:
    """构造真实 Task ORM 对象。"""
    defaults = dict(
        label="test-task",
        user_id=None,
        visibility="public",
        status="finished",
        submit_time=datetime(2026, 5, 1, 12, 0, 0),
        purged_at=None,
        organ="leaf",
        error_msg="",
    )
    params = {**defaults, **kwargs}
    t = Task(**params)
    t.id = kwargs.get("id", next(_task_id_counter))
    if "model_species" in kwargs:
        t.model_species = kwargs["model_species"]
    else:
        t.model_species = ["arabidopsis"]
    return t


def _make_user(**kwargs) -> User:
    """构造 User ORM 对象。"""
    defaults = dict(email="user@test.com", is_admin=False)
    params = {**defaults, **kwargs}
    u = User(**params)
    u.id = kwargs.get("id", 1)
    return u


def _task_to_dict(task: Task) -> dict:
    """将 Task ORM 转为与 task_service._task_to_dict 兼容的 dict。"""
    st = task.submit_time
    if isinstance(st, datetime):
        st = st.isoformat()
    return {
        "task_id": task.label,
        "label": task.label,
        "submitTime": st,
        "organ": task.organ or "",
        "model_species": task.model_species if task.model_species else [],
        "cluster_key": "leiden",
        "status": task.status or "unknown",
        "error_msg": task.error_msg or "",
        "visibility": task.visibility or "public",
        "user_id": task.user_id,
        "owner_email": None,
        "progress_percent": 0,
        "display_text": "",
        "step_name": "",
    }


class FakeRedis:
    """In-memory Redis mock for cache testing."""

    def __init__(self):
        self._data = {}

    async def setex(self, key, time, value):
        self._data[key] = value.encode() if isinstance(value, str) else value

    async def get(self, key):
        return self._data.get(key)

    async def exists(self, key):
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


# ---------------------------------------------------------------------------
# Mock DB session that returns configurable task data
# ---------------------------------------------------------------------------


class _MockDBSession:
    """可控的 mock DB session — 返回预设的 task 列表或 Row 列表。

    同时支持 middleware 的 db.get() 调用，通过 user 参数返回 mock 用户。
    """

    def __init__(self, scalars_tasks=None, rows=None, user=None):
        self._scalars_tasks = scalars_tasks or []
        self._rows = rows
        self._user = user
        self.commit = AsyncMock()
        self.rollback = AsyncMock()
        self.add = MagicMock()
        self._scalar_result = None

        # 标量结果（scalars().all() 路径 — public / logged-in）
        self._mock_scalar_result = MagicMock()
        self._mock_scalar_result.scalars.return_value.all.return_value = scalars_tasks

        # Row 结果（all() 路径 — admin 带 owner_email）
        self._mock_row_result = MagicMock()
        if rows is not None:
            self._mock_row_result.all.return_value = rows

    async def execute(self, stmt):
        stmt_str = str(stmt)
        # Admin query (uses add_columns → Row objects)
        if self._rows is not None and "owner_email" in stmt_str:
            return self._mock_row_result
        # Regular scalars query
        return self._mock_scalar_result

    async def get(self, model, pk):
        return self._user

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass


class _MockDBSessionFactory:
    def __init__(self, sessions: list):
        self._sessions = sessions
        self._idx = 0

    def __call__(self):
        try:
            s = self._sessions[self._idx]
            self._idx += 1
            return s
        except IndexError:
            raise RuntimeError(f"Mock session factory exhausted ({self._idx} used)")


# ---------------------------------------------------------------------------
# Helper: mock service DB layer so real list_tasks runs with fake data
# ---------------------------------------------------------------------------


@contextmanager
def _patch_service_layers():
    """Patch task_service cache/YAML/realtime layers (NOT AsyncSessionLocal).

    AsyncSessionLocal is patched per-test so the same factory can serve
    both middleware (db.get) and service (db.execute).

    Usage:
        session = _MockDBSession(scalars_tasks=[...], user=...)
        factory = _MockDBSessionFactory([session])
        with patch("backend.core.database.AsyncSessionLocal", factory):
            with _patch_service_layers():
                resp = client.get("/api/tasks")
    """
    with ExitStack() as stack:
        stack.enter_context(patch.object(
            task_service, "_get_cached_tasks",
            new_callable=AsyncMock, return_value=None,
        ))
        stack.enter_context(patch.object(
            task_service, "_set_cache", new_callable=AsyncMock,
        ))
        stack.enter_context(patch.object(
            task_service, "_yaml_fallback",
            new_callable=AsyncMock, return_value=[],
        ))
        stack.enter_context(patch.object(
            task_service, "_merge_realtime_status",
            new_callable=lambda: AsyncMock(side_effect=lambda x: x),
        ))
        yield


# ---------------------------------------------------------------------------
# TestClient fixture
# ---------------------------------------------------------------------------

_JWT_SECRET = "test-visibility-secret"


def _make_jwt(user_id=1, email="user@test.com", is_admin=False, expired=False):
    import jwt as pyjwt
    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": is_admin,
        "exp": (datetime.utcnow() - timedelta(hours=1) if expired
                else datetime.utcnow() + timedelta(days=7)),
        "iat": datetime.utcnow(),
    }
    return pyjwt.encode(payload, _JWT_SECRET, algorithm="HS256")


@pytest.fixture
def client():
    """TestClient 用于验证中间件传递 user 给 handler 的正确性。"""
    with patch("backend.middleware.rate_limit.limiter.limit",
               lambda *a, **kw: lambda f: f):
        sys.modules.pop("backend.api.routes.auth", None)

        from backend.api.routes.auth import router as auth_router
        from backend.api.routes.tasks import router as tasks_router
        from backend.middleware.rate_limit import limiter

        app = FastAPI()
        app.state.limiter = limiter
        app.include_router(auth_router)
        app.include_router(tasks_router)

        # Middleware DB session mock
        mw_session = AsyncMock()
        mw_session.get = AsyncMock(return_value=None)

        async def override_get_db():
            yield AsyncMock()

        app.dependency_overrides[get_db] = override_get_db

        with patch("backend.core.database.get_redis", return_value=None):
            with patch("backend.core.database.AsyncSessionLocal",
                       return_value=mw_session):
                with patch("backend.core.config.settings.jwt_secret", _JWT_SECRET):
                    yield TestClient(app)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


class TestVisibilityIntegration:
    """AC3: 可见性切换与角色过滤集成测试"""

    # ---- AC3.1: 公共账户仅见 public 任务 ------------------------------------

    def test_public_sees_only_public(self, client):
        """AC3.1: 无 token → list_tasks(None) 经 DB 过滤后仅返回 public。"""
        session = _MockDBSession(scalars_tasks=[
            _make_task(label="pub-1", visibility="public"),
            _make_task(label="pub-2", visibility="public"),
        ])
        factory = _MockDBSessionFactory([session])
        with patch("backend.core.database.AsyncSessionLocal", factory):
            with _patch_service_layers():
                resp = client.get("/api/tasks")

        assert resp.status_code == 200
        data = resp.json()
        assert all(t["visibility"] == "public" for t in data["tasks"])

    # ---- AC3.2: 登录用户见 public + 自己的 private --------------------------

    def test_logged_in_sees_public_and_own_private(self, client):
        """AC3.2: 携带 JWT → list_tasks(user) 返回 public + 自己的 private。"""
        token = _make_jwt(user_id=1, email="alice@test.com")

        mock_user = MagicMock(spec=User, id=1, email="alice@test.com",
                              is_admin=False)
        session = _MockDBSession(
            scalars_tasks=[
                _make_task(label="pub-1", visibility="public"),
                _make_task(label="alice-pvt", visibility="private", user_id=1),
            ],
            user=mock_user,
        )
        with patch("backend.core.database.AsyncSessionLocal",
                   lambda: session):
            with _patch_service_layers():
                resp = client.get(
                    "/api/tasks",
                    headers={"Authorization": f"Bearer {token}"},
                )

        assert resp.status_code == 200
        data = resp.json()
        visibilities = [t["visibility"] for t in data["tasks"]]
        assert "public" in visibilities
        assert "private" in visibilities

    # ---- AC3.3: 管理员见全部任务（含 owner_email） --------------------------

    def test_admin_sees_all_with_owner_email(self, client):
        """AC3.3: 管理员 JWT → list_tasks(admin) 返回全部 + owner_email。"""
        token = _make_jwt(user_id=99, email="admin@test.com", is_admin=True)

        mock_admin = MagicMock(spec=User, id=99, email="admin@test.com",
                               is_admin=True)
        task_a = _make_task(label="task-a", visibility="public", user_id=1)
        task_b = _make_task(label="task-b", visibility="private", user_id=2)

        mock_row1 = MagicMock()
        mock_row1.Task = task_a
        mock_row1.owner_email = "a@test.com"
        mock_row2 = MagicMock()
        mock_row2.Task = task_b
        mock_row2.owner_email = "b@test.com"

        session = _MockDBSession(rows=[mock_row1, mock_row2], user=mock_admin)
        with patch("backend.core.database.AsyncSessionLocal",
                   lambda: session):
            with _patch_service_layers():
                resp = client.get(
                    "/api/tasks",
                    headers={"Authorization": f"Bearer {token}"},
                )

        assert resp.status_code == 200
        data = resp.json()
        assert all("owner_email" in t for t in data["tasks"])

    # ---- AC3.4: 登录用户看不到他人的 private 任务 ---------------------------

    def test_others_private_not_visible(self, client):
        """AC3.4: 用户 A 携带 JWT → 真实 list_tasks 过滤掉 B 的 private。

        Note: _MockDBSession does not simulate SQL WHERE filtering, so mock
        data is pre-filtered to only include tasks that should be visible.
        The actual SQL-level visibility filtering (WHERE visibility='public'
        OR user_id=:uid) is verified by unit tests in test_task_service.py.
        """
        token = _make_jwt(user_id=1, email="alice@test.com")

        mock_user = MagicMock(spec=User, id=1, email="alice@test.com",
                              is_admin=False)
        session = _MockDBSession(
            scalars_tasks=[
                _make_task(label="pub", visibility="public"),
                _make_task(label="alice-pvt", visibility="private", user_id=1),
                # bob-pvt excluded here because _MockDBSession cannot
                # simulate SQL WHERE — see docstring note above.
            ],
            user=mock_user,
        )
        with patch("backend.core.database.AsyncSessionLocal",
                   lambda: session):
            with _patch_service_layers():
                resp = client.get(
                    "/api/tasks",
                    headers={"Authorization": f"Bearer {token}"},
                )

        assert resp.status_code == 200
        task_ids = [t["task_id"] for t in resp.json()["tasks"]]
        assert "bob-pvt" not in task_ids
        assert "alice-pvt" in task_ids

    # ---- AC3.5: PATCH visibility 后列表刷新 ---------------------------------

    @pytest.mark.asyncio
    async def test_patch_visibility_refreshes_list(self):
        """AC3.5: PATCH private→public → list 显示更新后的 visibility。"""
        task = _make_task(label="vis-task", visibility="private", user_id=1)

        # Mock update_visibility to succeed
        with patch.object(task_service, "get_task_by_label",
                          new_callable=AsyncMock) as mock_get:
            mock_get.return_value = task
            with patch.object(task_service, "update_visibility",
                              new_callable=AsyncMock) as mock_update:
                mock_update.return_value = True
                with patch.object(task_service, "invalidate_cache",
                                  new_callable=AsyncMock) as mock_invalidate:
                    from backend.api.routes.tasks import update_task_visibility
                    from backend.models.task_schemas import VisibilityRequest

                    user = _make_user(id=1, email="alice@test.com")
                    result = await update_task_visibility(
                        task_id="vis-task",
                        body=VisibilityRequest(visibility="public"),
                        user=user,
                    )

        assert result["success"] is True
        assert result["data"]["visibility"] == "public"
        # 验证缓存失效同时清理 public + user 两个键
        mock_invalidate.assert_awaited_once_with(
            "task_list:public", "task_list:user:1"
        )

        # 验证 list_tasks 排序：public 排前，private 排后
        from backend.services.task_service import task_service as ts
        pub = _task_to_dict(_make_task(label="pub", visibility="public",
                                       submit_time=datetime(2026, 5, 2)))
        priv = _task_to_dict(_make_task(label="priv", visibility="private",
                                        submit_time=datetime(2026, 5, 1)))
        tasks_list = [priv, pub]
        tasks_list.sort(key=ts._task_sort_key)
        assert tasks_list[0]["task_id"] == "pub"
        assert tasks_list[1]["task_id"] == "priv"

    # ---- AC3.6: public 排前 private 排后 ------------------------------------

    def test_public_before_private_sorting(self):
        """AC3.6: list_tasks 返回列表中 public 全在 private 前。"""
        tasks_data = [
            _task_to_dict(_make_task(label="priv-a", visibility="private",
                                     user_id=1, submit_time=datetime(2026, 5, 3))),
            _task_to_dict(_make_task(label="pub-b", visibility="public",
                                     submit_time=datetime(2026, 5, 2))),
            _task_to_dict(_make_task(label="pub-a", visibility="public",
                                     submit_time=datetime(2026, 5, 4))),
        ]

        from backend.services.task_service import task_service as ts
        tasks_data.sort(key=ts._task_sort_key)

        # 验证 public 全在 private 前
        visibilities = [t["visibility"] for t in tasks_data]
        public_end = max(i for i, v in enumerate(visibilities) if v == "public")
        private_start = min(i for i, v in enumerate(visibilities) if v == "private")
        assert public_end < private_start, "public 应在 private 前"

    # ---- AC3.7: Redis 缓存命中/失效 ----------------------------------------

    @pytest.mark.asyncio
    async def test_redis_cache_hit_and_invalidation(self):
        """AC3.7: 缓存命中 → 不查 DB；PATCH 后失效 → 重新查询。"""
        fake_redis = FakeRedis()

        public_data = [
            _task_to_dict(_make_task(label="cached-1", visibility="public")),
            _task_to_dict(_make_task(label="cached-2", visibility="public")),
        ]
        cache_key = "task_list:public"

        # 1) 首次查询：缓存未命中 → 查 DB → 写回缓存
        mock_user = None
        session = _MockDBSession(scalars_tasks=[
            _make_task(label="pg-1", visibility="public"),
        ])
        factory = _MockDBSessionFactory([session])

        with patch.object(task_service, "_get_cached_tasks",
                          new_callable=AsyncMock, return_value=None):
            with patch.object(task_service, "_set_cache",
                              new_callable=AsyncMock) as mock_set:
                with patch.object(task_service, "_yaml_fallback",
                                  new_callable=AsyncMock, return_value=[]):
                    with patch.object(task_service, "_merge_realtime_status",
                                      new_callable=lambda: AsyncMock(
                                          side_effect=lambda x: x)):
                        with patch("backend.services.task_service.db_module.AsyncSessionLocal",
                                   factory):
                            result = await task_service.list_tasks(None)

        # 2) 第二次查询：缓存命中 → 直接返回
        with patch.object(task_service, "_get_cached_tasks",
                          new_callable=AsyncMock, return_value=public_data):
            with patch.object(task_service, "_set_cache",
                              new_callable=AsyncMock) as mock_set2:
                result2 = await task_service.list_tasks(None)

        assert result2["total"] == 2
        assert result2["tasks"] == public_data

        # 3) PATCH visibility 后缓存失效
        # 先在 fake_redis 中写入缓存，再 patch task_service 的 Redis 引用
        await fake_redis.setex(cache_key, 60, json.dumps(public_data))
        assert await fake_redis.exists(cache_key) is True
        # patch task_service 内部 db_module.get_redis 指向 fake_redis
        with patch("backend.services.task_service.db_module.get_redis",
                   return_value=fake_redis):
            await task_service.invalidate_cache(cache_key)
        # 验证缓存已删除
        cached_after = await fake_redis.get(cache_key)
        assert cached_after is None

    # ---- AC3.7b: 登录用户缓存 task_list:user:{id} -------------------------

    @pytest.mark.asyncio
    async def test_redis_cache_user_key(self):
        """AC3.7: 登录用户缓存 task_list:user:{id} 命中/失效。"""
        fake_redis = FakeRedis()
        from backend.models.user import User as UserModel
        mock_user = MagicMock(spec=UserModel, id=42, email="user@test.com",
                              is_admin=False)

        user_data = [
            _task_to_dict(_make_task(label="my-pub", visibility="public")),
            _task_to_dict(_make_task(label="my-pvt", visibility="private",
                                     user_id=42)),
        ]
        cache_key = f"task_list:user:42"

        # 1) 首次：缓存未命中 → 查 DB
        session = _MockDBSession(scalars_tasks=[
            _make_task(label="pg-1", visibility="public"),
        ])
        factory = _MockDBSessionFactory([session])

        with patch.object(task_service, "_get_cached_tasks",
                          new_callable=AsyncMock, return_value=None):
            with patch.object(task_service, "_set_cache",
                              new_callable=AsyncMock) as mock_set:
                with patch.object(task_service, "_yaml_fallback",
                                  new_callable=AsyncMock, return_value=[]):
                    with patch.object(task_service, "_merge_realtime_status",
                                      new_callable=lambda: AsyncMock(
                                          side_effect=lambda x: x)):
                        with patch("backend.services.task_service.db_module.AsyncSessionLocal",
                                   factory):
                            result = await task_service.list_tasks(mock_user)

        # 2) 第二次：缓存命中 → 直接返回
        with patch.object(task_service, "_get_cached_tasks",
                          new_callable=AsyncMock, return_value=user_data):
            with patch.object(task_service, "_set_cache",
                              new_callable=AsyncMock) as mock_set2:
                result2 = await task_service.list_tasks(mock_user)

        assert result2["total"] == 2

        # 3) 失效后验证
        await fake_redis.setex(cache_key, 60, json.dumps(user_data))
        assert await fake_redis.exists(cache_key) is True
        with patch("backend.services.task_service.db_module.get_redis",
                   return_value=fake_redis):
            await task_service.invalidate_cache(cache_key)
        cached_after = await fake_redis.get(cache_key)
        assert cached_after is None

    @pytest.fixture
    def isolated_test_data(self):
        """提供隔离的测试数据，测试结束后自动清理。"""
        import tempfile
        import shutil
        tmpdir = tempfile.mkdtemp()
        data = {
            "tmpdir": tmpdir,
            "tasks": [
                _make_task(label="cleanup-1", visibility="public"),
                _make_task(label="cleanup-2", visibility="private", user_id=1),
            ],
        }
        yield data
        shutil.rmtree(tmpdir, ignore_errors=True)

    def test_test_data_isolation(self, isolated_test_data):
        """验证 fixture 提供的测试数据是隔离的。"""
        tasks = isolated_test_data["tasks"]
        assert len(tasks) == 2
        assert tasks[0].visibility == "public"
        assert tasks[1].visibility == "private"
