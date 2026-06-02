"""
超时中间件模块

为 API 请求提供超时控制，防止请求处理时间过长。
"""
import asyncio
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response, JSONResponse

from backend.core.config import settings

logger = logging.getLogger(__name__)


class TimeoutMiddleware(BaseHTTPMiddleware):
    """超时控制中间件"""

    def __init__(self, app, timeout_seconds: int = None):
        super().__init__(app)
        self.timeout_seconds = timeout_seconds or settings.api_timeout

    async def dispatch(self, request: Request, call_next) -> Response:
        """处理请求，如果超时则返回 504 Gateway Timeout"""
        try:
            response = await asyncio.wait_for(
                call_next(request),
                timeout=float(self.timeout_seconds)
            )
            return response
        except asyncio.TimeoutError:
            logger.warning(f"Request timeout after {self.timeout_seconds}s: {request.method} {request.url.path}")
            return JSONResponse(
                status_code=504,
                content={
                    "detail": "Gateway Timeout",
                    "message": f"请求处理超时（{self.timeout_seconds}秒），请稍后重试"
                },
                headers={
                    "Retry-After": str(int(self.timeout_seconds))
                }
            )


def get_timeout_seconds() -> int:
    """获取当前配置的超时秒数"""
    return settings.api_timeout
