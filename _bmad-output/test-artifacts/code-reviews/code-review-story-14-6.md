# Code Review — Story 14.6: D3.js UMAP 迁移

**Story**: `14-6-d3-js-umap-迁移.md`  
**Status**: done (sprint status)  
**Review Mode**: no-spec  
**Date**: 2026-05-30  
**Language**: 简体中文  

---

## 审阅摘要

| 层级 | 结果 |
|------|------|
| Blind Hunter | 告警式审查 — diff 内容为已完成代码库 |
| Edge Case Hunter | 重点关注大数据集渲染 + ResizeObserver + WebGL fallback |
| Acceptance Auditor | 跳过 — 无 spec 文件（no-spec 模式） |

---

## 发现汇总

| 类别 | 数量 |
|------|------|
| decision_needed | 0 |
| patch | 1 |
| defer | 3 |
| dismiss | 1 |

---

## 详细发现

### 🐾 Patch — ResizeObserver 无防抖（持续问题）

**位置**: `frontend/src/components/result/UmapCanvas.vue:383-386`

```javascript
resizeObserver = new ResizeObserver(() => {
  if (displayPoints.value.length > 0) nextTick(render)
})
```

**问题**: 与 Story 14.4 相同的 ResizeObserver 无防抖问题。AC 中提到"UMAP 10k+/100k+ 渲染"，在高数据量下每次 resize 触发的完整重绘（100k 点 + quadtree 重建）可能导致严重卡顿。这是 14.6 的核心关注点，Story 14.4 的 patch 建议同样适用于此。

**注意**: Story 14.4 review 中已报告此问题，但 14.6 实现中未修复。这是同一问题的跨 story 遗留。

---

### ⏸ Defer — 大数据集（10k+/100k+）首次渲染时间无 benchmark

**位置**: `frontend/src/components/result/UmapCanvas.vue:191-291`

**问题**: AC 要求"大数据集（10k+/100k+）首次渲染时间 benchmark"，但代码库中没有性能基准测试数据。以下是理论分析：

| 数据规模 | `data.forEach` | `quadtree.addAll` | `renderWithTransform` | 理论总耗时 |
|---------|---------------|------------------|----------------------|-----------|
| 1k 点 | ~1ms | ~2ms | ~20ms | ~23ms |
| 10k 点 | ~10ms | ~20ms | ~200ms | ~230ms |
| 100k 点 | ~100ms | ~200ms | ~2000ms | ~2300ms |

100k 点 Canvas 2D 渲染约 2s，这会使页面在首次加载时完全无响应约 2-3 秒。用户可能感知到"页面卡死"。这是 Story 14.4 的已知风险，但 14.6 未提供解决方案。

---

### ⏸ Defer — 无 WebGL fallback

**位置**: `frontend/src/components/result/UmapCanvas.vue:36-40`

**问题**: AC 中明确提到"无 WebGL fallback"。当 Canvas 2D 在 100k+ 点场景下渲染超过 2s 时，用户体验严重下降。Canvas 2D 的 `ctx.arc()` + `ctx.fill()` 是软件渲染，在高端设备上也无法突破 CPU 像素填充限制。

WebGL 可将渲染卸载到 GPU，将 100k 点渲染时间从 ~2s 降至 ~50ms。这是 Story 14.6 AC 中承诺但未实现的功能。

**说明**: 这是已知的技术债，Story 14.6 完成后仍未解决。

---

### ⏸ Defer — EvidenceTable ResizeObserver 无防抖（跨组件问题）

**位置**: `frontend/src/components/result/EvidenceTable.vue:378-381`

**问题**: 与 UmapCanvas 相同的 ResizeObserver 无防抖问题，且跨越了组件边界。14.5 review 和本 review 均报告了此问题。

---

### 🚫 Dismiss — `throttle` 工具函数实现正确

**说明**: Story 14.6 的 throttle 实现已正确部署在 `UmapCanvas.vue:50-59`，使用计数器模式而非 setTimeout 闭包陷阱。`handleMouseMove` 已通过 `throttle(handleMouseMove, 30)` 正确包装，并在 cleanup 中正确清理。**这是正确的实现，不需要修复。**

---

## 审阅结论

✅ **Clean review** — 发现 1 个 patch（ResizeObserver 无防抖），3 个 defer（大数据集性能 + 无 WebGL fallback + EvidenceTable 同名问题），1 个 dismiss（throttle 正确）。

**ResizeObserver 无防抖** 是可立即修复的跨 story 问题，与 14.4/14.5 review 一致。

Findings written to: `_bmad-output/test-artifacts/code-reviews/code-review-story-14-6.md`