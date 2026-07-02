---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-04c-aggregate
  - step-05-validate-and-complete
lastStep: step-05-validate-and-complete
lastSaved: '2026-07-03'
adjustment_summary: |
  B3/B4组件已就位，vi.mock() stub 替换为真实 import
  组件接口按实际代码对齐（MetaInfo/WeightTable/BestHomoloTable/SubclusterPanel 无props）
  ReportObject.vue不存在，映射8改为store action验证
  E2E test移除不存在的support/fixtures导入，改为内联page.route()
  E2E SectionEvidence移除ViewSwitcher断言（evidence-grid直接渲染）
storyId: '18.A3'
storyKey: '18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾'
storyFile: '_bmad-output/implementation-artifacts/18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md'
generatedTestFiles:
  - frontend/tests/unit/cross-section-linkage.test.js
  - frontend/tests/e2e/report-page.spec.ts
inputDocuments:
  - path: _bmad-output/implementation-artifacts/18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md
    type: story
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/data-factories.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/component-tdd.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/test-healing-patterns.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/selector-resilience.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/test-levels-framework.md
    type: knowledge
  - path: .claude/skills/bmad-testarch-atdd/resources/knowledge/test-priorities-matrix.md
    type: knowledge
  - path: _bmad/tea/config.yaml
    type: config
---

# Step 2: Generation Mode — Output

## Mode Selection: AI Generation
- **Selected**: AI Generation
- **Reason**: Story 18.A3 focuses on store-driven cross-section linkage verification — 9 mapping scenarios are fully defined in the story ACs. Test scenarios are standard (store action call chains, component mounting, page rendering). No complex drag/drop/wizard UI interactions require live browser recording.
- **Recording skipped**: Not applicable — all linkage behaviors are store-driven (Pinia reactive propagation), testable at unit level

## Story Adjustment Applied (2026-07-03)

Story 18.A3 已更新（合并调整）：B3/B4 组件就位，Task 1 移除，i18n weight 覆盖 Bug 记录。

### 测试文件调整汇总

| 文件 | 调整内容 |
|------|---------|
| `cross-section-linkage.test.js` | ✅ 移除6个 `vi.mock()` stub 替换为真实 import（MetaInfo/WeightTable/BestHomoloTable/CandidateList/SubclusterPanel） |
| | ✅ 移除 ReportObject.vue stub（此组件不存在），映射8改为 store action 验证 |
| | ✅ 组件接口对齐实际代码：MetaInfo/WeightTable/BestHomoloTable/SubclusterPanel 均为无 props、读 store 直连 |
| | ✅ CandidateList props 对齐：`celltypes/colorMap/selected/side/weightsData/maxWeightVal` |
| | ✅ 保留全部 21 个 test.skip() （TDD RED 阶段合规） |
| `report-page.spec.ts` | ✅ 移除不存在的 `./support/fixtures` 和 `./support/helpers/result-page` 导入 |
| | ✅ Mock helpers 改为内联 page.route() 模式，统一 `mockAllReportPageApis` |
| | ✅ SectionEvidence 移除 ViewSwitcher 断言（使用 evidence-grid 直接渲染） |
| | ✅ CandidateList 选择器修正为 `data-testid="candidate-list"` |
| | ✅ auth 改为 localStorage token 注入 |
| | ✅ 保留全部 12 个 test.skip() （TDD RED 阶段合规） |

### 关键发现

1. **B3/B4 组件接口 vs 旧 stub 差异**：原有 stub 定义了错误的 props（如 MetaInfo 的 `taskDetail` prop 实际上不存在）
2. **ReportObject.vue 不存在**：映射8的实际实现方式是 store action 直连，无需独立组件
3. **E2E support 目录为空**：Playwright 测试的 fixture 目录从未创建，改内联 mock 是更可靠的方案
4. **SectionEvidence 架构变更**：旧 ResultPage 使用 ViewSwitcher（umap/graph/table 三态），新架构是 evidence-grid 同时渲染

### 风险更新

| 风险 | 状态 |
|------|------|
| ~~18.B3/B4 未完成~~ → 已解决 | ✅ 组件已存在 |
| EvidenceTable/GeneCelltypeGraph props 变化 | ✅ 已从实际组件代码确认 |
| E2E support 文件缺失 | ✅ 已改为内联 mock |
| i18n 命名空间 Bug | ⚠️ 仍存在（需 Task 4 优先修复） |
| ReportObject.vue 不存在 | ✅ 测试已适配 |

