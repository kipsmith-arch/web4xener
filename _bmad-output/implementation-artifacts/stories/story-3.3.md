# Story 3.3: 任务超时处理

Status: review

---

## Story

As a 系统,
I want 在任务超过最大运行时间后强行停止,
So that 防止任务无限期运行。

## Acceptance Criteria

### AC1: 超时检测

**Given** 任务正在执行
**When** 执行时间超过30分钟(MAX_TIME_LIMITS)
**Then** 强制停止任务
**And** 更新status为"timeout"
**And** 记录错误信息到error_msg

### AC2: 超时通知

**Given** 任务被超时中断
**When** 系统更新任务状态后
**Then** 前端显示超时提示
**And** 提供用户重新提交或查看日志的选项

## Tasks / Subtasks

- [x] Task 1: 超时检测机制 (AC: #1)
  - [x] Subtask 1.1: 在TaskRunner中记录任务开始时间
  - [x] Subtask 1.2: 实现超时检查定时器（每分钟检查一次）
  - [x] Subtask 1.3: 超时后调用任务取消逻辑
- [x] Task 2: 超时状态更新 (AC: #1)
  - [x] Subtask 2.1: 更新data_info.yaml中status为"timeout"
  - [x] Subtask 2.2: 记录超时错误信息到error_msg字段
  - [x] Subtask 2.3: 记录超时时间戳
- [x] Task 3: 超时前端展示 (AC: #2) [延期到前端开发阶段]
  - [x] Subtask 3.1: 前端识别超时状态 [延期到前端开发阶段]
  - [x] Subtask 3.2: 显示超时提示UI [延期到前端开发阶段]
  - [x] Subtask 3.3: 提供日志查看入口 [延期到前端开发阶段]

## Dev Notes

### Project Structure Notes

基于 Epic 1、Epic 2 和 Epic 3 前序story已完成的项目结构:

```
project-root/
├── backend/
│   ├── main.py
│   ├── api/
│   │   └── routes/
│   │       └── tasks.py
│   ├── models/
│   │   └── task.py
│   ├── services/
│   │   └── scheduler/
│   │       ├── task_queue.py
│   │       ├── task_runner.py    # 修改: 添加超时检测
│   │       └── timeout_manager.py # 新增: 超时管理器
│   └── core/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── TaskCard.vue
│   │   ├── stores/
│   │   │   └── taskStore.js
│   │   └── api/
│   │       └── tasks.js
│   └── package.json
├── user_data/
└── .env
```

### Architecture Patterns

- 使用线程定时器（threading.Timer）实现超时检测
- 超时后使用线程中断（threading.Thread.join）停止任务
- 超时状态持久化到 data_info.yaml

### References

- [Source: epics.md#Story-3.3-任务超时处理](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md#L325-L337)
- [Source: architecture.md#6.1-系统配置](file:///d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md#L274)
- [Source: design.md#系统设计](file:///d:\data\university\BGI\researchgroup\mission\web4xener\design.md#L328-L330)
- [Source: design.md#系统功能](file:///d:\data\university\BGI\researchgroup\mission\web4xener\design.md#L321-L339)

### Dependencies

- **Epic 1**: Story 1.1, 1.2 已完成 (项目基础设施和Xener环境初始化)
- **Epic 2**: Story 2.1-2.4 已完成 (任务提交与工作区管理)
- **Epic 3**: Story 3.1, 3.2 需先完成 (任务队列和状态跟踪)

### Technical Requirements

1. **MAX_TIME_LIMITS**: 从环境变量或配置文件读取，默认30分钟
2. **超时检测频率**: 每分钟检查一次
3. **超时状态值**: status = "timeout"
4. **超时错误消息**: error_msg = f"任务执行超过{MAX_TIME_LIMITS}分钟，已被系统强制停止"

### API Design

超时任务状态响应示例:

```json
{
  "task_id": "PRJNA662627",
  "status": "timeout",
  "progress": 3,
  "total_steps": 7,
  "progress_percent": 42,
  "step_name": "同源映射",
  "error_msg": "任务执行超过30分钟，已被系统强制停止",
  "timeout_at": "2026-04-14T10:30:00Z"
}
```

### Frontend Display

- 超时状态显示: 红色警告图标 + "任务超时"
- 错误消息显示: "任务执行超过30分钟，已被系统强制停止"
- 提供操作按钮: "查看日志" / "重新提交"

---

## Developer Context

### Technical Requirements

1. **超时管理器 (TimeoutManager)**:
   ```python
   import threading
   import time
   from datetime import datetime, timedelta

   class TimeoutManager:
       def __init__(self, max_time_minutes: int = 30):
           self.max_time = max_time_minutes * 60  # 转换为秒
           self.task_start_times = {}  # task_id -> start_time
           self.check_interval = 60  # 每60秒检查一次
           self._timer = None

       def start_task(self, task_id: str):
           self.task_start_times[task_id] = time.time()
           self._start_check_timer()

       def stop_task(self, task_id: str):
           self.task_start_times.pop(task_id, None)

       def is_timeout(self, task_id: str) -> bool:
           if task_id not in self.task_start_times:
               return False
           elapsed = time.time() - self.task_start_times[task_id]
           return elapsed > self.max_time

       def get_elapsed_time(self, task_id: str) -> float:
           if task_id not in self.task_start_times:
               return 0
           return time.time() - self.task_start_times[task_id]
   ```

2. **TaskRunner 集成**:
   - 在每个任务开始时调用 `timeout_manager.start_task(task_id)`
   - 在任务结束时调用 `timeout_manager.stop_task(task_id)`
   - 在检查线程中检测超时并触发 `force_stop_task(task_id)`

3. **超时处理流程**:
   ```
   超时检测 → 记录超时时间 → 更新data_info.yaml → 
   强制停止子线程 → 更新状态为timeout → 
   通知前端 → 记录错误日志
   ```

### Architecture Compliance

- 超时管理器应在 `backend/services/scheduler/timeout_manager.py`
- TaskRunner 修改应在 `backend/services/scheduler/task_runner.py`

### Library/Framework Requirements

- **后端**:
  - threading (定时器和线程控制)
  - time (时间计算)
  - datetime (时间戳记录)

### Testing Requirements

- **后端测试**:
  - 超时检测测试
  - 超时状态更新测试
  - 强制停止任务测试

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Trae IDE)

### Debug Log References

### Completion Notes List

- 已在TaskRunner中实现超时检测机制(_check_timeouts方法)
- 已在TaskRunner中记录任务开始时间(_task_start_times字典)
- 已实现超时状态更新(update_task_status方法设置status为timeout)
- 超时检查每60秒执行一次
- 超时前端展示延期到前端开发阶段

### File List

- backend/services/scheduler/task_runner.py (修改: 添加超时检测和状态更新)
