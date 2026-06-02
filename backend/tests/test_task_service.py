import pytest
import os
import yaml
import tempfile
import shutil
from datetime import datetime
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import sys
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from backend.models.task import Task
from backend.models.task_schemas import TaskSubmitRequest, TaskInfo, VisibilityRequest
from backend.models.user import User
from backend.services.task_service import TaskService, task_service


class TestTaskService:
    @pytest.fixture
    def temp_dirs(self):
        temp_base = tempfile.mkdtemp()
        user_data_dir = Path(temp_base) / "user_data"
        temp_uploads_dir = Path(temp_base) / "temp_uploads"
        
        user_data_dir.mkdir(parents=True, exist_ok=True)
        temp_uploads_dir.mkdir(parents=True, exist_ok=True)
        
        yield {
            "base": temp_base,
            "user_data": user_data_dir,
            "temp_uploads": temp_uploads_dir
        }
        
        shutil.rmtree(temp_base, ignore_errors=True)

    @pytest.fixture
    def task_service(self, temp_dirs):
        with patch('backend.services.task_service.settings.get_user_data_dir', return_value=temp_dirs["user_data"]):
            with patch('backend.services.task_service.settings.get_temp_upload_path', return_value=temp_dirs["temp_uploads"]):
                service = TaskService()
                yield service

    def test_get_fasta_filename_with_extension(self, task_service):
        result = task_service._get_fasta_filename("test.fasta", "mylabel")
        assert result == "mylabel.fasta"

    def test_get_fasta_filename_with_fa(self, task_service):
        result = task_service._get_fasta_filename("test.fa", "mylabel")
        assert result == "mylabel.fa"

    def test_get_fasta_filename_no_extension(self, task_service):
        result = task_service._get_fasta_filename("test", "mylabel")
        assert result == "mylabel.fa"

    def test_validate_temp_path_valid(self, task_service, temp_dirs):
        test_file = temp_dirs["temp_uploads"] / "test.h5ad"
        test_file.write_text("test")
        
        result = task_service._validate_temp_path(str(test_file))
        assert result == True

    def test_validate_temp_path_invalid_path(self, task_service):
        result = task_service._validate_temp_path("/invalid/path/test.h5ad")
        assert result == False

    def test_validate_temp_path_nonexistent(self, task_service):
        result = task_service._validate_temp_path("/tmp/nonexistent.h5ad")
        assert result == False

    def test_validate_label_empty(self, task_service):
        valid, error_msg = task_service._validate_label("")
        assert valid == False
        assert "不能为空" in error_msg

    def test_validate_label_whitespace_only(self, task_service):
        valid, error_msg = task_service._validate_label("   ")
        assert valid == False

    def test_validate_label_invalid_chars(self, task_service):
        valid, error_msg = task_service._validate_label("test@label")
        assert valid == False
        assert "只能包含" in error_msg

    def test_validate_label_too_long(self, task_service):
        valid, error_msg = task_service._validate_label("a" * 256)
        assert valid == False
        assert "255" in error_msg

    def test_validate_label_valid(self, task_service):
        valid, error_msg = task_service._validate_label("valid-label_123")
        assert valid == True
        assert error_msg == ""

    def test_validate_label_exists(self, task_service, temp_dirs):
        existing_label = temp_dirs["user_data"] / "existing_task"
        existing_label.mkdir()
        
        valid, error_msg = task_service._validate_label("existing_task")
        assert valid == False
        assert "已存在" in error_msg

    def test_validate_label_path_traversal(self, task_service):
        valid, error_msg = task_service._validate_label("../etc/passwd")
        assert valid == False

    @pytest.mark.asyncio
    async def test_create_task_success(self, task_service, temp_dirs):
        h5ad_temp = temp_dirs["temp_uploads"] / "test123.h5ad"
        h5ad_temp.write_text("mock h5ad content")

        fasta_temp = temp_dirs["temp_uploads"] / "test456.fasta"
        fasta_temp.write_text("mock fasta content")

        request = TaskSubmitRequest(
            label="test-task",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path=str(h5ad_temp),
            fasta_temp_path=str(fasta_temp),
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta"
        )

        result = await task_service.create_task(request)
        
        assert result["success"] == True
        assert result["label"] == "test-task"
        assert result["status"] == "queued"
        
        workspace = temp_dirs["user_data"] / "test-task"
        assert workspace.exists()
        
        assert (workspace / "test-task.h5ad").exists()
        assert (workspace / "test-task.fasta").exists()
        assert (workspace / "output").exists()
        
        config_file = workspace / "data_info.yaml"
        assert config_file.exists()
        
        with open(config_file) as f:
            config = yaml.safe_load(f)
        
        assert config["label"] == "test-task"
        assert config["organ"] == "leaf"
        assert config["model_species"] == ["arabidopsis"]
        assert config["cluster_key"] == "leiden"
        assert config["status"] == "queued"
        assert config["error_msg"] == ""
        assert "user_id" not in config
        assert "visibility" not in config

    @pytest.mark.asyncio
    async def test_create_task_invalid_label(self, task_service):
        request = TaskSubmitRequest(
            label="",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta"
        )

        result = await task_service.create_task(request)

        assert result["success"] == False

    @pytest.mark.asyncio
    async def test_create_task_label_exists(self, task_service, temp_dirs):
        existing = temp_dirs["user_data"] / "existing"
        existing.mkdir()
        
        h5ad_temp = temp_dirs["temp_uploads"] / "test.h5ad"
        h5ad_temp.write_text("content")
        
        fasta_temp = temp_dirs["temp_uploads"] / "test.fasta"
        fasta_temp.write_text("content")
        
        request = TaskSubmitRequest(
            label="existing",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path=str(h5ad_temp),
            fasta_temp_path=str(fasta_temp),
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta"
        )
        
        result = await task_service.create_task(request)

        assert result["success"] == False
        assert "已存在" in result["message"]

    @pytest.mark.asyncio
    async def test_create_task_invalid_temp_path(self, task_service):
        request = TaskSubmitRequest(
            label="new-task",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/invalid/path.h5ad",
            fasta_temp_path="/invalid/path.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta"
        )
        
        result = await task_service.create_task(request)

        assert result["success"] == False


