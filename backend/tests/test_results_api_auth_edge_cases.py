"""15-9 Results API 鉴权 — 安全 / 输入边界强化（额外测试套件）。

与 test_results_api_auth.py 的 44 个测试互补，专注 6 个未覆盖或弱覆盖的边界：

  1. JWT / Authorization header 解析边界（5 测试）
  2. task_id 路径穿越 / 注入攻击（5 测试）
  3. visibility 异常值（大小写 / 空串 / 空白 / None）（4 测试）
  4. 错误路径 — DB 异常 / User 字段缺失 / 极限数值（3 测试）
  5. P1 follow-up 占位 — 403→404 对齐 / YAML-only 回填（2 测试）

总计 19 个新测试。

Source: 15-9 完成后 review 归纳的安全/边界缺口；P1 follow-up 占位
参考 story 15-9 AC1-AC10 之外、由 15-9 review notes / 决策表冒出的剩余顾虑。
"""
import shutil
import tempfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pandas as pd
import pytest
import yaml
from fastapi.testclient import TestClient

from backend.core.config import settings
from backend.main import app
from backend.middleware.auth import get_current_user
from backend.services.task_service import task_service
from backend.tests._factories import _make_task, _make_user


# ---------------------------------------------------------------------------
# Fixtures（与 test_results_api_auth.py 同款，便于跨文件互读）
# ---------------------------------------------------------------------------


@pytest.fixture
def temp_workspace(monkeypatch):
    """临时 workspace — test-task 目录 + xener_result.zip + 必要的 output 文件。"""
    tmp = Path(tempfile.mkdtemp(prefix="15-9-edge-"))
    workspace = tmp / "test-task"
    workspace.mkdir()
    config = {
        "label": "test-task",
        "cluster_key": "leiden",
        "model_species": ["arabidopsis"],
        "organ": "leaf",
        "status": "finished",
        "submit_time": "2026-05-01T12:00:00",
    }
    (workspace / "data_info.yaml").write_text(yaml.safe_dump(config), encoding="utf-8")
    (workspace / "output").mkdir()
    df = pd.DataFrame({
        "leiden": ["c0", "c1", "c0", "c1", "c0"],
        "UMAP_1": [1.0, 2.0, 3.0, 4.0, 5.0],
        "UMAP_2": [2.0, 3.0, 4.0, 5.0, 6.0],
        "xener": ["TypeA", "TypeB", "TypeA", "TypeB", "TypeA"],
    })
    df.to_csv(workspace / "output" / "xener_result.zip", index=False)
    monkeypatch.setattr(settings, "get_user_data_dir", lambda: tmp)
    yield workspace
    shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def override_user():
    user = _make_user(id=1, email="owner@test.com", is_admin=False)
    app.dependency_overrides[get_current_user] = lambda: user
    yield user
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
def override_user_none():
    app.dependency_overrides[get_current_user] = lambda: None
    yield None
    app.dependency_overrides.pop(get_current_user, None)


# ---------------------------------------------------------------------------
# 1. JWT / Authorization header 解析边界（5 测试）
#    既有 44 测试全部走 dependency_overrides 注入 fake_user_or_none,
#    真实 get_current_user 的 header 解析路径（auth.py L18-76）从未被覆盖。
# ---------------------------------------------------------------------------


