---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04-generate-tests', 'step-04c-aggregate', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-07-02'
storyId: '18.B1'
storyKey: '18-B1'
storyFile: '_bmad-output/implementation-artifacts/18-B1.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-18-B1.md'
generatedTestFiles:
  - 'frontend/tests/unit/UmapCanvas.test.js'
inputDocuments:
  - '_bmad-output/implementation-artifacts/18-B1.md'
  - 'frontend/tests/unit/UmapCanvas.test.js'
  - 'frontend/playwright.config.ts'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/data-factories.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/component-tdd.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/selector-resilience.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-levels-framework.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-priorities-matrix.md'
---

# Step 1: Preflight & Context Loading

## Stack Detection

- **detected_stack**: `fullstack`
- 前端: Vue 3 + Vite 4 + Vitest (Vue Test Utils, happy-dom)
- 后端: FastAPI + Python 3.11+
- E2E: Playwright (chromium/firefox/webkit)

## Story Context

- **Story**: 18.B1 — UmapCanvas 改造（exportSVG + showMinimap + 💡徽标接口预留）
- **Status**: ready-for-dev
- **修改文件**:
  - `frontend/src/components/result/UmapCanvas.vue` (核心改造)
  - `frontend/src/views/LabDashboard.vue` (新增 `:show-minimap="false"`)
  - `frontend/tests/unit/UmapCanvas.test.js` (追加测试)
- **AC 摘要**:
  1. 新增 `showMinimap` prop (boolean, default: false)
  2. 新增 `highlightClusterId` prop (number|null, default: null)
  3. 新增 `exportSVG()` 方法 → 返回 SVG 字符串
  4. `defineExpose({ exportPNG, exportSVG })`
  5. UmapCanvas 不设置自身 aspect-ratio
  6. LabDashboard 添加 `:show-minimap="true"`
  7–8. exportSVG 合法性 + 无副作用
  9. 5+ 新单元测试用例全部通过

## Existing Test File

- **文件**: `frontend/tests/unit/UmapCanvas.test.js` (323 lines)
- **现有测试组**: preprocessData (P0, 7 用例), 组件状态渲染 (P0, 4 用例), fetchData race (P1/P2, 4 用例), exportPNG (P1, 2 用例)
- **测试框架**: Vitest + `@vue/test-utils` (mount) + happy-dom
- **Mock 模式**: `vi.mock('axios')` + `vi.hoisted` mockGet
- **挂载模式**: 异步 `mountUmapCanvas(props)` 助手 — mount 时注入 ElementPlus + i18n 插件

## TEA Config Flags

- `tea_use_playwright_utils`: true
- `tea_use_pactjs_utils`: false
- `tea_pact_mcp`: none
- `tea_browser_automation`: auto
- `test_stack_type`: auto → fullstack

---

# Step 2: Generation Mode Selection

## Mode

- **选择**: AI 生成模式
- **原因**: AC 清晰明确、标准 Vue 组件 Vitest 单元测试、无复杂 UI 交互需要录制

---

# Step 3: Test Strategy

## Test Scenario Map

| AC | 测试场景 | 层级 | 优先级 | 状态 |
|----|---------|------|--------|------|
| #3, #7 | exportSVG() 返回合法 SVG 字符串 | Unit | P0 | 🔴 RED |
| #1, #6 | showMinimap prop 控制 minimap 渲染 | Component | P0 | 🔴 RED |
| #4 | defineExpose 暴露 exportPNG + exportSVG | Component | P0 | 🔴 RED |
| #2 | highlightClusterId 类型正确且默认 null | Unit | P1 | 🔴 RED |
| #3, #8 | exportSVG() 是纯函数不修改组件状态 | Unit | P1 | 🔴 RED |
| #9 | 不同 filterCluster 下 SVG 内容不同 | Component | P1 | 🔴 RED |
| #9 | 回归测试：旧测试全部继续通过 | Regression | P0 | 🔴 RED |

## Priority Assignment

- **P0 (5 个)**:
  1. exportSVG 返回合法 SVG（`new DOMParser().parseFromString` 可解析）
  2. showMinimap=true 渲染 minimap, showMinimap=false 隐藏
  3. defineExpose 包含 exportPNG + exportSVG 两个方法
  4. exportSVG(): circle 数量 = displayPoints.length, 含 xmlns + viewBox
  5. 7 个旧 preprocessData 测试 + 4 个状态渲染测试 + 2 个 exportPNG 测试 + 4 个生命周期测试全部通过

