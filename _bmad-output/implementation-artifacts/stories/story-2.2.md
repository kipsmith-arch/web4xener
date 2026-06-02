# Story 2.2: 参数配置界面

Status: review

---

## Story

As a 用户,
I want 填写组织类型、参考物种、Cluster Key和任务标签,
so that 系统可以正确执行注释分析。

## Acceptance Criteria

### AC1: 页面加载时显示配置选项

**Given** 任务提交窗口打开
**When** 页面加载完成
**Then** 组织类型下拉菜单显示所有可用选项(list(xener_ann.KG.available_organ_set))
**And** 参考物种多选下拉菜单显示所有可用选项(list(xener_ann.blastdb.keys()))
**And** 支持多选并显示已选计数
**And** Cluster Key输入框显示默认值"leiden"

### AC2: 组织类型验证

**Given** 用户未选择组织类型
**When** 点击提交按钮
**Then** 显示错误提示: "请选择组织类型"

### AC3: 参考物种验证

**Given** 用户未选择任何参考物种
**When** 点击提交按钮
**Then** 显示错误提示: "请至少选择一个参考物种"

### AC4: 任务标签唯一性验证

**Given** 用户输入的任务标签已存在
**When** 点击提交按钮
**Then** 显示错误提示: "标签已存在"

## Tasks / Subtasks

