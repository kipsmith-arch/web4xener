import asyncio
import threading
import logging
import time
import yaml
import zipfile
import multiprocessing
from typing import Optional, Callable, Dict, Any
from pathlib import Path
from backend.core.config import settings

logger = logging.getLogger(__name__)

MAX_TIME_LIMITS = settings.max_time_limits
MAX_QUEUE_LEN = settings.max_queue_len

_PROGRESS_STEPS = ['queued', 'init', 'get_gene_weight', 'mapping',
                   'get_topk_gene', 'cell_annotation', 'saving', 'finished', 'failed', 'timeout', 'cancelled']
_TOTAL_STEPS = 6
_STEP_NAMES = {
    'queued': 'Queuing', 'init': 'Initialization task',
    'get_gene_weight': 'Calculate gene weights',
    'mapping': 'Homologous mapping', 'get_topk_gene': 'Extract the Top gene',
    'cell_annotation': 'Cell annotation', 'saving': 'Save the results',
    'finished': 'Completed', 'failed': 'Failure',
    'timeout': 'Timeout', 'cancelled': 'Cancelled'
}
_ACTIVE_STATUSES = frozenset({'init', 'get_gene_weight', 'mapping',
                               'get_topk_gene', 'cell_annotation', 'saving', 'queued'})


# -----------------------------------------------------------------------------
# 原子 YAML 写入（写 tmp 文件 + rename 替换，消除交错写入导致的文件损坏）
# -----------------------------------------------------------------------------


def _atomic_yaml_write(config_path, config: dict):
    """原子写入 YAML：写 tmp 文件 → replace 原子替换。"""
    config_path = Path(config_path)  # 兼容 str 入参
    tmp_path = config_path.parent / (config_path.name + '.tmp')
    with open(tmp_path, 'w', encoding='utf-8') as f:
        yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
    tmp_path.replace(config_path)


# =============================================================================
# 子进程执行函数（必须是模块级函数才能被 pickle）
# =============================================================================

