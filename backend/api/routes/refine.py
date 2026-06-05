import logging
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.services.refine_service import refine_service
from backend.core.config import settings
from backend.middleware.auth import get_current_user, require_result_access
from backend.models.user import User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["refine"])


def get_task_workspace(task_id: str) -> Path:
    """Get task workspace path and verify task exists"""
    # Validate task_id format to prevent path traversal
    if not task_id or not isinstance(task_id, str) or not task_id.strip():
        raise HTTPException(status_code=400, detail="Invalid task ID")
    if '..' in task_id or '/' in task_id or '\\' in task_id:
        raise HTTPException(status_code=400, detail="Invalid task ID")

    user_data_dir = settings.get_user_data_dir()
    workspace = user_data_dir / task_id
    config_file = workspace / "data_info.yaml"

    if not config_file.exists():
        raise HTTPException(status_code=404, detail="Task not found")

    return workspace


class RefineRequest(BaseModel):
    cluster_id: str
    celltype1: str
    celltype2: str


class RefineSuccessResponse(BaseModel):
    success: bool
    refine_output: str
    message: str


class RefineResultItem(BaseModel):
    filename: str
    cluster_id: str
    celltypes: List[str]


class RefineListResponse(BaseModel):
    refine_results: List[RefineResultItem]


@router.post("/tasks/{task_id}/refine")
async def refine_cluster(
    task_id: str,
    user: Optional[User] = Depends(get_current_user),
    request: RefineRequest = ...,
):
    """
    Perform refinement analysis on the specified cluster

    - **task_id**: Task ID
    - **cluster_id**: Cluster ID to refine
    - **celltype1**: First candidate cell type
    - **celltype2**: Second candidate cell type
    """
    await require_result_access(task_id, user)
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
async def get_refine_list(task_id: str, user: Optional[User] = Depends(get_current_user)):
    """
    Get all refinement results for a task
    """
    try:
        await require_result_access(task_id, user)
        result = refine_service.get_refine_results(task_id)
        return RefineListResponse(refine_results=result.get("refine_results", []))

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get refine list API failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get refine list: {str(e)}")
