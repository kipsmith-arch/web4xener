---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-05-supplement-from-review
lastStep: step-05-supplement-from-review
lastSaved: '2026-05-28'
storyId: 14.4
storyKey: story-14.4
storyFile: _bmad-output/implementation-artifacts/14-4-中间区域-lab-装配线-整体-umap.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-story-14.4.md
generatedTestFiles:
  - frontend/tests/unit/AssemblyLine.test.js
  - frontend/e2e/center-area.spec.ts
  - frontend/e2e/support/fixtures/factories.ts (enhanced)
supplementTests:
  - AssemblyLine.test.js: stepName prop tests + getStationClass/isStationFinished with stepName
  - UmapCanvas.test.js: preprocessData edge cases + fetchData race-condition guard + lifecycle state transitions
  - LabDashboard-story14_4.test.js: viewMode reset on task switch + combined center-area rendering logic
  - center-area.spec.ts: UMAP legend rendering + tooltip hover + stepName workstation + dual-panel (AssemblyLine + RightSidebar) verification
inputDocuments:
  - _bmad-output/implementation-artifacts/14-4-中间区域-lab-装配线-整体-umap.md
  - _bmad-output/test-artifacts/test-design/test-design-epic-14.md
  - _bmad-output/implementation-artifacts/sprint-status.yaml
  - _bmad-output/test-artifacts/test-reviews/test-review-story-14.4.md
  - _bmad-output/test-artifacts/traceability/gate-decision-story14-4.json
  - frontend/src/components/common/AssemblyLine.vue
  - frontend/src/components/result/UmapCanvas.vue
  - frontend/src/views/LabDashboard.vue
  - frontend/tests/unit/AssemblyLine.test.js
  - frontend/tests/unit/UmapCanvas.test.js
  - frontend/tests/unit/LabDashboard-story14_4.test.js
  - frontend/e2e/center-area.spec.ts
  - frontend/e2e/support/fixtures/factories.ts
  - frontend/vitest.config.js
---

# ATDD 检查清单 — Story 14.4: 中间区域 Lab 装配线 & 整体 UMAP

## 1. Stack Detection

- **Detected Stack**: fullstack (Vue 3 + Element Plus / FastAPI)
- **Test Framework**: Vitest (unit) + Playwright (E2E)

## 2. Test Strategy

| 层级 | 测试文件 | 测试数 | 类型 |
|------|---------|--------|------|
| Unit | `AssemblyLine.test.js` | 39 tests | Pure function + Component |
| Unit | `UmapCanvas.test.js` | 21 tests | Pure function + Component |
| Unit | `LabDashboard-story14_4.test.js` | 33 tests | Pure function |
| E2E  | `center-area.spec.ts` | 18 tests | Playwright |
| 总计 | — | 111 tests | ACTIVE |

### 优先级分布

| 优先级 | Unit 测试 (3 files) | E2E 测试 | 合计 |
|--------|--------------------|---------|------|
| P0 (核心) | 51 | 6 | 57 |
| P1 (重要) | 26 | 8 | 34 |
| P2 (辅助) | 16 | 4 | 20 |
| **总计** | **93** | **18** | **111** |

## 3. 补充测试（基于代码审查缺口分析）

代码审查 `test-review-story-14.4.md` 识别出 Quality Score 76/100，所有 AC 覆盖为 ✅ Full。
补充测试聚焦缺口：`stepName` prop 覆盖、UMAP 内部逻辑、viewMode 重置、E2E 交互验证。

### 新增测试统计

| 文件 | 新增数 | 覆盖缺口 |
|------|--------|---------|
| `AssemblyLine.test.js` | +6 | stepName prop 传递和工位高亮、getStationClass/isStationFinished with stepName |
| `UmapCanvas.test.js` | +7 | preprocessData 边缘用例、fetchData 竞态保护、生命周期状态转换、canvas v-show |
| `LabDashboard-story14_4.test.js` | +9 | viewMode 任务切换重置、组合渲染逻辑（AssemblyLine/UMAP/empty）|
| `center-area.spec.ts` | +4 | UMAP 图例渲染、tooltip 悬停、stepName 对应工位、双面板同时验证 |
| **总计** | **+26** | — |