- [x] Task 1: 后端配置选项API开发 (AC: #1)
  - [x] Subtask 1.1: 实现 `/api/config/options` 端点
  - [x] Subtask 1.2: 集成 xener_ann 获取组织类型选项
  - [x] Subtask 1.3: 集成 xener_ann 获取参考物种选项
- [x] Task 2: 前端参数配置组件开发 (AC: #1)
  - [x] Subtask 2.1: 实现组织类型下拉菜单
  - [x] Subtask 2.2: 实现参考物种多选下拉菜单
  - [x] Subtask 2.3: 实现 Cluster Key 输入框（默认值leiden）
  - [x] Subtask 2.4: 实现任务标签输入框
- [x] Task 3: 前端验证逻辑开发 (AC: #2, #3, #4)
  - [x] Subtask 3.1: 实现组织类型必选验证
  - [x] Subtask 3.2: 实现参考物种至少选择一项验证
  - [x] Subtask 3.3: 实现任务标签唯一性验证API调用

---

## Dev Notes

### Project Structure Notes

基于 Epic 1 已完成的项目结构:

```
project-root/
├── backend/
│   ├── main.py
│   ├── api/
│   │   └── routes/
│   ├── services/
│   └── core/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── views/
│   │   ├── stores/
│   │   └── api/
│   └── package.json
├── user_data/
└── .env
```

### Technical Stack (from architecture.md)

- **后端**: FastAPI + Uvicorn
- **前端**: Vue 3 + Element Plus + Vite
- **配置管理**: PyYAML + Pydantic

### Key Architecture Decisions

1. **配置选项获取**: 前端加载时调用后端API获取组织类型和参考物种选项，而非硬编码
2. **标签唯一性验证**: 提交前调用后端API验证标签唯一性
3. **Story 2.1 依赖**: 此 Story 依赖 Story 2.1 完成的文件上传功能

### API Design

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/config/options` | GET | 获取配置选项(organ/species) |
| `/api/config/validate-label` | POST | 验证任务标签唯一性 |

### References

- [Source: epics.md#Story-2.2-参数配置界面](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L206-L232)
- [Source: ux-design-specification.md#5.2-任务提交窗口组件](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md#L295-L376)
- [Source: architecture.md#4.4-API设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L213-L226)
- [Source: architecture.md#5.1-任务配置模型](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L230-L267)

### Dependencies

- **Epic 1**: Story 1.1 已完成 (项目基础设施)
  - 已在 backend/ 和 frontend/ 目录创建基础结构
  - FastAPI 和 Vue.js 环境已配置
- **Epic 2**: Story 2.1 已完成 (用户文件上传功能)
  - TaskSubmitModal.vue 已创建
  - FileUpload.vue 组件已实现

### Testing Standards

- 前端: 使用 Vitest + Vue Test Utils
- 后端: 使用 pytest
- 测试覆盖:
  - 配置选项API调用
  - 表单验证逻辑
  - 错误提示显示

---

## Developer Context

### Technical Requirements

1. **后端配置选项API** (`/api/config/options`):
   - 返回组织类型列表: `list(xener_ann.KG.available_organ_set)`
   - 返回参考物种列表: `list(xener_ann.blastdb.keys())`
   - 这需要 Xener 算法环境已初始化 (Epic 1 Story 1.1)

2. **后端标签唯一性验证API** (`/api/config/validate-label`):
   - 接收任务标签
   - 检查 USER_DATA 目录下是否存在同名文件夹
   - 返回是否可用

3. **前端参数配置组件**:
   - 组织类型下拉菜单: Element Plus `el-select` 单选
   - 参考物种下拉菜单: Element Plus `el-select` 多选 (`multiple`)
   - Cluster Key 输入框: Element Plus `el-input`，默认值 "leiden"
   - 任务标签输入框: Element Plus `el-input`

4. **前端验证逻辑**:
   - 组织类型: 必选验证
   - 参考物种: 至少选择一项验证
   - 任务标签: 非空 + 唯一性验证

### Architecture Compliance

- 遵循 architecture.md 中的模块设计
- 配置管理服务应在 `backend/services/config_service.py`
- API 路由应在 `backend/api/routes/config.py`
- 前端组件应在 `frontend/src/components/TaskSubmitModal.vue` (扩展现有组件)

### Library/Framework Requirements

- **前端**:
  - Vue 3 Composition API
  - Element Plus (UI组件库)
  - Axios (HTTP客户端)
- **后端**:
  - FastAPI
  - Pydantic (数据验证)

### File Structure Requirements

```
backend/
├── api/
│   └── routes/
│       └── config.py         # 配置选项路由 (新增)
├── services/
│   └── config_service.py     # 配置服务 (新增)
└── main.py                  # 已在 Epic 1 创建

frontend/
├── src/
│   ├── components/
│   │   └── TaskSubmitModal.vue  # 扩展现有组件
│   └── api/
│       └── config.js             # 配置 API 封装 (新增)
└── package.json
```

### Testing Requirements

- **前端测试**:
  - 配置选项加载测试
  - 表单验证测试
  - 错误提示显示测试

- **后端测试**:
  - 配置选项API测试
  - 标签唯一性验证测试

---

## Previous Story Intelligence

### Story 2.1 Learnings

从 Story 2.1 用户文件上传功能的实现中:

1. **组件结构**: TaskSubmitModal.vue 已存在，包含文件上传区域
2. **API集成**: 前端使用 Axios 调用后端 API
3. **错误处理**: 前端使用 Element Plus 的表单验证机制
4. **测试**: 后端使用 pytest 进行单元测试

### Files Created in Story 2.1

- backend/api/routes/files.py
- backend/services/file_handler.py
- backend/tests/test_file_handler.py
- frontend/src/components/FileUpload.vue
- frontend/src/components/TaskSubmitModal.vue
- frontend/src/api/upload.js

### Implementation Pattern to Follow

1. **后端API开发模式**:
   - 在 `backend/api/routes/` 下创建新的路由文件
   - 在 `backend/services/` 下创建对应的服务文件
   - 在 `backend/main.py` 中注册路由

2. **前端组件开发模式**:
   - 在 `frontend/src/api/` 下创建 API 封装文件
   - 在现有组件中扩展功能
   - 使用 Element Plus 组件

3. **测试开发模式**:
   - 在 `backend/tests/` 下创建测试文件
   - 使用 pytest 框架

---

## Latest Tech Information

### FastAPI Best Practices

- 使用 Pydantic 模型进行请求/响应验证
- 使用 Depends 进行依赖注入
- 异步处理使用 async/await

### Vue 3 + Element Plus Best Practices

- 使用 Composition API (`<script setup>`)
- 使用 `ref` 和 `reactive` 管理响应式状态
- 表单验证使用 `el-form` 的 `rules` 属性

---

## Project Context Reference

详见 `project-context.md` (如存在)

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

- 后端单元测试运行: pytest backend/tests/test_config_service.py -v (7 passed)
- 所有测试运行: pytest backend/tests/ -v (20 passed)

### Completion Notes List

- 实现了后端配置选项API `/api/config/options`，返回组织类型和参考物种列表
- 实现了后端标签唯一性验证API `/api/config/validate-label`
- 实现了前端配置选项加载逻辑，在弹窗打开时调用API获取选项
- 实现了前端标签唯一性验证逻辑，使用异步validator进行验证
- 编写了后端单元测试，7个测试全部通过
- 所有回归测试通过（20个测试）

### File List

- backend/api/routes/config.py (新增)
- backend/services/config_service.py (新增)
- backend/tests/test_config_service.py (新增)
- frontend/src/api/config.js (新增)
- frontend/src/components/TaskSubmitModal.vue (修改)

### Change Log

- 2026-04-13: 实现 Story 2.2 参数配置界面，所有任务完成，状态更新为 review

---

## Senior Developer Review (AI)

### Review Date

2026-04-13

### Review Outcome

**通过** - 发现的问题已全部修复

### Action Items

- [x] 高优先级：修复路径遍历漏洞 (config_service.py:68)
- [x] 中优先级：添加标签验证防抖和加载状态
- [x] 低优先级：清理冗余代码和错误消息

### Review Follow-ups (AI)

**审查发现：**

| 严重程度 | 问题 | 修复状态 |
|----------|------|----------|
| 🔴 高 | 路径遍历漏洞 - 用户输入可能包含 `../` 进行目录穿越 | ✅ 已修复 - 添加 `is_relative_to` 检查 |
| 🟡 中 | 标签验证无防抖 - 每次失焦都发API请求 | ✅ 已修复 - 添加 500ms 防抖 |
| 🟡 中 | 标签验证无加载状态 | ✅ 已修复 - 添加 `validatingLabel` 状态 |
| 🟢 低 | 错误消息可能泄露内部信息 | ✅ 已修复 - 移除 `str(e)` 详情 |

---

## Story Completion Status

- Status: done
- Created: 2026-04-13
- Completed: 2026-04-13
