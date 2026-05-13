import pytest
import os
import yaml
import tempfile
import shutil
from pathlib import Path
from unittest.mock import patch, MagicMock

import sys
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from backend.models.task_schemas import TaskSubmitRequest, TaskInfo
from backend.services.task_service import TaskService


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
        with patch('backend.services.task_service.USER_DATA_DIR', temp_dirs["user_data"]):
            with patch('backend.services.task_service.TEMP_DIR', temp_dirs["temp_uploads"]):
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

    def test_create_task_success(self, task_service, temp_dirs):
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
        
        result = task_service.create_task(request)
        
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

    def test_create_task_invalid_label(self, task_service):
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
        
        result = task_service.create_task(request)
        
        assert result["success"] == False

    def test_create_task_label_exists(self, task_service, temp_dirs):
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
        
        result = task_service.create_task(request)
        
        assert result["success"] == False
        assert "已存在" in result["message"]

    def test_create_task_invalid_temp_path(self, task_service):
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
        
        result = task_service.create_task(request)
        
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


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
