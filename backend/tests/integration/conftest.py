"""Integration test fixtures — real local PostgreSQL + Redis.

PG and Redis are expected on localhost:5432 / :6379 as configured in .env.
Uses the existing ``xener`` PG database and Redis DB 1, cleaning up test
data between sessions.

Uses ``httpx.AsyncClient`` (not Starlette's sync ``TestClient``) so that
the ASGI app runs in the **same** event loop as the test — essential for
async DB and Redis connections.
"""

import os
import sys
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

# Test JWT must be set before any app module import
os.environ.setdefault("JWT_SECRET", "integration-test-secret")
os.environ.setdefault("JWT_EXPIRATION_DAYS", "7")


@pytest_asyncio.fixture
async def init_backend():
    """Initialize database engine + tables and Redis client (per test)."""
    from backend.core.config import settings
    from backend.core import database as db_module
    from backend.models.user import User
    from sqlalchemy import delete

    original_redis_url = settings.redis_url
    settings.redis_url = "redis://localhost:6379/1"

    for attr in ("_engine", "_AsyncSessionLocal", "_redis_client", "engine", "AsyncSessionLocal", "redis_client"):
        setattr(db_module, attr, None)

    await db_module.init_db()
    await db_module.init_redis()

    # 清理遗留的 @xener.dev 测试用户，避免跨测试数据污染
    async with db_module._get_async_session_local()() as session:
        await session.execute(delete(User).where(User.email.like("%@xener.dev")))
        await session.commit()

    yield db_module

    await db_module.close_db()
    await db_module.close_redis()
    for attr in ("_engine", "_AsyncSessionLocal", "_redis_client", "engine", "AsyncSessionLocal", "redis_client"):
        setattr(db_module, attr, None)

    settings.redis_url = original_redis_url


@pytest_asyncio.fixture
async def db_session(init_backend) -> AsyncGenerator[AsyncSession, None]:
    """Yield a DB session in a transaction that rolls back after the test."""
    from backend.core.database import AsyncSessionLocal

    async with AsyncSessionLocal() as session:
        await session.begin()
        try:
            yield session
        finally:
            await session.rollback()


@pytest_asyncio.fixture
async def client(init_backend) -> AsyncGenerator[AsyncClient, None]:
    """FastAPI app via ``httpx.AsyncClient`` — same event loop as test."""
    from backend.core.database import AsyncSessionLocal, get_db, get_redis

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr("backend.middleware.rate_limit.limiter.limit", lambda *a, **kw: lambda f: f)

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

        async def _override_get_db():
            async with AsyncSessionLocal() as session:
                yield session

        async def _override_get_redis():
            from backend.core.database import redis_client
            yield redis_client

        app.dependency_overrides[get_db] = _override_get_db
        app.dependency_overrides[get_redis] = _override_get_redis

        for router in (auth_router, tasks_router, results_router, files_router, config_router, kg_router):
            app.include_router(router)

        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://test",
        ) as ac:
            yield ac


@pytest_asyncio.fixture
async def auth_token(init_backend) -> str:
    """Create a valid JWT + DB user record for test@xener.dev.

    使用 email 唯一标识用户（不硬编码 id），避免与真实用户 id 冲突。
    清理：测试结束后删除用户，避免跨测试数据污染。
    """
    import jwt as pyjwt
    from datetime import datetime, timedelta, timezone
    from backend.core.config import settings
    from backend.core.database import AsyncSessionLocal
    from backend.models.user import User
    from backend.models.task import Task
    from sqlalchemy import select, delete

    user_email = "test@xener.dev"

    async with AsyncSessionLocal() as session:
        # 先查找或创建用户
        result = await session.execute(select(User).where(User.email == user_email))
        existing = result.scalar_one_or_none()
        if existing is None:
            session.add(User(email=user_email, is_admin=False))
            await session.commit()
            result = await session.execute(select(User).where(User.email == user_email))
            existing = result.scalar_one()
        user_id = existing.id

    token = pyjwt.encode(
        {"user_id": user_id, "email": user_email,
         "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        settings.jwt_secret, algorithm="HS256",
    )

    yield token

    # 清理：删除测试用户和关联数据
    async with AsyncSessionLocal() as session:
        await session.execute(delete(Task).where(Task.user_id == user_id))
        result = await session.execute(select(User).where(User.email == user_email))
        existing = result.scalar_one_or_none()
        if existing is not None:
            await session.delete(existing)
            await session.commit()


@pytest_asyncio.fixture
async def admin_token(init_backend) -> str:
    """Create a valid JWT + DB user record for admin@xener.dev.

    使用 email 唯一标识用户（不硬编码 id），避免与真实用户 id 冲突。
    清理：测试结束后删除用户，避免跨测试数据污染。
    """
    import jwt as pyjwt
    from datetime import datetime, timedelta, timezone
    from backend.core.config import settings
    from backend.core.database import AsyncSessionLocal
    from backend.models.user import User
    from backend.models.task import Task
    from sqlalchemy import select, delete

    admin_email = "admin@xener.dev"

    async with AsyncSessionLocal() as session:
        # 先查找或创建 admin 用户
        result = await session.execute(select(User).where(User.email == admin_email))
        admin_user = result.scalar_one_or_none()
        if admin_user is None:
            session.add(User(email=admin_email, is_admin=True))
            await session.commit()
            result = await session.execute(select(User).where(User.email == admin_email))
            admin_user = result.scalar_one()
        admin_id = admin_user.id

    token = pyjwt.encode(
        {"user_id": admin_id, "email": admin_email,
         "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        settings.jwt_secret, algorithm="HS256",
    )

    yield token

    # 清理：删除测试用户和关联数据
    async with AsyncSessionLocal() as session:
        await session.execute(delete(Task).where(Task.user_id == admin_id))
        result = await session.execute(select(User).where(User.email == admin_email))
        existing = result.scalar_one_or_none()
        if existing is not None:
            await session.delete(existing)
            await session.commit()
