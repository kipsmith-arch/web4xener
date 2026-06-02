"""Verify database and Redis initialization against real PostgreSQL + Redis.

Covers:
  - 12.1-AC1: create_all() creates expected tables in real PG
  - 12.1-AC2: connection pool config (pool_size=10, max_overflow=20)
  - 12.1-AC3: Redis client initialization with ping
  - 12.1-AC6: init_db raises RuntimeError on bad config/connection
  - 12.13-AC1/AC2/AC3: TaskInfo model schema fields (Pydantic, no DB needed)
"""

import pytest
from sqlalchemy import inspect


class TestDatabaseInitialization:
    """Verify that init_db() creates the expected tables (12.1-AC1)."""

    @pytest.mark.asyncio
    async def test_all_expected_tables_created(self, init_backend):
        """12.1-AC1: After init_db(), the public schema contains all model tables."""
        from backend.core.database import _get_engine

        engine = _get_engine()
        async with engine.begin() as conn:
            def get_tables(sync_conn):
                inspector = inspect(sync_conn)
                return set(inspector.get_table_names())
            tables = await conn.run_sync(get_tables)

        expected = {"users", "tasks", "verification_codes"}
        assert expected.issubset(tables), (
            f"Missing tables: {expected - tables}. Found: {tables}"
        )

    @pytest.mark.asyncio
    async def test_users_table_columns(self, init_backend):
        """Users table has the expected column set."""
        from backend.core.database import _get_engine

        engine = _get_engine()
        async with engine.begin() as conn:
            def get_columns(sync_conn):
                inspector = inspect(sync_conn)
                return {c["name"] for c in inspector.get_columns("users")}
            cols = await conn.run_sync(get_columns)

        expected = {"id", "email", "is_admin", "created_at", "last_login_at"}
        assert expected.issubset(cols), f"Missing user columns: {expected - cols}"

    @pytest.mark.asyncio
    async def test_tasks_table_columns(self, init_backend):
        """Tasks table has the visibility- and user-related columns."""
        from backend.core.database import _get_engine

        engine = _get_engine()
        async with engine.begin() as conn:
            def get_columns(sync_conn):
                inspector = inspect(sync_conn)
                return {c["name"] for c in inspector.get_columns("tasks")}
            cols = await conn.run_sync(get_columns)

        expected = {"id", "label", "user_id", "visibility", "status",
                    "organ", "model_species", "cluster_key", "submit_time",
                    "error_msg", "outdir", "purged_at"}
        assert expected.issubset(cols), f"Missing task columns: {expected - cols}"


class TestDatabasePoolConfig:
    """Verify connection pool configuration (12.1-AC2)."""

    @pytest.mark.asyncio
    async def test_pool_size_config(self, init_backend):
        """12.1-AC2: Engine pool is configured with pool_size=10, max_overflow=20."""
        from backend.core.database import _get_engine

        engine = _get_engine()
        sync_engine = engine.sync_engine
        pool = sync_engine.pool

        assert pool._max_overflow == 20, f"Expected max_overflow=20, got {pool._max_overflow}"
        assert pool._pool.maxsize == 10, f"Expected pool_size=10, got {pool._pool.maxsize}"


class TestDatabaseInitFailure:
    """Verify init_db() raises on bad configuration (12.1-AC6)."""

    @pytest.mark.asyncio
    async def test_init_db_raises_on_empty_url(self):
        """12.1-AC6: init_db() raises RuntimeError when DATABASE_URL is empty."""
        from backend.core.config import settings
        from backend.core import database as db_module

        original_url = settings.database_url
        settings.database_url = ""

        for attr in ("_engine", "_AsyncSessionLocal", "engine", "AsyncSessionLocal"):
            setattr(db_module, attr, None)

        try:
            await db_module.init_db()
            pytest.fail("Expected RuntimeError for empty DATABASE_URL")
        except RuntimeError as e:
            assert "DATABASE_URL" in str(e)
        finally:
            settings.database_url = original_url

    @pytest.mark.asyncio
    async def test_init_db_raises_on_connection_failure(self):
        """12.1-AC6: init_db() raises RuntimeError when PG refuses connection."""
        from backend.core.config import settings
        from backend.core import database as db_module

        original_url = settings.database_url
        settings.database_url = "postgresql+asyncpg://localhost:1/xener"

        for attr in ("_engine", "_AsyncSessionLocal", "engine", "AsyncSessionLocal"):
            setattr(db_module, attr, None)

        try:
            await db_module.init_db()
            pytest.fail("Expected RuntimeError for connection failure")
        except RuntimeError as e:
            assert "connection" in str(e).lower()
        finally:
            settings.database_url = original_url


class TestRedisInitialization:
    """Verify that init_redis() creates a working Redis client (12.1-AC3)."""

    @pytest.mark.asyncio
    async def test_redis_ping_succeeds(self, init_backend):
        """Redis client responds to PING."""
        from backend.core.database import _redis_client

        assert _redis_client is not None, "Redis client was not initialized"
        pong = await _redis_client.ping()
        assert pong is True, "Redis PING failed"

    @pytest.mark.asyncio
    async def test_redis_set_get(self, init_backend):
        """Basic SET/GET roundtrip works."""
        from backend.core.database import _redis_client

        await _redis_client.set("integration:test:key", "hello-redis")
        value = await _redis_client.get("integration:test:key")
        assert value == b"hello-redis"


class TestTaskInfoSchema:
    """TaskInfo Pydantic model has the required fields (12.13-AC1~3).

    These are pure Pydantic/model checks — no DB needed.
    """

    def test_task_info_has_user_id(self):
        """12.13-AC1: TaskInfo model defines user_id: Optional[int]."""
        from backend.models.task_schemas import TaskInfo
        assert "user_id" in TaskInfo.model_fields, "TaskInfo missing user_id"
        field = TaskInfo.model_fields["user_id"]
        assert field.annotation is not None

    def test_task_info_has_visibility(self):
        """12.13-AC2: TaskInfo model defines visibility: str."""
        from backend.models.task_schemas import TaskInfo
        assert "visibility" in TaskInfo.model_fields, "TaskInfo missing visibility"
        field = TaskInfo.model_fields["visibility"]
        assert field.annotation is not None

    def test_task_submit_has_visibility(self):
        """12.13-AC3: TaskSubmitRequest model defines visibility: Optional[str]."""
        from backend.models.task_schemas import TaskSubmitRequest
        assert "visibility" in TaskSubmitRequest.model_fields
