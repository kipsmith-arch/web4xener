import asyncio
import json
import os
import yaml
import shutil
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Union
from datetime import datetime, timezone

from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import IntegrityError

from backend.core.config import settings
from backend.core import database as db_module
from backend.models.task import Task
from backend.models.task_schemas import TaskSubmitRequest, TaskInfo
from backend.models.user import User
from backend.services.scheduler import task_runner

logger = logging.getLogger(__name__)


class TaskService:
    def __init__(self):
        self._migration_task: Optional[asyncio.Task] = None  # YAML 迁移去重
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

    async def create_task(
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
            await asyncio.to_thread(workspace_path.mkdir, parents=True, exist_ok=True)

            output_dir = workspace_path / "output"
            await asyncio.to_thread(output_dir.mkdir, parents=True, exist_ok=True)

            h5ad_filename = f"{label}.h5ad"
            h5ad_dest = workspace_path / h5ad_filename

            fasta_filename = self._get_fasta_filename(request.fasta_original_name, label)
            fasta_dest = workspace_path / fasta_filename

            h5ad_temp = Path(request.h5ad_temp_path).resolve()
            fasta_temp = Path(request.fasta_temp_path).resolve()

            await asyncio.to_thread(shutil.copy2, h5ad_temp, h5ad_dest)
            logger.info(f"Copied h5ad from {h5ad_temp} to {h5ad_dest}")

            # 备份原始h5ad文件为 {task_id}_raw.h5ad
            raw_h5ad_dest = workspace_path / f"{label}_raw.h5ad"
            await asyncio.to_thread(shutil.copy2, h5ad_dest, raw_h5ad_dest)
            logger.info(f"Backed up raw h5ad to {raw_h5ad_dest}")

            await asyncio.to_thread(shutil.copy2, fasta_temp, fasta_dest)
            logger.info(f"Copied fasta from {fasta_temp} to {fasta_dest}")

            try:
                if h5ad_temp.exists():
                    await asyncio.to_thread(h5ad_temp.unlink)
                    logger.info(f"Cleaned up temp file: {h5ad_temp}")
                if fasta_temp.exists():
                    await asyncio.to_thread(fasta_temp.unlink)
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
            await asyncio.to_thread(
                lambda: yaml.dump(
                    task_info.model_dump(exclude={'user_id', 'visibility'}),
                    open(config_path, 'w', encoding='utf-8'),
                    default_flow_style=False,
                    allow_unicode=True
                )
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
                    submit_time=datetime.now(timezone.utc).replace(tzinfo=None),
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
                    submit_time=datetime.now(timezone.utc).replace(tzinfo=None),
                )

            db.add(task)
            try:
                await db.commit()
            except IntegrityError:
                try:
                    await db.rollback()
                except Exception:
                    logger.warning(f"rollback failed after IntegrityError for {label}")
                logger.info(f"Task record for {label} already exists, skipping")
            except Exception:
                await db.rollback()
                logger.error(f"Unexpected DB error creating task record for {label}")
                raise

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

    async def count_user_tasks(self, user_id: Optional[int]) -> int:
        """统计用户的有效任务数（排除已 purged）。
        user_id=None=公共账户(user_id IS NULL AND visibility='public')；
        否则=个人/管理员(user_id == user_id)。含 YAML fallback 冷启动补偿。
        """
        async with db_module.AsyncSessionLocal() as db:
            if user_id is None:
                result = await db.execute(
                    select(func.count(Task.id)).where(
                        Task.user_id.is_(None),
                        Task.visibility == 'public',
                        Task.purged_at.is_(None),
                    )
                )
                pg_count = result.scalar() or 0

                # 搜集所有活跃 PG label 以排除出 YAML fallback
                label_result = await db.execute(
                    select(Task.label).where(Task.purged_at.is_(None))
                )
                pg_labels = {row[0] for row in label_result.fetchall()}
            else:
                result = await db.execute(
                    select(func.count(Task.id)).where(
                        Task.user_id == user_id,
                        Task.purged_at.is_(None),
                    )
                )
                pg_count = result.scalar() or 0
                # 个人用户无需 YAML fallback（pre-12.5 任务无 user_id 字段）
                return pg_count

        # 冷启动补偿：仅统计无 PG 记录的 YAML-only 目录（pre-12.5 任务）
        # 避免将已有 PG 记录（含个人任务）重复计入 public 配额
        user_data_dir = settings.get_user_data_dir()
        yaml_only_count = 0
        if user_data_dir.exists():
            for item in user_data_dir.iterdir():
                if not item.is_dir():
                    continue
                if item.name in pg_labels:
                    continue  # 已有 PG 记录，不计入
                config_path = item / "data_info.yaml"
                if not config_path.exists():
                    continue
                yaml_only_count += 1
        return pg_count + yaml_only_count

    async def get_oldest_public_task(self) -> Optional[Union[Task, str]]:
        """获取最早提交的未清理 public 任务。
        返回 Task（PG 命中）、str label（YAML-only）、None（无可删任务）。
        """
        async with db_module.AsyncSessionLocal() as db:
            result = await db.execute(
                select(Task).where(
                    Task.user_id.is_(None),
                    Task.visibility == 'public',
                    Task.purged_at.is_(None),
                    Task.status != 'running',
                ).order_by(Task.submit_time.asc()).limit(1)
            )
            task = result.scalar_one_or_none()

        if task is not None:
            return task

        # YAML-only 冷启动回退：仅考虑无 PG 记录的目录
        user_data_dir = settings.get_user_data_dir()
        oldest_label = None
        oldest_time = None
        if user_data_dir.exists():
            # 查询 PG 已有全部 unpurged 标签，避免选中个人任务目录
            async with db_module.AsyncSessionLocal() as db:
                pg_result = await db.execute(
                    select(Task.label).where(Task.purged_at.is_(None))
                )
                pg_labels = {row[0] for row in pg_result.fetchall()}

            for item in user_data_dir.iterdir():
                if not item.is_dir():
                    continue
                if item.name in pg_labels:
                    continue  # 已有 PG 记录，跳过
                config_path = item / "data_info.yaml"
                if not config_path.exists():
                    continue
                try:
                    with open(config_path, 'r', encoding='utf-8') as f:
                        cfg = yaml.safe_load(f)
                    submit_time_str = cfg.get('submit_time')
                    if submit_time_str:
                        try:
                            submit_time = datetime.fromisoformat(submit_time_str)
                            if oldest_time is None or submit_time < oldest_time:
                                oldest_time = submit_time
                                oldest_label = item.name
                        except (ValueError, TypeError):
                            continue
                except Exception:
                    continue

        return oldest_label

    async def delete_task_record(self, label: str) -> bool:
        """软删除 tasks 表记录（设置 purged_at，与 12.7 CleanupService 一致）。"""
        if not label:
            return False
        async with db_module.AsyncSessionLocal() as db:
            result = await db.execute(select(Task).where(Task.label == label))
            task = result.scalar_one_or_none()
            if task is None:
                return False
            task.purged_at = datetime.now(timezone.utc)
            await db.commit()

            # 缓存失效：清除 public 列表和 owner 的个人缓存
            cache_keys = ["task_list:public"]
            if task.user_id is not None:
                cache_keys.append(f"task_list:user:{task.user_id}")
            await self.invalidate_cache(*cache_keys)

            return True

    def delete_task_workspace(self, label: str) -> bool:
        """删除工作区目录（幂等，含路径穿越防护）。"""
        if not label:
            logger.error("Empty label rejected in delete_task_workspace")
            return False
        user_data = settings.get_user_data_dir()
        workspace = user_data / label
        try:
            resolved = workspace.resolve()
            user_data_resolved = user_data.resolve()
            # 追加 os.sep 防止 sibling 目录名误匹配（Windows 用 normcase 处理大小写）
            user_data_str = str(user_data_resolved) + os.sep
            if not os.path.normcase(str(resolved)).startswith(os.path.normcase(user_data_str)):
                logger.error(f"Path traversal detected for label {label}")
                return False
        except (ValueError, OSError) as e:
            logger.error(f"Path resolution failed for {label}: {e}")
            return False
        if not workspace.exists():
            return False
        shutil.rmtree(workspace)
        logger.info(f"Deleted workspace for task {label}")
        return True


    # ------------------------------------------------------------------
    # Story 12.14: list_tasks — 按角色过滤 + Redis 缓存 + YAML fallback
    # ------------------------------------------------------------------

    async def list_tasks(self, user: Optional[User]) -> dict:
        """按用户角色查询任务列表。

        1. Redis 缓存（管理员不缓存）→ 命中直接返回
        2. PostgreSQL 角色过滤查询
        3. YAML fallback（补充无 PG 记录的历史任务）
        4. 合并 + 排序（public 在前，submit_time 降序）
        5. 合并 task_runner 实时状态
        6. 写回 Redis 缓存
        """
        # 1. Redis 缓存（管理员不缓存）
        cache_key = None
        if not (user and user.is_admin):
            cache_key = self._get_cache_key(user)
            cached = await self._get_cached_tasks(cache_key)
            if cached is not None:
                return {"tasks": cached, "total": len(cached)}

        # 2. PostgreSQL 查询（角色过滤）
        async with db_module.AsyncSessionLocal() as db:
            stmt = select(Task).where(Task.purged_at.is_(None))

            if user is None:
                stmt = stmt.where(
                    or_(Task.visibility == 'public', Task.visibility.is_(None))
                )
            elif user.is_admin:
                stmt = stmt.outerjoin(
                    User, Task.user_id == User.id
                ).add_columns(User.email.label('owner_email'))
            else:
                stmt = stmt.where(
                    or_(Task.visibility == 'public', Task.visibility.is_(None), Task.user_id == user.id)
                )

            stmt = stmt.order_by(
                case((Task.visibility == 'private', 1), else_=0),
                Task.submit_time.desc(),
            )

            result = await db.execute(stmt)

            if user and user.is_admin:
                # admin 路径使用了 add_columns → Row(Task, email)
                rows = result.all()
                pg_tasks = []
                for row in rows:
                    d = self._task_to_dict(row.Task)
                    d['owner_email'] = row.owner_email
                    pg_tasks.append(d)
            else:
                pg_tasks = [self._task_to_dict(t) for t in result.scalars().all()]

        # 3. YAML fallback（仅补充无 PG 记录的历史任务）
        pg_labels = {t['task_id'] for t in pg_tasks}
        yaml_tasks = await self._yaml_fallback(pg_labels)

        # 4. 合并 + 排序
        all_tasks = pg_tasks + yaml_tasks
        all_tasks.sort(key=self._task_sort_key)

        # 5. 合并 task_runner 实时状态
        all_tasks = await self._merge_realtime_status(all_tasks)

        # 6. 写回 Redis 缓存
        if not (user and user.is_admin):
            await self._set_cache(cache_key, all_tasks)

        return {"tasks": all_tasks, "total": len(all_tasks)}

    # ------------------------------------------------------------------
    # Task → dict 转换
    # ------------------------------------------------------------------

    @staticmethod
    def _task_to_dict(task: Task) -> dict:
        """将 Task ORM 对象转换为前端兼容的响应 dict（snake_case）。"""
        submit_time = task.submit_time
        if isinstance(submit_time, datetime):
            submit_time = submit_time.isoformat()

        return {
            'task_id': task.label,
            'label': task.label,
            'submitTime': submit_time,
            'organ': task.organ or '',
            'model_species': task.model_species if task.model_species else [],
            'cluster_key': task.cluster_key or 'leiden',
            'status': task.status or 'unknown',
            'error_msg': task.error_msg or '',
            'visibility': task.visibility or 'public',
            'user_id': task.user_id,
            'owner_email': None,
            'progress_percent': 0,
            'display_text': '',
            'step_name': '',
        }

    # ------------------------------------------------------------------
    # YAML fallback
    # ------------------------------------------------------------------

    async def _yaml_fallback(self, pg_labels: set) -> List[dict]:
        """扫描 YAML-only 任务目录（无 PG 记录），构造与 PG 一致的响应 dict。

        对首次命中的 fallback 任务异步触发幂等全量迁移到 PG（安全网）。
        main.py:54 启动时已执行全量迁移，此路径仅覆盖边缘场景。
        """
        user_data_dir = settings.get_user_data_dir()
        yaml_tasks = []
        if not user_data_dir.exists():
            return yaml_tasks

        for item in user_data_dir.iterdir():
            if not item.is_dir():
                continue
            if item.name in pg_labels:
                continue
            config_path = item / "data_info.yaml"
            if not config_path.exists():
                continue
            try:
                with open(config_path, 'r', encoding='utf-8') as f:
                    config = yaml.safe_load(f) or {}
            except Exception as e:
                logger.warning(f"Failed to read YAML config for {item.name}: {e}")
                continue

            if not isinstance(config, dict):
                logger.warning("YAML config for %s is not a dict — skipping", item.name)
                continue

            submit_time = config.get('submit_time')
            if isinstance(submit_time, datetime):
                submit_time = submit_time.isoformat()

            species = config.get('model_species', [])
            if not isinstance(species, list):
                species = []

            task = {
                'task_id': item.name,
                'label': item.name,
                'submitTime': submit_time if submit_time else None,
                'organ': config.get('organ', ''),
                'model_species': species,
                'cluster_key': config.get('cluster_key', 'leiden'),
                'status': config.get('status', 'unknown'),
                'error_msg': config.get('error_msg', ''),
                'visibility': 'public',
                'user_id': None,
                'owner_email': None,
                'progress_percent': 0,
                'display_text': '',
                'step_name': '',
            }
            yaml_tasks.append(task)

        # 异步触发迁移（安全网 — 去重保护）
        if yaml_tasks and (self._migration_task is None or self._migration_task.done()):
            self._migration_task = asyncio.create_task(
                db_module.migrate_yaml_tasks_to_db()
            )

        return yaml_tasks

    # ------------------------------------------------------------------
    # 排序
    # ------------------------------------------------------------------

    @staticmethod
    def _task_sort_key(t: dict) -> tuple:
        """排序键：public 在前（vis=0），private 在后（vis=1）；同组按 submit_time 降序。"""
        vis = 1 if t.get('visibility') == 'private' else 0
        st = t.get('submitTime')
        ts = 0.0
        if st:
            try:
                ts = datetime.fromisoformat(st.replace('Z', '+00:00')).timestamp()
            except (ValueError, TypeError):
                ts = 0.0
        return (vis, -ts)

    # ------------------------------------------------------------------
    # task_runner 实时状态合并
    # ------------------------------------------------------------------

    async def _merge_realtime_status(self, tasks: List[dict]) -> List[dict]:
        """合并 task_runner 实时状态到任务列表（asyncio.gather 并发）。"""
        async def _update_one(t: dict) -> dict:
            task_id = t.get('task_id') or t.get('label')
            if not task_id:
                return t
            try:
                status_info = await task_runner.get_task_status_async(task_id)
                if status_info:
                    t['status'] = status_info.get('status', t.get('status', 'unknown'))
                    t['progress_percent'] = status_info.get('progress_percent', 0)
                    t['display_text'] = status_info.get('display_text', '')
                    t['step_name'] = status_info.get('step_name', '')
            except Exception as e:
                logger.debug(f"Failed to get status for task {task_id}: {e}")
            return t

        return await asyncio.gather(*[_update_one(t) for t in tasks], return_exceptions=True)

    # ------------------------------------------------------------------
    # Redis 缓存辅助方法
    # ------------------------------------------------------------------

    @staticmethod
    def _get_cache_key(user: Optional[User]) -> str:
        if user is None:
            return "task_list:public"
        return f"task_list:user:{user.id}"

    @staticmethod
    async def _get_cached_tasks(key: str) -> Optional[list]:
        """读取 Redis 缓存。Redis 不可用时返回 None（静默降级）。"""
        r = db_module.get_redis()
        if r is None:
            return None
        try:
            data = await asyncio.wait_for(r.get(key), timeout=1.0)
            if data:
                return json.loads(data)
        except (asyncio.TimeoutError, Exception) as e:
            logger.debug("Redis _get_cached_tasks(%s) failed: %s", key, e)
        return None

    @staticmethod
    async def _set_cache(key: str, tasks: list):
        """写入 Redis 缓存（TTL 60s）。异常静默降级。"""
        r = db_module.get_redis()
        if r is None:
            return
        try:
            await asyncio.wait_for(
                r.setex(key, 60, json.dumps(tasks, default=str)),
                timeout=1.0,
            )
        except (asyncio.TimeoutError, Exception) as e:
            logger.debug("Redis _set_cache(%s) failed: %s", key, e)

    @staticmethod
    async def invalidate_cache(*keys: str):
        """删除指定缓存键。调用方必须至少传入一个键。"""
        if not keys:
            logger.warning("invalidate_cache called with no keys — no-op")
            return
        r = db_module.get_redis()
        if r is None:
            return
        try:
            await asyncio.wait_for(r.delete(*keys), timeout=1.0)
        except (asyncio.TimeoutError, Exception) as e:
            logger.debug("Redis invalidate_cache(%s) failed: %s", keys, e)


task_service = TaskService()
