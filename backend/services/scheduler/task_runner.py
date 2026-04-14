import os
import threading
import logging
import time
import yaml
from pathlib import Path
from typing import Optional, Callable, Dict, Any
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv()

from backend.services.scheduler.task_queue import TaskQueue

logger = logging.getLogger(__name__)

MAX_TIME_LIMITS = int(os.getenv('MAX_TIME_LIMITS', '1800'))
MAX_QUEUE_LEN = int(os.getenv('MAX_QUEUE_LEN', '10'))


class TaskRunner:
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        self._initialized = True

        self._task_queue = TaskQueue(max_size=MAX_QUEUE_LEN)
        self._executing_task: Optional[str] = None
        self._executing_lock = threading.Lock()
        self._running = False
        self._worker_thread: Optional[threading.Thread] = None
        self._timeout_check_thread: Optional[threading.Thread] = None
        self._task_start_times: Dict[str, float] = {}
        self._timeout_callback: Optional[Callable] = None

    def set_timeout_callback(self, callback: Callable[[str], None]):
        self._timeout_callback = callback

    def start(self):
        if self._running:
            logger.warning("TaskRunner is already running")
            return

        self._running = True
        self._worker_thread = threading.Thread(target=self._run_loop, daemon=True, name="TaskRunner-Worker")
        self._worker_thread.start()

        self._timeout_check_thread = threading.Thread(target=self._timeout_check_loop, daemon=True, name="TaskRunner-Timeout")
        self._timeout_check_thread.start()

        logger.info("TaskRunner started")

    def stop(self):
        self._running = False
        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=5)
        if self._timeout_check_thread and self._timeout_check_thread.is_alive():
            self._timeout_check_thread.join(timeout=5)
        logger.info("TaskRunner stopped")

    def enqueue(self, task_id: str) -> tuple[bool, str]:
        if self._task_queue.is_full():
            return False, "任务队列已满，请稍后重试"

        success = self._task_queue.enqueue(task_id)
        if success:
            return True, "任务已添加到队列"
        return False, "任务入队失败"

    def _run_loop(self):
        while self._running:
            task_id = self._task_queue.dequeue()
            if task_id is None:
                time.sleep(1)
                continue

            self._execute_task(task_id)

    def _execute_task(self, task_id: str):
        with self._executing_lock:
            if self._executing_task is not None:
                logger.warning(f"Another task {self._executing_task} is executing, re-queue {task_id}")
                self._task_queue.enqueue(task_id)
                return
            self._executing_task = task_id
            self._task_start_times[task_id] = time.time()

        try:
            logger.info(f"Starting task execution: {task_id}")
            self._execute_annotation(task_id)
        except Exception as e:
            logger.error(f"Task {task_id} failed: {e}")
            self._update_task_status(task_id, "failed", error_msg=str(e))
        finally:
            with self._executing_lock:
                self._executing_task = None
                self._task_start_times.pop(task_id, None)

    def _execute_annotation(self, label: str):
        from backend.services.annotation_workflow import annotation_workflow
        from backend.core.xener_engine import get_xener_engine

        xener_engine = get_xener_engine()
        xener_ann = xener_engine.get_xener_ann()

        from backend.services.annotation_workflow import USER_DATA_DIR

        config_path = USER_DATA_DIR / label / "data_info.yaml"
        if not config_path.exists():
            raise FileNotFoundError(f"Config file not found: {config_path}")

        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        status = config.get('status', 'queued')

        status_steps = [
            'init', 'get_markers', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        while status != 'finished' and status in status_steps:
            if status == 'init':
                result = annotation_workflow.init_task(label)
            else:
                logger.info(f"Skipping step {status} (not fully implemented yet)")
                config['status'] = 'finished'
                config['error_msg'] = ''
                break

            if not result.get('success', False):
                config['status'] = 'failed'
                config['error_msg'] = result.get('error_msg', 'Unknown error')
                break

            config = result.get('config', config)
            status = config.get('status', 'finished')

        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

        logger.info(f"Task {label} execution completed with status: {config.get('status')}")

    def _update_task_status(self, label: str, status: str, error_msg: str = ""):
        from backend.services.annotation_workflow import USER_DATA_DIR
        config_path = USER_DATA_DIR / label / "data_info.yaml"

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
                self._update_task_status(task_id, "timeout", error_msg)

                if self._timeout_callback:
                    try:
                        self._timeout_callback(task_id)
                    except Exception as e:
                        logger.error(f"Timeout callback failed: {e}")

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
        from backend.services.annotation_workflow import USER_DATA_DIR
        config_path = USER_DATA_DIR / label / "data_info.yaml"

        if not config_path.exists():
            return None

        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        status = config.get('status', 'unknown')
        progress_steps = ['queued', 'init', 'get_markers', 'get_gene_weight', 'mapping',
                          'get_topk_gene', 'cell_annotation', 'saving', 'finished', 'failed', 'timeout']

        progress = 0
        step_name = ""
        if status in progress_steps:
            progress = progress_steps.index(status)
            step_names = {
                'queued': '排队中',
                'init': '初始化任务',
                'get_markers': '获取标记基因',
                'get_gene_weight': '计算基因权重',
                'mapping': '同源映射',
                'get_topk_gene': '获取Top基因',
                'cell_annotation': '细胞注释',
                'saving': '保存结果',
                'finished': '已完成',
                'failed': '失败',
                'timeout': '超时'
            }
            step_name = step_names.get(status, status)

        total_steps = 7
        progress_percent = int((progress / total_steps) * 100) if progress > 0 else 0

        return {
            "task_id": label,
            "status": status,
            "progress": progress,
            "total_steps": total_steps,
            "progress_percent": progress_percent,
            "step_name": step_name,
            "error_msg": config.get('error_msg', ''),
            "organ": config.get('organ', ''),
            "model_species": config.get('model_species', []),
            "cluster_key": config.get('cluster_key', 'leiden')
        }


task_runner = TaskRunner()
