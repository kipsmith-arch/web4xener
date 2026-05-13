import logging
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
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
from backend.core.database import init_db, init_redis, close_db, close_redis, migrate_yaml_tasks_to_db
from backend.services.scheduler import task_runner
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

    await init_db()
    await init_redis()
    await migrate_yaml_tasks_to_db()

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
    lifespan=lifespan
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
    uvicorn.run(app, host=BACKEND_HOST, port=BACKEND_PORT)