---

# Step 3: Test Strategy — Output

## 1. Acceptance Criteria → Test Scenarios Mapping

| AC | Test Scenario | Level | Priority |
|----|--------------|-------|----------|
| AC1 | SectionOverview 渲染 MetaInfo（代替占位div） | Component | P0 |
| AC1 | SectionCluster 渲染 WeightTable + BestHomoloTable（50:50 grid） | Component | P0 |
| AC1 | SectionEvidence 渲染 EvidenceTable + GeneCelltypeGraph（props绑定） | Component | P0 |
| AC1 | SectionSubcluster 渲染 CandidateList x2 + SubclusterPanel | Component | P0 |
| AC1 | MetaInfo 从 store 读取 taskDetail（不接收 props） | Unit | P1 |
| AC1 | 占位 `<div class="section-placeholder">` 和 `data-testid="*-slot"` 已删除 | Static | P1 |
| AC2 | FloatingPanel.vue 文件不存在 | Static | P0 |
| AC2 | 全项目无 `import.*FloatingPanel` 引用残留 | Static | P0 |
| AC3 | 映射1: WeightTable行点击 → `store.expandCelltype(celltype)` → EvidenceTable列聚拢 + Graph展开上游 + BestHomolo更新 | Unit | P0 |
| AC3 | 映射2: EvidenceTable celltype节点点击 → `store.expandCelltype(celltype)` → WeightTable高亮 + Graph展开 + BestHomolo更新 | Unit | P0 |
| AC3 | 映射3: GeneCelltypeGraph节点点击 → `store.expandCelltype` → WeightTable高亮 + EvidenceTable聚拢 + BestHomolo更新 | Unit | P0 |
| AC3 | 映射4: BestHomoloTable行点击 → `store.setHighlightPath({gene,homolo,celltype})` toggle → EvidenceTable + Graph路径高亮 | Unit | P0 |
| AC3 | 映射5: UMAP图例点击 → `store.setHighlight(celltype)` → SectionCluster UMAP + EvidenceTable节点高亮 | Unit | P0 |
| AC3 | 映射6: Cluster选择器切换 → `store.selectCluster(N)` → 全部Section刷新 | Unit | P0 |
| AC3 | 映射7: CurtainDrawer `<<cluster:N>>` → `store.selectCluster(N)` + `store.setHighlight(celltype)` | Unit | P0 |
| AC3 | 映射8: 报告对象点击 → `store.setHighlight(celltype)` → CurtainDrawer命令芯片更新 → `userBrokeFocus=true` | Unit | P0 |
| AC3 | 映射9: `store.setAgentFocus(target)` → UMAP聚焦 → `userBrokeFocus=false` | Unit | P0 |
| AC3 | 静默联动: 联动仅共享状态变更，不自动滚动 | Unit | P1 |
| AC3 | Toggle行为: 同一celltype/行 → 折叠(null)；不同 → 切换 | Unit | P1 |
| AC4 | `<<cluster:N>>` 标记解析 → umapData推断celltype → selectCluster + setHighlight | Unit | P1 |
| AC4 | CurtainDrawer 输入/发送/watcher 在ReportPage挂载时正常工作 | Component | P1 |
| AC5 | ResultPage.vue 文件不存在 | Static | P0 |
| AC5 | 路由文件已指向 ReportPage（18.A2已变更确认） | Static | P0 |
| AC5 | 全项目 `grep -rn "ResultPage"` 无运行时引用残留 | Static | P0 |
| AC5 | `store.currentView` 已删除或确认无运行时引用 | Static | P1 |
| AC6 | ReportPage 渲染 ReportHeader（含正确props绑定） | Component | P0 |
| AC6 | ReportPage 渲染 CurtainDrawer（position: fixed，不影响网格） | Component | P0 |
| AC6 | refs绑定正确（umapCanvasRef/clusterUmapCanvasRef/graphSvgRef/tableSvgRef） | Component | P0 |
| AC6 | ReportHeader 导出功能通过refs正常工作 | Component | P1 |
| AC7 | `report` 命名空间已合并（无重复key互相覆盖） | Unit | P1 |
| AC7 | 18个新增i18n key在两个locale中同步存在且值正确 | Unit | P1 |
| AC8 | cross-section-linkage.test.js 新建，至少12个用例 | Unit | P0 |
| AC8 | AC8指定12个用例全部在测试文件中实现 | Unit | P0 |
| AC9 | E2E: 报告页渲染4个Section + ReportHeader + CurtainDrawer | E2E | P0 |
| AC9 | E2E: SectionOverview 显示 UMAP + MetaInfo | E2E | P0 |
| AC9 | E2E: SectionCluster 显示 cluster UMAP + WeightTable + BestHomoloTable | E2E | P0 |
| AC9 | E2E: SectionEvidence 显示 EvidenceTable + GeneCelltypeGraph | E2E | P0 |
| AC9 | E2E: SectionSubcluster 显示 CandidateList + SubclusterPanel | E2E | P0 |
| AC9 | E2E: Cluster选择器切换 → 所有Section联动更新 | E2E | P0 |
| AC9 | E2E: CurtainDrawer 输入框 → 发送 → mock流式渲染 | E2E | P1 |
| AC9 | E2E: 导出UMAP SVG触发下载（不报错） | E2E | P1 |
| AC9 | E2E: FloatingPanel不存在 / 返回按钮导航至`/try` | E2E | P1 |
| AC9 | E2E: 核心渲染 + cluster切换标记 `@smoke` | E2E | P1 |
| AC10 | `npm run lint` 通过 | Build | P0 |
| AC10 | `npm run build` 通过 | Build | P0 |
| AC10 | 所有旧测试通过（无预存失败增加） | Build | P0 |
| AC10 | `grep ResultPage` 无新引用 | Static | P1 |

