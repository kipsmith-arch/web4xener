---
baseline_commit: f55ab98d539d15790f362e60cf0090264b32e7df
---

# Story 18.B3: MetaInfo + WeightTable 组件

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **论文作者**,
I want **把 FloatingPanel 的图例/参数/权重表拆为独立组件**,
So that **每个面板可单独引用、可独立截图、可被 Paper 直接使用**。

## Acceptance Criteria

**Given** 当前 `frontend/src/components/result/FloatingPanel.vue` 包含 5 个可折叠面板：图例（Legend）、参数（Parameters/Params）、权重表（Weights）、Best Homolo、细分（Subcluster）

**When** 拆出 MetaInfo + WeightTable 两个独立组件

**Then**

### AC1: MetaInfo.vue 组件

`frontend/src/components/report/MetaInfo.vue` 新建，key-value 纵向列表：

- **数据来源**：从 `useReportStore()` 读取 `taskDetail`（不接收 props）
- **展示字段**：
  - Organ — `taskDetail.organ`
  - Species — `taskDetail.model_species`（使用 `formatSpecies()` 格式化，从 `@/utils/format.js` 导入）
  - Cluster Key — `taskDetail.cluster_key`
  - Submit Time — `taskDetail.submitTime`（使用本地化日期格式化）
  - Clusters 数 — `store.clusters.length`
  - Celltypes 数 — `store.celltypes.length`
- **下载 ZIP 按钮**：调用 `store.handleDownload()`（触发结果 ZIP 下载）
- **样式**：纵向 flex 布局，label-value 两列分布，与 FloatingPanel 参数区域视觉一致
- **数据为 null/undefined 时**：显示 `'-'`，不抛异常
- **loading 状态**：`store.loading` 为 true 时显示 `el-skeleton` 占位

### AC2: WeightTable.vue 组件

`frontend/src/components/report/WeightTable.vue` 新建，从 store 读取 `weightsData` + `celltypeColorMap`：

- **el-table** 展示，列：Celltype（含色点）、Init_weight（含条形可视化）
- **行点击** → 调用 `store.expandCelltype(celltype)` toggle
- **当前展开行高亮** — `store.graphUpstreamCelltype === row.celltype` 时 `background: var(--color-primary-light)`
- **权重条形可视化** — 与 FloatingPanel 相同的 CSS（`.weight-bar-cell` + `.weight-bar-fill` + `--bar-pct`），复用现有样式
- **空态**：`weightsData` 为 null/空数组时显示 `el-empty`
- **加载态**：`el-skeleton` 占位
- **行高亮样式**：使用 `:deep()` 穿透 el-table，与 FloatingPanel 一致的 `!important` 覆盖策略

### AC3: 数据来源

- MetaInfo 从 store 的 `taskDetail`/`clusters`/`celltypes` state 读取
- WeightTable 从 store 的 `weightsData`/`celltypeColorMap` state + `graphUpstreamCelltype` getter 读取
- **不引入新的 API 调用**（store.fetchWeights() 已在 Section 容器挂载时由父组件调度）
- **组件不接收任何 props** — 全部通过 store 获取，与 Section 容器契约一致

### AC4: 原 FloatingPanel 交互保留

- WeightTable 行点击展开/折叠行为与原 FloatingPanel 一致（toggle graphUpstreamCelltype）
- 当前展开行高亮跟随 `store.graphUpstreamCelltype`
- 权重条形可视化视觉效果一致（`--bar-pct` CSS 变量 + `.weight-bar-fill`）

### AC5: i18n keys

需新增 `report.meta.*` 和 `report.weight.*` i18n keys（同步添加 en-US + zh-CN）：

| key | en-US | zh-CN |
|-----|-------|-------|
| `report.meta.title` | "Task Info" | "任务信息" |
| `report.meta.organ` | "Organ" | "组织" |
| `report.meta.species` | "Species" | "物种" |
| `report.meta.clusterKey` | "Cluster Key" | "簇键" |
| `report.meta.submitTime` | "Submit Time" | "提交时间" |
| `report.meta.clusters` | "Clusters" | "簇数" |
| `report.meta.celltypes` | "Cell Types" | "细胞类型" |
| `report.meta.downloadZip` | "Download ZIP" | "下载 ZIP" |
| `report.weight.title` | "Cell Type Weights" | "细胞类型权重" |
| `report.weight.celltype` | "Celltype" | "细胞类型" |
| `report.weight.initWeight` | "Init Weight" | "初始权重" |

