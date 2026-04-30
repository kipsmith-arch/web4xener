"""
知识图谱 API 路由模块

提供图谱计数类接口:
- GET /api/kg/genecount/{celltype} - 获取细胞类型的基因计数
- GET /api/kg/celltypecount/{gene} - 获取基因的细胞类型计数
"""
import logging
from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel

from backend.core.xener_engine import get_xener_engine

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/kg", tags=["knowledge-graph"])


class CountResponse(BaseModel):
    """计数响应模型"""
    count: int


@router.get("/genecount/{celltype}", response_model=CountResponse)
async def get_genecount(
    celltype: str = Path(..., description="细胞类型名称", min_length=1)
):
    """
    获取指定细胞类型的基因计数

    Args:
        celltype: 细胞类型名称

    Returns:
        CountResponse: 包含基因数量的响应

    Raises:
        HTTPException: 400 - 参数无效
        HTTPException: 500 - 服务器内部错误
    """
    if not celltype or not celltype.strip():
        raise HTTPException(status_code=400, detail="细胞类型名称不能为空")

    xener_engine = get_xener_engine()
    try:
        xener_ann = xener_engine.get_xener_ann()
    except RuntimeError as e:
        logger.error(f"Xener引擎未初始化: {e}")
        raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

    kg = xener_ann.KG

    try:
        count = kg.get_genecount_kg(celltype)
        return CountResponse(count=count)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
    except (KeyError, AttributeError, RuntimeError) as e:
        logger.error(f"获取基因计数失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取基因计数失败: {str(e)}")


@router.get("/celltypecount/{gene}", response_model=CountResponse)
async def get_celltypecount(
    gene: str = Path(..., description="基因名称", min_length=1)
):
    """
    获取指定基因的细胞类型计数

    Args:
        gene: 基因名称

    Returns:
        CountResponse: 包含细胞类型数量的响应

    Raises:
        HTTPException: 400 - 参数无效
        HTTPException: 500 - 服务器内部错误
    """
    if not gene or not gene.strip():
        raise HTTPException(status_code=400, detail="基因名称不能为空")

    xener_engine = get_xener_engine()
    try:
        xener_ann = xener_engine.get_xener_ann()
    except RuntimeError as e:
        logger.error(f"Xener引擎未初始化: {e}")
        raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

    kg = xener_ann.KG

    try:
        count = kg.get_celltypecount_kg(gene)
        return CountResponse(count=count)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
    except (KeyError, AttributeError, RuntimeError) as e:
        logger.error(f"获取细胞类型计数失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取细胞类型计数失败: {str(e)}")