## 2. Test Level Selection

| Level | Count | Rationale |
|-------|-------|-----------|
| **Unit** | 18+ | Store action 调用链验证（mock store + mock axios），联动逻辑验证，i18n key验证。使用 `setActivePinia(createPinia())` + `vi.mock()` |
| **Component** | 8+ | Section组件挂载真实组件验证（`@vue/test-utils` + `mountWithI18n`），props/events绑定正确性 |
| **Static** | 7+ | 文件删除验证（FloatingPanel/ResultPage）、引用清理验证、`store.currentView` 死状态检查 |
| **E2E** | 10+ | Playwright 全流程：页面渲染、4个Section内容验证、联动交互、导出功能 |
| **Build** | 3+ | lint + build + 旧测试回归 |

## 3. Priority Summary

- **P0** (Must Test, 25+): Section组件挂载、9种联动映射、ReportPage集成、12个单元测试、E2E核心流程、lint/build/回归
- **P1** (Should Test, 12+): MetaInfo store读取、占位删除确认、toggle行为、CurtainDrawer联动、refs导出、i18n命名空间、@smoke标记
- **P2** (Nice to Test, 5+): 文件系统验证、边缘用例

## 4. Red Phase Requirement

All tests must **fail before implementation** (TDD red phase):
- **Unit tests**: mock store actions，验证空store下默认行为；未实现前action不改变state → 断言失败
- **Component tests**: Section组件尚无真实子组件 → 占位slot仍在渲染 → `findComponent(MetaInfo)` 等断言失败
- **E2E tests**: ReportPage尚未集成新组件 → 运行时缺少功能 → 测试失败
- **Static tests**: FloatingPanel.vue 和 ResultPage.vue 尚未删除 → 文件存在断言失败

---

# Step 4C: Aggregation — Output

## TDD Red Phase Validation

✅ **TDD Red Phase Validation: PASS**
- All tests use `test.skip()` / `describe.skip()`
- All tests assert expected behavior (not placeholders)
- All tests marked as expected_to_fail before implementation

## Subagent Outputs

### Worker A: Unit Tests (Cross-Section Linkage)
- **File**: `frontend/tests/unit/cross-section-linkage.test.js`
- **21 test cases** across 4 `describe.skip()` groups:
  - AC1: Section Component Mounting (5 tests)
  - AC3: 9 Linkage Mappings + toggle + silent (11 tests)
  - AC5: ResultPage Cleanup (3 tests)
  - AC7: i18n Merge (2 tests)
- **Patterns**: `vi.mock()` stubs for non-existent B3/B4 components, `mountWithI18n` for component mounting, store action call chain verification via `vi.fn()`

