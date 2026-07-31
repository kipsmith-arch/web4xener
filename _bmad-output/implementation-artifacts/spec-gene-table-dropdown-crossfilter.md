---
title: 'Gene Table 下拉栏交叉过滤'
type: 'feature'
created: '2026-07-31'
status: 'done'
route: 'one-shot'
---

# Gene Table 下拉栏交叉过滤

## Intent

**Problem:** Gene Table 页两个过滤下拉栏(Species / Celltype)的可选项各自来自全量数据去重,选定一个后另一个的可选项范围不变,用户无法据此快速缩小组合范围。

**Approach:** 让两个 `el-select` 的 options `computed` 互相以对方的当前选中值为过滤条件,各自只从"满足对方筛选"的行集中去重;同时跳过源列为 falsy 的脏行,避免与"未选择"哨兵(`''`)冲突。

## Suggested Review Order

- 交叉过滤核心:celltype 选中后,species 只剩拥有该 celltype 的物种
  [`GeneTablePage.vue:112`](../../frontend/src/views/GeneTablePage.vue#L112)

- 对称侧:species 选中后,celltype 只剩该物种的细胞类型
  [`GeneTablePage.vue:117`](../../frontend/src/views/GeneTablePage.vue#L117)
