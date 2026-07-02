---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04-generate-tests'
  - 'step-04c-aggregate'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-07-03'
generatedTestFiles:
  - 'frontend/tests/unit/BestHomoloTable.test.js'
  - 'frontend/tests/unit/SubclusterPanel.test.js'
  - 'frontend/tests/unit/CandidateList.test.js'
storyId: '18.4'
storyKey: '18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件'
storyFile: '_bmad-output/implementation-artifacts/18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件.md'
generatedTestFiles: []
inputDocuments:
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/component-tdd.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/data-factories.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/selector-resilience.md'
  - 'frontend/tests/unit/_helpers/mountWithI18n.js'
  - 'frontend/tests/unit/WeightTable.test.js'
  - 'frontend/src/i18n/locales/en-US.js'
  - 'frontend/src/i18n/locales/zh-CN.js'
  - '_bmad-output/test-artifacts/atdd-checklist-18-B3-MetaInfo-+-WeightTable-组件.md'
---

# ATDD Checklist: Story 18.B4 — BestHomoloTable + SubclusterPanel + CandidateList 组件

## Step 1: Preflight & Context Loading ✅

- **Stack**: `fullstack` (Frontend: Vue 3 + Vite + Vitest + Playwright; Backend: Python/FastAPI)
- **测试框架**: Vitest + `@vue/test-utils` + happy-dom
- **测试辅助**: `mountWithI18n` (自动安装 Pinia + i18n + ElementPlus)
- **Story 状态**: `ready-for-dev`
- **AC 数量**: 8 项 (AC1-AC8)

### i18n Key 预检结果

| namespace | 状态 | 说明 |
|-----------|------|------|
| `report.bestHomolo.*` | ✅ 已存在 | title/gene/homolo |
| `report.subcluster.*` | ✅ 已存在 | title/generate/save/empty/saved |
| `report.candidate.*` | ✅ 已存在 | side1/side2/title |
| `report.bestHomolo.emptySelect` | ⚠️ 缺失 | 需补充 en-US + zh-CN |
| `report.bestHomolo.emptyNoData` | ⚠️ 缺失 | 需补充 en-US + zh-CN |
| `report.candidate.empty` | ⚠️ 缺失 | 需补充 en-US + zh-CN |

### 现有测试模式参考

- `WeightTable.test.js` (18-B3) — 使用 `createWeightTableEnv()` + `mountWithI18n()`
- 模式：`setActivePinia(createPinia())` → `useReportStore()` → `store.$patch()` → `vi.fn()` mock actions
- 测试辅助 `mountWithI18n` 支持 `options.pinia` 注入预填充 store

## 验收标准覆盖 — 测试策略

### BestHomoloTable.vue (AC1, AC5, AC6)

| # | 测试场景 | 覆盖 AC | 层级 | 优先级 |
|---|---------|---------|------|--------|
| 1 | 有 `bestHomoloList` 数据时渲染表格行，行数匹配 | AC1 | Unit | P0 |
| 2 | 行点击调用 `store.setHighlightPath({gene, homolo})` | AC1 | Unit | P0 |
| 3 | 当前高亮行有 `best-homolo-row-active` class | AC1 | Unit | P0 |
| 4 | `graphUpstreamCelltype` 为 null 时显示空态 1 (el-empty) | AC1 | Unit | P0 |
| 5 | `graphUpstreamCelltype` 有值但 `bestHomoloList` 为空时显示空态 2 | AC1 | Unit | P1 |
| 6 | `store.loading` = true 时显示 el-skeleton | AC1 | Unit | P1 |
| 7 | `highlightPath` 为 null 时无行高亮 | AC1 | Unit | P1 |
| 8 | 行点击 null/undefined guard 不报错 | AC1 | Unit | P2 |
| 9 | 不同行点击触发不同参数调用 | AC1 | Unit | P2 |

### SubclusterPanel.vue (AC2, AC5, AC6)