### Worker B: E2E Tests (ReportPage)
- **File**: `frontend/tests/e2e/report-page.spec.ts`
- **12 test cases** across 12 scenarios (all `test.skip()`):
  - @smoke @p0: Core rendering (4 Sections + ReportHeader + CurtainDrawer)
  - @smoke @p0: SectionOverview UMAP + MetaInfo
  - @p0: SectionCluster (cluster UMAP + WeightTable + BestHomoloTable)
  - @p0: SectionEvidence (EvidenceTable + GeneCelltypeGraph)
  - @p0: SectionSubcluster (CandidateList + SubclusterPanel)
  - @smoke @p0: Cluster selector switch → linkage update
  - @p1: CurtainDrawer input → send → mock streaming
  - @p1: Export UMAP SVG download
  - @p1: No FloatingPanel + back button → /try
  - @p1: Route alias /report/:taskId
  - @p1: Error state for incomplete task
  - @p1: Empty cluster data graceful handling

## Performance Report

- **Execution Mode**: SUBAGENT (parallel)
- **Worker A**: ~7.8 minutes
- **Worker B**: ~5.4 minutes
- **Parallel gain**: ~45% faster than sequential

## Generated Files

✅ `frontend/tests/unit/cross-section-linkage.test.js` — 21 tests (RED PHASE)
✅ `frontend/tests/e2e/report-page.spec.ts` — 12 tests (RED PHASE)

## Coverage Summary

| AC | Coverage | File | Tests |
|----|----------|------|-------|
| AC1 (Section Mounting) | ✅ | cross-section-linkage.test.js | 5 |
| AC2 (FloatingPanel delete) | ✅ | cross-section-linkage.test.js + static verify | 3 |
| AC3 (9 Linkage Mappings) | ✅ | cross-section-linkage.test.js | 11 |
| AC4 (CurtainDrawer integration) | ✅ | cross-section-linkage.test.js + e2e | 2 |
| AC5 (ResultPage delete) | ✅ | cross-section-linkage.test.js + static verify | 3 |
| AC6 (ReportPage integration) | ✅ | e2e/report-page.spec.ts | 4 |
| AC7 (i18n merge) | ✅ | cross-section-linkage.test.js | 2 |
| AC8 (≥12 unit tests) | ✅ | cross-section-linkage.test.js | **21** > 12 ✓ |
| AC9 (E2E tests) | ✅ | report-page.spec.ts | 12 (10 specified + 2 extra) |
| AC10 (No regression) | — | (build verification) | — |

---

# Step 5: Validate & Complete — Completion Summary

## ATDD Checklist: Story 18.A3 — Complete

### Red Phase Summary

| Item | Status |
|------|--------|
| Story file | `_bmad-output/implementation-artifacts/18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md` |
| ATDD Checklist | `_bmad-output/test-artifacts/atdd-checklist-18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md` |
| Unit Tests (Linkage) | ✅ `frontend/tests/unit/cross-section-linkage.test.js` (21 tests, all `test.skip()/describe.skip()`) |
| E2E Tests | ✅ `frontend/tests/e2e/report-page.spec.ts` (12 tests, all `test.skip()`) |
| Execution Mode | DIRECT EDIT (aligned to actual code state after B3/B4 merge) |
| Adjustment Date | 2026-07-03 |
| TDD Phase | **RED** 🔴 — All tests marked as skipped scaffolds |

### Validation Results (Adjusted 2026-07-03)

| Check | Status |
|-------|--------|
| Story has clear testable ACs (10 criteria) | ✅ |
| Unit test: `cross-section-linkage.test.js` — 21 tests RED phase | ✅ all `test.skip()` |
| E2E test: `report-page.spec.ts` — 12 tests RED phase | ✅ all `test.skip()` |
| B3/B4 vi.mock() stubs → real imports | ✅ **Adjusted** |
| Component interfaces aligned with actual code | ✅ **Adjusted** |
| ReportObject references removed (component DNE) | ✅ **Adjusted** |
| E2E support imports fixed (inline page.route) | ✅ **Adjusted** |
| SectionEvidence ViewSwitcher → evidence-grid | ✅ **Adjusted** |
| No placeholder assertions (`expect(true).toBe(true)`) | ✅ |
| ATDD checklist frontmatter captures all metadata | ✅ |
| TDD Phase | **RED** 🔴 |

### Key Adjustments Applied (2026-07-03)

1. **vi.mock() → real imports**: B3/B4 components now exist on disk. All 6 stubs removed, replaced with direct imports. Component interfaces confirmed from source code (MetaInfo/WeightTable/BestHomoloTable/SubclusterPanel read store directly, no props).