def _subprocess_entry(task_id: str, config_path: str, cancel_event: multiprocessing.Event,
                      started_event: multiprocessing.Event):
    """
    子进程入口函数，在独立进程中执行注释任务。
    支持通过 cancel_event 优雅取消，或通过 terminate() 强制终止。

    设计原则：
    1. config 文件是唯一事实来源，每个步骤后立即写文件
    2. 子进程开始时从文件读取 config，不依赖调用方传入
    3. Linux fork: xener_engine 已初始化在父进程内存中
    4. Windows spawn: xener_engine 需要在子进程重新初始化

    Args:
        task_id: 任务标识符
        config_path: config 文件路径
        cancel_event: 取消事件
        started_event: 启动完成事件
    """
    try:
        started_event.set()  # 通知主线程进程已启动

        # 从文件读取 config（Windows spawn 模式下调用方传入的 config 已失效）
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        # Windows spawn 模式需要重新初始化 xener_engine
        # Linux fork 模式：xener_engine 已在父进程初始化，子进程通过 fork 继承
        from backend.core.xener_engine import get_xener_engine
        get_xener_engine().initialize()

        from backend.services.annotation_workflow import annotation_workflow

        status = config.get('status', 'queued')

        status_steps = [
            'queued', 'init', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        while status != 'finished' and status in status_steps:
            if cancel_event.is_set():
                logger.info(f"Task {task_id} cancelled via event")
                config['status'] = 'cancelled'
                config['error_msg'] = '任务已被用户取消'
                _atomic_yaml_write(config_path, config)
                return

            # queued 状态视为新任务，直接跳到 init
            if status == 'queued':
                config['status'] = 'init'
                _atomic_yaml_write(config_path, config)
                status = 'init'
                continue

            # get_markers 兜底：防御性编程，防止绕过 reconstruct_request 的路径
            if status == 'get_markers':
                config['status'] = 'init'
                _atomic_yaml_write(config_path, config)
                status = 'init'
                continue

            # 执行工作流步骤
            if status == 'init':
                result = annotation_workflow.init_task(task_id)
            elif status == 'get_gene_weight':
                result = annotation_workflow.get_gene_weight(task_id)
            elif status == 'mapping':
                result = annotation_workflow.mapping(task_id)
            elif status == 'get_topk_gene':
                result = annotation_workflow.get_topk_gene(task_id)
            elif status == 'cell_annotation':
                result = annotation_workflow.cell_annotation(task_id)
            elif status == 'saving':
                result = annotation_workflow.save_results(task_id)
            else:
                # 未知状态，标记为完成
                logger.info(f"Unknown status {status}, marking as finished")
                config['status'] = 'finished'
                config['error_msg'] = ''
                _atomic_yaml_write(config_path, config)
                return

            # 检查步骤执行结果
            if not result.get('success', False):
                config['status'] = 'failed'
                config['error_msg'] = result.get('error_msg', 'Unknown error')
                _atomic_yaml_write(config_path, config)
                return

            # 读取 annotation_workflow 更新后的状态
            with open(config_path, 'r', encoding='utf-8') as f:
                config = yaml.safe_load(f)

            status = config.get('status', 'finished')

        logger.info(f"Task {task_id} execution completed with status: {config.get('status')}")

    except Exception as e:
        logger.error(f"Task subprocess {task_id} failed: {e}")
        try:
            with open(config_path, 'r', encoding='utf-8') as f:
                config = yaml.safe_load(f)
            config['status'] = 'failed'
            config['error_msg'] = str(e)
            _atomic_yaml_write(config_path, config)
        except Exception:
            pass


# =============================================================================
# TaskRunner 主类
# =============================================================================

from backend.services.scheduler.task_queue import TaskQueue


class TaskRunner:
    _instance = None
    _instance_lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._instance_lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    # 初始化锁必须在 __new__ 中创建，避免 __init__ race condition
                    cls._instance._init_lock = threading.Lock()
        return cls._instance

    def __init__(self):
        # 注意：所有实例状态都在 _init_lock 内初始化，避免线程安全问题
        with self._init_lock:
            if hasattr(self, '_initialized') and self._initialized:
                return

            self._task_queue = TaskQueue(max_size=MAX_QUEUE_LEN)
            self._executing_task: Optional[str] = None
            self._executing_lock = threading.Lock()
            self._running = False
            self._worker_thread: Optional[threading.Thread] = None
            self._timeout_check_thread: Optional[threading.Thread] = None
            self._status_broadcast_thread: Optional[threading.Thread] = None
            self._task_start_times: Dict[str, float] = {}
            self._timeout_callback: Optional[Callable] = None
            # 使用 multiprocessing.Event 以支持跨进程取消信号
            self._cancel_events: Dict[str, multiprocessing.Event] = {}
            self._cancel_lock = threading.Lock()
            self._task_process: Optional[multiprocessing.Process] = None
            self._task_config_path: Optional[str] = None
            # 追踪上次已知状态，用于检测状态变化
            self._last_known_status: Dict[str, str] = {}
            # 主asyncio事件循环引用（用于跨线程broadcast）
            self._main_loop: Optional[asyncio.AbstractEventLoop] = None
            self._initialized = True

    def set_timeout_callback(self, callback: Callable[[str], None]):
        self._timeout_callback = callback

    def start(self):
        if self._running:
            logger.warning("TaskRunner is already running")
            return

        # 保存主asyncio事件循环引用
        try:
            self._main_loop = asyncio.get_running_loop()
            logger.info(f"TaskRunner registered main loop: {self._main_loop}")
        except RuntimeError:
            logger.warning("No running asyncio loop during TaskRunner.start()")

        self._running = True
        self._worker_thread = threading.Thread(target=self._run_loop, daemon=True, name="TaskRunner-Worker")
        self._worker_thread.start()

        self._timeout_check_thread = threading.Thread(target=self._timeout_check_loop, daemon=True, name="TaskRunner-Timeout")
        self._timeout_check_thread.start()

        # 启动状态广播线程
        self._status_broadcast_thread = threading.Thread(target=self._status_broadcast_loop, daemon=True, name="TaskRunner-StatusBroadcast")
        self._status_broadcast_thread.start()

        logger.info("TaskRunner started")

    def reconstruct_request(self, labels: set):
        """接受外部收集的 label 集合并入队（同步、线程安全）。

        由 main.py lifespan 在 PG 查询后调用。
        """
        reconstructed_count = 0
        from backend.services.scheduler.task_queue import TaskItem

        # 断点恢复迁移：get_markers 不再是独立状态
        # 若任务卡在 get_markers，检查 markers.zip 是否已生成：
        #   是 → 推进为 get_gene_weight
        #   否 → 回退为 init（重新初始化时会检测并重算 markers）
        user_data_dir = settings.get_user_data_dir()
        for label in list(labels):
            config_path = user_data_dir / label / "data_info.yaml"
            if not config_path.exists():
                continue
            try:
                with open(config_path, 'r', encoding='utf-8') as f:
                    config = yaml.safe_load(f) or {}
                if config.get('status') == 'get_markers':
                    old_status = config['status']
                    marker_gene_path = config.get('marker_gene', None)
                    if marker_gene_path and Path(marker_gene_path).exists() and zipfile.is_zipfile(marker_gene_path):
                        config['status'] = 'get_gene_weight'
                    else:
                        config['status'] = 'init'
                    config['error_msg'] = ''
                    _atomic_yaml_write(config_path, config)
                    logger.info(f"Migration: task {label} status {old_status} -> {config['status']}")
            except Exception as e:
                logger.warning(f"Migration check failed for task {label}: {e}")

        for label in sorted(labels):
            item = TaskItem(label)
            if self._task_queue.enqueue(item):
                reconstructed_count += 1
            else:
                logger.warning(f"Queue full, cannot enqueue {label}")
                break
        logger.info(f"Queue reconstruction completed: {reconstructed_count} tasks enqueued "
                    f"(out of {len(labels)} candidates)")

    def stop(self):
        self._running = False

        # 强制终止正在运行的任务进程
        self._terminate_task_process()

        with self._cancel_lock:
            for event in self._cancel_events.values():
                event.set()
            self._cancel_events.clear()

        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=5)
        if self._timeout_check_thread and self._timeout_check_thread.is_alive():
            self._timeout_check_thread.join(timeout=5)
        if self._status_broadcast_thread and self._status_broadcast_thread.is_alive():
            self._status_broadcast_thread.join(timeout=5)
        logger.info("TaskRunner stopped")

    def _terminate_task_process(self):
        """强制终止当前运行的任务子进程"""
        with self._executing_lock:
            if self._task_process and self._task_process.is_alive():
                logger.info(f"Terminating running task process: {self._task_process.name}")
                self._task_process.terminate()  # SIGTERM
                self._task_process.join(timeout=3)
                if self._task_process.is_alive():
                    logger.warning(f"Process still alive after SIGTERM, sending SIGKILL")
                    self._task_process.kill()  # SIGKILL
                    self._task_process.join(timeout=2)
                self._task_process = None

                # 更新任务状态为已终止
                if self._executing_task and self._task_config_path:
                    try:
                        with open(self._task_config_path, 'r', encoding='utf-8') as f:
                            config = yaml.safe_load(f)
                        config['status'] = 'cancelled'
                        config['error_msg'] = '任务已被系统强制终止'
                        _atomic_yaml_write(self._task_config_path, config)
                    except Exception as e:
                        logger.error(f"Failed to update cancelled task status: {e}")

    def enqueue(self, task_id: str) -> tuple[bool, str]:
        """
        将任务添加到执行队列

        Args:
            task_id: 任务标识符

        Returns:
            (success, message)
        """
        if self._task_queue.is_full():
            return False, "任务队列已满，请稍后重试"

        from backend.services.scheduler.task_queue import TaskItem
        item = TaskItem(task_id)
        success = self._task_queue.enqueue(item)
        if success:
            return True, "任务已添加到队列"
        return False, "任务入队失败"

    def _get_cancel_event(self, task_id: str) -> multiprocessing.Event:
        with self._cancel_lock:
            if task_id not in self._cancel_events:
                self._cancel_events[task_id] = multiprocessing.Event()
            return self._cancel_events[task_id]

    def _clear_cancel_event(self, task_id: str):
        with self._cancel_lock:
            self._cancel_events.pop(task_id, None)

    def _run_loop(self):
        """
        主工作循环

        设计原则:
        1. 先检查 _executing_task，确保同一时刻只有一个任务在执行
        2. 只有确认没有任务在执行时，才从队列取出 TaskItem
        3. 任务执行完成后（子进程结束），清除 _executing_task 并写回 config
        """
        while self._running:
            # 检查是否有已完成的任务进程需要清理
            self._cleanup_finished_task()

            # 先检查是否有任务正在执行，有则等待
            with self._executing_lock:
                if self._executing_task is not None:
                    time.sleep(1)
                    continue

            # 没有任务在执行，才从队列取出 TaskItem
            item = self._task_queue.dequeue()
            if item is None:
                time.sleep(1)
                continue

            self._execute_task_async(item)

    def _cleanup_finished_task(self):
        """
        检查并清理已完成的子进程

        子进程退出后，YAML 最终状态 → PG UPDATE → 失效 Redis 缓存。
        """
        task_process = self._task_process
        if task_process is None:
            return

        if not task_process.is_alive():
            with self._executing_lock:
                task_id = self._executing_task
                if task_id:
                    try:
                        self._broadcast_final_status(task_id)
                        self._sync_task_status_to_db(task_id)
                    except Exception as e:
                        logger.error("Failed to broadcast/sync final status for "
                                     f"task {task_id}: {e}")
                self._executing_task = None
                self._task_config_path = None
                if task_id:
                    self._last_known_status.pop(task_id, None)
                    self._task_start_times.pop(task_id, None)

            self._task_process = None

            if task_id:
                logger.info(f"Task {task_id} subprocess finished")

    def _sync_task_status_to_db(self, task_id: str):
        """读取 YAML 最终状态 → PG UPDATE → 失效 Redis task_list:* 缓存。

        调用方在守护线程中，无事件循环，asyncio.run() 安全。
        """
        config_path = settings.get_user_data_dir() / task_id / "data_info.yaml"
        if not config_path.exists():
            return

        try:
            with open(config_path, encoding='utf-8') as f:
                config = yaml.safe_load(f) or {}
        except Exception:
            return

        status = config.get('status', '')
        error_msg = config.get('error_msg', '')

        async def _update():
            user_id = None
            from backend.core.database import AsyncSessionLocal, get_redis
            from backend.models.task import Task as _Task
            from sqlalchemy import select as _select

            async with AsyncSessionLocal() as db:
                result = await db.execute(_select(_Task).where(_Task.label == task_id))
                task = result.scalar_one_or_none()
                if task is not None:
                    task.status = status
                    task.error_msg = error_msg
                    user_id = task.user_id
                    await db.commit()

            r = get_redis()
            if r is not None:
                try:
                    await r.delete("task_list:public")
                    if user_id is not None:
                        await r.delete(f"task_list:user:{user_id}")
                except Exception as e:
                    logger.warning(f"Failed to invalidate Redis cache for task {task_id}: {e}")

        def _run_fallback():
            """在非主事件循环场景下的 fallback 执行 _update()。"""
            logger.warning("Main loop not available, falling back to asyncio.run()")
            try:
                asyncio.run(_update())
            except RuntimeError:
                fallback_loop = asyncio.new_event_loop()
                try:
                    fallback_loop.run_until_complete(_update())
                finally:
                    fallback_loop.close()

        loop = self._main_loop
        if loop is not None and loop.is_running():
            try:
                fut = asyncio.run_coroutine_threadsafe(_update(), loop)
            except RuntimeError:
                logger.warning("Main loop closed before coroutine submission, falling back")
                _run_fallback()
            else:
                fut.add_done_callback(
                    lambda f: logger.error(
                        f"Async DB sync failed for task {task_id}: {f.exception()}"
                    ) if f.exception() else None
                )
        else:
            _run_fallback()

    def _build_status_dict(self, label: str, config: dict) -> Dict[str, Any]:
        """从 YAML config 构建状态字典。"""
        status = config.get('status', 'unknown')
        progress = _PROGRESS_STEPS.index(status) if status in _PROGRESS_STEPS else 0
        step_name = _STEP_NAMES.get(status, status)
        progress_percent = min(100, int((progress / _TOTAL_STEPS) * 100)) if progress > 0 else 0
        display_text = f"[{progress}/{_TOTAL_STEPS}] {step_name}" if progress > 0 else step_name

        return {
            "task_id": label, "label": label,
            "status": status, "progress": progress, "total_steps": _TOTAL_STEPS,
            "progress_percent": progress_percent, "step_name": step_name,
            "display_text": display_text,
            "error_msg": config.get('error_msg', ''),
            "organ": config.get('organ', ''),
            "model_species": config.get('model_species', []),
            "cluster_key": config.get('cluster_key', 'leiden'),
            "submit_time": config.get('submit_time')
        }

    def _task_to_status_dict(self, task) -> Dict[str, Any]:
        """从 PG Task 行构建状态字典（格式与 _build_status_dict 一致）。"""
        status = task.status or 'unknown'
        progress = _PROGRESS_STEPS.index(status) if status in _PROGRESS_STEPS else 0
        step_name = _STEP_NAMES.get(status, status)
        progress_percent = min(100, int((progress / _TOTAL_STEPS) * 100)) if progress > 0 else 0
        display_text = f"[{progress}/{_TOTAL_STEPS}] {step_name}" if progress > 0 else step_name

        return {
            "task_id": task.label, "label": task.label,
            "status": status, "progress": progress, "total_steps": _TOTAL_STEPS,
            "progress_percent": progress_percent, "step_name": step_name,
            "display_text": display_text,
            "error_msg": task.error_msg or '',
            "organ": task.organ or '',
            "model_species": task.model_species or [],
            "cluster_key": task.cluster_key or 'leiden',
            "submit_time": task.submit_time.isoformat() if task.submit_time else None
        }

    def _execute_task_async(self, item: 'TaskItem'):
        """
        启动一个独立进程执行任务，支持强制终止

        Args:
            item: TaskItem 对象，包含 task_id（config 从文件读取）

        注意: _executing_task 应在 _run_loop 的 _cleanup_finished_task 中清除，
        不在此处清除（因为子进程可能还在运行）
        """
        from backend.core.config import settings

        task_id = item.task_id
        user_data_dir = settings.get_user_data_dir()
        config_path = str(user_data_dir / task_id / "data_info.yaml")

        with self._executing_lock:
            if self._executing_task is not None:
                logger.error(f"Unexpected: task {task_id} but another task {self._executing_task} is executing")
                self._task_queue.enqueue(item)
                return
            self._executing_task = task_id
            self._task_start_times[task_id] = time.time()
            self._task_config_path = config_path

        # 初始化该任务的最后已知状态
        current_status = self.get_task_status(task_id)
        if current_status:
            self._last_known_status[task_id] = current_status.get('status', '')

        # 创建跨进程取消事件
        cancel_event = self._get_cancel_event(task_id)
        started_event = multiprocessing.Event()

        self._task_process = multiprocessing.Process(
            target=_subprocess_entry,
            args=(task_id, config_path, cancel_event, started_event),
            name=f"TaskRunner-Subprocess-{task_id}"
        )
        try:
            self._task_process.start()
        except Exception as e:
            logger.error(f"Failed to start task process for {task_id}: {e}")
            with self._executing_lock:
                self._executing_task = None
                self._task_config_path = None
                self._task_start_times.pop(task_id, None)
            self._task_process = None
            return

        # 等待进程内部初始化完成
        started_event.wait(timeout=5)

    def _update_task_status(self, label: str, status: str, error_msg: str = ""):
        from backend.core.config import settings
        user_data_dir = settings.get_user_data_dir()
        config_path = user_data_dir / label / "data_info.yaml"

        try:
            with open(config_path, 'r', encoding='utf-8') as f:
                config = yaml.safe_load(f)

            config['status'] = status
            config['error_msg'] = error_msg

            _atomic_yaml_write(config_path, config)

            logger.info(f"Task {label} status updated to: {status}")
        except Exception as e:
            logger.error(f"Failed to update task status: {e}")

    def _timeout_check_loop(self):
        while self._running:
            time.sleep(60)
            self._check_timeouts()

    def _check_timeouts(self):
        with self._executing_lock:
            if self._executing_task is None:
                return

            task_id = self._executing_task
            start_time = self._task_start_times.get(task_id)
            if start_time is None:
                return

            elapsed = time.time() - start_time
            if elapsed > MAX_TIME_LIMITS:
                logger.warning(f"Task {task_id} timed out after {elapsed} seconds")
                error_msg = f"任务执行超过{MAX_TIME_LIMITS // 60}分钟，已被系统强制停止"

                # 先尝试优雅取消（设置 cancel_event，让子进程在步骤边界退出）
                cancel_event = self._get_cancel_event(task_id)
                cancel_event.set()

                self._update_task_status(task_id, "timeout", error_msg)

                # 如果 cancel_event 设置后任务仍未停止，强制 terminate
                self._terminate_task_process()

                if self._timeout_callback:
                    try:
                        self._timeout_callback(task_id)
                    except Exception as e:
                        logger.error(f"Timeout callback failed: {e}")

    def _status_broadcast_loop(self):
        """定时检查任务状态变化并通过WebSocket推送"""
        while self._running:
            time.sleep(1)  # 每秒检查一次
            self._check_and_broadcast_status()

    def _check_and_broadcast_status(self):
        """检查状态变化并广播到WebSocket"""
        # 获取所有需要检查的任务：执行中的 + 排队中的
        with self._executing_lock:
            task_ids = []
            if self._executing_task:
                task_ids.append(self._executing_task)
            # 添加排队中的任务
            queued = self._task_queue.get_all_tasks()
            for qid in queued:
                if qid not in task_ids:
                    task_ids.append(qid)

        for task_id in task_ids:
            self._broadcast_task_status(task_id)

    def _broadcast_task_status(self, task_id: str):
        """检查并广播单个任务的状态变化"""
        try:
            status = self.get_task_status(task_id)
            if not status:
                return

            current_status = status.get('status')

            # 状态发生变化时广播 (锁保护 _last_known_status 的读写)
            with self._executing_lock:
                last_status = self._last_known_status.get(task_id)
                if last_status != current_status:
                    self._last_known_status[task_id] = current_status
                else:
                    return

            logger.info(f"Broadcasting status change for task {task_id}: {last_status} -> {current_status}")

            # 通过WebSocket广播状态
            try:
                from backend.services.websocket_manager import connection_manager
                import asyncio

                loop = getattr(self, '_main_loop', None)

                if loop is not None and loop.is_running():
                    async def _broadcast():
                        try:
                            await connection_manager.broadcast_to_task(task_id, status)
                        except Exception as e:
                            logger.error(f"Broadcast failed: {e}")

                    loop.call_soon_threadsafe(
                        lambda: asyncio.create_task(_broadcast())
                    )
            except Exception as e:
                logger.error(f"Failed to broadcast status: {e}")
        except Exception as e:
            logger.error(f"Error in _broadcast_task_status: {e}")

    def _broadcast_final_status(self, task_id: str):
        """广播任务最终状态（在cleanup之前调用）"""
        try:
            status = self.get_task_status(task_id)
            if not status:
                return

            current_status = status.get('status')
            logger.info(f"Broadcasting FINAL status for task {task_id}: {current_status}")

            try:
                from backend.services.websocket_manager import connection_manager
                import asyncio

                loop = getattr(self, '_main_loop', None)
                if loop is not None and loop.is_running():
                    async def _broadcast():
                        try:
                            await connection_manager.broadcast_to_task(task_id, status)
                        except Exception as e:
                            logger.error(f"Final broadcast failed: {e}")

                    loop.call_soon_threadsafe(
                        lambda: asyncio.create_task(_broadcast())
                    )
            except Exception as e:
                logger.error(f"Failed to broadcast final status: {e}")
        except Exception as e:
            logger.error(f"Error in _broadcast_final_status: {e}")

    def get_queue_status(self) -> Dict[str, Any]:
        with self._executing_lock:
            return {
                "queue_size": self._task_queue.size(),
                "max_queue_size": MAX_QUEUE_LEN,
                "is_full": self._task_queue.is_full(),
                "is_empty": self._task_queue.is_empty(),
                "executing_task": self._executing_task,
                "queue_tasks": self._task_queue.get_all_tasks()
            }

    def _read_task_status_from_yaml(self, label: str) -> Optional[Dict[str, Any]]:
        """从 YAML 文件读取任务状态（同步，纯本地 I/O）。"""
        user_data_dir = settings.get_user_data_dir()
        config_path = user_data_dir / label / "data_info.yaml"
        if not config_path.exists():
            return None
        try:
            with open(config_path, 'r', encoding='utf-8') as f:
                config = yaml.safe_load(f)
            return self._build_status_dict(label, config)
        except Exception:
            return None

    def get_task_status(self, label: str) -> Optional[Dict[str, Any]]:
        """同步查询：YAML 文件 — 子进程实时状态。

        高频调用点（_status_broadcast_loop 每秒触发）。同步、纯本地 I/O。
        async API handler 需调用 get_task_status_async() 获取 PG 兜底。
        """
        return self._read_task_status_from_yaml(label)

    async def get_task_status_async(self, label: str) -> Optional[Dict[str, Any]]:
        """async 查询：YAML → PG 两层降级。用于 API handler。

        YAML 文件是子进程实时状态（主力路径）。
        PG 兜底仅在 YAML 文件不存在时（冷启动/清理后）。
        """
        # Phase 1: YAML — 子进程实时状态
        result = self._read_task_status_from_yaml(label)
        if result is not None:
            return result

        # Phase 2: PG 兜底 — async 查询，无需 asyncio.run()
        try:
            from backend.core.database import AsyncSessionLocal
            from backend.models.task import Task as _Task
            from sqlalchemy import select as _select

            async with AsyncSessionLocal() as db:
                result = await db.execute(_select(_Task).where(_Task.label == label))
                task = result.scalar_one_or_none()
                if task is not None:
                    return self._task_to_status_dict(task)
        except Exception:
            pass

        return None

    def cancel_task(self, task_id: str) -> bool:
        """
        请求取消任务。
        - 如果任务正在执行：设置取消事件（优雅取消）+ terminate()（强制终止）
        - 如果任务在队列中：从队列移除
        返回 True 表示取消请求已处理。
        """
        with self._executing_lock:
            if self._executing_task == task_id:
                cancel_event = self._get_cancel_event(task_id)
                cancel_event.set()
                logger.info(f"Task {task_id} cancel event set")

                # 立即 terminate 强制终止进程（cancel_event.set() 是优雅取消的备用）
                self._terminate_task_process()
                return True

        if self._task_queue.remove(task_id):
            logger.info(f"Task {task_id} removed from queue")
            return True

        return False


task_runner = TaskRunner()
