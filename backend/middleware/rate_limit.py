"""
限流中间件模块

使用 slowapi 实现基于 IP 的请求频率限制和并发连接数限制。
"""
import asyncio
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from starlette.requests import Request
from starlette.responses import JSONResponse

from backend.core.config import settings

logger = logging.getLogger(__name__)

class _DevModeAwareLimiter(Limiter):
    """DEV_MODE 下自动跳过 @limiter.limit() 装饰器"""

    def limit(self, *args, **kwargs):
        if settings.dev_mode:
            return lambda f: f
        return super().limit(*args, **kwargs)


# 创建 Limiter 实例，使用客户端 IP 作为限流 key
limiter = _DevModeAwareLimiter(key_func=get_remote_address)

# Per-IP semaphores for concurrency control
_ip_semaphores: dict[str, asyncio.Semaphore] = defaultdict(
    lambda: asyncio.Semaphore(settings.api_concurrency)
)


def get_rate_limit_string() -> str:
    """获取当前配置的限流字符串"""
    return settings.api_rate_limit


def get_concurrency_limit() -> int:
    """获取当前配置的并发连接数限制"""
    return settings.api_concurrency


@asynccontextmanager
async def concurrency_limit(request: Request):
    """Async context manager to enforce per-IP concurrency limit.

    Usage:
        @router.get("/endpoint")
        async def endpoint(request: Request):
            async with concurrency_limit(request):
                # your logic here
                pass
    """
    if settings.dev_mode:
        yield
        return

    ip = get_remote_address(request)
    semaphore = _ip_semaphores[ip]

    if semaphore.locked():
        # Concurrency limit exceeded
        logger.warning(f"Concurrency limit exceeded for IP: {ip}")
        raise ConcurrencyLimitExceeded(request)

    async with semaphore:
        yield


class ConcurrencyLimitExceeded(Exception):
    """Exception raised when concurrency limit is exceeded."""

    def __init__(self, request: Request):
        self.request = request
        self.detail = "Too Many Requests"
        self.message = "并发连接数超出限制，请稍后重试"


async def concurrency_limit_exceeded_handler(request: Request, exc: ConcurrencyLimitExceeded):
    """处理并发超限的响应"""
    logger.warning(f"Concurrency limit exceeded for IP: {request.client.host}")
    return JSONResponse(
        status_code=429,
        content={
            "detail": exc.detail,
            "message": exc.message,
        },
        headers={
            "Retry-After": "60",
            "X-RateLimit-Limit": settings.api_rate_limit,
            "X-Concurrency-Limit": str(settings.api_concurrency),
        },
    )


async def rate_limit_exceeded_handler(request, exc: RateLimitExceeded):
    """处理限流超限的响应"""
    logger.warning(f"Rate limit exceeded for IP: {request.client.host}")
    return JSONResponse(
        status_code=429,
        content={"detail": "Too Many Requests", "message": "请求频率超出限制，请稍后重试"},
        headers={
            "Retry-After": "60",
            "X-RateLimit-Limit": settings.api_rate_limit,
        },
    )