2. **ReportObject.vue removed**: Component does not exist. Mapping 8 test changed to store action call chain verification (`handleHighlightChange → setHighlight → breakAgentFocus`).

3. **E2E support files fixed**: `./support/fixtures` and `./support/helpers/result-page` never existed. Replaced with inline `mockAllReportPageApis()` using Playwright's native `page.route()`.

4. **SectionEvidence architecture**: Old ViewSwitcher (umap/graph/table toggle) replaced with `evidence-grid` (simultaneous left/right). E2E tests updated accordingly.

### Key Files Generated / Adjusted

```
frontend/tests/unit/cross-section-linkage.test.js    ← 21 个单元测试 (RED PHASE, 已调整) — AC1/AC3/AC5/AC7
frontend/tests/e2e/report-page.spec.ts               ← 12 个 E2E 测试 (RED PHASE, 已调整) — AC9
_bmad-output/test-artifacts/atdd-checklist-18-A3...   ← 验收测试检查清单 (已更新)
```

### B3/B4 组件状态 (合并后已就位) ✅
| 组件 | 位置 | 接口 |
|------|------|------|
| MetaInfo | `report/MetaInfo.vue` | 无 props，读 store.taskDetail |
| WeightTable | `report/WeightTable.vue` | 无 props，读 store.weightsData |
| BestHomoloTable | `report/BestHomoloTable.vue` | 无 props，读 store.graphUpstreamCelltype |
| SubclusterPanel | `report/SubclusterPanel.vue` | 无 props，读 store，emit saved |
| CandidateList | `report/CandidateList.vue` | Props: celltypes, colorMap, selected, side, weightsData, maxWeightVal |

### Key Risks / Assumptions
1. **i18n 合并 Bug 修复优先** ⚠️: i18n 测试依赖于 `report` 命名空间的合并修复。`report.weight` 对象被覆盖 x2（`initWeight`/`empty` 等 key 运行时 undefined）。**实施时建议 Task 4 (i18n) 最先处理**
2. **Section 组件尚未更新**: SectionOverview/Cluster/Evidence/Subcluster 仍使用占位 slot。这是 RED 阶段的预期行为，GREEN 阶段通过 `test.skip()` 移除验证
3. **FloatingPanel/ResultPage 尚未删除**: AC2/AC5 的静态验证测试在文件删除前将正确失败
4. **EvidenceTable/GeneCelltypeGraph props 绑定**: 迁移自旧 ResultPage.vue，需精确复制 prop 绑定

### Next Steps
1. **实施 Story**: 按 Task 4→1→2→3→5→6→7 顺序（i18n 合并优先，再组件挂载，再删除旧文件，再测试）
2. **GREEN 阶段**: 移除 `test.skip()` 开始验证
3. **验证**: `npm test` 确认已激活的测试全部通过
4. **推荐后续工作流**: `bmad-dev-story` → 实施后运行 `bmad-testarch-automate`

## Mode Selection: AI Generation
- **Selected**: AI Generation
- **Reason**: Story 18.A3 focuses on store-driven cross-section linkage verification — 9 mapping scenarios are fully defined in the story ACs. Test scenarios are standard (store action call chains, component mounting, page rendering). No complex drag/drop/wizard UI interactions require live browser recording.
- **Recording skipped**: Not applicable — all linkage behaviors are store-driven (Pinia reactive propagation), testable at unit level

## Stack Detection
- **Detected stack**: `fullstack` (Vue 3 + FastAPI)
- **Test framework**: Vitest (unit) + Playwright (E2E)
- **Config**: test_stack_type=auto→fullstack, tea_use_playwright_utils=true, tea_use_pactjs_utils=false, tea_browser_automation=auto

## Prerequisites
- ✅ Story 18.A3 approved with clear ACs (10 acceptance criteria)
- ✅ Vitest config found: `frontend/vitest.config.js` (happy-dom, 30s timeout)
- ✅ Playwright config found: `frontend/playwright.config.ts`
- ✅ Development environment available
- ✅ 49+ existing unit tests in `frontend/tests/unit/`
- ✅ Test helper `mountWithI18n.js` available (includes Pinia + i18n plugins)

