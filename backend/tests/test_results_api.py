import pytest
import os
import tempfile
import shutil
from pathlib import Path
from fastapi.testclient import TestClient
import pandas as pd

from backend.main import app


@pytest.fixture
def temp_workspace():
    """创建临时测试工作区"""
    temp_dir = tempfile.mkdtemp()
    workspace_path = Path(temp_dir) / "test_task"
    workspace_path.mkdir()

    # 创建 output 目录
    output_dir = workspace_path / "output"
    output_dir.mkdir()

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
        'error_msg': ''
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

    # 创建测试 celltype_weight.zip
    weight_data = pd.DataFrame({
        'celltype': ['celltype_a', 'celltype_b', 'celltype_c', 'celltype_a'],
        'cluster': [0, 1, 2, 1],
        'init_weight': [0.9, 0.7, 0.5, 0.3],
        'cluster_count': [100, 80, 50, 30]
    })
    weight_data.to_csv(workspace_path / "output" / "celltype_weight.zip", index=False)

    # 创建测试 gene2celltype XML
    xml_content = """<?xml version="1.0" encoding="UTF-8"?>
<graph>
  <node id="gene1">
    <att name="celltype" value="celltype_a"/>
  </node>
</graph>
"""
    with open(workspace_path / "output" / "annotation" / "cluster_0_gene2celltype.xml", 'w') as f:
        f.write(xml_content)

    yield workspace_path

    # 清理
    shutil.rmtree(temp_dir)


@pytest.fixture
def client_with_temp_workspace(temp_workspace, monkeypatch):
    """设置测试客户端和临时环境"""
    # 设置临时 USER_DATA_PATH
    temp_user_data = temp_workspace.parent
    monkeypatch.setenv('USER_DATA_PATH', str(temp_user_data))

    client = TestClient(app)
    yield client, temp_workspace.name


class TestGetClusters:
    def test_get_clusters_success(self, client_with_temp_workspace):
        """测试成功获取簇列表"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/clusters")

        assert response.status_code == 200
        data = response.json()
        assert 'clusters' in data
        assert 'cluster_key' in data
        assert data['cluster_key'] == 'leiden'
        assert sorted(data['clusters']) == [0, 1, 2]

    def test_task_not_found(self, client_with_temp_workspace, monkeypatch):
        """测试任务不存在返回404"""
        client, task_id = client_with_temp_workspace
        monkeypatch.setenv('USER_DATA_PATH', '/nonexistent_path')

        response = client.get(f"/api/tasks/nonexistent_task/result/clusters")
        assert response.status_code == 404

    def test_xener_result_not_found(self, client_with_temp_workspace, monkeypatch, temp_workspace):
        """测试xener_result.zip不存在返回404"""
        client, task_id = client_with_temp_workspace

        # 删除 xener_result.zip
        xener_result_path = temp_workspace / "output" / "xener_result.zip"
        xener_result_path.unlink()

        response = client.get(f"/api/tasks/{task_id}/result/clusters")
        assert response.status_code == 404
        assert "xener_result.zip" in response.json()['detail']


class TestGetCelltypes:
    def test_get_celltypes_success(self, client_with_temp_workspace):
        """测试成功获取细胞类型列表"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/celltypes")

        assert response.status_code == 200
        data = response.json()
        assert 'celltypes' in data
        assert sorted(data['celltypes']) == ['celltype_a', 'celltype_b', 'celltype_c']

    def test_celltype_weight_not_found(self, client_with_temp_workspace, monkeypatch, temp_workspace):
        """测试celltype_weight.zip不存在返回404"""
        client, task_id = client_with_temp_workspace

        # 删除 celltype_weight.zip
        weight_path = temp_workspace / "output" / "celltype_weight.zip"
        weight_path.unlink()

        response = client.get(f"/api/tasks/{task_id}/result/celltypes")
        assert response.status_code == 404
        assert "celltype_weight.zip" in response.json()['detail']