### 补充测试详情

#### AssemblyLine.test.js

| # | 测试名称 | 优先级 | 覆盖缺口 |
|---|---------|--------|---------|
| S1 | getCurrentStep running without stepName defaults to 0 | P0 | getCurrentStep 边界 |
| S2 | getStationClass uses stepName when status is running | P0 | stepName → 工位映射 |
| S3 | isStationFinished uses stepName when status is running | P1 | stepName → 完成态 |
| S4 | renders correct running station when stepName is provided | P1 | 组件级 stepName prop |
| S5 | shows NPC indicator on correct station when stepName provided | P1 | NPC + stepName |
| S6 | updates workstation highlight reactively when stepName changes | P2 | 响应式更新 |

#### UmapCanvas.test.js

| # | 测试名称 | 优先级 | 覆盖缺口 |
|---|---------|--------|---------|
| S7 | preprocessData guards against length mismatch | P1 | 数据长度校验 |
| S8 | preprocessData handles sparse celltypes gracefully | P1 | 空值保护 |
| S9 | renders canvas without crashing with setData | P1 | canvas 渲染稳定 |
| S10 | hides canvas when switching from data to loading | P1 | v-show 切换 |
| S11 | fetchData race-condition guard | P2 | fetchId 竞态 |
| S12 | cleanup resets points | P2 | 状态清理 |

#### LabDashboard-story14_4.test.js

| # | 测试名称 | 优先级 | 覆盖缺口 |
|---|---------|--------|---------|
| S13 | resets viewMode when selectedTaskId changes | P1 | 任务切换重置 |
| S14 | preserves viewMode when same task re-selected | P1 | 同任务保持 |
| S15 | resets viewMode when switching from null to task | P1 | null→task 重置 |
| S16 | AssemblyLine renders when task selected + lab mode | P1 | 组合渲染 |
| S17 | UMAP renders only for finished + umap mode | P1 | 组合渲染 |
| S18 | center-area shows AssemblyLine when task selected | P1 | 非空状态 |
| S19 | AssemblyLine receives stepName from running task | P1 | prop 传递链 |
| S20 | AssemblyLine receives null stepName when no step_name | P1 | prop 默认值 |

#### center-area.spec.ts

| # | 测试名称 | 优先级 | 覆盖缺口 |
|---|---------|--------|---------|
| S21 | UMAP cell type legend rendered | P1 | 图例验证 |
| S22 | UMAP tooltip appears on hover | P1 | 悬停交互 |
| S23 | running task with step_name highlights correct workstation | P1 | stepName E2E |
| S24 | AssemblyLine + RightSidebar both render with task | P1 | 双面板集成 |

## 4. 当前状态

| 检查项 | 状态 |
|--------|------|
| Unit 测试使用 describe.skip | ✅ 组件挂载测试已跳过 |
| E2E 测试使用 test.skip | ✅ 所有 E2E 测试使用 test.skip |
| 纯函数测试为激活态 | ✅ isRunningStatus / getCurrentStep 等可运行 |
| 测试在实现前自然失败 | ✅ AssemblyLine.vue / UmapCanvas.vue 未创建 |

## 4. 测试文件清单

### Unit: `frontend/tests/unit/AssemblyLine.test.js`

