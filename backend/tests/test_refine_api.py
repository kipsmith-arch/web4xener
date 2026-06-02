import pytest
import os
import tempfile
import shutil
from pathlib import Path
from fastapi.testclient import TestClient
import pandas as pd

from backend.main import app
from backend.core.config import settings


@pytest.fixture
def temp_workspace():
    """创建临时测试工作区"""
    temp_dir = tempfile.mkdtemp()
    workspace_path = Path(temp_dir) / "test_task"
    workspace_path.mkdir()

    # 创建 output 目录
    output_dir = workspace_path / "output"
    output_dir.mkdir()

    # 创建 refine_output 目录
    refine_output_dir = output_dir / "refine_output"
    refine_output_dir.mkdir()

    # 创建 annotation 目录
    annotation_dir = output_dir / "annotation"
    annotation_dir.mkdir()

    # 创建测试配置文件
    config = {
        'label': 'test_task',
        'organ': 'Leaf',
        'cluster_key': 'leiden',
        'model_species': ['Oryza_sativa'],
        'non_model_fasta': 'test_task/test.fasta',
        'non_model_h5ad': 'test_task/test.h5ad',
        'outdir': 'test_task/output',
        'status': 'finished',
        'error_msg': '',
        'gene_homolo_weight': 'test_task/output/gene_homolo_weight.zip'
    }

    import yaml
    with open(workspace_path / "data_info.yaml", 'w') as f:
        yaml.dump(config, f)

    # 创建测试 xener_result.zip
    umap_data = pd.DataFrame({
        'UMAP_1': [1.0, 2.0, 3.0, 4.0, 5.0],
        'UMAP_2': [2.0, 3.0, 4.0, 5.0, 6.0],
        'leiden': [0, 0, 1, 1, 2],
        'xener': ['celltype_a', 'celltype_a', 'celltype_b', 'celltype_b', 'celltype_c']
    })
    umap_data.to_csv(workspace_path / "output" / "xener_result.zip", index=False)

    # 创建测试 gene_homolo_weight.zip
    gene_data = pd.DataFrame({
        'gene': ['gene1', 'gene2', 'gene3'],
        'weight': [0.9, 0.7, 0.5]
    })
    gene_data.to_csv(workspace_path / "output" / "gene_homolo_weight.zip", index=False)

    yield workspace_path

    # 清理
    shutil.rmtree(temp_dir)


@pytest.fixture
def client_with_temp_workspace(temp_workspace, monkeypatch):
    """设置测试客户端和临时环境"""
    # 设置临时 USER_DATA_PATH
    temp_user_data = temp_workspace.parent
    monkeypatch.setattr(settings, 'get_user_data_dir', lambda: temp_user_data)

    client = TestClient(app)
    yield client, temp_workspace.name


class TestRefineAPI:
    def test_refine_task_not_found(self, client_with_temp_workspace):
        """测试任务不存在返回404"""
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/nonexistent_task/refine",
            json={"cluster_id": "0", "celltype1": "a", "celltype2": "b"}
        )
        assert response.status_code == 404

    def test_refine_invalid_task_id(self, client_with_temp_workspace):
        """测试无效的任务ID格式（路径遍历尝试）"""
        client, task_id = client_with_temp_workspace
        # FastAPI首先会尝试路由匹配，../..会被当作不存在的任务ID返回404
        response = client.post(
            f"/api/tasks/../../../etc/refine",
            json={"cluster_id": "0", "celltype1": "a", "celltype2": "b"}
        )
        # FastAPI返回405因为路径匹配路由但方法不正确
        assert response.status_code == 405

    def test_refine_list_empty(self, client_with_temp_workspace):
        """测试细分结果列表为空"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/refine-list")
        assert response.status_code == 200
        data = response.json()
        assert 'refine_results' in data
        assert data['refine_results'] == []


class TestRefineService:
    def test_get_refine_results_empty(self, temp_workspace, monkeypatch):
        """测试获取空的细分结果列表"""
        from backend.services.refine_service import refine_service

        temp_user_data = temp_workspace.parent
        monkeypatch.setattr(settings, 'get_user_data_dir', lambda: temp_user_data)

        result = refine_service.get_refine_results(temp_workspace.name)
        assert 'refine_results' in result
        assert result['refine_results'] == []

    def test_refine_invalid_cluster_id_type(self, client_with_temp_workspace):
        """测试cluster_id类型错误（传入数字而非字符串）"""
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/{task_id}/refine",
            json={"cluster_id": 123, "celltype1": "a", "celltype2": "b"}
        )
        assert response.status_code == 422  # Validation error
