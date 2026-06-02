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
