# Story 11.2: 基因-细胞类型图谱查询接口

Status: done

## Story

As an API调用者,
I want 查询基因与细胞类型之间的关联关系,
so that 获取图谱中基因与细胞类型的关联矩阵。

## Background Context

**Epic 11 背景:**
Epic 11 将知识图谱 KG 的查询方法封装为 REST API，对外暴露供前端及外部系统调用。

**Story 11.1 定位:**
Story 11.1 已完成计数类接口封装（genecount、celltypecount），建立了图谱 API 的基础架构和错误处理模式。

**Story 11.2 定位:**
本 story 封装更复杂的 `get_gene2celltype_kg` 接口，返回稀疏 CSR 矩阵格式的基因-细胞类型关联矩阵。

**已有知识:**
- `backend/api/routes/kg.py` 已建立图谱 API 路由基础
- XenerEngine 单例模式已实现
- xener_ann.KG 对象具有 `get_gene2celltype_kg` 方法
- Story 11.1 review 发现的问题应在本 story 中避免

## Acceptance Criteria

1. [AC1] POST `/api/kg/gene2celltype` 请求体 `homolo_nodes` (必选，非空 list，最大长度 100)
2. [AC2] POST `/api/kg/gene2celltype` 支持请求体 `organ` (可选，str)
3. [AC3] POST `/api/kg/gene2celltype` 支持请求体 `resolution` (可选，"Cell" | "Tissue"，默认 "Cell")
4. [AC4] POST `/api/kg/gene2celltype` 支持请求体 `candidate_type` (可选，list[str])
5. [AC5] 返回格式为 CSR JSON 序列化: `{ "genes": [...], "celltypes": [...], "matrix": { "format": "csr", "data": [...], "indices": [...], "indptr": [...], "shape": [...] } }`
6. [AC6] resolution 参数为非法值时返回 `400 Bad Request`
7. [AC7] 引擎未初始化时返回 `503 Service Unavailable`
8. [AC8] homolo_nodes 为空或超过 100 时返回 `400 Bad Request`

## Tasks / Subtasks

- [x] Task 1: 实现 gene2celltype 端点基础框架 (AC: 1, 2, 3, 4, 6, 7, 8)
  - [x] Subtask 1.1: 在 kg.py 中添加 Gene2CellTypeResponse 模型（CSR 矩阵格式）
  - [x] Subtask 1.2: 实现 `GET /api/kg/gene2celltype` 端点函数签名
  - [x] Subtask 1.3: 添加 resolution 参数验证（仅允许 "Cell" 或 "Tissue"）
  - [x] Subtask 1.4: 实现 CSR 矩阵到 JSON 的序列化逻辑
  - [x] Subtask 1.5: 添加引擎未初始化错误处理（503）
- [x] Task 2: 实现查询参数处理逻辑 (AC: 1, 2, 4)
  - [x] Subtask 2.1: 处理 homolo_nodes 列表参数
  - [x] Subtask 2.2: 处理 organ 字符串参数
  - [x] Subtask 2.3: 处理 candidate_type 列表参数
  - [x] Subtask 2.4: 参数空值和边界情况处理
- [x] Task 3: 编写单元测试 (AC: 1-8)
  - [x] Subtask 3.1: 测试 resolution=Cell 正常返回
  - [x] Subtask 3.2: 测试 resolution=Tissue 正常返回
  - [x] Subtask 3.3: 测试 resolution=invalid 返回 400
  - [x] Subtask 3.4: 测试带 homolo_nodes 参数
  - [x] Subtask 3.5: 测试带 organ 参数
  - [x] Subtask 3.6: 测试带 candidate_type 参数
  - [x] Subtask 3.7: 测试引擎未初始化场景 (503)
  - [x] Subtask 3.8: 测试 CSR 矩阵格式正确性

## Technical Details

### API 端点规范

**端点: 获取基因-细胞类型关联矩阵**

```
POST /api/kg/gene2celltype
```

| 参数 | 类型 | 位置 | 必填 | 说明 |
|------|------|------|------|------|
| homolo_nodes | list[str] | body | **是** | 同源节点列表，必选非空，最大长度 100 |
| organ | str | body | 否 | 器官类型 |
| resolution | str | body | 否 | "Cell" 或 "Tissue"，默认 "Cell" |
| candidate_type | list[str] | body | 否 | 细胞类型候选列表 |

**注意:** 参数名为 `candidate_type`（不是 `condidate_type`，epic 中的拼写错误）

