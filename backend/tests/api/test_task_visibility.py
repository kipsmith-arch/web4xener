"""Tests for task visibility permission system.

Verifies that the PATCH /tasks/{task_id}/visibility endpoint correctly
enforces authentication and ownership via require_auth / require_owner.
"""
import pytest
from unittest.mock import patch, AsyncMock, MagicMock

from backend.middleware.auth import get_current_user
from backend.models.user import User
from backend.models.task import Task
from backend.services.task_service import task_service


class TestTaskVisibilityPermissions:
    """Test visibility endpoint permission enforcement."""

    def test_visibility_requires_authentication(self, client):
        """No auth headers should return 401 via require_auth."""
        response = client.patch(
            "/api/tasks/task-1/visibility",
            json={"visibility": "public"},
        )
        assert response.status_code == 401
        assert "请先登录" in response.text

    def test_visibility_requires_owner(self, client):
        """Non-owner should receive 403 for another user's task."""
        non_owner = User(id=2, email="other@xener.dev", is_admin=False)
        client.app.dependency_overrides[get_current_user] = lambda: non_owner

        mock_task = Task(label="task-1", user_id=1, visibility="public")

        with patch.object(
            task_service,
            "get_task_by_label",
            new_callable=AsyncMock,
            return_value=mock_task,
        ):
            response = client.patch(
                "/api/tasks/task-1/visibility",
                json={"visibility": "public"},
                headers={"Authorization": "Bearer test-token"},
            )

        assert response.status_code == 403
        assert "无权操作此任务" in response.text

        client.app.dependency_overrides.pop(get_current_user, None)

    def test_visibility_owner_can_toggle(self, client):
        """Owner should be able to toggle their own task's visibility."""
        owner = User(id=1, email="owner@xener.dev", is_admin=False)
        client.app.dependency_overrides[get_current_user] = lambda: owner

        mock_task = Task(label="task-1", user_id=1, visibility="public")

        with patch.object(
            task_service,
            "get_task_by_label",
            new_callable=AsyncMock,
            return_value=mock_task,
        ):
            with patch.object(
                task_service,
                "update_visibility",
                new_callable=AsyncMock,
                return_value=True,
            ):
                with patch.object(
                    task_service,
                    "invalidate_cache",
                    new_callable=AsyncMock,
                ):
                    response = client.patch(
                        "/api/tasks/task-1/visibility",
                        json={"visibility": "public"},
                        headers={"Authorization": "Bearer test-token"},
                    )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["label"] == "task-1"
        assert data["data"]["visibility"] == "public"

        client.app.dependency_overrides.pop(get_current_user, None)

    def test_visibility_admin_can_modify_any(self, client):
        """Admin should be able to modify any task's visibility."""
        admin_user = User(id=3, email="admin@xener.dev", is_admin=True)
        client.app.dependency_overrides[get_current_user] = lambda: admin_user

        mock_task = Task(label="task-1", user_id=1, visibility="private")

        with patch.object(
            task_service,
            "get_task_by_label",
            new_callable=AsyncMock,
            return_value=mock_task,
        ):
            with patch.object(
                task_service,
                "update_visibility",
                new_callable=AsyncMock,
                return_value=True,
            ):
                with patch.object(
                    task_service,
                    "invalidate_cache",
                    new_callable=AsyncMock,
                ):
                    response = client.patch(
                        "/api/tasks/task-1/visibility",
                        json={"visibility": "public"},
                        headers={"Authorization": "Bearer test-token"},
                    )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["data"]["label"] == "task-1"
        assert data["data"]["visibility"] == "public"

        client.app.dependency_overrides.pop(get_current_user, None)

    def test_visibility_nonexistent_task_404(self, client):
        """Updating a non-existent task should return 404."""
        owner = User(id=1, email="owner@xener.dev", is_admin=False)
        client.app.dependency_overrides[get_current_user] = lambda: owner

        mock_task = Task(label="ghost-task", user_id=1, visibility="public")

        with patch.object(
            task_service,
            "get_task_by_label",
            new_callable=AsyncMock,
            return_value=mock_task,
        ):
            with patch.object(
                task_service,
                "update_visibility",
                new_callable=AsyncMock,
                return_value=False,
            ):
                response = client.patch(
                    "/api/tasks/ghost-task/visibility",
                    json={"visibility": "public"},
                    headers={"Authorization": "Bearer test-token"},
                )

        assert response.status_code == 404
        assert "任务不存在" in response.text

        client.app.dependency_overrides.pop(get_current_user, None)
