---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04c-aggregate'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-07-02'
storyId: '18.C3'
storyKey: '18-C3-AssemblyLine-6-站重构-i18n'
storyFile: '_bmad-output/implementation-artifacts/18-C3-AssemblyLine-7-站-→-6-站重构-+-i18n-keys-全量准备.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-18-C3-AssemblyLine-6-站重构-i18n.md'
generatedTestFiles:
  - 'frontend/tests/unit/AssemblyLine-18-C3-red-scaffold.test.js'
inputDocuments:
  - '_bmad-output/implementation-artifacts/18-C3-AssemblyLine-7-站-→-6-站重构-+-i18n-keys-全量准备.md'
  - '_bmad-output/implementation-artifacts/sprint-status.yaml'
  - 'frontend/tests/unit/AssemblyLine.test.js'
  - 'frontend/vitest.config.js'
  - 'frontend/tests/unit/_helpers/mountWithI18n.js'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/component-tdd.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-healing-patterns.md'
  - '_bmad/tea/config.yaml'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/selector-resilience.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-levels-framework.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-priorities-matrix.md'
---

# Step 1: Preflight & Context Loading

## Stack Detection
- **detected_stack**: fullstack
- **test_stack_type**: auto

## Prerequisites
- ✅ Story 18.C3 approved with 6 clear acceptance criteria
- ✅ Playwright config: `frontend/playwright.config.ts`
- ✅ Vitest config: `frontend/vitest.config.js`
- ✅ Dev environment available

## Story Context
- **Story ID**: 18.C3
- **Status**: ready-for-dev
- **Epic**: Epic 18 — 前端结果页重构
- **Scope**: 纯前端（AssemblyLine 7→6 站重构 + i18n keys 全量准备 + 重复 report key 修复）
- **影响文件**:
  1. `frontend/src/components/common/AssemblyLine.vue` — UPDATE (7→6 站重构)
  2. `frontend/src/i18n/locales/en-US.js` — UPDATE (合并 report key + 新增 keys)
  3. `frontend/src/i18n/locales/zh-CN.js` — UPDATE (合并 report key + 新增 keys)
  4. `frontend/tests/unit/AssemblyLine.test.js` — UPDATE (6 站适配 + i18n key 测试)

## TEA Config Flags
- tea_use_playwright_utils: true
- tea_use_pactjs_utils: false
- tea_pact_mcp: none
- tea_browser_automation: auto
- test_stack_type: auto → fullstack

# Step 2: Generation Mode Selection

## Mode: AI Generation
- ✅ ACs 清晰明确
- ✅ 标准测试更新场景（不存在复杂 UI 交互需录制）
- ✅ 现有测试文件可直接基于 story AC 生成红阶段验收测试

---
# Step 4C: Aggregation

## TDD Red Phase Validation

✅ **TDD RED PHASE: All tests use test.skip()**
✅ All tests assert expected behavior (not placeholders)
✅ All tests marked as expected_to_fail

## Generated Test File

- **Unit/Component**: `frontend/tests/unit/AssemblyLine-18-C3-red-scaffold.test.js` (47 tests, all with test.skip())

## Fixture Needs

- mountWithI18n (already exists at `frontend/tests/unit/_helpers/mountWithI18n.js`) — no new fixtures needed

## Summary Statistics

| Metric | Value |
|--------|-------|
| TDD Phase | RED |
| Total Tests | 47 (all skipped) |
| P0 | 30 |
| P1 | 15 |
| P2 | 2 |
| Expected to fail | ✅ Yes |
| Fixtures created | 0 (existing reused) |
| Execution Mode | sequential |

## Acceptance Criteria Coverage

- ✅ AC1: AssemblyLine 重构为 6 站（STATIONS/STATION_KEYS/STATION_ICONS 7→6）
- ✅ AC2: 状态映射正确（getCurrentStep 索引偏移 -1）
- ✅ AC3: 组件渲染 6 站 + Done 站（data-testid 6 个）
- ✅ AC4: i18n keys 全量新增（assembly.steps.*, report.*, curtain.*）
- ✅ AC5: i18n 重复 report key 修复（合并为单一对象）
- ✅ AC6: 单元测试更新（全部 6 站索引适配 + i18n key 完整性测试）

## 实现指引

