"""Story 16.x 回归: 细分流程 cluster_key 列注入修复 (方法2)

根因 (实测确认):
  - 用户提交未填 cluster_key → 主注释流程内存里 sc.tl.leiden(adata) 现算 leiden,
    写进 config 与 xener_result.zip, 但 write_h5ad 被注释 → leiden 列从未回写源 h5ad。
  - 细分流程 refine_service 重新 read_h5ad 源文件 (obs 无 leiden 列),
    传给 xener.refine_single_cluster → core.py:853 `adata.obs[cluster_key]` → KeyError: 'leiden'
    → "细分分析失败: 'leiden'"。

方法2修复 (最小侵入, 不重算聚类, 不碰主流程):
  refine_service 读 h5ad 后, 把 xener_result.zip 的 cluster_key 列按 index 对齐
  注入 adata.obs[cluster_key], 再传��� xener。

本测试套件隔离真实 xener KG (mock _get_xener_engine), 只验证:
  T1 [复现/核心] 源 h5ad 的 obs 缺 cluster_key 列时, 传入 xener.refine_single_cluster
     的 adata.obs 已被注入 cluster_key 列, 且值与 xener_result.zip 对齐 (修复前 KeyError)。
  T2 注入按 obs_names (index) 对齐, 不是按行号盲填。
  T3 xener_result 是 UI 选簇的权威来源: h5ad 残留陈旧 cluster_key 列时, 注入以 xener_result 为准纠正。
  T4 端到端: 修复后 refine_single_cluster 成功落盘 refine_*.zip (success=True)。
"""

import shutil
import tempfile
from pathlib import Path
from unittest.mock import MagicMock, patch

import numpy as np
import pandas as pd
import pytest
import anndata as ad

from backend.core.config import settings


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

CELL_IDS = [f"cell_{i}" for i in range(6)]
# xener_result.zip 的 leiden 列 (真相来源)。故意打乱顺序 + 用非平凡 index
# 以便 T2 验证按 index 对齐而非按行号。
LEIDEN_BY_CELL = {
    "cell_0": 0, "cell_1": 0, "cell_2": 1,
    "cell_3": 1, "cell_4": 2, "cell_5": 2,
}


def _make_adata_without_leiden(cell_ids=CELL_IDS):
    """构造一个 obs 不含 leiden 列的 AnnData (复刻真实源 h5ad)。"""
    n = len(cell_ids)
    X = np.zeros((n, 3), dtype="float32")
    obs = pd.DataFrame(
        {
            "Celltype": ["x"] * n,
            "Seurat_clusters": list(range(n)),
        },
        index=cell_ids,
    )
    var = pd.DataFrame(index=["gene1", "gene2", "gene3"])
    a = ad.AnnData(X=X, obs=obs, var=var)
    return a


def _write_task_workspace(root: Path, label: str, *,
                          xener_cell_order=CELL_IDS,
                          cluster_key="leiden"):
    """在 root 下铺一个最小但合法的任务工作区 (config + xener_result + gene_homolo_weight + h5ad)。"""
    ws = root / label
    (ws / "output" / "refine_output").mkdir(parents=True)

    import yaml
    config = {
        "label": label,
        "organ": "Leaf",
        "cluster_key": cluster_key,
        "model_species": ["Oryza_sativa"],
        "non_model_h5ad": f"{label}/source.h5ad",
        "outdir": f"{label}/output",
        "status": "finished",
        "error_msg": "",
        "gene_homolo_weight": f"{label}/output/gene_homolo_weight.zip",
    }
    with open(ws / "data_info.yaml", "w") as f:
        yaml.dump(config, f)

    # xener_result.zip: 索引为细胞ID, 含 cluster_key 列 (注入的真相来源)
    umap_df = pd.DataFrame(
        {
            "UMAP_1": [float(i) for i in range(len(xener_cell_order))],
            "UMAP_2": [float(i) + 0.5 for i in range(len(xener_cell_order))],
            cluster_key: [LEIDEN_BY_CELL[c] for c in xener_cell_order],
            "xener": ["celltype_a"] * len(xener_cell_order),
        },
        index=xener_cell_order,
    )
    umap_df.index.name = None
    umap_df.to_csv(ws / "output" / "xener_result.zip")  # 保留索引

    gene_df = pd.DataFrame({"gene": ["gene1", "gene2"], "weight": [0.9, 0.7]})
    gene_df.to_csv(ws / "output" / "gene_homolo_weight.zip", index=False)

    # 源 h5ad: obs 不含 cluster_key 列
    a = _make_adata_without_leiden()
    a.write_h5ad(ws / "source.h5ad")

    return ws


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def temp_user_data(monkeypatch):
    temp_dir = Path(tempfile.mkdtemp())
    monkeypatch.setattr(settings, "get_user_data_dir", lambda: temp_dir)
    yield temp_dir
    shutil.rmtree(temp_dir, ignore_errors=True)