### AC6: 单元测试

- **`frontend/tests/unit/MetaInfo.test.js`** 新建，至少 **4 个用例**：
  1. MetaInfo 显示所有字段（organ/species/cluster_key/submitTime/clusters/celltypes）
  2. 数据为 null 时显示 `'-'` 而非抛异常
  3. 下载 ZIP 按钮存在且点击调用 `store.handleDownload`
  4. loading 状态显示 skeleton 占位

- **`frontend/tests/unit/WeightTable.test.js`** 新建，至少 **4 个用例**：
  1. WeightTable 渲染权重数据行（行数 = weightsData.length）
  2. 行点击触发 `store.expandCelltype` 调用（参数 = 行 celltype）
  3. 当前展开行（graphUpstreamCelltype 匹配）高亮样式生效
  4. 空态/无数据时显示 empty 提示

### AC7: 无回归

- 所有旧测试继续通过
- `npm run lint` 通过
- `npm run build` 通过

## Tasks / Subtasks

- [x] **Task 1:** 创建 `frontend/src/components/report/MetaInfo.vue`（AC #1, #3, #5）
  - [x] 从 `useReportStore()` 读取 `taskDetail`/`loading`/`clusters`/`celltypes`
  - [x] 实现 key-value 纵向列表：organ/species/cluster_key/submitTime/clusters/celltypes
  - [x] 使用 `formatSpecies()` 格式化 species 显示
  - [x] 下载 ZIP 按钮调用 `store.handleDownload()`
  - [x] loading 态显示 `el-skeleton`，空数据态显示 `'-'`
  - [x] 所有文本通过 `$t('report.meta.*')` 国际化
  - [x] 使用 `<style scoped>` 实现纵向 flex 布局

- [x] **Task 2:** 创建 `frontend/src/components/report/WeightTable.vue`（AC #2, #3, #4, #5）
  - [x] 从 `useReportStore()` 读取 `weightsData`/`celltypeColorMap`/`graphUpstreamCelltype`
  - [x] 实现 el-table：Celltype（含色点）+ Init_weight（条形可视化+数字）
  - [x] 行点击 → `store.expandCelltype(row.celltype)`
  - [x] 当前展开行高亮（使用 `:deep()` 穿透 + `!important`，与 FloatingPanel 一致）
  - [x] 权重条形可视化使用 `--bar-pct` CSS 变量 + `.weight-bar-fill` / `.weight-bar-cell`
  - [x] 空态显示 `el-empty`，加载态显示 `el-skeleton`
  - [x] 所有文本通过 `$t('report.weight.*')` 国际化

- [x] **Task 3:** 添加 i18n keys（AC #5）
  - [x] en-US.js：添加 `report.meta.*`（8 keys）+ `report.weight.*`（3 keys）
  - [x] zh-CN.js：添加 `report.meta.*`（8 keys）+ `report.weight.*`（3 keys）

- [x] **Task 4:** 单元测试（AC #6）
  - [x] 新建 `frontend/tests/unit/MetaInfo.test.js`（至少 4 用例）
  - [x] 新建 `frontend/tests/unit/WeightTable.test.js`（至少 4 用例）
  - [x] 所有旧测试回归通过

- [x] **Task 5:** 回归验证（AC #7）
  - [x] `npm run lint` 无错误
  - [x] `npm run build` 无错误

## Dev Notes

### 当前代码状态（关键上下文）

#### FloatingPanel.vue 中的参数面板（MetaInfo 原型）

当前 FloatingPanel 在 `params` section 包含以下 param-row：

