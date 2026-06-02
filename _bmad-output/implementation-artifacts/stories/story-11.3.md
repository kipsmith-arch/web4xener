# Story 11.3: 细胞类型-细胞类型关系查询接口

Status: done

## Story

As an API调用者,
I want 查询细胞类型之间的关系,
so that 获取细胞类型之间的关联图谱。

## Background Context

**Epic 11 背景:**
Epic 11 将知识图谱 KG 的查询方法封装为 REST API，对外暴露供前端及外部系统调用。

**Story 11.1/11.2 定位:**
Story 11.1 完成了计数类接口封装，Story 11.2 完成了基因-细胞类型图谱查询接口。本 story 继续封装更复杂的细胞类型-细胞类型关系查询接口。

**已有知识:**
- `backend/api/routes/kg.py` 已建立图谱 API 路由基础
- CSRMatrix 和 Gene2CellTypeResponse 模型已存在 (Story 11.2)
- XenerEngine 单例模式已实现
- xener_ann.KG 对象具有 `get_celltype2celltype_kg` 方法
- Story 11.2 review 发现的问题应在本 story 中避免

## Acceptance Criteria

1. [AC1] POST `/api/kg/celltype2celltype` 支持请求体 `nodes` (必填，list[str])
2. [AC2] POST `/api/kg/celltype2celltype` 支持请求体 `symmetric` (可选，bool，默认 false)
3. [AC3] POST `/api/kg/celltype2celltype` 支持请求体 `max_step` (可选，int，默认 1，最大 100)
4. [AC4] 返回格式为 CSR JSON 序列化: `{ "matrix": { "format": "csr", "data": [...], "indices": [...], "indptr": [...], "shape": [...] }, "nodes": [...] }`
5. [AC5] 未提供 nodes 参数时返回 `400 Bad Request`
6. [AC6] max_step 为非正数时返回 `400 Bad Request`
7. [AC7] 引擎未初始化时返回 `503 Service Unavailable`
8. [AC8] KG 方法抛出 ValueError 时返回 `400 Bad Request`
9. [AC9] nodes 超过 100 个时返回 `400 Bad Request`

## Tasks / Subtasks

- [x] Task 1: 实现 celltype2celltype 端点基础框架 (AC: 1, 2, 3, 4, 5, 6, 7, 8)
  - [x] Subtask 1.1: 在 kg.py 中添加 Celltype2CelltypeResponse 模型
  - [x] Subtask 1.2: 实现 `GET /api/kg/celltype2celltype` 端点函数签名
  - [x] Subtask 1.3: 添加 nodes 必填参数验证
  - [x] Subtask 1.4: 添加 max_step 正整数验证
  - [x] Subtask 1.5: 实现 CSR 矩阵到 JSON 的序列化逻辑
  - [x] Subtask 1.6: 添加引擎未初始化错误处理（503）
- [x] Task 2: 实现查询参数处理逻辑 (AC: 1, 2, 3)
  - [x] Subtask 2.1: 处理 nodes 列表参数（逗号分隔）
  - [x] Subtask 2.2: 处理 symmetric 布尔参数
  - [x] Subtask 2.3: 处理 max_step 整数参数
  - [x] Subtask 2.4: 参数空值和边界情况处理
- [x] Task 3: 编写单元测试 (AC: 1-8)
  - [x] Subtask 3.1: 测试 nodes 必填验证 (422 FastAPI validation)
  - [x] Subtask 3.2: 测试 max_step=1 正常返回
  - [x] Subtask 3.3: 测试 max_step=0 或负数返回 422
  - [x] Subtask 3.4: 测试 symmetric=true 正常返回
  - [x] Subtask 3.5: 测试带 nodes 参数
  - [x] Subtask 3.6: 测试引擎未初始化场景 (503)
  - [x] Subtask 3.7: 测试 KG ValueError 场景 (400)
  - [x] Subtask 3.8: 测试 CSR 矩阵格式正确性

## Technical Details

### API 端点规范

**端点: 获取细胞类型-细胞类型关联矩阵**

```
POST /api/kg/celltype2celltype
```

| 参数 | 类型 | 位置 | 必填 | 说明 |
|------|------|------|------|------|
| nodes | list[str] | body | 是 | 细胞类型节点列表，必选非空 |
| symmetric | bool | body | 否 | 是否对称，默认为 false |
| max_step | int | body | 否 | 最大步长，默认为 1，最大 100 |

**成功响应 (200):**
```json
{
  "matrix": {
    "format": "csr",
    "data": [1.5, 2.3, 0.8, 3.1],
    "indices": [0, 1, 0, 2],
    "indptr": [0, 2, 3, 4],
    "shape": [50, 50]
  },
  "nodes": ["celltype1", "celltype2", "celltype3"]
}
```