| # | 测试场景 | 覆盖 AC | 层级 | 优先级 |
|---|---------|---------|------|--------|
| 1 | 未选择 celltype 时 Generate 按钮 disabled | AC2 | Unit | P0 |
| 2 | 两个 celltype 都选择后 Generate 按钮 enabled | AC2 | Unit | P0 |
| 3 | 生成成功后有 UMAP canvas 渲染 | AC2 | Unit | P0 |
| 4 | Save 成功后按钮变为 "Saved" | AC2 | Unit | P0 |
| 5 | 生成中按钮显示 loading 状态 | AC2 | Unit | P1 |
| 6 | 生成失败显示错误消息 | AC2 | Unit | P1 |
| 7 | 未选择 celltype 时显示空态提示 | AC2 | Unit | P1 |
| 8 | Save 成功后 emit `saved` 事件 | AC2 | Unit | P2 |

### CandidateList.vue (AC3, AC6)

| # | 测试场景 | 覆盖 AC | 层级 | 优先级 |
|---|---------|---------|------|--------|
| 1 | 渲染行数等于 `celltypes.length` | AC3 | Unit | P0 |
| 2 | 选中行有 `candidate-item-active` class | AC3 | Unit | P0 |
| 3 | 点击行触发 `update:selected` 事件 | AC3 | Unit | P0 |
| 4 | `celltypes` 为空数组时显示 `el-empty` | AC3 | Unit | P1 |
| 5 | 排除另一列已选的 celltype | AC3 | Unit | P1 |
| 6 | 色标点渲染 (`candidate-dot`) | AC3 | Unit | P2 |
| 7 | 权重条形渲染 (`weight-bar-option` + `--bar-pct`) | AC3 | Unit | P2 |

### 测试文件规划

| 测试文件 | 路径 | 用例数 | AC #7 最低要求 |
|---------|------|--------|---------------|
| BestHomoloTable.test.js | `frontend/tests/unit/BestHomoloTable.test.js` | 9 | ≥4 ✅ |
| SubclusterPanel.test.js | `frontend/tests/unit/SubclusterPanel.test.js` | 8 | ≥4 ✅ |
| CandidateList.test.js | `frontend/tests/unit/CandidateList.test.js` | 7 | ≥4 ✅ |

## ATDD 测试生成结果（TDD RED PHASE）

🔴 **Red-phase test scaffolds 已全部生成**

| 测试文件 | 路径 | test.skip() 用例数 | 最低要求 (AC7) | 状态 |
|---------|------|-------------------|---------------|------|
| BestHomoloTable.test.js | `frontend/tests/unit/BestHomoloTable.test.js` | 10 | ≥4 ✅ | ✅ 生成 |
| SubclusterPanel.test.js | `frontend/tests/unit/SubclusterPanel.test.js` | 17 | ≥4 ✅ | ✅ 生成 |
| CandidateList.test.js | `frontend/tests/unit/CandidateList.test.js` | 21 | ≥4 ✅ | ✅ 生成 |
| **合计** | | **48** | **≥12** | **✅** |

### TDD Red Phase 合规验证

- ✅ 所有测试使用 `test.skip()` — 标记为 RED phase scaffold
- ✅ 所有测试断言期望的行为（非占位断言）
- ✅ 无 `expect(true).toBe(true)` 模式
- ✅ 3个文件均已写入磁盘

### 测试文件详情

#### BestHomoloTable.test.js (10 test.skip)

| 分组 | 用例数 | 覆盖内容 |
|------|--------|---------|
| renders homolo data | 1 | 行数等于 bestHomoloList.length |
| row click interaction | 3 | setHighlightPath 调用 + 参数验证 + null guard |
| active row highlight | 2 | best-homolo-row-active class + 无高亮态 |
| empty and loading states | 4 | 双空态 + el-skeleton + 加载完成 |

#### SubclusterPanel.test.js (17 test.skip)

