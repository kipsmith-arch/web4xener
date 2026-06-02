"""
数据库核心模块 — AsyncEngine + Redis 客户端 + 会话工厂

启动时由 main.py lifespan 调用 init_db() 验证连接并创建表。
"""
import json
import logging
from datetime import datetime
from typing import Optional

import redis.asyncio as redis
import yaml
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from backend.core.config import settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Lazy-initialized singletons — created in init_db() / init_redis()
# ---------------------------------------------------------------------------

_engine: Optional[AsyncEngine] = None
_AsyncSessionLocal: Optional[async_sessionmaker[AsyncSession]] = None
_redis_client: Optional[redis.Redis] = None


def _get_engine() -> AsyncEngine:
    if _engine is None:
        raise RuntimeError("Database engine not initialized. Call init_db() first.")
    return _engine


def _get_async_session_local():
    if _AsyncSessionLocal is None:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    return _AsyncSessionLocal


# ---------------------------------------------------------------------------
# Declarative Base — 所有 ORM 模型继承此类
# ---------------------------------------------------------------------------


class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------------------
# FastAPI Depends — 获取数据库会话
# ---------------------------------------------------------------------------


async def get_db():
    """FastAPI 依赖注入：提供 AsyncSession，请求结束后自动关闭。"""
    async with _get_async_session_local()() as session:
        yield session


# ---------------------------------------------------------------------------
# Redis 访问器
# ---------------------------------------------------------------------------


def get_redis() -> Optional[redis.Redis]:
    """返回 Redis 客户端，未初始化或不可用时返回 None。"""
    return _redis_client


# ---------------------------------------------------------------------------
# 初始化 / 关闭
# ---------------------------------------------------------------------------


async def init_db():
    """验证数据库连接并创建所有表（幂等）。"""
    global _engine, _AsyncSessionLocal, engine, AsyncSessionLocal

    if not settings.database_url:
        raise RuntimeError("DATABASE_URL not configured")

    _engine = create_async_engine(
        settings.database_url,
        pool_size=10,
        max_overflow=20,
        echo=False,
    )
    _AsyncSessionLocal = async_sessionmaker(
        _engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    engine = _engine
    AsyncSessionLocal = _AsyncSessionLocal

    # 验证连接
    try:
        async with _engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as e:
        raise RuntimeError(f"Database connection failed: {e}") from e

    # 导入所有模型，确保 create_all 发现它们
    import backend.models.user  # noqa: F401
    import backend.models.verification_code  # noqa: F401
    import backend.models.task  # noqa: F401

    async with _engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    logger.info("Database tables created successfully")


async def init_redis():
    """验证 Redis 连接。失败时降级运行——Redis 非关键路径。"""
    global _redis_client, redis_client

    if not settings.redis_url:
        logger.warning("REDIS_URL not configured, Redis features will be unavailable")
        return

    try:
        _redis_client = redis.Redis.from_url(
            settings.redis_url,
            socket_timeout=settings.redis_socket_timeout,
            socket_connect_timeout=settings.redis_socket_connect_timeout,
            retry_on_timeout=False,
        )
        await _redis_client.ping()
        redis_client = _redis_client
        logger.info("Redis connection verified")
    except Exception as e:
        logger.warning(f"Redis connection failed: {e}. Continuing without Redis.")
        _redis_client = None
        redis_client = None


async def close_db():
    """关闭数据库连接池。"""
    global _engine, _AsyncSessionLocal, engine, AsyncSessionLocal
    if _engine is not None:
        await _engine.dispose()
        _engine = None
        _AsyncSessionLocal = None
        engine = None
        AsyncSessionLocal = None
        logger.info("Database connection pool closed")


async def close_redis():
    """关闭 Redis 连接。"""
    global _redis_client, redis_client
    if _redis_client is not None:
        await _redis_client.close()
        _redis_client = None
        redis_client = None
        logger.info("Redis connection closed")


# ---------------------------------------------------------------------------
# YAML → PostgreSQL 迁移（幂等）
# ---------------------------------------------------------------------------


async def migrate_yaml_tasks_to_db():
    """扫描 user_data/ 下所有 data_info.yaml，幂等插入 PostgreSQL tasks 表。"""
    from backend.models.task import Task  # noqa: F811

    user_data = settings.get_user_data_dir()
    if not user_data.is_dir():
        logger.info("user_data directory does not exist, skipping YAML migration")
        return

    # Phase 1: 收集所有待迁移的 YAML（避免在 DB session 中做阻塞 I/O）
    pending: list[dict] = []
    scanned = 0

    for yaml_path in sorted(user_data.glob("*/data_info.yaml")):
        scanned += 1
        label = yaml_path.parent.name
        try:
            with open(yaml_path, encoding="utf-8") as f:
                config = yaml.safe_load(f) or {}
        except Exception as e:
            logger.warning(f"Failed to read {yaml_path}: {e}")
            continue
        pending.append({"label": label, "config": config})

    if not pending:
        logger.info("YAML migration: no data_info.yaml files found")
        return

    # Phase 2: 在单个 session 中批量插入
    inserted = 0
    skipped = 0

    async with _get_async_session_local()() as db:
        for item in pending:
            label = item["label"]
            config = item["config"]

            result = await db.execute(select(Task).where(Task.label == label))
            if result.scalar_one_or_none() is not None:
                skipped += 1
                continue

            submit_time_raw = config.get("submit_time")
            submit_time = None
            if isinstance(submit_time_raw, str):
                try:
                    submit_time = datetime.fromisoformat(submit_time_raw)
                except (ValueError, TypeError):
                    pass
            elif isinstance(submit_time_raw, datetime):
                submit_time = submit_time_raw

            task = Task(
                label=label,
                user_id=None,
                visibility="public",
                organ=config.get("organ"),
                model_species=config.get("model_species"),
                cluster_key=config.get("cluster_key", "leiden"),
                status=config.get("status", "queued"),
                error_msg=config.get("error_msg", ""),
                outdir=config.get("outdir"),
                non_model_fasta=config.get("non_model_fasta"),
                non_model_h5ad=config.get("non_model_h5ad"),
            )
            db.add(task)
            inserted += 1

        await db.commit()

    logger.info(
        "YAML migration completed: scanned=%d, inserted=%d, skipped=%d",
        scanned, inserted, skipped,
    )


# Backwards-compatible module-level accessors (set by init_db/init_redis)
engine: Optional[AsyncEngine] = None
AsyncSessionLocal: Optional[async_sessionmaker[AsyncSession]] = None
redis_client: Optional[redis.Redis] = None