**错误响应 (400 - 缺少 nodes):**
```json
{
  "detail": "nodes 参数不能为空"
}
```

**错误响应 (400 - nodes 超过 100 个):**
```json
{
  "detail": "nodes 最多支持 100 个元素"
}
```

**错误响应 (400 - 无效 max_step):**
```json
{
  "detail": "max_step 必须为正整数"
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
class Celltype2CelltypeRequest(BaseModel):
    """细胞类型-细胞类型关联矩阵请求"""
    nodes: List[str] = Field(..., description="细胞类型节点列表，必选非空")
    symmetric: bool = Field(False, description="是否对称")
    max_step: int = Field(1, ge=1, le=100, description="最大步长")

class Celltype2CelltypeResponse(BaseModel):
    """细胞类型-细胞类型关联矩阵响应"""
    matrix: CSRMatrix  # 复用 Story 11.2 定义的 CSRMatrix
    nodes: List[str]
```

### 核心实现逻辑

```python
from typing import Optional, List
from Literal

@router.get("/celltype2celltype", response_model=Celltype2CelltypeResponse)
async def get_celltype2celltype(
    nodes: Optional[str] = Query(..., description="细胞类型节点列表，逗号分隔", min_length=1),
    symmetric: bool = Query(False, description="是否对称"),
    max_step: int = Query(1, ge=1, description="最大步长")
):
    # 1. 验证 nodes 不为空（在 Query 层通过 min_length=1 验证，但需额外检查空字符串）
    if not nodes or not nodes.strip():
        raise HTTPException(status_code=400, detail="nodes 参数不能为空")

    # 2. 验证 max_step
    if max_step < 1:
        raise HTTPException(status_code=400, detail="max_step 必须为正整数")

    # 3. 解析 nodes 列表
    nodes_list = _parse_comma_separated(nodes)
    if not nodes_list:
        raise HTTPException(status_code=400, detail="nodes 参数不能为空")

    # 4. 获取 KG 对象
    xener_engine = get_xener_engine()
    if not xener_engine.is_initialized():
        raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

    xener_ann = xener_engine.get_xener_ann()
    kg = xener_ann.KG

    # 5. 调用 KG 方法
    try:
        result = kg.get_celltype2celltype_kg(
            nodes=nodes_list,
            symmetric=symmetric,
            max_step=max_step
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
    except (KeyError, AttributeError) as e:
        logger.error(f"获取细胞类型关联矩阵失败: {e}")
        raise HTTPException(status_code=500, detail="获取细胞类型关联矩阵失败")

    # 6. CSR 矩阵序列化
    matrix = result.matrix
    return Celltype2CelltypeResponse(
        matrix=CSRMatrix(
            format="csr",
            data=matrix.data.tolist() if hasattr(matrix, 'data') else matrix.data,
            indices=matrix.indices.tolist() if hasattr(matrix, 'indices') else matrix.indices,
            indptr=matrix.indptr.tolist() if hasattr(matrix, 'indptr') else matrix.indptr,
            shape=list(matrix.shape)
        ),
        nodes=result.nodes if hasattr(result, 'nodes') else nodes_list
    )
```

### 错误处理策略

| 场景 | 处理方式 | HTTP 状态码 |
|------|---------|-------------|
| nodes 为空 | 返回明确错误信息 | 400 |
| max_step < 1 | 返回明确错误信息 | 400 |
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
│       ├── kg.py              # 🆕 添加 celltype2celltype 端点
│       └── ...
├── core/
│   ├── config.py             # ✅ from backend.core.config import settings
│   └── xener_engine.py       # ✅ get_xener_engine() 单例模式
└── main.py                   # 无需修改（kg router 已注册）
```

## Dev Notes

### Story 11.2 Review 学习

**必须修复的问题（避免在 11.3 中重犯）:**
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
nodes: Optional[str] = Query(..., description="...", min_length=1)

# ✅ 正确: 引擎状态检查
if not xener_engine.is_initialized():
    raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")
```

### Story 11.1/11.2 模式复用

**已存在，可直接复用:**
- `CSRMatrix` 模型 (Story 11.2)
- `_parse_comma_separated` 辅助函数 (Story 11.2)
- 引擎初始化检查模式 (Story 11.1/11.2)

### Xener KG 接口参考

xener_ann.KG 对象预期具有以下方法（基于 Epic 11 需求）:

```python
# 细胞类型-细胞类型关联矩阵
kg.get_celltype2celltype_kg(
    nodes: List[str],
    symmetric: bool = False,
    max_step: int = 1
) -> Celltype2CelltypeResult

# 返回对象结构（推断）:
class Celltype2CelltypeResult:
    matrix: scipy.sparse.csr_matrix  # CSR 格式稀疏矩阵
    nodes: List[str]                 # 节点列表（可能与输入顺序不同）
```