**成功响应 (200):**
```json
{
  "genes": ["gene1", "gene2", "gene3"],
  "celltypes": ["celltype1", "celltype2"],
  "matrix": {
    "format": "csr",
    "data": [1.5, 2.3, 0.8, 3.1],
    "indices": [0, 1, 0, 2],
    "indptr": [0, 2, 3, 4],
    "shape": [3, 2]
  }
}
```

**错误响应 (400 - 无效 resolution):**
```json
{
  "detail": "resolution 参数无效，仅支持 'Cell' 或 'Tissue'"
}
```

**错误响应 (400 - homolo_nodes 为空或超过 100):**
```json
{
  "detail": "homolo_nodes 参数无效：必选非空列表，最大长度 100"
}
```

**错误响应 (400 - 参数格式错误):**
```json
{
  "detail": "homolo_nodes 参数格式错误，应为逗号分隔的字符串列表"
}
```

**错误响应 (503 - 引擎未初始化):**
```json
{
  "detail": "服务暂不可用，请稍后重试"
}
```

### Pydantic 模型设计

```python
class Gene2CellTypeRequest(BaseModel):
    """基因-细胞类型关联矩阵请求"""
    homolo_nodes: List[str] = Field(..., description="同源节点列表，必选非空，最大长度 100")
    organ: Optional[str] = Field(None, description="器官类型")
    resolution: Optional[str] = Field("Cell", description="'Cell' 或 'Tissue'")
    candidate_type: Optional[List[str]] = Field(None, description="细胞类型候选列表")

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
```

### 核心实现逻辑

```python
from typing import Optional, List
from Literal

@router.get("/gene2celltype", response_model=Gene2CellTypeResponse)
async def get_gene2celltype(
    homolo_nodes: Optional[str] = Query(None, description="同源节点列表，逗号分隔"),
    organ: Optional[str] = Query(None, description="器官类型"),
    resolution: Optional[str] = Query("Cell", description="'Cell' 或 'Tissue'"),
    candidate_type: Optional[str] = Query(None, description="细胞类型候选列表，逗号分隔")
):
    # 1. 验证 resolution
    if resolution not in ("Cell", "Tissue"):
        raise HTTPException(
            status_code=400,
            detail="resolution 参数无效，仅支持 'Cell' 或 'Tissue'"
        )

    # 2. 解析列表参数
    homolo_list = _parse_comma_separated(homolo_nodes) if homolo_nodes else None
    candidate_list = _parse_comma_separated(candidate_type) if candidate_type else None

    # 3. 获取 KG 对象
    xener_engine = get_xener_engine()
    if not xener_engine.is_initialized():
        raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

    xener_ann = xener_engine.get_xener_ann()
    kg = xener_ann.KG

    # 4. 调用 KG 方法
    result = kg.get_gene2celltype_kg(
        homolo_nodes=homolo_list,
        organ=organ,
        resolution=resolution,
        condidate_type=candidate_list
    )

    # 5. CSR 矩阵序列化
    return Gene2CellTypeResponse(
        genes=result.genes,
        celltypes=result.celltypes,
        matrix=CSRMatrix(
            format="csr",
            data=result.matrix.data.tolist() if hasattr(result.matrix, 'data') else result.matrix.data,
            indices=result.matrix.indices.tolist() if hasattr(result.matrix, 'indices') else result.matrix.indices,
            indptr=result.matrix.indptr.tolist() if hasattr(result.matrix, 'indptr') else result.matrix.indptr,
            shape=list(result.matrix.shape)
        )
    )

def _parse_comma_separated(value: Optional[str]) -> Optional[List[str]]:
    """解析逗号分隔的字符串列表"""
    if not value:
        return None
    items = [item.strip() for item in value.split(",")]
    return items if items else None
```

### 错误处理策略

| 场景 | 处理方式 | HTTP 状态码 |
|------|---------|-------------|
| resolution 非法值 | 返回明确错误信息 | 400 |
| 引擎未初始化 | 返回服务不可用提示 | 503 |
| KG 方法抛出 ValueError | 返回错误详情 | 400 |
| KG 方法抛出其他异常 | 记录日志，返回通用错误 | 500 |

## Architecture Compliance

### 必须遵守的配置管理模式

**必须遵守:** 所有配置必须通过 `from backend.core.config import settings` 访问。

**本 story 不涉及新配置项**。

### 目录结构

