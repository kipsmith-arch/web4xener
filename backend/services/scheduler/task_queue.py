"""
TaskQueue - 线程安全的任务队列实现

设计原则:
- 使用 RLock (可重入锁) 实现线程安全
- RLock 允许同一线程多次获取锁，避免了 enqueue()/dequeue() 调用 is_full()/is_empty() 时的死锁
- 所有公共方法都是线程安全的

队列状态流转:
    enqueue() → dequeue()
       ↓            ↑
    (队满拒绝)   (队空返回None)

入队判断逻辑:
    if is_full() → 拒绝入队，返回 False
    else → append 到 deque，返回 True

出队判断逻辑:
    if is_empty() → 返回 None
    else → popleft() 并返回 TaskItem

TaskItem 设计:
    队列存储 TaskItem (task_id, config) 而不是单独的 task_id
    这样可以:
    1. 减少文件 I/O：只在入队和出队时读写文件
    2. config 状态在队列中集中管理，避免状态过期
    3. 任务执行过程中使用队列中的 config 副本
"""
import threading
import logging
from collections import deque
from typing import Optional, List, Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)


class TaskItem:
    """
    任务项，仅包含任务ID

    config 从 data_info.yaml 文件读取，作为唯一事实来源
    """
    def __init__(self, task_id: str):
        self.task_id = task_id

    def __repr__(self):
        return f"TaskItem({self.task_id})"


class TaskQueue:
    """
    线程安全的有界任务队列

    特性:
    - 有界队列: 最大容量由 max_size 指定
    - 线程安全: 使用 RLock 保护所有操作
    - FIFO: 先入队的任务先出队

    注意: RLock vs Lock
    - Lock: 同一线程重复 acquire 会死锁
    - RLock: 同一线程可以重复 acquire (锁计数)，不会死锁
    这允许 enqueue() 在持有锁时调用 is_full()，而 is_full() 内部也需要获取锁
    """

    def __init__(self, max_size: int = 10):
        """
        初始化任务队列

        Args:
            max_size: 队列最大容量，默认10
        """
        if max_size <= 0:
            max_size = 1
        self._queue = deque()  # deque 是线程安全的，支持 O(1) 的 append/popleft
        self._max_size = max_size
        self._lock = threading.RLock()  # 可重入锁，允许同一线程多次获取

    def enqueue(self, item: TaskItem) -> bool:
        """
        入队操作

        在持有锁的情况下检查队列是否已满，然后添加任务

        Args:
            item: TaskItem 对象，包含 task_id 和 config

        Returns:
            True: 入队成功
            False: 队列已满，拒绝入队
        """
        with self._lock:
            if self.is_full():
                logger.warning(f"Queue is full, cannot enqueue task: {item.task_id}")
                return False
            self._queue.append(item)
            logger.info(f"Task {item.task_id} enqueued. Queue size: {len(self._queue)}")
            return True

    def dequeue(self) -> Optional[TaskItem]:
        """
        出队操作

        在持有锁的情况下检查队列是否为空，然后移除并返回队首任务

        Returns:
            TaskItem: 队首任务项
            None: 队列为空
        """
        with self._lock:
            if self.is_empty():
                return None
            item = self._queue.popleft()
            logger.info(f"Task {item.task_id} dequeued. Queue size: {len(self._queue)}")
            return item

    def peek(self) -> Optional[TaskItem]:
        """
        查看队首任务（不移除）

        Returns:
            TaskItem: 队首任务项
            None: 队列为空
        """
        with self._lock:
            if self.is_empty():
                return None
            return self._queue[0]

    def size(self) -> int:
        """
        获取当前队列大小

        Returns:
            当前队列中的任务数量
        """
        with self._lock:
            return len(self._queue)

    def is_empty(self) -> bool:
        """
        检查队列是否为空

        Returns:
            True: 队列为空
            False: 队列非空
        """
        with self._lock:
            return len(self._queue) == 0

    def is_full(self) -> bool:
        """
        检查队列是否已满

        Returns:
            True: 队列已满
            False: 队列未满
        """
        with self._lock:
            return len(self._queue) >= self._max_size

    def get_all_tasks(self) -> List[str]:
        """
        获取队列中所有任务的 task_id 列表

        Returns:
            任务 ID 列表（按入队顺序）
        """
        with self._lock:
            return [item.task_id for item in self._queue]

    def remove(self, task_id: str) -> bool:
        """
        从队列中移除指定任务

        Args:
            task_id: 要移除的任务标识符

        Returns:
            True: 移除成功
            False: 任务不在队列中
        """
        with self._lock:
            for i, item in enumerate(self._queue):
                if item.task_id == task_id:
                    del self._queue[i]
                    logger.info(f"Task {task_id} removed from queue")
                    break
            else:
                logger.warning(f"Task {task_id} not found in queue")
                return False
            return True

    def clear(self):
        """清空队列"""
        with self._lock:
            self._queue.clear()
            logger.info("Queue cleared")
