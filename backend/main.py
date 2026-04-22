import os
import logging
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from pydantic_settings import BaseSettings
from pydantic import Field

from backend.api.routes import files
from backend.api.routes import init
from backend.api.routes import config
from backend.api.routes import tasks
from backend.api.routes import results
from backend.api.routes import refine
from backend.api.routes import websocket
from backend.core.xener_engine import get_xener_engine
from backend.services.scheduler import task_runner

load_dotenv()


class Settings(BaseSettings):
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    FRONTEND_DIST_DIR: str = ""
    
    USER_DATA_DIR: str = ""
    TEMP_UPLOAD_PATH: str = ""
    MAX_FILE_SIZE: int = 1073741824

    MAX_QUEUE_LEN: int = 10
    MAX_TIME_LIMITS: int = 1800

    DEFAULT_CLUSTER_KEY: str = "leiden"
    XENER_CONFIG: str = ""

    class Config:
        env_file = ".env"
        extra = "allow"


settings = Settings()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

USER_DATA_DIR = Path(settings.USER_DATA_DIR)
FRONTEND_DIST_DIR = Path(settings.FRONTEND_DIST_DIR)
BACKEND_HOST = settings.BACKEND_HOST
BACKEND_PORT = settings.BACKEND_PORT
MAX_QUEUE_LEN = settings.MAX_QUEUE_LEN
MAX_TIME_LIMITS = settings.MAX_TIME_LIMITS
DEFAULT_CLUSTER_KEY = settings.DEFAULT_CLUSTER_KEY
MAX_FILE_SIZE = settings.MAX_FILE_SIZE


@asynccontextmanager
async def lifespan(app: FastAPI):
    USER_DATA_DIR.mkdir(exist_ok=True)
    logger.info(f"Application started, user_data directory: {USER_DATA_DIR}")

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

    yield

    if app.state.xener_engine is not None:
        app.state.xener_engine.cleanup()
        logger.info("Xener engine cleanup completed")

    task_runner.stop()
    logger.info("Application shutdown")


ALLOWED_ORIGINS = [origin.strip() for origin in settings.ALLOWED_ORIGINS.split(",") if origin.strip()]

app = FastAPI(
    title="Xener Web API",
    description="Xener Bioinformatics Algorithm Web Application",
    version="1.0.0",
    lifespan=lifespan
)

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
