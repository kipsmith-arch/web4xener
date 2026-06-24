"""过期任务清理调度器 — 每小时扫描并清理超过 7 天的 private 任务（public 任务由配额驱逐机制管理）"""
import asyncio
import logging
import shutil
import threading
from datetime import datetime, timedelta

from sqlalchemy import select

from backend.core.config import settings
from backend.core.database import _get_async_session_local, get_redis
from backend.models.task import Task
from backend.models.user import User
from backend.services.email_service import email_service

logger = logging.getLogger(__name__)

_BATCH_SIZE = 1000


class CleanupService:
    """后台协程：每小时扫描过期 private 任务并清理（public 任务由配额驱逐机制管理）"""

    _EXPIRY_DAYS = 7
    _PURGE_STATUSES = ('finished', 'failed', 'queued')
    _NOTIFY_3D_KEY_PREFIX = "notify:3d:"
    _NOTIFY_1D_KEY_PREFIX = "notify:1d:"

    def __init__(self, interval_seconds: int = 3600):
        self._interval = interval_seconds
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()
        self._lock = threading.Lock()

    async def _run_loop(self):
        """后台循环：等待间隔 -> 执行扫描 -> 继续循环"""
        while not self._stop_event.is_set():
            try:
                await self._run_once()
            except Exception:
                logger.exception("CleanupService scan failed")
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=self._interval)
            except asyncio.TimeoutError:
                pass

    async def _run_once(self):
        """单次清理扫描：清理过期 private 任务 + 发送通知（分批处理防 OOM）"""
        expired = []
        async with _get_async_session_local()() as db:
            cutoff = datetime.utcnow() - timedelta(days=self._EXPIRY_DAYS)

            offset = 0
            while True:
                result = await db.execute(
                    select(Task).where(
                        Task.status.in_(self._PURGE_STATUSES),
                        Task.visibility == 'private',
                        Task.submit_time < cutoff,
                        Task.purged_at.is_(None),
                    ).limit(_BATCH_SIZE).offset(offset)
                )
                batch = result.scalars().all()
                if not batch:
                    break

                for task in batch:
                    # 防御性过滤：SQL 层已过滤，但防止 mock/测试绕过或数据异常
                    if task.status not in self._PURGE_STATUSES:
                        logger.warning("Skipping task %s: unexpected status %s", task.label, task.status)
                        continue
                    if task.visibility != 'private':
                        logger.warning("Skipping task %s: unexpected visibility %s", task.label, task.visibility)
                        continue
                    task.purged_at = datetime.utcnow()
                    logger.info("Marked expired private task: label=%s, status=%s, submit_time=%s",
                                 task.label, task.status, task.submit_time)
                    expired.append(task)
                offset += _BATCH_SIZE

            await db.commit()

        # 清理工作区文件（commit 之后，数据库已标记，文件残留不影响）
        if expired:
            # 批量重查状态：防止 SELECT→commit 期间状态变更
            async with _get_async_session_local()() as check_db:
                current_result = await check_db.execute(
                    select(Task).where(Task.id.in_([t.id for t in expired]))
                )
                status_map = {t.id: t.status for t in current_result.scalars().all()}

            for task in expired:
                if status_map.get(task.id) != task.status:
                    logger.info("Skipping workspace deletion for task %s: status changed", task.label)
                    continue
                try:
                    await self._purge_workspace(task)
                except Exception:
                    logger.exception("Failed to delete workspace for task %s (id=%s)", task.label, task.id)

        await self._notify_expiring_private_tasks()

    async def _purge_workspace(self, task: Task):
        """删除已清理任务的工作区文件（commit 之后执行，幂等）"""
        user_data = settings.get_user_data_dir()
        work_dir = user_data / task.label

        # 路径穿越防护
        try:
            resolved = work_dir.resolve()
            user_data_resolved = user_data.resolve()
            if not str(resolved).startswith(str(user_data_resolved)):
                logger.error("Path traversal detected for task %s (label=%s)", task.id, task.label)
                return
        except (ValueError, OSError) as e:
            logger.error("Path resolution failed for task %s: %s", task.id, e)
            return

        if work_dir.exists():
            await asyncio.to_thread(shutil.rmtree, work_dir)
            logger.info("Deleted workspace for expired private task: %s", task.label)

    async def _notify_expiring_private_tasks(self):
        """查询即将过期的 private 任务，发送邮件通知（分批处理）"""
        now = datetime.utcnow()
        cutoff_start = now - timedelta(days=self._EXPIRY_DAYS)

        # 收集需要通知的任务和关联用户
        notify_tasks = []
        owner_ids = set()

        async with _get_async_session_local()() as db:
            offset = 0
            while True:
                result = await db.execute(
                    select(Task).where(
                        Task.visibility == 'private',
                        Task.submit_time > cutoff_start,
                        Task.user_id.isnot(None),
                        Task.purged_at.is_(None),
                    ).limit(_BATCH_SIZE).offset(offset)
                )
                batch = result.scalars().all()
                if not batch:
                    break

                for task in batch:
                    remaining = (task.submit_time + timedelta(days=self._EXPIRY_DAYS)) - now
                    # 范围比较替代精确天数匹配（防 timedelta.days 向下取整丢失通知）
                    if timedelta(days=2) < remaining <= timedelta(days=3):
                        notify_tasks.append((task, 3))
                        owner_ids.add(task.user_id)
                    elif timedelta(days=0) < remaining <= timedelta(days=1):
                        notify_tasks.append((task, 1))
                        owner_ids.add(task.user_id)

                offset += _BATCH_SIZE

        # 批量预取用户
        users_map = {}
        if owner_ids:
            async with _get_async_session_local()() as db:
                users_result = await db.execute(
                    select(User).where(User.id.in_(owner_ids))
                )
                for user in users_result.scalars().all():
                    users_map[user.id] = user

        # 发送通知
        for task, remaining_days in notify_tasks:
            user = users_map.get(task.user_id)
            if not user or not user.email:
                logger.warning("Cannot notify expiry for task %s: user not found", task.label)
                continue
            try:
                await self._send_expiry_notify(task, remaining_days, user.email)
            except Exception:
                logger.exception("Failed to notify expiry for task %s", task.label)

    async def _send_expiry_notify(self, task: Task, remaining_days: int, user_email: str):
        """发送过期通知邮件（含去重检查）"""
        redis_client = get_redis()

        if remaining_days == 3:
            notify_key = f"{self._NOTIFY_3D_KEY_PREFIX}{task.id}"
            notify_ttl = 259200  # 72h，覆盖到过期后
            subject = f"【Xener】任务 '{task.label}' 将于 3 天后过期"
            html = (
                "<html><body>"
                f"<p>您的任务 '<b>{task.label}</b>' 将于 3 天后过期，届时系统将自动删除所有相关文件。</p>"
                "<p>如需保留结果，请尽快下载。</p>"
                "</body></html>"
            )
        else:
            notify_key = f"{self._NOTIFY_1D_KEY_PREFIX}{task.id}"
            notify_ttl = 86400  # 24h
            subject = f"【Xener】任务 '{task.label}' 将于明天过期"
            html = (
                "<html><body>"
                f"<p>您的任务 '<b>{task.label}</b>' 将于明天过期，届时系统将自动删除所有相关文件。</p>"
                "<p>如需保留结果，请尽快下载。</p>"
                "</body></html>"
            )

        # 原子去重检查
        if redis_client:
            try:
                already_notified = await redis_client.set(notify_key, "1", nx=True, ex=notify_ttl)
                if already_notified is False or already_notified is None:
                    logger.info("Expiry notification already sent for task %s, skipping", task.label)
                    return
            except Exception as e:
                logger.warning("Redis dedup check failed for task %s: %s", task.label, e)

        try:
            await email_service.send_custom_email(user_email, subject, html)
        except Exception as e:
            logger.warning("Failed to send expiry notification for task %s: %s", task.label, e)
            return

        logger.info("Expiry notification sent for task %s to %s", task.label, user_email)

    def start(self):
        """启动后台清理循环（线程安全）"""
        with self._lock:
            if self._task is not None:
                logger.warning("CleanupService already running")
                return
            self._stop_event.clear()
            self._task = asyncio.create_task(self._run_loop())
            logger.info("CleanupService started (interval=%ds)", self._interval)

    async def stop(self):
        """停止后台清理循环（优雅关闭，等待当前迭代完成）"""
        if self._task is None:
            return
        self._stop_event.set()
        try:
            await asyncio.wait_for(self._task, timeout=self._interval + 10)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self._task = None
        logger.info("CleanupService stopped")


cleanup_service = CleanupService()
