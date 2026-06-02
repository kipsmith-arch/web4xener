"""Tests for database module, ORM models, and YAML migration"""
import json
import tempfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import yaml

import sys
sys.path.insert(0, str(Path(__file__).parent.parent.parent))


class TestUserModel:
    def test_user_table_name(self):
        from backend.models.user import User
        assert User.__tablename__ == "users"

    def test_user_columns(self):
        from backend.models.user import User
        cols = {c.name for c in User.__table__.columns}
        assert cols >= {"id", "email", "is_admin", "created_at", "last_login_at"}

    def test_user_email_unique(self):
        from backend.models.user import User
        email_col = User.__table__.columns["email"]
        assert email_col.unique is True


class TestVerificationCodeModel:
    def test_vc_table_name(self):
        from backend.models.verification_code import VerificationCode
        assert VerificationCode.__tablename__ == "verification_codes"

    def test_vc_columns(self):
        from backend.models.verification_code import VerificationCode
        cols = {c.name for c in VerificationCode.__table__.columns}
        assert cols >= {"id", "email", "code", "created_at", "expires_at", "used"}


class TestTaskModel:
    def test_task_table_name(self):
        from backend.models.task import Task
        assert Task.__tablename__ == "tasks"

    def test_task_columns(self):
        from backend.models.task import Task
        cols = {c.name for c in Task.__table__.columns}
        assert cols >= {
            "id", "label", "user_id", "visibility", "organ",
            "model_species", "cluster_key", "status", "error_msg",
            "submit_time", "outdir", "non_model_fasta", "non_model_h5ad",
        }

    def test_task_visibility_default(self):
        from backend.models.task import Task
        vis_col = Task.__table__.columns["visibility"]
        assert vis_col.default.arg == "public"

    def test_task_status_default(self):
        from backend.models.task import Task
        status_col = Task.__table__.columns["status"]
        assert status_col.default.arg == "queued"

    def test_task_model_species_property_get(self):
        from backend.models.task import Task
        task = Task()
        task._model_species = json.dumps(["Oryza_sativa", "Zea_mays"])
        assert task.model_species == ["Oryza_sativa", "Zea_mays"]

    def test_task_model_species_property_get_empty(self):
        from backend.models.task import Task
        task = Task()
        assert task.model_species == []

    def test_task_model_species_property_get_invalid_json(self):
        from backend.models.task import Task
        task = Task()
        task._model_species = "not-json"
        assert task.model_species == []

    def test_task_model_species_property_set(self):
        from backend.models.task import Task
        task = Task()
        task.model_species = ["Oryza_sativa"]
        assert task._model_species == '["Oryza_sativa"]'

    def test_task_model_species_property_set_none(self):
        from backend.models.task import Task
        task = Task()
        task.model_species = None
        assert task._model_species is None

    def test_task_model_species_property_set_empty_list(self):
        from backend.models.task import Task
        task = Task()
        task.model_species = []
        assert task._model_species == "[]"
        assert task.model_species == []

    def test_task_label_unique(self):
        from backend.models.task import Task
        label_col = Task.__table__.columns["label"]
        assert label_col.unique is True

    def test_task_user_id_foreign_key(self):
        from backend.models.task import Task
        fk = list(Task.__table__.columns["user_id"].foreign_keys)[0]
        assert fk.column.table.name == "users"
        assert fk.column.name == "id"


class TestTaskSchemas:
    def test_task_schemas_import_from_new_location(self):
        from backend.models.task_schemas import TaskSubmitRequest, TaskSubmitResponse, TaskInfo
        req = TaskSubmitRequest(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )
        assert req.label == "test"
        assert req.organ == "leaf"

    def test_task_info_defaults(self):
        from backend.models.task_schemas import TaskInfo
        info = TaskInfo(
            label="test",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            non_model_fasta="/tmp/test.fasta",
            non_model_h5ad="/tmp/test.h5ad",
            outdir="/tmp/test/output",
        )
        assert info.status == "queued"
        assert info.error_msg == ""


class TestConfigExtension:
    def test_new_config_fields_exist(self):
        from backend.core.config import Settings
        s = Settings()
        assert hasattr(s, "database_url")
        assert hasattr(s, "redis_url")
        assert hasattr(s, "jwt_secret")
        assert hasattr(s, "jwt_expiration_days")
        assert hasattr(s, "admin_emails")
        assert hasattr(s, "admin_password_hash")
        assert hasattr(s, "smtp_host")
        assert hasattr(s, "smtp_port")
        assert hasattr(s, "smtp_user")
        assert hasattr(s, "smtp_password")
        assert hasattr(s, "email_from")
        assert hasattr(s, "redis_socket_timeout")
        assert hasattr(s, "redis_socket_connect_timeout")

    def test_config_default_types(self, monkeypatch):
        from backend.core.config import Settings
        s = Settings()
        assert isinstance(s.database_url, str)
        assert isinstance(s.redis_url, str)
        assert isinstance(s.jwt_expiration_days, int)
        assert isinstance(s.smtp_port, int)
        assert isinstance(s.redis_socket_timeout, int)
        assert isinstance(s.redis_socket_connect_timeout, int)
        assert isinstance(s.jwt_secret, str)
        assert isinstance(s.admin_emails, str)
        assert isinstance(s.admin_password_hash, str)
        assert isinstance(s.email_from, str)