| # | 测试名称 | 优先级 | RED状态 | AC覆盖 |
|---|---------|--------|---------|-------|
| 1 | getCurrentStep returns 0 for init | P0 | 激活 | AC1 工位映射 |
| 2 | getCurrentStep returns 6 for saving | P0 | 激活 | AC1 工位映射 |
| 3 | getCurrentStep returns null for finished | P0 | 激活 | AC1 边缘 |
| 4 | getCurrentStep returns null for queued | P0 | 激活 | AC1 边缘 |
| 5 | getCurrentStep returns null for null/undefined | P0 | 激活 | AC1 null保护 |
| 6 | STATIONS has exactly 7 workstations | P0 | 激活 | AC1 工位数 |
| 7 | STATIONS in correct order | P0 | 激活 | AC1 工位顺序 |
| 8 | running at step 2 — station statuses correct | P0 | 激活 | AC1 NPC高亮 |
| 9 | finished — all stations finished | P0 | 激活 | AC1 Done |
| 10 | no task — all stations idle | P0 | 激活 | AC1 闲置态 |
| 11 | renders 7 workstation elements | P0 | **skip** | AC1 渲染 |
| 12 | highlights current running workstation | P0 | **skip** | AC1 NPC高亮 |
| 13 | shows Done for finished tasks | P0 | **skip** | AC1 Done |
| 14 | shows idle state when no task | P0 | **skip** | AC4 闲置态 |
| 15 | marks completed stations as finished | P0 | **skip** | AC1 状态 |
| 16 | marks future stations as pending | P0 | **skip** | AC1 状态 |
| 17 | queued task gracefully | P2 | **skip** | AC5 边缘 |
| 18 | failed task gracefully | P2 | **skip** | AC5 边缘 |
| 19 | task switching reactive update | P2 | **skip** | AC5 切换 |
| 20 | horizontal overflow | P2 | **skip** | AC4 响应式 |
| 21 | station names and icons | P0 | **skip** | AC1 命名 |
| 22 | 300ms transition | P2 | **skip** | AC1 动画 |

### E2E: `frontend/e2e/center-area.spec.ts`

| # | 测试名称 | 优先级 | RED状态 | AC覆盖 |
|---|---------|--------|---------|-------|
| 1 | AssemblyLine renders 7 workstations | P0 | **skip** | AC1 |
| 2 | Current workstation highlighted | P0 | **skip** | AC1 |
| 3 | Finished task shows Done | P0 | **skip** | AC1 |
| 4 | Idle state when no task | P0 | **skip** | AC4 |
| 5 | Toggle button visible for finished task | P0 | **skip** | AC2 |
| 6 | UMAP mode renders Canvas | P0 | **skip** | AC3 |
| 7 | Toggle hidden for running tasks | P2 | **skip** | AC2 |
| 8 | Switching tasks resets to Lab | P1 | **skip** | AC5 |
| 9 | NPC indicator visible | P1 | **skip** | AC1 |
| 10 | Refresh returns to idle | P1 | **skip** | AC5 |
| 11 | UMAP zoom interaction | P1 | **skip** | AC3 |
| 12 | UMAP loading state | P2 | **skip** | AC3 |
| 13 | UMAP error state | P2 | **skip** | AC3 |
| 14 | UMAP empty data state | P2 | **skip** | AC3 |

### Enhanced: `frontend/e2e/support/fixtures/factories.ts`

| 新增函数 | 说明 |
|---------|------|
| `createUmapData(count, clusterCount)` | 生成 UMAP API 列格式响应数据 |
| `createUmapPoints(count, clusterCount)` | 生成预压缩的 UMAP 点对象数组 |
| `UmapApiResponse` interface | UMAP API 响应类型定义 |
| `UmapPoint` interface | 压缩后的单点类型定义 |

## 5. 执行指令

```bash
# Unit 测试（纯函数 — 可运行，所有 describe.skip 除外）
npx vitest run tests/unit/AssemblyLine.test.js

# E2E 测试（全部 skip — RED PHASE）
npx playwright test --grep "Story 14.4" --project=chromium

# 实施后激活（移除 test.skip）
# 然后运行:
npx vitest run tests/unit/AssemblyLine.test.js
npx playwright test --grep "Story 14.4" --project=chromium
```
