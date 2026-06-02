---
title: 'epic14-tech-debt-cleanup'
type: 'chore'
created: '2026-06-01'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** Epic 14 回顾遗留了代码异味 —— `LabDashboard.vue` 中有重复的格式化函数本地副本，以及一个已迁移到 router.push 但未删除的孤儿函数 `viewResult`。

**Approach:** 删除 `LabDashboard.vue` 中的本地副本，改用 `@/utils/format.js` 已导出的同名函数；删除孤儿 `viewResult` 函数。

## Code Map

- `frontend/src/views/LabDashboard.vue` -- 主战场，删除本地函数改用 format.js
- `frontend/src/utils/format.js` -- 唯一来源，format.js 已导出所有需要的函数

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/views/LabDashboard.vue` -- 删除本地 `ALLOWED_SPECIES`、`isRunningStatus`、`getProgressStatus`、`formatTime`、`getStatusType`、`getStatusText`、`formatSpecies`、`formatOrgan`，替换为从 `@/utils/format.js` 导入
- [x] `frontend/src/views/LabDashboard.vue` -- 删除孤儿 `viewResult` 函数（功能已迁移到 TaskDetail/ResultPage）
- [x] `frontend/src/views/LabDashboard.vue` -- 保留 `sortTaskList`（format.js 无等价实现）和 `isTaskOwner`/`handleVisibilityChange`/`loadTaskList` 等业务函数

**Acceptance Criteria:**
- Given `LabDashboard.vue` 已加载，when 任何组件需要格式化函数，then 使用从 `format.js` 导入的版本而非本地副本
- Given `viewResult` 函数调用，when 调用时，then 函数不再存在（已删除）
- Given `npm run test` 执行，then 所有 520 个测试通过
- Given `npm run build` 执行，then 构建成功无错误

## Verification

**Commands:**
- `npm run test -- --run` -- expected: 520 passed
- `npm run build` -- expected: built in ~7s, no errors