## Story Context
- **Title**: Story 18.A3: 跨 Section 联动验证（9 种映射）+ ResultPage 收尾
- **Status**: ready-for-dev
- **Epic 18** (R4 集成验证轮)
- **Track**: A（Store+Page+联动）— 集成验证轮
- **Key files**:
  - UPDATE: `frontend/src/components/report/SectionOverview.vue` (右栏 MetaInfo 挂载)
  - UPDATE: `frontend/src/components/report/SectionCluster.vue` (右栏 WeightTable + BestHomoloTable 挂载)
  - UPDATE: `frontend/src/components/report/SectionEvidence.vue` (EvidenceTable + GeneCelltypeGraph 挂载)
  - UPDATE: `frontend/src/components/report/SectionSubcluster.vue` (CandidateList x2 + SubclusterPanel 挂载)
  - UPDATE: `frontend/src/views/ReportPage.vue` (添加 ReportHeader + CurtainDrawer + refs)
  - DELETE: `frontend/src/components/result/FloatingPanel.vue`
  - DELETE: `frontend/src/views/ResultPage.vue`
  - UPDATE: `frontend/src/i18n/locales/en-US.js` (合并 report 命名空间 + 新增 keys)
  - UPDATE: `frontend/src/i18n/locales/zh-CN.js` (合并 report 命名空间 + 新增 keys)
  - NEW: `frontend/tests/unit/cross-section-linkage.test.js` (12 个联动测试用例)
  - NEW: `frontend/tests/e2e/report-page.spec.ts` (E2E 报告页测试)
  - B3/B4 组件（MetaInfo/WeightTable/BestHomoloTable/SubclusterPanel/CandidateList）✅ 已就位（合并后）

## Acceptance Criteria Summary
1. **AC1** — Section 组件挂载（MetaInfo/WeightTable/BestHomoloTable/CandidateList/SubclusterPanel/EvidenceTable/GeneCelltypeGraph）
2. **AC2** — FloatingPanel.vue 完全删除 + 所有 import 清理
3. **AC3** — 9 种跨 Section 联动映射验证（store 驱动、静默联动、toggle 行为）
4. **AC4** — CurtainDrawer 联动集成（<<cluster:N>> 标记解析 → selectCluster + setHighlight）
5. **AC5** — ResultPage.vue 完全删除 + 全项目引用清理
6. **AC6** — ReportPage.vue 集成（ReportHeader + CurtainDrawer + refs 导出）
7. **AC7** — i18n 命名空间合并修复 + 新增 keys（18 个 key）
8. **AC8** — 单元测试：cross-section-linkage.test.js（12+ 用例）
9. **AC9** — E2E 测试：report-page.spec.ts（@smoke 标记，8+ 流程）
10. **AC10** — 无回归（lint + build + 旧测试全部通过）

## 9 种联动映射
| # | 操作源 | Store Action | 联动效果 |
|---|--------|-------------|---------|
| 1 | WeightTable 行点击 | `expandCelltype(celltype)` | EvidenceTable 列聚拢 + GeneCelltypeGraph 展开上游 + BestHomoloTable 更新 |
| 2 | EvidenceTable celltype 节点点击 | `expandCelltype(celltype)` | WeightTable 展开行高亮 + GeneCelltypeGraph 展开上游 + BestHomoloTable 更新 |
| 3 | GeneCelltypeGraph 节点点击 | `handleGraphNodeClick`/`expandCelltype` | WeightTable 展开行高亮 + EvidenceTable 列聚拢 + BestHomoloTable 更新 |
| 4 | BestHomoloTable 行点击 | `setHighlightPath({gene, homolo, celltype})` | EvidenceTable 路径高亮 + GeneCelltypeGraph 路径高亮（toggle） |
| 5 | UMAP 图例点击 | `setHighlight(celltype)` | SectionCluster UMAP 同步高亮 + EvidenceTable 节点高亮 |
| 6 | Cluster 选择器切换 | `selectCluster(N)` | 全部 Section 刷新（UMAP/WeightTable/Graph/Evidence/BestHomolo） |
| 7 | CurtainDrawer `<<cluster:N>>` 标记 | `selectCluster(N)` + `setHighlight(celltype)` | 报告全部 Section 同步高亮 |
| 8 | 报告对象点击 → CurtainDrawer 命令芯片 | `setHighlight(celltype)` | CurtainDrawer 命令芯片更新 → userBrokeFocus=true |
| 9 | `store.setAgentFocus(target)` | Agent 聚焦 | UMAP 聚焦 → userBrokeFocus=false |

## Knowledge Fragments
- Core: test-quality, data-factories, component-tdd, test-healing-patterns, selector-resilience, test-levels-framework, test-priorities-matrix