def _patched_engine(capture: dict):
    """构造一个 mock xener_ann: read_h5ad 返回无 leiden 的 adata,
    refine_single_cluster 捕获收到的 adata 并返回合法 refine_result。"""
    def fake_read_h5ad(path):
        a = _make_adata_without_leiden()
        capture["read_adata"] = a
        return a

    def fake_refine_single_cluster(adata, gene_homolo_weight, cluster_key,
                                   cluster_id, celltypes, key_added, organ,
                                   split_method="argmax", markergene_method="all"):
        # 关键: 真实 xener 在此访问 adata.obs[cluster_key]。捕获 adata 供断言。
        capture["refine_adata"] = adata
        capture["refine_cluster_key"] = cluster_key
        capture["refine_cluster_id"] = cluster_id
        # 模拟真实库行为: 若 obs 无 cluster_key 列则抛 KeyError (复刻 core.py:853)
        _ = adata.obs[cluster_key]
        # 该簇的细胞数
        mask = adata.obs[cluster_key].astype(str) == str(cluster_id)
        n_sub = int(mask.sum())
        refine_df = pd.DataFrame({"refine": ["sub_a"] * n_sub})
        return None, None, refine_df

    engine = MagicMock()
    engine.get_xener_ann.return_value = MagicMock(
        read_h5ad=fake_read_h5ad,
        refine_single_cluster=fake_refine_single_cluster,
    )
    return engine


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class TestRefineClusterKeyInjection:
    def test_T1_injects_cluster_key_into_adata_obs(self, temp_user_data):
        """[复现/核心] 源 h5ad obs 缺 leiden 列 → 传给 xener 的 adata.obs 应已含 leiden 列。

        修复前: refine_service 直接把无 leiden 的 adata 传下去 → KeyError → success=False。
        修复后: 注入后 obs 含 leiden 列 → 调用成功。
        """
        ws = _write_task_workspace(temp_user_data, "t1")
        from backend.services.refine_service import RefineService

        svc = RefineService()
        capture = {}
        with patch.object(svc, "_get_xener_engine", return_value=_patched_engine(capture)), \
             patch("xener.utils.logger.add_file_handler", lambda *a, **k: None):
            result = svc.refine_single_cluster("t1", "0", "celltype_a", "celltype_b")

        assert "refine_adata" in capture, "xener.refine_single_cluster 未被调用 (注入前已失败)"
        injected_obs = capture["refine_adata"].obs
        assert "leiden" in injected_obs.columns, (
            "传给 xener 的 adata.obs 应被注入 leiden 列 (方法2修复)"
        )
        assert result.get("success") is True, f"修复后应成功, 实际: {result}"

    def test_T2_injection_aligns_by_index_not_row_order(self, temp_user_data):
        """注入必须按 obs_names (细胞ID) 对齐, 而非按行号盲填。

        让 xener_result.zip 的行顺序与 h5ad obs 行顺序不同, 验证每个细胞拿到的
        leiden 值仍等于 LEIDEN_BY_CELL (按 ID 对齐), 否则说明是按行号错配。
        """
        shuffled = ["cell_5", "cell_3", "cell_1", "cell_4", "cell_0", "cell_2"]
        ws = _write_task_workspace(temp_user_data, "t2", xener_cell_order=shuffled)
        from backend.services.refine_service import RefineService

        svc = RefineService()
        capture = {}
        with patch.object(svc, "_get_xener_engine", return_value=_patched_engine(capture)), \
             patch("xener.utils.logger.add_file_handler", lambda *a, **k: None):
            svc.refine_single_cluster("t2", "0", "celltype_a", "celltype_b")

        obs = capture["refine_adata"].obs
        for cell_id, expected in LEIDEN_BY_CELL.items():
            actual = obs.loc[cell_id, "leiden"]
            assert str(actual) == str(expected), (
                f"{cell_id} 的 leiden 应按 index 对齐为 {expected}, 实际 {actual}"
            )

    def test_T3_xener_result_is_authoritative_over_stale_h5ad_column(self, temp_user_data):
        """h5ad 自带陈旧 cluster_key 列时, 应以 xener_result 为准 (UI 选簇的权威来源)。

        方法2: xener_result.zip 的 leiden 是 UI 选簇依据 (design.md:342),
        用户选的 cluster_id 就来自它。若 h5ad 残留一份不同的 leiden 列,
        注入应纠正为 xener_result 的值, 保证下游口径与用户所选一致。
        """
        ws = _write_task_workspace(temp_user_data, "t3")
        from backend.services.refine_service import RefineService

        # h5ad 自带一份"陈旧/错误"的 leiden 列 (全 9), 与 xener_result (0/1/2) 不同
        a = _make_adata_without_leiden()
        a.obs["leiden"] = [9, 9, 9, 9, 9, 9]
        a.write_h5ad(ws / "source.h5ad")

        svc = RefineService()
        capture = {}

        def fake_read_h5ad(path):
            return a.copy()

        eng = MagicMock()
        eng.get_xener_ann.return_value = MagicMock(
            read_h5ad=fake_read_h5ad,
            refine_single_cluster=lambda adata, *args, **kw: (
                capture.__setitem__("refine_adata", adata)
                or (None, None, pd.DataFrame({"refine": ["s"] * int(
                    (adata.obs[args[1]].astype(str) == str(args[2])).sum())}))
            ),
        )
        # refine cluster "0" — 该簇号存在于 xener_result (cell_0/cell_1), 不存在于陈旧的全 9 列
        with patch.object(svc, "_get_xener_engine", return_value=eng), \
             patch("xener.utils.logger.add_file_handler", lambda *a, **k: None):
            result = svc.refine_single_cluster("t3", "0", "celltype_a", "celltype_b")

        obs = capture["refine_adata"].obs
        # 应被 xener_result 的真相纠正 (按 index 对齐), 而非保留陈旧的全 9
        for cell_id, expected in LEIDEN_BY_CELL.items():
            assert str(obs.loc[cell_id, "leiden"]) == str(expected), (
                f"{cell_id} 应以 xener_result 为准纠正为 {expected}, 实际 {obs.loc[cell_id, 'leiden']}"
            )
        assert result.get("success") is True, f"修复后应成功, 实际: {result}"

    def test_T4_end_to_end_success_writes_refine_output(self, temp_user_data):
        """端到端: 修复后 refine 成功落盘 refine_{cluster}4{type_str}.zip。"""
        ws = _write_task_workspace(temp_user_data, "t4")
        from backend.services.refine_service import RefineService

        svc = RefineService()
        capture = {}
        with patch.object(svc, "_get_xener_engine", return_value=_patched_engine(capture)), \
             patch("xener.utils.logger.add_file_handler", lambda *a, **k: None):
            result = svc.refine_single_cluster("t4", "0", "celltype_a", "celltype_b")

        assert result.get("success") is True, f"应成功, 实际: {result}"
        out_files = list((ws / "output" / "refine_output").glob("refine_*.zip"))
        assert len(out_files) == 1, f"应落盘 1 个 refine 文件, 实际 {out_files}"
