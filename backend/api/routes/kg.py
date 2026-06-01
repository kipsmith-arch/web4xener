"""
知识图谱 API 路由模块

提供图谱计数类接口:
- GET /api/kg/genecount/{celltype} - 获取细胞类型的基因计数
- GET /api/kg/celltypecount/{gene} - 获取基因的细胞类型计数
- POST /api/kg/gene2celltype - 获取基因-细胞类型关联矩阵
- POST /api/kg/celltype2celltype - 获取细胞类型-细胞类型关联矩阵
"""
import logging
from typing import Optional, List, Literal
from fastapi import APIRouter, HTTPException, Path, Request
from pydantic import BaseModel, Field

from backend.core.xener_engine import get_xener_engine
from backend.core.config import settings
from backend.middleware.rate_limit import limiter, concurrency_limit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/kg", tags=["knowledge-graph"])


def getKGEndpointLimit():
    """获取 KG 端点的限流配置"""
    return settings.api_rate_limit


class CountResponse(BaseModel):
    """计数响应模型"""
    count: int


class CSRMatrix(BaseModel):
    """CSR 稀疏矩阵格式"""
    format: Literal["csr"]
    data: List[float]
    indices: List[int]
    indptr: List[int]
    shape: List[int]


class Gene2CellTypeRequest(BaseModel):
    """基因-细胞类型关联矩阵请求"""
    homolo_nodes: List[str] = Field(..., description="同源节点列表，必选非空，最大长度 100")
    organ: Optional[str] = Field(None, description="器官类型")
    candidate_type: Optional[List[str]] = Field(None, description="细胞类型候选列表")


class Gene2CellTypeResponse(BaseModel):
    """基因-细胞类型关联矩阵响应"""
    genes: List[str]
    celltypes: List[str]
    matrix: CSRMatrix


class Celltype2CelltypeRequest(BaseModel):
    """细胞类型-细胞类型关联矩阵请求"""
    nodes: List[str] = Field(..., description="细胞类型节点列表，必选非空")
    symmetric: bool = Field(False, description="是否对称")
    max_step: int = Field(1, ge=1, le=100, description="最大步长")


class Celltype2CelltypeResponse(BaseModel):
    """细胞类型-细胞类型关联矩阵响应"""
    matrix: CSRMatrix
    nodes: List[str]


class SpeciesOrganCellData(BaseModel):
    """物种-器官-细胞层级数据"""
    species: List[str]
    organ: List[str]
    cell: List[str]


class SpeciesOrganCellResponse(BaseModel):
    """物种-器官-细胞层级数据响应"""
    data: SpeciesOrganCellData


