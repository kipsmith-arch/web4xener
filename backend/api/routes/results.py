import os
import re
import logging
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
import pandas as pd
import yaml


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["results"])


def get_task_workspace(task_id: str) -> Path:
    """获取任务工作区路径，验证任务是否存在"""
    # 验证 task_id 格式，防止路径遍历
    if not task_id or not isinstance(task_id, str):
        raise HTTPException(status_code=400, detail="无效的任务ID")
    if '..' in task_id or '/' in task_id or '\\' in task_id:
        raise HTTPException(status_code=400, detail="无效的任务ID")

    base_dir = Path(__file__).resolve().parent.parent.parent
    user_data_path = os.getenv('USER_DATA_PATH', '')
    if user_data_path:
        if Path(user_data_path).is_absolute():
            user_data_dir = Path(user_data_path)
        else:
            user_data_dir = base_dir / user_data_path
    else:
        user_data_dir = base_dir / "user_data"

    workspace = user_data_dir / task_id
    config_file = workspace / "data_info.yaml"

    if not config_file.exists():
        raise HTTPException(status_code=404, detail="任务不存在")

    return workspace


def load_task_config(task_id: str) -> dict:
    """加载任务配置文件"""
    workspace = get_task_workspace(task_id)
    config_file = workspace / "data_info.yaml"

    with open(config_file, 'r', encoding='utf-8') as f:
        config = yaml.safe_load(f)

    return config


class ClustersResponse(BaseModel):
    clusters: List[int]
    cluster_key: str


class CelltypesResponse(BaseModel):
    celltypes: List[str]


class CelltypeWeightItem(BaseModel):
    celltype: str
    init_weight: float
    cluster_count: int


class CelltypeWeightResponse(BaseModel):
    weights: List[CelltypeWeightItem]


class UmapDataResponse(BaseModel):
    umap: dict
    clusters: List
    celltypes: List[str]
    cluster_key: str


class RefineUmapResponse(BaseModel):
    umap: dict
    celltypes: List[str]
    cluster: int


@router.get("/tasks/{task_id}/result/clusters", response_model=ClustersResponse)
async def get_clusters(task_id: str):
    """获取任务结果的簇列表"""
    try:
        config = load_task_config(task_id)
        cluster_key = config.get('cluster_key', 'leiden')

        workspace = get_task_workspace(task_id)
        xener_result_path = workspace / "output" / "xener_result.zip"

        if not xener_result_path.exists():
            raise HTTPException(
                status_code=404,
                detail="结果文件不存在"
            )

        # 读取 xener_result.zip 获取簇列表
        df = pd.read_csv(xener_result_path)
        clusters = sorted(df[cluster_key].unique().tolist())

        return ClustersResponse(
            clusters=clusters,
            cluster_key=cluster_key
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取簇列表失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取簇列表失败: {str(e)}")


@router.get("/tasks/{task_id}/result/celltypes", response_model=CelltypesResponse)
async def get_celltypes(task_id: str):
    """获取细胞类型列表"""
    try:
        workspace = get_task_workspace(task_id)
        celltype_weight_path = workspace / "output" / "celltype_weight.zip"

        if not celltype_weight_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"细胞类型权重文件不存在: celltype_weight.zip"
            )

        # 读取 celltype_weight.zip 获取细胞类型列表
        df = pd.read_csv(celltype_weight_path)
        celltypes = sorted(df['celltype'].unique().tolist())

        return CelltypesResponse(celltypes=celltypes)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取细胞类型列表失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取细胞类型列表失败: {str(e)}")


@router.get("/tasks/{task_id}/result/celltype-weight", response_model=CelltypeWeightResponse)
async def get_celltype_weight(
    task_id: str,
    cluster: int = Query(..., description="簇ID")
):
    """获取指定簇的细胞类型权重"""
    try:
        workspace = get_task_workspace(task_id)
        celltype_weight_path = workspace / "output" / "celltype_weight.zip"

        if not celltype_weight_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"细胞类型权重文件不存在: celltype_weight.zip"
            )

        # 读取 celltype_weight.zip 并筛选指定簇
        df = pd.read_csv(celltype_weight_path)
        cluster_df = df[df['cluster'] == cluster]

        # 按 init_weight 降序排序
        cluster_df = cluster_df.sort_values('init_weight', ascending=False)

        weights = [
            CelltypeWeightItem(
                celltype=row.celltype,
                init_weight=float(row.init_weight),
                cluster_count=int(row.cluster_count)
            )
            for row in cluster_df.itertuples(index=False)
        ]

        return CelltypeWeightResponse(weights=weights)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取细胞类型权重失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取细胞类型权重失败: {str(e)}")


