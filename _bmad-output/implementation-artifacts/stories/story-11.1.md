# Story 11.1: 计数类接口封装

Status: done

## Story

As an API调用者,
I want 通过 REST API 获取细胞类型的基因计数和基因的细胞类型计数,
so that 可以在前端展示和外部调用中获取图谱的统计信息。

## Background Context

**Epic 11 背景:**
Epic 11 将知识图谱 KG 的查询方法封装为 REST API，对外暴露供前端及外部系统调用。

**Story 11.1 定位:**
作为 Epic 11 的第一个 story，本 story 专注于最简单的两类计数接口封装：
- `get_genecount_kg(celltype)` → 基因计数
- `get_celltypecount_kg(gene)` → 细胞类型计数

后续 story 将封装更复杂的图谱查询接口。

**已有知识:**
Xener 算法引擎 (`backend/core/xener_engine.py`) 已实现单例模式，包含 `get_xener_ann()` 方法返回 xener_ann 对象。xener_ann 包含 KG (Knowledge Graph) 对象，具有 `get_genecount_kg` 和 `get_celltypecount_kg` 方法。

## Acceptance Criteria

1. [AC1] GET `/api/kg/genecount/{celltype}` 返回该细胞类型的基因计数，格式 `{ "count": <int> }`
2. [AC2] GET `/api/kg/celltypecount/{gene}` 返回该基因的细胞类型计数，格式 `{ "count": <int> }`
3. [AC3] 请求的 celltype 不存在时返回 `404 Not Found`，错误信息提示资源不存在
4. [AC4] 请求的 gene 不存在时返回 `404 Not Found`，错误信息提示资源不存在
5. [AC5] 所有接口响应时间 < 1秒

## Tasks / Subtasks

- [x] Task 1: 创建图谱 API 路由模块 (AC: 1, 2, 3, 4)
  - [x] Subtask 1.1: 创建 `backend/api/routes/kg.py` 路由模块
  - [x] Subtask 1.2: 实现 `GET /api/kg/genecount/{celltype}` 端点
  - [x] Subtask 1.3: 实现 `GET /api/kg/celltypecount/{gene}` 端点
  - [x] Subtask 1.4: 添加 404 处理逻辑
- [x] Task 2: 在 main.py 中注册图谱路由 (AC: 1, 2)
  - [x] Subtask 2.1: 从 xener_engine 导入 get_xener_engine
  - [x] Subtask 2.2: 将 kg router 注册到 main.py
- [x] Task 3: 编写单元测试 (AC: 1, 2, 3, 4)
  - [x] Subtask 3.1: 测试 genecount 接口 - 存在细胞类型
  - [x] Subtask 3.2: 测试 genecount 接口 - 不存在细胞类型 (404)
  - [x] Subtask 3.3: 测试 celltypecount 接口 - 存在基因
  - [x] Subtask 3.4: 测试 celltypecount 接口 - 不存在基因 (404)

## Technical Details

### API 端点规范

**端点 1: 获取细胞类型的基因计数**

```
GET /api/kg/genecount/{celltype}
```

| 参数 | 类型 | 位置 | 说明 |
|------|------|------|------|
| celltype | str | path | 细胞类型名称 |

**成功响应 (200):**
```json
{
  "count": 123
}
```

**错误响应 (404):**
```json
{
  "detail": "细胞类型 'xxx' 不存在"
}
```

---

**端点 2: 获取基因的细胞类型计数**

```
GET /api/kg/celltypecount/{gene}
```

| 参数 | 类型 | 位置 | 说明 |
|------|------|------|------|
| gene | str | path | 基因名称 |

**成功响应 (200):**
```json
{
  "count": 456
}
```

**错误响应 (404):**
```json
{
  "detail": "基因 'xxx' 不存在"
}
```

### 核心实现逻辑

```python
# backend/api/routes/kg.py
from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel
from backend.core.xener_engine import get_xener_engine

router = APIRouter(prefix="/api/kg", tags=["knowledge-graph"])

class CountResponse(BaseModel):
    count: int

@router.get("/genecount/{celltype}", response_model=CountResponse)
async def get_genecount(celltype: str = Path(..., description="细胞类型名称")):
    xener_engine = get_xener_engine()
    xener_ann = xener_engine.get_xener_ann()
    kg = xener_ann.KG

    try:
        count = kg.get_genecount_kg(celltype)
        if count == 0 and celltype not in kg.available_organ_set:
            raise HTTPException(status_code=404, detail=f"细胞类型 '{celltype}' 不存在")
        return CountResponse(count=count)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/celltypecount/{gene}", response_model=CountResponse)
async def get_celltypecount(gene: str = Path(..., description="基因名称")):
    xener_engine = get_xener_engine()
    xener_ann = xener_engine.get_xener_ann()
    kg = xener_ann.KG

    try:
        count = kg.get_celltypecount_kg(gene)
        if count == 0:
            raise HTTPException(status_code=404, detail=f"基因 '{gene}' 不存在")
        return CountResponse(count=count)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
```

### 错误处理策略

| 场景 | 处理方式 |
|------|---------|
| celltype 不存在 | 捕获 ValueError 或检查返回值，返回 404 |
| gene 不存在 | 捕获 ValueError 或检查返回值，返回 404 |
| KG 未初始化 | 由 xener_engine 保证，启动时已完成初始化 |
| 其他异常 | FastAPI 默认错误处理，返回 500 |

## Architecture Compliance

### 配置管理模式