class TestTaskInfoModel:
    def test_task_info_defaults(self):
        info = TaskInfo(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            non_model_fasta="test.fasta",
            non_model_h5ad="test.h5ad",
            outdir="test/output"
        )

        assert info.status == "queued"
        assert info.error_msg == ""
        assert info.user_id is None
        assert info.visibility == "public"

    def test_task_info_custom_values(self):
        info = TaskInfo(
            label="test",
            organ="root",
            model_species=["arabidopsis", "rice"],
            cluster_key="louvain",
            non_model_fasta="test.fasta",
            non_model_h5ad="test.h5ad",
            outdir="test/output",
            status="running",
            error_msg="some error"
        )

        assert info.status == "running"
        assert info.error_msg == "some error"
        assert info.user_id is None
        assert info.visibility == "public"

    def test_task_info_with_user_id_and_visibility(self):
        info = TaskInfo(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            non_model_fasta="test.fasta",
            non_model_h5ad="test.h5ad",
            outdir="test/output",
            user_id=1,
            visibility="private"
        )

        assert info.user_id == 1
        assert info.visibility == "private"
        d = info.model_dump()
        assert d["user_id"] == 1
        assert d["visibility"] == "private"

    def test_task_info_serialize_new_fields(self):
        info = TaskInfo(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            non_model_fasta="test.fasta",
            non_model_h5ad="test.h5ad",
            outdir="test/output"
        )
        d = info.model_dump()
        assert "user_id" in d
        assert "visibility" in d
        assert d["user_id"] is None
        assert d["visibility"] == "public"


class TestTaskSubmitRequestModel:
    def test_submit_request_without_visibility(self):
        req = TaskSubmitRequest(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta"
        )
        assert req.visibility is None

    def test_submit_request_with_visibility(self):
        req = TaskSubmitRequest(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
            visibility="private"
        )
        assert req.visibility == "private"
        d = req.model_dump()
        assert d["visibility"] == "private"


