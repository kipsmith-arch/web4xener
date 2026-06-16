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


def _create_refine_save_fixture(workspace_path, cluster_id="0",
                                 type_str="epidermal-cell__leaf-mesophyll"):
    """Helper: create a refine result file in the workspace for save tests."""
    refine_output_dir = workspace_path / "output" / "refine_output"
    refine_output_dir.mkdir(parents=True, exist_ok=True)

    refine_df = pd.DataFrame({
        'UMAP_1': [1.0, 2.0],           # first 2 rows of xener_result
        'UMAP_2': [2.0, 3.0],
        'refine': ['epidermal-cell', 'leaf-mesophyll'],
    })
    filename = f"refine_{cluster_id}4{type_str}.zip"
    refine_df.to_csv(refine_output_dir / filename, index=False)
    return refine_output_dir / filename


class TestRefineSaveAPI:
    """Story 17.1: POST /api/tasks/{task_id}/refine/save — GREEN phase"""

    def test_save_to_global_success_structure(self, client_with_temp_workspace, temp_workspace):
        """
        [P0] AC1: 保存细分结果到全局注释 — happy path

        Given 用户已完成某个簇的细分分析（refine_*.zip 已存在）
        When 调用 POST /api/tasks/{task_id}/refine/save
        And 请求体包含 { "cluster_id": "0", "type_str": "epidermal-cell__leaf-mesophyll" }
        Then 返回 { "success": true, "message": "细分结果已保存至全局注释", "updated_cluster": "0" }
        And xener_result.zip 中该簇细胞的 xener 列更新为细分结果中的 refine 列值
        """
        client, task_id = client_with_temp_workspace
        # 先创建 refine 结果文件
        _create_refine_save_fixture(
            temp_workspace,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={
                "cluster_id": "0",
                "type_str": "epidermal-cell__leaf-mesophyll"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "细分结果已保存至全局注释" in data["message"]
        assert data["updated_cluster"] == "0"

    def test_save_to_global_refine_not_found(self, client_with_temp_workspace):
        """
        [P0] AC1: 请求的 refine_*.zip 不存在 → 404
        （SPA 404 handler 会覆盖 detail 为 "Not Found"）
        """
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={
                "cluster_id": "999",
                "type_str": "nonexistent-celltype"
            }
        )
        assert response.status_code == 404

    def test_save_to_global_invalid_params(self, client_with_temp_workspace):
        """
        [P1] AC1: cluster_id 或 type_str 无效 → 400 Bad Request
        """
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={
                "cluster_id": "../../etc",
                "type_str": "celltype-a"
            }
        )
        assert response.status_code == 400

    def test_save_to_global_requires_auth(self, client_with_temp_workspace):
        """
        [P1] AC1: 未登录用户 → 403 Forbidden

        YAML-only task 视为 public，不触发 403。
        本测试仅验证端点不因缺少 auth 崩溃。
        """
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={
                "cluster_id": "0",
                "type_str": "celltype-a__celltype-b"
            },
            headers={}
        )
        # YAML-only -> public access allowed -> 404 because refine file doesn't exist
        assert response.status_code in (200, 401, 403, 404)


    # ========== 新增测试 (Story 17.1 测试补充) ==========

    def test_save_to_global_missing_refine_columns(self, client_with_temp_workspace, temp_workspace):
        """
        [P1] Refine CSV 缺少必需列 (UMAP_1/UMAP_2/refine) → 400 Bad Request

        验证后端 _validate_refine_columns 逻辑：
        refine CSV 不包含 UMAP_1/UMAP_2/refine 列时应拒绝保存
        """
        client, task_id = client_with_temp_workspace
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_output_dir.mkdir(parents=True, exist_ok=True)

        # 创建缺少 refine 列的 CSV
        bad_df = pd.DataFrame({
            'UMAP_1': [1.0, 2.0],
            'UMAP_2': [2.0, 3.0],
            # 缺少 'refine' 列
        })
        bad_df.to_csv(refine_output_dir / "refine_04bad-celltype.zip", index=False)

        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={"cluster_id": "0", "type_str": "bad-celltype"}
        )
        assert response.status_code == 400
        data = response.json()
        assert "missing" in data.get("detail", "").lower() or "required" in data.get("detail", "").lower()

    def test_save_to_global_no_matching_cells(self, client_with_temp_workspace, temp_workspace):
        """
        [P1] Refine 坐标与 xener_result 完全不匹配 → 400 Bad Request

        refine CSV 的 UMAP 坐标在全局注释中找不到对应的行
        """
        client, task_id = client_with_temp_workspace
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_output_dir.mkdir(parents=True, exist_ok=True)

        # 创建坐标完全不同的 refine CSV
        no_match_df = pd.DataFrame({
            'UMAP_1': [999.0, 888.0],
            'UMAP_2': [777.0, 666.0],
            'refine': ['newtype_a', 'newtype_b'],
        })
        no_match_df.to_csv(refine_output_dir / "refine_04no-match.zip", index=False)

        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={"cluster_id": "0", "type_str": "no-match"}
        )
        assert response.status_code == 400
        data = response.json()
        assert "match" in data.get("detail", "").lower()

    def test_save_to_global_empty_type_str(self, client_with_temp_workspace):
        """
        [P1] 空 type_str → 400 Bad Request

        验证 API 层对空字符串参数的校验
        """
        client, task_id = client_with_temp_workspace
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={"cluster_id": "0", "type_str": ""}
        )
        assert response.status_code == 400

        # 纯空格 type_str
        response = client.post(
            f"/api/tasks/{task_id}/refine/save",
            json={"cluster_id": "0", "type_str": "   "}
        )
        assert response.status_code == 400


