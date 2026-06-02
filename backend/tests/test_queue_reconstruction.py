import os
import pytest
import tempfile
import yaml
import shutil
from pathlib import Path
from unittest.mock import patch, MagicMock


class TestReconstructRequest:
    """测试 reconstruct_request() — 接受 label 集合并入队"""

    def test_reconstruct_empty_set(self):
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()

        runner.reconstruct_request(set())

        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_single_label(self):
        from backend.services.scheduler.task_queue import TaskItem
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._task_queue.enqueue.return_value = True

        runner.reconstruct_request({"task_1"})

        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "task_1"

    def test_reconstruct_multiple_labels_sorted(self):
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._task_queue.enqueue.return_value = True

        runner.reconstruct_request({"zebra", "alpha", "mike"})

        assert runner._task_queue.enqueue.call_count == 3
        call_list = runner._task_queue.enqueue.call_args_list
        task_ids = [call[0][0].task_id for call in call_list]
        assert task_ids == sorted(["alpha", "mike", "zebra"])

    def test_reconstruct_queue_full_stops(self):
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        # First enqueue succeeds, second fails
        runner._task_queue.enqueue.side_effect = [True, False]

        runner.reconstruct_request({"task_1", "task_2", "task_3"})

        # Should stop after first failure (sorted: task_1 succeeds, task_2 fails)
        assert runner._task_queue.enqueue.call_count == 2

    def test_reconstruct_partial_failure(self):
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._task_queue.enqueue.side_effect = [True, True, False, True]

        runner.reconstruct_request({"a", "b", "c", "d"})

        # Should stop at first failure (sorted: a,b succeed, c fails, d never called)
        assert runner._task_queue.enqueue.call_count == 3
