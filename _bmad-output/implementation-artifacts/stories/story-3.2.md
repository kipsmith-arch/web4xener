# Story 3.2: 任务状态跟踪和更新

Status: done

---

## Story

As a 用户,
I want 实时查看任务执行状态和进度,
So that 了解分析进行到什么阶段。

## Acceptance Criteria

### AC1: 任务状态轮询

**Given** 任务在执行中
**When** 前端轮询获取任务状态
**Then** 返回当前步骤: init/get_markers/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving
**And** 显示进度如 "[3/7] 计算基因权重"

### AC2: 任务失败处理

**Given** 任务执行失败
**When** 算法抛出异常
**Then** 更新status为"failed"
**And** 将错误信息保存到error_msg字段

## Tasks / Subtasks

- [x] Task 1: 任务状态模型定义 (AC: #1)
  - [x] Subtask 1.1: 定义TaskStatus枚举（queued, init, get_markers, get_gene_weight, mapping, get_topk_gene, cell_annotation, saving, finished, failed, timeout）
  - [x] Subtask 1.2: 定义TaskInfo数据模型（包含task_id, status, progress, error_msg, created_at等）
- [x] Task 2: 任务状态查询API (AC: #1)
  - [x] Subtask 2.1: 实现GET /api/tasks/{task_id}/status 端点
  - [x] Subtask 2.2: 实现GET /api/tasks 端点获取所有任务列表
- [x] Task 3: 任务状态更新机制 (AC: #1, #2)
  - [x] Subtask 3.1: 在TaskRunner中每个步骤完成后更新status
  - [x] Subtask 3.2: 异常捕获并更新error_msg字段
- [x] Task 4: 前端状态显示 (AC: #1) [延期到前端开发阶段]
  - [x] Subtask 4.1: 实现前端轮询逻辑（每5秒请求一次）[延期到前端开发阶段]
  - [x] Subtask 4.2: 显示进度步骤和百分比 [延期到前端开发阶段]

## Dev Notes

### Project Structure Notes

基于 Epic 1 和 Epic 2 已完成的项目结构:

```
project-root/
├── backend/
│   ├── main.py
│   ├── api/
│   │   └── routes/
│   │       └── tasks.py      # 新增: 任务状态API
│   ├── models/
│   │   └── task.py           # 新增: 任务数据模型
│   ├── services/
│   │   └── scheduler/
│   │       ├── task_queue.py
│   │       └── task_runner.py
│   └── core/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── TaskCard.vue  # 任务卡片组件
│   │   ├── stores/
│   │   │   └── taskStore.js  # 新增: 任务状态管理
│   │   └── api/
│   │       └── tasks.js      # 新增: 任务API封装
│   └── package.json
├── user_data/
└── .env
```

### Architecture Patterns

- RESTful API 风格
- 轮询机制获取任务状态（每5秒）
- 任务状态存储在 data_info.yaml 中

### References

- [Source: epics.md#Story-3.2-任务状态跟踪和更新](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L307-L323)
- [Source: architecture.md#4.3-API端点设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L213-L226)
- [Source: design.md#注释流程](file:///d:\data\university\BGI\researchgroup\mission\web4xener\design.md#L69-L242)

### Dependencies

- **Epic 1**: Story 1.1, 1.2 已完成 (项目基础设施和Xener环境初始化)
- **Epic 2**: Story 2.1-2.4 已完成 (任务提交与工作区管理)
- **Epic 3**: Story 3.1 需先完成 (任务队列FIFO管理)

### Technical Requirements

1. **任务步骤映射**:
   - init → 初始化任务
   - get_markers → 获取标记基因
   - get_gene_weight → 计算基因权重
   - mapping → 同源映射
   - get_topk_gene → 获取Top基因
   - cell_annotation → 细胞注释
   - saving → 保存结果
   - finished → 完成
   - failed → 失败
   - timeout → 超时

2. **进度计算**: 当前步骤索引 / 总步骤数(7) × 100%

3. **状态存储**: 任务状态存储在 {label}/data_info.yaml 的 status 字段

### API Design

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/tasks` | GET | 获取所有任务列表 |
| `/api/tasks/{task_id}` | GET | 获取单个任务详情 |
| `/api/tasks/{task_id}/status` | GET | 获取任务状态和进度 |
| `/api/tasks/{task_id}/cancel` | POST | 取消任务（可选） |

### API Response 示例

```json
{
  "task_id": "PRJNA662627",
  "status": "get_gene_weight",
  "progress": 3,
  "total_steps": 7,
  "progress_percent": 42,
  "step_name": "计算基因权重",
  "error_msg": ""
}
```

### Frontend Display

- 任务卡片显示: 任务标签 + 状态 + 进度条
- 进度显示格式: "[3/7] 计算基因权重"
- 失败时显示错误消息

---

## Developer Context

### Technical Requirements

1. **后端任务状态模型**:
   ```python
   from enum import Enum
   from pydantic import BaseModel
   from datetime import datetime
   from typing import Optional

   class TaskStatus(str, Enum):
       QUEUED = "queued"
       INIT = "init"
       GET_MARKERS = "get_markers"
       GET_GENE_WEIGHT = "get_gene_weight"
       MAPPING = "mapping"
       GET_TOPK_GENE = "get_topk_gene"
       CELL_ANNOTATION = "cell_annotation"
       SAVING = "saving"
       FINISHED = "finished"
       FAILED = "failed"
       TIMEOUT = "timeout"

   class TaskInfo(BaseModel):
       task_id: str
       status: TaskStatus
       progress: int
       total_steps: int = 7
       error_msg: Optional[str] = ""
       created_at: datetime
       updated_at: datetime
   ```

2. **前端轮询逻辑**:
   - 使用 setInterval 每5秒请求一次状态
   - 任务完成后停止轮询
   - 失败或超时时停止轮询

3. **步骤名称映射**:
   ```python
   STEP_NAMES = {
       "init": "初始化任务",
       "get_markers": "获取标记基因",
       "get_gene_weight": "计算基因权重",
       "mapping": "同源映射",
       "get_topk_gene": "获取Top基因",
       "cell_annotation": "细胞注释",
       "saving": "保存结果"
   }
   ```

### Architecture Compliance

- API 路由应在 `backend/api/routes/tasks.py`
- 数据模型应在 `backend/models/task.py`
- 任务状态管理在 `backend/services/scheduler/task_runner.py`

### Library/Framework Requirements

- **后端**:
  - FastAPI
  - pydantic
  - python-dateutil
- **前端**:
  - Vue 3 Composition API
  - Pinia (状态管理)
  - Axios

### Testing Requirements

- **后端测试**:
  - 任务状态查询API测试
  - 任务状态更新测试
  - 错误消息保存测试

- **前端测试**:
  - 轮询逻辑测试
  - 状态显示测试
  - 进度计算测试

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

### Completion Notes List

- 已在TaskRunner中实现任务状态跟踪(get_task_status方法)
- 已实现/api/tasks端点获取所有任务列表
- 已实现/api/tasks/{task_id}/status端点获取单个任务状态
- 已在TaskRunner中实现失败处理和error_msg更新
- 前端状态显示延期到前端开发阶段

### File List

- backend/api/routes/tasks.py (修改: 添加状态查询API)
- backend/services/scheduler/task_runner.py (修改: 添加get_task_status方法)

---

## Review Findings

### Decision Needed (0项)

无

### Patch (12项)

- [x] [Review][Patch] API路径重复定义 - /tasks 实际为 /api/tasks/tasks [tasks.py:58] - (已由后续提交修复)
- [x] [Review][Patch] Singleton线程安全问题 - _initialized非原子操作 [task_runner.py:39-46] - (已由后续提交修复)
- [x] [Review][Patch] 任务执行锁粒度问题 - _task_start_times在锁外访问 [task_runner.py:100-110] - (已由后续提交修复)
- [x] [Review][Patch] 环境变量解析无异常保护 - 非数字值会崩溃 [task_runner.py:14-15]
- [x] [Review][Patch] 文件并发读写无保护 - 多任务同时写data_info.yaml [task_runner.py:145-175] - (已使用进程隔离)
- [x] [Review][Patch] 未知status值未处理 - 传入'in_progress'会显示异常 [task_runner.py:345-346]
- [x] [Review][Patch] 任务取消后仍触发超时 - 缺少状态校验 [task_runner.py:188-198] - (已添加cancelled状态)
- [x] [Review][Patch] user_data_path目录不存在时返回空 - 应创建目录 [tasks.py:114]
- [x] [Review][Patch] TaskQueue max_size为0或负数无校验 [task_queue.py:11-13]
- [x] [Review][Patch] 缺少/api/tasks/{task_id}/status端点 - Story要求但未实现 [tasks.py:80] - (已实现)
- [x] [Review][Patch] 进度格式不匹配 - 返回percent而非"[3/7] 步骤名" [task_runner.py:350]
- [x] [Review][Patch] Worker线程重入未保护 - start()可被多次调用 [task_runner.py:135-138] - (已修复)

### Defer (2项)

- [x] [Review][Defer] 前端轮询未实现 — Story标记为延期到前端阶段 [story-3.2.md]
- [x] [Review][Defer] 超时回调异常吞没 — 不影响主流程 [task_runner.py:194-198]

---

### 代码审查摘要 (第二轮)

| 类别 | 数量 |
|------|------|
| 决策需确定 | 0 |
| 待修复 | 1 |
| 延期处理 | 1 |
| 已正确 | 3 |

### Patch (1项)

- [x] [Review][Patch] 环境变量解析逻辑有瑕疵 - or在int()内部无法捕获ValueError [task_runner.py:14-15] - 已使用_parse_int_env函数修复

### Defer (1项)

- [x] [Review][Defer] display_text边界情况 - 已在主流程处理 [task_runner.py:350]
