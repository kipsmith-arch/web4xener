import yaml
import shutil
import logging
from pathlib import Path
from typing import Any, Dict, Optional
from datetime import datetime, timezone

from sqlalchemy import select

from backend.core.config import settings
from backend.core import database as db_module
from backend.models.task import Task
from backend.models.task_schemas import TaskSubmitRequest, TaskInfo
from backend.models.user import User
from backend.services.scheduler import task_runner

logger = logging.getLogger(__name__)


class TaskService:
    def __init__(self):
        pass  # 目录初始化移至 create_task 中

    def _get_fasta_filename(self, original_name: str, label: str) -> str:
        ext = original_name.split('.')[-1].lower() if '.' in original_name else 'fa'
        return f"{label}.{ext}"

    def _validate_temp_path(self, temp_path: str) -> bool:
        try:
            path = Path(temp_path).resolve()
            temp_dir = settings.get_temp_upload_path()
            temp_dir_resolved = temp_dir.resolve()
            return str(path).startswith(str(temp_dir_resolved)) and path.exists()
        except Exception:
            return False

    def _validate_label(self, label: str) -> tuple[bool, str]:
        try:
            if not label or not label.strip():
                return False, "标签不能为空"

            label = label.strip()

            if not label.replace("_", "").replace("-", "").isalnum():
                return False, "标签只能包含字母、数字、下划线和连字符"

            if len(label) > 255:
                return False, "标签长度不能超过255个字符"

            user_data_dir = settings.get_user_data_dir()
            workspace_path = user_data_dir / label

            if not workspace_path.is_relative_to(user_data_dir):
                return False, "标签包含无效字符"

            if workspace_path.exists():
                return False, "标签已存在"

            return True, ""
        except Exception as e:
            logger.error(f"验证标签失败: {e}")
            return False, "验证失败"

    def create_task(
        self,
        request: TaskSubmitRequest,
        user: Optional[User] = None,
    ) -> Dict[str, Any]:
        try:
            label = request.label.strip()

            valid, error_msg = self._validate_label(label)
            if not valid:
                return {
                    "success": False,
                    "message": error_msg
                }

            if not self._validate_temp_path(request.h5ad_temp_path):
                return {
                    "success": False,
                    "message": "无效的h5ad文件路径"
                }

            if not self._validate_temp_path(request.fasta_temp_path):
                return {
                    "success": False,
                    "message": "无效的fasta文件路径"
                }

            # 计算有效 user_id 和 visibility
            if user is not None:
                effective_user_id = user.id
                effective_visibility = request.visibility if request.visibility is not None else 'private'
            else:
                effective_user_id = None
                effective_visibility = 'public'

            user_data_dir = settings.get_user_data_dir()
            workspace_path = user_data_dir / label
            workspace_path.mkdir(parents=True, exist_ok=True)

            output_dir = workspace_path / "output"
            output_dir.mkdir(parents=True, exist_ok=True)

            h5ad_filename = f"{label}.h5ad"
            h5ad_dest = workspace_path / h5ad_filename

            fasta_filename = self._get_fasta_filename(request.fasta_original_name, label)
            fasta_dest = workspace_path / fasta_filename

            h5ad_temp = Path(request.h5ad_temp_path).resolve()
            fasta_temp = Path(request.fasta_temp_path).resolve()

            shutil.copy2(h5ad_temp, h5ad_dest)
            logger.info(f"Copied h5ad from {h5ad_temp} to {h5ad_dest}")

            # 备份原始h5ad文件为 {task_id}_raw.h5ad
            raw_h5ad_dest = workspace_path / f"{label}_raw.h5ad"
            shutil.copy2(h5ad_dest, raw_h5ad_dest)
            logger.info(f"Backed up raw h5ad to {raw_h5ad_dest}")

            shutil.copy2(fasta_temp, fasta_dest)
            logger.info(f"Copied fasta from {fasta_temp} to {fasta_dest}")

            try:
                if h5ad_temp.exists():
                    h5ad_temp.unlink()
                    logger.info(f"Cleaned up temp file: {h5ad_temp}")
                if fasta_temp.exists():
                    fasta_temp.unlink()
                    logger.info(f"Cleaned up temp file: {fasta_temp}")
            except Exception as e:
                logger.warning(f"Failed to cleanup temp files: {e}")

            task_info = TaskInfo(
                label=label,
                organ=request.organ,
                model_species=request.model_species,
                cluster_key=request.cluster_key,
                non_model_fasta=f"{label}/{fasta_filename}",
                non_model_h5ad=f"{label}/{h5ad_filename}",
                outdir=f"{label}/output",
                status="queued",
                error_msg="",
                submit_time=datetime.now(timezone.utc).isoformat(),
                user_id=effective_user_id,
                visibility=effective_visibility,
            )

            config_path = workspace_path / "data_info.yaml"
            with open(config_path, 'w', encoding='utf-8') as f:
                yaml.dump(
                    task_info.model_dump(exclude={'user_id', 'visibility'}),
                    f,
                    default_flow_style=False,
                    allow_unicode=True
                )
            logger.info(f"Created config file: {config_path}")

            success, queue_msg = task_runner.enqueue(label)
            if not success:
                logger.warning(f"Task {label} created but failed to enqueue: {queue_msg}")

            return {
                "success": True,
                "task_id": label,
                "label": label,
                "status": "queued",
                "message": "任务创建成功",
                "data": {
                    "label": label,
                    "organ": request.organ,
                    "status": "queued"
                },
                "effective_user_id": effective_user_id,
                "effective_visibility": effective_visibility,
            }

        except Exception as e:
            logger.error(f"创建任务失败: {e}")
            return {
                "success": False,
                "message": f"创建任务失败: {str(e)}"
            }


    async def create_task_record(
        self,
        label: str,
        user_id: Optional[int],
        visibility: str,
        request: Optional[TaskSubmitRequest] = None,
    ) -> None:
        """异步写入 PostgreSQL tasks 表（幂等）。"""
        async with db_module.AsyncSessionLocal() as db:
            result = await db.execute(select(Task).where(Task.label == label))
            if result.scalar_one_or_none() is not None:
                logger.info(f"Task record for {label} already exists, skipping")
                return

            if request is not None:
                fasta_filename = self._get_fasta_filename(request.fasta_original_name, label)
                task = Task(
                    label=label,
                    user_id=user_id,
                    visibility=visibility,
                    organ=request.organ,
                    model_species=request.model_species,
                    cluster_key=request.cluster_key,
                    status="queued",
                    submit_time=datetime.now(timezone.utc),
                    outdir=f"{label}/output",
                    non_model_fasta=f"{label}/{fasta_filename}",
                    non_model_h5ad=f"{label}/{label}.h5ad",
                )
            else:
                # 降级路径：仅填充基本字段，其余留空或使用 ORM 默认值
                task = Task(
                    label=label,
                    user_id=user_id,
                    visibility=visibility,
                    status="queued",
                    submit_time=datetime.now(timezone.utc),
                )

            db.add(task)
            await db.commit()

    async def get_task_by_label(self, label: str) -> Optional[Task]:
        """按 label 查询 PostgreSQL tasks 表，未命中返回 None。"""
        async with db_module.AsyncSessionLocal() as db:
            result = await db.execute(select(Task).where(Task.label == label))
            return result.scalar_one_or_none()

    async def update_visibility(self, label: str, visibility: str) -> bool:
        """更新 PostgreSQL tasks 表中 label 匹配的记录的 visibility 字段。"""
        async with db_module.AsyncSessionLocal() as db:
            result = await db.execute(select(Task).where(Task.label == label))
            task = result.scalar_one_or_none()
            if task is None:
                return False
            task.visibility = visibility
            await db.commit()
            return True


task_service = TaskService()
