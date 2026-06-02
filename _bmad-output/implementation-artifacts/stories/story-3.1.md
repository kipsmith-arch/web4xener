# Story 3.1: 任务队列FIFO管理

Status: review

---

## Story

As a 系统,
I want 管理任务队列按照FIFO顺序执行,
So that 任务按提交顺序依次处理。

## Acceptance Criteria

### AC1: FIFO队列添加

**Given** 系统运行中
**When** 新任务提交成功
**Then** 任务添加到队列末尾
**And** 系统按队列顺序依次执行任务
**And** 同一时刻只有一个注释任务在运行

### AC2: 队列满拒绝

**Given** 任务队列已满(10个任务)
**When** 用户提交新任务
**Then** 返回错误: "任务队列已满，请稍后重试"
**And** 不创建工作区

## Tasks / Subtasks

- [x] Task 1: 任务队列类实现 (AC: #1)
  - [x] Subtask 1.1: 实现FIFO队列数据结构
  - [x] Subtask 1.2: 实现enqueue方法添加到队列末尾
  - [x] Subtask 1.3: 实现dequeue方法获取队首任务
- [x] Task 2: 队列执行控制 (AC: #1)
  - [x] Subtask 2.1: 实现单任务执行锁机制
  - [x] Subtask 2.2: 任务完成后自动获取下一个任务
- [x] Task 3: 队列容量检查 (AC: #2)
  - [x] Subtask 3.1: 实现队列长度检查
  - [x] Subtask 3.2: 实现队列满时拒绝逻辑
  - [x] Subtask 3.3: 返回友好错误消息

## Dev Notes

### Project Structure Notes

基于 Epic 1 和 Epic 2 已完成的项目结构:

```
project-root/
├── backend/
│   ├── main.py
│   ├── api/
│   │   └── routes/
│   ├── services/
│   │   ├── scheduler/          # 新增: 任务调度模块
│   │   │   ├── __init__.py
│   │   │   ├── task_queue.py   # 任务队列类
│   │   │   └── task_runner.py # 任务执行器
│   │   └── file_handler.py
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

### Architecture Patterns

- 使用 ThreadPoolExecutor 实现自定义任务队列 (from architecture.md)
- TaskQueue 类负责队列管理
- TaskRunner 类负责任务执行控制

### References

- [Source: epics.md#Story-3.1-任务队列FIFO管理](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L288-L305)
- [Source: architecture.md#2.1-技术约束与依赖](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L116)
- [Source: architecture.md#4.2-核心模块设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L179)
- [Source: architecture.md#6.1-系统配置](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L274-L276)
- [Source: design.md#系统设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\design.md#L313-L339)

### Dependencies

- **Epic 1**: Story 1.1 已完成 (项目基础设施)
- **Epic 2**: Story 2.1-2.4 已完成 (任务提交与工作区管理)

### Technical Requirements

1. **MAX_QUEUE_LEN**: 从环境变量或配置文件读取，默认10
2. **MAX_TIME_LIMITS**: 从环境变量或配置文件读取，默认30分钟
3. **任务状态**: 使用 data_info.yaml 中的 status 字段管理

### API Design

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/queue/status` | GET | 获取队列状态（长度、是否满） |
| `/api/tasks` | GET | 获取所有任务列表 |
| `/api/tasks/{task_id}/status` | GET | 获取单个任务状态 |

---

## Developer Context

### Technical Requirements

1. **任务队列类 (TaskQueue)**:
   - 使用 `collections.deque` 或自定义列表实现FIFO
   - `enqueue(task_id)` - 添加任务到队尾
   - `dequeue()` - 取出队首任务
   - `is_full()` - 检查队列是否已满
   - `size()` - 获取当前队列长度

2. **任务执行器 (TaskRunner)**:
   - 使用 `threading.Lock` 实现单任务执行锁
   - `run()` 方法在独立线程中执行
   - 任务完成后自动触发下一个任务

3. **配置管理**:
   - 从 `.env` 读取 `MAX_QUEUE_LEN=10`
   - 从 `.env` 读取 `MAX_TIME_LIMITS=30`

### Architecture Compliance

- 任务队列服务应在 `backend/services/scheduler/task_queue.py`
- 任务执行器应在 `backend/services/scheduler/task_runner.py`
- API 路由应在 `backend/api/routes/tasks.py`

### Library/Framework Requirements

- **后端**:
  - FastAPI
  - threading (线程控制)
  - concurrent.futures (ThreadPoolExecutor)
  - pydantic (数据模型)

### Testing Requirements

- **后端测试**:
  - 队列FIFO顺序测试
  - 队列满时拒绝测试
  - 单任务执行锁测试
  - 任务状态更新测试

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

### Completion Notes List

- 已实现TaskQueue类，支持FIFO队列操作(enqueue/dequeue)
- 已实现TaskRunner类，支持单任务执行和自动队里轮询
- 已添加队列容量检查，满时返回友好错误消息
- 已集成到main.py应用启动流程
- 已更新task_service.py在创建任务后自动入队

### File List

- backend/services/scheduler/__init__.py (新增)
- backend/services/scheduler/task_queue.py (新增)
- backend/services/scheduler/task_runner.py (新增)
- backend/services/task_service.py (修改: 添加任务入队逻辑)
- backend/main.py (修改: 添加TaskRunner启动/停止)
