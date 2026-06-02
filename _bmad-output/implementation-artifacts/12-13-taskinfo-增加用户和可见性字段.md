# Story 12.13: TaskInfo 增加用户和可见性字段

Status: done

## Story

As a 开发者,
I want TaskInfo 和 TaskSubmitRequest 的 Pydantic 模型包含 user_id 和 visibility 字段,
so that 后续 story 接入 PostgreSQL 后，前端可以获取和展示任务的用户归属与可见性信息。

## Acceptance Criteria

1. **Given** `TaskInfo` Pydantic 模型（`backend/models/task_schemas.py`）
   **When** 序列化任务数据
   **Then** 包含 `user_id: Optional[int]` 字段（None = 公共任务）
   **And** 包含 `visibility: str` 字段（'public' 或 'private'，默认 'public'）

2. **Given** `TaskSubmitRequest` Pydantic 模型（`backend/models/task_schemas.py`）
   **When** 接收提交请求
   **Then** 包含 `visibility: Optional[str]` 字段（'public' 或 'private'，默认由后端处理）
   **And** 不包含 `user_id`（由后端根据认证状态自动设置，非请求传入）

3. **Given** 前端任务列表 API 响应
   **When** 返回任务数据
   **Then** 每个任务对象包含 `user_id` 和 `visibility` 字段
   **Note** AC #3 将在 **story 12.14**（GET /api/tasks 按用户角色过滤，改造列表端点）接入 PostgreSQL 后正式验证。
   当前 story 仅在模型层准备字段。

## Tasks / Subtasks

