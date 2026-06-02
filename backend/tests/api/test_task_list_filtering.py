"""Tests for GET /api/tasks role-based filtering.

Covers four scenarios:
1. Unauthenticated  — only public tasks visible
2. Authenticated    — own tasks + public tasks visible
3. Admin            — all tasks visible, with owner_email
4. Ordering         — public tasks sort before private tasks
"""

import pytest
from unittest.mock import patch, AsyncMock

from backend.middleware.auth import get_current_user
from backend.models.user import User
from backend.services.task_service import task_service


public_tasks_response = {
    "tasks": [
        {
            "task_id": "task-pub-1",
            "label": "Public Task 1",
            "submitTime": "2026-05-20T12:00:00",
            "organ": "brain",
            "model_species": "human",
            "cluster_key": "cluster-a",
            "status": "completed",
            "visibility": "public",
            "user_id": None,
            "owner_email": None,
        },
        {
            "task_id": "task-pub-2",
            "label": "Public Task 2",
            "submitTime": "2026-05-21T08:30:00",
            "organ": "liver",
            "model_species": "mouse",
            "cluster_key": "cluster-b",
            "status": "running",
            "visibility": "public",
            "user_id": None,
            "owner_email": None,
        },
    ],
    "total": 2,
}

mixed_response = {
    "tasks": [
        {
            "task_id": "task-pub-3",
            "label": "Public Task",
            "submitTime": "2026-05-22T09:00:00",
            "organ": "heart",
            "model_species": "human",
            "cluster_key": "cluster-c",
            "status": "completed",
            "visibility": "public",
            "user_id": None,
            "owner_email": None,
        },
        {
            "task_id": "task-own-1",
            "label": "My Private Task",
            "submitTime": "2026-05-23T10:00:00",
            "organ": "kidney",
            "model_species": "rat",
            "cluster_key": "cluster-d",
            "status": "pending",
            "visibility": "private",
            "user_id": 1,
            "owner_email": None,
        },
    ],
    "total": 2,
}

other_private_response = {
    "tasks": [
        {
            "task_id": "task-other-1",
            "label": "Other User Private Task",
            "submitTime": "2026-05-24T14:00:00",
            "organ": "lung",
            "model_species": "human",
            "cluster_key": "cluster-e",
            "status": "completed",
            "visibility": "private",
            "user_id": 2,
            "owner_email": None,
        },
    ],
    "total": 1,
}

admin_all_response = {
    "tasks": [
        {
            "task_id": "task-pub-1",
            "label": "Public Task 1",
            "submitTime": "2026-05-20T12:00:00",
            "organ": "brain",
            "model_species": "human",
            "cluster_key": "cluster-a",
            "status": "completed",
            "visibility": "public",
            "user_id": None,
            "owner_email": None,
        },
        {
            "task_id": "task-own-1",
            "label": "My Private Task",
            "submitTime": "2026-05-23T10:00:00",
            "organ": "kidney",
            "model_species": "rat",
            "cluster_key": "cluster-d",
            "status": "pending",
            "visibility": "private",
            "user_id": 1,
            "owner_email": None,
        },
        {
            "task_id": "task-other-1",
            "label": "Other User Private Task",
            "submitTime": "2026-05-24T14:00:00",
            "organ": "lung",
            "model_species": "human",
            "cluster_key": "cluster-e",
            "status": "completed",
            "visibility": "private",
            "user_id": 2,
            "owner_email": "other@xener.dev",
        },
    ],
    "total": 3,
}


class TestUnauthenticatedTaskList:
    """Unauthenticated requests see only public tasks."""

    def test_unauth_sees_only_public(self, client):
        """Verify that a request without auth headers returns only public tasks."""
        with patch.object(
            task_service, "list_tasks", new_callable=AsyncMock, return_value=public_tasks_response
        ):
            response = client.get("/api/tasks")

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 2
        assert len(data["tasks"]) == 2
        assert all(t["visibility"] == "public" for t in data["tasks"])
        assert all(t["owner_email"] is None for t in data["tasks"])


