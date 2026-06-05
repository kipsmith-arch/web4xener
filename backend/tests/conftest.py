"""Shared fixtures for all backend tests."""

import asyncio
from typing import AsyncGenerator, Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.core.database import get_db, get_redis


# ---------------------------------------------------------------------------
# Module-scoped test client (shared within a module for speed)
# ---------------------------------------------------------------------------

@pytest.fixture(scope="module")
def client() -> Generator[TestClient, None, None]:
    """Create a FastAPI TestClient with mocked rate limiter and DB/Redis deps.

    Module-scoped so tests within one file share the client, but each file
    gets its own fresh instance (pytest collects each file as its own module).
    """
    with patch("backend.middleware.rate_limit.limiter.limit",
               lambda *a, **kw: lambda f: f):
        # Force re-import so the router picks up the patched limiter
        import sys
        for mod in list(sys.modules):
            if "backend.api.routes" in mod and mod != "backend.api.routes":
                sys.modules.pop(mod, None)

        from backend.api.routes.auth import router as auth_router
        from backend.api.routes.tasks import router as tasks_router
        from backend.api.routes.results import router as results_router
        from backend.api.routes.files import router as files_router
        from backend.api.routes.config import router as config_router
        from backend.api.routes.kg import router as kg_router

        app = FastAPI()
        app.dependency_overrides[get_db] = lambda: AsyncMock()
        app.dependency_overrides[get_redis] = lambda: AsyncMock()
        app.include_router(auth_router)
        app.include_router(tasks_router)
        app.include_router(results_router)
        app.include_router(files_router)
        app.include_router(config_router)
        app.include_router(kg_router)

        yield TestClient(app)


# ---------------------------------------------------------------------------
# Per-test async fixtures (fresh per test)
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture
async def db_session():
    """Yield a fresh mocked DB session per test."""
    from sqlalchemy.ext.asyncio import AsyncSession
    session = AsyncMock(spec=AsyncSession)
    yield session


@pytest_asyncio.fixture
async def redis_client():
    """Yield a fresh mocked Redis client per test."""
    redis = AsyncMock()
    yield redis


@pytest.fixture
def auth_headers() -> dict:
    """Return valid-looking Bearer token headers for authenticated requests."""
    return {"Authorization": "Bearer test-mock-token"}


# ---------------------------------------------------------------------------
# Autouse: ensure no real network calls leak out
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _no_real_network():
    """Prevent accidental real HTTP requests during testing."""
    with patch("httpx.AsyncClient") as mock:
        mock.return_value.send = AsyncMock()
        yield


# ---------------------------------------------------------------------------
# Autouse: simulate "no PG record" for task_service.get_task_by_label
# (YAML-only → public in require_result_access).
#
# Story 15.9 require_result_access calls task_service.get_task_by_label.
# In the test env db_module.AsyncSessionLocal is None (never init_db()-ed),
# so calling the real method crashes with TypeError. This fixture replaces
# the DB session with a mock whose scalar_one_or_none() returns None, so
# the real get_task_by_label executes and returns None — the same outcome
# a fresh-Postgres test env would produce for a YAML-only task.
#
# Why mock the DB session (not the method itself):
#   Mocking task_service.get_task_by_label would also break direct tests
#   of that method (e.g., test_task_service.py::test_get_task_by_label_found).
#   Per-test `with patch('...db_module.AsyncSessionLocal', ...)` (used by
#   test_task_service.py) and `with patch.object(task_service, 'get_task_by_label', ...)`
#   (used by test_tasks_api.py, test_visibility_integration.py, and the
#   upcoming test_results_api_auth.py) both override this fixture within
#   their `with` blocks.
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _default_no_pg_task():
    """Simulate no-PG-record path for task_service.get_task_by_label."""
    from backend.services import task_service as _task_service_module

    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None

    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=mock_result)

    mock_ctx = MagicMock()
    mock_ctx.__aenter__ = AsyncMock(return_value=mock_session)
    mock_ctx.__aexit__ = AsyncMock(return_value=None)

    with patch.object(
        _task_service_module.db_module,
        "AsyncSessionLocal",
        return_value=mock_ctx,
    ):
        yield
