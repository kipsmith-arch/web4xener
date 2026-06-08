"""15-9 Results API 鉴权测试 — 30-44 个测试覆盖 10 场景 × 3 端点 + 7 端点 × 2 smoke。

Source: Story 15.9 AC3, AC5, AC6.
Fixtures: temp workspace + monkeypatched task_service.get_task_by_label.
Auth: app.dependency_overrides[get_current_user] = lambda: fake_user.
"""
import shutil
import tempfile
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import AsyncMock, patch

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
# Helper: explicit try/finally wrapper for inline auth override
# ---------------------------------------------------------------------------


@contextmanager
def _override_user(user):
    """Override get_current_user with `user` for the duration of the block.

    Guarantees `app.dependency_overrides.pop(get_current_user, None)` runs on
    exception (closing the leakage gap the existing `override_user` /
    `override_user_none` fixtures cover, but for dynamic user values like
    admin / non-owner used in smoke tests).
    """
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_current_user, None)


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def temp_workspace(monkeypatch):
    """Create a temp workspace with mock task files (YAML + xener_result.zip).

    Mirrors test_results_api.py:13-100 style. Key additions beyond the
    original plan draft:
      - tmp/test-task/ subdir (endpoint URL is /api/tasks/test-task/...)
      - monkeypatch of settings.get_user_data_dir → tmp (endpoints resolve
        workspace via settings.get_user_data_dir() / task_id)
      - xener_result.zip includes leiden + UMAP_1 + UMAP_2 + xener columns
        (umap endpoint reads all four)
    Cleanup via pytest teardown + monkeypatch auto-revert.
    """
    tmp = Path(tempfile.mkdtemp(prefix="15-9-test-"))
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
    weight_df = pd.DataFrame({
        "celltype": ["TypeA", "TypeB", "TypeA"],
        "cluster": ["c0", "c1", "c1"],
        "init_weight": [0.9, 0.7, 0.3],
        "cluster_count": [100, 80, 30],
    })
    weight_df.to_csv(workspace / "output" / "celltype_weight.zip", index=False)
    (workspace / "output" / "annotation").mkdir()
    (workspace / "output" / "annotation" / "cluster_c0_gene2celltype.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<graph><node id="gene1"/></graph>\n',
        encoding="utf-8",
    )
    # Pre-create refine output file so admin 200 smoke tests can assert
    # exact 200 (file exists → handler reads it → 200) rather than
    # the loose `in (200, 404)` range.
    (workspace / "output" / "refine_output").mkdir()
    refine_df = pd.DataFrame({
        "UMAP_1": [1.0, 2.0, 3.0],
        "UMAP_2": [2.0, 3.0, 4.0],
        "refine": ["SubType1", "SubType2", "SubType1"],
    })
    refine_df.to_csv(
        workspace / "output" / "refine_output" / "refine_c04TypeA__TypeB.zip",
        index=False,
    )
    monkeypatch.setattr(settings, "get_user_data_dir", lambda: tmp)
    yield workspace
    shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def fake_user():
    """Default fake user — owner of test task (user_id=1, not admin)."""
    return _make_user(id=1, email="owner@test.com", is_admin=False)


@pytest.fixture
def fake_task():
    """Default fake task — private, owned by user_id=1."""
    return _make_task(label="test-task", visibility="private", user_id=1)


@pytest.fixture
def override_user(fake_user):
    """Override get_current_user to return fake_user (or None for anonymous)."""
    app.dependency_overrides[get_current_user] = lambda: fake_user
    yield fake_user
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
def override_user_none():
    """Override get_current_user to return None (anonymous)."""
    app.dependency_overrides[get_current_user] = lambda: None
    yield None
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
def auth_client():
    """FastAPI TestClient — uses override_user/override_user_none for auth.

    Named `auth_client` (not `client`) to avoid shadowing the module-scoped
    `client` fixture in `conftest.py` (which builds a fresh `FastAPI()` app
    rather than reusing `backend.main.app`).
    """
    return TestClient(app)


# ---------------------------------------------------------------------------
# Core tests: 3 representative endpoints × 10 scenarios
# ---------------------------------------------------------------------------


class TestResultsApiAuthClusters:
    """GET /api/tasks/{task_id}/result/clusters — 10 scenarios."""

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    def test_yaml_only_anonymous_clusters_returns_200(
        self, auth_client, temp_workspace, override_user_none
    ):
        """Scenario 1: No PG record (YAML-only) + anonymous → 200."""
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_clusters_returns_200(
        self, auth_client, temp_workspace, override_user
    ):
        """Scenario 2: No PG record (YAML-only) + authenticated → 200."""
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_clusters_returns_200(
        self, auth_client, temp_workspace, override_user_none
    ):
        """Scenario 3: visibility='public' + anonymous → 200."""
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_clusters_returns_200(
        self, auth_client, temp_workspace, override_user
    ):
        """Scenario 4: visibility='public' + non-owner authenticated → 200."""
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_clusters_returns_200(
        self, auth_client, temp_workspace, override_user
    ):
        """Scenario 5: visibility='private' + owner → 200."""
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_clusters_returns_200(
        self, auth_client, temp_workspace
    ):
        """Scenario 6: visibility='private' + admin (non-owner) → 200."""
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_anonymous_clusters_returns_401(
        self, auth_client, temp_workspace, override_user_none
    ):
        """Scenario 7: visibility='private' + anonymous → 401 '请先登录'."""
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_clusters_returns_403(
        self, auth_client, temp_workspace, override_user
    ):
        """Scenario 8: visibility='private' + non-owner non-admin → 403 '无权查看此任务结果'."""
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_clusters_returns_200(
        self, auth_client, temp_workspace, override_user_none
    ):
        """Scenario 9: visibility=None (legacy field) → 200 (boundary)."""
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_clusters_returns_200(
        self, auth_client, temp_workspace
    ):
        """Scenario 10: visibility='private' + admin (also owner) → 200 (boundary)."""
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin_owner):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200


