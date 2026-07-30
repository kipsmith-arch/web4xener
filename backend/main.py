import logging
import yaml
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.api.routes import files
from backend.api.routes import init
from backend.api.routes import config
from backend.api.routes import tasks
from backend.api.routes import results
from backend.api.routes import refine
from backend.api.routes import websocket
from backend.api.routes import kg
from backend.api.routes import auth
from backend.api.routes import public_file
from backend.core.xener_engine import get_xener_engine
from backend.core.config import settings
from backend.core.database import init_db, init_redis, close_db, close_redis, migrate_yaml_tasks_to_db, _get_async_session_local
from backend.models.task import Task
from backend.services.scheduler import task_runner
from backend.services.scheduler.task_runner import _ACTIVE_STATUSES
from backend.services.cleanup_service import cleanup_service
from backend.middleware.rate_limit import limiter, rate_limit_exceeded_handler, ConcurrencyLimitExceeded, concurrency_limit_exceeded_handler
from backend.middleware.timeout import TimeoutMiddleware

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

USER_DATA_DIR = settings.get_user_data_dir()
FRONTEND_DIST_DIR = settings.get_frontend_dist_dir() if settings.get_frontend_dist_dir() else Path()
BACKEND_HOST = settings.backend_host
BACKEND_PORT = settings.backend_port
MAX_QUEUE_LEN = settings.max_queue_len
MAX_TIME_LIMITS = settings.max_time_limits
DEFAULT_CLUSTER_KEY = settings.default_cluster_key
MAX_FILE_SIZE = settings.max_file_size


@asynccontextmanager
async def lifespan(app: FastAPI):
    USER_DATA_DIR.mkdir(exist_ok=True)
    logger.info(f"Application started, user_data directory: {USER_DATA_DIR}")

    try:
        await init_db()
    except RuntimeError as e:
        logger.critical(f"Database initialization failed: {e}")
        import sys
        sys.exit(1)

    await init_redis()
    await migrate_yaml_tasks_to_db()

    # === 队列重建：PG 查询 ===
    _active_statuses = set(_ACTIVE_STATUSES) | {'get_markers'}  # 含旧版状态，reconstruct_request 会迁移
    pg_labels = set()
    yaml_labels = set()

    # Phase 1: PG 查询
    try:
        async with _get_async_session_local()() as db:
            result = await db.execute(
                select(Task).where(
                    Task.status.in_(_active_statuses),
                    Task.purged_at.is_(None),
                )
            )
            for t in result.scalars().all():
                label = t.label
                if t.error_msg:
                    # 有错误消息的任务不入队（与 YAML Phase 2 行为一致）
                    continue
                workspace_dir = USER_DATA_DIR / label
                if not workspace_dir.is_dir() or not (workspace_dir / "data_info.yaml").exists():
                    t.status = 'failed'
                    t.error_msg = '工作区丢失'
                    logger.warning(f"Task {label} orphaned: workspace or YAML missing")
                else:
                    pg_labels.add(label)
            await db.commit()
    except Exception as e:
        logger.warning(f"PG queue reconstruction failed: {e}, falling back to YAML scan")

    # Phase 2: YAML fallback
    for yaml_path in sorted(USER_DATA_DIR.glob("*/data_info.yaml")):
        label = yaml_path.parent.name
        if label in pg_labels:
            continue
        try:
            with open(yaml_path, encoding='utf-8') as f:
                config = yaml.safe_load(f) or {}
        except Exception:
            continue
        status = config.get('status', '')
        error_msg = config.get('error_msg', '')
        if status in ('finished', 'failed', 'timeout', 'cancelled') or error_msg:
            continue
        if status in _active_statuses:
            yaml_labels.add(label)

    all_labels = pg_labels | yaml_labels
    if all_labels:
        task_runner.reconstruct_request(all_labels)

    xener_engine = get_xener_engine()
    try:
        xener_engine.initialize()
        app.state.xener_engine = xener_engine
        logger.info("Xener engine initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize Xener engine: {e}")
        app.state.xener_engine = None

    try:
        task_runner.start()
        logger.info("Task runner started successfully")
    except Exception as e:
        logger.error(f"Failed to start task runner: {e}")

    try:
        cleanup_service.start()
        logger.info("Cleanup service started successfully")
    except Exception as e:
        logger.error(f"Failed to start cleanup service: {e}")

    yield

    if app.state.xener_engine is not None:
        app.state.xener_engine.cleanup()
        logger.info("Xener engine cleanup completed")

    try:
        await cleanup_service.stop()
    except Exception as e:
        logger.error(f"Failed to stop cleanup service: {e}")

    task_runner.stop()

    await close_redis()
    await close_db()
    logger.info("Application shutdown")


ALLOWED_ORIGINS = [origin.strip() for origin in settings.allowed_origins.split(",") if origin.strip()]

app = FastAPI(
    title="Xener Web API",
    description="Xener Bioinformatics Algorithm Web Application",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None, redoc_url=None, openapi_url=None
)

# 添加限流中间件
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
app.add_exception_handler(ConcurrencyLimitExceeded, concurrency_limit_exceeded_handler)

# 添加超时中间件
app.add_middleware(TimeoutMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(files.router)
app.include_router(init.router)
app.include_router(config.router)
app.include_router(tasks.router)
app.include_router(results.router)
app.include_router(refine.router)
app.include_router(websocket.router)
app.include_router(kg.router)
app.include_router(auth.router)
app.include_router(public_file.router)

# ------------------------------------------------------------------------------
# 前端静态文件托管 (SPA 单页应用)
# ------------------------------------------------------------------------------
# 挂载前端构建产物到根路径
# html=True: 当找不到文件时返回 index.html（支持 Vue Router history 模式）
# StaticFiles 会在 API 路由之后匹配，所以 /api/* 不会被误匹配
if FRONTEND_DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST_DIR), html=True), name="static")
    logger.info(f"Frontend static files mounted from: {FRONTEND_DIST_DIR}")
    index_file = FRONTEND_DIST_DIR / "index.html"
    from fastapi.responses import JSONResponse, FileResponse
    @app.exception_handler(404)
    async def spa_fallback(request, exc):
        # API 404 让它正常返回 JSON 404，别污染前端
        if request.url.path.startswith("/api") or request.url.path.startswith("/ws"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        # 静态资源 404（比如 .js .css 真的丢了）也让它真 404，方便排错
        if "." in request.url.path.rsplit("/", 1)[-1]:
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        # 其余全部 SPA fallback
        return FileResponse(index_file)
else:
    logger.warning(f"Frontend dist directory not found: {FRONTEND_DIST_DIR}")
    logger.warning("Frontend will not be served. Run 'npm run build' in frontend directory.")


@app.get("/")
async def root():
    return {"message": "Xener Web API", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    # 必须用字符串导入路径 + reload=True，否则 reload 不生效
    # host/port 走 settings.backend_host/backend_port (.env 的 BACKEND_HOST/BACKEND_PORT)
    uvicorn.run("backend.main:app", host=BACKEND_HOST, port=BACKEND_PORT, reload=True)
