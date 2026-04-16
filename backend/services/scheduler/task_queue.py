import threading
import logging
from collections import deque
from typing import Optional, List
from datetime import datetime

logger = logging.getLogger(__name__)


class TaskQueue:
    def __init__(self, max_size: int = 10):
        if max_size <= 0:
            max_size = 1
        self._queue = deque()
        self._max_size = max_size
        self._lock = threading.Lock()

    def enqueue(self, task_id: str) -> bool:
        with self._lock:
            if self.is_full():
                logger.warning(f"Queue is full, cannot enqueue task: {task_id}")
                return False
            self._queue.append(task_id)
            logger.info(f"Task {task_id} enqueued. Queue size: {len(self._queue)}")
            return True

    def dequeue(self) -> Optional[str]:
        with self._lock:
            if self.is_empty():
                return None
            task_id = self._queue.popleft()
            logger.info(f"Task {task_id} dequeued. Queue size: {len(self._queue)}")
            return task_id

    def peek(self) -> Optional[str]:
        with self._lock:
            if self.is_empty():
                return None
            return self._queue[0]

    def size(self) -> int:
        # Note: len() on deque is atomic in CPython, no lock needed for simple size check
        return len(self._queue)

    def is_empty(self) -> bool:
        # Note: len() on deque is atomic in CPython, no lock needed for simple empty check
        return len(self._queue) == 0

    def is_full(self) -> bool:
        # Note: len() on deque is atomic in CPython, no lock needed for simple full check
        return len(self._queue) >= self._max_size

    def get_all_tasks(self) -> List[str]:
        with self._lock:
            return list(self._queue)

    def remove(self, task_id: str) -> bool:
        with self._lock:
            try:
                self._queue.remove(task_id)
                logger.info(f"Task {task_id} removed from queue")
                return True
            except ValueError:
                logger.warning(f"Task {task_id} not found in queue")
                return False

    def clear(self):
        with self._lock:
            self._queue.clear()
            logger.info("Queue cleared")