class TestResultsApiAuthUmap:
    """GET /api/tasks/{task_id}/result/umap — 10 scenarios (same pattern as clusters)."""

    ENDPOINT = "/api/tasks/test-task/result/umap"

    def test_yaml_only_anonymous_umap_returns_200(self, auth_client, temp_workspace, override_user_none):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_umap_returns_200(self, auth_client, temp_workspace, override_user):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_umap_returns_200(self, auth_client, temp_workspace, override_user_none):
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_umap_returns_200(self, auth_client, temp_workspace, override_user):
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_umap_returns_200(self, auth_client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_umap_returns_200(self, auth_client, temp_workspace):
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_anonymous_umap_returns_401(self, auth_client, temp_workspace, override_user_none):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_umap_returns_403(self, auth_client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_umap_returns_200(self, auth_client, temp_workspace, override_user_none):
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_umap_returns_200(self, auth_client, temp_workspace):
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin_owner):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200


class TestResultsApiAuthXenerResultDownload:
    """GET /api/tasks/{task_id}/download/xener-result — 10 scenarios."""

    ENDPOINT = "/api/tasks/test-task/download/xener-result"

    def test_yaml_only_anonymous_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user_none):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user_none):
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user):
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_xener_result_download_returns_200(self, auth_client, temp_workspace):
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_anonymous_xener_result_download_returns_401(self, auth_client, temp_workspace, override_user_none):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_xener_result_download_returns_403(self, auth_client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_xener_result_download_returns_200(self, auth_client, temp_workspace, override_user_none):
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_xener_result_download_returns_200(self, auth_client, temp_workspace):
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with _override_user(admin_owner):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
                r = auth_client.get(self.ENDPOINT)
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# Smoke tests: 7 endpoints × 2 scenarios (non-owner → 403, admin → 200)
# ---------------------------------------------------------------------------


def _private_task():
    return _make_task(label="test-task", visibility="private", user_id=1)


def _non_owner_user():
    return _make_user(id=999, email="nonowner@test.com", is_admin=False)


def _admin_user():
    return _make_user(id=2, email="admin@test.com", is_admin=True)


class TestResultsApiAuthSmoke:
    """14 smoke tests — ensure require_result_access is wired into all 10 endpoints.

    Each endpoint tested with 2 scenarios:
      - private + non-owner non-admin → 403
      - private + admin → 200 (or 404/500 when downstream state is absent)
    """

    # --- results.py endpoints ---

    def test_celltypes_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/celltypes")
        assert r.status_code == 403

    def test_celltypes_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/celltypes")
        assert r.status_code == 200

    def test_celltype_weight_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/celltype-weight?cluster=c0")
        assert r.status_code == 403

    def test_celltype_weight_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/celltype-weight?cluster=c0")
        assert r.status_code == 200

    def test_gene_graph_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/gene-graph?cluster=c0")
        assert r.status_code == 403

    def test_gene_graph_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/gene-graph?cluster=c0")
        assert r.status_code == 200

    def test_refine_umap_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/refine-umap?cluster_id=c0&type_str=TypeA__TypeB&check_only=true")
        assert r.status_code == 403

    def test_refine_umap_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/refine-umap?cluster_id=c0&type_str=TypeA__TypeB&check_only=true")
        assert r.status_code == 200

    def test_refine_result_download_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/download/refine-result?filename=refine_c04TypeA__TypeB.zip")
        assert r.status_code == 403

    def test_refine_result_download_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/download/refine-result?filename=refine_c04TypeA__TypeB.zip")
        assert r.status_code == 200

    # --- refine.py endpoints ---

    def test_refine_post_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.post(
                    "/api/tasks/test-task/refine",
                    json={"cluster_id": "c0", "celltype1": "TypeA", "celltype2": "TypeB"},
                )
        assert r.status_code == 403

    def test_refine_post_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                with patch(
                    "backend.api.routes.refine.refine_service.refine_single_cluster",
                    return_value={"success": True, "refine_output": "ok", "message": "ok"},
                ):
                    r = auth_client.post(
                        "/api/tasks/test-task/refine",
                        json={"cluster_id": "c0", "celltype1": "TypeA", "celltype2": "TypeB"},
                    )
        assert r.status_code == 200

    def test_refine_list_private_non_owner_403(self, auth_client, temp_workspace):
        with _override_user(_non_owner_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                r = auth_client.get("/api/tasks/test-task/result/refine-list")
        assert r.status_code == 403

    def test_refine_list_private_admin_200(self, auth_client, temp_workspace):
        with _override_user(_admin_user()):
            with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
                with patch(
                    "backend.api.routes.refine.refine_service.get_refine_results",
                    return_value={"refine_results": []},
                ):
                    r = auth_client.get("/api/tasks/test-task/result/refine-list")
        assert r.status_code == 200
