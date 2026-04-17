import pytest
import asyncio
import threading
import time
from unittest.mock import MagicMock, AsyncMock
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))

from backend.services.websocket_manager import ConnectionManager


class TestConnectionManager:
    """测试WebSocket连接管理器"""

    @pytest.fixture
    def manager(self):
        """创建干净的ConnectionManager实例"""
        return ConnectionManager()

    def test_connect_and_disconnect(self, manager):
        """测试连接和断开"""
        # 创建模拟的WebSocket
        mock_ws = MagicMock()
        mock_ws.accept = AsyncMock()
        mock_ws.close = AsyncMock()

        task_id = "test_task_1"

        # 连接 (使用 asyncio.run 同步运行)
        asyncio.run(manager.connect(mock_ws, task_id))
        mock_ws.accept.assert_called_once()
        assert manager.get_connection_count(task_id) == 1

        # 断开
        asyncio.run(manager.disconnect(mock_ws, task_id))
        assert manager.get_connection_count(task_id) == 0

    def test_broadcast_to_task(self, manager):
        """测试向任务的所有连接广播"""
        # 创建两个模拟的WebSocket
        ws1 = MagicMock()
        ws2 = MagicMock()
        ws1.accept = AsyncMock()
        ws2.accept = AsyncMock()
        ws1.send_json = AsyncMock()
        ws2.send_json = AsyncMock()

        task_id = "test_task_2"

        # 连接两个websocket
        asyncio.run(manager.connect(ws1, task_id))
        asyncio.run(manager.connect(ws2, task_id))

        # 广播消息
        message = {"status": "init", "task_id": task_id}
        asyncio.run(manager.broadcast_to_task(task_id, message))

        ws1.send_json.assert_called_once_with(message)
        ws2.send_json.assert_called_once_with(message)

    def test_multiple_connections_same_task(self, manager):
        """测试同一任务的多个连接"""
        task_id = "test_task_3"

        # 创建多个连接
        for i in range(3):
            ws = MagicMock()
            ws.accept = AsyncMock()
            asyncio.run(manager.connect(ws, task_id))

        assert manager.get_connection_count(task_id) == 3

    def test_cleanup_on_disconnect(self, manager):
        """测试断开时清理连接"""
        mock_ws = MagicMock()
        mock_ws.accept = AsyncMock()

        task_id = "test_task_4"

        asyncio.run(manager.connect(mock_ws, task_id))
        assert manager.get_connection_count(task_id) == 1

        asyncio.run(manager.disconnect(mock_ws, task_id))
        assert manager.get_connection_count(task_id) == 0

        # 确保task_id从connections中删除
        # 注意: 由于使用了锁，需要在async环境中检查
        # 这里我们通过 get_connection_count 返回0来验证

    def test_disconnect_nonexistent(self, manager):
        """测试断开不存在的连接不会出错"""
        mock_ws = MagicMock()
        mock_ws.accept = AsyncMock()

        # 这不应该抛出异常
        asyncio.run(manager.disconnect(mock_ws, "nonexistent_task"))

    def test_broadcast_to_nonexistent_task(self, manager):
        """测试向不存在的任务广播不会出错"""
        message = {"status": "test"}
        # 这不应该抛出异常
        asyncio.run(manager.broadcast_to_task("nonexistent_task", message))

    def test_connection_count_zero_for_nonexistent(self, manager):
        """测试获取不存在任务的连接数返回0"""
        assert manager.get_connection_count("nonexistent") == 0

    def test_broadcast_cleans_up_failed_connections(self, manager):
        """测试广播时清理失败的连接"""
        # 创建一个会抛出异常的websocket
        ws1 = MagicMock()
        ws2 = MagicMock()
        ws1.accept = AsyncMock()
        ws2.accept = AsyncMock()
        ws1.send_json = AsyncMock(side_effect=Exception("Connection closed"))
        ws2.send_json = AsyncMock()

        task_id = "test_task_5"

        asyncio.run(manager.connect(ws1, task_id))
        asyncio.run(manager.connect(ws2, task_id))

        assert manager.get_connection_count(task_id) == 2

        # 广播时ws1会失败并被清理
        message = {"status": "test"}
        asyncio.run(manager.broadcast_to_task(task_id, message))

        # ws1应该被清理，只剩ws2
        assert manager.get_connection_count(task_id) == 1
        ws2.send_json.assert_called_once_with(message)
