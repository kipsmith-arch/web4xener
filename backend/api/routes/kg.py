"""
知识图谱 API 路由模块

提供图谱计数类接口:
- GET /api/kg/genecount/{celltype} - 获取细胞类型的基因计数
- GET /api/kg/celltypecount/{gene} - 获取基因的细胞类型计数
- GET /api/kg/gene2celltype - 获取基因-细胞类型关联矩阵
"""
import logging
from typing import Optional, List, Literal
from fastapi import APIRouter, HTTPException, Path, Query, Request
from pydantic import BaseModel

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


class Gene2CellTypeResponse(BaseModel):
    """基因-细胞类型关联矩阵响应"""
    genes: List[str]
    celltypes: List[str]
    matrix: CSRMatrix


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


def _parse_comma_separated(value: Optional[str]) -> Optional[List[str]]:
    """解析逗号分隔的字符串列表"""
    if not value:
        return None
    items = [item.strip() for item in value.split(",")]
    # 过滤空字符串
    items = [item for item in items if item]
    return items if items else None


@router.get("/gene2celltype", response_model=Gene2CellTypeResponse)
@limiter.limit(getKGEndpointLimit)
async def get_gene2celltype(
    request: Request,
    homolo_nodes: str = Query(..., description="同源节点列表，逗号分隔，必选非空，最大长度 100"),
    organ: Optional[str] = Query(None, description="器官类型"),
    resolution: Optional[str] = Query("Cell", description="'Cell' 或 'Tissue'"),
    candidate_type: Optional[str] = Query(None, description="细胞类型候选列表，逗号分隔")
):
    """
    获取基因-细胞类型关联矩阵

    Args:
        homolo_nodes: 同源节点列表，逗号分隔，必选非空，最大长度 100
        organ: 器官类型
        resolution: 分辨率，"Cell" 或 "Tissue"，默认 "Cell"
        candidate_type: 细胞类型候选列表，逗号分隔

    Returns:
        Gene2CellTypeResponse: 包含基因-细胞类型关联矩阵的响应

    Raises:
        HTTPException: 400 - homolo_nodes 无效或 resolution 参数无效
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
    async with concurrency_limit(request):
        # 1. 解析并验证 homolo_nodes（必选非空，最大长度 100）
        homolo_list = _parse_comma_separated(homolo_nodes)
        if not homolo_list:
            raise HTTPException(status_code=400, detail="homolo_nodes 参数无效：必选非空列表")
        # if len(homolo_list) > 100:
        #     raise HTTPException(status_code=400, detail="homolo_nodes 参数无效：最大长度 100")

        # 2. 验证 resolution
        if resolution not in ("Cell", "Tissue"):
            raise HTTPException(
                status_code=400,
                detail="resolution 参数无效，仅支持 'Cell' 或 'Tissue'"
            )

        # 3. 解析可选列表参数
        candidate_list = _parse_comma_separated(candidate_type) if candidate_type else None

        # 4. 获取 KG 对象
        xener_engine = get_xener_engine()
        if not xener_engine.is_initialized():
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        try:
            xener_ann = xener_engine.get_xener_ann()
        except RuntimeError as e:
            logger.error(f"Xener引擎未初始化: {e}")
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        kg = xener_ann.KG

        # 5. 调用 KG 方法
        try:
            gene_nodes, celltype_nodes, gene2celltype_matrix = kg.get_gene2celltype_kg(
                homolo_nodes=homolo_list,
                organ=organ,
                resolution=resolution,
                candidate_type=candidate_list
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
        except (KeyError, AttributeError) as e:
            logger.error(f"获取基因-细胞类型关联矩阵失败: {e}")
            raise HTTPException(status_code=500, detail="获取基因-细胞类型关联矩阵失败")

        # 6. CSR 矩阵序列化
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


@router.get("/celltype2celltype", response_model=Celltype2CelltypeResponse)
@limiter.limit(getKGEndpointLimit)
async def get_celltype2celltype(
    request: Request,
    nodes: str = Query(..., description="细胞类型节点列表，逗号分隔", min_length=1),
    symmetric: bool = Query(False, description="是否对称"),
    max_step: int = Query(1, ge=1, le=100, description="最大步长")
):
    """
    获取细胞类型-细胞类型关联矩阵

    Args:
        nodes: 细胞类型节点列表，逗号分隔
        symmetric: 是否对称，默认为 false
        max_step: 最大步长，默认为 1

    Returns:
        Celltype2CelltypeResponse: 包含细胞类型-细胞类型关联矩阵的响应

    Raises:
        HTTPException: 400 - nodes 为空或 max_step 无效
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
    async with concurrency_limit(request):
        # 1. 验证 nodes 不为空
        if not nodes or not nodes.strip():
            raise HTTPException(status_code=400, detail="nodes 参数不能为空")

        # 2. 解析 nodes 列表
        nodes_list = _parse_comma_separated(nodes)
        if not nodes_list:
            raise HTTPException(status_code=400, detail="nodes 参数不能为空")
        # if len(nodes_list) > 100:
        #     raise HTTPException(status_code=400, detail="nodes 最多支持 100 个元素")

        # 4. 获取 KG 对象
        xener_engine = get_xener_engine()
        if not xener_engine.is_initialized():
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        try:
            xener_ann = xener_engine.get_xener_ann()
        except RuntimeError as e:
            logger.error(f"Xener引擎未初始化: {e}")
            raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

        kg = xener_ann.KG

        # 5. 调用 KG 方法
        try:
            celltype2celltype_matrix, celltype_nodes = kg.get_celltype2celltype_kg(
                nodes=nodes_list,
                symmetric=symmetric,
                max_step=max_step
            )
        except (ValueError, TypeError, RuntimeError) as e:
            raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
        except (KeyError, AttributeError) as e:
            logger.error(f"获取细胞类型关联矩阵失败: {e}")
            raise HTTPException(status_code=500, detail="获取细胞类型关联矩阵失败")

        # 6. CSR 矩阵序列化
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