- [x] Task 1: 更新 `backend/models/task_schemas.py` — TaskInfo 和 TaskSubmitRequest 增加字段 (AC: #1, #2)
  - [x] 1.1 在 `TaskInfo` 类中新增 `user_id: Optional[int] = None` 字段
  - [x] 1.2 在 `TaskInfo` 类中新增 `visibility: str = "public"` 字段
  - [x] 1.3 在 `TaskSubmitRequest` 类中新增 `visibility: Optional[str] = None` 字段
  - [x] 1.4 确认 `model_dump()` / `model_dump_json()` 序列化包含新增字段（Pydantic v2 默认行为，自动包含所有带默认值的字段）

- [x] Task 2: 验证引用兼容性 (AC: #1, #2)
  - [x] 2.1 确认 `backend/services/task_service.py` 中 `TaskInfo(label=..., ...)` 构造兼容新增字段（有默认值，向后兼容）
  - [x] 2.2 确认 `backend/services/task_service.py` 中 `TaskSubmitRequest` 构造兼容新增字段（Optional，向后兼容）
  - [x] 2.3 确认 `backend/api/routes/tasks.py` 中 `TaskSubmitRequest` 接收不受影响（`visibility` 为可选字段）
  - [x] 2.4 检查是否有 unit test 中直接构造 TaskInfo/TaskSubmitRequest 需更新

- [x] Task 3: 防止 user_id/visibility 泄漏到 data_info.yaml (AC: #1, #2)
  - [x] 3.1 在 `backend/services/task_service.py` 的 `model_dump()` 调用处添加 `exclude={'user_id', 'visibility'}`
  - [x] 3.2 确认 `data_info.yaml` 输出文件中不包含 user_id 和 visibility 字段

## Dev Notes

### 数据边界（关键！）

本项目中数据存储有明确分工，务必遵守：

| 存储 | 用途 | 包含字段 |
|------|------|---------|
| **PostgreSQL** `tasks` 表 | 任务元数据的持久化存储（后续 story 接入） | user_id, visibility, status, submit_time 等 |
| **data_info.yaml** | 算法引擎的瞬态输入配置，由 PostgreSQL 生成 | organ, model_species, cluster_key, 文件路径等 |

**约束规则：**
- **data_info.yaml 不包含 user_id / visibility** — 引擎不需要知道用户归属
- **PostgreSQL tasks 表已有 user_id / visibility 字段**（story 12.1 已创建）— 元数据只存在这里
- 当前代码仍直接读写 YAML（过渡期），PostgreSQL 全量接入在 story 12.12
- 此 story **只改 Pydantic 模型定义**，唯一例外：task_service.py 的 `model_dump()` 需增加 `exclude` 参数防止新字段泄漏到 YAML

### 数据流（设计）

```
前端 POST /api/tasks  →  TaskSubmitRequest.visibility  →  后端认证获 user_id
                                                              ↓
                                                     PostgreSQL tasks 表（后续 story 接入）
                                                              ↓
                                                     data_info.yaml（引擎瞬态输入，不含 user_id/visibility）
```

TaskInfo 模型为后续 PostgreSQL 查询结果序列化准备，当前不触发实际数据存储变更。

### Architecture Compliance

1. **模型分离规则**：Pydantic schema（`task_schemas.py`）和 SQLAlchemy ORM 模型（`task.py`）分离 — 此 story 只修改 Pydantic schema
2. **Python 导入**：使用完整项目相对导入 `from backend.models.task_schemas import TaskInfo`，禁止 `..` 相对导入
3. **配置单一入口**：所有配置通过 `from backend.core.config import settings` 访问
4. **API 字段命名**：保持 `snake_case`（与现有约定一致）

### Existing Codebase Context

**当前 `TaskInfo` 模型（`backend/models/task_schemas.py:27-37`）：**

```python
class TaskInfo(BaseModel):
    label: str
    organ: str
    model_species: List[str]
    cluster_key: str
    non_model_fasta: str
    non_model_h5ad: str
    outdir: str
    status: str = "queued"
    error_msg: str = ""
    submit_time: Optional[str] = None
```

需要新增：
- `user_id: Optional[int] = None`
- `visibility: str = "public"`

**当前 `TaskSubmitRequest` 模型（`backend/models/task_schemas.py:7-15`）：**

```python
class TaskSubmitRequest(BaseModel):
    label: str
    organ: str
    model_species: List[str]
    cluster_key: str = "leiden"
    h5ad_temp_path: str
    fasta_temp_path: str
    h5ad_original_name: str
    fasta_original_name: str
```

需要新增：
- `visibility: Optional[str] = None` — None 表示默认 "public"，由后端处理

**相关模块依赖关系：**

| 模块 | 与 TaskInfo 的关系 | 本 story 是否修改 |
|------|-------------------|------------------|
| `backend/models/task_schemas.py` | 定义 TaskInfo, TaskSubmitRequest | **是** |
| `backend/services/task_service.py` | 构造 `TaskInfo(label=..., ...)` → YAML 写入 | **仅序列化排除** — `model_dump(exclude={...})` 防止元数据泄漏 |
| `backend/api/routes/tasks.py` | 引用 TaskSubmitRequest, TaskDetailResponse | **否** — 数据由后续 story 填充 |
| `backend/services/scheduler/task_queue.py` | 引用 TaskInfo 状态字段 | **否** — 无需用户元数据 |
| `backend/models/task.py` | SQLAlchemy ORM，已有 user_id, visibility | **否** — 已就绪 |

### Key Design Decisions

**1. 只改 Pydantic 模型，不改存储/API**

这是纯数据模型变更。字段写入 PostgreSQL 和 API 响应填充分别在后续 stories 完成（12.5、12.14）。

**2. visibility 字段类型**

使用 `str` 而非 `Enum`，与现有任务状态字段风格保持一致。取值范围由业务层保证。

**3. user_id 不在请求中出现**

`TaskSubmitRequest` 不包含 `user_id`。用户身份由认证中间件获取（story 12.4 `Depends(get_current_user)`），在 story 12.5 写入 PostgreSQL 时自动设置。

**4. Optional 和默认值**

- `TaskInfo.user_id`: `Optional[int] = None` — None = 公共任务
- `TaskInfo.visibility`: `str = "public"` — 默认公开，与现有行为一致
- `TaskSubmitRequest.visibility`: `Optional[str] = None` — None = 后端默认 "public"

**5. 向后兼容性**

所有新增字段有默认值或 Optional，现有构造不受影响。但需要考虑 `model_dump()` 的序列化副作用：

- `task_service.py` 中 `TaskInfo(label=..., organ=..., ...)` 构造不受影响（`user_id`/`visibility` 使用默认值）
- Pydantic v2 的 `model_dump()` 默认输出所有声明字段，包括新字段（`user_id: None`, `visibility: "public"`）
- 如果直接写入 YAML，会导致 data_info.yaml 包含 `user_id` 和 `visibility`，**违反数据边界**
- **解决方案**：在 task_service.py 的 YAML 序列化处使用 `model_dump(exclude={'user_id', 'visibility'})` 排除元数据字段
- 这是对 task_service.py **唯一允许的修改**，仅限于序列化层面的字段排除，不涉及业务逻辑

### Project Structure Notes

```
backend/
  models/
    task_schemas.py          # [改] TaskInfo + TaskSubmitRequest 增加 user_id, visibility
```

**不修改的文件（严格遵守数据边界）：**
- `backend/api/routes/tasks.py` — API 响应字段填充在后续 story
- `backend/models/task.py` — SQLAlchemy ORM 已有字段
- `frontend/` — 纯后端模型变更

**例外——仅序列化排除：**
- `backend/services/task_service.py:134` — 在 `model_dump()` 调用处增加 `exclude={'user_id', 'visibility'}`，防止元数据泄漏到 `data_info.yaml`。此为纯序列化变更，不涉及业务逻辑。

### Testing Requirements

本 story 不涉及 API 端点变更，测试聚焦 Pydantic 模型序列化：

1. **TaskInfo 模型测试** — 验证新增字段：
   - `TaskInfo(user_id=1, visibility="private")` → dict 包含 `user_id=1`, `visibility="private"`
   - `TaskInfo(label="test", organ="leaf", ...)` → 默认 `user_id=None`, `visibility="public"`
   - Pydantic v2 的 `model_dump()` 自动包含所有声明字段（含带默认值的），无需特殊处理

2. **TaskSubmitRequest 模型测试** — 验证兼容性：
   - `TaskSubmitRequest(label="test", ..., visibility="private")` → 序列化包含 `visibility`
   - `TaskSubmitRequest(label="test", ...)` → 不传时 `visibility=None`, 向后兼容

### Review Findings (2026-05-13)

**✅ Acceptance Auditor**: 全部 AC 通过，无违规。

**Deferred:**

1. `[x] [Review][Defer] visibility 字段缺少值约束 [backend/models/task_schemas.py:16, :38]` — 字段定义为纯 str 无 Literal/validator，与现有 status 字段风格一致，改造需全局对齐
2. `[x] [Review][Defer] user_id 始终为 None，无填充路径 [backend/services/task_service.py:119-130]` — 认证中间件 (story 12.4) 和任务-用户关联 (story 12.5) 尚未接入
3. `[x] [Review][Defer] user_id/visibility 排除出 YAML 后无持久化路径 [backend/services/task_service.py:135]` — 过渡期设计，PostgreSQL 接入在 story 12.12
4. `[x] [Review][Defer] visibility=None 进入业务代码可能导致 TypeError [backend/models/task_schemas.py:16]` — 当前未使用该字段，接入时同步处理
5. `[x] [Review][Defer] 缺少端到端集成测试 [backend/tests/test_task_service.py]` — wiring 实现后补充

**Dismissed:**

- visibility 未转发到 TaskInfo — 按 spec 设计，此 story 只改 Pydantic 模型定义
- visibility 客户端可控无服务端校验 — 后续 story 实现业务逻辑

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.13] — 验收标准
- [Source: _bmad-output/planning-artifacts/architecture.md §12.2] — 数据层决策（PostgreSQL vs YAML 职责分离）
- [Source: _bmad-output/planning-artifacts/architecture.md §13.7] — 数据库 + YAML 共存策略
- [Source: _bmad-output/planning-artifacts/architecture.md §14.1] — 12.13 文件映射
- [Source: backend/models/task_schemas.py] — 当前 TaskInfo 和 TaskSubmitRequest 定义
- [Source: backend/services/task_service.py:119-130] — task_service 构造 TaskInfo 写入 YAML（需增加 exclude 参数）

## Dev Agent Record

### Agent Model Used

DeepSeek V4 Pro (via Claude Code)

### Completion Notes List

- [x] Task 1: `task_schemas.py` — TaskInfo 增加 `user_id: Optional[int] = None`, `visibility: str = "public"`；TaskSubmitRequest 增加 `visibility: Optional[str] = None`
- [x] Task 2: 验证引用兼容性 — 确认所有现有 TaskInfo/TaskSubmitRequest 构造不受影响（所有测试通过）
- [x] Task 3: `task_service.py` — `model_dump(exclude={'user_id', 'visibility'})` 防止 YAML 泄漏

### 实现总结

1. **Pydantic 模型更新**: `TaskInfo` 新增 `user_id: Optional[int] = None` 和 `visibility: str = "public"`；`TaskSubmitRequest` 新增 `visibility: Optional[str] = None`。全部使用默认值确保向后兼容。
2. **数据边界保护**: `task_service.py:135` 的 `model_dump()` 添加 `exclude={'user_id', 'visibility'}` 防止元数据泄漏到 `data_info.yaml`。
3. **测试覆盖**: 新增 6 个模型测试（TaskInfo 字段序列化 4 个 + TaskSubmitRequest 字段 2 个），验证默认值、自定义值、序列化产出和 YAML 排除。
4. **向后兼容**: 引用兼容性验证通过，所有 8 个关联测试通过无回归。

### File List

**修改:**
- `backend/models/task_schemas.py` — TaskInfo + TaskSubmitRequest 新增字段
- `backend/services/task_service.py` — `model_dump(exclude={'user_id', 'visibility'})` 防止元数据泄漏到 YAML
- `backend/tests/test_task_service.py` — 新增 TaskInfo 和 TaskSubmitRequest 字段测试

**不修改（遵守数据边界）:**
- `backend/api/routes/tasks.py` — API 响应字段填充在后续 story
- `backend/models/task.py` — SQLAlchemy ORM 已有字段
