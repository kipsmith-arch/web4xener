---
story_id: 9.1
story_key: 9-1-websocket实时状态推送
epic_id: 9
epic_name: 实时状态推送
status: done
last_updated: 2026-04-18
generated_by: bmad-create-story
input_artifacts:
  - name: epics.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
---

# Story 9.1: WebSocket实时状态推送

## Story 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 9.1 |
| **Story Key** | 9-1-websocket实时状态推送 |
| **Epic** | Epic 9: 实时状态推送 |
| **状态** | review |
| **功能需求** | FR29 (部分), UX-DR2 |
| **依赖Story** | Story 3.2 (任务状态跟踪和更新) |
| **后续Story** | 无 |

---

## 用户故事

**As a** 用户,
**I want** 实时查看任务执行进度,
**So that** 无需手动刷新页面即可获取最新状态。

---

## 验收 Criteria (BDD格式)

### AC1: WebSocket连接建立

**Given** 用户提交任务后
**When** 任务开始执行
**Then** 前端建立WebSocket连接到 `/api/ws/status`
**And** 后端在每个步骤完成时主动推送状态更新

### AC2: 实时状态显示

**Given** 后端推送状态更新
**When** 前端收到WebSocket消息
**Then** 解析消息内容(当前步骤、总步骤数、进度百分比)
**And** 更新任务卡片显示: "[3/7] 计算基因权重"
**And** 显示进度条

### AC3: 连接断开重连

**Given** WebSocket连接断开
**When** 网络异常或服务器重启
**Then** 前端自动尝试重连(最多3次)
**And** 重连失败后降级为轮询模式(每5秒请求/api/tasks/{id}/status)

### AC4: 连接关闭

**Given** 任务执行完成或失败
**When** 后端推送最终状态
**Then** 前端显示最终状态(成功/失败/超时)
**And** 关闭WebSocket连接

---

## Tasks / Subtasks

- [x] Task 1 (AC: 1)
  - [x] Subtask 1.1: 创建后端WebSocket管理器 (ConnectionManager)
  - [x] Subtask 1.2: 在main.py中注册WebSocket路由
  - [x] Subtask 1.3: 实现任务状态变化时主动推送逻辑
- [x] Task 2 (AC: 2)
  - [x] Subtask 2.1: 创建前端WebSocket服务 (websocketService)
  - [x] Subtask 2.2: 在App.vue中集成WebSocket状态更新
  - [x] Subtask 2.3: 实现进度显示UI (文本+进度条)
- [x] Task 3 (AC: 3, 4)
  - [x] Subtask 3.1: 实现WebSocket自动重连逻辑 (最多3次)
  - [x] Subtask 3.2: 实现降级轮询机制 (每5秒)
  - [x] Subtask 3.3: 实现任务完成时关闭连接

---

## 技术实现分析

### 现有代码 vs Story 9.1

**当前实现**: HTTP轮询模式
- `App.vue` 在`onMounted`时调用`loadTaskList()`
- `ResultDisplayModal.vue` 通过API调用获取状态
- 无实时推送机制

**Story 9.1目标**: WebSocket实时推送
- 消除轮询开销
- 任务状态变化时即时通知
- 改善用户体验

### 架构设计

**WebSocket端点**: `/api/ws/status`

**消息格式**:
```typescript
// 后端 -> 前端
interface StatusMessage {
  task_id: string
  status: string           // 'init', 'get_markers', etc.
  step_name: string         // '初始化任务', '获取标记基因'
  progress: number         // 0-7
  total_steps: number      // 7
  progress_percent: number // 0-100
  display_text: string     // '[3/7] 计算基因权重'
  error_msg?: string
}

// 前端 -> 后端 (订阅消息)
interface SubscribeMessage {
  action: 'subscribe'
  task_id: string
}

// 前端 -> 后端 (取消订阅)
interface UnsubscribeMessage {
  action: 'unsubscribe'
  task_id: string
}
```

### 状态步骤映射