1. **Task 1 (AssemblyLine 6 站重构)**: 修改 `AssemblyLine.vue` 后，删除 `AssemblyLine-18-C3-red-scaffold.test.js` 中的 `test.skip()` 来激活纯函数测试
2. **Task 2 (i18n keys)**: 修改 `en-US.js` 和 `zh-CN.js` 后，激活 i18n key 完整性测试
3. **Task 3 (单元测试更新)**: 将 scaffolds 合并到 `AssemblyLine.test.js`，替换现有 7 站测试
4. **Task 4 (验证)**: `npm test` 全部通过后删除 scaffold 文件

---
# Step 3: Test Strategy

## AC → 测试场景映射

### AC1-AC3: AssemblyLine 6 站重构（组件 + 纯函数）

| # | 测试场景 | 级别 | 优先级 | 红阶段验证点 |
|---|---------|------|--------|-------------|
| T1 | STATIONS 数组长度为 6 | Unit | P0 | `expect(STATIONS).toHaveLength(6)` |
| T2 | STATION_KEYS 顺序正确（不含 get_markers） | Unit | P0 | `expect(STATION_KEYS).toEqual([...6项])` |
| T3 | STATION_ICONS 索引对齐 | Unit | P1 | `expect(STATION_ICONS[1]).toBe('⚖️')` |
| T4 | getCurrentStep('init') → 0 | Unit | P0 | 当前 0 → 保持 0 |
| T5 | getCurrentStep('get_gene_weight') → 1 | Unit | P0 | **RED**: 当前返回 2，期望 1 |
| T6 | getCurrentStep('mapping') → 2 | Unit | P0 | **RED**: 当前返回 3，期望 2 |
| T7 | getCurrentStep('get_topk_gene') → 3 | Unit | P0 | **RED**: 当前返回 4，期望 3 |
| T8 | getCurrentStep('cell_annotation') → 4 | Unit | P0 | **RED**: 当前返回 5，期望 4 |
| T9 | getCurrentStep('saving') → 5 | Unit | P0 | **RED**: 当前返回 6，期望 5 |
| T10 | getCurrentStep(null) → null | Unit | P0 | 保持 null |
| T11 | getCurrentStep(finished) → null | Unit | P0 | 保持 null |
| T12 | getCurrentStep(queued/failed/timeout) → null | Unit | P0 | 保持 null |
| T13 | getCurrentStep(running, null/undefined/'') → 0 | Unit | P0 | 保持 0 |
| T14 | getStationClass/finished → 全部 finished | Unit | P0 | **RED**: 6 站全部 finished |
| T15 | getStationClass step 0 → station 0 running, 1-5 pending | Unit | P0 | 索引调整 |
| T16 | getStationClass step 5 → 0-4 finished, 5 running | Unit | P0 | **RED**: 索引 6 → 5 |
| T17 | getStationIcon 索引 0 → 🔬 | Unit | P1 | 保持 🔬 |
| T18 | getStationIcon 索引 1 → ⚖️ | Unit | P1 | **RED**: 当前 🧬，期望 ⚖️ |
| T19 | getStationIcon 索引 5 → 💾 | Unit | P1 | **RED**: 当前索引 6 |
| T20 | isStationFinished 对 raning step=1 → idx 0 finished | Unit | P0 | 索引调整 |
| T21 | isRunningStatus 不含 'get_markers' | Unit | P0 | isRunningStatus 数组删除 get_markers |
| T22 | 组件渲染 6 station + 1 Done | Component | P0 | **RED**: 当前 7 个 station, 期望 6 |
| T23 | 组件运行中 highloght（running=blue） | Component | P0 | 索引调整 |
| T24 | 组件 finished 标记（green） | Component | P0 | 索引调整 |
| T25 | 组件 pending 标记（gray） | Component | P0 | 索引调整 |
| T26 | 空状态显示（taskStatus=null） | Component | P0 | 保持 |
| T27 | stepName prop 正确索引 | Component | P0 | **RED**: mapping → 索引 2 而非 3 |
| T28 | 组件响应式更新 stepName | Component | P1 | **RED**: saving → 索引 5 而非 6 |
| T29 | 工位名称使用 i18n 引用 | Component | P1 | `station.text()` 不含硬编码 label |
| T30 | queued 状态全部 pending | Component | P1 | 保持 |

