# Story 2.3: 工作区创建和配置文件生成

Status: done

---

## Story

As a 系统,
I want 根据用户提交的信息创建工作区并生成配置文件,
So that 任务可以被正确执行。

## Acceptance Criteria

### AC1: 工作区目录创建

**Given** 用户提交任务参数通过验证
**When** 后端接收到提交请求
**Then** 在USER_DATA目录下创建以标签命名的文件夹
**And** 创建output子目录 {label}/output/

### AC2: 用户文件保存

**Given** 工作区创建成功
**When** 后端接收用户上传的文件
**Then** 将用户上传的h5ad文件保存为 {label}/{label}.h5ad
**And** 将用户上传的fasta文件保存为 {label}/{xxx}.fasta
**And** 备份原始h5ad文件为 {label}/{task_id}_raw.h5ad (即 {label}_raw.h5ad)

### AC3: 配置文件生成

**Given** 文件保存完成
**When** 后端生成配置
**Then** 生成data_info.yaml配置文件，包含:
- non_model_fasta: {label}/{xxx}.fasta (用户上传的fasta文件)
- non_model_h5ad: {label}/{label}.h5ad (用户上传的h5ad文件)
- outdir: {label}/output
- status: "queued"
- error_msg: ""
- organ: 用户选择的组织
- model_species: 用户选择的参考物种列表
- cluster_key: 用户输入的cluster key (默认为"leiden")

### AC4: 任务提交API集成

**Given** 用户点击提交按钮且所有验证通过
**When** 前端发送提交请求
**Then** 调用 `/api/tasks` POST 端点
**And** 包含所有任务参数和文件引用
**And** 返回任务创建成功响应

## Tasks / Subtasks