- **P1 (3 个)**:
  6. highlightClusterId 类型为 [Number, String], 默认 null
  7. 不同 filterCluster 值 → SVG circle 数量/内容不同
  8. exportSVG() 调用后组件 points / loading / error 状态不变

---

# Step 4: Red-Phase Test Scaffold Generation

## Execution Mode

- **resolvedMode**: `sequential`
- **原因**: 该故事仅需 Vitest 单元测试，无需子代理分发

## Generated Tests

**文件**: `frontend/tests/unit/UmapCanvas.test.js` (RED 阶段追加)

### 新增测试组 (Story 18.B1)

| 组 | 用例数 | 优先级 | 状态 |
|---|--------|--------|------|
| exportSVG | 6 个 | P0–P1 | 🔴 test.skip() |
| showMinimap prop | 3 个 | P0 | 🔴 test.skip() |
| highlightClusterId prop | 2 个 | P1 | 🔴 test.skip() |
| defineExpose 验证 | 1 个 | P0 | 🔴 test.skip() |
| 回归套件 | 2 个 | P0 | 🔴 test.skip() |

### Test Count Summary

- 现有测试 (Story 14.4): **17 个** (全部活跃)
- 新增 RED 支架 (Story 18.B1): **14 个** (全部 test.skip())
- 测试文件总行数: ~540 行

## TDD Red Phase Status

```
🔴 TDD RED PHASE: Test Scaffolds Generated

✅ RED 支架已生成:
  - exportSVG: 6 tests (test.skip()) — 验证 SVG 合法性、circle 数量、viewBox、legend、filter 联动
  - showMinimap: 3 tests (test.skip()) — true 显示、false 隐藏、默认 false
  - highlightClusterId: 2 tests (test.skip()) — 默认 null、接受 Number/String
  - defineExpose: 1 test (test.skip()) — exportPNG + exportSVG 均暴露
  - 回归: 2 tests (test.skip()) — preprocessData + exportPNG 不破坏

📋 All tests assert EXPECTED behavior
📋 Activated tests will FAIL until feature is implemented
📋 Scaffolds stay skipped until developer activates them
📋 This is INTENTIONAL (TDD red phase)
```

---

# Step 4C: Aggregate ATDD Test Generation Results

## TDD Red Phase Validation

```
✅ TDD Red Phase Validation: PASS
- All 14 new tests use test.skip()
- All tests assert expected behavior (not placeholders)
- No placeholder assertions detected
```

## Summary Statistics

| Metric | Value |
|--------|-------|
| TDD Phase | 🔴 RED |
| 现有活跃测试 (14.4) | 17 |
| RED 支架 (18.B1) | 14 (all test.skip()) |
| Fixtures Created | 0 (复用 mountUmapCanvas 助手) |

## Acceptance Criteria Coverage

| AC | 覆盖情况 | 测试 |
|----|---------|------|
| #1 showMinimap prop (boolean, default: false) | ✅ 3 tests | showMinimap 组 |
| #2 highlightClusterId prop (number\|null, default: null) | ✅ 2 tests | highlightClusterId 组 |
| #3 exportSVG() 方法 | ✅ 6 tests | exportSVG 组 |
| #4 defineExpose({ exportPNG, exportSVG }) | ✅ 1 test | defineExpose 组 |
| #5 无 aspect-ratio | ⚠️ CSS 审查 (非自动化) | — |
| #6 LabDashboard :show-minimap="true" | ✅ 隐含于 showMinimap 测试 | showMinimap 组 |
| #7 exportSVG 合法 SVG | ✅ 2 tests (合法 XML + circle 数量) | exportSVG 组 |
| #8 exportSVG 无副作用 | ✅ 1 test (状态不变) | exportSVG 组 |
| #9 5+ 新用例 + 回归 | ✅ 14 tests + 2 回归测试 | 全部 + 回归组 |

## Generated Files

- `frontend/tests/unit/UmapCanvas.test.js` (RED: 14 test.skip() scaffolds)
- `_bmad-output/test-artifacts/atdd-checklist-18-B1.md`