```
backend/
├── api/
│   └── routes/
│       ├── kg.py              # 🆕 添加 gene2celltype 端点
│       └── ...
├── core/
│   ├── config.py             # ✅ from backend.core.config import settings
│   └── xener_engine.py       # ✅ get_xener_engine() 单例模式
└── main.py                   # 无需修改（kg router 已注册）
```

## Dev Notes

### Story 11.1 Review 学习

**必须修复的问题（避免在 11.2 中重犯）:**
1. ❌ `except Exception` 捕获过宽 - 必须指定具体异常类型
2. ❌ 引擎未初始化时返回模糊 500 - 应返回 503
3. ❌ 空字符串参数未校验 - Query 参数需验证
4. ❌ ValueError 处理过泛 - 区分不同类型的 ValueError

**正确模式:**
```python
# ✅ 正确: 区分异常类型
except ValueError as e:
    raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
except (KeyError, AttributeError) as e:
    logger.error(f"获取失败: {e}")
    raise HTTPException(status_code=500, detail="获取失败")

# ✅ 正确: Query 参数验证
homolo_nodes: Optional[str] = Query(None, description="...")

# ✅ 正确: 引擎状态检查
if not xener_engine.is_initialized():
    raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")
```

### Xener KG 接口参考

xener_ann.KG 对象预期具有以下方法（基于 Epic 11 需求）:

```python
# 基因-细胞类型关联矩阵
kg.get_gene2celltype_kg(
    homolo_nodes: Optional[List[str]] = None,
    organ: Optional[str] = None,
    resolution: str = "Cell",
    condidate_type: Optional[List[str]] = None
) -> Gene2CellTypeResult

# 返回对象结构（推断）:
class Gene2CellTypeResult:
    genes: List[str]           # 基因名称列表
    celltypes: List[str]       # 细胞类型列表
    matrix: scipy.sparse.csr_matrix  # CSR 格式稀疏矩阵
```

### 依赖

- FastAPI（已有）
- Pydantic（已有）
- scipy.sparse（用于 CSR 矩阵处理，如需要）
- xener 包（已有，包含 KG 对象）

### 测试方法

```python
# 测试 resolution 参数验证
def test_gene2celltype_invalid_resolution():
    response = client.get("/api/kg/gene2celltype?resolution=Invalid")
    assert response.status_code == 400

# 测试 CSR 矩阵格式
def test_gene2celltype_returns_csr_matrix():
    response = client.get("/api/kg/gene2celltype")
    assert response.status_code == 200
    data = response.json()
    assert data["matrix"]["format"] == "csr"
    assert "data" in data["matrix"]
    assert "indices" in data["matrix"]
    assert "indptr" in data["matrix"]
    assert "shape" in data["matrix"]
```

## Project Structure Notes

### 新增文件

无新文件创建，仅修改 `backend/api/routes/kg.py`。

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `backend/api/routes/kg.py` | 添加 Gene2CellTypeResponse 模型、get_gene2celltype 端点 |

### 不修改文件

以下文件按架构规范不应修改：
- `backend/core/config.py` - 集中配置
- `backend/core/xener_engine.py` - 已按架构实现
- `backend/main.py` - kg router 已注册

## References

- Epic 11 需求: `_bmad-output/planning-artifacts/epics.md` Epic 11 Story 11.2
- Story 11.1: `_bmad-output/implementation-artifacts/stories/story-11.1.md`
- 技术栈: `_bmad-output/planning-artifacts/architecture.md`
- XenerEngine 单例: `backend/core/xener_engine.py`
- 现有 KG API: `backend/api/routes/kg.py`

---

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

1. 实现 `GET /api/kg/gene2celltype` 端点
   - 添加 CSRMatrix 和 Gene2CellTypeResponse Pydantic 模型
   - 实现 resolution 参数验证（仅允许 "Cell" 或 "Tissue"）
   - 实现查询参数处理：homolo_nodes, organ, candidate_type
   - 实现 CSR 矩阵序列化逻辑
   - 添加引擎未初始化错误处理（503）
   - 添加 KG 方法 ValueError 处理（400）

2. 编写单元测试
   - 20 个测试全部通过
   - 测试覆盖：resolution 验证、参数处理、CSR 矩阵格式、引擎状态、错误处理

3. 发现并修复的问题
   - 修复 `_parse_comma_separated` 函数对空白字符串的处理
   - 修复 kg.py 中 Path 导入丢失的问题

### File List

- `backend/api/routes/kg.py` (修改)
- `backend/tests/test_kg_api.py` (修改)