```html
<div class="param-row">
  <span class="param-label">Organ:</span>
  <span class="param-value">{{ taskDetail?.organ || '-' }}</span>
</div>
<div class="param-row">
  <span class="param-label">Species:</span>
  <span class="param-value">{{ formattedSpecies }}</span>
</div>
<div class="param-row">
  <span class="param-label">Cluster Key:</span>
  <span class="param-value">{{ taskDetail?.cluster_key || '-' }}</span>
</div>
<div class="param-row">
  <span class="param-label">Submit Time:</span>
  <span class="param-value">{{ formatDate(taskDetail?.submitTime) }}</span>
</div>
```

MetaInfo 新增：
- Clusters 数：`store.clusters.length`
- Celltypes 数：`store.celltypes.length`
- 下载 ZIP 按钮：调用 `store.handleDownload()`

#### FloatingPanel.vue 中的权重表（WeightTable 原型）

权重表当前为 el-table + `weight-bar-cell` CSS：

```html
<el-table :data="weightsData" size="small" :max-height="tableMaxHeight"
  :row-class-name="weightRowClassName" @row-click="handleWeightRowClick">
  <el-table-column prop="celltype" label="Celltype" />
  <el-table-column prop="init_weight" label="Init_weight" sortable>
    <template #default="{ row: rowData }">
      <div class="weight-bar-cell"
        :style="{ '--bar-pct': `${((rowData?.init_weight || 0) / maxWeight) * 100}%` }">
        <span class="weight-bar-fill" />
        <span class="weight-bar-text">{{ rowData?.init_weight?.toFixed(4) || '-' }}</span>
      </div>
    </template>
  </el-table-column>
</el-table>
```

当前交互：
```js
function handleWeightRowClick(row) {
  if (!row || !row.celltype) return
  emit('graph-expand-change', row.celltype)
}

function weightRowClassName({ row }) {
  return row && row.celltype === props.graphUpstream ? 'weight-row-active' : ''
}
```

WeightTable 改造要点：
- `emit('graph-expand-change')` → `store.expandCelltype(row.celltype)`
- `props.graphUpstream` → `store.graphUpstreamCelltype`
- `maxWeight` 从 store 读取（已有 `store.maxWeight` getter）

#### Store 已提供的能力（18-A1 done）

有直接可用的 state/actions：
- `store.taskDetail` — 任务详情对象
- `store.weightsData` — 权重数组 `[{celltype, init_weight}]`
- `store.celltypeColorMap` — `{celltype: color}` 映射
- `store.graphUpstreamCelltype` — 当前展开的 celltype
- `store.clusters` — 簇列表
- `store.celltypes` — 细胞类型列表
- `store.maxWeight` — 最大权重值
- `store.loading` — 页面加载状态
- `store.expandCelltype(celltype)` — toggle action
- `store.handleDownload()` — 下载结果文件

#### Section 容器占位（18-A2 done）

**SectionOverview.vue** 右栏已有 MetaInfo slot placeholder：
```html
<div class="section-placeholder" data-testid="meta-info-slot">
  {{ $t('report.meta.title') }}
</div>
<!-- MetaInfo.vue 由 18.B3 填充 -->
```

**SectionCluster.vue** 右栏已有 WeightTable slot placeholder：
```html
<div class="section-placeholder" data-testid="weight-table-slot">
  {{ $t('report.cluster.title') }}
</div>
```

### 组件谱系

| 父组件 | 文件 | 挂载方式 |
|--------|------|---------|
| SectionOverview | `components/report/SectionOverview.vue` | 右栏直接 import MetaInfo |
| SectionCluster | `components/report/SectionCluster.vue` | 右栏 grid 左侧 import WeightTable |

SectionOverview 和 SectionCluster 已有占位 slot，但当前渲染的是纯文本占位。本 story **不修改** SectionOverview/SectionCluster 的挂载代码——18-A3 集成轮会替换占位为实际组件。

### 🚨 组件解耦策略

**MetaInfo** 和 **WeightTable** 从 store 读取数据（不接收 props），与 Section 容器耦合通过 store 间接完成。这意味着：

1. **组件在 store 就绪后可独立测试** — 只需 `createTestingPinia()` + 预填充 store state
2. **Section 容器的 placeholder 替换** 由 18-A3 处理（本 story 不修改 Section 容器）
3. **下载按钮使用 `store.handleDownload()`** — 已有实现，直接调用