## Next Steps

1. 实现 Story 18.B1 (Tasks 1-5)
2. 逐个移除 task 对应测试的 `test.skip()`
3. Run `cd frontend && npm test` 验证 RED→GREEN
4. 实现完成后提交全部通过

---

# Step 5: Validate & Complete

## Validation Checklist

### Prerequisites
- ✅ Story 18-B1 approved with 9 clear AC
- ✅ Development environment ready (Vue 3 + Vitest + happy-dom)
- ✅ Framework scaffolding exists (Vitest + Vue Test Utils)
- ✅ Test framework configuration available (`vitest.config` / `package.json`)

### Step 1: Story Context and Requirements
- ✅ Story markdown loaded and parsed
- ✅ All 9 AC identified and extracted
- ✅ Affected components identified (UmapCanvas.vue, LabDashboard.vue)
- ✅ Technical constraints documented (no Pinia, no new deps, Composition API)
- ✅ Existing test patterns reviewed (mountUmapCanvas helper, vi.mock axios)
- ✅ Knowledge base fragments loaded (7 fragments)

### Step 2: Test Level Selection and Strategy
- ✅ Each AC analyzed for appropriate test level (Unit/Component)
- ✅ Test level selection framework applied
- ✅ Tests prioritized P0–P1
- ✅ Duplicate coverage avoided
- ✅ Test strategy documented in ATDD checklist

### Step 3: Red-Phase Test Scaffolds
- ✅ 14 tests appended to `frontend/tests/unit/UmapCanvas.test.js`
- ✅ ALL 14 tests use `test.skip()` — RED phase compliant
- ✅ Tests follow existing test patterns (mountUmapCanvas helper, setData, wrapper.vm)
- ✅ All tests have descriptive names with priority tags
- ✅ Activation guidance documented
- ✅ No placeholder assertions (`expect(true).toBe(true)`)

### Step 4: Data Infrastructure
- ⚠️ N/A — Unit tests reuse existing `mountUmapCanvas` helper; no new fixtures/factories needed

### ATDD Checklist Document
- ✅ Output: `_bmad-output/test-artifacts/atdd-checklist-18-B1.md`
- ✅ Story file linked with ATDD Artifacts section
- ✅ Red-phase scaffolds verified (all test.skip())
- ✅ Summary provided with test counts and AC coverage

## Completion Summary

### Deliverables
| Artifact | Path | Status |
|----------|------|--------|
| ATDD Checklist | `_bmad-output/test-artifacts/atdd-checklist-18-B1.md` | ✅ |
| Test File (RED) | `frontend/tests/unit/UmapCanvas.test.js` (+14 test.skip()) | ✅ |
| Story Linked | `_bmad-output/implementation-artifacts/18-B1.md` (+ATDD Artifacts) | ✅ |

### Test Count
| Category | Count | Status |
|----------|-------|--------|
| Existing (Story 14.4, active) | 17 | ✅ |
| Story 18.B1 (RED, test.skip()) | 14 | 🔴 |
| **Total** | **31** | — |

### AC Coverage
| AC | Coverage | Status |
|----|----------|--------|
| #1 showMinimap prop | 3 tests (P0) | 🔴 |
| #2 highlightClusterId prop | 2 tests (P1) | 🔴 |
| #3 exportSVG() method | 4 tests (P0–P1) | 🔴 |
| #4 defineExpose | 1 test (P0) | 🔴 |
| #5 no aspect-ratio | CSS review | ⚠️ manual |
| #6 LabDashboard showMinimap | implicit in #1 | 🔴 |
| #7 exportSVG valid SVG | 2 tests (P0) | 🔴 |
| #8 exportSVG no side-effects | 1 test (P1) | 🔴 |
| #9 regression | 2 tests (P0) | 🔴 |

## Next Steps

1. **实现 Story 18.B1**: 执行 `dev-story` workflow
2. **逐个移除 test.skip()**: 按 Task 1→5 顺序激活测试
3. **验证 RED→GREEN**: `cd frontend && npm test`
4. **回归**: 确保所有 31 个测试通过
5. **自动测试**: 后续可执行 `bmad-testarch-automate` workflow
