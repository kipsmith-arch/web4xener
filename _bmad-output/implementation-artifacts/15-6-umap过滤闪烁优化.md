---
baseline_commit: 3f76a911d19ba8029fd6d06e436134b3f80b67cc
---

# Story 15.6: UMAP 过滤闪烁优化

Status: done

## Story

As a 终端用户,
I want 在切换 cluster 过滤时 UMAP 画布不要出现"全部渲染再过滤"的视觉闪烁,
so that 多次筛选不同 cluster 时画面过渡平滑、可读性更好。

## Acceptance Criteria

1. [AC1] **Given** UmapCanvas.vue 的 `filterCluster` prop 发生变化
   **When** 触发重新渲染
   **Then** 在数据到位前 canvas 已被清空（避免旧点残留一帧）
   **And** 缩放/平移状态在切换时正常重置（保留既有行为）
   **And** 切换过程不出现旧数据被 zoom 处理器回填的一帧
2. [AC2] **Given** 新 `filterCluster` 命中点数为 0
   **When** 触发重新渲染
   **Then** 画布立即清空且不绘制任何点（不会出现"过滤后还残留旧点"的瞬间）
   **And** 之后展示「该 cluster 无 UMAP 数据」空态（由 template `v-else-if` 响应式处理，无需在 watch 内手动切换）
3. [AC3] **Given** 用户在 60 fps 下连续切换 cluster
   **When** 多次触发 `filterCluster` 变更
   **Then** 帧间不出现旧点叠加或双缓冲错位
   **And** 仅最后一次 rAF 回调真正执行 render
4. [AC4] **Given** 组件在 rAF 等待期间被卸载
   **When** 用户切换路由/页面
   **Then** 已挂起的 rAF 回调被取消，不会在已销毁的 canvas 上执行 render
5. [AC5] **Given** 已有的 `filterCluster` 监听、highlight 重置、transform 重置、`umapData` prop 链路
   **When** 完成闪烁优化
   **Then** 不破坏 Story 14.6 已有的 `throttle`、`highlightCelltype` toggle、legend click detection 等纯逻辑
   **And** 不破坏 14.5 的 `selectedCluster` 与 `umapData` prop 链路（包括 `umapData=[]` 触发 `fetchData` 的边界）
6. [AC6] **Given** 单元测试覆盖
   **When** 提交 dev 实现
   **Then** 新增 Vitest 用例覆盖 DPR 安全清空、handler 解绑时序、连续切换合并、卸载清理（`UmapCanvas-story15_6.test.js`）

## Background

来源：Epic 14 回顾遗留项 [epic-14-retro-2026-06-01.md]，列为"⚠️ 低优先级 — UMAP cluster 过滤前短暂闪烁"。

当前 `UmapCanvas.vue` 的 `filterCluster` watch（第 376-386 行）：

```js
watch(() => props.filterCluster, () => {
  highlightCelltype.value = null
  fetchId++
  currentTransform = d3.zoomIdentity
  nextTick(() => {
    if (zoomBehavior && canvasRef.value) {
      d3.select(canvasRef.value).call(zoomBehavior.transform, d3.zoomIdentity)
    }
    render()
  })
})
```

根因分析（三个叠加的闪烁源）：

1. **`zoomBehavior.transform()` 同步触发 zoom 处理器**。`UmapCanvas.vue:241-247` 注册的 handler 使用闭包变量 `_renderCtx` / `_renderData` / `_renderXScale` / `_renderYScale`（来自上一次 `render()` 时的旧 cluster）。即使我们先 `clearCanvas`，紧接着的 `call(zoomBehavior.transform, ...)` 会让 handler **用旧数据 + 旧 scale 在清空后的画布上立刻回填一帧**。
2. **`render()` 之后 ctx 残留 `scale(dpr, dpr)`**。第 218 行 `ctx.scale(dpr, dpr)` 在 render 结束后未重置，再次 `ctx.clearRect(0, 0, canvas.width, canvas.height)` 实际清空区域是 `dpr × canvas.width`，虽被边界裁剪不会溢出但路径不干净。
3. **空态切换路径**：新 `filterCluster` 命中 0 点时，template 第 24-29 行的 `v-else-if` 接管、`canvas` 因 `v-show` 隐藏。下次回切到有数据的 cluster 时 canvas 重新可见但残留旧像素。

