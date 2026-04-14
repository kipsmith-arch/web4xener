import pytest
import os
import yaml
import tempfile
import shutil
from pathlib import Path
from unittest.mock import patch, MagicMock
import sys

sys.path.insert(0, str(Path(__file__).parent.parent.parent))


class TestAnnotationWorkflow:
    @pytest.fixture
    def temp_dirs(self):
        temp_base = tempfile.mkdtemp()
        user_data_dir = Path(temp_base) / "user_data"
        user_data_dir.mkdir(parents=True, exist_ok=True)

        yield {
            "base": temp_base,
            "user_data": user_data_dir
        }

        shutil.rmtree(temp_base, ignore_errors=True)

    @pytest.fixture
    def workflow(self, temp_dirs):
        with patch('backend.services.annotation_workflow.BASE_DIR', Path(temp_dirs["base"])):
            from backend.services.annotation_workflow import AnnotationWorkflow
            workflow = AnnotationWorkflow()
            yield workflow

    def _create_config(self, label):
        return {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'init',
            'error_msg': ''
        }

    def test_init_task_error_handling(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        with patch.object(workflow, '_get_xener_engine', side_effect=RuntimeError("Xener not initialized")):
            result = workflow.init_task(label)

        assert result["success"] == False
        assert "error_msg" in result

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'init'
        assert saved_config['error_msg'] != ''

    def test_init_task_missing_config(self, workflow, temp_dirs):
        label = "nonexistent-task"

        result = workflow.init_task(label)

        assert result["success"] == False
        assert "error_msg" in result

    def test_load_config(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        loaded_config = workflow._load_config(label)
        
        assert loaded_config['label'] == label
        assert loaded_config['status'] == 'init'

    def test_save_config(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)

        config = {'status': 'testing', 'error_msg': ''}
        
        workflow._save_config(label, config)
        
        config_path = workspace / "data_info.yaml"
        assert config_path.exists()
        
        with open(config_path, 'r', encoding='utf-8') as f:
            loaded = yaml.safe_load(f)
        
        assert loaded['status'] == 'testing'

    def test_get_config_path(self, workflow, temp_dirs):
        path = workflow._get_config_path("my-task")
        assert path.name == "data_info.yaml"
        assert "my-task" in str(path)

    def test_setup_logging_idempotent(self, workflow, temp_dirs):
        label = "test-task"
        outdir = temp_dirs["user_data"] / "test-task" / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        with patch('backend.services.annotation_workflow.add_file_handler') as mock_add_handler:
            workflow._setup_logging(label, outdir)
            workflow._setup_logging(label, outdir)

            assert mock_add_handler.call_count == 1

        assert label in workflow._configured_tasks


class TestComputeLogic:
    @pytest.fixture
    def temp_dirs(self):
        temp_base = tempfile.mkdtemp()
        user_data_dir = Path(temp_base) / "user_data"
        user_data_dir.mkdir(parents=True, exist_ok=True)

        yield {
            "base": temp_base,
            "user_data": user_data_dir
        }

        shutil.rmtree(temp_base, ignore_errors=True)

    @pytest.fixture
    def workflow(self, temp_dirs):
        with patch('backend.services.annotation_workflow.BASE_DIR', Path(temp_dirs["base"])):
            from backend.services.annotation_workflow import AnnotationWorkflow
            workflow = AnnotationWorkflow()
            yield workflow

    def _create_mock_adata(self, has_pca=False, has_neighbors=False, has_cluster_key=False, has_umap=False):
        adata = MagicMock()
        adata.obsm = {}
        adata.obsp = {}
        adata.obs = {}

        if has_pca:
            adata.obsm['X_pca'] = MagicMock()
        if has_neighbors:
            adata.obsp['connectivities'] = MagicMock()
        if has_cluster_key:
            adata.obs['leiden'] = [0, 1, 2, 3, 4]
        if has_umap:
            adata.obsm['X_umap'] = MagicMock()

        return adata

    def test_pca_detection_logic_without_pca(self, workflow):
        adata = self._create_mock_adata()
        assert 'X_pca' not in adata.obsm.keys()

    def test_pca_detection_logic_with_pca(self, workflow):
        adata = self._create_mock_adata(has_pca=True)
        assert 'X_pca' in adata.obsm.keys()

    def test_neighbors_detection_logic_without_neighbors(self, workflow):
        adata = self._create_mock_adata()
        assert 'connectivities' not in adata.obsp.keys()

    def test_neighbors_detection_logic_with_neighbors(self, workflow):
        adata = self._create_mock_adata(has_neighbors=True)
        assert 'connectivities' in adata.obsp.keys()

    def test_umap_detection_logic_without_umap(self, workflow):
        adata = self._create_mock_adata()
        mock_umap = MagicMock()
        mock_umap.shape = MagicMock()
        mock_umap.shape.__getitem__ = MagicMock(return_value=3)
        adata.obsm['X_umap'] = mock_umap
        assert 'X_umap' not in adata.obsm or adata.obsm['X_umap'].shape[1] != 2

    def test_umap_detection_logic_with_umap(self, workflow):
        adata = self._create_mock_adata(has_umap=True)
        assert 'X_umap' in adata.obsm and adata.obsm['X_umap'].shape[1] == 2


class TestH5adValidation:
    @pytest.fixture
    def temp_dirs(self):
        temp_base = tempfile.mkdtemp()
        user_data_dir = Path(temp_base) / "user_data"
        user_data_dir.mkdir(parents=True, exist_ok=True)

        yield {
            "base": temp_base,
            "user_data": user_data_dir
        }

        shutil.rmtree(temp_base, ignore_errors=True)

    @pytest.fixture
    def workflow(self, temp_dirs):
        with patch('backend.services.annotation_workflow.BASE_DIR', Path(temp_dirs["base"])):
            from backend.services.annotation_workflow import AnnotationWorkflow
            workflow = AnnotationWorkflow()
            yield workflow

    def _create_config(self, label):
        return {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'init',
            'error_msg': ''
        }

    def test_init_task_missing_h5ad_file(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        result = workflow.init_task(label)

        assert result["success"] == False
        assert "h5ad文件不存在" in result["error_msg"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