| 分组 | 用例数 | 覆盖内容 |
|------|--------|---------|
| Generate 按钮 disabled | 2 | 无 celltype / 仅一个 celltype |
| Generate 按钮 enabled | 2 | 两个 celltype 都选 |
| UMAP canvas | 2 | 生成成功后渲染 + 按钮文本 |
| Save 按钮 | 1 | Save 成功后显示 "Saved" |
| 加载态 | 2 | loading spinner + 恢复 |
| 错误态 | 2 | 错误消息 + 无 canvas |
| 空态 | 3 | el-empty + 隐藏 + 国际化文本 |
| saved 事件 | 2 | emit 'saved' + 仅一次 |

#### CandidateList.test.js (21 test.skip)

| 分组 | 用例数 | 覆盖内容 |
|------|--------|---------|
| 渲染行数 | 2 | row 数匹配 + celltype 名称 |
| 选中高亮 | 3 | candidate-item-active class + null + 唯一性 |
| update:selected 事件 | 3 | 不同行点击触发 |
| 空态 | 3 | el-empty + 无 item + header |
| 排除逻辑 | 3 | side1/side2 过滤 + 全排除 |
| 色标点 | 2 | candidate-dot + 颜色 |
| 权重条形 | 4 | 元素存在 + fill 子元素 + --bar-pct + 数值 |

## 故事摘要

| 字段 | 值 |
|------|-----|
| Story ID | 18.4 |
| Story Key | `18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件` |
| 状态 | ready-for-dev |
| 技术栈 | Fullstack (Frontend: Vue 3 + Vitest; Backend: Python/FastAPI) |
| 测试框架 | Vitest + `@vue/test-utils` + happy-dom |
| 测试辅助 | `mountWithI18n` (自动安装 Pinia + i18n + `createPinia()`) |

## RED → GREEN 激活流程

1. **选择一个 task**（从 Task 1 开始 — BestHomoloTable）
2. **移除 `test.skip()`** 只针对该 task 相关的测试
3. **运行测试** → 确认 FAIL（红灯，证明测试有效）
4. **实现组件**（最小代码）
5. **再次运行** → 确认 PASS（绿灯）
6. **重构** 改进代码质量，确认测试仍通过
7. **提交** 完成该 task，进入下一个

## 执行命令

```bash
# 运行全部测试（TDD 绿灯阶段）
cd frontend && npm test

# 运行特定测试文件
cd frontend && npx vitest run tests/unit/BestHomoloTable.test.js
cd frontend && npx vitest run tests/unit/SubclusterPanel.test.js
cd frontend && npx vitest run tests/unit/CandidateList.test.js

# 运行特定测试（调试）
cd frontend && npx vitest run tests/unit/BestHomoloTable.test.js -t "renders"

# 回归验证
cd frontend && npm run lint
cd frontend && npm run build
```

## Required data-testid Attributes

| data-testid | 组件 | 说明 |
|-------------|------|------|
| `best-homolo-table` | BestHomoloTable | 根容器 |
| `subcluster-generate-btn` | SubclusterPanel | Generate 按钮 |
| `subcluster-save-btn` | SubclusterPanel | Save 按钮 |
| `subcluster-umap-canvas` | SubclusterPanel | UMAP 渲染 canvas |
| `subcluster-error` | SubclusterPanel | 错误消息容器 |
| `subcluster-empty` | SubclusterPanel | 空态提示容器 |
| `candidate-list` | CandidateList | 根容器 |

## 知识库参考

- `component-tdd.md` — Red-Green-Refactor 循环指南
- `test-quality.md` — 测试确定性、隔离性、显式断言
- `selector-resilience.md` — 弹性的 `data-testid` 选择器策略

## 验证完成

✅ **ATDD workflow for Story 18.B4 completed successfully.**

| 维度 | 状态 |
|------|------|
| Story 上下文已加载 | ✅ |
| 技术栈识别 (fullstack) | ✅ |
| 验收条件映射到测试策略 | ✅ (AC1-AC8) |
| 测试文件已生成 (Red Phase) | ✅ (3 文件, 48 test.skip) |
| i18n keys 已预检 | ✅ (3 keys 缺失已标记) |
| data-testid 要求已列出 | ✅ (7 个) |
| 实施清单已就位 | ✅ |
| Story 文件已链接 ATDD 产出 | ✅ |