期望：watch 触发时**立即**清空 canvas（含 DPR 缩放下的实际像素），同步重置 zoom（**必须先解绑 handler 避免旧数据回填**），再在下一个 animation frame 绘制新数据；同时保证组件卸载时取消挂起的 rAF。

## Tasks / Subtasks

- [x] Task 1 (AC: 1, 2) — 抽出 `clearCanvas()` 与 `resetZoom()` 工具函数
  - [x] Subtask 1.1: 新增 `clearCanvas()`，先 `ctx.save() + setTransform(1,0,0,1,0,0)` 重置变换再 `clearRect(0, 0, canvas.width, canvas.height)`，最后 `ctx.restore()`（DPR 安全）
  - [x] Subtask 1.2: 新增 `resetZoom()`，先 `d3.select(canvas).on('.zoom', null)` 解绑 zoom 处理器，再 `call(zoomBehavior.transform, d3.zoomIdentity)`，最后 `d3.select(canvas).call(zoomBehavior)` 重新绑定（关键：解绑避免旧数据回填）
- [x] Task 2 (AC: 1, 2, 3) — 重构 `filterCluster` watch
  - [x] Subtask 2.1: 同步段依次执行：`highlightCelltype = null` → `fetchId++` → `currentTransform = d3.zoomIdentity` → `clearCanvas()` → `resetZoom()`（推荐顺序：先清空后重置 zoom；`resetZoom` 内已解绑 handler 不会再绘，理论上两顺序皆可，但先清空保证画布起点为空更可读）
  - [x] Subtask 2.2: 同步段末尾统一安排 `requestAnimationFrame`，回调内 `if (displayPoints.value.length > 0) render()`
  - [x] Subtask 2.3: 模块作用域新增 `let renderRaf = 0` 跟踪 rAF id；watch 同步段先 `if (renderRaf) cancelAnimationFrame(renderRaf)` 再注册新 rAF（合并连续切换只渲染最后一帧）
- [x] Task 3 (AC: 4) — 卸载时取消挂起的 rAF
  - [x] Subtask 3.1: 在 `onUnmounted` 开头加 `if (renderRaf) { cancelAnimationFrame(renderRaf); renderRaf = 0 }`，再调用既有 `cleanup()`
- [x] Task 4 (AC: 5) — 回归保护
  - [x] Subtask 4.1: 验证 `throttle`（Story 14.6）、`highlightCelltype` toggle 行为不变
  - [x] Subtask 4.2: 验证 `umapData` prop 链路——`umapData.length > 0` 走 prop，`umapData.length === 0` 走 `fetchData()`，两种路径都正常
  - [x] Subtask 4.3: 验证 `taskId` 变化路径未受影响（`cleanup()` 仍被调用、quadtree/legendItems/zoomBehavior 全部重置）
  - [x] Subtask 4.4: 验证 ResultPage 与 LabDashboard 两种使用方式——LabDashboard 不传 `filterCluster`，watcher 不应触发