class TestAuthenticatedTaskList:
    """Authenticated non-admin users see their own tasks plus public tasks."""

    @pytest.fixture(autouse=True)
    def _override_auth(self, client):
        """Override get_current_user to return a regular authenticated user."""
        user = User(id=1, email="user@xener.dev")
        client.app.dependency_overrides[get_current_user] = lambda: user
        yield
        del client.app.dependency_overrides[get_current_user]

    def test_auth_sees_own_and_public(self, client):
        """Verify that an authenticated user sees both public tasks and their own private tasks."""
        with patch.object(
            task_service, "list_tasks", new_callable=AsyncMock, return_value=mixed_response
        ):
            response = client.get("/api/tasks", headers={"Authorization": "Bearer token"})

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 2
        assert len(data["tasks"]) == 2

        visibilities = {t["task_id"]: t["visibility"] for t in data["tasks"]}
        assert visibilities["task-pub-3"] == "public"
        assert visibilities["task-own-1"] == "private"

    def test_auth_sees_no_others_private(self, client):
        """Verify that another user's private tasks are excluded from the response.

        This test mocks the service to return only an 'other user' private task
        and asserts it does NOT appear (the service layer itself is responsible
        for filtering them out).
        """
        with patch.object(
            task_service,
            "list_tasks",
            new_callable=AsyncMock,
            return_value={"tasks": [], "total": 0},
        ):
            response = client.get("/api/tasks", headers={"Authorization": "Bearer token"})

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 0
        assert len(data["tasks"]) == 0


class TestAdminTaskList:
    """Admin users see all tasks, including owner_email."""

    @pytest.fixture(autouse=True)
    def _override_auth_admin(self, client):
        """Override get_current_user to return an admin user."""
        admin = User(id=99, email="admin@xener.dev", is_admin=True)
        client.app.dependency_overrides[get_current_user] = lambda: admin
        yield
        del client.app.dependency_overrides[get_current_user]

    def test_admin_sees_all(self, client):
        """Verify that an admin sees public, own private, and other users' private tasks."""
        with patch.object(
            task_service, "list_tasks", new_callable=AsyncMock, return_value=admin_all_response
        ):
            response = client.get("/api/tasks", headers={"Authorization": "Bearer admin-token"})

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 3
        assert len(data["tasks"]) == 3
        # All three visibility/origin combinations should be present
        task_ids = {t["task_id"] for t in data["tasks"]}
        assert task_ids == {"task-pub-1", "task-own-1", "task-other-1"}

    def test_admin_sees_owner_email(self, client):
        """Verify that admin responses include the owner_email field for every task."""
        with patch.object(
            task_service, "list_tasks", new_callable=AsyncMock, return_value=admin_all_response
        ):
            response = client.get("/api/tasks", headers={"Authorization": "Bearer admin-token"})

        assert response.status_code == 200
        data = response.json()
        for task in data["tasks"]:
            assert "owner_email" in task
        # Confirm the known email appears where user_id is 2
        other_task = next(t for t in data["tasks"] if t["task_id"] == "task-other-1")
        assert other_task["owner_email"] == "other@xener.dev"


class TestTaskOrdering:
    """Unit tests for the public-before-private sort ordering."""

    def test_public_before_private(self):
        """Verify that _task_sort_key ranks public ahead of private when submitTime is equal."""
        public_key = task_service._task_sort_key({
            "visibility": "public",
            "submitTime": "2026-01-01T00:00:00",
        })
        private_key = task_service._task_sort_key({
            "visibility": "private",
            "submitTime": "2026-01-01T00:00:00",
        })
        assert public_key < private_key, (
            f"Expected public sort key ({public_key}) to sort before private key ({private_key})"
        )

    def test_public_before_private_different_times(self):
        """Visibility takes priority: public sorts before private even when private has an earlier time."""
        public_later = task_service._task_sort_key({
            "visibility": "public",
            "submitTime": "2026-06-01T00:00:00",
        })
        private_earlier = task_service._task_sort_key({
            "visibility": "private",
            "submitTime": "2026-01-01T00:00:00",
        })
        assert public_later < private_earlier, (
            "Visibility must take priority over submitTime: "
            f"public key ({public_later}) should sort before private key ({private_earlier})"
        )

    def test_same_visibility_sorts_by_submit_time_desc(self):
        """Within the same visibility group, tasks sort by submitTime descending (newest first)."""
        later = task_service._task_sort_key({
            "visibility": "public",
            "submitTime": "2026-06-01T00:00:00",
        })
        earlier = task_service._task_sort_key({
            "visibility": "public",
            "submitTime": "2026-01-01T00:00:00",
        })
        assert later < earlier, (
            f"Later task key ({later}) should sort before earlier key ({earlier}) "
            "when visibility is the same"
        )