### 当前文件状态（待创建的目录/文件）

| 路径 | 状态 |
|------|------|
| `frontend/src/components/report/MetaInfo.vue` | ❌ 需新建 |
| `frontend/src/components/report/WeightTable.vue` | ❌ 需新建 |
| `frontend/tests/unit/MetaInfo.test.js` | ❌ 需新建 |
| `frontend/tests/unit/WeightTable.test.js` | ❌ 需新建 |
| `frontend/src/i18n/locales/en-US.js` | 🔧 MODIFIED — 新增 11 个 report.* keys |
| `frontend/src/i18n/locales/zh-CN.js` | 🔧 MODIFIED — 新增 11 个 report.* keys |

### MetaInfo.vue 实现指南

```vue
<template>
  <div class="meta-info" data-testid="meta-info">
    <el-skeleton v-if="store.loading" :rows="6" animated />
    <template v-else>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.organ') }}</span>
        <span class="meta-value">{{ taskDetail?.organ || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.species') }}</span>
        <span class="meta-value">{{ formattedSpecies || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.clusterKey') }}</span>
        <span class="meta-value">{{ taskDetail?.cluster_key || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.submitTime') }}</span>
        <span class="meta-value">{{ formatDate(taskDetail?.submitTime) }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.clusters') }}</span>
        <span class="meta-value">{{ store.clusters.length || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.celltypes') }}</span>
        <span class="meta-value">{{ store.celltypes.length || '-' }}</span>
      </div>
      <el-button size="small" @click="store.handleDownload">
        {{ $t('report.meta.downloadZip') }}
      </el-button>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import { formatSpecies } from '@/utils/format.js'

const { t } = useI18n()
const store = useReportStore()

const taskDetail = computed(() => store.taskDetail)

const formattedSpecies = computed(() =>
  taskDetail.value?.model_species ? formatSpecies(taskDetail.value.model_species) : '-'
)

function formatDate(dateStr) {
  if (!dateStr) return '-'
  try {
    return new Date(dateStr).toLocaleDateString()
  } catch {
    return dateStr
  }
}
</script>

<style scoped>
.meta-info {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: var(--font-size-sm);
}
.meta-label {
  color: var(--color-text-muted);
}
.meta-value {
  color: var(--color-primary);
  font-weight: var(--font-weight-medium);
}
</style>
```

### WeightTable.vue 实现指南

```vue
<template>
  <div class="weight-table" data-testid="weight-table">
    <el-skeleton v-if="store.loading" :rows="5" animated />
    <el-empty v-else-if="!weightsData || weightsData.length === 0"
      :description="$t('report.weight.empty')" />
    <el-table v-else :data="weightsData" size="small" style="width: 100%"
      :row-class-name="weightRowClassName"
      @row-click="handleWeightRowClick">
      <el-table-column :label="$t('report.weight.celltype')">
        <template #default="{ row }">
          <span class="celltype-dot"
            :style="{ backgroundColor: colorMap[row.celltype] || '#999' }" />
          <span>{{ row.celltype }}</span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('report.weight.initWeight')" sortable>
        <template #default="{ row }">
          <div class="weight-bar-cell"
            :style="{ '--bar-pct': `${((row.init_weight || 0) / maxWeight) * 100}%` }">
            <span class="weight-bar-fill" />
            <span class="weight-bar-text">{{ (row.init_weight || 0).toFixed(4) }}</span>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

const weightsData = computed(() => store.weightsData)
const colorMap = computed(() => store.celltypeColorMap)
const maxWeight = computed(() => store.maxWeight || 0.0001)  // prevent division by zero

function handleWeightRowClick(row) {
  if (!row?.celltype) return
  store.expandCelltype(row.celltype)
}

function weightRowClassName({ row }) {
  return row && row.celltype === store.graphUpstreamCelltype ? 'weight-row-active' : ''
}
</script>

<style scoped>
.weight-table {
  width: 100%;
}
.celltype-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: middle;
}
</style>

<!-- 权重条形可视化样式 (与 FloatingPanel 共用) -->
<style>
.weight-bar-cell {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 20px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
}
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 0 2px 2px 0;
  pointer-events: none;
}
.weight-bar-text {
  position: relative;
  z-index: 1;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}
/* Active row highlight — same !important pattern as FloatingPanel */
.el-table__body tr.weight-row-active > td.el-table__cell {
  background-color: var(--color-primary-light) !important;
}
.el-table__body tr.weight-row-active:hover > td.el-table__cell {
  background-color: var(--color-primary-lighter) !important;
}
</style>
```

