import pytest
import os
import yaml
import tempfile
import shutil
from pathlib import Path
from unittest.mock import patch, MagicMock
import sys

sys.path.insert(0, str(Path(__file__).parent.parent.parent))


@pytest.fixture
def temp_dirs():
    temp_base = tempfile.mkdtemp()
    user_data_dir = Path(temp_base) / "user_data"
    user_data_dir.mkdir(parents=True, exist_ok=True)

    yield {
        "base": temp_base,
        "user_data": user_data_dir
    }

    shutil.rmtree(temp_base, ignore_errors=True)


@pytest.fixture
def workflow(temp_dirs):
    with patch('backend.services.annotation_workflow.settings') as mock_settings:
        mock_settings.get_user_data_dir.return_value = temp_dirs["user_data"]
        from backend.services.annotation_workflow import AnnotationWorkflow
        workflow = AnnotationWorkflow()
        yield workflow


class TestAnnotationWorkflow:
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

        with patch('xener.utils.logger.add_file_handler') as mock_add_handler:
            workflow._setup_logging(label, outdir)
            workflow._setup_logging(label, outdir)

            assert mock_add_handler.call_count == 1

        assert label in workflow._configured_tasks


class TestComputeLogic:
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
            mock_umap = MagicMock()
            mock_umap.shape = MagicMock()
            mock_umap.shape.__getitem__ = MagicMock(return_value=2)
            adata.obsm['X_umap'] = mock_umap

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
        assert adata.obsm.get('X_umap', None) is None

    def test_umap_detection_logic_with_umap_wrong_dim(self, workflow):
        adata = self._create_mock_adata()
        mock_umap = MagicMock()
        mock_umap.shape = MagicMock()
        mock_umap.shape.__getitem__ = MagicMock(return_value=3)
        adata.obsm['X_umap'] = mock_umap
        existing = adata.obsm.get('X_umap', None)
        assert existing is not None and existing.shape[1] != 2

    def test_umap_detection_logic_with_umap(self, workflow):
        adata = self._create_mock_adata(has_umap=True)
        existing = adata.obsm.get('X_umap', None)
        assert existing is not None and existing.shape[1] == 2


class TestH5adValidation:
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

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.init_task(label)

        assert result["success"] == False
        assert "h5ad文件不存在" in result["error_msg"]


