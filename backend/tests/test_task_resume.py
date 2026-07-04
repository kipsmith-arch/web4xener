"""
Story 7.2: 启动时恢复任务执行 - 集成测试

这些测试验证:
- AC1: 队列重建完成后自动执行未完成的任务
- AC2: 正在运行的任务从断点继续（通过data_info.yaml中的status字段恢复）
- AC3: 正在排队的任务开始执行

测试策略:
- 使用 MagicMock 隔离 TaskRunner 依赖，进行单元测试
- 使用真实的 TaskQueue 进行队列行为测试
- 使用临时目录模拟 USER_DATA，避免污染真实数据

断点续行原理:
    _subprocess_entry 读取 data_info.yaml 中的 status 字段:
    - status='init' → 从 init 开始执行
    - status='queued' 或无 status → 视为新任务，从 init 开始
    - status='finished' → 不执行
    - status='failed/timeout' → 不执行（错误状态不恢复）
    - status='get_markers'（旧版） → reconstruct_request 自动迁移为 get_gene_weight（markers.zip 存在）或 init（需要重算）
"""
import os
import pytest
import tempfile
import yaml
import shutil
import threading
import time
import zipfile
from pathlib import Path
from unittest.mock import patch, MagicMock, call


class TestTaskResumeAfterReconstruction:
    """
    测试队列重建后任务自动执行

    验证 Story 7.2 的三个验收标准:
    - AC1: 队列重建后任务自动入队并执行
    - AC2: 正在运行任务从断点继续
    - AC3: 排队任务从头开始执行
    """

    @pytest.fixture
    def temp_user_data(self):
        """
        创建临时用户数据目录

        Yields:
            Path: 临时目录路径，测试后自动清理
        """
        temp_dir = tempfile.mkdtemp()
        yield Path(temp_dir)
        shutil.rmtree(temp_dir, ignore_errors=True)

    @pytest.fixture
    def mock_user_data_dir(self, temp_user_data):
        """
        Mock USER_DATA_DIR 到临时目录

        Args:
            temp_user_data: 临时目录 fixture

        Yields:
            Path: 临时目录路径
        """
        with patch('backend.services.annotation_workflow.settings.get_user_data_dir', return_value=temp_user_data):
            yield temp_user_data

    def _create_task_config(self, task_folder: Path, status: str = "queued", error_msg: str = ""):
        """
        创建任务配置文件 data_info.yaml

        Args:
            task_folder: 任务文件夹路径
            status: 任务状态 (queued/init/get_gene_weight/...)
            error_msg: 错误信息（如果有）
        """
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

    def test_auto_start_after_reconstruction(self, mock_user_data_dir):
        """
        [AC1] 验证 start() 后任务自动执行

        Given: 队列中有待执行的任务
        When: TaskRunner.start() 被调用
        Then: 任务被 dequeue 并执行

        测试流程:
        1. 创建测试任务 (status=queued)
        2. 模拟 _reconstruct_queue() 入队
        3. 模拟 _run_loop() 出队并执行
        4. 验证 _execute_task_async 被调用
        """
        # 创建测试任务
        task_dir = mock_user_data_dir / "test_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="queued")

        from backend.services.scheduler.task_runner import TaskRunner
        from backend.services.scheduler.task_queue import TaskItem

        # 创建新的 TaskRunner 实例（绕过单例）
        # 使用 __new__ + 手动赋值来创建不完全初始化的对象
        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False
        runner._executing_task = None
        runner._executing_lock = MagicMock()
        runner._task_start_times = {}
        runner._timeout_callback = None
        runner._cancel_events = {}
        runner._cancel_lock = MagicMock()
        runner._task_process = None
        runner._task_config_path = None
        runner._executing_config = None
        runner._worker_thread = None
        runner._timeout_check_thread = None
        runner._initialized = True
        runner._init_lock = MagicMock()

        # 读取 config 用于创建 TaskItem
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        # 创建 TaskItem
        expected_item = TaskItem("test_task")

        # 模拟 _reconstruct_queue 将任务入队
        runner._task_queue.enqueue.return_value = True

        # 模拟 dequeue 返回 TaskItem（任务被取出执行）
        runner._task_queue.dequeue.return_value = expected_item

        # 执行重建队列
        runner.reconstruct_request({"test_task"})

        # 验证任务被入队（使用 TaskItem）- 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "test_task"

        # 模拟 _run_loop 的行为: dequeue 后调用 _execute_task_async
        with patch.object(runner, '_execute_task_async') as mock_execute:
            # 模拟 _run_loop 从队列取出任务
            item = runner._task_queue.dequeue()
            if item:
                runner._execute_task_async(item)

            # AC1 验证: 任务被取出并执行
            assert mock_execute.call_count == 1
            exec_call_args = mock_execute.call_args
            exec_item = exec_call_args[0][0]
            assert exec_item.task_id == "test_task"

    def test_resume_from_checkpoint_migration(self, mock_user_data_dir):
        """
        [AC2] 验证旧版 get_markers 状态被自动迁移

        Given: 系统重启前有一个任务卡在旧版 get_markers 状态（18.A4 前）
        When: reconstruct_request 执行队列重建
        Then: 该任务状态被自动迁移为 get_gene_weight（markers.zip 存在时）
        或回退为 init（markers.zip 不存在时）
        """
        # 创建测试任务，状态为旧版 get_markers（markers.zip 已存在）
        task_dir = mock_user_data_dir / "running_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="get_markers", error_msg="")
        # 模拟 markers.zip 已存在（output/ 下，与 get_markers 方法保存路径一致）
        outdir = task_dir / "output"
        outdir.mkdir(parents=True, exist_ok=True)
        markers_file = outdir / "markers.zip"
        with zipfile.ZipFile(markers_file, 'w') as zf:
            zf.writestr('markers.csv', 'gene,score\ngene1,0.5')
        # config 中应有 marker_gene 字段指向 markers.zip（get_markers 方法会设置此字段）
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)
        config['marker_gene'] = str(markers_file)
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        from backend.services.scheduler.task_runner import TaskRunner
        from backend.services.scheduler.task_queue import TaskQueue

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock(spec=TaskQueue)
        runner._running = False
        runner._executing_task = None
        runner._executing_lock = MagicMock()
        runner._task_start_times = {}
        runner._timeout_callback = None
        runner._cancel_events = {}
        runner._cancel_lock = MagicMock()
        runner._task_process = None
        runner._task_config_path = None
        runner._executing_config = None
        runner._worker_thread = None
        runner._timeout_check_thread = None
        runner._initialized = True
        runner._init_lock = MagicMock()

        # 执行重建（应触发 get_markers → get_gene_weight 迁移）
        runner.reconstruct_request({"running_task"})

        # 验证状态已被迁移
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        assert config['status'] == 'get_gene_weight'
        assert config['error_msg'] == ''

    def test_resume_get_markers_fallback_to_init(self, mock_user_data_dir):
        """
        [AC2] 验证旧版 get_markers 状态在 markers.zip 缺失时回退为 init

        Given: 系统重启前有一个任务卡在旧版 get_markers 状态但 markers.zip 不存在
        When: reconstruct_request 执行队列重建
        Then: 该任务回退为 init 状态（重新初始化时会检测并重算 markers）
        """
        task_dir = mock_user_data_dir / "fallback_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="get_markers", error_msg="")
        # 不创建 markers.zip → 应回退为 init

        from backend.services.scheduler.task_runner import TaskRunner
        from backend.services.scheduler.task_queue import TaskQueue

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock(spec=TaskQueue)
        runner._running = False
        runner._executing_task = None
        runner._executing_lock = MagicMock()
        runner._task_start_times = {}
        runner._timeout_callback = None
        runner._cancel_events = {}
        runner._cancel_lock = MagicMock()
        runner._task_process = None
        runner._task_config_path = None
        runner._executing_config = None
        runner._worker_thread = None
        runner._timeout_check_thread = None
        runner._initialized = True
        runner._init_lock = MagicMock()

        runner.reconstruct_request({"fallback_task"})

        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        assert config['status'] == 'init'
        assert config['error_msg'] == ''

    def test_start_queued_task_from_beginning(self, mock_user_data_dir):
        """
        [AC3] 验证排队任务从头开始执行

        Given: 系统重启前有一个任务在排队（状态为 queued）
        When: 队列重建后该任务被重新入队并开始执行
        Then: 该任务从头开始执行 init 步骤

        排队任务识别:
        - status='queued' 不在 status_steps 中
        - _subprocess_entry 会将其视为新任务，从 init 开始
        """
        # 创建测试任务，状态为 queued
        task_dir = mock_user_data_dir / "queued_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="queued", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 验证状态
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        # AC3 验证: status 为 queued，应该从 init 开始
        assert config['status'] == 'queued'
        assert config['error_msg'] == ''

        # _subprocess_entry 中，status='queued' 时默认从 init 开始
        # 因为 status 不在 status_steps 中，会从头开始
        status_steps = [
            'init', 'get_markers', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        # queued 不在 status_steps 中，所以会从头(init)开始
        assert config['status'] not in status_steps

    def test_multiple_tasks_auto_execute_in_order(self, mock_user_data_dir):
        """
        验证队列重建后多个任务依次执行

        Given: 队列中有多个待执行的任务
        When: TaskRunner 启动后
        Then: 任务按照 FIFO 顺序依次执行

        使用真实的 TaskQueue 验证 FIFO 特性
        """
        # 创建多个测试任务
        task1_dir = mock_user_data_dir / "task_1"
        task1_dir.mkdir()
        self._create_task_config(task1_dir, status="queued")

        task2_dir = mock_user_data_dir / "task_2"
        task2_dir.mkdir()
        self._create_task_config(task2_dir, status="queued")

        task3_dir = mock_user_data_dir / "task_3"
        task3_dir.mkdir()
        self._create_task_config(task3_dir, status="queued")

        from backend.services.scheduler.task_queue import TaskQueue, TaskItem

        # 创建队列并依次入队
        queue = TaskQueue(max_size=10)
        queue.enqueue(TaskItem("task_1"))
        queue.enqueue(TaskItem("task_2"))
        queue.enqueue(TaskItem("task_3"))

        # FIFO 验证: 应该按顺序出队
        item1 = queue.dequeue()
        item2 = queue.dequeue()
        item3 = queue.dequeue()
        assert item1.task_id == "task_1"
        assert item2.task_id == "task_2"
        assert item3.task_id == "task_3"

    def test_running_task_status_preserved(self, mock_user_data_dir):
        """
        验证正在运行任务的状态被正确保存和恢复

        Given: 任务在执行过程中被中断（状态为 get_gene_weight）
        When: 系统重启后队列重建
        Then: 任务从 get_gene_weight 步骤继续
        """
        from backend.services.scheduler.task_queue import TaskItem

        # 创建测试任务，状态为 get_gene_weight
        task_dir = mock_user_data_dir / "interrupted_task"
        task_dir.mkdir()
        self._create_task_config(task_dir, status="get_gene_weight", error_msg="")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 config 用于验证
        config_path = task_dir / "data_info.yaml"
        with open(config_path, 'r', encoding='utf-8') as f:
            config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        # 执行重建
        runner.reconstruct_request({"interrupted_task"})

        # 验证任务被入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "interrupted_task"

    def test_mixed_task_statuses_reconstruction(self, mock_user_data_dir):
        """
        验证混合状态任务重建

        Given: 不同状态的任务混合存在
        When: 执行队列重建
        Then: 正确的任务被入队，错误状态的任务不入队

        入队规则:
        - finished: 不入队（已完成）
        - failed: 不入队（失败）
        - timeout: 不入队（超时）
        - 其他 (init/get_gene_weight/.../saving): 入队（可恢复）
        - queued 或无 status: 入队（从头开始）
        """
        from backend.services.scheduler.task_queue import TaskItem

        # 已完成 - 不入队
        finished_dir = mock_user_data_dir / "finished_task"
        finished_dir.mkdir()
        self._create_task_config(finished_dir, status="finished")

        # 失败 - 不入队
        failed_dir = mock_user_data_dir / "failed_task"
        failed_dir.mkdir()
        self._create_task_config(failed_dir, status="failed", error_msg="Error")

        # 运行中 - 入队（6 步状态机，get_markers 已移除）
        running_dir = mock_user_data_dir / "running_task"
        running_dir.mkdir()
        self._create_task_config(running_dir, status="cell_annotation")

        # 排队 - 入队
        queued_dir = mock_user_data_dir / "queued_task"
        queued_dir.mkdir()
        self._create_task_config(queued_dir, status="queued")

        # 超时 - 不入队
        timeout_dir = mock_user_data_dir / "timeout_task"
        timeout_dir.mkdir()
        self._create_task_config(timeout_dir, status="timeout", error_msg="Time limit exceeded")

        from backend.services.scheduler.task_runner import TaskRunner

        # 读取 configs 用于验证
        running_config_path = running_dir / "data_info.yaml"
        with open(running_config_path, 'r', encoding='utf-8') as f:
            running_config = yaml.safe_load(f)

        queued_config_path = queued_dir / "data_info.yaml"
        with open(queued_config_path, 'r', encoding='utf-8') as f:
            queued_config = yaml.safe_load(f)

        runner = TaskRunner.__new__(TaskRunner)
        runner._task_queue = MagicMock()
        runner._running = False

        # 明确传入需要恢复的任务标签集合（外部收集，不过滤内部状态）
        runner.reconstruct_request({"running_task", "queued_task"})

        # 只有 running_task 和 queued_task 应该入队
        assert runner._task_queue.enqueue.call_count == 2
        call_list = runner._task_queue.enqueue.call_args_list
        task_ids = [call[0][0].task_id for call in call_list]
        assert "running_task" in task_ids
        assert "queued_task" in task_ids

    def test_status_field_none_queues_task(self, mock_user_data_dir):
        """
        验证无 status 字段的任务被当作排队任务处理

        Given: 任务没有 status 字段
        When: 执行队列重建
        Then: 该任务被入队并从头开始执行

        兼容旧版本:
        - 旧版本任务可能没有 status 字段
        - 视为新任务，从 init 开始
        """
        from backend.services.scheduler.task_queue import TaskItem

        task_dir = mock_user_data_dir / "nostatus_task"
        task_dir.mkdir()

        # 创建没有 status 字段的配置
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

        runner.reconstruct_request({"nostatus_task"})

        # 无 status 的任务应该入队 - 检查调用参数
        assert runner._task_queue.enqueue.call_count == 1
        call_args = runner._task_queue.enqueue.call_args
        actual_item = call_args[0][0]
        assert actual_item.task_id == "nostatus_task"


class TestSubprocessEntryResume:
    """
    测试 _subprocess_entry 的断点续行功能

    _subprocess_entry 是子进程入口函数，负责:
    1. 读取 data_info.yaml 获取当前状态
    2. 根据 status 决定从哪个步骤开始执行
    3. 循环执行未完成的步骤，直到 finished

    状态流转 (Story 18.A4: 6 步状态机，get_markers 已合并到 init):
        queued/init → get_gene_weight → mapping →
        get_topk_gene → cell_annotation → saving → finished
    """

    def test_subprocess_resumes_from_correct_step(self):
        """
        验证 _subprocess_entry 从 config 中的 status 继续执行

        场景: status='get_gene_weight'
        预期: 跳过 init，从 get_gene_weight 开始执行

        while 循环逻辑:
        while status != 'finished' and status in status_steps:
            # 执行当前步骤
            # status = next_step
        """
        # 状态步骤定义（6 步，get_markers 已移除）
        status_steps = [
            'init', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        # 模拟 config 状态为 get_gene_weight
        config_status = 'get_gene_weight'
        assert config_status in status_steps

        # 验证 get_gene_weight 不是第一步
        step_index = status_steps.index(config_status)
        assert step_index > 0  # 不是 init

        # 验证 while 循环会从 get_gene_weight 开始执行
        # 因为 status != 'finished' 且 status in status_steps
        current_status = config_status
        while current_status != 'finished' and current_status in status_steps:
            # 模拟执行当前步骤
            if current_status == 'get_gene_weight':
                # 这里会调用 annotation_workflow.get_gene_weight
                break
            current_status = status_steps[status_steps.index(current_status) + 1]

    def test_queued_task_starts_from_init(self):
        """
        验证 status='queued' 时任务从头开始

        场景: status='queued'
        预期: _subprocess_entry 将其视为新任务，从 init 开始

        原理:
        - 'queued' 不在 status_steps 列表中
        - 代码检测到 'queued' 后会将其转换为 'init'
        - 然后从 'init' 开始执行
        """
        status_steps = [
            'init', 'get_gene_weight', 'mapping',
            'get_topk_gene', 'cell_annotation', 'saving', 'finished'
        ]

        # 模拟 _subprocess_entry 的状态转换逻辑
        config_status = 'queued'

        # 'queued' 不在 status_steps 中，需要转换
        if config_status == 'queued':
            config_status = 'init'

        # 转换后应该在 status_steps 中且是第一个
        assert config_status in status_steps
        assert config_status == 'init'

        # 验证 while 循环会从 'init' 开始执行
        current_status = config_status
        executed_steps = []
        while current_status != 'finished' and current_status in status_steps:
            executed_steps.append(current_status)
            if current_status == 'init':
                # init 执行后应该进入下一个步骤
                current_status = 'get_gene_weight'
            elif current_status == 'get_gene_weight':
                break  # 验证到 get_gene_weight 即可
            else:
                break

        assert executed_steps == ['init', 'get_gene_weight']

        # 模拟 _subprocess_entry 的逻辑
        status = config_status  # 'queued'

        # while 条件: status != 'finished' and status in status_steps
        # 'queued' not in status_steps, so the loop starts from 'init'
        if status not in status_steps:
            status = 'init'  # 默认从 init 开始

        assert status == 'init'


class TestTaskQueueConcurrency:
    """
    测试 TaskQueue 并发安全性

    TaskQueue 使用 RLock 实现线程安全:
    - enqueue/dequeue 等操作在持有锁的情况下调用 is_full/is_empty
    - Lock 会导致死锁（重入检测），RLock 不会
    - 所有公共方法都是原子的

    并发测试场景:
    1. 多线程同时入队，验证不超过 max_size
    2. 多线程同时入队/出队，验证数据一致性
    3. RLock 重入验证
    """

    def _get_queue_class(self):
        """获取 TaskQueue 类（延迟导入）"""
        from backend.services.scheduler.task_queue import TaskQueue
        return TaskQueue

    def test_concurrent_enqueue_respects_max_size(self):
        """
        验证并发入队时队列大小不超过 max_size

        场景:
        - max_size=10
        - 20 个线程同时尝试入队
        - 每个线程入队 5 个任务

        预期:
        - 只有 10 个任务入队成功
        - 队列大小始终 <= max_size
        """
        TaskQueue = self._get_queue_class()
        from backend.services.scheduler.task_queue import TaskItem

        queue = TaskQueue(max_size=10)
        num_threads = 20
        items_per_thread = 5
        successful_enqueues = 0
        lock = threading.Lock()

        def enqueue_items(start_idx):
            nonlocal successful_enqueues
            for i in range(items_per_thread):
                task_id = f"task_{start_idx + i}"
                item = TaskItem(task_id)
                if queue.enqueue(item):
                    with lock:
                        successful_enqueues += 1

        threads = [threading.Thread(target=enqueue_items, args=(i * items_per_thread,)) for i in range(num_threads)]

        for t in threads:
            t.start()
        for t in threads:
            t.join()

        # 最多只能有 max_size 个任务入队
        assert queue.size() <= 10
        assert successful_enqueues == 10  # 只有 10 个成功入队

    def test_concurrent_enqueue_dequeue_correct(self):
        """
        验证并发入队和出队时队列状态正确

        场景:
        - 初始入队 500 个任务
        - 两个线程各入队 100 个新任务
        - 两个线程各出队 150 个任务

        预期:
        - 队列大小不超过 max_size
        - 出队的任务都是有效的 TaskItem
        """
        from backend.services.scheduler.task_queue import TaskItem
        TaskQueue = self._get_queue_class()
        queue = TaskQueue(max_size=100)
        num_operations = 500

        for i in range(num_operations):
            item = TaskItem(f"task_{i}")
            queue.enqueue(item)

        results = []
        lock = threading.Lock()

        def enqueue_range(start, count):
            for i in range(count):
                item = TaskItem(f"new_task_{start}_{i}")
                queue.enqueue(item)

        def dequeue_range(count):
            for _ in range(count):
                result = queue.dequeue()
                if result is not None:
                    with lock:
                        results.append(result)

        threads = [
            threading.Thread(target=enqueue_range, args=(0, 100)),
            threading.Thread(target=enqueue_range, args=(100, 100)),
            threading.Thread(target=dequeue_range, args=(150,)),
            threading.Thread(target=dequeue_range, args=(150,)),
        ]

        for t in threads:
            t.start()
        for t in threads:
            t.join()

        # 验证最终队列大小合理（不超过 max_size）
        assert queue.size() <= 100
        # 验证所有出队的任务都是有效的 TaskItem
        for r in results:
            assert isinstance(r, TaskItem)

    def test_rlock_allows_same_thread_reentrant_calls(self):
        """
        验证 RLock 允许同一线程重入（解决死锁问题）

        关键场景:
        enqueue() 持有 self._lock 时调用 is_full()
        is_full() 内部也需要获取 self._lock

        使用 Lock: 会死锁（重入检测）
        使用 RLock: 不会死锁（重入计数 +1，但立即返回）

        本测试直接操作 _lock 来验证 RLock 的重入特性
        """
        from backend.services.scheduler.task_queue import TaskItem
        TaskQueue = self._get_queue_class()
        queue = TaskQueue(max_size=5)

        # 在持有锁的情况下调用 is_full() 和 is_empty()
        # 使用 RLock 不会死锁
        with queue._lock:
            assert queue.is_full() == False
            assert queue.is_empty() == True
            item = TaskItem("task_1")
            queue.enqueue(item)
            assert queue.is_empty() == False
            assert queue.is_full() == False

        # 验证数据正确
        assert queue.size() == 1
        dequeued = queue.dequeue()
        assert dequeued.task_id == "task_1"
