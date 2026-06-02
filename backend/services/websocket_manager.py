from typing import Dict, Set
from fastapi import WebSocket
import asyncio
import logging

logger = logging.getLogger(__name__)


class ConnectionManager:
    """WebSocket连接管理器"""

    def __init__(self):
        # task_id -> Set[WebSocket]
        self._connections: Dict[str, Set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, task_id: str):
        """注册WebSocket连接到任务"""
        async with self._lock:
            if task_id not in self._connections:
                self._connections[task_id] = set()
            self._connections[task_id].add(websocket)
        logger.info(f"WebSocket connected for task {task_id}")

    async def disconnect(self, websocket: WebSocket, task_id: str):
        """断开WebSocket连接"""
        async with self._lock:
            if task_id in self._connections:
                self._connections[task_id].discard(websocket)
                if not self._connections[task_id]:
                    del self._connections[task_id]
        logger.info(f"WebSocket disconnected for task {task_id}")

    async def broadcast_to_task(self, task_id: str, message: dict):
        """向指定任务的所有连接广播消息"""
        failed_connections = []
        async with self._lock:
            connections = self._connections.get(task_id, set()).copy()

        for connection in connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.warning(f"Failed to send to WebSocket: {e}")
                failed_connections.append(connection)

        for connection in failed_connections:
            await self.disconnect(connection, task_id)

    def get_connection_count(self, task_id: str) -> int:
        """获取指定任务的连接数"""
        return len(self._connections.get(task_id, set()))


# 全局单例
connection_manager = ConnectionManager()
