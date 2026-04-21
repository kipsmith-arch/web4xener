import os
import logging
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import yaml

from backend.models.task import TaskSubmitRequest, TaskSubmitResponse
from backend.services.task_service import task_service
from backend.services.scheduler import task_runner

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["tasks"])


class QueueStatusResponse(BaseModel):
    queue_size: int
    max_queue_size: int
    is_full: bool
    is_empty: bool
    executing_task: Optional[str]
    queue_tasks: List[str]


class TaskStatusResponse(BaseModel):
    task_id: str
    status: str
    progress: int
    total_steps: int
    progress_percent: int
    step_name: str
    display_text: str
    error_msg: str
    organ: str
    model_species: List[str]
    cluster_key: str


class TaskDetailResponse(BaseModel):
    task_id: str
    label: str
    submitTime: Optional[str] = None
    organ: str
    model_species: List[str]
    cluster_key: str
    status: str
    error_msg: str = ""


@router.post("/tasks")
async def create_task(request: TaskSubmitRequest) -> TaskSubmitResponse:
    try:
        logger.info(f"Creating task with label: {request.label}")

        result = task_service.create_task(request)

        if not result.get("success"):
            return TaskSubmitResponse(
                success=False,
                message=result.get("message", "Failed to create task")
            )

        return TaskSubmitResponse(
            success=True,
            task_id=result.get("task_id"),
            label=result.get("label"),
            status=result.get("status"),
            message=result.get("message", "Task created successfully"),
            data=result.get("data")
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating task: {e}")
        return TaskSubmitResponse(
            success=False,
            message=f"Failed to create task: {str(e)}"
        )


@router.get("/queue/status")
async def get_queue_status() -> QueueStatusResponse:
    try:
        status = task_runner.get_queue_status()
        return QueueStatusResponse(**status)
    except Exception as e:
        logger.error(f"Failed to get queue status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tasks/{task_id}/status")
async def get_task_status(task_id: str) -> TaskStatusResponse:
    try:
        status = task_runner.get_task_status(task_id)
        if status is None:
            raise HTTPException(status_code=404, detail="Task not found")
        return TaskStatusResponse(**status)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get task status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def get_task_workspace(task_id: str) -> Path:
    """Get task workspace path and verify task exists"""
    # Validate task_id format to prevent path traversal
    if not task_id or not isinstance(task_id, str):
        raise HTTPException(status_code=400, detail="Invalid task ID")
    if '..' in task_id or '/' in task_id or '\\' in task_id:
        raise HTTPException(status_code=400, detail="Invalid task ID")
    if not task_id.strip():
        raise HTTPException(status_code=400, detail="Invalid task ID")

    base_dir = Path(__file__).resolve().parent.parent.parent
    user_data_path = os.getenv('USER_DATA_PATH', '')
    if user_data_path:
        if Path(user_data_path).is_absolute():
            user_data_dir = Path(user_data_path)
        else:
            user_data_dir = base_dir / user_data_path
    else:
        user_data_dir = base_dir / "user_data"

    workspace = user_data_dir / task_id
    config_file = workspace / "data_info.yaml"

    if not config_file.exists():
        raise HTTPException(status_code=404, detail="Task not found")

    return workspace


@router.get("/tasks/{task_id}", response_model=TaskDetailResponse)
async def get_task_detail(task_id: str):
    """Get task details for result display"""
    try:
        workspace = get_task_workspace(task_id)
        config_file = workspace / "data_info.yaml"

        with open(config_file, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        # Get status
        status_info = task_runner.get_task_status(task_id)

        # Get submit time
        submit_time = config.get('submit_time') or config.get('created_at') or None

        return TaskDetailResponse(
            task_id=task_id,
            label=config.get('label', task_id),
            submitTime=submit_time,
            organ=config.get('organ', ''),
            model_species=config.get('model_species', []),
            cluster_key=config.get('cluster_key', 'leiden'),
            status=status_info.get('status', 'unknown') if status_info else 'unknown',
            error_msg=status_info.get('error_msg', '') if status_info else ''
        )
    except HTTPException:
        raise
    except yaml.YAMLError as e:
        logger.error(f"Failed to parse task config file: {e}")
        raise HTTPException(status_code=500, detail="Task config file format error")
    except Exception as e:
        logger.error(f"Failed to get task details: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tasks")
async def list_tasks():
    try:
        base_dir = Path(__file__).resolve().parent.parent
        user_data_path = os.getenv('USER_DATA_PATH', '')
        if user_data_path:
            if Path(user_data_path).is_absolute():
                user_data_dir = Path(user_data_path)
            else:
                user_data_dir = base_dir / user_data_path
        else:
            user_data_dir = base_dir / "user_data"

        if not user_data_dir.exists():
            user_data_dir.mkdir(parents=True, exist_ok=True)

        tasks = []
        if user_data_dir.exists():
            for item in user_data_dir.iterdir():
                if item.is_dir():
                    config_file = item / "data_info.yaml"
                    if config_file.exists():
                        try:
                            with open(config_file, 'r', encoding='utf-8') as f:
                                config = yaml.safe_load(f)
                                status_info = task_runner.get_task_status(item.name)
                                if status_info:
                                    tasks.append(status_info)
                        except Exception as e:
                            logger.warning(f"Failed to read config for {item.name}: {e}")

        return {"tasks": tasks, "total": len(tasks)}
    except Exception as e:
        logger.error(f"Failed to list tasks: {e}")
        raise HTTPException(status_code=500, detail=str(e))