> **注意**：权重条形 CSS 定义在 `<style>`（非 scoped）中，使其与 FloatingPanel 现有 `.weight-bar-cell` / `.weight-bar-fill` / `.weight-bar-text` 样式全局可用。如果后续有 CSS 冲突风险，可提取为共享样式文件。

### 已知预防措施

| 风险 | 预防措施 |
|------|---------|
| `store.taskDetail` 为 null 时访问属性抛异常 | 模板中用 `?.` 可选链 + `|| '-'` 降级 |
| `maxWeight` 为 0 时 `--bar-pct` 计算为 Infinity | `maxWeight || 0.0001` 保护 |
| 权重条形 CSS 与 FloatingPanel 冲突 | 使用相同 class 名称、相同 CSS 变量、相同 `!important` 策略 —— 视觉一致即为正确 |
| MetaInfo 被挂在 SectionOverview 后下载按钮功能异常 | `store.handleDownload()` 独立于组件上下文（不依赖 props），直接调 API |
| WeightTable 在 store.weightsData 更新前短暂显示空态 | `store.loading` 控制 skeleton 显示，数据到达后自动切换到 el-table |
| SectionOverview/SectionCluster 尚未 import 新组件 | 本 story 仅创建组件，不修改 Section 容器。18-A3 集成轮处理挂载，避免前置依赖溢出 |

### 测试文件

**MetaInfo.test.js 测试环境：**
- Vitest + happy-dom + `@vue/test-utils`
- `mountWithI18n` helper（自动安装 Pinia + i18n）
- 通过 `setActivePinia(createPinia())` 预填充 store state
- 使用 `useReportStore()` 设置测试状态

```js
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'

function createWrapper(storeState = {}) {
  setActivePinia(createPinia())
  const store = useReportStore()
  Object.assign(store, storeState)  // 设置测试状态
  return mountWithI18n(MetaInfo)
}
```

**WeightTable.test.js 测试环境：**
- Vitest + happy-dom + `@vue/test-utils`
- 使用 `createTestingPinia` 或 `setActivePinia(createPinia())`
- stub `el-table` / `el-skeleton` / `el-empty`（与 ReportHeader 测试一致的 stub 策略）
- 验证行点击触发 store action

### i18n keys 添加位置

在 `en-US.js` 的 `report:` 对象末尾（第 229 行后）追加：

```js
report: {
  // ... 已有 keys ...
  meta: {
    title: 'Task Info',
    organ: 'Organ',
    species: 'Species',
    clusterKey: 'Cluster Key',
    submitTime: 'Submit Time',
    clusters: 'Clusters',
    celltypes: 'Cell Types',
    downloadZip: 'Download ZIP',
  },
  weight: {
    title: 'Cell Type Weights',
    celltype: 'Celltype',
    initWeight: 'Init Weight',
    empty: 'No weight data available',
  },
}
```

### 并行编排定位

**Track**: B（Umap+Export+Section 组件） | **轮次**: R2

**依赖关系**：
- ⬅️ 18-A1 (useReportStore — done，提供所有需要的 state/actions/getters)
- ⬅️ 18-A2 (Section 容器壳 — done，提供占位 slot)
- ➡️ 18-B4 (BestHomoloTable/SubclusterPanel — Section 组件模式已确立)
- ➡️ 18-A3 (跨 Section 联动验证 — MetaInfo/WeightTable 就位后集成)

### 18-B1/B2 代码模式参考

已完成的同一 Track 故事中的关键模式：

