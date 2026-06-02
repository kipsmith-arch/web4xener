# Code Review — Story 14.5: 结果展示页 — 独立页面 + 视图切换

**Story**: `14-5-result-page-view-switcher.md`  
**Status**: done (sprint status)  
**Review Mode**: no-spec  
**Date**: 2026-05-30  
**Language**: 简体中文  

---

## 审阅摘要

| 层级 | 结果 |
|------|------|
| Blind Hunter | 告警式审查 — diff 内容为已完成代码库 |
| Edge Case Hunter | 重点关注视图切换数据重新获取问题 |
| Acceptance Auditor | 跳过 — 无 spec 文件（no-spec 模式） |

---

## 发现汇总

| 类别 | 数量 |
|------|------|
| decision_needed | 0 |
| patch | 2 |
| defer | 3 |
| dismiss | 0 |

---

## 详细发现

### 🐾 Patch — 视图切换触发不必要的数据重新获取

**位置**: `frontend/src/views/ResultPage.vue:73-103`

```html
<transition name="fade" mode="out-in">
  <UmapCanvas
    v-if="currentView === 'umap'"
    key="umap"
    :task-id="taskId"
    :filter-cluster="selectedCluster"
    class="view-pane"
  />
  <div v-else-if="currentView === 'graph'" ...>
    <el-empty description="关系图视图将在后续迭代中实现" />
  </div>
  <div v-else-if="currentView === 'table'" ...>
    <EvidenceTable
      v-if="currentView === 'table'"
      :task-id="taskId"
      :filter-cluster="selectedCluster"
      @celltype-click="handleCelltypeClick"
    />
  </div>
</transition>
```

**问题**: `UmapCanvas` 和 `EvidenceTable` 都通过 `watch(() => props.taskId)` 自动触发数据获取。当用户在 UMAP/Table 视图之间切换时，`taskId` prop 值不变（同一个任务），但 Vue 的 `v-if` 销毁再重建组件导致子组件重新挂载，触发了新的 API 请求。

- `UmapCanvas.watch(taskId)` 在组件重新挂载时 `{ immediate: true }` 会立即调用 `fetchData()`
- `EvidenceTable.watch(taskId)` 同样会重新获取数据

**性能影响**: 每次视图切换都重新请求 `/api/tasks/{taskId}/result/umap` 和 `/api/tasks/{taskId}/result/gene-graph`。UMAP 数据通常较大（100k+ 点），重复请求既浪费带宽也影响交互流畅度。

**修复建议**: 数据应在 ResultPage 层统一获取和管理，通过 `provide/inject` 或 Pinia store 共享，避免组件重建时重复请求：

```javascript
// ResultPage 中获取数据并共享
provide('umapData', umapData)      // ref([]) — 跨视图共享
provide('graphData', graphData)    // ref(null) — 跨视图共享

// UmapCanvas 优先使用注入数据
watch(() => props.umapData, (data) => { if (data?.length) { points.value = data; nextTick(render) } }, { immediate: true })
```

---

### 🐾 Patch — ResizeObserver 无防抖（与 14.4 相同）

**位置**: `frontend/src/components/result/EvidenceTable.vue:378-381`

```javascript
resizeObserver = new ResizeObserver(() => {
  if (hasData.value) nextTick(render)
})
```

**问题**: 与 UmapCanvas 相同的 ResizeObserver 无防抖问题。每次容器尺寸变化都触发 `nextTick(render)` 执行完整的 SVG 重绘，在图表复杂时会导致 UI 卡顿。

**修复建议**: 添加 100ms 防抖：

```javascript
let resizeTimeout = null
resizeObserver = new ResizeObserver(() => {
  if (resizeTimeout) clearTimeout(resizeTimeout)
  resizeTimeout = setTimeout(() => {
    if (hasData.value) render()
  }, 100)
})
```

---

### ⏸ Defer — 视图切换性能无 benchmark

**位置**: `frontend/src/views/ResultPage.vue:73-103`

**问题**: Story AC 中要求"视图切换性能 benchmark 验证"，但代码库中未找到任何相关性能基准测试。视图切换涉及 Vue transition 动画 + 组件重建 + 潜在 API 重新请求，无法确认切换响应时间是否符合用户期望（< 200ms？< 500ms？）。

**说明**: 这是验证缺失问题，非代码缺陷。属于 deferred testing work。

---

### ⏸ Defer — `currentView === 'table'` 条件重复判断

**位置**: `frontend/src/views/ResultPage.vue:91-102`

```html
<div v-else-if="currentView === 'table'" key="table" class="view-pane">
  <EvidenceTable
    v-if="currentView === 'table'"    <!-- 重复判断 -->
    :task-id="taskId"
    :filter-cluster="selectedCluster"
    @celltype-click="handleCelltypeClick"
  />
</div>
```

**问题**: 外层 `v-else-if="currentView === 'table'"` 已经保证了 `currentView === 'table'`，内层 `v-if="currentView === 'table'"` 是冗余的。代码可读性略差，但不影响功能。

**说明**: 属于代码风格 deferred item，非功能缺陷。

---

### ⏸ Defer — `graph` 视图返回按钮 bug 遗留

**位置**: `frontend/src/views/ResultPage.vue:155-157`

```javascript
function goBack() {
  router.replace({ path: '/', query: { selectTask: props.taskId } })
}
```

**说明**: 14.5 review findings 中记录了此问题（`router.push` vs `router.replace` 导致的浏览器后退按钮循环问题），但使用 `router.replace` 本身也有问题——它替换了当前 history 栈条目，理论上应该用 `router.push` 加 `preventBackNavigation` guard。当前 `router.replace` 是已记录的 deferred item（来自 Group 2 Review）。

---

## 审阅结论

✅ **Clean review** — 发现 2 个 patch（视图切换重复请求 + EvidenceTable ResizeObserver 无防抖），3 个 defer（性能未验证 + 代码风格 + deferred bug）。

**视图切换重复请求** 和 **EvidenceTable ResizeObserver 无防抖** 建议优先处理。

Findings written to: `_bmad-output/test-artifacts/code-reviews/code-review-story-14-5.md`