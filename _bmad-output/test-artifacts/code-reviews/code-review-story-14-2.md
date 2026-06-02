# Code Review Report — Story 14.2

**Story**: 14.2 — 主页面三栏布局  
**Review Mode**: full (spec provided)  
**Spec File**: `_bmad-output/implementation-artifacts/14-2-主页面三栏布局.md`  
**Date**: 2026-05-30  
**Language**: 简体中文

---

## 摘要

|| 维度 | 结果 |
|------|------|
| AC1 (三栏 flex 布局) | ✅ 通过 |
| AC2 (LeftSidebar 240px 组件) | ✅ 通过 |
| AC3 (状态点颜色 + 闪烁) | ✅ 通过 |
| AC4 (点击交互) | ✅ 通过 |
| AC5 (功能完整性无回归) | ✅ 通过 |
| AC6 (状态同步) | ✅ 通过 |

**E2E 文件严重错误：Story 14.2 实际 E2E 测试为零**

---

## 阶段一：上下文收集

### 被审查文件

| 文件 | 路径 | 行数 |
|------|------|------|
| LeftSidebar.vue | `frontend/src/components/layout/LeftSidebar.vue` | 222 |
| CenterArea.vue | **不存在** — 中间区域内联在 LabDashboard.vue | — |
| RightSidebar.vue | `frontend/src/components/layout/RightSidebar.vue` | 45 |
| LabDashboard.vue | `frontend/src/views/LabDashboard.vue` | 369 |

### E2E 测试文件

| 文件 | 内容 | 问题 |
|------|------|------|
| `frontend/e2e/three-column-layout.spec.ts` | **Story 14.9 内容**（旧组件删除检查） | 文件标签错误，内容不属于 Story 14.2 |
| `frontend/e2e/center-area.spec.ts` | **Story 14.4 内容**（AssemblyLine + UMAP） | 不相关 |

### 单元测试文件

| 文件 | 测试数 |
|------|--------|
| `frontend/tests/unit/LeftSidebar.test.js` | 24 |
| `frontend/tests/unit/LabDashboard-story14_2.test.js` | 15 |

---

## 阶段二：并行审查（3 层）

### Blind Hunter

1. **E2E 文件内容严重错位** — `three-column-layout.spec.ts` 明确声明 "Story 14.9 - Old Components Cleanup"，测试 UmapViewer/ResultDisplayModal/TaskSubmitModal 是否被删除，与 Story 14.2 三栏布局毫无关系。Story 14.2 实际有 **零个 E2E 测试**。

2. **CenterArea.vue 文件缺失** — 代码中无独立的 `CenterArea.vue` 文件，中间区域直接以内联 div 实现于 `LabDashboard.vue`。这与 spec 中描述的 "CenterArea.vue" 不一致，但功能上可行（spec 允许内联实现）。

3. **RightSidebar.vue 在 Story 14.2 阶段为占位组件** — 不包含 TaskForm/TaskDetail（那是 Story 14.3 的任务），但 spec 中 AC1 已说明 "RightSidebar: 400px 宽，展示提交表单或任务详情（当前为占位内容，后续 Story 14.3 填充完整）"，故此为预期行为。

4. **LeftSidebar.vue 的 `isMounted` ref 已定义但未实际使用** — `onMounted` 设置为 true，`onUnmounted` 设置为 false，但 `isMounted` 从未被用在任何更新逻辑前做守卫。虽然预留给后续使用，但可能造成误导。

5. **LabDashboard.vue 存在死代码** — `formatSpecies`、`formatOrgan`、`getStatusType`、`ALLOWED_SPECIES` 常量在新模板中已不再被引用（`formatSpecies` 在 `viewResult` 中使用，`getStatusType` 未在任何地方使用）。

6. **LabDashboard.vue `onUnmounted` 断开 WebSocket** — `websocketService.disconnect()` 在组件卸载时调用。若用户路由切换到 ResultPage 或其他页面再返回 LabDashboard，WebSocket 需要重新建立，可能遗漏运行中任务的状态更新。

7. **LeftSidebar `overflow: clip` 的边界情况** — 当任务项 label 超长时，`text-overflow: ellipsis` + `overflow: hidden` 配合 `overflow: clip` 可能导致长文本被截断而非显示省略号。

8. **`handleTaskSelect` 中 task_id === 0 的边界情况** — 代码使用 `task.task_id != null`（不等于 null 的判断），但 `task_id === 0` 时 `!= null` 为 true，可能错误匹配 label。LabDashboard.vue 中已使用 `!= null` 判断，但 LeftSidebar.vue 中的 key 使用 `task.task_id || task.label`，若 task_id=0 会退回到 label。

