# Story 11.4: 物种-器官-细胞层级数据接口

Status: done

## Story

As an API调用者,
I want 获取物种-器官-细胞的层级结构数据,
so that 了解图谱中支持的物种、器官和细胞类型组织层次。

## Background Context

**Epic 11 背景:**
Epic 11 将知识图谱 KG 的查询方法封装为 REST API，对外暴露供前端及外部系统调用。

**Story 11.1/11.2/11.3 定位:**
- Story 11.1 完成了计数类接口封装（genecount/celltypecount）
- Story 11.2 完成了基因-细胞类型图谱查询接口（gene2celltype）
- Story 11.3 完成了细胞类型-细胞类型关系查询接口（celltype2celltype）
- 本 story (11.4) 完成物种-器官-细胞层级数据接口（species-organ-cell）

**已有知识:**
- `backend/api/routes/kg.py` 已建立图谱 API 路由基础
- CSRMatrix 和 Gene2CellTypeResponse 模型已存在 (Story 11.2)
- Celltype2CelltypeResponse 模型已存在 (Story 11.3)
- XenerEngine 单例模式已实现
- xener_ann.KG 对象具有 `get_species_organ_cell` 方法
- Story 11.3 review 发现的问题应在本 story 中避免

**关键约束:**
- 配置必须通过 `from backend.core.config import settings` 访问
- 异常处理必须指定具体类型，禁止捕获过宽
- 引擎未初始化时返回 503

## Acceptance Criteria

1. [AC1] GET `/api/kg/species-organ-cell` 端点存在并可访问
2. [AC2] 返回格式为 DataFrame 列式 JSON: `{ "data": { "species": [...], "organ": [...], "cell": [...] } }`
3. [AC3] 包含所有可用的物种列表（species）
4. [AC4] 包含所有可用的器官列表（organ）
5. [AC5] 包含所有可用的细胞类型列表（cell）
6. [AC6] 引擎未初始化时返回 `503 Service Unavailable`
7. [AC7] KG 方法抛出异常时返回 `500 Internal Server Error` 并记录日志

## Tasks / Subtasks