- [x] Task 5 (AC: 6) — 单元测试
  - [x] Subtask 5.1: 新建 `frontend/tests/unit/UmapCanvas-story15_6.test.js`
  - [x] Subtask 5.2: 覆盖 `clearCanvas()` 纯函数（DPR=1 / DPR=2 下 `setTransform(1,0,0,1,0,0)` 都被调用，`clearRect(0,0,canvas.width,canvas.height)` 都被调用，`restore()` 恢复）
  - [x] Subtask 5.3: 覆盖 `resetZoom()` 顺序：先 `on('.zoom', null)`，再 `transform(zoomIdentity)`，最后 `call(zoomBehavior)`
  - [x] Subtask 5.4: 覆盖 watch 时序——同步段先 clearCanvas 再 resetZoom 再注册 rAF；rAF 回调内才调用 `render()`
  - [x] Subtask 5.5: 覆盖连续切换合并——第二次 watch 触发时 `cancelAnimationFrame` 第一次的 rAF
  - [x] Subtask 5.6: 覆盖空态分支——filterCluster 切到无点 cluster 时，rAF 回调内不调用 `render()`，canvas 保持空（清空态）
  - [x] Subtask 5.7: 覆盖 onUnmounted 调用 `cancelAnimationFrame` 清理挂起的 rAF（测试策略：若不想引入 `@vue/test-utils` 全量 mount，可抽出 `cancelPendingRender()` 纯函数供 watch 与 unmount 共用，单测仅覆盖该函数，参考 `UmapCanvas-story14_6.test.js` 的 pure-logic 风格）
  - [x] Subtask 5.8: rAF mock 用 `vi.stubGlobal('requestAnimationFrame', ...)` + `vi.stubGlobal('cancelAnimationFrame', ...)`，回调收集到 Map 后手动 `rafCallbacks.get(id)()` 触发；`afterEach` 内 `vi.unstubAllGlobals()` 防止污染
  - [x] Subtask 5.9: 跑 `npm run test` 验证通过

## Dev Notes

### 当前实现位置（必读）

- `frontend/src/components/result/UmapCanvas.vue:73-86` — props 定义（`taskId` / `umapData` / `filterCluster`）
- `frontend/src/components/result/UmapCanvas.vue:106-109` — `displayPoints` computed（按 `filterCluster` 过滤）
- `frontend/src/components/result/UmapCanvas.vue:132-153` — `renderWithTransform()`（含 `clearRect(0, 0, logicalW, logicalH)`）
- `frontend/src/components/result/UmapCanvas.vue:204-304` — `render()` 主入口（第 218 行 `ctx.scale(dpr, dpr)` 留下未重置的变换）
- `frontend/src/components/result/UmapCanvas.vue:241-247` — `d3.zoom()` 处理器（用闭包变量 `_renderCtx` / `_renderData` / `_renderXScale` / `_renderYScale`）
- `frontend/src/components/result/UmapCanvas.vue:306-332` — `fetchData()`（带 `fetchId` 过期保护）
- `frontend/src/components/result/UmapCanvas.vue:346-362` — `cleanup()`
- `frontend/src/components/result/UmapCanvas.vue:364-386` — 两个 `watch`（`taskId` / `filterCluster`）—— **本次修改的入口**
- `frontend/src/components/result/UmapCanvas.vue:388-406` — `onMounted`（ResizeObserver、tooltip 创建）
- `frontend/src/components/result/UmapCanvas.vue:408-416` — `onUnmounted`（需在开头加 rAF 取消）
- `frontend/src/views/ResultPage.vue:77-84` — `filter-cluster` prop 传入点（**唯一会触发 watcher 的使用方**）
- `frontend/src/views/LabDashboard.vue:44` — 仅传 `:task-id`，**不传 `filterCluster`**，本次优化不影响该路径

### 既有行为（不可破坏）

- `filterCluster` 变更时**必须**重置：`highlightCelltype = null`（Story 14.6 AC）、`currentTransform = d3.zoomIdentity`、`zoomBehavior.transform(d3.zoomIdentity)`（需在 handler 解绑前提下调用）、`fetchId++`（防止过时 fetchData 完成回写 `points`）
- `taskId` 变更时**必须**调用 `cleanup()`（重置 points、quadtree、legendItems、zoomBehavior、currentTransform）
- `displayPoints.length === 0` 且 `props.filterCluster` 非空 → 显示「该 cluster 无 UMAP 数据」空态（template 第 24-29 行）
- `umapData` prop 链路：长度 > 0 走 prop，长度 === 0 走 `fetchData()`（watch on taskId 第 370-372 行）
- 不得修改 `UmapCanvas.vue` 的 props / emits / `defineExpose` 公共接口

### 推荐实现要点