- [x] Task 1: 后端任务创建API开发 (AC: #1, #2, #3)
  - [x] Subtask 1.1: 实现 `/api/tasks` POST 端点
  - [x] Subtask 1.2: 实现工作区目录创建逻辑
  - [x] Subtask 1.3: 实现文件移动/复制逻辑
  - [x] Subtask 1.4: 实现 data_info.yaml 生成逻辑
- [x] Task 2: 前端任务提交集成开发 (AC: #4)
  - [x] Subtask 2.1: 在 TaskSubmitModal 中集成提交逻辑
  - [x] Subtask 2.2: 实现提交成功的回调处理
  - [x] Subtask 2.3: 关闭弹窗并刷新任务列表

---

## Dev Notes

### Project Structure Notes

基于 Epic 1 和 Epic 2 前序Story已完成的项目结构:

```
project-root/
├── backend/
│   ├── main.py
│   ├── api/
│   │   └── routes/
│   │       ├── tasks.py        # 任务路由
│   │       ├── files.py        # 文件路由
│   │       └── config.py       # 配置路由
│   ├── services/
│   │   ├── task_service.py     # 任务服务
│   │   ├── file_handler.py      # 文件处理
│   │   └── config_service.py    # 配置服务
│   └── core/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── TaskSubmitModal.vue  # 任务提交弹窗
│   │   │   └── FileUpload.vue       # 文件上传组件
│   │   ├── views/
│   │   ├── stores/
│   │   └── api/
│   │       ├── tasks.js        # 任务API
│   │       ├── upload.js       # 上传API
│   │       └── config.js       # 配置API
│   └── package.json
├── user_data/                  # 用户数据目录
└── .env
```

### Technical Stack (from architecture.md)

- **后端**: FastAPI + Uvicorn
- **前端**: Vue 3 + Element Plus + Vite
- **配置管理**: PyYAML + Pydantic

### Key Architecture Decisions

1. **任务提交流程**: Story 2.1 (文件上传) + Story 2.2 (参数配置) → Story 2.3 (任务提交)
2. **文件存储**: 用户上传的文件在提交时移动/复制到工作区
3. **配置持久化**: 使用 YAML 格式保存任务配置，支持断点恢复

### API Design

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/tasks` | POST | 提交新任务并创建工作区 |

请求体:
```python
class TaskSubmitRequest(BaseModel):
    label: str                    # 任务标签
    organ: str                   # 组织类型
    model_species: List[str]     # 参考物种列表
    cluster_key: str = "leiden"  # 聚类键名
    h5ad_path: str               # 已上传h5ad文件的临时路径
    fasta_path: str              # 已上传fasta文件的临时路径
```

响应:
```python
class TaskSubmitResponse(BaseModel):
    task_id: str
    label: str
    status: str  # "queued"
    message: str
```

### References

- [Source: epics.md#Story-2.3-工作区创建和配置文件生成](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L233-L256)
- [Source: architecture.md#4.4-API设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L213-L226)
- [Source: architecture.md#5.1-任务配置模型](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L232-L280)

### Dependencies

- **Epic 1**: Story 1.1 已完成 (项目基础设施)
  - 已在 backend/ 和 frontend/ 目录创建基础结构
  - FastAPI 和 Vue.js 环境已配置
- **Epic 2**: Story 2.1 已完成 (用户文件上传功能)
  - TaskSubmitModal.vue 已创建
  - FileUpload.vue 组件已实现
- **Epic 2**: Story 2.2 已完成 (参数配置界面)
  - 参数配置组件已实现
  - 验证逻辑已完成
  - `/api/config/options` 和 `/api/config/validate-label` 已实现

### Testing Standards

- 前端: 使用 Vitest + Vue Test Utils
- 后端: 使用 pytest
- 测试覆盖:
  - 任务提交API调用
  - 工作区创建逻辑
  - 配置文件生成
  - 错误处理

---

## Developer Context

### Technical Requirements

1. **后端任务提交API** (`/api/tasks` POST):
   - 接收任务参数和文件路径
   - 验证标签唯一性 (可复用 config_service 的逻辑)
   - 创建工作区目录结构
   - 移动/复制文件到工作区
   - 生成 data_info.yaml
   - 返回任务创建成功响应

2. **工作区目录结构**:
   ```
   USER_DATA/{label}/
   ├── {label}.h5ad          # 用户上传的h5ad文件
   ├── {label}_raw.h5ad      # 原始h5ad文件备份(用于存档)
   ├── {xxx}.fasta           # 用户上传的fasta文件
   ├── data_info.yaml        # 任务配置文件
   └── output/               # 输出目录
       └── (注释结果将保存在这里)
   ```

3. **data_info.yaml 字段**:
   ```yaml
   label: str              # 任务标签
   organ: str              # 组织类型
   model_species: List[str]  # 参考物种列表
   cluster_key: str        # 聚类键名
   non_model_fasta: str     # fasta文件相对路径
   non_model_h5ad: str      # h5ad文件相对路径
   outdir: str              # 输出目录相对路径
   status: "queued"         # 初始状态
   error_msg: ""            # 错误信息
   ```

4. **前端任务提交集成**:
   - 在 TaskSubmitModal.vue 中获取文件上传后的路径
   - 调用 `/api/tasks` POST 提交任务
   - 处理成功响应：关闭弹窗、刷新任务列表、显示成功提示
   - 处理错误响应：显示错误信息

### Architecture Compliance

- 遵循 architecture.md 中的模块设计
- 任务服务应在 `backend/services/task_service.py`
- API 路由应在 `backend/api/routes/tasks.py`
- 前端 API 封装应在 `frontend/src/api/tasks.js`

### Library/Framework Requirements

- **前端**:
  - Vue 3 Composition API
  - Element Plus (UI组件库)
  - Axios (HTTP客户端)
- **后端**:
  - FastAPI
  - Pydantic (数据验证)
  - PyYAML (配置文件)
  - Pathlib (路径处理)

### File Structure Requirements

```
backend/
├── api/
│   └── routes/
│       └── tasks.py         # 任务路由 (扩展现有)
├── services/
│   └── task_service.py      # 任务服务 (新增)
├── models/
│   └── task.py              # 任务模型 (新增)
└── main.py                  # 已在 Epic 1 创建

frontend/
├── src/
│   ├── api/
│   │   └── tasks.js            # 任务 API 封装 (新增)
│   └── components/
│       └── TaskSubmitModal.vue  # 扩展现有组件
└── package.json
```

### Testing Requirements

- **前端测试**:
  - 任务提交API调用测试
  - 成功/失败响应处理测试
  - 任务列表刷新测试

- **后端测试**:
  - 任务创建API测试
  - 工作区创建测试
  - 配置文件生成测试
  - 标签唯一性验证测试

---

## Previous Story Intelligence

### Story 2.2 Learnings

从 Story 2.2 参数配置界面的实现中:

1. **组件结构**: TaskSubmitModal.vue 已存在，包含文件上传和参数配置
2. **API集成**: 前端使用 Axios 调用后端 API
3. **验证逻辑**: 前端使用 Element Plus 的表单验证机制
4. **错误处理**: 后端使用统一的错误响应格式
5. **路径安全**: 已修复路径遍历漏洞，使用 `is_relative_to` 检查

### Files Created/Modified in Story 2.2

- backend/api/routes/config.py (新增)
- backend/services/config_service.py (新增)
- backend/tests/test_config_service.py (新增)
- frontend/src/api/config.js (新增)
- frontend/src/components/TaskSubmitModal.vue (修改)

### Key Implementation Patterns

1. **后端API开发模式**:
   - 在 `backend/api/routes/` 下创建新的路由文件
   - 在 `backend/services/` 下创建对应的服务文件
   - 在 `backend/main.py` 中注册路由

2. **前端组件开发模式**:
   - 在 `frontend/src/api/` 下创建 API 封装文件
   - 在现有组件中扩展功能
   - 使用 Element Plus 组件

3. **配置模型**:
   - 使用 Pydantic 定义请求/响应模型
   - 使用 YAML 持久化任务配置

---

## Latest Tech Information

### FastAPI Best Practices

- 使用 Pydantic 模型进行请求/响应验证
- 使用 Depends 进行依赖注入
- 异步处理使用 async/await
- 使用 HTTPException 处理错误

### Vue 3 + Element Plus Best Practices

- 使用 Composition API (`<script setup>`)
- 使用 `ref` 和 `reactive` 管理响应式状态
- 表单验证使用 `el-form` 的 `rules` 属性
- 提交按钮使用 `loading` 状态

### Path Handling Best Practices

- 使用 `pathlib.Path` 处理路径
- 验证路径不超出允许的目录 (使用 `is_relative_to`)
- 使用相对路径存储在配置文件中
- 避免路径拼接漏洞

---

## Project Context Reference

详见 `project-context.md` (如存在)

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

- 后端单元测试运行: pytest backend/tests/test_task_service.py -v (19 passed)
- 所有回归测试运行: pytest backend/tests/ -v (39 passed)

### Completion Notes List

- 实现了后端任务提交API `/api/tasks` POST 端点
- 实现了工作区目录创建逻辑 (USER_DATA/{label}/)
- 实现了文件复制逻辑 (从临时目录复制到工作区)
- 实现了 h5ad 原始文件备份逻辑 ({label}_raw.h5ad)
- 实现了 data_info.yaml 配置文件生成
- 实现了前端任务提交集成，调用后端API创建任务
- 编写了后端单元测试，19个测试全部通过
- 所有回归测试通过（39个测试）

### File List

- backend/models/task.py (新增)
- backend/services/task_service.py (新增 + 添加raw h5ad备份)
- backend/api/routes/tasks.py (新增)
- backend/tests/test_task_service.py (新增)
- backend/main.py (修改 - 注册tasks路由)
- frontend/src/api/tasks.js (新增)
- frontend/src/components/TaskSubmitModal.vue (修改 - 集成任务提交)

### Change Log

- 2026-04-13: Story 2.3 实现完成，所有任务完成，状态更新为 review
- 2026-04-13: 代码审查通过，状态更新为 done
- 2026-05-09: 添加 h5ad 原始文件备份功能 ({label}_raw.h5ad)

---

## Story Completion Status

- Status: done
- Created: 2026-04-13
- Completed: 2026-04-13
