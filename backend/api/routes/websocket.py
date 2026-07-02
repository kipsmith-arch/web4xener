import asyncio
import logging
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.core.config import settings
from backend.middleware.auth import authenticate_from_token
from backend.services.task_service import task_service
from backend.services.websocket_manager import connection_manager

logger = logging.getLogger(__name__)
router = APIRouter()


ALLOWED_ORIGINS = [
    origin.strip()
    for origin in settings.allowed_origins.split(",")
    if origin.strip()
]
AUTH_HANDSHAKE_TIMEOUT = 10.0


def is_valid_task_id(task_id) -> bool:
    """校验 task_id 防止路径遍历。

    空值 / 非字符串 / 含 `..` / `/` / `\\` 均视为非法。
    与 results.py / refine.py / tasks.py 的 get_task_workspace 保持一致。
    """
    if not task_id or not isinstance(task_id, str):
        return False
    if ".." in task_id or "/" in task_id or "\\" in task_id:
        return False
    return True


def is_origin_allowed(origin: Optional[str]) -> bool:
    """校验 Origin 是否在白名单内。空 Origin 拒绝（严格模式防 CSWSH）。"""
    if not origin:
        return False
    return origin in ALLOWED_ORIGINS


async def check_websocket_task_access(task_id: str, user) -> bool:
    """检查用户是否有权订阅 task_id 对应的任务状态推送。

    - 任务无 PG 记录（YAML-only 旧任务）→ 视为 public → 允许
    - 任务为 public → 任何登录用户允许
    - 任务为 private → 仅 owner / admin 允许
    """
    task = await task_service.get_task_by_label(task_id)
    if task is None:
        return True
    if task.visibility != "private":
        return True
    if user is None:
        return False
    return user.id == task.user_id or getattr(user, "is_admin", False)


@router.websocket("/ws/status")
async def websocket_status(websocket: WebSocket):
    # 1. Origin 校验（CSWSH 防御）— 必须在 accept 之前
    if not is_origin_allowed(websocket.headers.get("origin")):
        await websocket.close(code=1008, reason="Origin not allowed")
        return
    await websocket.accept()

    # 2. 鉴权握手 — 客户端首条消息必须是 {action:"auth", token:"<jwt>"}
    try:
        first = await asyncio.wait_for(
            websocket.receive_json(),
            timeout=AUTH_HANDSHAKE_TIMEOUT,
        )
    except (asyncio.TimeoutError, WebSocketDisconnect):
        return

    if not isinstance(first, dict) or first.get("action") != "auth":
        await websocket.close(code=1008, reason="Auth required")
        return

    user = await authenticate_from_token(first.get("token", ""))
    if user is None:
        await websocket.close(code=1008, reason="Auth failed")
        return

    await websocket.send_json({"type": "auth_result", "success": True})

    # 3. 订阅循环
    task_id = None
    try:
        while True:
            data = await websocket.receive_json()
            action = data.get('action')

            if action == 'subscribe':
                raw_tid = data.get('task_id')
                if not is_valid_task_id(raw_tid):
                    await websocket.send_json({
                        "type": "error",
                        "detail": "invalid task_id",
                    })
                    continue
                if not await check_websocket_task_access(raw_tid, user):
                    await websocket.send_json({
                        "type": "error",
                        "detail": "无权订阅此任务",
                    })
                    continue
                task_id = raw_tid
                await connection_manager.connect(websocket, task_id)
                from backend.services.scheduler import task_runner
                status = await task_runner.get_task_status_async(task_id)
                if status:
                    await websocket.send_json(status)

            elif action == 'unsubscribe':
                raw_tid = data.get('task_id')
                if is_valid_task_id(raw_tid):
                    if task_id == raw_tid:
                        task_id = None
                    await connection_manager.disconnect(websocket, raw_tid)

    except WebSocketDisconnect:
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