```js
// === 工具函数（模块内私有，置于 render() 之前）===

function clearCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  // 重置变换避免 DPR scale 残留，再清空实际像素
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.restore()
}

function resetZoom() {
  const canvas = canvasRef.value
  if (!zoomBehavior || !canvas) return
  // 解绑 handler 避免 transform 触发旧数据回填
  d3.select(canvas).on('.zoom', null)
  d3.select(canvas).call(zoomBehavior.transform, d3.zoomIdentity)
  d3.select(canvas).call(zoomBehavior)
}

// === rAF 跟踪（模块作用域）===

let renderRaf = 0

// === 替换原 filterCluster watch（第 376-386 行）===

watch(() => props.filterCluster, () => {
  highlightCelltype.value = null
  fetchId++
  currentTransform = d3.zoomIdentity

  // 同步段：先清空再重置 zoom，最后安排 rAF render
  clearCanvas()
  resetZoom()

  if (renderRaf) cancelAnimationFrame(renderRaf)
  renderRaf = requestAnimationFrame(() => {
    renderRaf = 0
    if (displayPoints.value.length > 0) render()
  })
})

// === onUnmounted 开头增加 rAF 取消（第 408 行）===

onUnmounted(() => {
  if (renderRaf) {
    cancelAnimationFrame(renderRaf)
    renderRaf = 0
  }
  cleanup()
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  const tooltip = document.getElementById('umap-tooltip')
  if (tooltip) tooltip.remove()
})
```

### 关键设计决策（解释为什么这样写）

- **为什么 `clearCanvas` 先于 `resetZoom`**：`resetZoom` 内部会调用 `d3.select(canvas).call(zoomBehavior.transform, ...)`，handler 虽然已解绑理论上不会再绘，但解绑/重绑是两次 d3 选择器操作，若顺序倒置可能在某些边界下出现临时闪烁。先清空保证画布起点为空。
- **为什么 `resetZoom` 必须解绑 handler**：d3-zoom 的 `transform()` 会同步触发 `.on('zoom', ...)` 监听器；监听器读取的 `_renderData` / `_renderXScale` / `_renderYScale` 是上一次 `render()` 设置的闭包变量，对应旧 cluster。直接调用 `transform` 会让画布被旧数据立刻回填——这就是当前闪烁的主因。
- **为什么 rAF 而非 nextTick**：`nextTick` 在 Vue 微任务队列中执行，但浏览器可能在微任务之间进行 composite（绘制）。`requestAnimationFrame` 保证回调在下一帧绘制前执行，是 Vue 推荐的"DOM 更新后 + 下一帧绘制前"的标准时机，且支持合并（`cancelAnimationFrame`）。
- **为什么 onUnmounted 必须取消 rAF**：rAF 回调内调用 `render()` 会访问 `canvasRef.value`；若组件已卸载，`canvasRef.value` 为 `null`（template v-show / v-if 卸载），`render()` 第 206 行有 `if (!canvas) return` 守卫所以不会抛错，但**没有意义**地执行了一次无副作用的 render，且会触发 closure 变量赋值。更糟的情况是 canvas DOM 节点被 Vue 复用给其他组件，导致渲染到错误的 canvas 上。

### 文件 / API 限制

- **不要**修改 `UmapCanvas.vue` 的 props / emits / `defineExpose` 公共接口
- **不要**修改 `ResultPage.vue` 或 `LabDashboard.vue`（本次仅优化 UmapCanvas 内部时序）
- **不要**修改 `evidenceData` / `umapData` 链路——本次只关注 `filterCluster` 路径
- **不要**新增 npm 依赖（`requestAnimationFrame` / `setTransform` / `save` / `restore` 均为浏览器原生 API）
- **不要**修改 `renderWithTransform` 内部第 133 行 `clearRect(0, 0, logicalW, logicalH)`——它在 `ctx.translate + ctx.scale` 之后调用，使用逻辑像素是有意为之；本次新增的 `clearCanvas` 是另一条独立路径

### Project Structure Notes

