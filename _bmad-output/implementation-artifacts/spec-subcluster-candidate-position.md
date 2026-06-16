---
title: 'Subcluster 候选列表弹出方向智能适配与已选项过滤'
type: 'feature'
created: '2026-06-17'
status: 'done'
context: []
baseline_commit: 2305bc42cc67820a53f5830fccd09516ee84f22f
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** FloatingPanel 内的 subcluster `<el-select>` 下拉列表弹出方向固定为默认（`bottom-start`），面板靠右时候选列表向右弹出可能超出视口。且两个下拉都展示全部 celltype，不排除对方已选值。

**Approach:** 根据 FloatingPanel 当前位置动态计算 `<el-select>` 的 `placement`：面板在左侧时向右弹出（`bottom-start`），在右侧时向左弹出（`bottom-end`）。同时两个下拉列表各自过滤对方的已选项。

## Boundaries & Constraints

**Always:**
- 不修改 FloatingPanel 整体布局与功能
- 不涉及后端改动
- 下拉 placement 随拖拽面板实时响应

**Ask First:** 无

**Never:**
- 不新建组件
- 不修改其他文件

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 面板在右侧 | `panelRightOffset` 小（< vw/2） | 下拉 placement = `bottom-end`（向左弹出） | N/A |
| 面板在左侧 | 面板右边缘 < vw/2 | 下拉 placement = `bottom-start`（向右弹出） | N/A |
| 已选 celltype1="A" | celltype2 下拉展开 | "A" 不在列表中 | N/A |
| 已选 celltype2="B" | celltype1 下拉展开 | "B" 不在列表中 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/result/FloatingPanel.vue` -- 唯一修改文件

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/result/FloatingPanel.vue` -- 完善 `selectPlacement` 计算属性（基于 panelRightOffset + panelWidth 判断面板在左/右半屏）；新建 `celltype1Options` / `celltype2Options` 过滤各自排除对方已选值；绑定 `:placement` 到两个 `<el-select>`；滚动/缩放时同步 pos

**Acceptance Criteria:**
- 给定面板在右侧，当下拉展开时，则候选列表向左弹出
- 给定面板在左侧，当下拉展开时，则候选列表向右弹出
- 给定已选 celltype1，当展开 celltype2 下拉时，则 celltype1 不在选项中
- 给定已选 celltype2，当展开 celltype1 下拉时，则 celltype2 不在选项中

## Verification

**Commands:**
- `cd frontend && npm run lint` -- lint 无错误
- `cd frontend && npm run build` -- build 通过

**Manual checks:**
- 打开结果页 → 展开 Subcluster → 点击下拉 → 验证弹出方向（默认在右侧，向左弹出）
- 拖拽面板到左侧 → 点击下拉 → 验证向右弹出
- 选一个 celltype → 验证另一个下拉中已过滤

## Suggested Review Order

- 双 `<el-select>` 绑定动态 placement 与各自过滤后的 options — 设计的核心入口
  [`FloatingPanel.vue:228`](../../frontend/src/components/result/FloatingPanel.vue#L228)
  [`FloatingPanel.vue:244`](../../frontend/src/components/result/FloatingPanel.vue#L244)

- 根据面板位置动态计算 `left`/`right`，下拉实际向左/向右弹出而非向下方
  [`FloatingPanel.vue:428`](../../frontend/src/components/result/FloatingPanel.vue#L428)

- 原 `availableCelltypes` 拆分为两路，各自排除对方已选值
  [`FloatingPanel.vue:415`](../../frontend/src/components/result/FloatingPanel.vue#L415)

- 响应式窗口宽度 + resize 事件监听/清理
  [`FloatingPanel.vue:367`](../../frontend/src/components/result/FloatingPanel.vue#L367)
  [`FloatingPanel.vue:704`](../../frontend/src/components/result/FloatingPanel.vue#L704)