| status值 | step_name | progress |
|----------|-----------|----------|
| queued | 排队中 | 0 |
| init | 初始化任务 | 1 |
| get_markers | 获取标记基因 | 2 |
| get_gene_weight | 计算基因权重 | 3 |
| mapping | 同源映射 | 4 |
| get_topk_gene | 获取Top基因 | 5 |
| cell_annotation | 细胞注释 | 6 |
| saving | 保存结果 | 7 |
| finished | 已完成 | 8 |
| failed | 失败 | -1 |
| timeout | 超时 | -1 |

---

## 后端实现任务

### 9.1.1 WebSocket连接管理器

**新建文件**: `backend/services/websocket_manager.py`

```python
from typing import Dict, Set
from fastapi import WebSocket
import asyncio
import json
import logging

logger = logging.getLogger(__name__)


class ConnectionManager:
    """WebSocket连接管理器"""

    def __init__(self):
        # task_id -> Set[WebSocket]
        self._connections: Dict[str, Set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, task_id: str):
        """接受WebSocket连接并注册到任务"""
        await websocket.accept()
        async with self._lock:
            if task_id not in self._connections:
                self._connections[task_id] = set()
            self._connections[task_id].add(websocket)
        logger.info(f"WebSocket connected for task {task_id}")

    async def disconnect(self, websocket: WebSocket, task_id: str):
        """断开WebSocket连接"""
        async with self._lock:
            if task_id in self._connections:
                self._connections[task_id].discard(websocket)
                if not self._connections[task_id]:
                    del self._connections[task_id]
        logger.info(f"WebSocket disconnected for task {task_id}")

    async def broadcast_to_task(self, task_id: str, message: dict):
        """向指定任务的所有连接广播消息"""
        async with self._lock:
            connections = self._connections.get(task_id, set()).copy()

        for connection in connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.warning(f"Failed to send to WebSocket: {e}")
                await self.disconnect(connection, task_id)

    def get_connection_count(self, task_id: str) -> int:
        """获取指定任务的连接数"""
        return len(self._connections.get(task_id, set()))


# 全局单例
connection_manager = ConnectionManager()
```

### 9.1.2 WebSocket路由

**新建文件**: `backend/api/routes/websocket.py`

```python
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Dict, Any
import asyncio
import logging

from backend.services.websocket_manager import connection_manager

logger = logging.getLogger(__name__)
router = APIRouter()


@router.websocket("/ws/status")
async def websocket_status(websocket: WebSocket):
    """WebSocket端点用于实时任务状态推送"""

    await websocket.accept()

    task_id = None
    try:
        while True:
            # 接收客户端消息
            data = await websocket.receive_json()

            action = data.get('action')

            if action == 'subscribe':
                task_id = data.get('task_id')
                if task_id:
                    await connection_manager.connect(websocket, task_id)
                    # 立即发送当前状态
                    from backend.services.scheduler import task_runner
                    status = task_runner.get_task_status(task_id)
                    if status:
                        await websocket.send_json(status)

            elif action == 'unsubscribe':
                task_id = data.get('task_id')
                if task_id:
                    await connection_manager.disconnect(websocket, task_id)

    except WebSocketDisconnect:
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        if task_id:
            await connection_manager.disconnect(websocket, task_id)
```

### 9.1.3 任务状态变化时主动推送

**修改文件**: `backend/services/scheduler/task_runner.py`

在每个步骤完成时调用推送逻辑：

```python
# 在 _subprocess_entry 函数中，每个步骤执行完成后：

# 执行工作流步骤
if status == 'init':
    result = annotation_workflow.init_task(task_id)
# ... 其他步骤 ...

# 步骤执行后，广播状态更新
from backend.services.websocket_manager import connection_manager
from backend.services.scheduler import task_runner

current_status = task_runner.get_task_status(task_id)
asyncio.create_task(connection_manager.broadcast_to_task(task_id, current_status))
```