- 文件：仅 `frontend/src/components/result/UmapCanvas.vue` 与 `frontend/tests/unit/UmapCanvas-story15_6.test.js`
- 命名：测试文件 `UmapCanvas-story15_6.test.js`（沿用 `UmapCanvas-story14_6.test.js` 风格）
- 工具函数命名：模块内私有 `clearCanvas` / `resetZoom`，与既有 `cleanup()` 区分（`cleanup` 释放事件 + 重置 state、`clearCanvas` 仅清空像素、`resetZoom` 仅重置 d3-zoom 内部 transform）

### Testing Standards

- 跑：根目录 `npm run test`（Vitest，含 unit + e2e-deployability）
- 覆盖：纯函数（`clearCanvas` 内部 `setTransform`/`clearRect`/`restore` 调用顺序、`resetZoom` 解绑-重绑顺序）与 watch 行为（mock rAF）
- 不要在测试中真渲染 canvas（仅验证调用时序与参数），参考 `UmapCanvas-story14_6.test.js` 的 pure-logic 风格
- rAF mock 推荐方式（Subtask 5.8）：
  ```js
  import { vi } from 'vitest'
  let rafId = 0
  const rafCallbacks = new Map()
  beforeEach(() => {
    rafId = 0
    rafCallbacks.clear()
    vi.stubGlobal('requestAnimationFrame', (fn) => {
      rafId++
      rafCallbacks.set(rafId, fn)
      return rafId
    })
    vi.stubGlobal('cancelAnimationFrame', (id) => {
      rafCallbacks.delete(id)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  // 触发 watch 同步段后：
  expect(rafCallbacks.size).toBe(1)
  // 模拟执行 rAF 回调：
  rafCallbacks.get(rafId)()
  // 验证 render() 被调用
  ```
- E2E：本次不要求新增 Playwright 用例（视觉闪烁靠人眼/录屏验证），但跑 `npm run test:e2e -- --project=chromium` 确认无回归