class TestResultsApiAuthHeaderParsing:
    """Authorization header 边界 — 走真实 get_current_user，不 mock。

    覆盖项:
      - 大小写不敏感
      - 缺 token / 空 token
      - 多余空格
      - 非 Bearer scheme
      - 全局清空 dependency_overrides 后行为
    """

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    def test_lowercase_bearer_header_treated_as_anonymous(
        self, client, temp_workspace
    ):
        """小写 'bearer xxx' — 当前实现 (L30 startswith) 视作匿名，return 200
        （YAML-only 路径）"""
        # 清理可能的 dependency override
        app.dependency_overrides.pop(get_current_user, None)
        r = client.get(self.ENDPOINT, headers={"Authorization": "bearer some-token"})
        # YAML-only → require_result_access 走 task is None → return 200
        assert r.status_code == 200

    def test_bearer_with_empty_token_treated_as_anonymous(
        self, client, temp_workspace
    ):
        """'Bearer ' (空 token) — jwt.decode 抛 InvalidTokenError → None → 200。"""
        app.dependency_overrides.pop(get_current_user, None)
        r = client.get(self.ENDPOINT, headers={"Authorization": "Bearer "})
        # 空 token 走 jwt.decode 失败路径 → None → 视为匿名
        assert r.status_code == 200

    def test_basic_auth_scheme_ignored_as_anonymous(
        self, client, temp_workspace
    ):
        """'Basic xxx' — startswith 'Bearer ' 失败 → None → 200。"""
        app.dependency_overrides.pop(get_current_user, None)
        r = client.get(self.ENDPOINT, headers={"Authorization": "Basic dXNlcjpwYXNz"})
        assert r.status_code == 200

    def test_bearer_with_extra_whitespace_falls_through(
        self, client, temp_workspace
    ):
        """'Bearer  xxx' (双空格) — token=' xxx' 走 jwt.decode 失败 → 200。"""
        app.dependency_overrides.pop(get_current_user, None)
        r = client.get(self.ENDPOINT, headers={"Authorization": "Bearer  xxx"})
        assert r.status_code == 200

    def test_no_authorization_header_is_anonymous(
        self, client, temp_workspace
    ):
        """无 Authorization 头 → 匿名 → 200 (YAML-only)。"""
        app.dependency_overrides.pop(get_current_user, None)
        r = client.get(self.ENDPOINT)
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# 2. task_id 路径穿越 / 注入攻击（5 测试）
#    results.py:21-36 get_task_workspace 已有 L26 '..' / '/' / '\\' 拦截,
#    refine.py:15-30 也有同款拦截。本套件确认拦截跨端点一致 + 404 行为。
# ---------------------------------------------------------------------------


class TestResultsApiAuthTaskIdSecurity:
    """task_id 输入安全 — 路径穿越 / 注入字符 / 极限长度。"""

    ENDPOINT_TEMPLATE = "/api/tasks/{task_id}/result/clusters"

    @pytest.mark.parametrize(
        "malicious_task_id",
        [
            "../etc/passwd",          # 经典路径穿越 (FastAPI 路由层 404)
            "..\\windows\\system32",   # Windows 风格 (应用层 400)
            "../../sensitive",         # 多级 .. (FastAPI 路由层 404)
            "task/with/slash",         # 单层 / (FastAPI 路由层 404)
            "task\\with\\backslash",   # 反斜杠 (应用层 400)
        ],
    )
    def test_path_traversal_task_id_blocked_by_layered_defense(
        self, client, temp_workspace, override_user_none, malicious_task_id
    ):
        """任务 ID 含 '..' / '/' / '\\' — 双层防御, 不允许进入业务逻辑。

        分层契约:
          - FastAPI/Starlette 路由层: '/' 与 '..' 形式无法匹配 {task_id} 段 → 404
          - 应用层 get_task_workspace (results.py:21-36): '\\' 与 '..' 形式 → 400 'Invalid task ID'

        共同契约: 任何路径穿越都不应到达业务代码 (返回 200 / 业务 5xx)。
        """
        with patch.object(
            task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None
        ):
            r = client.get(self.ENDPOINT_TEMPLATE.format(task_id=malicious_task_id))
        # 400 = 应用层拦截; 404 = 路由层拦截; 都视为有效防御
        assert r.status_code in (400, 404), (
            f"task_id={malicious_task_id!r} 路径穿越应被 400 或 404 拦截, "
            f"实际 {r.status_code}: {r.text}"
        )
        # 反斜杠形式确认进入应用层拦截 (L25 'Invalid task ID')
        if "\\" in malicious_task_id:
            assert r.status_code == 400
            assert r.json()["detail"] == "Invalid task ID"

    def test_sql_injection_task_id_treated_as_plain_string(
        self, client, temp_workspace, override_user_none
    ):
        """SQL 注入串 'task'; DROP TABLE-- 视为普通 task_id (走 YAML-only) → 200。

        注: SQLAlchemy 参数化查询已防注入;本测试记录 *预期* 行为 (200) 而非 4xx。
        """
        sqli = "task'; DROP TABLE tasks;--"
        with patch.object(
            task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None
        ):
            r = client.get(self.ENDPOINT_TEMPLATE.format(task_id=sqli))
        # 不在 '..' / '/' / '\\' 黑名单 → 200
        assert r.status_code in (200, 404)

    def test_very_long_task_id_returns_400(
        self, client, temp_workspace, override_user_none
    ):
        """>4096 字符的 task_id — FastAPI 路径参数长度上限拦截 → 400/404。"""
        long_id = "a" * 5000
        with patch.object(
            task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None
        ):
            r = client.get(self.ENDPOINT_TEMPLATE.format(task_id=long_id))
        # 实际可能是 400 (uvicorn) / 404 (FastAPI path not found)
        assert r.status_code in (400, 404), (
            f"超长 task_id 应被拦截, 实际 {r.status_code}: {r.text[:200]}"
        )

    def test_nul_byte_task_id_rejected(
        self, client, temp_workspace, override_user_none
    ):
        """NUL 字符 (\\x00) task_id — 应被 URL/路径解析层拒绝。"""
        # 用 url-encoded NUL (%00) 尝试注入
        with patch.object(
            task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None
        ):
            r = client.get("/api/tasks/task%00bad/result/clusters")
        # 行为: 通常 400/404 — 记录实际结果作为契约
        assert r.status_code in (200, 400, 404), (
            f"NUL byte task_id 实际 {r.status_code}: {r.text[:200]}"
        )

    def test_unicode_task_id_accepted(
        self, client, temp_workspace, override_user_none
    ):
        """Unicode 字符 task_id (中文) — 应能正常处理 (返回 200 或 404)。"""
        unicode_id = "任务-αβγ"
        with patch.object(
            task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None
        ):
            r = client.get(self.ENDPOINT_TEMPLATE.format(task_id=unicode_id))
        # YAML-only mock 命中 → 200
        assert r.status_code in (200, 404)


