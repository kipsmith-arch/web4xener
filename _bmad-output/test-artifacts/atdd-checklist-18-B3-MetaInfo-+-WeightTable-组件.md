---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04-generate-tests'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-07-02'
storyId: '18.3'
storyKey: '18-B3-MetaInfo-+-WeightTable-组件'
storyFile: '_bmad-output/implementation-artifacts/18-B3-MetaInfo-+-WeightTable-组件.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-18-B3-MetaInfo-+-WeightTable-组件.md'
generatedTestFiles:
  - 'frontend/tests/unit/MetaInfo.test.js'
  - 'frontend/tests/unit/WeightTable.test.js'
inputDocuments:
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/component-tdd.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/selector-resilience.md'
  - '_bmad-output/implementation-artifacts/18-B3-MetaInfo-+-WeightTable-组件.md'
  - 'frontend/tests/unit/ReportHeader.test.js'
  - 'frontend/tests/unit/_helpers/mountWithI18n.js'
  - 'frontend/src/stores/report.js'
  - 'frontend/src/stores/report.d.ts'
---

# ATDD Checklist: Story 18.B3 — MetaInfo + WeightTable 组件

## TDD Red Phase (Current)

✅ Red-phase test scaffolds generated

- **Component Tests**: 2 test files, 12 tests total (all with `test.skip()`)

## 故事摘要

| 字段 | 值 |
|------|-----|
| Story ID | 18.3 |
| Story Key | `18-B3-MetaInfo-+-WeightTable-组件` |
| 状态 | ready-for-dev |
| 技术栈 | Fullstack (Frontend: Vue 3 + Vitest; Backend: Python/FastAPI) |
| 测试框架 | Vitest + `@vue/test-utils` + happy-dom |
| 测试辅助 | `mountWithI18n` (自动安装 Pinia + i18n + `createPinia()`) |

## 验收标准覆盖

### AC1: MetaInfo.vue 组件 (6 测试用例)

| # | 测试 | 优先级 | 测试文件 |
|---|------|--------|----------|
| 1 | MetaInfo 渲染所有 6 个信息字段 (organ/species/cluster_key/submitTime/clusters/celltypes) | P0 | `MetaInfo.test.js` |
| 2 | taskDetail 为 null 时显示 `'-'` 不抛异常 | P0 | `MetaInfo.test.js` |
| 3 | 单个字段为 null/undefined 时显示 `'-'` | P1 | `MetaInfo.test.js` |
| 4 | 下载 ZIP 按钮存在且点击调用 `store.handleDownload()` | P0 | `MetaInfo.test.js` |
| 5 | loading 状态显示 `el-skeleton` 占位 | P0 | `MetaInfo.test.js` |
| 6 | loading 完成后显示数据行 | P1 | `MetaInfo.test.js` |

### AC2: WeightTable.vue 组件 (8 测试用例)

| # | 测试 | 优先级 | 测试文件 |
|---|------|--------|----------|
| 1 | 渲染的行数等于 `weightsData.length` | P0 | `WeightTable.test.js` |
| 2 | 渲染 celltype 名称和色点 (`.celltype-dot`) | P1 | `WeightTable.test.js` |
| 3 | 权重条形可视化渲染 (`.weight-bar-cell` + `--bar-pct`) | P1 | `WeightTable.test.js` |
| 4 | 行点击调用 `store.expandCelltype(row.celltype)` | P0 | `WeightTable.test.js` |
| 5 | 不同行点击调用对应 celltype 参数 | P1 | `WeightTable.test.js` |
| 6 | `graphUpstreamCelltype` 匹配的行有 `weight-row-active` class | P0 | `WeightTable.test.js` |
| 7 | `graphUpstreamCelltype` 为 null 时无高亮行 | P1 | `WeightTable.test.js` |
| 8 | `weightsData` 为 null/空数组时显示 `el-empty` | P0 | `WeightTable.test.js` |
| 9 | loading 状态显示 `el-skeleton` | P1 | `WeightTable.test.js` |

### AC3: 数据来源 (隐式覆盖)

- 通过 store state 验证间接覆盖：`taskDetail`, `clusters`, `celltypes`, `weightsData`, `celltypeColorMap`

### AC4: 原有交互保留

- 行点击 toggle 行为：通过 `expandCelltype()` 调用验证
- 高亮样式：通过 `.weight-row-active` class 验证

### AC5: i18n Keys

- 在渲染验证中自动测试（检查 `$t()` 翻译文本是否正确显示）
- MetaInfo 标题/标签 + WeightTable 列标题

### AC6: 单元测试（本检查清单主体）

- ✅ MetaInfo.test.js — 至少 4 用例 (实际: 6)
- ✅ WeightTable.test.js — 至少 4 用例 (实际: 9)

### AC7: 无回归

- 所有旧测试回归通过
- `npm run lint` 通过
- `npm run build` 通过

## 测试文件详情

### MetaInfo.test.js

| 路径 | `frontend/tests/unit/MetaInfo.test.js` |
|------|----------------------------------------|
| 测试数 | 6 (全部 `test.skip()`) |
| 辅助 | `createMetaInfoStore()` — 创建预填充 Pinia store |
| Selectors | `[data-testid="meta-info"]`, `[data-testid="meta-download-btn"]`, `.meta-row`, `.meta-value`, `.el-skeleton` |