## References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 15.6] — 原始需求定义
- [Source: _bmad-output/implementation-artifacts/epic-14-retro-2026-06-01.md] — Epic 14 回顾遗留项来源
- [Source: frontend/src/components/result/UmapCanvas.vue:241-247] — d3-zoom 处理器（闪烁主因）
- [Source: frontend/src/components/result/UmapCanvas.vue:218] — `ctx.scale(dpr, dpr)` 残留变换
- [Source: frontend/src/components/result/UmapCanvas.vue:376-386] — 待替换的 `filterCluster` watch
- [Source: frontend/src/components/result/UmapCanvas.vue:408-416] — 待修改的 `onUnmounted`
- [Source: frontend/src/components/result/UmapCanvas.vue:132-153] — `renderWithTransform`（含 DPR 缩放 clearRect，不要动）
- [Source: frontend/src/components/result/UmapCanvas.vue:204-304] — `render()` 主入口
- [Source: frontend/src/views/ResultPage.vue:77-84] — `filter-cluster` prop 传入点
- [Source: frontend/src/views/LabDashboard.vue:44] — 不传 `filterCluster` 的另一使用方
- [Source: frontend/tests/unit/UmapCanvas-story14_6.test.js] — 既有测试风格参考
- [Source: _bmad-output/planning-artifacts/architecture.md#前端技术栈] — D3.js 作为 UMAP 渲染库

## Dev Agent Record

### Agent Model Used

minimax-cn/MiniMax-M3

### Debug Log References

无（一次性完成实现，单测全部通过）

### Completion Notes List

- 抽出 `clearCanvas()` 与 `resetZoom()` 工具函数（Task 1）：
  - `clearCanvas` 使用 `save / setTransform(1,0,0,1,0,0) / clearRect / restore` 序列，DPR=1/2/3 均通过测试
  - `resetZoom` 严格按 `on('.zoom', null) → call(zoomBehavior.transform, identity) → call(zoomBehavior)` 顺序执行，避免 d3-zoom 同步回填旧数据
- 重构 `filterCluster` watch（Task 2）：
  - 同步段重置 highlight + fetchId + currentTransform 后立刻 `clearCanvas() → resetZoom()`，再 schedule rAF
  - rAF 回调内仅当 `displayPoints.value.length > 0` 才调用 `render()`，空态下画布保持空
  - 模块作用域 `let renderRaf = 0` 跟踪 rAF id，watch 同步段先 `cancelPendingRender()` 取消挂起的帧，再注册新帧
- 卸载清理（Task 3）：`onUnmounted` 开头先 `cancelPendingRender()` 再调用既有 `cleanup()`，避免在已销毁 canvas 上执行 render
- 回归保护（Task 4）：未修改 props / emits / defineExpose / ResultPage / LabDashboard 任何代码；既有 `throttle`、`highlightCelltype`、`umapData` 链路、`taskId` cleanup、`LabDashboard` 不传 `filterCluster` 等行为完全不变
- 单元测试（Task 5）：新增 `frontend/tests/unit/UmapCanvas-story15_6.test.js`，共 23 个用例，全部通过；rAF/cAF 使用 `vi.stubGlobal` mock，回调收集到 Map 后手动触发；`afterEach` 调用 `vi.unstubAllGlobals()` 防止污染
- Lint 验证：`npx eslint src/components/result/UmapCanvas.vue tests/unit/UmapCanvas-story15_6.test.js` 通过
- 单测验证：`npm run test -- tests/unit/UmapCanvas` 4 文件 / 87 用例全部通过（含本次新增 23 用例）

### File List

- `frontend/src/components/result/UmapCanvas.vue`（修改：新增 `clearCanvas` / `resetZoom` / `cancelPendingRender` 工具函数、`let renderRaf = 0` 状态、重构 `filterCluster` watch、修改 `onUnmounted`）
- `frontend/tests/unit/UmapCanvas-story15_6.test.js`（新增：23 个 Vitest 用例覆盖 AC1-AC5 关键行为）

---

## Review Findings (code review, 2026-06-03)

**Reviewers:** Blind Hunter · Edge Case Hunter · Acceptance Auditor

### decision-needed

- [x] [Review][Decision] `resetZoom()` 没有真正解绑用户的 `zoom` handler — 闪烁修复部分失效 [UmapCanvas.vue:374-380, 243]
  - **根因**：UmapCanvas.vue:243 用 `.on('zoom', handler)` 注册 zoom 监听器（无命名空间）；`resetZoom()` 第 377 行 `d3.select(canvas).on('.zoom', null)` 只解绑 `.zoom` 命名空间的监听器（如 `wheel.zoom` / `mousedown.zoom`），不会移除空命名空间的 `zoom` 监听器。
  - **后果**：紧接的 `d3.select(canvas).call(zoomBehavior.transform, d3.zoomIdentity)` 仍会 dispatch `zoom` 事件，触发用户 handler 读 `_renderData` / `_renderXScale` / `_renderYScale`（旧 cluster 数据），在刚被 `clearCanvas()` 清空的画布上立即回填一帧——正是故事要消除的闪烁。
  - **已应用修复（方案 1）**：
    - `resetZoom()` 同步段清空闭包变量：`_renderData = []` / `_renderXScale = null` / `_renderYScale = null` / `_renderCtx = null`
    - `renderWithTransform()` 入口增加 null/empty 守卫：缺 ctx / data / scale 时仅 `clearRect` 后 return，不再走 `translate/scale/绘制` 路径
  - **修复验证**：handler dispatch 时 `_renderData = []`，守卫触发 `clearRect` + return；旧数据不再回填。

### patch

- [x] [Review][Patch] `taskId` watch 未取消挂起的 rAF [UmapCanvas.vue:391-401] — **已修复**
  - 在 `if (newId !== oldId)` 分支内同步段开头加 `cancelPendingRender()`，再调用 `cleanup()`。
- [x] [Review][Patch] `clearCanvas()` 缺少 `getContext('2d')` 的 null 防御 [UmapCanvas.vue:364-372] — **已修复**
  - 在 `getContext('2d')` 后加 `if (!ctx) return` 守卫。
- [x] [Review][Patch] 测试是 SUT 的复刻（pure-logic 模式），不直接 import 真实 `UmapCanvas.vue` [UmapCanvas-story15_6.test.js] — **已修复（部分）**
  - 新增 `describe('UmapCanvas.vue production source — Story 15.6 integration')`：通过 `fs.readFileSync` 读取生产源码，断言关键调用存在（`cancelPendingRender()` 在 taskId/filterCluster watch 与 onUnmounted 内、`clearCanvas() → resetZoom()` 顺序、`renderWithTransform` null 守卫）。
  - 仍然不挂载组件；spec 显式允许 pure-logic trade-off。
- [x] [Review][Patch] watch 同步段 `cancelAnimationFrame` 内联而非调用生产 `cancelPendingRender` [UmapCanvas-story15_6.test.js:142, 397-411] — **已修复**
  - `filterClusterWatchLogic` 现通过 `cancelPendingRenderFn` 依赖注入；所有 `makeDeps()` 均提供 `cancelPendingRenderFn: vi.fn()`；新增 `describe('filterCluster watch calls cancelPendingRender')` 断言每次 watch 触发恰好调用一次。
- [x] [Review][Patch] `resetZoom` / `clearCanvas` 早返回守卫未被测试覆盖 [UmapCanvas-story15_6.test.js] — **已修复**
  - 新增 `describe('clearCanvas null-canvas guard')`：pure-logic no-op 验证 + 静态源码检查 `if (!ctx) return` 存在。
  - 新增 `describe('resetZoom null-zoomBehavior guard')`：静态源码检查 `if (!zoomBehavior || !canvas) return` 存在 + 验证 `_renderData = []` 在 `zoomBehavior.transform` 之前。
- [x] [Review][Patch] `resetZoom()` 在 filter hot path 上做 3 次 `d3.select(canvas)` [UmapCanvas.vue:374-380] — **已修复**
  - 合并为 `const sel = d3.select(canvas); sel.on(...); sel.call(...); sel.call(zoomBehavior);`，单次选择。

### defer

- [x] [Review][Defer] 模块作用域 `let renderRaf` 在多实例间共享 [UmapCanvas.vue:389] — deferred, pre-existing
  - 与已有的 `currentTransform` / `zoomBehavior` / `quadtree` / `fetchId` / `_renderCtx` / `_renderData` / `_renderXScale` / `_renderYScale` / `legendItems` / `logicalW` / `logicalH` 模式一致；当前 ResultPage / LabDashboard 仅单实例挂载，预存模式。
- [x] [Review][Defer] `taskId` 与 `filterCluster` 同 tick 变更时存在清理顺序歧义 [UmapCanvas.vue:391-416] — deferred, pre-existing
  - 推断性边界，dev 仅基于注册顺序假设 taskId 先跑。真实场景下两个 prop 不会同 tick 由用户操作触发（taskId 来自路由切换、filterCluster 来自 prop 下传），暂不需引入显式 flush 同步。

### dismiss

- 测试文件在 diff 中以绝对路径 `a/run/media/...` 显示 —— `git status` 确认文件位于正确的 `frontend/tests/unit/` 相对路径，diff 仅是 `git diff --no-index` 调用方式差异。noise。
- `let renderRaf = 0` 在 `cancelPendingRender` 之后声明 —— 函数声明提升 + 调用时机均在 mount 后，无 TDZ 风险。nit。
- 测试文件 mode `100755` —— 与同目录 `UmapCanvas-story14_6.test.js` 一致，沿用既有约定。noise。
- 空态分支在 rAF 回调内不调用 `render()` —— template 第 24-29 行 `v-else-if` 反应式处理，故事已说明。handled by spec。
- 测试 DPR=2/3 用例的"用户空间 vs 位图空间"语义注释 —— 断言基于实际生产代码行为（用 `canvas.width/height`），不论坐标系如何描述，行为正确。nit。