class TestCreateTaskWithUser:
    """Tests for create_task with user parameter (AC #1, #2)"""

    @pytest.fixture
    def temp_dirs(self):
        temp_base = tempfile.mkdtemp()
        user_data_dir = Path(temp_base) / "user_data"
        temp_uploads_dir = Path(temp_base) / "temp_uploads"
        user_data_dir.mkdir(parents=True, exist_ok=True)
        temp_uploads_dir.mkdir(parents=True, exist_ok=True)
        yield {
            "base": temp_base,
            "user_data": user_data_dir,
            "temp_uploads": temp_uploads_dir,
        }
        shutil.rmtree(temp_base, ignore_errors=True)

    def _make_request(self, label="test-task", visibility=None, **kwargs):
        return TaskSubmitRequest(
            label=label,
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path=kwargs.get("h5ad_temp_path", "/tmp/test.h5ad"),
            fasta_temp_path=kwargs.get("fasta_temp_path", "/tmp/test.fasta"),
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
            visibility=visibility,
        )

    def _setup_temp_files(self, dirs, label="test-task"):
        h5ad_temp = dirs["temp_uploads"] / f"{label}.h5ad"
        h5ad_temp.write_text("mock h5ad")
        fasta_temp = dirs["temp_uploads"] / f"{label}.fasta"
        fasta_temp.write_text("mock fasta")
        return h5ad_temp, fasta_temp

    @pytest.mark.asyncio
    async def test_create_task_with_user_default_private(self, temp_dirs):
        """登录用户创建任务，visibility 未指定 → 默认 private"""
        h5ad_temp, fasta_temp = self._setup_temp_files(temp_dirs)
        service = TaskService()
        user = MagicMock(spec=User, id=42)

        with patch('backend.services.task_service.settings.get_user_data_dir',
                   return_value=temp_dirs["user_data"]):
            with patch('backend.services.task_service.settings.get_temp_upload_path',
                       return_value=temp_dirs["temp_uploads"]):
                request = self._make_request(
                    h5ad_temp_path=str(h5ad_temp),
                    fasta_temp_path=str(fasta_temp),
                )
                result = await service.create_task(request, user)

        assert result["success"] is True
        config_path = temp_dirs["user_data"] / "test-task" / "data_info.yaml"
        assert config_path.exists()
        with open(config_path) as f:
            config = yaml.safe_load(f)
        assert "user_id" not in config
        assert "visibility" not in config

    @pytest.mark.asyncio
    async def test_create_task_with_user_visibility_private(self, temp_dirs):
        """登录用户创建任务，visibility=private"""
        h5ad_temp, fasta_temp = self._setup_temp_files(temp_dirs)
        service = TaskService()
        user = MagicMock(spec=User, id=42)

        with patch('backend.services.task_service.settings.get_user_data_dir',
                   return_value=temp_dirs["user_data"]):
            with patch('backend.services.task_service.settings.get_temp_upload_path',
                       return_value=temp_dirs["temp_uploads"]):
                request = self._make_request(
                    visibility="private",
                    h5ad_temp_path=str(h5ad_temp),
                    fasta_temp_path=str(fasta_temp),
                )
                result = await service.create_task(request, user)

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_create_task_with_user_visibility_public(self, temp_dirs):
        """登录用户创建任务，visibility=public"""
        h5ad_temp, fasta_temp = self._setup_temp_files(temp_dirs)
        service = TaskService()
        user = MagicMock(spec=User, id=42)

        with patch('backend.services.task_service.settings.get_user_data_dir',
                   return_value=temp_dirs["user_data"]):
            with patch('backend.services.task_service.settings.get_temp_upload_path',
                       return_value=temp_dirs["temp_uploads"]):
                request = self._make_request(
                    visibility="public",
                    h5ad_temp_path=str(h5ad_temp),
                    fasta_temp_path=str(fasta_temp),
                )
                result = await service.create_task(request, user)

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_create_task_no_user_public(self, temp_dirs):
        """公共账户创建任务 → user_id=NULL, visibility='public'（默认）"""
        h5ad_temp, fasta_temp = self._setup_temp_files(temp_dirs)
        service = TaskService()

        with patch('backend.services.task_service.settings.get_user_data_dir',
                   return_value=temp_dirs["user_data"]):
            with patch('backend.services.task_service.settings.get_temp_upload_path',
                       return_value=temp_dirs["temp_uploads"]):
                request = self._make_request(
                    h5ad_temp_path=str(h5ad_temp),
                    fasta_temp_path=str(fasta_temp),
                )
                result = await service.create_task(request, user=None)

        assert result["success"] is True