**注意**: 由于`_subprocess_entry`运行在独立进程中，需要通过某种方式触发主进程的推送。考虑以下方案：

**推荐方案**: 使用Redis Pub/Sub或文件轮询
- 由于Windows不支持fork，子进程无法直接与主进程通信
- 方案A: 使用Redis作为消息中间件
- 方案B: 子进程在config文件中写入状态，主进程轮询config文件并推送
- 方案C: 使用multiprocessing.Queue在主进程轮询

**最终方案B**: 主进程定时检查config文件变化，推送更新

```python
# 在 TaskRunner 中添加状态变化检测

class TaskRunner:
    def __init__(self):
        # ... 现有代码 ...
        self._last_known_status: Dict[str, str] = {}
        self._status_check_interval = 1  # 秒

    def _status_poll_loop(self):
        """定时检查任务状态变化并推送"""
        import yaml
        while self._running:
            time.sleep(self._status_check_interval)
            self._check_and_broadcast_status()

    def _check_and_broadcast_status(self):
        """检查状态变化并广播"""
        # 对于正在执行的任务，定期检查config文件
        with self._executing_lock:
            task_id = self._executing_task

        if task_id:
            status = self.get_task_status(task_id)
            if status:
                last_status = self._last_known_status.get(task_id)
                if last_status != status.get('status'):
                    self._last_known_status[task_id] = status.get('status')
                    # 广播状态
                    try:
                        loop = asyncio.get_event_loop()
                        if loop.is_running():
                            loop.create_task(
                                connection_manager.broadcast_to_task(task_id, status)
                            )
                    except Exception as e:
                        logger.error(f"Failed to broadcast status: {e}")
```

---

## 前端实现任务

### 9.1.4 WebSocket服务

**新建文件**: `frontend/src/services/websocketService.js`

```javascript
import axios from 'axios'

const WS_URL = import.meta.env.VITE_WS_URL || `ws://${window.location.host}/api/ws/status`
const MAX_RECONNECT_ATTEMPTS = 3
const POLLING_INTERVAL = 5000 // 5秒

class WebSocketService {
  constructor() {
    this.ws = null
    this.taskId = null
    this.reconnectAttempts = 0
    this.isPolling = false
    this.pollingTimer = null
    this listeners = new Map()
  }

  subscribe(taskId, onMessage, onStatusChange) {
    this.taskId = taskId
    this.onMessage = onMessage
    this.onStatusChange = onStatusChange
    this.connect()
  }

  connect() {
    try {
      this.ws = new WebSocket(WS_URL)

      this.ws.onopen = () => {
        console.log('WebSocket connected')
        this.reconnectAttempts = 0
        this.send({ action: 'subscribe', task_id: this.taskId })
      }

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (this.onMessage) {
            this.onMessage(data)
          }
          if (this.onStatusChange) {
            this.onStatusChange(data)
          }
          // 如果是最终状态，关闭连接
          if (['finished', 'failed', 'timeout', 'cancelled'].includes(data.status)) {
            this.disconnect()
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e)
        }
      }

