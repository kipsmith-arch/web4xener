---
title: '修复 Info Panel 提交时间和细分后权重列表显示问题'
type: 'bugfix'
created: '2026-06-17'
baseline_commit: '511d99e6303c5b0c7a0a8d3867562bcfb211707a'
status: 'done'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Info Panel 参数栏的提交时间字段显示为 `-`（无值），因为前端读取了 `created_at` 但后端 API 返回的字段名是 `submitTime`。细分（refine）保存后，权重列表未自动刷新，仍显示旧数据（细分前的 cell type 权重），且表格 `max-height="200"` 限制了可见行数。

**Approach:** 修改 FloatingPanel.vue 中提交时间字段名为 `submitTime`；在 `saveSubclusterToGlobal` 成功后触发 `fetchWeights()` 刷新权重；移除权重表格的 `max-height` 限制让所有行可见。

## Boundaries & Constraints

**Always:**
- 所有改动仅在 `FloatingPanel.vue` 一个文件内完成，不涉及后端 API 变更
- 提交时间格式化逻辑 `formatDate()` 保持不变
- 权重数据排序逻辑（`init_weight` 降序）保持不变
- `max-height` 仅对权重表格移除，不影响其他表格

**Ask First:** 无

**Never:**
- 不修改后端 API 返回结构或字段名
- 不修改 ORM 模型或数据库 schema
- 不修改 refine 保存逻辑
- 不引入新的 API 端点

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 提交时间存在 | `taskDetail.submitTime = "2026-06-17T10:30:00"` | 显示格式化后的日期时间 | N/A |
| 提交时间为空 | `taskDetail.submitTime = null/undefined` | 显示 `-`（由 formatDate 处理） | N/A |
| 细分保存后权重刷新 | 点击保存细分 → saveRefineToGlobal 成功 | 自动调用 fetchWeights() 显示新权重 | 若 fetchWeights 失败，保持旧数据不变，不阻塞用户 |
| 权重数据很多 | 50+ 个 cell type 权重行 | 表格完整显示所有行，可滚动查看 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/result/FloatingPanel.vue` — Info Panel 组件，包含参数显示、权重表格、细分保存逻辑

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/result/FloatingPanel.vue:98` — 将 `taskDetail?.created_at` 改为 `taskDetail?.submitTime`，修复提交时间不显示问题
- [x] `frontend/src/components/result/FloatingPanel.vue:132` — 移除 `el-table` 的 `max-height="200"` 属性，让权重表格完整显示所有行
- [x] `frontend/src/components/result/FloatingPanel.vue:655` — 在 `saveSubclusterToGlobal()` 成功回调中调用 `fetchWeights()`，使细分保存后权重列表自动刷新

**Acceptance Criteria:**
- Given 任务有提交时间，当 Info Panel 参数栏渲染时，Then 提交时间字段正确显示格式化日期
- Given 任务没有提交时间，当 Info Panel 参数栏渲染时，Then 提交时间字段显示 `-`
- Given 用户完成细分并点击保存，当保存成功后，Then 权重表格自动刷新并显示细分后的新 cell type 权重
- Given 细分后有很多 cell type，当权重表格渲染时，Then 所有行完整可见（无固定高度截断）

## Spec Change Log



## Verification

**Commands:**
- `cd frontend && npm run lint` — ESLint 检查通过
- `cd frontend && npm run build` — Vite 构建成功

**Manual checks:**
- 打开有提交时间的任务结果页，Info Panel 参数栏显示正确的提交时间
- 执行细分 refine → 保存 → 权重表格自动刷新为新数据
- 权重表格无 `max-height` 限制，所有行可见

## Suggested Review Order

- 提交时间字段名修正：`created_at` → `submitTime`，对齐后端 API 字段
  [`FloatingPanel.vue:98`](../../frontend/src/components/result/FloatingPanel.vue#L98)

- 细分保存成功后自动刷新权重表，确保显示细分后的新 celltype 权重
  [`FloatingPanel.vue:650`](../../frontend/src/components/result/FloatingPanel.vue#L650)

- 移除权重表格 `max-height="200"` 限制，使所有权重行完整可见
  [`FloatingPanel.vue:132`](../../frontend/src/components/result/FloatingPanel.vue#L132)