class TestGetMarkers:
    def _create_config(self, label, extra_config=None):
        config = {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'get_markers',
            'error_msg': ''
        }
        if extra_config:
            config.update(extra_config)
        return config

    def test_get_markers_success(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_adata = MagicMock()
        mock_adata.obsm = {}
        mock_adata.obsp = {}
        mock_adata.obs = {'leiden': [0, 1, 2, 3, 4]}

        mock_marker_df = MagicMock()
        mock_marker_df.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata
        mock_xener_ann.get_markers.return_value = mock_marker_df

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.get_markers(label)

        assert result["success"] == True
        assert result["status"] == "get_gene_weight"
        assert "marker_gene_file" in result
        assert mock_xener_ann.get_markers.called

    def test_get_markers_skip_if_exists(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        existing_marker_file = workspace / "markers.zip"
        existing_marker_file.write_text("gene,score\nGene1,0.5")

        config = self._create_config(label, {'marker_gene': str(existing_marker_file)})
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_ann = MagicMock()

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_markers(label)

        assert result["success"] == True
        assert result["status"] == "get_gene_weight"
        assert not mock_xener_ann.get_markers.called
        # 缓存命中时不应读取 h5ad
        assert not mock_xener_ann.read_h5ad.called

    def test_get_markers_error_handling(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.side_effect = RuntimeError("Xener engine error")

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.get_markers(label)

        assert result["success"] == False
        assert result["status"] == "get_markers"
        assert "error_msg" in result
        assert result["error_msg"] != ""

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'get_markers'
        assert saved_config['error_msg'] != ''


class TestGetGeneWeight:
    def _create_config(self, label, extra_config=None):
        config = {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'get_gene_weight',
            'error_msg': ''
        }
        if extra_config:
            config.update(extra_config)
        return config

    def test_get_gene_weight_success(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        marker_gene_file = workspace / "markers.zip"
        marker_gene_file.write_text("gene,score\nGene1,0.5\nGene2,0.6")

        config = self._create_config(label, {
            'marker_gene': str(marker_gene_file),
            'marker_weight_method': 'prod'
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_marker_weight = MagicMock()
        mock_marker_weight.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.get_gene_weight.return_value = mock_marker_weight

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_gene_weight(label)

        assert result["success"] == True
        assert result["status"] == "mapping"
        assert "marker_weight_file" in result
        assert mock_xener_ann.get_gene_weight.called

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'mapping'
        assert 'marker_weight' in saved_config

    def test_get_gene_weight_skip_if_exists(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        existing_marker_weight_file = workspace / "marker_weight.zip"
        existing_marker_weight_file.write_text("gene,weight\nGene1,0.5")

        config = self._create_config(label, {
            'marker_weight': str(existing_marker_weight_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_gene_weight(label)

        assert result["success"] == True
        assert result["status"] == "mapping"
        assert not mock_xener_ann.get_gene_weight.called

    def test_get_gene_weight_error_handling(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        marker_gene_file = workspace / "markers.zip"
        marker_gene_file.write_text("gene,score\nGene1,0.5")

        config = self._create_config(label, {
            'marker_gene': str(marker_gene_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_ann.get_gene_weight.side_effect = RuntimeError("Gene weight calculation error")
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_gene_weight(label)

        assert result["success"] == False
        assert result["status"] == "get_gene_weight"
        assert "error_msg" in result
        assert result["error_msg"] != ""

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'get_gene_weight'
        assert saved_config['error_msg'] != ''


class TestMapping:
    def _create_config(self, label, extra_config=None):
        config = {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'mapping',
            'error_msg': ''
        }
        if extra_config:
            config.update(extra_config)
        return config

    def test_mapping_success(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        marker_weight_file = workspace / "marker_weight.zip"
        marker_weight_file.write_text("gene,weight\nGene1,0.5\nGene2,0.6")

        config = self._create_config(label, {
            'marker_weight': str(marker_weight_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_gene_homolo_weight = MagicMock()
        mock_gene_homolo_weight.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.mapping.return_value = mock_gene_homolo_weight

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.mapping(label)

        assert result["success"] == True
        assert result["status"] == "get_topk_gene"
        assert "gene_homolo_weight_file" in result
        assert mock_xener_ann.mapping.called

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'get_topk_gene'
        assert 'gene_homolo_weight' in saved_config

    def test_mapping_skip_if_exists(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        existing_gene_homolo_weight_file = workspace / "gene_homolo_weight.zip"
        existing_gene_homolo_weight_file.write_text("gene,homolo_gene,weight\nGene1,OsGene1,0.5")

        config = self._create_config(label, {
            'gene_homolo_weight': str(existing_gene_homolo_weight_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.mapping(label)

        assert result["success"] == True
        assert result["status"] == "get_topk_gene"
        assert not mock_xener_ann.mapping.called

    def test_mapping_error_handling(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        marker_weight_file = workspace / "marker_weight.zip"
        marker_weight_file.write_text("gene,weight\nGene1,0.5")

        config = self._create_config(label, {
            'marker_weight': str(marker_weight_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_ann.mapping.side_effect = RuntimeError("Mapping error")
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.mapping(label)

        assert result["success"] == False
        assert result["status"] == "mapping"
        assert "error_msg" in result
        assert result["error_msg"] != ""

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'mapping'
        assert saved_config['error_msg'] != ''


class TestGetTopkGene:
    def _create_config(self, label, extra_config=None):
        config = {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': f'{label}/output',
            'status': 'get_topk_gene',
            'error_msg': ''
        }
        if extra_config:
            config.update(extra_config)
        return config

    def test_get_topk_gene_success(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        gene_homolo_weight_file = workspace / "gene_homolo_weight.zip"
        gene_homolo_weight_file.write_text("gene,homolo_gene,weight\nGene1,OsGene1,0.5\nGene2,OsGene2,0.6")

        config = self._create_config(label, {
            'gene_homolo_weight': str(gene_homolo_weight_file),
            'top_num': 40,
            'multihomolo': True
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_topk_markers = MagicMock()
        mock_topk_markers.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.get_topk_gene.return_value = mock_topk_markers

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_topk_gene(label)

        assert result["success"] == True
        assert result["status"] == "cell_annotation"
        assert "topk_markers_file" in result
        assert mock_xener_ann.get_topk_gene.called

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'cell_annotation'
        assert 'topk_markers' in saved_config

    def test_get_topk_gene_skip_if_exists(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        existing_topk_markers_file = workspace / "topk_markers.zip"
        existing_topk_markers_file.write_text("gene,weight\nGene1,0.5")

        config = self._create_config(label, {
            'topk_markers': str(existing_topk_markers_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_topk_gene(label)

        assert result["success"] == True
        assert result["status"] == "cell_annotation"
        assert not mock_xener_ann.get_topk_gene.called

    def test_get_topk_gene_error_handling(self, workflow, temp_dirs):
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        gene_homolo_weight_file = workspace / "gene_homolo_weight.zip"
        gene_homolo_weight_file.write_text("gene,homolo_gene,weight\nGene1,OsGene1,0.5")

        config = self._create_config(label, {
            'gene_homolo_weight': str(gene_homolo_weight_file)
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_ann.get_topk_gene.side_effect = RuntimeError("Get topk gene error")
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = MagicMock()
                result = workflow.get_topk_gene(label)

        assert result["success"] == False
        assert result["status"] == "get_topk_gene"
        assert "error_msg" in result
        assert result["error_msg"] != ""

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'get_topk_gene'
        assert saved_config['error_msg'] != ''

    def test_get_topk_gene_invalid_top_num(self, workflow, temp_dirs):
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        gene_homolo_weight_file = workspace / "gene_homolo_weight.zip"
        gene_homolo_weight_file.write_text("gene,homolo_gene,weight\nGene1,OsGene1,0.5")

        config = self._create_config(label, {
            'gene_homolo_weight': str(gene_homolo_weight_file),
            'top_num': 'abc'
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = pd.DataFrame({'a': [1]})
                result = workflow.get_topk_gene(label)

        assert result["success"] == False
        assert result["status"] == "get_topk_gene"
        assert "top_num" in result["error_msg"]

    def test_get_topk_gene_invalid_multihomolo(self, workflow, temp_dirs):
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        gene_homolo_weight_file = workspace / "gene_homolo_weight.zip"
        gene_homolo_weight_file.write_text("gene,homolo_gene,weight\nGene1,OsGene1,0.5")

        config = self._create_config(label, {
            'gene_homolo_weight': str(gene_homolo_weight_file),
            'top_num': 40,
            'multihomolo': 'yes'
        })
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_engine = MagicMock()
        mock_xener_ann = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch('pandas.read_csv') as mock_read_csv:
                mock_read_csv.return_value = pd.DataFrame({'a': [1]})
                result = workflow.get_topk_gene(label)

        assert result["success"] == False
        assert result["status"] == "get_topk_gene"
        assert "multihomolo" in result["error_msg"]


class TestInitTaskOptimized:
    """Epic 4 优化：init_task 合并 markers + 后台保存 h5ad + 预生成 xener_result.zip"""

    def _create_config(self, label, extra_config=None):
        config = {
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
        if extra_config:
            config.update(extra_config)
        return config

    def test_init_task_direct_to_get_gene_weight(self, workflow, temp_dirs):
        """正常流水线：init_task 完成后状态应为 get_gene_weight（跳过 get_markers）"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        expected_umap = MagicMock()
        expected_umap.shape = MagicMock()
        expected_umap.shape.__getitem__ = MagicMock(return_value=2)

        mock_adata = MagicMock()
        mock_adata.obsm = {'X_pca': MagicMock(), 'X_umap': expected_umap}
        mock_adata.obsp = {'connectivities': MagicMock()}
        mock_adata.obs = pd.DataFrame({'leiden': ['0', '1', '2']}, index=['cell1', 'cell2', 'cell3'])
        mock_adata.obs_names = pd.Index(['cell1', 'cell2', 'cell3'])

        mock_marker_df = MagicMock()
        mock_marker_df.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata
        mock_xener_ann.get_markers.return_value = mock_marker_df

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch.object(workflow, '_save_adata_background') as mock_bg_save:
                result = workflow.init_task(label)

        assert result["success"] == True
        assert result["status"] == "get_gene_weight"
        assert "marker_gene_file" in result
        assert mock_bg_save.called  # h5ad 保存应在后台执行

    def test_init_task_generates_markers_zip(self, workflow, temp_dirs):
        """init_task 应在内存中计算 markers 并保存 markers.zip"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        expected_umap = MagicMock()
        expected_umap.shape = MagicMock()
        expected_umap.shape.__getitem__ = MagicMock(return_value=2)

        mock_adata = MagicMock()
        mock_adata.obsm = {'X_pca': MagicMock(), 'X_umap': expected_umap}
        mock_adata.obsp = {'connectivities': MagicMock()}
        mock_adata.obs = pd.DataFrame({'leiden': ['0', '1', '2']}, index=['cell1', 'cell2', 'cell3'])
        mock_adata.obs_names = pd.Index(['cell1', 'cell2', 'cell3'])

        mock_marker_df = MagicMock()
        mock_marker_df.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata
        mock_xener_ann.get_markers.return_value = mock_marker_df

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch.object(workflow, '_save_adata_background'):
                result = workflow.init_task(label)

        assert result["success"] == True
        assert mock_xener_ann.get_markers.called

        saved_config_path = workspace / "data_info.yaml"
        with open(saved_config_path, 'r', encoding='utf-8') as f:
            saved_config = yaml.safe_load(f)

        assert saved_config['status'] == 'get_gene_weight'
        assert 'marker_gene' in saved_config

    def test_init_task_generates_xener_result_zip(self, workflow, temp_dirs):
        """init_task 应预生成 xener_result.zip（含 UMAP_1, UMAP_2, cluster_key）"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        expected_umap = MagicMock()
        expected_umap.shape = MagicMock()
        expected_umap.shape.__getitem__ = MagicMock(return_value=2)

        mock_adata = MagicMock()
        mock_adata.obsm = {'X_pca': MagicMock(), 'X_umap': expected_umap}
        mock_adata.obsp = {'connectivities': MagicMock()}
        mock_adata.obs = pd.DataFrame({'leiden': ['0', '1', '2']}, index=['cell1', 'cell2', 'cell3'])
        mock_adata.obs_names = pd.Index(['cell1', 'cell2', 'cell3'])

        mock_marker_df = MagicMock()
        mock_marker_df.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata
        mock_xener_ann.get_markers.return_value = mock_marker_df

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            with patch.object(workflow, '_save_adata_background'):
                result = workflow.init_task(label)

        assert result["success"] == True
        xener_result_file = outdir / 'xener_result.zip'
        assert xener_result_file.exists()

    def test_init_task_background_save_failure_not_fatal(self, workflow, temp_dirs):
        """后台 h5ad 保存失败不应中断流水线"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        config = self._create_config(label)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        expected_umap = MagicMock()
        expected_umap.shape = MagicMock()
        expected_umap.shape.__getitem__ = MagicMock(return_value=2)

        mock_adata = MagicMock()
        mock_adata.obsm = {'X_pca': MagicMock(), 'X_umap': expected_umap}
        mock_adata.obsp = {'connectivities': MagicMock()}
        mock_adata.obs = pd.DataFrame({'leiden': ['0', '1', '2']}, index=['cell1', 'cell2', 'cell3'])
        mock_adata.obs_names = pd.Index(['cell1', 'cell2', 'cell3'])

        mock_marker_df = MagicMock()
        mock_marker_df.to_csv = MagicMock()

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata
        mock_xener_ann.get_markers.return_value = mock_marker_df
        mock_xener_ann.write_h5ad.side_effect = OSError("磁盘满")

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.init_task(label)

        # 后台保存失败不应导致 init_task 失败
        assert result["success"] == True
        assert result["status"] == "get_gene_weight"


class TestSaveResultsOptimized:
    """Epic 4 优化：save_results 使用 xener_result.zip 缓存，不再读 h5ad"""

    def _create_config(self, label, outdir, cluster2celltype_file):
        return {
            'label': label,
            'organ': 'Leaf',
            'model_species': ['Oryza_sativa'],
            'cluster_key': 'leiden',
            'non_model_fasta': f'{label}/{label}.fasta',
            'non_model_h5ad': f'{label}/{label}.h5ad',
            'outdir': str(outdir.relative_to(outdir.parent.parent)),
            'status': 'saving',
            'error_msg': '',
            'cluster2celltype': str(cluster2celltype_file)
        }

    def test_save_results_uses_xener_cache(self, workflow, temp_dirs):
        """xener_result.zip 存在时，save_results 不应读取 h5ad"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        # 预创建 xener_result.zip（模拟 init_task 已生成）
        existing_xener = outdir / 'xener_result.zip'
        cache_df = pd.DataFrame({
            'UMAP_1': [1.0, 2.0, 3.0],
            'UMAP_2': [4.0, 5.0, 6.0],
            'leiden': ['0', '1', '2']
        })
        cache_df.to_csv(existing_xener)

        # 创建 cluster2celltype.yaml
        cluster2celltype_file = outdir / 'cluster2celltype.yaml'
        with open(cluster2celltype_file, 'w', encoding='utf-8') as f:
            yaml.dump({'0': 'celltypeA', '1': 'celltypeB', '2': 'celltypeC'}, f)

        config = self._create_config(label, outdir, cluster2celltype_file)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        mock_xener_ann = MagicMock()
        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.save_results(label)

        assert result["success"] == True
        assert result["status"] == "finished"
        # 缓存命中时不应调用 read_h5ad
        assert not mock_xener_ann.read_h5ad.called

        # 验证输出文件包含 xener 列
        result_df = pd.read_csv(existing_xener, index_col=0)
        assert 'xener' in result_df.columns
        assert result_df.loc[0, 'xener'] == 'celltypeA'

    def test_save_results_fallback_to_h5ad(self, workflow, temp_dirs):
        """xener_result.zip 不存在时，回退到读取 h5ad（旧任务兼容）"""
        import pandas as pd
        label = "test-task"
        workspace = temp_dirs["user_data"] / label
        workspace.mkdir(parents=True, exist_ok=True)
        outdir = workspace / "output"
        outdir.mkdir(parents=True, exist_ok=True)

        h5ad_file = workspace / f"{label}.h5ad"
        h5ad_file.touch()

        # 不创建 xener_result.zip
        xener_result_file = outdir / 'xener_result.zip'
        assert not xener_result_file.exists()

        # 创建 cluster2celltype.yaml
        cluster2celltype_file = outdir / 'cluster2celltype.yaml'
        with open(cluster2celltype_file, 'w', encoding='utf-8') as f:
            yaml.dump({'0': 'celltypeA', '1': 'celltypeB'}, f)

        config = self._create_config(label, outdir, cluster2celltype_file)
        config_path = workspace / "data_info.yaml"
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f)

        expected_umap = MagicMock()
        expected_umap.shape = MagicMock()
        expected_umap.shape.__getitem__ = MagicMock(return_value=2)

        mock_adata = MagicMock()
        mock_adata.obsm = {'X_umap': expected_umap}
        mock_adata.obs = pd.DataFrame({'leiden': ['0', '1']}, index=['cell1', 'cell2'])
        mock_adata.obs_names = pd.Index(['cell1', 'cell2'])

        mock_xener_ann = MagicMock()
        mock_xener_ann.read_h5ad.return_value = mock_adata

        mock_xener_engine = MagicMock()
        mock_xener_engine.get_xener_ann.return_value = mock_xener_ann

        with patch.object(workflow, '_get_xener_engine', return_value=mock_xener_engine):
            result = workflow.save_results(label)

        assert result["success"] == True
        assert result["status"] == "finished"
        # 回退路径应读取 h5ad
        assert mock_xener_ann.read_h5ad.called


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