9. **`formatTime` 错误处理不一致** — LeftSidebar.vue 和 LabDashboard.vue 的 `formatTime` 都在 catch 时返回 `'-'`。这是好的，但 RightSidebar.vue 早期版本的 `formatTime` 若存在也可能需要一致性检查。

10. **`selectedTask` computed 比较逻辑跨组件不一致** — LeftSidebar.vue 使用 `task.task_id === selectedTaskId || task.label === selectedTaskId`（严格相等），而 LabDashboard.vue 使用 `String(t.task_id) === String(selectedTaskId)`（类型强制后比较）。当 task_id 类型不一致时可能产生不同结果。

### Edge Case Hunter

```json
[
  {"location": "LeftSidebar.vue:33-35", "trigger_condition": "task.task_id === 0 (有效ID但falsy)", "guard_snippet": "key使用 task.task_id || task.label 会在 task_id=0 时退回到 label", "potential_consequence": "列表key不稳定，Vue警告或重复渲染"},
  {"location": "LeftSidebar.vue:75-81", "trigger_condition": "组件卸载后 loadTaskList() 完成", "guard_snippet": "isMounted ref已定义但未接入", "potential_consequence": "setState on unmounted组件 → Vue警告"},
  {"location": "LabDashboard.vue:1-323", "trigger_condition": "task_id为0或null时调用handleTaskSelect", "guard_snippet": "!= null 判断允许 0 通过", "potential_consequence": "选中ID为0的任务时selectedTaskId设为0，但computed回退到null"},
  {"location": "LeftSidebar.vue:85-86", "trigger_condition": "selectedTaskId为0 (falsy)", "guard_snippet": "isSelected使用 != null 判断", "potential_consequence": "task_id=0时selectedTaskId=0 !== null → isSelected返回false"},
  {"location": "RightSidebar.vue:6-10", "trigger_condition": "selectedTask从对象变为null时", "guard_snippet": "无守卫动画", "potential_consequence": "TaskForm/TaskDetail 切换时无过渡动画"},
  {"location": "LabDashboard.vue:321-322", "trigger_condition": "路由切换时WebSocket断开", "guard_snippet": "onUnmounted调用disconnect", "potential_consequence": "返回页面时重新连接有时间差，状态更新延迟"}
]
```

### Acceptance Auditor

- **AC1** ✅ — LabDashboard.vue 采用 flex 三栏布局：LeftSidebar(240px) + div.center-area(flex:1) + RightSidebar(400px)。布局尺寸正确。
- **AC2** ✅ — LeftSidebar.vue: 240px 宽，左侧边框，任务列表仅展示 label + submitTime + 状态点，选中高亮符合要求。
- **AC3** ✅ — 状态点颜色映射正确（finished=#38A169, failed=#E53E3E, running=#D69E2E+animation, queued=#718096, timeout=#DD6B20）。
- **AC4** ✅ — 点击 [+提交新任务] 清除 selectedTaskId；点击任务项触发 handleTaskSelect。
- **AC5** ✅ — TaskSubmitModal/ResultDisplayModal 保持在 App.vue 层级（符合 Dev Notes），可见性切换正常。
- **AC6** ✅ — handleStatusUpdate 更新 taskList，LeftSidebar 通过 props 接收更新。

---

## 阶段三：分诊与归类

所有发现去重后归纳为 7 个唯一发现：

| # | 来源 | 标题 | 分类 |
|---|------|------|------|
| 1 | blind | **Story 14.2 E2E 测试文件内容错位** — three-column-layout.spec.ts 实际内容为 Story 14.9，Story 14.2 实际有 **0 个 E2E 测试** | `patch` |
| 2 | blind | **CenterArea.vue 文件不存在** — spec 描述为独立组件，但实际以内联 div 替代 | `defer` |
| 3 | blind+edge | **LeftSidebar isMounted ref 定义但未使用** — 存在竞态风险但未实际接Guard | `defer` |
| 4 | blind+edge | **task_id=0 时 key 和选中逻辑的边界问题** — falsy ID 导致 key 退回到 label，isSelected 返回 false | `defer` |
| 5 | blind | **LeftSidebar 中 formatTime 未做 UTC/时区处理** — `toLocaleString('zh-CN')` 使用客户端时区，可能与服务器时间不一致 | `defer` |
| 6 | blind | **LabDashboard 死代码残留** — ALLOWED_SPECIES、formatSpecies、formatOrgan、getStatusType 在新模板中未使用 | `defer` |
| 7 | blind+edge | **WebSocket onUnmounted 断开后重新连接有时间差** — 路由切换后状态更新可能延迟 | `defer` |

