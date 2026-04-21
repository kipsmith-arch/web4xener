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
    """Get task workspace path and verify task exists"""
    # Validate task_id format to prevent path traversal
    if not task_id or not isinstance(task_id, str):
        raise HTTPException(status_code=400, detail="Invalid task ID")
    if '..' in task_id or '/' in task_id or '\\' in task_id:
        raise HTTPException(status_code=400, detail="Invalid task ID")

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
        raise HTTPException(status_code=404, detail="Task not found")

    return workspace


def load_task_config(task_id: str) -> dict:
    """Load task config file"""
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
                detail="Result file does not exist"
            )

        # Read xener_result.zip to get cluster list
        df = pd.read_csv(xener_result_path)
        clusters = sorted(df[cluster_key].unique().tolist())

        return ClustersResponse(
            clusters=clusters,
            cluster_key=cluster_key
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get cluster list: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get cluster list: {str(e)}")


@router.get("/tasks/{task_id}/result/celltypes", response_model=CelltypesResponse)
async def get_celltypes(task_id: str):
    """获取细胞类型列表"""
    try:
        workspace = get_task_workspace(task_id)
        celltype_weight_path = workspace / "output" / "celltype_weight.zip"

        if not celltype_weight_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"Cell type weight file does not exist: celltype_weight.zip"
            )

        # Read celltype_weight.zip to get cell type list
        df = pd.read_csv(celltype_weight_path)
        celltypes = sorted(df['celltype'].dropna().unique().tolist())

        return CelltypesResponse(celltypes=celltypes)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get cell type list: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get cell type list: {str(e)}")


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
                detail=f"Cell type weight file does not exist: celltype_weight.zip"
            )

        # Read celltype_weight.zip and filter by cluster
        df = pd.read_csv(celltype_weight_path)
        cluster_df = df[df['cluster'] == cluster]

        # Sort by init_weight descending
        cluster_df = cluster_df.sort_values('init_weight', ascending=False)

        weights = [
            CelltypeWeightItem(
                celltype=row.celltype,
                init_weight=float(row.init_weight),
                cluster_count=int(row.cluster)
            )
            for row in cluster_df.itertuples(index=False)
        ]

        return CelltypeWeightResponse(weights=weights)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get cell type weight: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get cell type weight: {str(e)}")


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
                detail=f"Gene relationship graph file does not exist: cluster_{cluster}_gene2celltype.xml"
            )

        return FileResponse(
            gene_graph_path,
            media_type="application/xml",
            filename=f"cluster_{cluster}_gene2celltype.xml"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get gene graph: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get gene graph: {str(e)}")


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
                detail="Result file does not exist"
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
            celltypes=df['xener'].dropna().tolist(),
            cluster_key=cluster_key
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get UMAP data: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get UMAP data: {str(e)}")


@router.get("/tasks/{task_id}/result/refine-umap", response_model=RefineUmapResponse)
async def get_refine_umap(
    task_id: str,
    cluster_id: int = Query(..., description="簇ID"),
    type_str: str = Query(..., description="细胞类型字符串，使用双下划线分隔"),
    check_only: bool = Query(False, description="仅检查文件是否存在，不执行计算")
):
    """Get UMAP data for refinement result

    AC7: Automatically check if result file exists, return directly if yes, otherwise recalculate (unless check_only=True)
    """
    try:
        workspace = get_task_workspace(task_id)

        # Validate type_str format: allow letters, numbers, underscores, spaces
        if not re.match(r'^[\w\s]+$', type_str):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid type_str format: {type_str}"
            )

        # Build filename: refine_{cluster}4{type_str}.zip
        filename = f"refine_{cluster_id}4{type_str}.zip"
        refine_result_path = workspace / "output" / "refine_output" / filename

        # AC7: Automatically check if file exists
        if not refine_result_path.exists():
            # If check_only=True, only return file not found without recalculating
            if check_only:
                raise HTTPException(
                    status_code=404,
                    detail=f"Refine result file does not exist"
                )
            logger.info(f"Refine result file does not exist, recalculating: {filename}")

            # Parse type_str to get cell type list
            celltypes = type_str.split('__')
            if len(celltypes) != 2:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid type_str format: {type_str}, expected two cell types separated by double underscore"
                )
            celltype1, celltype2 = celltypes[0], celltypes[1]

            # Call refine service to recalculate
            from backend.services.refine_service import refine_service
            result = refine_service.refine_single_cluster(
                label=task_id,
                cluster_id=cluster_id,
                celltype1=celltype1,
                celltype2=celltype2
            )

            if not result.get("success"):
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to recalculate refine result: {result.get('error', 'Unknown error')}"
                )

            # Re-check if file was created successfully
            if not refine_result_path.exists():
                raise HTTPException(
                    status_code=500,
                    detail=f"File still does not exist after recalculation: {filename}"
                )

        # Read refine_*.zip file
        df = pd.read_csv(refine_result_path)

        # Validate required columns exist
        required_columns = ['UMAP_1', 'UMAP_2', 'refine']
        missing_columns = [col for col in required_columns if col not in df.columns]
        if missing_columns:
            raise HTTPException(
                status_code=500,
                detail=f"Refine result file missing required columns: {', '.join(missing_columns)}"
            )

        # Return UMAP data and cell types
        return RefineUmapResponse(
            umap={
                "UMAP_1": df['UMAP_1'].tolist(),
                "UMAP_2": df['UMAP_2'].tolist()
            },
            celltypes=df['refine'].dropna().tolist(),
            cluster=cluster_id
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get refine UMAP data: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get refine UMAP data: {str(e)}")


# ============ 文件下载端点 ============

# 最大文件大小限制: 10GB
MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024


def _safe_file_response(file_path: Path, workspace: Path, media_type: str, filename: str, not_found_detail: str):
    """安全地返回文件响应，防止 TOCTOU 和路径遍历攻击。

    Args:
        file_path: 要返回的文件路径
        workspace: 工作区根路径（用于安全验证）
        media_type: 文件 MIME 类型
        filename: 下载时使用的文件名
        not_found_detail: 文件不存在时返回的错误详情（由调用方提供，保持具体性）
    """
    # 解析符号链接并规范化路径
    try:
        resolved = file_path.resolve()
    except (OSError, RuntimeError) as e:
        logger.error(f"Path resolution failed: {e}")
        raise HTTPException(status_code=500, detail="File path resolution failed")

    # Validate path is within workspace (prevent .. bypass)
    workspace_resolved = workspace.resolve()
    try:
        resolved.relative_to(workspace_resolved)
    except ValueError:
        logger.warning(f"Path traversal attempt: {resolved} is not within workspace {workspace_resolved}")
        raise HTTPException(status_code=403, detail="Access to this file is forbidden")

    # 验证是普通文件
    if not resolved.is_file():
        raise HTTPException(status_code=404, detail=not_found_detail)

    # Validate file size
    try:
        file_size = resolved.stat().st_size
    except OSError as e:
        logger.error(f"Failed to get file size: {e}")
        raise HTTPException(status_code=500, detail="Cannot read file")

    if file_size > MAX_FILE_SIZE:
        logger.warning(f"File exceeds size limit: {resolved} ({file_size} bytes)")
        raise HTTPException(status_code=413, detail="File too large")

    if file_size == 0:
        logger.warning(f"File is empty: {resolved}")
        raise HTTPException(status_code=404, detail=not_found_detail)

    return FileResponse(resolved, media_type=media_type, filename=filename)


@router.get("/tasks/{task_id}/download/xener-result")
async def download_xener_result(task_id: str):
    """下载 xener_result.zip 主结果文件"""
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "xener_result.zip"
        return _safe_file_response(
            file_path, workspace,
            media_type="application/octet-stream",
            filename=f"{task_id}_xener_result.zip",
            not_found_detail="xener_result.zip file does not exist"
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to download xener_result: {e}")
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")


@router.get("/tasks/{task_id}/download/celltype-weight")
async def download_celltype_weight(task_id: str):
    """下载 celltype_weight.zip 细胞类型权重文件"""
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "celltype_weight.zip"
        return _safe_file_response(
            file_path, workspace,
            media_type="application/octet-stream",
            filename=f"{task_id}_celltype_weight.zip",
            not_found_detail="celltype_weight.zip file does not exist"
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to download celltype_weight: {e}")
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")


@router.get("/tasks/{task_id}/download/gene-graph/{cluster}")
async def download_gene_graph(task_id: str, cluster: int):
    """下载指定簇的基因-细胞类型关系图 XML"""
    # 验证 cluster 为非负整数
    if not isinstance(cluster, int) or cluster < 0:
        raise HTTPException(status_code=400, detail="Invalid cluster ID: must be a non-negative integer")
    try:
        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "annotation" / f"cluster_{cluster}_gene2celltype.xml"
        return _safe_file_response(
            file_path, workspace,
            media_type="application/xml",
            filename=f"cluster_{cluster}_gene2celltype.xml",
            not_found_detail=f"Gene relationship graph file does not exist: cluster_{cluster}_gene2celltype.xml"
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to download gene graph: {e}")
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")


@router.get("/tasks/{task_id}/download/refine-result")
async def download_refine_result(task_id: str, filename: str = Query(..., description="细分结果文件名")):
    """下载细分结果文件"""
    try:
        # 验证 filename 格式：只允许字母、数字、下划线、连字符、点号
        if not re.match(r'^[\w\-\.]+$', filename):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid filename format: {filename}"
            )

        workspace = get_task_workspace(task_id)
        file_path = workspace / "output" / "refine_output" / filename
        return _safe_file_response(
            file_path, workspace,
            media_type="application/octet-stream",
            filename=filename,
            not_found_detail=f"Refine result file does not exist: {filename}"
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to download refine result: {e}")
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")