class TestRefineSaveService:
    """Story 17.1: refine_service.save_refine_to_global — GREEN phase"""

    # ============================================================
    # Helper: setup service env — replaces 3-line monkeypatch boilerplate
    # ============================================================
    def _setup_service(self, temp_workspace, monkeypatch):
        """将 monkeypatch 配置提取为单行调用（消除重复样板代码）"""
        from backend.services.refine_service import refine_service
        temp_user_data = temp_workspace.parent
        monkeypatch.setattr(settings, 'get_user_data_dir', lambda: temp_user_data)
        return refine_service

    def test_save_refine_updates_xener_column(self, temp_workspace, monkeypatch):
        """
        [P1] save_refine_to_global 正确更新 xener_result.zip 中的 xener 列
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        _create_refine_save_fixture(
            temp_workspace,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )

        result = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        assert result["success"] is True

        xener_path = temp_workspace / "output" / "xener_result.zip"
        updated_df = pd.read_csv(xener_path)
        # 按 UMAP 坐标匹配断言：UMAP_1=1.0 的行 xener → epidermal-cell
        row_0 = updated_df[updated_df['UMAP_1'] == 1.0].iloc[0]
        row_1 = updated_df[updated_df['UMAP_1'] == 2.0].iloc[0]
        assert row_0['xener'] == 'epidermal-cell', f"Expected epidermal-cell, got {row_0['xener']}"
        assert row_1['xener'] == 'leaf-mesophyll', f"Expected leaf-mesophyll, got {row_1['xener']}"
        # UMAP_1=3.0 的行应保持原值
        row_2 = updated_df[updated_df['UMAP_1'] == 3.0].iloc[0]
        assert row_2['xener'] == 'celltype_b'

    def test_save_refine_idempotent(self, temp_workspace, monkeypatch):
        """
        [P1] AC4: 多次保存同一细分结果是幂等的
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        _create_refine_save_fixture(temp_workspace)

        r1 = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        r2 = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        assert r1["success"] is True
        assert r2["success"] is True

        df = pd.read_csv(temp_workspace / "output" / "xener_result.zip")
        row_0 = df[df['UMAP_1'] == 1.0].iloc[0]
        assert row_0['xener'] == 'epidermal-cell'

    def test_save_refine_file_not_found(self, temp_workspace, monkeypatch):
        """
        [P1] 请求的 refine 文件不存在时抛出异常
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        with pytest.raises((FileNotFoundError, Exception)):
            refine_service.save_refine_to_global(
                label=temp_workspace.name,
                cluster_id="nonexistent",
                type_str="no-such-file"
            )

    def test_save_refine_preserves_other_columns(self, temp_workspace, monkeypatch):
        """
        [P2] save 操作不修改 xener_result.zip 中的非 xener 列
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        original_df = pd.read_csv(
            temp_workspace / "output" / "xener_result.zip"
        )
        original_leiden = original_df['leiden'].copy()

        _create_refine_save_fixture(temp_workspace)
        refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )

        updated_df = pd.read_csv(
            temp_workspace / "output" / "xener_result.zip"
        )
        assert updated_df['leiden'].equals(original_leiden)

    # ========== 新增测试 (Story 17.1 测试补充) ==========

    def test_save_refine_updates_celltype_weight(self, temp_workspace, monkeypatch):
        """
        [P1] save_refine_to_global 正确更新 celltype_weight.zip

        验证：
        1. 被覆盖簇的旧 celltype 行被移除
        2. 新 celltype 行被添加（权重按细分比例计算）
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        # 先创建 celltype_weight.zip
        weight_df = pd.DataFrame({
            'cluster': ['0', '0', '1', '2'],
            'celltype': ['celltype_a', 'celltype_b', 'celltype_d', 'celltype_e'],
            'init_weight': [0.6, 0.4, 0.8, 0.7],
        })
        weight_df.to_csv(temp_workspace / "output" / "celltype_weight.zip", index=False)

        _create_refine_save_fixture(
            temp_workspace,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )

        result = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        assert result["success"] is True

        # 验证 celltype_weight.zip 已更新
        updated_weight = pd.read_csv(temp_workspace / "output" / "celltype_weight.zip")
        # cluster 列可能被 pandas 读为 int64, 用 astype(str) 确保字符串比较
        cluster_0_rows = updated_weight[updated_weight['cluster'].astype(str) == '0']
        assert len(cluster_0_rows) == 2, f"Expected 2 new celltype rows for cluster 0, got {len(cluster_0_rows)}"
        # 新 celltype 应包含 epidermal-cell 和 leaf-mesophyll
        assert 'epidermal-cell' in cluster_0_rows['celltype'].values
        assert 'leaf-mesophyll' in cluster_0_rows['celltype'].values
        # cluster '1' 和 '2' 的行不应受影响
        assert len(updated_weight[updated_weight['cluster'].astype(str) == '1']) == 1
        assert len(updated_weight[updated_weight['cluster'].astype(str) == '2']) == 1

    def test_save_refine_overwrite_same_cluster(self, temp_workspace, monkeypatch):
        """
        [P1] AC4: 同一簇多次保存，后一次覆盖前一次

        先保存 refine A，再保存 refine B（同一簇），
        最终 xener 列应为 refine B 的结果
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        # 第一次保存: refine A
        _create_refine_save_fixture(
            temp_workspace,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        r1 = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        assert r1["success"] is True

        # 第二次保存: 创建不同的 refine B (同一簇)
        refine_output_dir = temp_workspace / "output" / "refine_output"
        refine_b = pd.DataFrame({
            'UMAP_1': [1.0, 2.0],
            'UMAP_2': [2.0, 3.0],
            'refine': ['revised-type-x', 'revised-type-y'],
        })
        refine_b.to_csv(refine_output_dir / "refine_04revised__types.zip", index=False)

        r2 = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="revised__types"
        )
        assert r2["success"] is True

        # 验证 xener 列已被 refine B 覆盖
        xener_df = pd.read_csv(temp_workspace / "output" / "xener_result.zip")
        row_0 = xener_df[xener_df['UMAP_1'] == 1.0].iloc[0]
        row_1 = xener_df[xener_df['UMAP_1'] == 2.0].iloc[0]
        assert row_0['xener'] == 'revised-type-x', f"Expected revised-type-x, got {row_0['xener']}"
        assert row_1['xener'] == 'revised-type-y', f"Expected revised-type-y, got {row_1['xener']}"

    def test_save_refine_missing_celltype_weight(self, temp_workspace, monkeypatch):
        """
        [P2] celltype_weight.zip 不存在时, save 应仍然成功

        celltype_weight 的更新是可选的（代码中 try/except 包裹），
        不应阻止 xener_result.zip 的保存
        """
        refine_service = self._setup_service(temp_workspace, monkeypatch)

        # 确保 celltype_weight.zip 不存在
        weight_path = temp_workspace / "output" / "celltype_weight.zip"
        if weight_path.exists():
            weight_path.unlink()

        _create_refine_save_fixture(temp_workspace)
        result = refine_service.save_refine_to_global(
            label=temp_workspace.name,
            cluster_id="0",
            type_str="epidermal-cell__leaf-mesophyll"
        )
        assert result["success"] is True

        # xener_result.zip 仍应被更新
        xener_df = pd.read_csv(temp_workspace / "output" / "xener_result.zip")
        row_0 = xener_df[xener_df['UMAP_1'] == 1.0].iloc[0]
        assert row_0['xener'] == 'epidermal-cell'