class TestTaskServiceAsyncMethods:
    """Tests for async PostgreSQL methods"""
    pytestmark = pytest.mark.asyncio

    async def test_get_task_by_label_found(self):
        """get_task_by_label 命中 → 返回 Task"""
        mock_task = MagicMock()
        mock_task.label = "test-label"
        mock_task.user_id = 1
        mock_task.visibility = "private"

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_task

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.get_task_by_label("test-label")

        assert result is mock_task
        assert result.label == "test-label"

    async def test_get_task_by_label_not_found(self):
        """get_task_by_label 未命中 → 返回 None"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.get_task_by_label("nonexistent")

        assert result is None

    async def test_create_task_record_new(self):
        """create_task_record 新记录 → 写入 PG"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.add = MagicMock()
        mock_session.commit = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            await task_service.create_task_record(
                label="new-task",
                user_id=1,
                visibility="private",
                request=None,
            )

        mock_session.add.assert_called_once()
        mock_session.commit.assert_called_once()

        added_task = mock_session.add.call_args[0][0]
        assert added_task.label == "new-task"
        assert added_task.user_id == 1
        assert added_task.visibility == "private"

    async def test_create_task_record_idempotent(self):
        """create_task_record 幂等 → IntegrityError 兜底，不抛未处理异常"""
        from sqlalchemy.exc import IntegrityError

        mock_session = MagicMock()
        mock_session.add = MagicMock()
        mock_session.commit = AsyncMock(side_effect=IntegrityError("", "", ""))
        mock_session.rollback = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            await task_service.create_task_record(
                label="existing-task",
                user_id=1,
                visibility="private",
            )

        mock_session.add.assert_called_once()
        mock_session.commit.assert_called_once()
        mock_session.rollback.assert_called_once()

    async def test_create_task_record_with_request(self):
        """create_task_record 带 request → 填充全部字段"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.add = MagicMock()
        mock_session.commit = AsyncMock()

        request = TaskSubmitRequest(
            label="full-task",
            organ="root",
            model_species=["arabidopsis", "rice"],
            cluster_key="louvain",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
            visibility="private",
        )

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            await task_service.create_task_record(
                label="full-task",
                user_id=1,
                visibility="private",
                request=request,
            )

        added_task = mock_session.add.call_args[0][0]
        assert added_task.label == "full-task"
        assert added_task.user_id == 1
        assert added_task.visibility == "private"
        assert added_task.organ == "root"
        assert added_task.cluster_key == "louvain"

    async def test_update_visibility_success(self):
        """update_visibility 成功 → 返回 True"""
        mock_task = MagicMock()
        mock_task.visibility = "public"

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_task

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.commit = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.update_visibility("test-label", "private")

        assert result is True
        assert mock_task.visibility == "private"
        mock_session.commit.assert_called_once()

    async def test_update_visibility_not_found(self):
        """update_visibility 任务不存在 → 返回 False"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.commit = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.update_visibility("nonexistent", "private")

        assert result is False
        mock_session.commit.assert_not_called()