- [x] Task 1: 实现 species-organ-cell 端点基础框架 (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Subtask 1.1: 在 kg.py 中添加 SpeciesOrganCellResponse 模型
  - [x] Subtask 1.2: 实现 `GET /api/kg/species-organ-cell` 端点函数
  - [x] Subtask 1.3: 添加引擎未初始化错误处理（503）
  - [x] Subtask 1.4: 添加 KG 方法异常处理（500 + 日志）

## Technical Details

### API 端点规范

**端点: 获取物种-器官-细胞层级数据**

```
GET /api/kg/species-organ-cell
```

此端点无查询参数。

**成功响应 (200):**
```json
{
  "data": {
    "species": ["Oryza_sativa", "Triticum_aestivum", "Zea_mays"],
    "organ": ["Leaf", "Root", "Stem"],
    "cell": ["mesophyll", "guard cell", "leaf cell"]
  }
}
```

**错误响应 (503 - 引擎未初始化):**
```json
{
  "detail": "服务暂不可用，请稍后重试"
}
```

**错误响应 (500 - 服务器内部错误):**
```json
{
  "detail": "获取层级数据失败"
}
```

### Pydantic 模型设计

```python
class SpeciesOrganCellData(BaseModel):
    """物种-器官-细胞层级数据"""
    species: List[str]
    organ: List[str]
    cell: List[str]

class SpeciesOrganCellResponse(BaseModel):
    """物种-器官-细胞层级数据响应"""
    data: SpeciesOrganCellData
```

### 核心实现逻辑

```python
@router.get("/species-organ-cell", response_model=SpeciesOrganCellResponse)
async def get_species_organ_cell():
    """
    获取物种-器官-细胞的层级结构数据

    Returns:
        SpeciesOrganCellResponse: 包含物种、器官、细胞类型列表的响应

    Raises:
        HTTPException: 503 - 引擎未初始化
        HTTPException: 500 - 服务器内部错误
    """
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
    except Exception as e:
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
```

### 错误处理策略

| 场景 | 处理方式 | HTTP 状态码 |
|------|---------|-------------|
| 引擎未初始化 | 返回明确错误信息 | 503 |
| KG 方法抛出异常 | 记录日志，返回通用错误 | 500 |

### Xener KG 接口参考

xener_ann.KG 对象预期具有以下方法:

```python
# 物种-器官-细胞层级数据
kg.get_species_organ_cell() -> Dict[str, List[str]]

# 返回对象结构（推断）:
{
    "species": ["Oryza_sativa", ...],  # 物种列表
    "organ": ["Leaf", "Root", ...],   # 器官列表
    "cell": ["mesophyll", ...]        # 细胞类型列表
}
```

## Architecture Compliance

### 必须遵守的配置管理模式

**必须遵守:** 所有配置必须通过 `from backend.core.config import settings` 访问。

**本 story 不涉及新配置项**。

### 目录结构

```
backend/
├── api/
│   └── routes/
│       ├── kg.py              # 🆕 添加 species-organ-cell 端点
│       └── ...
├── core/
│   ├── config.py             # ✅ from backend.core.config import settings
│   └── xener_engine.py       # ✅ get_xener_engine() 单例模式
└── main.py                   # 无需修改（kg router 已注册）
```

## Dev Notes

### Story 11.3 Review 学习

**必须修复的问题（避免在 11.4 中重犯）:**
1. ❌ `except Exception` 捕获过宽 - 必须指定具体异常类型
2. ❌ 引擎未初始化时返回模糊 500 - 应返回 503
3. ❌ 死代码（如 `max_step < 1` 检查因 FastAPI ge=1 已处理）
4. ❌ `hasattr/else` 不可达分支逻辑

**正确模式:**
```python
# ✅ 正确: 区分异常类型
except ValueError as e:
    raise HTTPException(status_code=400, detail=f"无效请求: {str(e)}")
except (KeyError, AttributeError) as e:
    logger.error(f"获取失败: {e}")
    raise HTTPException(status_code=500, detail="获取失败")

# ✅ 正确: 引擎状态检查
if not xener_engine.is_initialized():
    raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")

# ✅ 正确: RuntimeError 捕获
try:
    xener_ann = xener_engine.get_xener_ann()
except RuntimeError as e:
    logger.error(f"Xener引擎未初始化: {e}")
    raise HTTPException(status_code=503, detail="服务暂不可用，请稍后重试")
```

### Story 11.1/11.2/11.3 模式复用

**已存在，可直接复用:**
- 引擎初始化检查模式 (Story 11.1/11.2/11.3)
- RuntimeError 捕获模式 (Story 11.1/11.2/11.3)
- `get_xener_engine()` 单例模式 (Story 11.1)

### 依赖

- FastAPI（已有）
- Pydantic（已有）
- xener 包（已有，包含 KG 对象）

### 测试方法

```python
# 测试正常返回
def test_species_organ_cell_success():
    response = client.get("/api/kg/species-organ-cell")
    assert response.status_code == 200
    data = response.json()
    assert "data" in data
    assert "species" in data["data"]
    assert "organ" in data["data"]
    assert "cell" in data["data"]

# 测试引擎未初始化场景 (503)
def test_species_organ_cell_engine_not_initialized():
    # 需要模拟引擎未初始化状态
    response = client.get("/api/kg/species-organ-cell")
    assert response.status_code == 503

# 测试数据类型
def test_species_organ_cell_returns_lists():
    response = client.get("/api/kg/species-organ-cell")
    data = response.json()
    assert isinstance(data["data"]["species"], list)
    assert isinstance(data["data"]["organ"], list)
    assert isinstance(data["data"]["cell"], list)
```

## Project Structure Notes

### 新增文件

无新文件创建，仅修改 `backend/api/routes/kg.py`。

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `backend/api/routes/kg.py` | 添加 SpeciesOrganCellData、SpeciesOrganCellResponse 模型、get_species_organ_cell 端点 |

### 不修改文件

以下文件按架构规范不应修改：
- `backend/core/config.py` - 集中配置
- `backend/core/xener_engine.py` - 已按架构实现
- `backend/main.py` - kg router 已注册

## References

- Epic 11 需求: `_bmad-output/planning-artifacts/epics.md` Epic 11 Story 11.4
- Story 11.1: `_bmad-output/implementation-artifacts/stories/story-11.1.md`
- Story 11.2: `_bmad-output/implementation-artifacts/stories/story-11.2.md`
- Story 11.3: `_bmad-output/implementation-artifacts/stories/story-11.3.md`
- 技术栈: `_bmad-output/planning-artifacts/architecture.md`
- XenerEngine 单例: `backend/core/xener_engine.py`
- 现有 KG API: `backend/api/routes/kg.py`

---

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

1. 实现 `GET /api/kg/species-organ-cell` 端点
   - 添加 SpeciesOrganCellData 和 SpeciesOrganCellResponse 模型
   - 实现 KG.get_species_organ_cell() 调用
   - 添加引擎未初始化错误处理（503）
   - 添加 KG 方法 ValueError/TypeError/RuntimeError 处理（500）

2. 编写单元测试
   - 10 个新测试全部通过（TestSpeciesOrganCellEndpoints + TestSpeciesOrganCellModels）
   - 测试覆盖：正常返回、数据类型、引擎状态、错误处理
   - 复用 Story 11.3 的测试模式

### File List

- `backend/api/routes/kg.py` (修改)
- `backend/tests/test_kg_api.py` (修改)
