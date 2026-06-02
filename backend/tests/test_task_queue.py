import pytest
import threading
import time
from backend.services.scheduler.task_queue import TaskQueue, TaskItem


class TestTaskQueue:
    def test_enqueue_dequeue(self):
        q = TaskQueue(max_size=5)
        assert q.is_empty() is True
        assert q.size() == 0

        assert q.enqueue(TaskItem("task1"))
        assert q.size() == 1
        assert q.is_empty() is False

        assert q.enqueue(TaskItem("task2"))
        assert q.size() == 2

        task = q.dequeue()
        assert task.task_id == "task1"
        assert q.size() == 1

        task = q.dequeue()
        assert task.task_id == "task2"
        assert q.is_empty() is True

    def test_fifo_order(self):
        q = TaskQueue(max_size=10)
        q.enqueue(TaskItem("first"))
        q.enqueue(TaskItem("second"))
        q.enqueue(TaskItem("third"))

        assert q.dequeue().task_id == "first"
        assert q.dequeue().task_id == "second"
        assert q.dequeue().task_id == "third"

    def test_queue_full(self):
        q = TaskQueue(max_size=2)
        assert q.is_full() is False

        assert q.enqueue(TaskItem("task1"))
        assert q.is_full() is False

        assert q.enqueue(TaskItem("task2"))
        assert q.is_full() is True

        result = q.enqueue(TaskItem("task3"))
        assert result is False

    def test_queue_empty(self):
        q = TaskQueue(max_size=5)
        assert q.is_empty() is True
        assert q.dequeue() is None

    def test_peek(self):
        q = TaskQueue(max_size=5)
        q.enqueue(TaskItem("task1"))
        q.enqueue(TaskItem("task2"))

        assert q.peek().task_id == "task1"
        assert q.size() == 2

        q.dequeue()
        assert q.peek().task_id == "task2"

    def test_get_all_tasks(self):
        q = TaskQueue(max_size=5)
        q.enqueue(TaskItem("task1"))
        q.enqueue(TaskItem("task2"))
        q.enqueue(TaskItem("task3"))

        tasks = q.get_all_tasks()
        assert tasks == ["task1", "task2", "task3"]

    def test_remove_task(self):
        q = TaskQueue(max_size=5)
        q.enqueue(TaskItem("task1"))
        q.enqueue(TaskItem("task2"))
        q.enqueue(TaskItem("task3"))

        result = q.remove("task2")
        assert result is True
        assert q.size() == 2
        assert q.get_all_tasks() == ["task1", "task3"]

        result = q.remove("nonexistent")
        assert result is False

    def test_clear(self):
        q = TaskQueue(max_size=5)
        q.enqueue(TaskItem("task1"))
        q.enqueue(TaskItem("task2"))

        q.clear()
        assert q.is_empty() is True
        assert q.size() == 0

    def test_thread_safety(self):
        q = TaskQueue(max_size=1000)
        num_threads = 10
        tasks_per_thread = 100

        def worker(thread_id):
            for i in range(tasks_per_thread):
                task_id = f"t{thread_id}_{i}"
                q.enqueue(TaskItem(task_id))

        threads = [threading.Thread(target=worker, args=(i,)) for i in range(num_threads)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        expected_size = num_threads * tasks_per_thread
        assert q.size() == expected_size

        tasks = set()
        for _ in range(expected_size):
            task = q.dequeue()
            if task:
                tasks.add(task.task_id)

        assert len(tasks) == expected_size