### AC4-AC5: i18n keys 全量准备 + 重复 key 修复

| # | 测试场景 | 级别 | 优先级 | 红阶段验证点 |
|---|---------|------|--------|-------------|
| T31 | `assembly.steps.*` 6 key 存在于 en-US | Unit | P0 | enUS.assembly.steps.init → 'Init' |
| T32 | `assembly.steps.*` 6 key 存在于 zh-CN | Unit | P0 | zhCN.assembly.steps.init → '初始化' |
| T33 | `report.meta.*` 全量 key 存在于 en-US | Unit | P0 | enUS.report.meta.organ → 'Organ:' |
| T34 | `report.meta.*` 全量 key 存在于 zh-CN | Unit | P0 | zhCN.report.meta.organ → '组织：' |
| T35 | `report.weight.*` 全量 key 存在于 en-US | Unit | P0 | enUS.report.weight.title → 'Weight Table' |
| T36 | `report.weight.*` 全量 key 存在于 zh-CN | Unit | P0 | zhCN.report.weight.title → '权重表' |
| T37 | `report.bestHomolo.*` 全量 key 存在于 en-US | Unit | P1 | enUS.report.bestHomolo.gene → 'Gene' |
| T38 | `report.bestHomolo.*` 全量 key 存在于 zh-CN | Unit | P1 | zhCN.report.bestHomolo.gene → '基因' |
| T39 | `report.subcluster.*` 全量 key 存在于 en-US | Unit | P1 | enUS.report.subcluster.title → 'Subcluster' |
| T40 | `report.subcluster.*` 全量 key 存在于 zh-CN | Unit | P1 | zhCN.report.subcluster.title → '细分' |
| T41 | `report.candidate.*` 全量 key 存在于 en-US | Unit | P1 | enUS.report.candidate.side1 → 'Cell Type 1' |
| T42 | `report.candidate.*` 全量 key 存在于 zh-CN | Unit | P1 | zhCN.report.candidate.side1 → '细胞类型 1' |
| T43 | `curtain.*` 全量 key 存在于 en-US | Unit | P1 | enUS.curtain.placeholder → 'Ask Agent...' |
| T44 | `curtain.*` 全量 key 存在于 zh-CN | Unit | P1 | zhCN.curtain.placeholder → '向 Agent 提问...' |
| T45 | `report` 对象合并后无重复 key 冲突 | Unit | P0 | `report.meta` 下同时有 title + organ + species 等 |
| T46 | `report.section.meta.title` 存在（Section placeholder） | Unit | P1 | enUS.report.section.meta.title → 'Meta Information' |
| T47 | `assembly.emptyHint` 兼容性保留 | Unit | P2 | enUS.assembly.emptyHint 不变 |

### AC6: 回归测试验证

| # | 测试场景 | 级别 | 优先级 | 红阶段验证点 |
|---|---------|------|--------|-------------|
| T48 | C1 CurtainDrawer 24 测试无回归 | Unit | P0 | 现有测试全部通过 |
| T49 | C2 useChatStream 8 测试无回归 | Unit | P0 | 现有测试全部通过 |
| T50 | 无 test.skip() 残留 | Unit | P2 | 不要跳过 |

## 测试级别分配

| 级别 | 覆盖范围 | 框架 | 用例数 |
|------|---------|------|--------|
| **Unit** | 纯函数 / locale 结构 | Vitest + happy-dom | ~40 用例 |
| **Component** | Vue 渲染 | @vue/test-utils + mountWithI18n | ~12 用例 |

## 优先级分布

- **P0** (28 用例): getCurrentStep/STATIONS/核心渲染/i18n 存在性/回归
- **P1** (18 用例): STATION_ICONS/高级 namespace/stepName 响应/空态
- **P2** (4 用例): edge cases/test.skip 清理

## 红阶段确认

当前 AssemblyLine.test.js 基于 7 站结构，所有以下测试在实现前应为 **RED**:
- `getCurrentStep('get_gene_weight')` → 当前 2，期望 1
- `getCurrentStep('saving')` → 当前 6，期望 5
- `STATIONS.toHaveLength(7)` → 期望 6
- `renders 7 workstation elements` → 期望 6
- `stations[3].text() → 'Mapping'` → 期望 stations[2]
- 所有 i18n key 完整性测试 → 当前 locale 文件中不存在这些 key

