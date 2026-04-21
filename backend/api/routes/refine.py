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
    """Get task workspace path and verify task exists"""
    # Validate task_id format to prevent path traversal
    if not task_id or not isinstance(task_id, str) or not task_id.strip():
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


class RefineRequest(BaseModel):
    cluster_id: int
    celltype1: str
    celltype2: str


class RefineSuccessResponse(BaseModel):
    success: bool
    refine_output: str
    message: str


class RefineResultItem(BaseModel):
    filename: str
    cluster_id: int
    celltypes: List[str]


class RefineListResponse(BaseModel):
    refine_results: List[RefineResultItem]


@router.post("/tasks/{task_id}/refine")
async def refine_cluster(task_id: str, request: RefineRequest):
    """
    Perform refinement analysis on the specified cluster

    - **task_id**: Task ID
    - **cluster_id**: Cluster ID to refine
    - **celltype1**: First candidate cell type
    - **celltype2**: Second candidate cell type
    """
    # First verify task exists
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
                message=result.get("message", "Refinement analysis completed")
            )
        else:
            raise HTTPException(status_code=500, detail=result.get("error", "Refinement analysis failed"))

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Refinement analysis API failed: {e}")
        raise HTTPException(status_code=500, detail=f"Refinement analysis failed: {str(e)}")


@router.get("/tasks/{task_id}/result/refine-list", response_model=RefineListResponse)
async def get_refine_list(task_id: str):
    """
    Get all refinement results for a task
    """
    try:
        result = refine_service.get_refine_results(task_id)
        return RefineListResponse(refine_results=result.get("refine_results", []))

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get refine list API failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get refine list: {str(e)}")