class TestDatabaseModule:
    def test_import_database_module(self):
        from backend.core import database as db_module
        from backend.core.database import Base, get_db, get_redis
        assert Base is not None
        assert get_db is not None
        assert get_redis is not None
        # Lazy-init vars exist but are None until init_db/init_redis called
        assert hasattr(db_module, "engine")
        assert hasattr(db_module, "AsyncSessionLocal")
        assert hasattr(db_module, "redis_client")

    def test_base_is_declarative(self):
        from backend.core.database import Base
        from sqlalchemy.orm import DeclarativeBase
        assert issubclass(Base, DeclarativeBase)


class TestYamlMigration:
    @pytest.fixture
    def mock_user_data(self):
        with tempfile.TemporaryDirectory() as tmp:
            user_data = Path(tmp) / "user_data"
            user_data.mkdir()

            # Create task directories with data_info.yaml
            for i, (label, status) in enumerate([
                ("task_public_1", "finished"),
                ("task_public_2", "failed"),
            ]):
                task_dir = user_data / label
                task_dir.mkdir()
                config = {
                    "label": label,
                    "organ": "Leaf",
                    "model_species": ["Oryza_sativa"],
                    "cluster_key": "leiden",
                    "status": status,
                    "error_msg": "some error" if status == "failed" else "",
                    "outdir": f"{label}/output",
                    "non_model_fasta": f"{label}/{label}.fasta",
                    "non_model_h5ad": f"{label}/{label}.h5ad",
                }
                with open(task_dir / "data_info.yaml", "w") as f:
                    yaml.dump(config, f)

            yield user_data

    @pytest.mark.asyncio
    async def test_migration_skips_when_no_user_data(self):
        from backend.core.database import migrate_yaml_tasks_to_db
        with patch("backend.core.database.settings") as mock_settings:
            mock_settings.get_user_data_dir.return_value = Path("/nonexistent/path")
            # Should not raise
            await migrate_yaml_tasks_to_db()

    @pytest.mark.asyncio
    async def test_migration_inserts_new_tasks(self, mock_user_data):
        from backend.core.database import migrate_yaml_tasks_to_db
        from backend.models.task import Task

        inserted_tasks = []

        async def mock_commit(self):
            pass

        with patch("backend.core.database.settings") as mock_settings:
            mock_settings.get_user_data_dir.return_value = mock_user_data

            with patch("backend.core.database._get_async_session_local") as mock_get_session:
                mock_session = AsyncMock()
                mock_result = MagicMock()
                mock_result.scalar_one_or_none.return_value = None  # No existing task
                mock_session.execute = AsyncMock(return_value=mock_result)

                # Capture added tasks
                mock_session.add = lambda obj: inserted_tasks.append(obj)

                class _CtxMgr:
                    async def __aenter__(self):
                        return mock_session
                    async def __aexit__(self, *args):
                        pass

                mock_get_session.return_value.return_value = _CtxMgr()

                await migrate_yaml_tasks_to_db()

                assert len(inserted_tasks) == 2
                assert inserted_tasks[0].label == "task_public_1"
                assert inserted_tasks[0].user_id is None
                assert inserted_tasks[0].visibility == "public"
                assert inserted_tasks[1].label == "task_public_2"
                assert inserted_tasks[1].status == "failed"

    @pytest.mark.asyncio
    async def test_migration_skips_existing_tasks(self, mock_user_data):
        from backend.core.database import migrate_yaml_tasks_to_db

        inserted_tasks = []

        with patch("backend.core.database.settings") as mock_settings:
            mock_settings.get_user_data_dir.return_value = mock_user_data

            with patch("backend.core.database._get_async_session_local") as mock_get_session:
                mock_session = AsyncMock()
                # Mock that all tasks already exist
                mock_result = MagicMock()
                mock_result.scalar_one_or_none.return_value = MagicMock()  # Exists
                mock_session.execute = AsyncMock(return_value=mock_result)
                mock_session.add = lambda obj: inserted_tasks.append(obj)

                class _CtxMgr:
                    async def __aenter__(self):
                        return mock_session
                    async def __aexit__(self, *args):
                        pass

                mock_get_session.return_value.return_value = _CtxMgr()

                await migrate_yaml_tasks_to_db()

                assert len(inserted_tasks) == 0  # All skipped