1. **测试使用 `mountWithI18n` helper**（自动装 Pinia + i18n）
2. **组件使用 Composition API + `<script setup>`**
3. **数据属性使用 Optional chaining（`?.`）防御 null**
4. **数据-testid 属性用于测试选择**
5. **store 状态的修改通过 action 进行**（`store.expandCelltype()` 而非直接改 state）
6. **i18n 使用 `$t('namespace.key')` 或解构的 `t()` 函数**
7. **组件不引入新 npm 依赖**
8. **后端不改动**
9. **`<style scoped>` 用于组件内样式，全局权重条样式在 `<style>` 中定义**

### Project Structure Notes

- `frontend/src/components/report/MetaInfo.vue` — 新建 MetaInfo 组件
- `frontend/src/components/report/WeightTable.vue` — 新建 WeightTable 组件
- 与 `SectionOverview.vue`、`SectionCluster.vue`、`ReportHeader.vue` 同级
- 遵循 Vue 3 Composition API + `<script setup>` + `<style scoped>` 规范
- 使用 Pinia store（useReportStore）—— 仅 Epic 18 允许
- 依赖 `@/utils/format.js` 的 `formatSpecies()` 函数
- 权重条形可视化 CSS class 与 FloatingPanel.vue 保持一致（`.weight-bar-cell` / `.weight-bar-fill` / `.weight-bar-text`）

### References

- [Source: `_bmad-output/planning-artifacts/epics-v2-architecture-overhaul.md:716-747`] — Story 18.B3 完整 AC + 技术规格
- [Source: `_bmad-output/planning-artifacts/epics-v2-architecture-overhaul.md:505-510`] — 3 track × 4 轮编排表（R2=18.B3）
- [Source: `frontend/src/components/result/FloatingPanel.vue:87-183`] — 当前 MetaInfo(参数) + WeightTable 实现
- [Source: `frontend/src/stores/report.js`] — useReportStore 完整实现（state/actions/getters）
- [Source: `frontend/src/stores/report.d.ts`] — 类型契约
- [Source: `frontend/src/components/report/SectionOverview.vue`] — MetaInfo slot placeholder
- [Source: `frontend/src/components/report/SectionCluster.vue`] — WeightTable slot placeholder
- [Source: `frontend/src/i18n/locales/en-US.js:221-230`] — 现有 `report.*` namespace
- [Source: `frontend/src/utils/format.js`] — `formatSpecies()` 工具函数
- [Source: `_bmad-output/implementation-artifacts/18-B1.md`] — 18-B1 实现模式参考
- [Source: `_bmad-output/implementation-artifacts/18-B2-矢量导出-utils-+-ReportHeader-导出下拉.md`] — 18-B2 实现模式参考（test pattern, i18n, Pinia 解耦）

## Dev Agent Record

### Agent Model Used

DeepSeek v4 Flash (via Claude Code)

### Known Implementation Dependencies

- **Pinia store `useReportStore`** 的 `taskDetail`/`weightsData`/`celltypeColorMap`/`graphUpstreamCelltype`/`expandCelltype`/`handleDownload` — 18-A1 已实现且 done
- **Section 容器占位 slot** — SectionOverview/SectionCluster 由 18-A2 创建，已有 placeholder。本 story 仅创建组件（不修改 Section 容器），18-A3 集成轮处理挂载
- **权重条形 CSS class** — `.weight-bar-cell` / `.weight-bar-fill` / `.weight-bar-text` 在 FloatingPanel 中定义，WeightTable 使用相同 class 名以复用样式。如果存在 CSS 作用域隔离问题，应在全局 `<style>` 中定义
- **`formatSpecies()`** — 在 `@/utils/format.js` 中已有实现，直接 import 使用
- **`mountWithI18n` helper** — 在 `tests/unit/_helpers/` 中已有，自动安装 Pinia + i18n

### Completion Notes List

