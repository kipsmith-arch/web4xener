---
title: 'fix: LabDashboard WebSocket 订阅与完成回调崩溃'
type: 'bugfix'
created: '2026-07-04'
status: 'done'
baseline_commit: '58939887ec857863e5a816198aee93861045460f'
context:
  - '{project-root}/AGENTS.md'
  - '{project-root}/_bmad-output/project-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `LabDashboard.vue` 存在两个高频路径的运行时崩溃：(1) `loadTaskList()` 在已记录订阅时调用不存在的 `websocketService.unsubscribe()`（TypeError），"列表中已有 running 任务时再次刷新列表"必崩（如提交新任务触发 `handleSubmitSuccess→loadTaskList`）；(2) `watch(selectedTask)` 回调使用未导入的 `nextTick`（ReferenceError），任务经 WebSocket 推送完成时崩，UMAP 渐入动画分支失效。两者都阻断核心任务列表/完成流程。

**Approach:** 删除对不存在方法的调用——`websocketService.subscribe()` 内部已做连接清理（`websocketService.js:32-46`：设 `_intentionalClose`、`stopPolling`、清 `reconnectTimer`、`ws.close()` 旧连接），故原 `unsubscribe` 调用既错误又冗余；改为用 `currentWsSubId` 做"同任务不重复订阅"守卫，保留原 `if (currentWsSubId)` 检查意图。补 `nextTick` 到 vue 导入。新增静态守卫测试锁定两处修复。

## Boundaries & Constraints

**Always:**
- 修复须保持 `subscribe()` 现有语义（自动清理旧连接），不得改为"先 disconnect 再 subscribe"——后者多余且会丢鉴权握手状态。
- taskId 比较前须 `String()` 归一（`task_id` 数字/字符串混用，`selectedTask` computed 已用此范式）。
- 测试须与既有 LabDashboard 测试约定一致（不 mount 组件，用静态守卫，参考 `LabDashboard-story15_7.test.js` / `story15_8-no-tmp-files.test.js` 的 `tryRg` 模式）。

**Ask First:**
- 若发现 `currentWsSubId` 在 `onUnmounted` 未重置导致跨路由复用问题，HALT 询问是否一并处理（当前范围仅修两处崩溃）。
- 若 `websocketService` 单订阅语义需升级为多订阅 map，HALT——属 M21，已 defer。

**Never:**
- 不重构 `websocketService`（不加 `unsubscribe` 方法、不改单订阅模型）——属 M21 deferred 项。
- 不 mount LabDashboard 组件做行为测试（既有约定避免其 mount flakiness）。
- 不动 `subscribe()` 内部清理逻辑、`disconnect()`、`handleDisconnect()`。
- 不触碰 H6/H7 以外的 LabDashboard 逻辑（死代码清理、i18n、format 重复等均在 deferred）。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 首次加载 running 任务 | onMounted，列表含一个 running 任务，currentWsSubId=null | currentWsSubId=String(taskId)，调用 subscribe(taskId,...)；不抛错 | N/A |
| 已订阅同任务再次刷新 | handleSubmitSuccess→loadTaskList，同一 running 任务仍在 | 不调用 subscribe（同任务守卫）；不抛 TypeError | N/A |
| 已订阅后切换到新 running 任务 | loadTaskList 发现不同 running 任务 | subscribe(newTaskId,...)（内部清理旧连接）；currentWsSubId 更新 | N/A |
| 任务经 WS 完成 | selectedTask 从 running→finished（WS 推送触发 taskList 项替换） | watch 回调执行 nextTick→setTimeout→showUmap=true，无 ReferenceError | N/A |
| 选中已完成任务（无 oldTask） | 直接选中 status=finished 任务 | showUmap=true 立即，不走 nextTick 分支 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/LabDashboard.vue` -- 含两处崩溃的视图（H6: 行 178-182 订阅块；H7: 行 56 vue 导入 + 行 109 使用 nextTick）
- `frontend/src/services/websocketService.js` -- WS 单例，`subscribe()`(行 30-55) 内部已清理旧连接；`disconnect()`(行 174-190) 用于 onUnmounted（行 244 已正确使用）。**本规格不改动此文件**
- `frontend/src/utils/format.js` -- `isRunningStatus()` 定义处（LabDashboard 行 67 已正确 import）
- `frontend/tests/unit/LabDashboard-story15_7.test.js` -- 既有静态守卫测试范式参考（`tryRg` helper，行 104）
- `frontend/tests/unit/story15_8-no-tmp-files.test.js` -- 既有静态守卫测试范式参考

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/views/LabDashboard.vue` -- 行 56 vue 导入补 `nextTick`（`import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'`） -- 修复 H7 ReferenceError
- [x] `frontend/src/views/LabDashboard.vue` -- 重写 `loadTaskList()` 行 175-183 订阅块：删 `if (currentWsSubId) { websocketService.unsubscribe(currentWsSubId) }`；改为 `const taskId = String(runningTask.task_id || runningTask.label); if (currentWsSubId !== taskId) { currentWsSubId = taskId; websocketService.subscribe(taskId, null, handleStatusUpdate) }` -- 修复 H6 TypeError 并保留"不重复订阅同任务"意图
- [x] `frontend/tests/unit/LabDashboard-ws-crash-fix.test.js` -- 新增静态守卫测试：读 `LabDashboard.vue` 源码，断言(a)不含 `websocketService.unsubscribe(` 调用；(b)若文件内出现 `nextTick(` 则 vue 导入行必含 `nextTick` -- 锁定两处回归（沿用 `LabDashboard-story15_7.test.js` 的 `tryRg`/读源码范式）

