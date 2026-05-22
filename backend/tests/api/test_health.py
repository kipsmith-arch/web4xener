"""Sample API endpoint tests."""
import pytest


def test_status_endpoint(client):
    """GET /api/status should return 200."""
    response = client.get("/api/status")
    assert response.status_code == 200


def test_config_options(client):
    """GET /api/config/options should return 200."""
    response = client.get("/api/config/options")
    assert response.status_code == 200
