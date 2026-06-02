"""Tests for task quota management — auto-purge for public, 400 for personal."""

from unittest.mock import AsyncMock, Mock, patch

import pytest
from fastapi.testclient import TestClient

from backend.middleware.auth import get_current_user
from backend.models.task import Task
from backend.models.user import User
from backend.services.task_service import task_service


class TestTaskQuota:
    """Task quota enforcement tests."""

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _valid_task_submit() -> dict:
        return {
            "label": "new-unittest-task",
            "organ": "heart",
            "model_species": ["human"],
            "cluster_key": "leiden",
            "h5ad_temp_path": "/tmp/test.h5ad",
            "fasta_temp_path": "/tmp/test.fa",
            "h5ad_original_name": "test.h5ad",
            "fasta_original_name": "test.fa",
        }

    # ------------------------------------------------------------------
    # Public quota — auto-purge
    # ------------------------------------------------------------------

    def test_public_quota_auto_purge(self, client: TestClient):
        """When a public user has >=10 tasks, the oldest is auto-purged and creation succeeds."""
        mock_oldest = Mock(spec=Task)
        mock_oldest.label = "oldest-task"

        with (
            patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(side_effect=[10, 9]),
            ),
            patch.object(
                task_service,
                "get_oldest_public_task",
                AsyncMock(return_value=mock_oldest),
            ),
            patch.object(
                task_service,
                "delete_task_workspace",
                Mock(return_value=True),
            ),
            patch.object(
                task_service,
                "delete_task_record",
                AsyncMock(return_value=True),
            ),
            patch.object(
                task_service,
                "create_task",
                AsyncMock(
                    return_value={
                        "success": True,
                        "task_id": "new-unittest-task",
                        "label": "new-unittest-task",
                        "status": "queued",
                        "message": "任务创建成功",
                        "data": {
                            "label": "new-unittest-task",
                            "organ": "heart",
                            "status": "queued",
                        },
                        "effective_user_id": None,
                        "effective_visibility": "public",
                    }
                ),
            ),
            patch.object(task_service, "create_task_record", AsyncMock()),
            patch.object(task_service, "invalidate_cache", AsyncMock()),
        ):
            resp = client.post("/api/tasks", json=self._valid_task_submit())

        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is True
        assert body["task_id"] == "new-unittest-task"

    def test_public_quota_auto_purge_fails(self, client: TestClient):
        """When cleanup fails, return success=False with a retry message."""
        mock_oldest = Mock(spec=Task)
        mock_oldest.label = "oldest-task"

        with (
            patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(return_value=10),
            ),
            patch.object(
                task_service,
                "get_oldest_public_task",
                AsyncMock(return_value=mock_oldest),
            ),
            patch.object(
                task_service,
                "delete_task_workspace",
                Mock(return_value=False),
            ),
        ):
            resp = client.post("/api/tasks", json=self._valid_task_submit())

        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is False
        assert "无法自动释放配额" in body["message"]

    def test_public_quota_no_oldest_task(self, client: TestClient):
        """When public quota is exceeded but no oldest task is found, return error."""
        with (
            patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(return_value=10),
            ),
            patch.object(
                task_service,
                "get_oldest_public_task",
                AsyncMock(return_value=None),
            ),
        ):
            resp = client.post("/api/tasks", json=self._valid_task_submit())

        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is False
        assert "无法自动释放配额" in body["message"]

    # ------------------------------------------------------------------
    # Personal quota — 10 task limit
    # ------------------------------------------------------------------

    def test_personal_quota_exceeded(self, client: TestClient):
        """Authenticated user with >=10 tasks gets quota error."""
        fake_user = User(id=1, email="user@xener.dev")
        client.app.dependency_overrides[get_current_user] = lambda: fake_user
        try:
            with patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(return_value=10),
            ):
                resp = client.post("/api/tasks", json=self._valid_task_submit())

            assert resp.status_code == 200
            body = resp.json()
            assert body["success"] is False
            assert "任务数量已达上限" in body["message"]
        finally:
            client.app.dependency_overrides.pop(get_current_user, None)

    def test_personal_quota_under_limit(self, client: TestClient):
        """Authenticated user with <10 tasks can create successfully."""
        fake_user = User(id=1, email="user@xener.dev")
        client.app.dependency_overrides[get_current_user] = lambda: fake_user
        try:
            with (
                patch.object(
                    task_service,
                    "count_user_tasks",
                    AsyncMock(return_value=5),
                ),
                patch.object(
                    task_service,
                    "create_task",
                    AsyncMock(
                        return_value={
                            "success": True,
                            "task_id": "new-unittest-task",
                            "label": "new-unittest-task",
                            "status": "queued",
                            "message": "Task created successfully",
                            "data": {
                                "label": "new-unittest-task",
                                "organ": "heart",
                                "status": "queued",
                            },
                            "effective_user_id": 1,
                            "effective_visibility": "private",
                        }
                    ),
                ),
                patch.object(task_service, "create_task_record", AsyncMock()),
                patch.object(task_service, "invalidate_cache", AsyncMock()),
            ):
                resp = client.post("/api/tasks", json=self._valid_task_submit())

            assert resp.status_code == 200
            body = resp.json()
            assert body["success"] is True
            assert body["task_id"] == "new-unittest-task"
        finally:
            client.app.dependency_overrides.pop(get_current_user, None)

    # ------------------------------------------------------------------
    # Public quota — under limit (no purge needed)
    # ------------------------------------------------------------------

    def test_admin_quota_exceeded(self, client: TestClient):
        """Admin with >=10 tasks gets the same quota error as regular users (12.6-AC4)."""
        fake_admin = User(id=1, email="admin@xener.dev", is_admin=True)
        client.app.dependency_overrides[get_current_user] = lambda: fake_admin
        try:
            with patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(return_value=10),
            ):
                resp = client.post("/api/tasks", json=self._valid_task_submit())

            assert resp.status_code == 200
            body = resp.json()
            assert body["success"] is False
            assert "任务数量已达上限" in body["message"]
        finally:
            client.app.dependency_overrides.pop(get_current_user, None)

    def test_public_quota_under_limit(self, client: TestClient):
        """Public user with <10 tasks can create without any purge."""
        with (
            patch.object(
                task_service,
                "count_user_tasks",
                AsyncMock(return_value=3),
            ),
            patch.object(
                task_service,
                "create_task",
                AsyncMock(
                    return_value={
                        "success": True,
                        "task_id": "new-unittest-task",
                        "label": "new-unittest-task",
                        "status": "queued",
                        "message": "任务创建成功",
                        "data": {
                            "label": "new-unittest-task",
                            "organ": "heart",
                            "status": "queued",
                        },
                        "effective_user_id": None,
                        "effective_visibility": "public",
                    }
                ),
            ),
            patch.object(task_service, "create_task_record", AsyncMock()),
            patch.object(task_service, "invalidate_cache", AsyncMock()),
        ):
            resp = client.post("/api/tasks", json=self._valid_task_submit())

        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is True
        assert body["task_id"] == "new-unittest-task"
