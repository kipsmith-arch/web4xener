"""Admin role verification tests."""

import pytest
from backend.middleware.auth import get_current_user
from backend.models.user import User


class TestAdminAccess:
    """Admin-only endpoints and role-based access control."""

    def test_me_shows_admin_flag(self, client):
        """Logged-in user's /me response includes is_admin field."""
        admin = User(id=1, email="admin@xener.dev", is_admin=True)
        client.app.dependency_overrides[get_current_user] = lambda: admin
        try:
            response = client.get("/api/auth/me",
                                  headers={"Authorization": "Bearer test-token"})
            assert response.status_code == 200
            data = response.json()
            user_data = data.get("data", data)
            assert "is_admin" in user_data
            assert user_data["is_admin"] is True
        finally:
            client.app.dependency_overrides.pop(get_current_user, None)


class TestVisibilityPermissions:
    """Task visibility and role-based filtering."""

    def test_unauth_tasks_not_available(self, client):
        """Unauthenticated requests to /me return 401."""
        response = client.get("/api/auth/me")
        assert response.status_code == 401