### WeightTable.test.js

| 路径 | `frontend/tests/unit/WeightTable.test.js` |
|------|-------------------------------------------|
| 测试数 | 9 (全部 `test.skip()`) |
| 辅助 | `createWeightTableStore()` — 创建预填充 Pinia store |
| 样本数据 | 3 条权重行 (Neuron/Astrocyte/Microglia) |
| Selectors | `[data-testid="weight-table"]`, `.el-table__body tr`, `.weight-bar-cell`, `.weight-row-active`, `.el-empty`, `.el-skeleton` |

## Required data-testid Attributes

| data-testid | 组件 | 说明 |
|-------------|------|------|
| `meta-info` | MetaInfo | 根容器 |
| `meta-download-btn` | MetaInfo | 下载 ZIP 按钮 |
| `weight-table` | WeightTable | 根容器 |

## 实施检查清单

在实现每个任务时，按 TDD 红-绿-重构循环操作：

### Task 1: MetaInfo.vue 组件

- [ ] 创建 `frontend/src/components/report/MetaInfo.vue`
  - [ ] 从 `useReportStore()` 读取 `taskDetail` / `loading` / `clusters` / `celltypes`
  - [ ] 6 个 key-value 行: Organ, Species, Cluster Key, Submit Time, Clusters, Celltypes
  - [ ] `formatSpecies()` 格式化 species
  - [ ] 下载按钮调用 `store.handleDownload()`
  - [ ] `data-testid="meta-info"` 和 `data-testid="meta-download-btn"`
  - [ ] loading → `el-skeleton`; null → `'-'`
  - [ ] 通过 `$t('report.meta.*')` 国际化
- [ ] TDD: 删除 `MetaInfo.test.js` 中的 `test.skip()` → 运行确认 FAIL → 实现 → 确认 PASS → 恢复测试

### Task 2: WeightTable.vue 组件

- [ ] 创建 `frontend/src/components/report/WeightTable.vue`
  - [ ] `el-table` 绑定 `weightsData`, 列 Celltype + Init_weight
  - [ ] Celltype 列含色点 (`.celltype-dot`)
  - [ ] Init_weight 列含条形可视化 (`.weight-bar-cell` + `--bar-pct` + `.weight-bar-fill`)
  - [ ] 行点击 → `store.expandCelltype(row.celltype)`
  - [ ] `weightRowClassName`: 匹配 `graphUpstreamCelltype` → `weight-row-active`
  - [ ] 高亮用 `:deep()` 穿透 + `!important` 与 FloatingPanel 一致
  - [ ] 空态 `el-empty`，加载态 `el-skeleton`
  - [ ] 权重条形 CSS 在全局 `<style>` 中定义（与 FloatingPanel 共享）
  - [ ] 通过 `$t('report.weight.*')` 国际化
- [ ] TDD: 删除 `WeightTable.test.js` 中的 `test.skip()` → 运行确认 FAIL → 实现 → 确认 PASS → 恢复测试

### Task 3: i18n Keys (11 keys)

- [ ] `en-US.js` 添加 11 个 key (8 `report.meta.*` + 3 `report.weight.*`)
- [ ] `zh-CN.js` 添加对应翻译

### Task 4: 回归验证

- [ ] `npm run lint` 通过
- [ ] `npm run build` 通过
- [ ] 所有旧测试回归通过

## 执行命令

```bash
# 运行全部测试（TDD 绿灯阶段）
cd frontend && npm test

# 运行特定测试文件
cd frontend && npx vitest run tests/unit/MetaInfo.test.js
cd frontend && npx vitest run tests/unit/WeightTable.test.js

# 运行特定测试（调试）
cd frontend && npx vitest run tests/unit/MetaInfo.test.js -t "renders"

# 回归验证
cd frontend && npm run lint
cd frontend && npm run build
```

## RED → GREEN 激活流程

1. **选择一个 task**（从 Task 1 开始）
2. **移除 `test.skip()`** 只针对该 task 相关的测试
3. **运行测试** → 确认 FAIL（红灯，证明测试有效）
4. **实现组件**（最小代码）
5. **再次运行** → 确认 PASS（绿灯）
6. **重构** 改进代码质量，确认测试仍通过
7. **提交** 完成该 task，进入下一个

## 注意事项

- 所有测试使用 `mountWithI18n` helper（自动 Pinia + i18n）
- Store state 通过 `setActivePinia(createPinia())` + `useReportStore()` 预填充
- MetaInfo 不接收 props（全部从 store 读取）
- WeightTable 不接收 props（全部从 store 读取）
- `store.expandCelltype` 在测试中已 `vi.fn()` mock
- 本 story **不修改** SectionOverview/SectionCluster（18-A3 模块负责集成）

## 知识库参考

- `component-tdd.md` — Red-Green-Refactor 循环指南
- `test-quality.md` — 测试确定性、隔离性、显式断言
- `selector-resilience.md` — 弹性的 `data-testid` 选择器策略