      this.ws.onclose = () => {
        console.log('WebSocket closed')
        this.handleDisconnect()
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        this.handleDisconnect()
      }
    } catch (e) {
      console.error('Failed to create WebSocket:', e)
      this.handleDisconnect()
    }
  }

  handleDisconnect() {
    if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts++
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`)
      setTimeout(() => this.connect(), 1000 * this.reconnectAttempts)
    } else {
      console.log('Max reconnect attempts reached, falling back to polling')
      this.startPolling()
    }
  }

  startPolling() {
    if (this.isPolling) return
    this.isPolling = true
    this.poll()
  }

  async poll() {
    if (!this.isPolling || !this.taskId) return

    try {
      const response = await axios.get(`/api/tasks/${this.taskId}/status`)
      const data = response.data

      if (this.onStatusChange) {
        this.onStatusChange(data)
      }

      // 如果是最终状态，停止轮询
      if (['finished', 'failed', 'timeout', 'cancelled'].includes(data.status)) {
        this.stopPolling()
        return
      }
    } catch (e) {
      console.error('Polling error:', e)
    }

    this.pollingTimer = setTimeout(() => this.poll(), POLLING_INTERVAL)
  }

  stopPolling() {
    this.isPolling = false
    if (this.pollingTimer) {
      clearTimeout(this.pollingTimer)
      this.pollingTimer = null
    }
  }

  disconnect() {
    this.stopPolling()
    if (this.ws) {
      this.send({ action: 'unsubscribe', task_id: this.taskId })
      this.ws.close()
      this.ws = null
    }
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }
}

export const websocketService = new WebSocketService()
```

### 9.1.5 App.vue集成

**修改文件**: `frontend/src/App.vue`

添加任务卡片的进度显示：

```vue
<template>
  <!-- 在任务列表的el-table-column中添加进度显示 -->
  <el-table-column prop="status" label="状态" width="200">
    <template #default="{ row }">
      <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
      <!-- 新增: 进度条显示 -->
      <div v-if="isRunningStatus(row.status)" class="task-progress">
        <el-progress
          :percentage="row.progress_percent || 0"
          :status="getProgressStatus(row.status)"
          :show-text="false"
          :stroke-width="4"
        />
        <span class="progress-text">{{ row.display_text || row.step_name }}</span>
      </div>
    </template>
  </el-table-column>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { websocketService } from './services/websocketService'

// 任务列表
const taskList = ref([])
const loadingTasks = ref(false)

// WebSocket状态更新处理
function handleStatusUpdate(statusData) {
  // 更新对应任务的进度信息
  const index = taskList.value.findIndex(
    t => t.task_id === statusData.task_id || t.label === statusData.task_id
  )
  if (index !== -1) {
    taskList.value[index] = {
      ...taskList.value[index],
      status: statusData.status,
      progress: statusData.progress,
      total_steps: statusData.total_steps,
      progress_percent: statusData.progress_percent,
      display_text: statusData.display_text,
      step_name: statusData.step_name,
      error_msg: statusData.error_msg
    }
  }
}

// 判断是否为运行中状态
function isRunningStatus(status) {
  return ['init', 'get_markers', 'get_gene_weight', 'mapping',
          'get_topk_gene', 'cell_annotation', 'saving', 'queued'].includes(status)
}

// 获取进度条状态
function getProgressStatus(status) {
  if (status === 'failed') return 'exception'
  if (status === 'timeout') return 'warning'
  return null
}

// 加载任务列表并订阅WebSocket
async function loadTaskList() {
  loadingTasks.value = true
  try {
    const response = await axios.get('/api/tasks')
    taskList.value = response.data.tasks || []

    // 找到正在运行的任务，订阅WebSocket
    const runningTask = taskList.value.find(t => isRunningStatus(t.status))
    if (runningTask) {
      websocketService.subscribe(
        runningTask.task_id || runningTask.label,
        null,
        handleStatusUpdate
      )
    }
  } catch (error) {
    console.error('加载任务列表失败:', error)
  } finally {
    loadingTasks.value = false
  }
}

// 页面卸载时断开WebSocket
onUnmounted(() => {
  websocketService.disconnect()
})
</script>

<style scoped>
.task-progress {
  margin-top: 4px;
}

.progress-text {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}
</style>
```

### 9.1.6 TaskSubmitModal.vue状态更新

**修改文件**: `frontend/src/components/TaskSubmitModal.vue`

任务提交成功后订阅WebSocket：

```javascript
// 在 handleSubmit 成功后添加
async function handleSubmit() {
  // ... 现有代码 ...

  const taskResponse = await createTask(taskData)

  if (!taskResponse.success) {
    throw new Error(taskResponse.message || '任务创建失败')
  }

  // 任务提交成功后，订阅WebSocket获取实时状态
  const taskId = taskResponse.data?.label || taskResponse.task_id
  if (taskId) {
    websocketService.subscribe(taskId, null, (statusData) => {
      // 更新父组件的任务列表
      emit('status-update', statusData)
    })
  }

  ElMessage.success('任务提交成功')
  emit('submit')
  handleClose()
}
```

---

## 开发者上下文

### 依赖项

**后端**:
- `backend/main.py` - 添加WebSocket路由注册
- `backend/services/websocket_manager.py` - 新建WebSocket管理器
- `backend/api/routes/websocket.py` - 新建WebSocket路由
- `backend/services/scheduler/task_runner.py` - 添加状态变化检测和推送

**前端**:
- `frontend/src/services/websocketService.js` - 新建WebSocket服务
- `frontend/src/App.vue` - 集成WebSocket状态更新
- `frontend/src/components/TaskSubmitModal.vue` - 任务提交后订阅WebSocket

### 技术注意事项

1. **Windows兼容**: 由于`task_runner.py`使用multiprocessing而非fork，主进程与子进程隔离。状态变化检测需要通过文件轮询实现。

2. **多任务并发**: WebSocket管理器需要支持同一任务多个连接，以及一个页面同时监控多个任务。

3. **CORS配置**: WebSocket需要正确配置CORS，确保前端能连接到`/api/ws/status`。

4. **连接生命周期**: WebSocket连接应在任务完成/失败后主动关闭，避免资源泄漏。

---

## 架构约束

1. **WebSocket端点**: `/api/ws/status`
2. **消息格式**: JSON格式，包含task_id, status, progress等字段
3. **重连策略**: 最多3次重连，失败后降级为5秒轮询
4. **最终状态**: finished/failed/timeout/cancelled时主动关闭连接
5. **跨进程通信**: Windows环境下通过config文件轮询检测状态变化

---

## 测试要求

### 后端测试

**测试文件**: `backend/tests/test_websocket_manager.py`

**测试用例**:
1. test_connect_and_disconnect - 连接和断开
2. test_broadcast_to_task - 向任务所有连接广播
3. test_multiple_connections_same_task - 同一任务多个连接
4. test_cleanup_on_disconnect - 断开时清理连接

### 前端测试

**测试文件**: `frontend/tests/unit/websocketService.test.js`

**测试用例**:
1. test_subscribe_connects - 订阅时建立连接
2. test_reconnect_on_disconnect - 断开时重连
3. test_fallback_to_polling - 重连失败后降级轮询
4. test_disconnect_on_final_status - 最终状态时关闭连接

### 集成测试

**测试场景**:
1. 提交任务后WebSocket连接建立
2. 任务状态变化时前端收到更新
3. 网络断开后自动重连
4. 任务完成后WebSocket正确关闭

---

## 实现检查清单

### 后端
- [x] 创建 `backend/services/websocket_manager.py`
- [x] 创建 `backend/api/routes/websocket.py`
- [x] 在 `main.py` 中注册websocket路由
- [x] 在 `task_runner.py` 中添加状态变化检测
- [x] 验证后端启动无错误

### 前端
- [x] 创建 `frontend/src/services/websocketService.js`
- [x] 修改 `App.vue` 集成进度显示
- [x] 修改 `TaskSubmitModal.vue` 订阅WebSocket
- [x] 验证前端构建成功

---

## 与Story 3.2的对比

| 特性 | Story 3.2 (轮询) | Story 9.1 (WebSocket) |
|------|------------------|----------------------|
| 实时性 | 低 (5秒间隔) | 高 (即时推送) |
| 服务器负载 | 高 (频繁轮询) | 低 (按需推送) |
| 实现复杂度 | 低 | 中 |
| 网络中断恢复 | 自动 | 需实现重连 |

---

## Review Findings

- [x] [Review][Patch] asyncio.create_task() 发送即忘，异常被静默吞掉 [task_runner.py:~570] — FIXED: 使用 `call_soon_threadsafe` + 包装协程捕获异常
- [x] [Review][Patch] asyncio.get_event_loop() 在 Python 3.10+ 可能抛出 RuntimeError [task_runner.py:~560] — FIXED: 改用 `get_running_loop()` 替代 `get_event_loop()`
- [x] [Review][Defer] 采用轮询而非事件驱动架构 [task_runner.py:~550] — deferred, pre-existing; spec 明确选择文件轮询以兼容 Windows，这是有意的架构决策
- [x] [Review][Patch] WebSocket URL路径不匹配，前端连不上后端 [websocketService.js:29] — FIXED: 前端改为 `/ws/status`
- [x] [Review][Patch] broadcast_to_task死锁风险：disconnect重新获取同一锁 [websocket_manager.py:45] — FIXED: 改为先收集失败连接，锁释放后再断开
- [x] [Review][Patch] _last_known_status无锁保护，并发读写可能丢失状态更新 [task_runner.py:553-557] — FIXED: 用 _executing_lock 保护读写

---

---

## Change Log

| 日期 | 变更内容 |
|------|----------|
| 2026-04-18 | 初始创建 - Story 9.1 规格文档 |
| 2026-04-18 | 开发实现 - 创建后端WebSocket管理器和路由，实现状态变化检测和推送 |
| 2026-04-18 | 开发实现 - 创建前端websocketService，实现自动重连和降级轮询 |
| 2026-04-18 | 开发实现 - 在App.vue集成WebSocket和进度显示UI |
| 2026-04-18 | 开发实现 - 在TaskSubmitModal订阅WebSocket |
| 2026-04-18 | 测试验证 - 编写并通过8个WebSocket管理器单元测试 |
| 2026-04-18 | 验证通过 - 前端构建成功，后端导入成功 |

---

## Dev Agent Record

### Agent Model Used

Claude Opus 4.7 (claude-opus-4-7)

### Debug Log References

暂无

### Completion Notes List

**Story 9.1 实现完成:**

1. **后端WebSocket管理器** (`backend/services/websocket_manager.py`):
   - 创建ConnectionManager类管理WebSocket连接
   - 支持task_id到多个WebSocket的映射
   - 提供connect/disconnect/broadcast_to_task方法
   - 使用asyncio.Lock保证线程安全

2. **后端WebSocket路由** (`backend/api/routes/websocket.py`):
   - 创建`/api/ws/status` WebSocket端点
   - 支持subscribe/unsubscribe动作
   - 订阅时立即发送当前任务状态

3. **任务状态变化检测** (`backend/services/scheduler/task_runner.py`):
   - 添加`_status_broadcast_loop`定时检测状态变化
   - 使用`_last_known_status`追踪上次状态
   - 状态变化时通过WebSocket广播
   - 每秒检查一次，Windows兼容

4. **前端WebSocket服务** (`frontend/src/services/websocketService.js`):
   - 实现自动重连(最多3次)
   - 重连失败后降级为5秒轮询
   - 任务完成/失败时自动关闭连接
   - 支持subscribe/unsubscribe/disconnect方法

5. **App.vue集成**:
   - 添加进度条和状态文本显示
   - 页面加载时自动订阅运行中的任务
   - 页面卸载时断开WebSocket连接
   - 使用Element Plus Progress组件

6. **TaskSubmitModal.vue集成**:
   - 任务提交成功后立即订阅WebSocket
   - 通过emit向父组件传递状态更新

7. **测试**:
   - 编写8个WebSocket管理器单元测试，全部通过
   - 后端导入验证通过
   - 前端构建验证通过

### File List

- `backend/services/websocket_manager.py` - 新建
- `backend/api/routes/websocket.py` - 新建
- `backend/services/scheduler/task_runner.py` - 修改
- `backend/main.py` - 修改
- `frontend/src/services/websocketService.js` - 新建
- `frontend/src/App.vue` - 修改
- `frontend/src/components/TaskSubmitModal.vue` - 修改
- `backend/tests/test_websocket_manager.py` - 新建