**必须遵守:** 所有配置必须通过 `from backend.core.config import settings` 访问。

**本 story 不涉及新配置项**，但应确保：
- 使用 `get_xener_engine()` 获取引擎单例（已按架构规范实现）
- 不直接实例化 XenerEngine 或调用 `load_dotenv()`

### 目录结构

```
backend/
├── api/
│   └── routes/
│       ├── __init__.py      # 已存在，需确保 kg router 已注册
│       ├── kg.py            # 🆕 图谱 API 路由 (本 story 新建)
│       ├── tasks.py
│       ├── results.py
│       └── ...
├── core/
│   ├── config.py           # ✅ from backend.core.config import settings
│   └── xener_engine.py      # ✅ get_xener_engine() 单例模式
├── services/
│   └── ...
└── main.py                  # 需注册 kg router
```

## Dev Notes

### Xener KG 接口参考

xener_ann.KG 对象具有以下方法（来源: xener_engine.py 和 annotation_workflow.py 分析）:

```python
# 基因计数
kg.get_genecount_kg(celltype: str) -> int
# 返回该细胞类型关联的基因数量

# 细胞类型计数
kg.get_celltypecount_kg(gene: str) -> int
# 返回该基因关联的细胞类型数量

# 可用集合（用于验证）
kg.available_organ_set  # 可用的器官/细胞类型集合
```

### 关于 404 判断逻辑

由于 xener_ann 是外部库，其 KG 接口可能:
1. 对不存在的资源抛出 ValueError
2. 返回 0 表示不存在
3. 返回 None 表示不存在

**建议实现策略:** 先尝试调用方法，捕获异常；如果返回 0，进一步用可用集合验证是"真的为0"还是"不存在"。

### 依赖

- FastAPI（已有）
- Pydantic（已有）
- xener 包（已有，包含 KG 对象）

### 测试方法

由于需要 xener_ann 初始化才能测试，建议：

```python
# 在 xener_ann 已初始化的环境中测试
def test_genecount():
    from backend.core.xener_engine import get_xener_engine
    engine = get_xener_engine()
    ann = engine.get_xener_ann()
    kg = ann.KG

    # 测试存在的细胞类型
    count = kg.get_genecount_kg("Leaf")
    assert count > 0

    # 测试不存在的细胞类型
    try:
        kg.get_genecount_kg("NonExistent")
    except ValueError:
        pass  # 预期行为
```

## Project Structure Notes

### 新增文件

| 文件 | 说明 |
|------|------|
| `backend/api/routes/kg.py` | 图谱 API 路由模块 |

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `backend/api/routes/__init__.py` | 可能需要确保 kg router 导出 |
| `backend/main.py` | 注册 kg router 到应用 |

### 不修改文件

以下文件按架构规范不应修改：
- `backend/core/config.py` - 集中配置，单例模式
- `backend/core/xener_engine.py` - 已按架构实现

## References

- Epic 11 需求: `_bmad-output/planning-artifacts/epics.md` Epic 11 Story 11.1
- 技术栈: `_bmad-output/planning-artifacts/architecture.md`
- XenerEngine 单例: `backend/core/xener_engine.py`
- API 模式参考: `backend/api/routes/config.py`

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

- KG API routes created successfully
- All 8 unit tests passed

### Completion Notes List

1. 创建 `backend/api/routes/kg.py` 路由模块
   - 实现 `GET /api/kg/genecount/{celltype}` 端点
   - 实现 `GET /api/kg/celltypecount/{gene}` 端点
   - 包含完整的 404 错误处理

2. 更新 `backend/main.py`
   - 添加 `from backend.api.routes import kg` 导入
   - 添加 `app.include_router(kg.router)` 注册

3. 创建 `backend/tests/test_kg_api.py` 测试文件
   - 8 个单元测试全部通过
   - 测试场景覆盖：成功返回、404 错误处理、ValueError 处理

### File List

1. `backend/api/routes/kg.py` (新建)
2. `backend/main.py` (修改: 添加 kg router 导入和注册)
3. `backend/tests/test_kg_api.py` (新建)

## Review Findings

- [ ] [Review][Patch] `except Exception` 捕获过宽 (含 KeyboardInterrupt/SystemExit) [kg.py:56-58, 91-93]
- [ ] [Review][Patch] 引擎未初始化时返回模糊 500 而非服务不可用提示 [kg.py:40-42]
- [x] [Review][Dismiss] `count=0` 逻辑不一致/hasattr问题 — 不需要判断元素存在性
- [x] [Review][Dismiss] 缺少基因存在性验证机制 — 不需要
- [ ] [Review][Patch] 空字符串参数未校验 [kg.py:26, 63]
- [ ] [Review][Patch] ValueError 处理过泛，可能掩盖真实 bug [kg.py:54-55, 89-90]
- [x] [Review][Dismiss] 缺少 celltype 存在但 count=0 的正向测试 — 不需要
- [ ] [Review][Patch] 测试 fixture 参数顺序问题 [test_kg_api.py:21-30]
- [ ] [Review][Patch] 类级别 fixture 修改导致测试间状态污染 [test_kg_api.py]
- [x] [Review][Defer] 无性能测试验证 AC5 (响应时间 < 1秒) [test_kg_api.py] — deferred, 集成测试范畴
- [ ] [Review][Patch] side_effect 覆盖 return_value 语义不清 [test_kg_api.py]
- [ ] [Review][Patch] 未使用的 `patch` import [test_kg_api.py]
