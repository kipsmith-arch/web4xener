import os
import logging
from pathlib import Path
from typing import List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.services.refine_service import refine_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["refine"])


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


class RefineRequest(BaseModel):
    cluster_id: int
    celltype1: str
    celltype2: str


class RefineSuccessResponse(BaseModel):
    success: bool
    refine_output: str
    message: str


class RefineErrorResponse(BaseModel):
    success: bool
    error: str


class RefineResultItem(BaseModel):
    filename: str
    cluster_id: int
    celltypes: List[str]


class RefineListResponse(BaseModel):
    refine_results: List[RefineResultItem]


@router.post("/tasks/{task_id}/refine")
async def refine_cluster(task_id: str, request: RefineRequest):
    """
    对指定簇执行细分分析

    - **task_id**: 任务ID
    - **cluster_id**: 要细分的簇ID
    - **celltype1**: 第一个候选细胞类型
    - **celltype2**: 第二个候选细胞类型
    """
    # 先验证任务存在
    get_task_workspace(task_id)

    try:
        result = refine_service.refine_single_cluster(
            label=task_id,
            cluster_id=request.cluster_id,
            celltype1=request.celltype1,
            celltype2=request.celltype2
        )

        if result.get("success"):
            return RefineSuccessResponse(
                success=True,
                refine_output=result["refine_output"],
                message=result.get("message", "细分分析完成")
            )
        else:
            raise HTTPException(status_code=500, detail=result.get("error", "细分分析失败"))

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"细分分析API失败: {e}")
        raise HTTPException(status_code=500, detail=f"细分分析失败: {str(e)}")


@router.get("/tasks/{task_id}/result/refine-list", response_model=RefineListResponse)
async def get_refine_list(task_id: str):
    """
    获取任务的所有细分结果列表
    """
    try:
        result = refine_service.get_refine_results(task_id)
        return RefineListResponse(refine_results=result.get("refine_results", []))

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取细分结果列表API失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取细分结果列表失败: {str(e)}")