class TestGetCelltypeWeight:
    def test_get_celltype_weight_success(self, client_with_temp_workspace):
        """测试成功获取细胞类型权重"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/celltype-weight?cluster=0")

        assert response.status_code == 200
        data = response.json()
        assert 'weights' in data
        assert len(data['weights']) == 1
        assert data['weights'][0]['celltype'] == 'celltype_a'
        assert data['weights'][0]['init_weight'] == 0.9
        assert data['weights'][0]['cluster_count'] == 100

    def test_get_celltype_weight_cluster_1(self, client_with_temp_workspace):
        """测试获取cluster=1的权重（应该有两个细胞类型，按init_weight降序）"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/celltype-weight?cluster=1")

        assert response.status_code == 200
        data = response.json()
        assert len(data['weights']) == 2
        # 验证按 init_weight 降序排列
        assert data['weights'][0]['init_weight'] >= data['weights'][1]['init_weight']


class TestGetGeneGraph:
    def test_get_gene_graph_success(self, client_with_temp_workspace):
        """测试成功获取基因关系图"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/gene-graph?cluster=0")

        assert response.status_code == 200
        assert response.headers['content-type'] == 'application/xml'

    def test_gene_graph_not_found(self, client_with_temp_workspace):
        """测试基因关系图不存在返回404"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/gene-graph?cluster=999")

        assert response.status_code == 404
        assert "cluster_999_gene2celltype.xml" in response.json()['detail']


class TestGetUmapData:
    def test_get_umap_data_success(self, client_with_temp_workspace):
        """测试成功获取UMAP数据"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/result/umap")

        assert response.status_code == 200
        data = response.json()
        assert 'umap' in data
        assert 'clusters' in data
        assert 'celltypes' in data
        assert 'cluster_key' in data
        assert data['cluster_key'] == 'leiden'
        assert len(data['umap']['UMAP_1']) == 5


class TestGetRefineUmap:
    """测试获取细分结果UMAP数据"""

    def test_get_refine_umap_success(self, client_with_temp_workspace, temp_workspace):
        """测试成功获取细分UMAP数据"""
        client, task_id = client_with_temp_workspace

        # 创建细分输出目录和测试文件
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_output_dir.mkdir()

        # 创建测试 refine_04celltype_a__celltype_b.zip 文件
        # 文件名格式: refine_{cluster}4{type_str}.zip
        # type_str 使用双下划线分隔: celltype_a__celltype_b (排序后)
        refine_data = pd.DataFrame({
            'UMAP_1': [1.5, 2.5, 3.5],
            'UMAP_2': [2.5, 3.5, 4.5],
            'refine': ['celltype_a', 'celltype_a', 'celltype_b']
        })
        refine_data.to_csv(refine_output_dir / "refine_04celltype_a__celltype_b.zip", index=False)

        # 按字母排序后 celltype_a 在前，celltype_b 在后
        response = client.get(
            f"/api/tasks/{task_id}/result/refine-umap",
            params={"cluster_id": 0, "type_str": "celltype_a__celltype_b"}
        )

        assert response.status_code == 200
        data = response.json()
        assert 'umap' in data
        assert 'celltypes' in data
        assert 'cluster' in data
        assert data['cluster'] == 0
        assert len(data['umap']['UMAP_1']) == 3

    def test_get_refine_umap_file_not_found(self, client_with_temp_workspace):
        """测试细分结果文件不存在返回404"""
        client, task_id = client_with_temp_workspace

        response = client.get(
            f"/api/tasks/{task_id}/result/refine-umap",
            params={"cluster_id": 999, "type_str": "celltype_a__celltype_b"}
        )

        assert response.status_code == 404
        assert "refine_9994celltype_a__celltype_b.zip" in response.json()['detail']

    def test_get_refine_umap_invalid_params(self, client_with_temp_workspace):
        """测试参数无效返回错误"""
        client, task_id = client_with_temp_workspace

        # 缺少必需参数
        response = client.get(f"/api/tasks/{task_id}/result/refine-umap")
        assert response.status_code == 422  # FastAPI validation error


class TestDownloadXenerResult:
    """测试下载 xener_result.zip"""

    def test_download_xener_result_success(self, client_with_temp_workspace):
        """测试成功下载 xener_result.zip"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/download/xener-result")

        assert response.status_code == 200
        assert response.headers['content-type'] == 'application/octet-stream'
        assert f"{task_id}_xener_result.zip" in response.headers.get('content-disposition', '')

    def test_download_xener_result_not_found(self, client_with_temp_workspace, temp_workspace):
        """测试文件不存在返回404"""
        client, task_id = client_with_temp_workspace

        # 删除文件
        xener_result_path = temp_workspace / "output" / "xener_result.zip"
        xener_result_path.unlink()

        response = client.get(f"/api/tasks/{task_id}/download/xener-result")
        assert response.status_code == 404
        assert "xener_result.zip" in response.json()['detail']

    def test_download_xener_result_task_not_found(self, client_with_temp_workspace, monkeypatch):
        """测试任务不存在返回404"""
        client, task_id = client_with_temp_workspace
        monkeypatch.setenv('USER_DATA_PATH', '/nonexistent_path')

        response = client.get(f"/api/tasks/nonexistent_task/download/xener-result")
        assert response.status_code == 404


