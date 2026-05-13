import asyncio
import threading
import logging
import time
import yaml
import multiprocessing
from typing import Optional, Callable, Dict, Any
from backend.core.config import settings

logger = logging.getLogger(__name__)

MAX_TIME_LIMITS = settings.max_time_limits
MAX_QUEUE_LEN = settings.max_queue_len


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
            'queued', 'init', 'get_markers', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        while status != 'finished' and status in status_steps:
            if cancel_event.is_set():
                logger.info(f"Task {task_id} cancelled via event")
                config['status'] = 'cancelled'
                config['error_msg'] = '任务已被用户取消'
                with open(config_path, 'w', encoding='utf-8') as f:
                    yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
                return

            # queued 状态视为新任务，直接跳到 init
            if status == 'queued':
                config['status'] = 'init'
                with open(config_path, 'w', encoding='utf-8') as f:
                    yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
                status = 'init'
                continue

            # 执行工作流步骤
            if status == 'init':
                result = annotation_workflow.init_task(task_id)
            elif status == 'get_markers':
                result = annotation_workflow.get_markers(task_id)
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
                with open(config_path, 'w', encoding='utf-8') as f:
                    yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
                return

            # 检查步骤执行结果
            if not result.get('success', False):
                config['status'] = 'failed'
                config['error_msg'] = result.get('error_msg', 'Unknown error')
                with open(config_path, 'w', encoding='utf-8') as f:
                    yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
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
            with open(config_path, 'w', encoding='utf-8') as f:
                yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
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

        # 重建队列：扫描USER_DATA恢复未完成的任务
        self._reconstruct_queue()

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

    # 有效的任务状态列表（允许重新入队的状态）
    _VALID_TASK_STATUSES = {'init', 'get_markers', 'get_gene_weight', 'mapping', 'get_topk_gene', 'cell_annotation', 'saving', 'queued'}

    def _reconstruct_queue(self):
        """重建任务队列，扫描USER_DATA恢复未完成的任务

        状态映射规则（对应AC3）:
        - status="finished" → 成功，不入队
        - error_msg不为空 → 失败，不入队
        - status="timeout" → 运行超时，不入队
        - status in VALID_TASK_STATUSES 且 error_msg为空 → 入队
        - 无status字段且error_msg为空 → 入队（视为正在排队）
        """
        from backend.core.config import settings

        logger.info("Starting queue reconstruction...")

        user_data_dir = settings.get_user_data_dir()
        if not user_data_dir.exists():
            logger.error("USER_DATA directory does not exist, skipping reconstruction")
            return

        reconstructed_count = 0
        running_count = 0
        queued_count = 0
        failed_count = 0

        for task_folder in user_data_dir.iterdir():
            if not task_folder.is_dir():
                continue

            # 通过data_info.yaml是否存在来判断是否是任务目录（替代硬编码跳过列表）
            data_info_path = task_folder / "data_info.yaml"
            if not data_info_path.exists():
                continue

            try:
                with open(data_info_path, 'r', encoding='utf-8') as f:
                    config = yaml.safe_load(f)

                task_id = task_folder.name
                status = config.get('status', '')
                error_msg = config.get('error_msg', '')

                # AC3状态判断
                if status == 'finished':
                    # 成功，不入队
                    continue
                if error_msg:
                    # 失败，不入队
                    failed_count += 1
                    logger.info(f"Task {task_id} failed with error: {error_msg[:50]}...")
                    continue
                if status == 'timeout':
                    # 运行超时，不入队
                    logger.info(f"Task {task_id} timed out, not re-queuing")
                    continue
                if status in ('failed', 'cancelled'):
                    # 已知失败状态（忽略error_msg是否为空）
                    failed_count += 1
                    logger.info(f"Task {task_id} has status '{status}', not re-queuing")
                    continue

                # 只有有效任务状态才入队（P1/P2: 白名单检查）
                if status and status not in self._VALID_TASK_STATUSES:
                    # 未知状态，跳过
                    logger.warning(f"Task {task_id} has unknown status '{status}', skipping")
                    continue

                # 判断是正在运行还是正在排队
                if status and status != 'queued':
                    logger.info(f"Task {task_id} was in status '{status}', will resume from checkpoint")
                    running_count += 1
                else:
                    logger.info(f"Task {task_id} was queued, adding to queue")
                    queued_count += 1

                # 入队 - TaskItem 仅包含 task_id
                from backend.services.scheduler.task_queue import TaskItem
                item = TaskItem(task_id)
                success = self._task_queue.enqueue(item)
                if success:
                    reconstructed_count += 1
                    logger.info(f"Task {task_id} added to queue during reconstruction")
                else:
                    # P3: 队列满时任务静默丢失 - 已有警告日志
                    logger.warning(f"Failed to add task {task_id} to queue (may be full)")

            except Exception as e:
                logger.error(f"Error reading task config for {task_folder.name}: {e}")
                continue

        # P5: 日志包含各任务状态统计
        logger.info(f"Queue reconstruction completed: {reconstructed_count} tasks re-queued "
                    f"({running_count} running/resuming, {queued_count} queued, {failed_count} failed)")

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
                        with open(self._task_config_path, 'w', encoding='utf-8') as f:
                            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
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

        子进程退出后，清除执行状态标记。
        注意：config 状态由子进程直接写入文件，无需再写回。
        """
        if self._task_process is None:
            return

        if not self._task_process.is_alive():
            with self._executing_lock:
                task_id = self._executing_task

            # 在清理执行状态之前，先广播最终状态
            if task_id:
                self._broadcast_final_status(task_id)

            with self._executing_lock:
                self._executing_task = None
                self._task_config_path = None

            self._task_process = None

            # 清理最后已知状态和开始时间
            if task_id:
                self._last_known_status.pop(task_id, None)
                self._task_start_times.pop(task_id, None)
                logger.info(f"Task {task_id} subprocess finished")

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

            with open(config_path, 'w', encoding='utf-8') as f:
                yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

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

    def get_task_status(self, label: str) -> Optional[Dict[str, Any]]:
        from backend.core.config import settings
        user_data_dir = settings.get_user_data_dir()
        config_path = user_data_dir / label / "data_info.yaml"

        if not config_path.exists():
            return None

        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        status = config.get('status', 'unknown')
        progress_steps = ['queued', 'init', 'get_markers', 'get_gene_weight', 'mapping',
                          'get_topk_gene', 'cell_annotation', 'saving', 'finished', 'failed', 'timeout', 'cancelled']

        progress = 0
        step_name = ""
        if status in progress_steps:
            progress = progress_steps.index(status)
            # step_names = {
            #     'queued': '排队中',
            #     'init': '初始化任务',
            #     'get_markers': '获取标记基因',
            #     'get_gene_weight': '计算基因权重',
            #     'mapping': '同源映射',
            #     'get_topk_gene': '获取Top基因',
            #     'cell_annotation': '细胞注释',
            #     'saving': '保存结果',
            #     'finished': '已完成',
            #     'failed': '失败',
            #     'timeout': '超时',
            #     'cancelled': '已取消'
            # }
            step_names = {
                'queued': 'Queuing',
                'init': 'Initialization task',
                'get_markers': 'Extract marker genes',
                'get_gene_weight': 'Calculate gene weights',
                'mapping': 'Homologous mapping',
                'get_topk_gene': 'Extract the Top gene',
                'cell_annotation': 'Cell annotation',
                'saving': 'Save the results',
                'finished': 'Completed',
                'failed': 'Failure',
                'timeout': 'Timeout',
                'cancelled': 'Cancelled'
            }
            step_name = step_names.get(status, status)
        else:
            step_name = '未知状态'

        total_steps = 7
        progress_percent = int((progress / total_steps) * 100) if progress > 0 else 0
        display_text = f"[{progress}/{total_steps}] {step_name}" if progress > 0 else step_name

        return {
            "task_id": label,
            "label": config.get('label', label),
            "status": status,
            "progress": progress,
            "total_steps": total_steps,
            "progress_percent": progress_percent,
            "step_name": step_name,
            "display_text": display_text,
            "error_msg": config.get('error_msg', ''),
            "organ": config.get('organ', ''),
            "model_species": config.get('model_species', []),
            "cluster_key": config.get('cluster_key', 'leiden'),
            "submitTime": config.get('submit_time')
        }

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