@router.get("/tasks/{task_id}/result/gene-graph")
async def get_gene_graph(
    task_id: str,
    cluster: int = Query(..., description="簇ID")
):
    """获取指定簇的基因-细胞类型关系图XML"""
    try:
        workspace = get_task_workspace(task_id)
        gene_graph_path = workspace / "output" / "annotation" / f"cluster_{cluster}_gene2celltype.xml"

        if not gene_graph_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"基因关系图文件不存在: cluster_{cluster}_gene2celltype.xml"
            )

        return FileResponse(
            gene_graph_path,
            media_type="application/xml",
            filename=f"cluster_{cluster}_gene2celltype.xml"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取基因关系图失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取基因关系图失败: {str(e)}")


@router.get("/tasks/{task_id}/result/umap", response_model=UmapDataResponse)
async def get_umap_data(task_id: str):
    """获取UMAP数据用于可视化"""
    try:
        config = load_task_config(task_id)
        cluster_key = config.get('cluster_key', 'leiden')

        workspace = get_task_workspace(task_id)
        xener_result_path = workspace / "output" / "xener_result.zip"

        if not xener_result_path.exists():
            raise HTTPException(
                status_code=404,
                detail="结果文件不存在"
            )

        # 读取 xener_result.zip
        df = pd.read_csv(xener_result_path)

        # 返回UMAP数据和聚类信息
        return UmapDataResponse(
            umap={
                "UMAP_1": df['UMAP_1'].tolist(),
                "UMAP_2": df['UMAP_2'].tolist()
            },
            clusters=df[cluster_key].tolist(),
            celltypes=df['xener'].tolist(),
            cluster_key=cluster_key
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取UMAP数据失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取UMAP数据失败: {str(e)}")


@router.get("/tasks/{task_id}/result/refine-umap", response_model=RefineUmapResponse)
async def get_refine_umap(
    task_id: str,
    cluster_id: int = Query(..., description="簇ID"),
    type_str: str = Query(..., description="细胞类型字符串，使用双下划线分隔")
):
    """获取细分结果的UMAP数据"""
    try:
        workspace = get_task_workspace(task_id)

        # 验证 type_str 格式：只允许字母、数字、下划线
        if not re.match(r'^[\w]+$', type_str):
            raise HTTPException(
                status_code=400,
                detail=f"无效的 type_str 格式: {type_str}"
            )

        # 构建文件名: refine_{cluster}4{type_str}.zip
        # type_str 使用双下划线分隔，例如: leaf__guard__cell__leaf__mesophyll
        filename = f"refine_{cluster_id}4{type_str}.zip"
        refine_result_path = workspace / "output" / "refine_output" / filename

        if not refine_result_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"细分结果文件不存在: {filename}"
            )

        # 读取 refine_*.zip 文件
        df = pd.read_csv(refine_result_path)

        # 验证必需列存在
        required_columns = ['UMAP_1', 'UMAP_2', 'refine']
        missing_columns = [col for col in required_columns if col not in df.columns]
        if missing_columns:
            raise HTTPException(
                status_code=500,
                detail=f"细分结果文件缺少必需列: {', '.join(missing_columns)}"
            )

        # 返回UMAP数据和细胞类型
        return RefineUmapResponse(
            umap={
                "UMAP_1": df['UMAP_1'].tolist(),
                "UMAP_2": df['UMAP_2'].tolist()
            },
            celltypes=df['refine'].tolist(),
            cluster=cluster_id
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取细分UMAP数据失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取细分UMAP数据失败: {str(e)}")


# ============ 文件下载端点 ============

@router.get("/tasks/{task_id}/download/xener-result")
async def download_xener_result(task_id: str):
    """下载 xener_result.zip 主结果文件"""
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "xener_result.zip"

        if not file_path.exists():
            raise HTTPException(
                status_code=404,
                detail="xener_result.zip 文件不存在"
            )

        return FileResponse(
            file_path,
            media_type="application/octet-stream",
            filename=f"{task_id}_xener_result.zip"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"下载 xener_result 失败: {e}")
        raise HTTPException(status_code=500, detail=f"下载失败: {str(e)}")


@router.get("/tasks/{task_id}/download/celltype-weight")
async def download_celltype_weight(task_id: str):
    """下载 celltype_weight.zip 细胞类型权重文件"""
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "celltype_weight.zip"

        if not file_path.exists():
            raise HTTPException(
                status_code=404,
                detail="celltype_weight.zip 文件不存在"
            )

        return FileResponse(
            file_path,
            media_type="application/octet-stream",
            filename=f"{task_id}_celltype_weight.zip"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"下载 celltype_weight 失败: {e}")
        raise HTTPException(status_code=500, detail=f"下载失败: {str(e)}")


@router.get("/tasks/{task_id}/download/gene-graph/{cluster}")
async def download_gene_graph(task_id: str, cluster: int):
    """下载指定簇的基因-细胞类型关系图 XML"""
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "annotation" / f"cluster_{cluster}_gene2celltype.xml"

        if not file_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"基因关系图文件不存在: cluster_{cluster}_gene2celltype.xml"
            )

        return FileResponse(
            file_path,
            media_type="application/xml",
            filename=f"cluster_{cluster}_gene2celltype.xml"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"下载基因关系图失败: {e}")
        raise HTTPException(status_code=500, detail=f"下载失败: {str(e)}")


@router.get("/tasks/{task_id}/download/refine-result")
async def download_refine_result(task_id: str, filename: str = Query(..., description="细分结果文件名")):
    """下载细分结果文件"""
    try:
        # 验证 filename 格式：只允许字母、数字、下划线、连字符、点号
        if not re.match(r'^[\w\-\.]+$', filename):
            raise HTTPException(
                status_code=400,
                detail=f"无效的文件名格式: {filename}"
            )

        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "refine_output" / filename

        if not file_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"细分结果文件不存在: {filename}"
            )

        return FileResponse(
            file_path,
            media_type="application/octet-stream",
            filename=filename
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"下载细分结果失败: {e}")
        raise HTTPException(status_code=500, detail=f"下载失败: {str(e)}")