class TestDownloadCelltypeWeight:
    """测试下载 celltype_weight.zip"""

    def test_download_celltype_weight_success(self, client_with_temp_workspace):
        """测试成功下载 celltype_weight.zip"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/download/celltype-weight")

        assert response.status_code == 200
        assert response.headers['content-type'] == 'application/octet-stream'
        assert f"{task_id}_celltype_weight.zip" in response.headers.get('content-disposition', '')

    def test_download_celltype_weight_not_found(self, client_with_temp_workspace, temp_workspace):
        """测试文件不存在返回404"""
        client, task_id = client_with_temp_workspace

        # 删除文件
        weight_path = temp_workspace / "output" / "celltype_weight.zip"
        weight_path.unlink()

        response = client.get(f"/api/tasks/{task_id}/download/celltype-weight")
        assert response.status_code == 404
        assert "celltype_weight.zip" in response.json()['detail']


class TestDownloadGeneGraph:
    """测试下载基因-细胞类型关系图"""

    def test_download_gene_graph_success(self, client_with_temp_workspace):
        """测试成功下载基因关系图 XML"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/download/gene-graph/0")

        assert response.status_code == 200
        assert response.headers['content-type'] == 'application/xml'
        assert "cluster_0_gene2celltype.xml" in response.headers.get('content-disposition', '')

    def test_download_gene_graph_not_found(self, client_with_temp_workspace):
        """测试文件不存在返回404"""
        client, task_id = client_with_temp_workspace
        response = client.get(f"/api/tasks/{task_id}/download/gene-graph/999")

        assert response.status_code == 404
        assert "cluster_999_gene2celltype.xml" in response.json()['detail']


class TestDownloadRefineResult:
    """测试下载细分结果"""

    def test_download_refine_result_success(self, client_with_temp_workspace, temp_workspace):
        """测试成功下载细分结果"""
        client, task_id = client_with_temp_workspace

        # 创建细分输出目录和测试文件
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_output_dir.mkdir()

        # 创建测试文件
        refine_data = pd.DataFrame({
            'UMAP_1': [1.5, 2.5, 3.5],
            'UMAP_2': [2.5, 3.5, 4.5],
            'refine': ['celltype_a', 'celltype_a', 'celltype_b']
        })
        filename = "refine_04celltype_a__celltype_b.zip"
        refine_data.to_csv(refine_output_dir / filename, index=False)

        response = client.get(
            f"/api/tasks/{task_id}/download/refine-result",
            params={"filename": filename}
        )

        assert response.status_code == 200
        assert response.headers['content-type'] == 'application/octet-stream'
        assert filename in response.headers.get('content-disposition', '')

    def test_download_refine_result_not_found(self, client_with_temp_workspace, temp_workspace):
        """测试文件不存在返回404"""
        client, task_id = client_with_temp_workspace

        # 创建细分输出目录但不创建文件
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_output_dir.mkdir()

        filename = "refine_04celltype_a__celltype_b.zip"
        response = client.get(
            f"/api/tasks/{task_id}/download/refine-result",
            params={"filename": filename}
        )

        assert response.status_code == 404
        assert filename in response.json()['detail']

    def test_download_refine_result_invalid_filename(self, client_with_temp_workspace):
        """测试无效文件名格式返回400"""
        client, task_id = client_with_temp_workspace

        # 尝试路径遍历攻击
        response = client.get(
            f"/api/tasks/{task_id}/download/refine-result",
            params={"filename": "../../../etc/passwd"}
        )

        assert response.status_code == 400
        assert "无效的文件名格式" in response.json()['detail']
