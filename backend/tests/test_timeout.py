"""
超时中间件测试

测试超时控制功能:
- 超时中间件行为
- 504 响应码
- Retry-After 响应头
"""
import pytest
import asyncio
from unittest.mock import MagicMock, AsyncMock

from backend.core.config import settings
from backend.middleware.timeout import (
    TimeoutMiddleware,
    get_timeout_seconds
)


class TestTimeoutConfig:
    """测试超时配置"""

    def test_api_timeout_default(self):
        """测试默认超时秒数"""
        assert settings.api_timeout == 30

    def test_get_timeout_seconds(self):
        """测试获取超时秒数"""
        timeout = get_timeout_seconds()
        assert timeout == 30


class TestTimeoutMiddleware:
    """测试超时中间件"""

    def test_timeout_middleware_init(self):
        """测试中间件初始化"""
        from fastapi import FastAPI
        app = FastAPI()
        middleware = TimeoutMiddleware(app)

        assert middleware.timeout_seconds == 30

    def test_timeout_middleware_custom_timeout(self):
        """测试自定义超时时间"""
        from fastapi import FastAPI
        app = FastAPI()
        middleware = TimeoutMiddleware(app, timeout_seconds=60)

        assert middleware.timeout_seconds == 60

    def test_timeout_middleware_from_settings(self):
        """测试中间件使用 settings 中的超时值"""
        from fastapi import FastAPI
        app = FastAPI()
        middleware = TimeoutMiddleware(app)

        assert middleware.timeout_seconds == settings.api_timeout


class TestTimeoutMiddlewareDispatch:
    """测试超时中间件的分发逻辑"""

    def test_dispatch_sync_call_next_no_timeout(self):
        """测试同步 call_next 正常完成"""
        from fastapi import FastAPI
        from starlette.responses import JSONResponse

        app = FastAPI()
        middleware = TimeoutMiddleware(app)

        async def mock_call_next(request):
            return JSONResponse(content={"status": "ok"})

        mock_request = MagicMock()

        # 运行事件循环
        result = asyncio.get_event_loop().run_until_complete(
            middleware.dispatch(mock_request, mock_call_next)
        )

        assert result.status_code == 200

    def test_dispatch_slow_call_next_times_out(self):
        """测试慢速 call_next 超时"""
        from fastapi import FastAPI
        from starlette.responses import JSONResponse

        app = FastAPI()
        # 设置一个很短的超时时间来快速测试
        middleware = TimeoutMiddleware(app, timeout_seconds=0.01)

        async def mock_call_next(request):
            await asyncio.sleep(10)  # 模拟长时间运行
            return JSONResponse(content={"status": "ok"})

        mock_request = MagicMock()

        result = asyncio.get_event_loop().run_until_complete(
            middleware.dispatch(mock_request, mock_call_next)
        )

        assert result.status_code == 504
        assert "retry-after" in result.headers

    def test_timeout_response_contains_retry_after(self):
        """测试超时响应包含 Retry-After 头"""
        from fastapi import FastAPI

        app = FastAPI()
        middleware = TimeoutMiddleware(app, timeout_seconds=1)

        async def mock_call_next(request):
            await asyncio.sleep(10)
            return JSONResponse(content={"status": "ok"})

        mock_request = MagicMock()

        result = asyncio.get_event_loop().run_until_complete(
            middleware.dispatch(mock_request, mock_call_next)
        )

        retry_after = result.headers.get("retry-after")
        assert retry_after is not None
        # Retry-After 应该是正整数
        assert int(retry_after) > 0
