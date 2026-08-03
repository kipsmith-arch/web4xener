---
title: 'Overview 右格独立滚动'
type: 'feature'
created: '2026-08-03'
status: 'done'
baseline_commit: '2e912f5'
route: 'one-shot'
---

# Overview 右格独立滚动

## Intent

**Problem:** Result 页 Overview 子页中右格（MetaInfo + LegendPanel）内容比左格（UMAP）高，当前 `.report-row-inner` 整体 `overflow: auto` 导致滚动时左格跟着一起动，不符合用户预期。

**Approach:** 让右格 `.report-cell-right` 自身成为独立滚动容器（`overflow-y: auto` + `overflow-x: hidden` + `overscroll-behavior: contain`），把内容约束在自己的盒子里，左格与整行不再随滚轮移动；同时把该格子加入 design-tokens.css 的 Firefox 滚动条隐藏列表，保持跨浏览器滚动条表现一致。

## Suggested Review Order

**核心滚动容器**

- 右格自身滚动 + 阻止滚动链传导，这是本次改动的入口
  [`SectionOverview.vue:110`](../../frontend/src/components/report/SectionOverview.vue#L110)

- 布局根因：report-grid 定高链与 row-inner 的整行滚动行为
  [`report-grid.css:31`](../../frontend/src/assets/report-grid.css#L31)

- 左格 UMAP 被约束在自身盒内，不参与滚动
  [`report-grid.css:45`](../../frontend/src/assets/report-grid.css#L45)

**跨浏览器滚动条一致性**

- Firefox `scrollbar-width: none` 列表补充右格，Chromium 已由全局 `::-webkit-scrollbar` 覆盖
  [`design-tokens.css:318`](../../frontend/src/assets/design-tokens.css#L318)

**同类行的对比参考**

- SectionCluster 右格未加 overflow，Row 2 仍整行滚动（已 defer，非本次范围）
  [`SectionCluster.vue:148`](../../frontend/src/components/report/SectionCluster.vue#L148)
