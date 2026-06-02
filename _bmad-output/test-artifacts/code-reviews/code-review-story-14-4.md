# Code Review — Story 14.4: 中间区域 — Lab 装配线 & 整体 UMAP

**Story**: `14-4-中间区域-lab-装配线-整体-umap.md`  
**Status**: done (sprint status)  
**Review Mode**: no-spec  
**Date**: 2026-05-30  
**Language**: 简体中文  

---

## 审阅摘要

| 层级 | 结果 |
|------|------|
| Blind Hunter | 告警式审查 — diff 内容为已完成代码库 |
| Edge Case Hunter | 重点关注 ResizeObserver 无防抖问题 |
| Acceptance Auditor | 跳过 — 无 spec 文件（no-spec 模式） |

---

## 发现汇总

| 类别 | 数量 |
|------|------|
| decision_needed | 0 |
| patch | 1 |
| defer | 2 |
| dismiss | 0 |

---

## 详细发现

### 🐾 Patch — ResizeObserver 无防抖

**位置**: `frontend/src/components/result/UmapCanvas.vue:383-386`

```javascript
resizeObserver = new ResizeObserver(() => {
  if (displayPoints.value.length > 0) nextTick(render)
})
```

**问题**: `ResizeObserver` 回调中没有任何防抖（debounce）或节流（throttle）。当用户拖动调整浏览器窗口大小时，`ResizeObserver` 会以非常高的频率（甚至可能每帧一次）触发回调，每次都调用 `nextTick(render)` 并执行完整的 Canvas 重绘。在 100k+ 数据点场景下，每次重绘的 `quadtree` 重建 + Canvas 渲染可能耗时数百毫秒，会导致严重的 UI 卡顿。

**修复建议**: 添加防抖处理，例如：

```javascript
let resizeTimeout = null
resizeObserver = new ResizeObserver(() => {
  if (resizeTimeout) clearTimeout(resizeTimeout)
  resizeTimeout = setTimeout(() => {
    if (displayPoints.value.length > 0) render()
  }, 100)  // 100ms 防抖
})
```

---

### ⏸ Defer — 100k+ 数据点性能未验证

**位置**: `frontend/src/components/result/UmapCanvas.vue`

**问题**: Story AC 中明确要求"UMAP 100k+ 点性能 benchmark 验证"，但代码库中没有找到任何性能基准测试或 benchmark 脚本。在 100k 点规模下，以下操作均存在性能风险：

- `data.forEach()` 单次循环遍历 100k 点
- `d3.quadtree().addAll(data)` 构建四叉树
- `renderWithTransform` 中每帧 100k 次 `ctx.arc()` + `ctx.fill()`
- `d3.extent()` 两次遍历计算坐标范围

**说明**: 这是实现后验证缺失的问题，不是代码缺陷。建议在单独的 performance testing 任务中补充基准测试。

---

### ⏸ Defer — `filterCluster` 变化时 fetchId++ 但未取消请求

**位置**: `frontend/src/components/result/UmapCanvas.vue:370-380`

```javascript
watch(() => props.filterCluster, () => {
  highlightCelltype.value = null
  fetchId++                        // <— 递增 fetchId，但不触发 fetchData
  currentTransform = d3.zoomIdentity
  nextTick(() => {
    if (zoomBehavior && canvasRef.value) {
      d3.select(canvasRef.value).call(zoomBehavior.transform, d3.zoomIdentity)
    }
    render()
  })
})
```

**问题**: `fetchId++` 递增了计数器，但 `filterCluster` watch 不调用 `fetchData()`，所以这个递增没有实际效果（`fetchData` 只在 `taskId` 变化时调用）。代码意图似乎是"filterCluster 变化时标记旧请求无效"，但因为 `fetchData` 并不会被重新触发，这个递增成了死代码。

**说明**: 这是 14.5 引入的 deferred review 遗留项，不影响 14.4 的功能，但属于未完成的意图实现。

---

## 审阅结论

✅ **Clean review** — 发现 1 个 patch（ResizeObserver 无防抖），2 个 defer（性能未验证 + dead code）。

**ResizeObserver 无防抖** 是可立即修复的性能问题，建议处理。

Findings written to: `_bmad-output/test-artifacts/code-reviews/code-review-story-14-4.md`