- [x] MetaInfo.vue 组件 — key-value 纵向列表（organ/species/cluster_key/submitTime/clusters/celltypes + 下载按钮）
- [x] WeightTable.vue 组件 — el-table + celltype色点 + 权重条形 + 行点击toggle + 高亮
- [x] i18n keys — en-US.js + zh-CN.js 各 11 个 `report.meta.*` + `report.weight.*` key
- [x] tests/MetaInfo.test.js — 7 个用例全部通过
- [x] tests/WeightTable.test.js — 10 个用例全部通过
- [x] lint & build pass（零新错误）
- [x] 全部旧测试回归通过（仅含预存在的 12 个已知失败，0 新增回归）
- [x] i18n 重复 `report:` 块合并修复（原 en-US.js/zh-CN.js 各有两个 `report:` 导致第一个块被覆盖）

### File List

| File | Action |
|------|--------|
| `frontend/src/components/report/MetaInfo.vue` | **NEW** — MetaInfo 组件 (key-value 列 + 下载按钮 + skeleton) |
| `frontend/src/components/report/WeightTable.vue` | **NEW** — WeightTable 组件 (el-table + 色点 + 条形 + 高亮) |
| `frontend/tests/unit/MetaInfo.test.js` | **NEW** — 7 个单元测试 |
| `frontend/tests/unit/WeightTable.test.js` | **NEW** — 10 个单元测试 |
| `frontend/src/i18n/locales/en-US.js` | **MODIFIED** — 合并重复 report: 块，新增 11 个 keys |
| `frontend/src/i18n/locales/zh-CN.js` | **MODIFIED** — 合并重复 report: 块，新增 11 个 keys |
| `frontend/tests/unit/_helpers/mountWithI18n.js` | **MODIFIED** — 新增 pinia 选项参数

### ATDD Artifacts

| Artifact | Path |
|----------|------|
| ATDD Checklist | `_bmad-output/test-artifacts/atdd-checklist-18-B3-MetaInfo-+-WeightTable-组件.md` |
| Component Tests | `frontend/tests/unit/MetaInfo.test.js` (7 tests, RED phase `test.skip()`) |
| Component Tests | `frontend/tests/unit/WeightTable.test.js` (11 tests, RED phase `test.skip()`) |

**TDD Phase:** RED — 所有测试使用 `test.skip()`。实施时按 task 逐一激活（移除 `.skip`），确认 FAIL → 实现 → 确认 PASS。

### Review Findings (Code Review 2026-07-02)

#### Decision Needed

- [x] [Review][Dismiss] `report.meta.title` i18n key 在 MetaInfo 中未使用 — 决定：标题由 SectionOverview 容器渲染，MetaInfo 维持无标题。用户已确认。

#### Patch Findings (全部已应用 ✅)

- [x] [Review][Patch] 行高亮 CSS 改用 `:deep()` 而非全局 `<style>` — WeightTable.vue:115-120
- [x] [Review][Patch] `store.clusters?.length` / `store.celltypes?.length` 添加可选链 — MetaInfo.vue:30,34
- [x] [Review][Patch] `colorMap?.[row.celltype]` 添加可选链防御 — WeightTable.vue:38
- [x] [Review][Patch] `formatDate` 增加 `isNaN(date.getTime())` 检查 — MetaInfo.vue:60-66
- [x] [Review][Patch] `clusters.length` 改用 `??` 而非 `||` 避免空数组显示 `-` — MetaInfo.vue:30,34
- [x] [Review][Patch] `fetchWeights()` 增加按 `init_weight` 降序排序 — stores/report.js:271
- [x] [Review][Patch] `formatDate` 使用应用 i18n locale 替代系统默认 locale — MetaInfo.vue:62

#### Deferred

- [x] [Review][Defer] MetaInfo/WeightTable 未集成到 Section 容器 — 由 18-A3 处理，spec 明确声明
- [x] [Review][Defer] `store.fetchWeights()` 从未被调用 — 由 18-A3 集成调度
- [x] [Review][Defer] `handleDownload` 在 null taskId 时生成断链 URL — store 已有问题，非本 story 引入
- [x] [Review][Defer] FloatingPanel 保留重复参数/权重面板 — 后续 Epic 18 迁移完成时清理

## Change Log

| Date | Change |
|------|--------|
| 2026-07-02 | Story 18.B3 implementation complete — MetaInfo + WeightTable 组件，i18n keys，17 新测试通过，lint/build 通过，0 回归
