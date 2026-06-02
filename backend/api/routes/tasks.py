import logging
import asyncio
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import yaml

from backend.middleware.auth import get_current_user, require_auth, require_owner
from backend.models.task_schemas import TaskSubmitRequest, TaskSubmitResponse, VisibilityRequest
from backend.models.user import User
from backend.services.task_service import task_service
from backend.services.scheduler import task_runner
from backend.core.config import settings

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
async def create_task(
    request: TaskSubmitRequest,
    user: Optional[User] = Depends(get_current_user),
) -> TaskSubmitResponse:
    try:
        logger.info(f"Creating task with label: {request.label}")

        # 配额检查（含 YAML fallback 冷启动补偿）
        purged_oldest = False
        if user is None:
            public_count = await task_service.count_user_tasks(None)
            if public_count >= 10:
                oldest = await task_service.get_oldest_public_task()
                if oldest is None:
                    return TaskSubmitResponse(
                        success=False,
                        message="无法自动释放配额，请稍后重试"
                    )
                if isinstance(oldest, str):
                    # YAML-only 冷启动分支：仅删文件
                    if not await asyncio.to_thread(task_service.delete_task_workspace, oldest):
                        return TaskSubmitResponse(
                            success=False,
                            message="无法自动释放配额，请稍后重试"
                        )
                    logger.info(f"Purged oldest YAML-only task {oldest} for public user quota")
                else:
                    # PG 命中分支：删文件 + 标记 purged_at
                    if not await asyncio.to_thread(task_service.delete_task_workspace, oldest.label):
                        return TaskSubmitResponse(
                            success=False,
                            message="无法自动释放配额，请稍后重试"
                        )
                    if not await task_service.delete_task_record(oldest.label):
                        logger.warning(f"delete_task_record returned False for {oldest.label}")
                    logger.info(f"Purged oldest public task {oldest.label} for public user quota")
                # 二次确认：清理后验证配额已释放
                purged_oldest = True
                public_count = await task_service.count_user_tasks(None)
                if public_count >= 10:
                    logger.warning(f"Quota still full after cleanup: {public_count}")
                    return TaskSubmitResponse(
                        success=False,
                        message="无法自动释放配额，请稍后重试"
                    )
        else:
            user_count = await task_service.count_user_tasks(user.id)
            if user_count >= 10:
                return TaskSubmitResponse(
                    success=False,
                    message="任务数量已达上限（10个），请删除部分任务后再提交"
                )

        result = await task_service.create_task(request, user)

        if not result.get("success"):
            return TaskSubmitResponse(
                success=False,
                message=result.get("message", "Failed to create task")
            )

        # 双写策略：同步 YAML 写入成功后，异步写入 PostgreSQL
        # effective_user_id/visibility 由 create_task 内部计算并返回
        await task_service.create_task_record(
            label=result.get("label"),
            user_id=result.get("effective_user_id"),
            visibility=result.get("effective_visibility"),
            request=request,
        )

        # 缓存失效：新任务创建后刷新缓存
        if user is None:
            await task_service.invalidate_cache("task_list:public")
        else:
            await task_service.invalidate_cache(
                "task_list:public", f"task_list:user:{user.id}"
            )

        return TaskSubmitResponse(
            success=True,
            task_id=result.get("task_id"),
            label=result.get("label"),
            status=result.get("status"),
            message="旧任务已自动清理，新任务提交成功" if purged_oldest else result.get("message", "Task created successfully"),
            data=result.get("data"),
            purged_oldest=purged_oldest
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating task: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create task: {str(e)}"
        )


@router.patch("/tasks/{task_id}/visibility")
async def update_task_visibility(
    task_id: str,
    body: VisibilityRequest,
    user: Optional[User] = Depends(get_current_user),
):
    """切换任务可见性 — 需要登录 + 所有权验证。"""
    try:
        require_auth(user)

        task = await task_service.get_task_by_label(task_id)

        # 未命中 PG + YAML 工作区存在 → 自动创建 PG 记录（旧任务降级）
        if task is None:
            if '..' in task_id or '/' in task_id or '\\' in task_id:
                raise HTTPException(status_code=400, detail="Invalid task ID")
            user_data_dir = settings.get_user_data_dir()
            config_file = user_data_dir / task_id / "data_info.yaml"
            if config_file.exists():
                await task_service.create_task_record(
                    label=task_id,
                    user_id=None,
                    visibility="public",
                    request=None,
                )
                task = await task_service.get_task_by_label(task_id)

        require_owner(task, user)

        updated = await task_service.update_visibility(task_id, body.visibility)
        if not updated:
            raise HTTPException(status_code=404, detail="任务不存在")

        # 缓存失效：可见性切换影响 public + owner 缓存
        if task and task.user_id:
            await task_service.invalidate_cache(
                "task_list:public", f"task_list:user:{task.user_id}"
            )
        else:
            await task_service.invalidate_cache("task_list:public")

        return {
            "success": True,
            "data": {
                "label": task_id,
                "visibility": body.visibility,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update visibility: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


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
        status = await task_runner.get_task_status_async(task_id)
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

    user_data_dir = settings.get_user_data_dir()
    workspace = user_data_dir / task_id
    config_file = workspace / "data_info.yaml"

    if not config_file.exists():
        raise HTTPException(status_code=404, detail="Task not found")

    return workspace


@router.get("/tasks/{task_id}", response_model=TaskDetailResponse)
async def get_task_detail(
    task_id: str,
    user: Optional[User] = Depends(get_current_user),
):
    """获取任务详情（含可见性校验）。

    - public 任务：任何用户可查看
    - private 任务：仅所有者和管理员可查看（对无权限用户返回 404，不暴露任务存在）
    - 无 PG 记录（YAML-only 旧任务）：视为 public（向后兼容）
    """
    try:
        # 可见性校验：PG 记录的 private 任务仅限所有者/admin
        task_record = await task_service.get_task_by_label(task_id)
        if task_record is not None:
            is_owner = user is not None and task_record.user_id == user.id
            is_admin = user is not None and user.is_admin
            is_public = task_record.visibility != 'private'
            if not is_public and not is_owner and not is_admin:
                # 返回 404 而非 403，避免暴露任务存在
                raise HTTPException(status_code=404, detail="Task not found")

        workspace = get_task_workspace(task_id)
        config_file = workspace / "data_info.yaml"

        with open(config_file, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        # Get status
        status_info = await task_runner.get_task_status_async(task_id)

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
async def list_tasks(
    user: Optional[User] = Depends(get_current_user),
):
    """按用户角色返回任务列表 — 含 PG 角色过滤、Redis 缓存、YAML fallback。

    - 公共账户：仅 public 任务（排除 purged）
    - 登录用户：public + 自己的 private
    - 管理员：全部任务 + owner_email
    """
    try:
        result = await task_service.list_tasks(user)
        return result
    except Exception as e:
        logger.error(f"Failed to list tasks: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")
