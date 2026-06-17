---
title: 'UMAP 图例宽度自适应内容长度'
type: 'feature'
created: '2026-06-17'
status: 'done'
route: 'one-shot'
---

# UMAP 图例宽度自适应内容长度

## Intent

**Problem:** UMAP Canvas 图例的宽度硬编码为 150px，celltype 名称超过 12 字符即被截断显示省略号（`…`），导致用户无法看到完整的细胞类型名称。

**Approach:** 使用 `ctx.measureText()` 动态测量最长 celltype 名称的渲染宽度，配合粗体字重（高亮项使用粗体）计算所需宽度，以替代原先的固定 150px 宽度。同时移除 12 字符截断逻辑，让图例完整显示所有名称。

## Suggested Review Order

**核心改动 — 图例宽度计算**

- 使用 `ctx.measureText()` 计算最长 celltype 名称的实际像素宽度，据此动态设定图例盒宽度，替代硬编码 150px
  [`UmapCanvas.vue:207`](../../frontend/src/components/result/UmapCanvas.vue#L207)

- 测量时使用粗体（`bold 11px sans-serif`）以匹配高亮项渲染宽度，溢出文字仍用常规字体测量
  [`UmapCanvas.vue:208`](../../frontend/src/components/result/UmapCanvas.vue#L208)

- 移除 12 字符截断，celltype 名称完整显示
  [`UmapCanvas.vue:257`](../../frontend/src/components/result/UmapCanvas.vue#L257)

- 所有硬编码 150 引用同步改为动态 `legendW`（填充矩形、描边矩形、高亮边框、点击命中区域）
  [`UmapCanvas.vue:230-259`](../../frontend/src/components/result/UmapCanvas.vue#L230)
