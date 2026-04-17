import os
import pytest
import tempfile
import yaml
import shutil
from pathlib import Path
from unittest.mock import patch, MagicMock


class TestQueueReconstruction:
    """测试任务队列重建功能"""

    @pytest.fixture
    def temp_user_data(self):
        """创建临时用户数据目录"""
        temp_dir = tempfile.mkdtemp()
        yield Path(temp_dir)
        shutil.rmtree(temp_dir, ignore_errors=True)

    @pytest.fixture
    def mock_user_data_dir(self, temp_user_data):
        """Mock USER_DATA_DIR到临时目录"""
        with patch('backend.services.annotation_workflow.USER_DATA_DIR', temp_user_data):
            yield temp_user_data

    def _create_task_config(self, task_folder: Path, status: str = "queued", error_msg: str = ""):
        """创建任务配置文件"""
        config = {
            "label": task_folder.name,
            "status": status,
            "error_msg": error_msg,
            "organ": "Leaf",
            "model_species": ["Oryza_sativa"],
            "cluster_key": "leiden"
        }
        with open(task_folder / "data_info.yaml", 'w', encoding='utf-8') as f:
            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

    def test_reconstruct_empty_dir(self, mock_user_data_dir):
        """测试USER_DATA为空目录"""
        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 队列的enqueue不应该被调用
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_no_valid_tasks(self, mock_user_data_dir):
        """测试USER_DATA存在但无有效任务(只有output目录)"""
        # 创建output目录(不是任务文件夹)
        output_dir = mock_user_data_dir / "output"
        output_dir.mkdir()

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 队列的enqueue不应该被调用
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_with_finished_task(self, mock_user_data_dir):
        """测试包含已完成任务，不应入队"""
        task_dir = mock_user_data_dir / "finished_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="finished", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 已完成任务不应该入队
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_with_failed_task(self, mock_user_data_dir):
        """测试包含失败任务，不应入队"""
        task_dir = mock_user_data_dir / "failed_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="failed", error_msg="Some error occurred")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 失败任务不应该入队
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_with_failed_task_no_error_msg(self, mock_user_data_dir):
        """测试包含失败任务(无error_msg)，不应入队"""
        task_dir = mock_user_data_dir / "failed_task_no_msg"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="failed", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 失败任务不应该入队（即使error_msg为空）
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_with_cancelled_task(self, mock_user_data_dir):
        """测试包含取消任务，不应入队"""
        task_dir = mock_user_data_dir / "cancelled_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="cancelled", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 取消任务不应该入队
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_with_running_task(self, mock_user_data_dir):
        """测试包含正在运行的任务，应入队并从断点继续"""
        from backend.services.scheduler.task_queue import TaskItem

        task_dir = mock_user_data_dir / "running_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="get_markers", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 用于验证
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 正在运行的任务应该入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "running_task"
        assert actual_item.config['status'] == "get_markers"

    def test_reconstruct_with_queued_task(self, mock_user_data_dir):
        """测试包含排队任务，应入队"""
        from backend.services.scheduler.task_queue import TaskItem

        task_dir = mock_user_data_dir / "queued_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="queued", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 用于验证
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 排队任务应该入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "queued_task"
        assert actual_item.config['status'] == "queued"

    def test_reconstruct_with_no_status_task(self, mock_user_data_dir):
        """测试无status字段的任务，应入队(视为排队)"""
        from backend.services.scheduler.task_queue import TaskItem

        task_dir = mock_user_data_dir / "nostatus_task"
        task_dir.mkdir()
        config = {
            "label": task_dir.name,
            "error_msg": "",
            "organ": "Leaf"
        }
        with open(task_dir / "data_info.yaml", 'w', encoding='utf-8') as f:
            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 无status的任务也应该入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "nostatus_task"

    def test_reconstruct_multiple_tasks(self, mock_user_data_dir):
        """测试重建多个任务"""
        from backend.services.scheduler.task_queue import TaskItem

        # 已完成任务
        finished_dir = mock_user_data_dir / "finished_task"
        finished_dir.mkdir()
        self._create_task_config(finished_dir, status="finished")

        # 失败任务
        failed_dir = mock_user_data_dir / "failed_task"
        failed_dir.mkdir()
        self._create_task_config(failed_dir, status="failed", error_msg="error")

        # 正在运行的任务
        running_dir = mock_user_data_dir / "running_task"
        running_dir.mkdir()
        self._create_task_config(running_dir, status="get_gene_weight")

        # 排队任务
        queued_dir = mock_user_data_dir / "queued_task"
        queued_dir.mkdir()
        self._create_task_config(queued_dir, status="queued")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 只有running和queued任务应该入队，共2次
        assert runner._task_queue.enqueue.call_count == 2
        # 检查入队的任务ID
        call_list = runner._task_queue.enqueue.call_args_list
        task_ids = [call[0][0].task_id for call in call_list]
        assert "running_task" in task_ids
        assert "queued_task" in task_ids

    def test_reconstruct_queue_full(self, mock_user_data_dir):
        """测试队列已满时的处理"""
        from backend.services.scheduler.task_queue import TaskItem

        task_dir = mock_user_data_dir / "task1"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="queued")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 用于验证
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._task_queue.enqueue.return_value = False  # 队列已满
        runner._running = False

        runner._reconstruct_queue()

        # 队列满时应该记录警告 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "task1"

    def test_reconstruct_invalid_yaml(self, mock_user_data_dir):
        """测试data_info.yaml格式错误"""
        task_dir = mock_user_data_dir / "bad_task"
        task_dir.mkdir()
        with open(task_dir / "data_info.yaml", 'w', encoding='utf-8') as f:
            f.write("invalid: yaml: content: [}")

        from backend.services.scheduler.task_runner import TaskRunner

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 格式错误的文件应该被跳过，不入队任何任务
        runner._task_queue.enqueue.assert_not_called()

    def test_reconstruct_skips_subdirs(self, mock_user_data_dir):
        """测试跳过output、refine_output等子目录"""
        from backend.services.scheduler.task_queue import TaskItem

        # 创建output子目录
        output_dir = mock_user_data_dir / "task1" / "output"
        output_dir.mkdir(parents=True)

        # 创建有效任务
        task_dir = mock_user_data_dir / "valid_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="queued")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 用于验证
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        runner._reconstruct_queue()

        # 验证任务被入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]  # 第一个位置参数
        assert actual_item.task_id == "valid_task"
        assert actual_item.config['status'] == "queued"