@router.get("/genecount/{celltype}", response_model=CountResponse)
@limiter.limit(getKGEndpointLimit)
async def get_genecount(
    request: Request,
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
    async with concurrency_limit(request):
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
@limiter.limit(getKGEndpointLimit)
async def get_celltypecount(
    request: Request,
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
    async with concurrency_limit(request):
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


@router.post("/gene2celltype", response_model=Gene2CellTypeResponse)
@limiter.limit(getKGEndpointLimit)
async def get_gene2celltype(
    request: Request,
    body: Gene2CellTypeRequest
):
    """
    获取基因-细胞类型关联矩阵

    Args:
        body: 请求体，包含 homolo_nodes, organ, candidate_type

    Returns:
        Gene2CellTypeResponse: 包含基因-细胞类型关联矩阵的响应

    Raises:
        HTTPException: 400 - homolo_nodes 无效
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
    async with concurrency_limit(request):
        # 1. 验证 homolo_nodes（必选非空）
        if not body.homolo_nodes or len(body.homolo_nodes) == 0:
            raise HTTPException(status_code=400, detail="homolo_nodes 参数无效：必选非空列表")

        # 3. 获取 KG 对象
        xener_engine = get_xener_engine()
        if not xener_engine.is_initialized():
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        try:
            xener_ann = xener_engine.get_xener_ann()
        except RuntimeError as e:
            logger.error(f"Xener引擎未初始化: {e}")
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        kg = xener_ann.KG

        # 4. 调用 KG 方法
        try:
            gene_nodes, celltype_nodes, gene2celltype_matrix = kg.get_gene2celltype_kg(
                homolo_nodes=body.homolo_nodes,
                organ=body.organ,
                candidate_type=body.candidate_type
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
        except (KeyError, AttributeError) as e:
            logger.error(f"获取基因-细胞类型关联矩阵失败: {e}")
            raise HTTPException(status_code=500, detail="获取基因-细胞类型关联矩阵失败")

        # 5. CSR 矩阵序列化
        matrix = gene2celltype_matrix
        return Gene2CellTypeResponse(
            genes=gene_nodes,
            celltypes=celltype_nodes,
            matrix=CSRMatrix(
                format="csr",
                data=matrix.data.tolist() if hasattr(matrix, 'data') else matrix.data,
                indices=matrix.indices.tolist() if hasattr(matrix, 'indices') else matrix.indices,
                indptr=matrix.indptr.tolist() if hasattr(matrix, 'indptr') else matrix.indptr,
                shape=list(matrix.shape)
            )
        )


@router.post("/celltype2celltype", response_model=Celltype2CelltypeResponse)
@limiter.limit(getKGEndpointLimit)
async def get_celltype2celltype(
    request: Request,
    body: Celltype2CelltypeRequest
):
    """
    获取细胞类型-细胞类型关联矩阵

    Args:
        body: 请求体，包含 nodes, symmetric, max_step

    Returns:
        Celltype2CelltypeResponse: 包含细胞类型-细胞类型关联矩阵的响应

    Raises:
        HTTPException: 400 - nodes 为空或 max_step 无效
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
    async with concurrency_limit(request):
        # 1. 验证 nodes 不为空
        if not body.nodes or len(body.nodes) == 0:
            raise HTTPException(status_code=400, detail="nodes 参数不能为空")

        # 2. 获取 KG 对象
        xener_engine = get_xener_engine()
        if not xener_engine.is_initialized():
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        try:
            xener_ann = xener_engine.get_xener_ann()
        except RuntimeError as e:
            logger.error(f"Xener引擎未初始化: {e}")
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        kg = xener_ann.KG

        # 3. 调用 KG 方法
        try:
            celltype2celltype_matrix, celltype_nodes = kg.get_celltype2celltype_kg(
                nodes=body.nodes,
                symmetric=body.symmetric,
                max_step=body.max_step
            )
        except (ValueError, TypeError, RuntimeError) as e:
            raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
        except (KeyError, AttributeError) as e:
            logger.error(f"获取细胞类型关联矩阵失败: {e}")
            raise HTTPException(status_code=500, detail="获取细胞类型关联矩阵失败")

        # 4. CSR 矩阵序列化
        matrix = celltype2celltype_matrix
        return Celltype2CelltypeResponse(
            matrix=CSRMatrix(
                format="csr",
                data=matrix.data.tolist(),
                indices=matrix.indices.tolist(),
                indptr=matrix.indptr.tolist(),
                shape=list(matrix.shape)
            ),
            nodes=celltype_nodes
        )


@router.get("/species-organ-cell", response_model=SpeciesOrganCellResponse)
@limiter.limit(getKGEndpointLimit)
async def get_species_organ_cell(request: Request):
    """
    获取物种-器官-细胞的层级结构数据

    Returns:
        SpeciesOrganCellResponse: 包含物种、器官、细胞类型列表的响应

    Raises:
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
    async with concurrency_limit(request):
        # 1. 获取 KG 对象
        xener_engine = get_xener_engine()
        if not xener_engine.is_initialized():
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        try:
            xener_ann = xener_engine.get_xener_ann()
        except RuntimeError as e:
            logger.error(f"Xener引擎未初始化: {e}")
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        kg = xener_ann.KG

        # 2. 调用 KG 方法
        try:
            result = kg.get_species_organ_cell()
        except (ValueError, TypeError, RuntimeError) as e:
            logger.error(f"获取层级数据失败: {e}")
            raise HTTPException(status_code=500, detail="获取层级数据失败")
        except (KeyError, AttributeError) as e:
            logger.error(f"获取层级数据失败: {e}")
            raise HTTPException(status_code=500, detail="获取层级数据失败")

        # 3. 构建响应
        return SpeciesOrganCellResponse(
            data=SpeciesOrganCellData(
                species=result.get("species", []),
                organ=result.get("organ", []),
                cell=result.get("cell", [])
            )
        )