**最终分类**: 1 个 `patch`，6 个 `defer`，0 个 `decision-needed`

---

## 阶段四：呈现

### PATCH 发现详情

**P1: Story 14.2 E2E 测试文件内容严重错位**

`frontend/e2e/three-column-layout.spec.ts` 文件头注释明确声明 "Story 14.9 - Old Components Cleanup"，其测试内容为：
- UmapViewer.vue / ResultDisplayModal.vue / TaskSubmitModal.vue 是否被删除
- App.vue 是否清除了对这些组件的引用
- 构建是否成功

这些内容与 Story 14.2 的"三栏布局"主题完全不同。Story 14.2 的三栏布局（LeftSidebar + CenterArea + RightSidebar）目前有 **零个 E2E 测试覆盖**。

**当前 E2E 覆盖状态**：
- `three-column-layout.spec.ts` — 14.9 内容，14 个测试（非 14.2）
- `center-area.spec.ts` — 14.4 内容（AssemblyLine/UMAP），18 个测试（非 14.3）

**建议修复**：

需要新建 `frontend/e2e/three-column-layout-14-2.spec.ts`（或更新现有文件），覆盖：

```typescript
// 必须覆盖的 E2E 场景（Story 14.2）：
// 1. 三栏布局正确渲染：left-sidebar(240px) + center-area(flex-1) + right-sidebar(400px)
// 2. 左侧栏 [+提交新任务] 按钮可见
// 3. 任务列表（label + 时间 + 状态点）正确渲染
// 4. 选中任务后左边框高亮 + 浅蓝背景
// 5. running 状态点闪烁动画
// 6. 空状态显示 "暂无任务"
// 7. 中间区域空状态显示 "提交任务开始分析"
// 8. 点击 [+提交新任务] 后 RightSidebar 显示 TaskForm
// 9. 刷新页面后三栏布局保持，无选中任务
```

---

### DEFER 发现（低风险/已知问题）

**D1: CenterArea.vue 文件不存在**
spec 描述 CenterArea 为独立组件，但实际以内联 `<div class="center-area">` 实现于 LabDashboard.vue。这在技术上是可行的（减少文件数），但与 spec 描述不一致。由于中间区域在 Story 14.4 才填充完整内容，当前占位实现可接受。

**D2: isMounted ref 未接入**
LeftSidebar.vue 已定义 `isMounted = ref(false)` 和生命周期守卫，但未在任何更新前进行检查以防止卸载后的 setState。这是一个预防性模式，当前未造成实际问题。建议在 14.4 开发过程中接入。

**D3: task_id=0 边界问题**
当 task_id 为 0 时（有效但 falsy），`!= null` 判断会将其视为有效ID，导致 key 使用退回到 label，isSelected 可能返回错误结果。这是一个真实风险但罕见（task_id 通常从数据库自增 ID），建议修复。

**D4: formatTime 时区问题**
`toLocaleString('zh-CN')` 使用客户端时区，若服务器时间戳为 UTC 而前端期望本地时间，可能显示错误时间。这是跨时区部署的已知问题。

**D5: 死代码残留**
`ALLOWED_SPECIES`、`formatSpecies`、`formatOrgan`、`getStatusType` 在新模板中不再使用，属于历史残留，建议 Story 14.9 清理期间移除。

**D6: WebSocket 重连延迟**
`websocketService.disconnect()` 在 `onUnmounted` 时调用，路由切换后返回 LabDashboard 需要重新建立 WebSocket 连接，可能短暂遗漏状态更新。这是预存问题，建议 Story 14.9 整体清理时一并处理。

---

## 总结

Story 14.2 的核心实现（三栏布局）代码质量良好，所有 AC 均通过。**唯一关键问题**是 E2E 测试文件内容错位：标记为 Story 14.2 的 `three-column-layout.spec.ts` 实际包含 Story 14.9 内容，导致 Story 14.2 实际有零个 E2E 测试。

> **Code review 完成.** 1 `patch`，6 `defer`，0 `decision-needed`，0 `dismissed`。

关键行动项：**创建 Story 14.2 专用的 E2E 测试文件**，覆盖三栏布局渲染、左侧栏交互、选中高亮等核心场景。