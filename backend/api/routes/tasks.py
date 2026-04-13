import logging
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from backend.models.task import TaskSubmitRequest, TaskSubmitResponse
from backend.services.task_service import task_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["tasks"])


@router.post("/tasks")
async def create_task(request: TaskSubmitRequest) -> TaskSubmitResponse:
    try:
        logger.info(f"Creating task with label: {request.label}")

        result = task_service.create_task(request)

        if not result.get("success"):
            return TaskSubmitResponse(
                success=False,
                message=result.get("message", "任务创建失败")
            )

        return TaskSubmitResponse(
            success=True,
            task_id=result.get("task_id"),
            label=result.get("label"),
            status=result.get("status"),
            message=result.get("message", "任务创建成功"),
            data=result.get("data")
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"创建任务时发生错误: {e}")
        return TaskSubmitResponse(
            success=False,
            message=f"创建任务失败: {str(e)}"
        )