**Acceptance Criteria:**
- Given `LabDashboard.vue` 源码，when 静态扫描，then 不含 `websocketService.unsubscribe(` 且 vue 导入行含 `nextTick`。
- Given 列表含 running 任务 T1 且已订阅（currentWsSubId=String(T1)），when `loadTaskList()` 再次被调用（如 handleSubmitSuccess）且 T1 仍 running，then 不调用 `websocketService.subscribe`（同任务守卫）且不抛 TypeError。
- Given 列表含 running 任务 T1（已订阅）且新提交任务 T2 现为 running，when `loadTaskList()` 被调用，then `subscribe(T2,...)` 被调用一次且 currentWsSubId=String(T2)。
- Given selectedTask 为 running 且被选中，when WS 推送将其状态改为 finished 触发 `watch(selectedTask)`，then 不抛 ReferenceError 且 showUmap 最终为 true。

## Design Notes

`subscribe()` 已是幂等清理（`websocketService.js:32-46`：`_intentionalClose=true`→`stopPolling`→清 `reconnectTimer`→`ws.close()` 旧连接→重置标志→`connect()`），故 LabDashboard 不需在 subscribe 前手动 unsubscribe。原 `if (currentWsSubId) { unsubscribe(...) }` 意在避免重复订阅，用 `currentWsSubId !== taskId` 守卫更直接地表达该意图，且顺带避免同任务场景下整条 WS 连接的无谓 teardown/rebuild（原 subscribe 会断开重连，丢失鉴权握手、可能丢失在途状态帧）。

`currentWsSubId` 现为字符串（init null → 首次赋值 String(taskId)），`null !== "123"` 为 true，首次订阅路径不受影响。

## Verification

**Commands:**
- `cd frontend && npm run test -- --run tests/unit/LabDashboard-ws-crash-fix.test.js` -- expected: 新静态守卫测试全过
- `cd frontend && npm run lint` -- expected: 无 error
- `cd frontend && npm run build` -- expected: 构建成功
- `cd frontend && npm run test -- --run tests/unit/LabDashboard.test.js tests/unit/LabDashboard-story15_7.test.js` -- expected: 既有 LabDashboard 测试无回归

**Manual checks:**
- 启动 `npm run dev`，登录后提交任务 A（running 中），再点提交任务 B → 控制台无 `TypeError: websocketService.unsubscribe is not a function`。
- 选中一个 running 任务，等待其经 WS 推送完成 → UMAP 渐入显示，控制台无 `ReferenceError: nextTick is not defined`。

## Suggested Review Order

**H6 — 订阅崩溃修复（入口）**

- 删不存在的 `unsubscribe` 调用，改为同任务守卫；`subscribe()` 内部已幂等清理旧连接。
  [`LabDashboard.vue:177`](../../frontend/src/views/LabDashboard.vue#L177)

**H7 — nextTick 导入**

- vue 导入块补 `nextTick`，修复 WS 完成回调的 ReferenceError。
  [`LabDashboard.vue:56`](../../frontend/src/views/LabDashboard.vue#L56)

**回归守卫**

- H6 静态守卫：断言源码不含 `websocketService.unsubscribe(` 调用。
  [`LabDashboard-ws-crash-fix.test.js:96`](../../frontend/tests/unit/LabDashboard-ws-crash-fix.test.js#L96)

- H7 静态守卫：断言 vue 导入块含 `nextTick`（纯 readFileSync，无 rg 依赖）。
  [`LabDashboard-ws-crash-fix.test.js:110`](../../frontend/tests/unit/LabDashboard-ws-crash-fix.test.js#L110)

**外围**

- 忽略临时构建产物 `dist_verify/`（验证 build 时被 dev server 锁住的卫生性改动）。
  [`.gitignore:3`](../../.gitignore#L3)

