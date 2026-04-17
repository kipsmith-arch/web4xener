from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import logging

from backend.services.websocket_manager import connection_manager

logger = logging.getLogger(__name__)
router = APIRouter()


@router.websocket("/ws/status")
async def websocket_status(websocket: WebSocket):
    """WebSocket端点用于实时任务状态推送"""

    await websocket.accept()

    task_id = None
    try:
        while True:
            # 接收客户端消息
            data = await websocket.receive_json()

            action = data.get('action')

            if action == 'subscribe':
                task_id = data.get('task_id')
                if task_id:
                    await connection_manager.connect(websocket, task_id)
                    # 立即发送当前状态
                    from backend.services.scheduler import task_runner
                    status = task_runner.get_task_status(task_id)
                    if status:
                        await websocket.send_json(status)

            elif action == 'unsubscribe':
                task_id = data.get('task_id')
                if task_id:
                    await connection_manager.disconnect(websocket, task_id)

    except WebSocketDisconnect:
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