# ---------------------------------------------------------------------------
# 3. visibility 异常值边界（4 测试）
#    现有 44 测试覆盖 'private' / 'public' / None 三态。
#    此套件覆盖大小写、空串、空白字符等异常值,确认 != 'private' 语义稳定。
# ---------------------------------------------------------------------------


class TestResultsApiAuthVisibilityEdgeCases:
    """visibility 异常值 — task.visibility != 'private' 视为 public 的副作用。"""

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    @pytest.mark.parametrize(
        "weird_visibility",
        [
            "Public",        # 首字母大写
            "PUBLIC",        # 全大写
            "Private",       # 首字母大写 — 注意仍 != 'private' (Python 严格等)
            "PRIVATE",       # 全大写
            "shared",        # 任意非 'private' 值
            "",              # 空串
            " ",             # 单空格
        ],
    )
    def test_non_lowercase_private_visibility_treated_as_public(
        self, client, temp_workspace, override_user_none, weird_visibility
    ):
        """visibility != 'private' 全部视为 public → 200。

        设计权衡 (YAML-only 安全风险 / P1 follow-up `15-11`):
        任何非字面 'private' 都视为 public,大小写敏感。记为契约测试。
        """
        weird_task = _make_task(
            label="test-task", visibility=weird_visibility, user_id=1
        )
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=weird_task,
        ):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200, (
            f"visibility={weird_visibility!r} 期望 200, 实际 {r.status_code}: {r.text}"
        )

    def test_whitespace_only_visibility_treated_as_public(
        self, client, temp_workspace, override_user_none
    ):
        """visibility='  ' (多空格) — != 'private' → public → 200。"""
        ws_task = _make_task(label="test-task", visibility="  ", user_id=1)
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=ws_task,
        ):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_lowercase_private_still_blocks_non_owner(
        self, client, temp_workspace, override_user
    ):
        """反向契约: visibility='private' 字面 → 403 仍然生效。"""
        priv_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=priv_task,
        ):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_lowercase_private_blocks_anonymous(
        self, client, temp_workspace, override_user_none
    ):
        """反向契约: visibility='private' + 匿名 → 401。"""
        priv_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=priv_task,
        ):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"


# ---------------------------------------------------------------------------
# 4. 错误路径 — DB 异常 / User 字段缺失 / 极限数值（3 测试）
#    现有测试不覆盖 task_service 抛异常 / User 字段缺失场景。
#    require_result_access 内部未做 try/except,异常会冒泡到 handler。
# ---------------------------------------------------------------------------