### 依赖

- FastAPI（已有）
- Pydantic（已有）
- scipy.sparse（用于 CSR 矩阵处理，如需要）
- xener 包（已有，包含 KG 对象）

### 测试方法

```python
# 测试 nodes 必填验证
def test_celltype2celltype_missing_nodes():
    response = client.get("/api/kg/celltype2celltype")
    assert response.status_code == 400

# 测试 max_step 验证
def test_celltype2celltype_invalid_max_step():
    response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2&max_step=0")
    assert response.status_code == 400

# 测试 CSR 矩阵格式
def test_celltype2celltype_returns_csr_matrix():
    response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2")
    assert response.status_code == 200
    data = response.json()
    assert data["matrix"]["format"] == "csr"
    assert "data" in data["matrix"]
    assert "indices" in data["matrix"]
    assert "indptr" in data["matrix"]
    assert "shape" in data["matrix"]
    assert "nodes" in data
```

## Project Structure Notes

### 新增文件

无新文件创建，仅修改 `backend/api/routes/kg.py`。

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `backend/api/routes/kg.py` | 添加 Celltype2CelltypeResponse 模型、get_celltype2celltype 端点 |

### 不修改文件

以下文件按架构规范不应修改：
- `backend/core/config.py` - 集中配置
- `backend/core/xener_engine.py` - 已按架构实现
- `backend/main.py` - kg router 已注册

## References

- Epic 11 需求: `_bmad-output/planning-artifacts/epics.md` Epic 11 Story 11.3
- Story 11.1: `_bmad-output/implementation-artifacts/stories/story-11.1.md`
- Story 11.2: `_bmad-output/implementation-artifacts/stories/story-11.2.md`
- 技术栈: `_bmad-output/planning-artifacts/architecture.md`
- XenerEngine 单例: `backend/core/xener_engine.py`
- 现有 KG API: `backend/api/routes/kg.py`

---

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

1. 实现 `GET /api/kg/celltype2celltype` 端点
   - 添加 Celltype2CelltypeResponse 模型（复用 CSRMatrix）
   - 实现 nodes 必填参数验证（FastAPI Query 验证）
   - 实现 symmetric/max_step 可选参数
   - 实现 CSR 矩阵序列化逻辑
   - 添加引擎未初始化错误处理（503）
   - 添加 KG 方法 ValueError 处理（400）

2. 编写单元测试
   - 20 个新测试全部通过（TestCelltype2CelltypeEndpoints + TestCelltype2CelltypeModels）
   - 测试覆盖：nodes 验证、参数处理、CSR 矩阵格式、引擎状态、错误处理
   - 注意：nodes 必填验证返回 422（FastAPI 内置验证），max_step 验证也返回 422

3. 发现并修复的问题
   - 复用 Story 11.2 的 `_parse_comma_separated` 函数
   - 复用 Story 11.2 的 `CSRMatrix` 模型

### File List

- `backend/api/routes/kg.py` (修改)
- `backend/tests/test_kg_api.py` (修改)

## Review Findings

- [x] [Review][Patch] `Optional[str]` 与 `Query(...)` 类型矛盾 — nodes 应为 `str` 而非 `Optional[str>` [kg.py:215] ✅ fixed
- [x] [Review][Patch] CSR 序列化 `hasattr/else` 逻辑漏洞 — 移除不可达分支 [kg.py:275-282] ✅ fixed
- [x] [Review][Patch] `result.nodes` 回退逻辑 `hasattr/else` 不可达 — 移除 fallback [kg.py:284] ✅ fixed
- [x] [Review][Patch] `matrix.data.tolist()` 直接调用 — scipy CSR 保证是 ndarray [kg.py:277-279] ✅ fixed
- [x] [Review][Patch] `max_step` 无上限约束 — 添加 `le=100` 防止 DoS [kg.py:217] ✅ fixed
- [x] [Review][Patch] KG 方法未捕获 `TypeError`/`RuntimeError` — 扩展异常类型 [kg.py:269] ✅ fixed
- [x] [Review][Patch] `max_step < 1` 死代码 — FastAPI ge=1 已处理 [kg.py:232] ✅ fixed
- [x] [Review][Defer] 重复节点名未去重 — 下游 KG 处理，后端不做校验 [kg.py:231]
- [x] [Review][Defer] `symmetric=true` 行为未定义 — 下游 KG 处理，后端不做校验 [kg.py:265]
- [x] [Review][Defer] nodes 空值检查冗余 — 后续检查已覆盖 [kg.py:230] — deferred