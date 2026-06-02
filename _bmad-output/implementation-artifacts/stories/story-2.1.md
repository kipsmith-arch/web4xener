# Story 2.1: 用户文件上传功能

Status: done

---

## Story

As a 用户,
I want 通过Web界面上传h5ad和fasta文件,
so that 系统可以获取分析所需的原始数据。

## Acceptance Criteria

### AC1: 文件选择与显示

**Given** 用户在任务提交窗口
**When** 拖拽文件到上传区域或点击选择文件
**Then** 显示文件名和文件大小
**And** 验证文件格式(.h5ad, .fa/.fasta)
**And** 验证文件大小不超过1024MB

### AC2: 格式错误提示

**Given** 文件格式或大小不符合要求
**When** 用户尝试上传
**Then** 显示错误提示: "[格式错误] h5ad文件格式不正确" 或 "[文件过大] 上传文件超过1024MB限制"

## Tasks / Subtasks

- [x] Task 1: 前端文件上传组件开发 (AC: #1)
  - [x] Subtask 1.1: 实现拖拽上传区域
  - [x] Subtask 1.2: 实现点击选择文件功能
  - [x] Subtask 1.3: 显示文件名和文件大小
- [x] Task 2: 文件格式验证 (AC: #1, #2)
  - [x] Subtask 2.1: 验证文件扩展名 (.h5ad, .fa, .fasta)
  - [x] Subtask 2.2: 验证文件大小不超过1024MB
- [x] Task 3: 后端文件接收接口 (AC: #1)
  - [x] Subtask 3.1: 实现 `/api/upload` 端点
  - [x] Subtask 3.2: 实现文件大小限制检查
- [x] Task 4: 错误提示显示 (AC: #2)
  - [x] Subtask 4.1: 实现格式错误提示
  - [x] Subtask 4.2: 实现文件过大错误提示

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
- **文件处理**: Python 文件操作

### Key Architecture Decisions

1. **前端文件验证**: 在客户端先进行格式和大小验证，减少无效网络请求
2. **后端文件验证**: 后端也需要验证文件格式和大小，作为安全防护
3. **工作区创建**: 文件上传完成后，由后续 Story 2.3 处理工作区创建

### API Design

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/upload` | POST | 文件上传接口 |

### References

- [Source: epics.md#Story-2.1-用户文件上传功能](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L188-L204)
- [Source: ux-design-specification.md#5.2-任务提交窗口组件](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md#L295-L366)
- [Source: architecture.md#4.4-API设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L213-L226)
- [Source: architecture.md#2.1-技术约束与依赖](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L67-L79)

### Dependencies

- **Epic 1**: Story 1.1 已完成 (项目基础设施)
  - 已在 backend/ 和 frontend/ 目录创建基础结构
  - FastAPI 和 Vue.js 环境已配置

### Testing Standards

- 前端: 使用 Vitest + Vue Test Utils
- 后端: 使用 pytest
- 测试覆盖:
  - 文件格式验证 (.h5ad, .fa, .fasta)
  - 文件大小验证 (最大 1024MB)
  - 错误提示显示

---

## Developer Context

### Technical Requirements

1. **前端文件上传组件**:
   - 使用 Element Plus 的 `el-upload` 组件或自定义实现
   - 支持拖拽上传 (`drag` 属性)
   - 显示文件列表和文件大小
   - 支持多文件上传 (h5ad + fasta)

2. **文件验证规则**:
   - h5ad 文件: 扩展名为 `.h5ad`，大小 ≤ 1024MB
   - fasta 文件: 扩展名为 `.fa` 或 `.fasta`，大小 ≤ 1024MB

3. **后端文件接收**:
   - 使用 FastAPI 的 `UploadFile`
   - 实现临时文件保存 (后续 Story 2.3 会移动到工作区)
   - 最大文件大小: 1024MB

4. **错误处理**:
   - 前端显示格式错误提示
   - 前端显示文件过大提示
   - 后端返回友好的错误消息

### Architecture Compliance

- 遵循 architecture.md 中的模块设计
- 文件处理服务应在 `backend/services/file_handler.py`
- API 路由应在 `backend/api/routes/files.py`
- 前端组件应在 `frontend/src/components/FileUpload.vue`

### Library/Framework Requirements

- **前端**:
  - Vue 3 Composition API
  - Element Plus (UI组件库)
  - Axios (HTTP客户端)
- **后端**:
  - FastAPI
  - python-multipart (文件上传)

### File Structure Requirements

```
backend/
├── api/
│   └── routes/
│       └── files.py        # 文件上传路由
├── services/
│   └── file_handler.py     # 文件处理服务
└── main.py                  # 已在 Epic 1 创建

frontend/
├── src/
│   ├── components/
│   │   ├── FileUpload.vue      # 文件上传组件
│   │   └── TaskSubmitModal.vue # 任务提交弹窗 (引用 FileUpload)
│   └── api/
│       └── upload.js           # 上传 API 封装
└── package.json
```

### Testing Requirements

- **前端测试**:
  - 文件选择功能测试
  - 拖拽上传功能测试
  - 文件格式验证测试
  - 文件大小验证测试
  - 错误提示显示测试

- **后端测试**:
  - 文件上传接口测试
  - 文件大小限制测试
  - 文件格式验证测试
  - 错误响应测试

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

- 后端单元测试运行: pytest backend/tests/test_file_handler.py -v (13 passed)

### Completion Notes List

- 实现了前端文件上传组件 FileUpload.vue，支持拖拽和点击上传
- 实现了文件格式验证（.h5ad, .fa, .fasta）
- 实现了文件大小验证（最大1024MB）
- 实现了错误提示显示（格式错误、文件过大）
- 实现了后端文件接收接口 /api/upload
- 实现了文件处理服务 FileHandler
- 编写了后端单元测试，13个测试全部通过

### File List

- backend/api/routes/__init__.py
- backend/api/__init__.py
- backend/api/routes/files.py
- backend/services/file_handler.py
- backend/tests/test_file_handler.py
- frontend/src/components/FileUpload.vue
- frontend/src/components/TaskSubmitModal.vue
- frontend/src/api/upload.js

### Change Log

- 2026-04-13: 实现 Story 2.1 用户文件上传功能，所有任务完成，状态更新为 review

---

## Senior Developer Review (AI)

### Review Date

### Review Outcome

### Action Items

### Review Follow-ups (AI)