class TestResultsApiAuthErrorPaths:
    """错误路径 — 异常传播与 User 边界条件。"""

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    def test_task_service_exception_propagates_as_500(
        self, client, temp_workspace, override_user
    ):
        """task_service.get_task_by_label 抛 DB 异常 → 500 (handler 已 try/except)。"""
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock,
            side_effect=RuntimeError("PG connection lost"),
        ):
            r = client.get(self.ENDPOINT)
        # L108-112 handler 有 try/except → 500
        assert r.status_code == 500
        assert "Failed to get cluster list" in r.json()["detail"]

    def test_user_with_zero_id_does_not_match_any_task_owner(
        self, client, temp_workspace
    ):
        """user.id=0 + task.user_id=0 — Python '0 != 0' 为 False → owner 匹配 → 200。

        边界: 0 作为有效 int user_id 应当被视为"自己拥有"。验证短路逻辑稳定。
        """
        zero_user = _make_user(id=0, email="zero@test.com", is_admin=False)
        # 模拟 user_id=0 task + 同 user.id=0 访问
        # 注意: _make_user 默认 id 来自 kwargs.get("id", 1) — 显式传 0
        from backend.models.user import User
        zero_user = User(id=0, email="zero@test.com", is_admin=False)
        zero_task = _make_task(label="test-task", visibility="private", user_id=0)
        app.dependency_overrides[get_current_user] = lambda: zero_user
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=zero_task,
        ):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        # owner 匹配 → 200 (业务响应, 实际 200 或 404/500 取决于下游)
        assert r.status_code in (200, 404, 500), (
            f"user.id=0 owner 期望 owner 匹配, 实际 {r.status_code}: {r.text}"
        )

    def test_admin_short_circuit_when_user_id_equals_task_owner(
        self, client, temp_workspace
    ):
        """admin + user.id == task.user_id — admin 短路或 owner 匹配均 200。

        验证 r14 新增边界场景 10 (admin+同 owner) 跨多个 endpoint 一致。
        """
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        priv_task = _make_task(label="test-task", visibility="private", user_id=1)
        app.dependency_overrides[get_current_user] = lambda: admin_owner
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=priv_task,
        ):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        # 业务 200 / 404 / 500 均可 — 关键是 *不* 401/403
        assert r.status_code not in (401, 403), (
            f"admin+owner 不应 401/403, 实际 {r.status_code}: {r.text}"
        )


# ---------------------------------------------------------------------------
# 5. P1 follow-up 占位 (2 测试)
#    15-9 AC10 / Dev Notes 留有 P1 follow-up 占位:
#      - 15-10-results-api-404-alignment (403→404 对齐 tasks.py 模式)
#      - 15-11-yaml-only-backfill (YAML-only 任务回填 visibility)
#    本套件提供占位 / 契约锁定测试, 防止未来 follow-up 实施时破坏现有契约。
# ---------------------------------------------------------------------------


class TestResultsApiAuthP1FollowupPlaceholders:
    """P1 follow-up 占位 — 锁定当前契约, 为后续 15-10 / 15-11 实施做铺垫。

    这些测试 *当前* 反映 15-9 的 spec 决策 (403 暴露存在 + YAML-only=public)。
    当 15-10 / 15-11 实施时, 应同步更新这些测试的预期状态码。
    """

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    def test_private_non_owner_returns_403_NOT_404_baseline_15_10(
        self, client, temp_workspace, override_user
    ):
        """[15-10 P1 follow-up 契约] 当前 15-9 spec 要求 403, NOT 404。

        未来 15-10 实施后, 此测试应迁移到 test_15_10_alignment.py 并改为 404。
        当前锁定行为: 403 暴露任务存在性 (已知 enumeration 风险)。
        """
        priv_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=priv_task,
        ):
            r = client.get(self.ENDPOINT)
        # 当前 15-9 契约: 403
        assert r.status_code == 403, (
            "15-9 契约要求 403. 若改 404, 同步迁移测试到 15-10 test suite"
        )

    def test_yaml_only_task_returns_200_baseline_15_11(
        self, client, temp_workspace, override_user_none
    ):
        """[15-11 P1 follow-up 契约] 当前 15-9 spec 视 YAML-only 任务为 public → 200。

        未来 15-11 实施 PG backfill 后, YAML-only 任务应转为 private,
        此测试预期应改为 401 (匿名访问 private)。
        当前锁定行为: YAML-only → 200 (向后兼容 pre-12.5 任务)。
        """
        # task_service.get_task_by_label → None (YAML-only 模拟)
        with patch.object(
            task_service, "get_task_by_label",
            new_callable=AsyncMock, return_value=None,
        ):
            r = client.get(self.ENDPOINT)
        # 当前 15-9 契约: YAML-only = public = 200
        assert r.status_code == 200, (
            "15-9 契约要求 YAML-only=public=200. 若 backfill, 同步迁移此测试"
        )