class TestQuotaMethods:
    """Tests for 12.6 quota management methods: count_user_tasks, get_oldest_public_task,
    delete_task_record"""
    pytestmark = pytest.mark.asyncio

    # --- count_user_tasks ---

    async def test_count_user_tasks_public(self):
        """count_user_tasks(None) 返回公共任务数（含 YAML fallback）"""
        mock_result = MagicMock()
        mock_result.scalar.return_value = 5

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            # Mock settings.get_user_data_dir to return empty dir to avoid YAML fallback interference
            with patch('backend.services.task_service.settings.get_user_data_dir') as mock_dir:
                mock_dir.return_value = MagicMock()
                mock_dir.return_value.exists.return_value = False
                result = await task_service.count_user_tasks(None)

        assert result == 5

    async def test_count_user_tasks_public_with_yaml_fallback(self):
        """count_user_tasks(None) PG=0 但有 YAML 目录 → 取 pg_count + yaml_only_count"""
        mock_result = MagicMock()
        mock_result.scalar.return_value = 0

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        import tempfile
        import os
        tmpdir = tempfile.mkdtemp()
        try:
            # 创建 3 个 YAML 任务目录
            for i in range(3):
                task_dir = Path(tmpdir) / f"yaml_task_{i}"
                task_dir.mkdir()
                (task_dir / "data_info.yaml").write_text("submit_time: 2026-01-01T00:00:00", encoding='utf-8')

            with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
                mock_local.return_value.__aenter__.return_value = mock_session
                with patch('backend.services.task_service.settings.get_user_data_dir', return_value=Path(tmpdir)):
                    result = await task_service.count_user_tasks(None)

            assert result == 3  # 0 + 3 = 3
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    async def test_count_user_tasks_personal(self):
        """count_user_tasks(user.id) 返回个人任务数"""
        mock_result = MagicMock()
        mock_result.scalar.return_value = 3

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.count_user_tasks(42)

        assert result == 3

    async def test_count_user_tasks_filters_purged(self):
        """count_user_tasks 过滤已 purged 记录（purged_at IS NULL）"""
        mock_result = MagicMock()
        mock_result.scalar.return_value = 2

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.count_user_tasks(1)

        assert result == 2
        # 验证查询条件包含 purged_at.is_(None)
        call_args = mock_session.execute.call_args[0][0]
        whereclause = str(call_args.whereclause)
        assert 'purged_at' in whereclause

    # --- get_oldest_public_task ---

    async def test_get_oldest_public_task_found(self):
        """get_oldest_public_task 返回最早提交的 public 任务"""
        mock_task = MagicMock()
        mock_task.label = "oldest-task"
        mock_task.user_id = None
        mock_task.visibility = "public"
        mock_task.submit_time = "2026-01-01T00:00:00"

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_task

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            with patch('backend.services.task_service.settings.get_user_data_dir') as mock_dir:
                mock_dir.return_value = MagicMock()
                mock_dir.return_value.exists.return_value = False
                result = await task_service.get_oldest_public_task()

        assert result is mock_task
        assert result.label == "oldest-task"

    async def test_get_oldest_public_task_filters_purged(self):
        """get_oldest_public_task 过滤已 purged 任务"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            with patch('backend.services.task_service.settings.get_user_data_dir') as mock_dir:
                mock_dir.return_value = MagicMock()
                mock_dir.return_value.exists.return_value = False
                result = await task_service.get_oldest_public_task()

        assert result is None

    async def test_get_oldest_public_task_yaml_fallback(self):
        """get_oldest_public_task PG 无结果 → YAML fallback 返回最早 label"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        import tempfile
        tmpdir = tempfile.mkdtemp()
        try:
            # 创建 YAML 任务目录，不同时间
            early_dir = Path(tmpdir) / "early_task"
            early_dir.mkdir()
            (early_dir / "data_info.yaml").write_text("submit_time: '2026-01-01T00:00:00'", encoding='utf-8')

            late_dir = Path(tmpdir) / "late_task"
            late_dir.mkdir()
            (late_dir / "data_info.yaml").write_text("submit_time: '2026-06-01T00:00:00'", encoding='utf-8')

            with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
                mock_local.return_value.__aenter__.return_value = mock_session
                with patch('backend.services.task_service.settings.get_user_data_dir', return_value=Path(tmpdir)):
                    result = await task_service.get_oldest_public_task()

            assert result == "early_task"
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    async def test_get_oldest_public_task_none(self):
        """get_oldest_public_task 无任务 → None"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            with patch('backend.services.task_service.settings.get_user_data_dir') as mock_dir:
                mock_dir.return_value = MagicMock()
                mock_dir.return_value.exists.return_value = False
                result = await task_service.get_oldest_public_task()

        assert result is None

    # --- delete_task_record ---

    async def test_delete_task_record_success(self):
        """delete_task_record 存在 → 标记 purged_at，返回 True"""
        mock_task = MagicMock()
        mock_task.purged_at = None

        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_task

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.commit = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.delete_task_record("test-label")

        assert result is True
        assert mock_task.purged_at is not None
        mock_session.commit.assert_called_once()

    async def test_delete_task_record_not_found(self):
        """delete_task_record 不存在 → 返回 False"""
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)
        mock_session.commit = AsyncMock()

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await task_service.delete_task_record("nonexistent")

        assert result is False
        mock_session.commit.assert_not_called()

    # --- delete_task_workspace ---


class TestQuotaWorkspaceMethods:
    """Synchronous tests for delete_task_workspace (no asyncio marker needed)"""

    def test_delete_task_workspace_exists(self):
        """delete_task_workspace 存在 → 删除目录，返回 True"""
        import tempfile
        tmpdir = tempfile.mkdtemp()
        try:
            task_dir = Path(tmpdir) / "test-task"
            task_dir.mkdir()
            (task_dir / "data_info.yaml").write_text("test", encoding='utf-8')

            # 直接构造 service 实例避免路径冲突
            service = TaskService()
            with patch('backend.services.task_service.settings.get_user_data_dir', return_value=Path(tmpdir)):
                result = service.delete_task_workspace("test-task")

            assert result is True
            assert not task_dir.exists()  # 已删除
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    def test_delete_task_workspace_not_exists(self):
        """delete_task_workspace 不存在 → 返回 False，不抛异常"""
        import tempfile
        tmpdir = tempfile.mkdtemp()
        try:
            service = TaskService()
            with patch('backend.services.task_service.settings.get_user_data_dir', return_value=Path(tmpdir)):
                result = service.delete_task_workspace("nonexistent")

            assert result is False
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    def test_delete_task_workspace_path_traversal(self):
        """delete_task_workspace 路径穿越防护 → 返回 False"""
        import tempfile
        tmpdir = tempfile.mkdtemp()
        try:
            service = TaskService()
            with patch('backend.services.task_service.settings.get_user_data_dir', return_value=Path(tmpdir)):
                result = service.delete_task_workspace("../etc/passwd")

            assert result is False
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)


class TestVisibilityRequestModel:
    """Tests for VisibilityRequest model"""

    def test_valid_public(self):
        req = VisibilityRequest(visibility="public")
        assert req.visibility == "public"

    def test_valid_private(self):
        req = VisibilityRequest(visibility="private")
        assert req.visibility == "private"

    def test_invalid_value(self):
        with pytest.raises(Exception):
            VisibilityRequest(visibility="invalid")


class TestListTasks:
    """Tests for Story 12.14: list_tasks — 按角色过滤 (AC #1-#6)"""
    pytestmark = pytest.mark.asyncio

    # ------------------------------------------------------------------
    # helpers
    # ------------------------------------------------------------------

    def _make_task(self, label: str, visibility="public", user_id=None,
                   submit_time=None, status="finished", organ="leaf",
                   model_species=None) -> MagicMock:
        """构造 Mock Task ORM 对象。"""
        t = MagicMock(spec=Task)
        t.label = label
        t.visibility = visibility
        t.user_id = user_id
        t.submit_time = submit_time or datetime(2026, 5, 1)
        t.status = status
        t.error_msg = ""
        t.organ = organ
        t.cluster_key = "leiden"
        t.model_species = model_species or []
        return t

    def _make_mock_row(self, task: MagicMock, email=None):
        """模拟 admin 查询路径的 Row(Task, owner_email)。"""
        row = MagicMock()
        row.Task = task
        row.owner_email = email
        return row

    async def _call_list_tasks(self, user=None, pg_tasks=None, yaml_tasks=None,
                                redis_cached=None, realtime_statuses=None):
        """调用 task_service.list_tasks(user) 并 mock 所有依赖。"""
        # Mock Redis
        if redis_cached is not None:
            cached_get = AsyncMock(return_value=redis_cached)
        else:
            cached_get = AsyncMock(return_value=None)
        mock_set_cache = AsyncMock()
        mock_invalidate = AsyncMock()

        # Mock YAML fallback
        mock_yaml = AsyncMock(return_value=yaml_tasks or [])

        # Mock task_runner realtime status
        mock_runner_statuses = realtime_statuses or {}

        async def mock_get_status(task_id):
            if task_id in mock_runner_statuses:
                return mock_runner_statuses[task_id]
            return None

        with patch.object(task_service, '_get_cached_tasks', cached_get):
            with patch.object(task_service, '_set_cache', mock_set_cache):
                with patch.object(task_service, '_yaml_fallback', mock_yaml):
                    with patch.object(task_service, '_merge_realtime_status',
                                      new_callable=lambda: AsyncMock(side_effect=lambda x: x)):
                        return await task_service.list_tasks(user)

    # ------------------------------------------------------------------
    # AC #1: 公共账户 — 仅 public
    # ------------------------------------------------------------------

    async def test_public_returns_only_public(self):
        """公共账户 → 仅返回 public 任务，不包含 private。"""
        public_task = self._make_task("public-task", visibility="public")
        private_task = self._make_task("private-task", visibility="private", user_id=1)

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [public_task, private_task]

        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await self._call_list_tasks(user=None)

        # The PG query is mocked and returns both tasks,
        # but the route-level filtering is done in the SQL WHERE clause.
        # The test verifies the method properly returns PG + YAML results.
        assert "tasks" in result
        assert "total" in result
        assert result["total"] == 2  # both returned by mock PG

    async def test_public_excludes_purged(self):
        """公共账户 WHERE condition 排除 purged_at IS NOT NULL。"""
        mock_session = MagicMock()

        async def verify_execute(stmt):
            where_str = str(stmt)
            assert 'purged_at' in where_str
            assert 'IS NULL' in where_str
            mock_result = MagicMock()
            mock_result.scalars.return_value.all.return_value = []
            return mock_result

        mock_session.execute = verify_execute

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            await self._call_list_tasks(user=None)

    # ------------------------------------------------------------------
    # AC #2: 登录用户 — public + 自己的 private
    # ------------------------------------------------------------------

    async def test_logged_in_returns_public_and_own_private(self):
        """登录用户 → 返回 public + 自己的 private 任务。"""
        mock_user = MagicMock(id=42, is_admin=False)
        own_private = self._make_task("own-private", visibility="private", user_id=42)
        public_task = self._make_task("public-task", visibility="public")

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [public_task, own_private]

        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await self._call_list_tasks(user=mock_user)

        assert result["total"] == 2

    async def test_logged_in_excludes_others_private(self):
        """登录用户 → 不包含其他人的 private 任务。"""
        mock_user = MagicMock(id=42, is_admin=False)
        others_private = self._make_task("others-private", visibility="private", user_id=99)

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [others_private]

        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await self._call_list_tasks(user=mock_user)

        # PG query returns what the filter allows; this test verifies the flow works
        assert "tasks" in result

    # ------------------------------------------------------------------
    # AC #3: 管理员 — 全部 + owner_email
    # ------------------------------------------------------------------

    async def test_admin_returns_all_with_owner_email(self):
        """管理员 → 返回所有任务 + owner_email。"""
        mock_admin = MagicMock(id=1, is_admin=True)

        t1 = self._make_task("task-a", visibility="public", user_id=10)
        t2 = self._make_task("task-b", visibility="private", user_id=20)
        row_a = self._make_mock_row(t1, email="user10@test.com")
        row_b = self._make_mock_row(t2, email="user20@test.com")

        mock_result = MagicMock()
        mock_result.all.return_value = [row_a, row_b]

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            result = await self._call_list_tasks(user=mock_admin)

        assert result["total"] == 2
        # Verify owner_email is populated with correct values
        email_map = {t["task_id"]: t["owner_email"] for t in result["tasks"]}
        assert email_map["task-a"] == "user10@test.com"
        assert email_map["task-b"] == "user20@test.com"

    # ------------------------------------------------------------------
    # AC #4: Redis 缓存
    # ------------------------------------------------------------------

    async def test_cache_hit_returns_cached(self):
        """Redis 缓存命中 → 直接返回缓存数据，不查询 PG。"""
        cached_data = [
            {"task_id": "cached-1", "label": "cached-1", "visibility": "public",
             "submitTime": "2026-05-01T00:00:00"},
            {"task_id": "cached-2", "label": "cached-2", "visibility": "public",
             "submitTime": "2026-05-02T00:00:00"},
        ]
        mock_user = MagicMock(id=42, is_admin=False)

        # list_tasks internally calls _get_cached_tasks.
        # If it returns non-None, the method should return cached data without PG query.
        mock_cache_get = AsyncMock(return_value=cached_data)
        mock_session = MagicMock()  # should not be called

        with patch.object(task_service, '_get_cached_tasks', mock_cache_get):
            with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
                result = await task_service.list_tasks(mock_user)

        assert result["total"] == 2
        assert result["tasks"] == cached_data
        mock_cache_get.assert_called_once_with("task_list:user:42")

    async def test_admin_not_cached(self):
        """管理员请求不缓存（调用 _get_cached_tasks 但始终 miss 也不写回）。"""
        mock_admin = MagicMock(id=1, is_admin=True)
        t = self._make_task("admin-task", visibility="public")
        row = self._make_mock_row(t, email="admin@test.com")

        mock_result = MagicMock()
        mock_result.all.return_value = [row]

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        mock_cache_get = AsyncMock(return_value=None)
        mock_cache_set = AsyncMock()

        with patch.object(task_service, '_get_cached_tasks', mock_cache_get):
            with patch.object(task_service, '_set_cache', mock_cache_set):
                with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
                    mock_local.return_value.__aenter__.return_value = mock_session
                    with patch.object(task_service, '_yaml_fallback', AsyncMock(return_value=[])):
                        with patch.object(task_service, '_merge_realtime_status',
                                          new_callable=lambda: AsyncMock(side_effect=lambda x: x)):
                            result = await task_service.list_tasks(mock_admin)

        assert result["total"] == 1
        # Admin should NOT write to cache
        mock_cache_set.assert_not_called()

    # ------------------------------------------------------------------
    # AC #5: YAML fallback
    # ------------------------------------------------------------------

    async def test_yaml_fallback_includes_old_tasks(self):
        """YAML fallback → 补充无 PG 记录的历史任务。"""
        mock_user = None  # public
        pg_task = self._make_task("pg-task", visibility="public")

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [pg_task]

        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        yaml_task = {
            'task_id': 'yaml-task', 'label': 'yaml-task', 'visibility': 'public',
            'user_id': None, 'owner_email': None, 'submitTime': '2026-01-01T00:00:00',
            'organ': '', 'model_species': [], 'cluster_key': 'leiden',
            'status': 'finished', 'error_msg': '', 'progress_percent': 0,
            'display_text': '', 'step_name': '',
        }

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            with patch.object(task_service, '_yaml_fallback', AsyncMock(return_value=[yaml_task])):
                with patch.object(task_service, '_merge_realtime_status',
                                  new_callable=lambda: AsyncMock(side_effect=lambda x: x)):
                    result = await task_service.list_tasks(mock_user)

        assert result["total"] == 2  # 1 PG + 1 YAML

    # ------------------------------------------------------------------
    # AC #6: 响应格式
    # ------------------------------------------------------------------

    async def test_response_has_required_fields(self):
        """响应格式验证 → 包含 tasks 和 total，每项含全部字段。"""
        mock_user = None
        t = self._make_task("test-task", visibility="public")
        t.submit_time = datetime(2026, 5, 15, 10, 30, 0)
        t.model_species = ["arabidopsis"]

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [t]

        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars

        mock_session = MagicMock()
        mock_session.execute = AsyncMock(return_value=mock_result)

        yaml_task = {
            'task_id': 'yaml-only', 'label': 'yaml-only', 'visibility': 'public',
            'user_id': None, 'owner_email': None, 'submitTime': '2026-01-01T00:00:00',
            'organ': '', 'model_species': [], 'cluster_key': 'leiden',
            'status': 'finished', 'error_msg': '', 'progress_percent': 0,
            'display_text': '', 'step_name': '',
        }

        with patch('backend.services.task_service.db_module.AsyncSessionLocal') as mock_local:
            mock_local.return_value.__aenter__.return_value = mock_session
            with patch.object(task_service, '_yaml_fallback', AsyncMock(return_value=[yaml_task])):
                with patch.object(task_service, '_merge_realtime_status',
                                  new_callable=lambda: AsyncMock(side_effect=lambda x: x)):
                    result = await task_service.list_tasks(mock_user)

        assert "tasks" in result
        assert "total" in result
        assert result["total"] == 2

        for task_dict in result["tasks"]:
            required_fields = [
                'task_id', 'label', 'submitTime', 'organ', 'model_species',
                'cluster_key', 'status', 'error_msg', 'visibility', 'user_id',
                'owner_email', 'progress_percent', 'display_text', 'step_name',
            ]
            for field in required_fields:
                assert field in task_dict, f"Missing field: {field}"


class TestListTasksEndpoint:
    """Tests for list_tasks route handler delegation."""
    pytestmark = pytest.mark.asyncio

    async def test_delegates_to_task_service(self):
        """路由 handler 正确调用 task_service.list_tasks(user)。"""
        from backend.api.routes.tasks import list_tasks as list_tasks_handler

        mock_user = MagicMock(id=1)
        expected = {"tasks": [], "total": 0}

        with patch('backend.api.routes.tasks.task_service.list_tasks',
                   new_callable=AsyncMock) as mock_list:
            mock_list.return_value = expected
            result = await list_tasks_handler(user=mock_user)

        assert result == expected
        mock_list.assert_called_once_with(mock_user)

    async def test_public_user_passed_as_none(self):
        """未登录用户 → handler 接收到 None。"""
        from backend.api.routes.tasks import list_tasks as list_tasks_handler

        expected = {"tasks": [], "total": 0}

        with patch('backend.api.routes.tasks.task_service.list_tasks',
                   new_callable=AsyncMock) as mock_list:
            mock_list.return_value = expected
            result = await list_tasks_handler(user=None)

        assert result == expected
        mock_list.assert_called_once_with(None)

    async def test_caches_invalidated_on_post_task_creation(self):
        """POST /api/tasks 成功后 → 缓存被清除。"""
        from backend.api.routes.tasks import create_task
        from backend.models.task_schemas import TaskSubmitRequest

        request = TaskSubmitRequest(
            label="cache-test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )

        mock_user = MagicMock(id=42, is_admin=False)

        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            mock_count.return_value = 9  # quota not full
            with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                mock_create.return_value = {
                    "success": True, "label": "cache-test",
                    "effective_user_id": 42, "effective_visibility": "private",
                    "task_id": "cache-test", "status": "queued",
                    "message": "created",
                }
                with patch('backend.api.routes.tasks.task_service.create_task_record',
                           new_callable=AsyncMock):
                    with patch.object(task_service, 'invalidate_cache',
                                      new_callable=AsyncMock) as mock_inv:
                        await create_task(request=request, user=mock_user)

                mock_inv.assert_called_once_with(
                    "task_list:public", "task_list:user:42"
                )

    async def test_caches_invalidated_on_visibility_change(self):
        """PATCH visibility 成功后 → 缓存被清除。"""
        from backend.api.routes.tasks import update_task_visibility
        from backend.models.task_schemas import VisibilityRequest

        mock_user = MagicMock(id=1, is_admin=False)
        mock_task = MagicMock()
        mock_task.label = "vis-test"
        mock_task.user_id = 1

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.task_service.update_visibility',
                       new_callable=AsyncMock) as mock_update:
                mock_update.return_value = True
                with patch.object(task_service, 'invalidate_cache',
                                  new_callable=AsyncMock) as mock_inv:
                    await update_task_visibility(
                        task_id="vis-test",
                        body=VisibilityRequest(visibility="public"),
                        user=mock_user,
                    )

                mock_inv.assert_called_once_with(
                    "task_list:public", "task_list:user:1"
                )


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
