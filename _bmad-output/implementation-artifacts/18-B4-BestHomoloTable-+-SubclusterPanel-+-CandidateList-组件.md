---
baseline_commit: f55ab98d539d15790f362e60cf0090264b32e7df
---

# Story 18.B4: BestHomoloTable + SubclusterPanel + CandidateList 组件

Status: done

## Story

As a **用户**,
I want **在报告页面中选择两个候选细胞类型并查看 Best Homolo 列表，以及执行细分分析**,
So that **我能在论文配图模式下完成细分工作流（选择候选细胞类型 → 生成细分 → 保存到全局），并且每个面板可独立截图用于论文**。

## Acceptance Criteria

**Given** 当前细分面板在 FloatingPanel 中用两个 el-select 选择 celltype，Best Homolo 表格在同一面板中

**When** 拆为 BestHomoloTable + SubclusterPanel + CandidateList 三个独立组件

**Then**

### AC1: BestHomoloTable.vue 组件

`frontend/src/components/report/BestHomoloTable.vue` 新建：

- **数据来源**：从 `useReportStore()` 读取 `bestHomoloList` getter + `highlightPath` state
- **el-table** 展示，列：Gene / Best Homolog（两列纯文本，不排序）
- **行点击** → 调用 `store.setHighlightPath({gene, homolo})` toggle
- **路径高亮行标记** — `store.highlightPath` 的 gene+homolo 匹配该行时，`background: var(--color-primary-light)`，与 WeightTable 高亮策略一致
- **空态 1**：`bestHomoloList` 为空且未选择 celltype（`graphUpstreamCelltype === null`）→ 显示 `el-empty` + 提示"先点击权重表中的一个细胞类型"
- **空态 2**：`bestHomoloList` 为空但已有 celltype 被选中 → 显示 `el-empty` + 提示"该细胞类型无最佳同源数据"
- **加载态**：`store.loading` 为 true 时 skeleton 占位
- **无需新的 API 调用**（bestHomoloList 已由 store getter 计算）
- **不接收 props** — 全部通过 store 获取

### AC2: SubclusterPanel.vue 组件

`frontend/src/components/report/SubclusterPanel.vue` 新建：

- **数据来源**：从 `useReportStore()` 读取 `subclusterCelltype1`/`subclusterCelltype2` state + `subclusterUmapData` state
- **Generate 按钮**：
  - 调用 `store.generateSubcluster()`（已有 action，POST `/api/tasks/{id}/refine`）
  - `disabled` 直到 `store.canGenerateSubcluster` 为 true
  - 生成后通过 `getRefineUmapData()` 获取细分 UMAP 数据并渲染 canvas
- **Save to Global 按钮**：
  - 有 `subclusterUmapData` 时显示
  - 调用 `store.saveSubcluster()`（已有 action，POST `/api/tasks/{id}/refine/save`）
  - 成功后显示已保存状态 + `$emit('saved')` 通知父组件
- **细分 UMAP Canvas**：
  - 生成成功后渲染 canvas（与 FloatingPanel 一致的 `renderSubclusterUmap` 逻辑）
  - DPR 感知，140×150px canvas
  - 复用 d3 色图 + 散点渲染
- **空态**：未选择 celltype 时显示空态提示
- **生成中状态**：按钮显示 loading + 骨架屏占位
- **保存后状态**：按钮变为已保存（`success` 类型，disabled）
- **错误状态**：显示错误消息

### AC3: CandidateList.vue 组件

`frontend/src/components/report/CandidateList.vue` 新建：

- **Props**：
  - `celltypes` (Array) — 候选列表（store.celltypes 或过滤后）
  - `colorMap` (Object) — `{celltype: color}`
  - `selected` (String|null) — 当前选中的 celltype
  - `side` (Number) — 1 或 2，标识是哪一列
- **渲染**：每行 = 色标点 + celltype 名称 + 权重条形（可选，从 store.weightsData 对应项的 init_weight 计算 `--bar-pct`）
- **选中行高亮** — `row === selected` 时 `background: var(--color-primary-light)`
- **点击** → emit `update:selected` 事件，由父组件处理设置 `store.subclusterCelltype1` 或 `store.subclusterCelltype2`
- **排除逻辑**：如果另一列已选中某 celltype，本列列表中排除该 celltype（不渲染）
- **过滤**：支持 `filterable` 搜索（可根据 `v-model` 或前端过滤）
- **空态**：无可用 celltype 时显示空提示

### AC4: 独立可测的 standalone 组件

三个组件均为独立可测的 standalone 组件：

- **不与 Section 容器耦合**：组件通过 store 读数据（BestHomoloTable/SubclusterPanel）或通过 props 接收数据（CandidateList）
- **不修改 SectionSubcluster.vue**：Section 内挂载由 18.A3 集成轮完成（与 18-B3 模式一致——MetaInfo/WeightTable 创建后由 18.A3 替换 Section 占位为实际组件）
- **集成契约**（18.A3 将按此绑定）：
  - `SectionSubcluster` 左栏挂载两个 `<CandidateList>`，分别绑定 `store.subclusterCelltype1` 和 `store.subclusterCelltype2`
  - `SectionSubcluster` 右栏上部挂载 `<BestHomoloTable>`，下部挂载 `<SubclusterPanel>`
  - CandidateList 的 `celltypes` / `colorMap` 从 store 读取
  - SectionSubcluster 挂载时调用 `store.fetchWeights()`（仅 onMounted）

### AC5: 原 FloatingPanel 交互保留

- BestHomoloTable 行点击展开/折叠行为与原 FloatingPanel 一致（toggle highlightPath）
- 当前高亮行跟随 `store.highlightPath`
- SectionSubcluster 中 Generate 按钮 disabled 逻辑与 FloatingPanel 一致
- 细分 UMAP 渲染与 FloatingPanel 一致（d3 scale + DPR-aware canvas）
- Save to Global 成功后权重表刷新（与 FloatingPanel 现有逻辑一致）

### AC6: i18n keys

i18n keys 在现有 locale 文件中已预定义（18-C3）。确认以下 key 存在且正确：

| key | en-US | zh-CN |
|-----|-------|-------|
| `report.bestHomolo.title` | "Best Homolog" | "最佳同源" |
| `report.bestHomolo.gene` | "Gene" | "基因" |
| `report.bestHomolo.homolo` | "Best Homolog" | "最佳同源" |
| `report.bestHomolo.emptySelect` | "Click a cell type in the weight table first" | "请先在权重表中选择一个细胞类型" |
| `report.bestHomolo.emptyNoData` | "No best homolog data for this cell type" | "该细胞类型无最佳同源数据" |
| `report.subcluster.title` | "Subcluster" | "细分" |
| `report.subcluster.generate` | "Generate Subcluster" | "生成细分" |
| `report.subcluster.save` | "Save to Global" | "保存到全局" |
| `report.subcluster.empty` | "Select two cell types to generate subcluster" | "选择两个细胞类型生成细分" |
| `report.subcluster.saved` | "Saved" | "已保存" |
| `report.candidate.side1` | "Cell Type 1" | "细胞类型 1" |
| `report.candidate.side2` | "Cell Type 2" | "细胞类型 2" |
| `report.candidate.title` | "Candidate Cell Types" | "候选细胞类型" |
| `report.candidate.empty` | "No candidate cell types available" | "无可用候选细胞类型"（需确认是否存在，若不存在则新增） |

**若 `report.bestHomolo.*` / `report.subcluster.*` / `report.candidate.*` namespace 不存在**，需同步创建（en-US.js + zh-CN.js）。

### AC7: 单元测试

- **`frontend/tests/unit/BestHomoloTable.test.js`** 新建，至少 **4 个用例**：
  1. 有 `bestHomoloList` 数据时渲染表格行
  2. 行点击触发 `store.setHighlightPath({gene, homolo})` 
  3. 当前高亮行（highlightPath 匹配）高亮样式生效
  4. 无 celltype 选中和空数据时显示空态

- **`frontend/tests/unit/SubclusterPanel.test.js`** 新建，至少 **4 个用例**：
  1. 未选择 celltype 时 Generate 按钮 disabled
  2. 选择两个 celltype 后 Generate 按钮 enabled
  3. 生成成功后渲染 UMAP canvas
  4. Save 成功后按钮变为已保存状态

- **`frontend/tests/unit/CandidateList.test.js`** 新建，至少 **4 个用例**：
  1. 渲染 celltype 行（row = celltypes.length）
  2. 选中行高亮样式
  3. 点击触发 update:selected 事件
  4. 排除另一列已选的 celltype

### AC8: 无回归

- 所有旧测试继续通过
- `npm run lint` 通过
- `npm run build` 通过
- FloatingPanel 中对应的 Best Homolo / Subcluster 面板保持不变（18-A3 集成轮删除 FloatingPanel）

## Tasks / Subtasks

- [x] **Task 1:** 创建 `frontend/src/components/report/BestHomoloTable.vue`（AC #1, #5, #6）
  - [x] 从 `useReportStore()` 读取 `bestHomoloList`/`highlightPath`/`graphUpstreamCelltype`/`loading`
  - [x] 实现 el-table：Gene + Best Homolog 两列
  - [x] 行点击 → `store.setHighlightPath({gene, homolo})`
  - [x] 路径高亮行使用 `:deep()` 穿透 + `!important`（复用 18-B3 模式）
  - [x] 空态 1（无 celltype 选中）+ 空态 2（celltype 选中但无数据）
  - [x] 加载态 skeleton
  - [x] 所有文本通过 `$t('report.bestHomolo.*')` 国际化

- [x] **Task 2:** 创建 `frontend/src/components/report/SubclusterPanel.vue`（AC #2, #5, #6）
  - [x] 从 `useReportStore()` 读取 `subclusterCelltype1`/`subclusterCelltype2`/`subclusterUmapData` state
  - [x] Generate 按钮（disabled until `canGenerateSubcluster`）
  - [x] Save to Global 按钮（有 umap data 时显示，成功后 disabled）
  - [x] 细分 UMAP Canvas 渲染（DPR-aware，复用 FloatingPanel 逻辑）
  - [x] 空态/加载中/错误态
  - [x] `$emit('saved')` 通知父组件
  - [x] 所有文本通过 `$t('report.subcluster.*')` 国际化

- [x] **Task 3:** 创建 `frontend/src/components/report/CandidateList.vue`（AC #3, #6）
  - [x] Props: `celltypes`/`colorMap`/`selected`/`side`
  - [x] 每行：色标点 + celltype 名 + 权重条形（从 store.weightsData 读取）
  - [x] 选中行高亮（`:deep()` + `!important`）
  - [x] 点击 → `emit('update:selected', celltype)`
  - [x] 排除另一列已选的 celltype
  - [x] 空态
  - [x] 所有文本通过 `$t('report.candidate.*')` 国际化

- [x] **Task 4:** i18n keys 确认/补充（AC #6）
  - [x] 检查 en-US.js 中 `report.bestHomolo.*` / `report.subcluster.*` / `report.candidate.*` 存在
  - [x] 检查 zh-CN.js 中对应 key 存在
  - [x] 补充缺失的 keys：`report.bestHomolo.emptySelect`、`report.bestHomolo.emptyNoData`、`report.candidate.empty`
  - [x] 若缺失 namespace 则同步创建

- [x] **Task 5:** 单元测试（AC #7）
  - [x] 新建 `frontend/tests/unit/BestHomoloTable.test.js`（10 用例，全部通过）
  - [x] 新建 `frontend/tests/unit/SubclusterPanel.test.js`（16 用例，全部通过）
  - [x] 新建 `frontend/tests/unit/CandidateList.test.js`（20 用例，全部通过）
  - [x] 所有旧测试回归通过（12 个 pre-existing 失败无关）

- [x] **Task 6:** 回归验证（AC #8）
  - [x] `npm run lint` 无错误
  - [x] `npm run build` 无错误

## Dev Notes

### 当前代码状态（关键上下文）

#### FloatingPanel.vue 中的 Best Homolo 面板（BestHomoloTable 原型）

当前 Best Homolo 在 FloatingPanel 中为 el-table，接收来自 props 的外部数据：

```html
<el-table :data="bestHomoloList" size="small" :max-height="tableMaxHeight"
  style="width: 100%"
  :row-class-name="bestHomoloRowClassName"
  @row-click="handleBestHomoloRowClick">
  <el-table-column prop="gene" label="Gene" />
  <el-table-column prop="homolo" label="Best Homolo" />
</el-table>
```

当前交互（FloatingPanel）：
```js
function handleBestHomoloRowClick(row) {
  if (!row || !row.gene || !row.homolo) return
  emit('highlight-path-change', { gene: row.gene, homolo: row.homolo })
}

function bestHomoloRowClassName({ row }) {
  const hp = props.highlightPath
  return hp && row && row.gene === hp.gene && row.homolo === hp.homolo
    ? 'best-homolo-row-active'
    : ''
}
```

BestHomoloTable 改造要点：
- `emit('highlight-path-change')` → `store.setHighlightPath({gene, homolo})`
- `props.highlightPath` → `store.highlightPath`
- `props.bestHomoloList` → `store.bestHomoloList`（getter 已实现）
- `props.graphUpstream` → `store.graphUpstreamCelltype`

#### FloatingPanel.vue 中的 Subcluster 面板（SubclusterPanel + CandidateList 原型）

当前 Subcluster 区域有两个 el-select + Generate/Save 按钮 + canvas：

```html
<!-- 两个候选细胞类型选择器 -->
<el-select v-model="subclusterCelltype1" ...>
  <el-option v-for="ct in celltype1Options" ...>
    <!-- weight-bar-option 渲染 -->
  </el-option>
</el-select>
<el-select v-model="subclusterCelltype2" ...>
  <el-option v-for="ct in celltype2Options" ...>
    <!-- weight-bar-option 渲染 -->
  </el-option>
</el-select>
<!-- Generate / Save 按钮 -->
<el-button :disabled="!canGenerateSubcluster || subclusterLoading" ...>
  Generate Subcluster
</el-button>
<el-button v-if="subclusterUmapData" ...>Save to Global</el-button>
<!-- 细分 UMAP -->
<canvas v-if="subclusterUmapData" ref="subclusterCanvasRef" class="subcluster-umap" />
```

#### Store 已提供的能力（18-A1 done）

```js
// State
store.subclusterCelltype1     // ref(null) — 候选细胞类型 1
store.subclusterCelltype2     // ref(null) — 候选细胞类型 2  
store.subclusterUmapData      // ref([]) — 细分 UMAP 数据
store.weightsData             // ref(null) — 当前 cluster 权重数据 [{celltype, init_weight}]
store.celltypes               // ref([]) — 所有细胞类型
store.highlightPath           // ref(null) — 当前高亮路径 {gene, homolo, celltype}
store.graphUpstreamCelltype   // ref(null) — 当前展开的 celltype
store.loading                 // ref(true)

// Getters
store.bestHomoloList          // computed — 根据 graphUpstreamCelltype 计算 bestHomolo 列表
store.celltypeColorMap        // computed — {celltype: color}
store.canGenerateSubcluster   // computed — subclusterCelltype1 && subclusterCelltype2
store.maxWeight               // computed — 权重最大值（用于 bar 百分比）

// Actions
store.setHighlightPath({gene, homolo})   // toggle 高亮路径
store.generateSubcluster(ct1, ct2)       // POST /api/tasks/{id}/refine
store.saveSubcluster()                   // POST /api/tasks/{id}/refine/save
store.fetchWeights()                     // 拉取权重数据
store.expandCelltype(celltype)           // expandCelltype toggle
```

#### Section 容器占位（18-A2 done）

`SectionSubcluster.vue` 目前有 3 个占位 slot：
```html
<div class="sub-grid">
  <div data-testid="candidate-list-1-slot">...</div>  <!-- CandidateList side=1 -->
  <div data-testid="candidate-list-2-slot">...</div>  <!-- CandidateList side=2 -->
</div>
<div data-testid="subcluster-panel-slot">...</div>     <!-- BestHomoloTable + SubclusterPanel -->
```

本 story 的组件将由 18.A3 集成轮替换这些占位为实际组件（详见下方"组件集成规划"）。

#### 组件集成规划（18.A3 执行）

| 组件 | 挂载位置 | 集成方式 |
|------|----------|---------|
| BestHomoloTable | SectionSubcluster 右栏上部 | store 直接读取 |
| SubclusterPanel | SectionSubcluster 右栏下部 | store 直接读取，emit `saved` |
| CandidateList (side=1) | SectionSubcluster 左栏左侧 | props: celltypes/colorMap, v-model → store.subclusterCelltype1 |
| CandidateList (side=2) | SectionSubcluster 左栏右侧 | props: celltypes/colorMap, v-model → store.subclusterCelltype2，排除已选的 celltype1 |

#### 依赖关系

| 依赖 | 状态 | 说明 |
|------|------|------|
| useReportStore (18-A1) | ✅ done | 所有需要的 state/actions/getters 已就位 |
| SectionSubcluster 占位 (18-A2) | ✅ done | 含 candidate-list-1, candidate-list-2, subcluster-panel 三个 slot，供 18.A3 挂载 |
| i18n keys (18-C3) | ✅ done | report.bestHomolo.* / report.subcluster.* / report.candidate.* 已预定义 |
| FloatingPanel 实现 | 🟢 参考 | 原型代码在 FloatingPanel.vue（可参考 el-select 逻辑 + canvas 渲染） |

### 🚨 组件解耦策略

**BestHomoloTable** 从 store 读取数据（不接收 props），**SubclusterPanel** 从 store 读取数据，**CandidateList** 接收 props（供 SectionSubcluster 绑定 store 数据）：

```
SectionSubcluster.vue
├── CandidateList (side=1)
│     props: celltypes=store.celltypes
│            colorMap=store.celltypeColorMap
│            selected=store.subclusterCelltype1
│     emit: update:selected → set subclusterCelltype1
│
├── CandidateList (side=2)
│     props: celltypes=filtered (排除 side1 已选的)
│            colorMap=store.celltypeColorMap
│            selected=store.subclusterCelltype2
│     emit: update:selected → set subclusterCelltype2
│
├── BestHomoloTable
│     从 store 直接读取
│
└── SubclusterPanel
│     从 store 直接读取
│     emit: saved → 刷新权重
```

### 🚨 实现的注意事项

1. **数据流方向**：CandidateList 是用 props/emit 的受控组件（父组件持有 state），BestHomoloTable 和 SubclusterPanel 是从 store 自读取的组件（store 持有 state）。两者设计不同但都是 Epic 18 内允许的模式。

2. **wegihtsData 在挂载时获取**：SectionSubcluster 挂载后调用 `store.fetchWeights()`。注意 store 中已有 fetchWeights action，需在 section 挂载时（onMounted）触发，而不是在 watcher 中反复触发。

3. **细分 UMAP canvas 渲染**：参考 FloatingPanel.vue 中的 `renderSubclusterUmap()` 方法（lines 656-698），核心逻辑一致（DPR 缩放 + d3 scale + 散点渲染）。可提取为共享工具函数，或直接在 SubclusterPanel 中实现。

4. **排除逻辑**：CandidateList 侧 1 排除侧 2 已选 celltype，侧 2 排除侧 1 已选 celltype。排除逻辑在 SectionSubcluster 中实现（通过 computed 过滤 `store.celltypes`），再作为 prop 传给 CandidateList。

5. **权重条形**：CandidateList 中每行的权重条形与 FloatingPanel 的 `.weight-bar-option` 样式一致。在 CandidateList 中复用相同的 CSS class（`.weight-bar-fill` / `.weight-bar-option`）。

6. **store.generateSubcluster 的签名**：当前 store action `generateSubcluster(ct1, ct2)` 调用 POST `/api/tasks/{id}/refine`，**不返回 UMAP 数据**。而 SubclusterPanel 需要细分 UMAP 数据（`getRefineUmapData`），FloatingPanel 中原是两步一起调用的（先 refine API → 再 getRefineUmapData）。建议 SubclusterPanel **不直接调用 store.generateSubcluster**，而是自行实现"生成+拉数据"流程：
   - 调用 `getRefineUmapData(taskId, selectedCluster, ct1, ct2)`（该 API 内部同时触发 refine 计算和返回 UMAP 数据）
   - 使用**本地 `ref()`** 存储返回的 UMAP 数据，而非 `store.subclusterUmapData`（store 中该值无 setter action，且生命周期与 FloatingPanel 不一致）

7. **`store.subclusterUmapData` 无 setter action**：store 声明了 `subclusterUmapData = ref([])` 并暴露在 return 中，但没有任何 action 可以设置它。这是供 FloatingPanel 等已有组件直接改值的遗留状态。**SubclusterPanel 应使用本地 `ref` 管理 UMAP 数据**，不需要写入 store。

### CandidateList.vue 实现指南

```vue
<template>
  <div class="candidate-list" data-testid="candidate-list">
    <div class="candidate-list-header">
      {{ side === 1 ? $t('report.candidate.side1') : $t('report.candidate.side2') }}
    </div>
    <el-empty v-if="celltypes.length === 0"
      :description="$t('report.candidate.empty')" />
    <div v-else class="candidate-items">
      <div v-for="ct in celltypes" :key="ct"
        class="candidate-item"
        :class="{ 'candidate-item-active': ct === selected }"
        @click="handleClick(ct)">
        <span class="candidate-dot"
          :style="{ backgroundColor: colorMap?.[ct] || '#999' }" />
        <span class="candidate-name">{{ ct }}</span>
        <div class="weight-bar-option"
          :style="{ '--bar-pct': `${((weightMap[ct] || 0) / maxWeight) * 100}%` }">
          <span class="weight-bar-fill" />
          <span class="weight-bar-value">{{ (weightMap[ct] || 0).toFixed(4) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
// 排除逻辑由父组件（SectionSubcluster）预过滤 celltypes prop 实现：
// - side=1 的 CandidateList 排除 store.subclusterCelltype2
// - side=2 的 CandidateList 排除 store.subclusterCelltype1
// CandidateList 本身不感知排除逻辑，只渲染收到的 celltypes 列表

const props = defineProps({
  celltypes: { type: Array, default: () => [] },
  colorMap: { type: Object, default: () => ({}) },
  selected: { type: String, default: null },
  side: { type: Number, default: 1 },
  weightsData: { type: Array, default: () => [] },
  maxWeightVal: { type: Number, default: 0.0001 },
})

const emit = defineEmits(['update:selected'])

const weightMap = computed(() => {
  const map = {}
  props.weightsData.forEach(w => { map[w.celltype] = w.init_weight || 0 })
  return map
})

function handleClick(celltype) {
  emit('update:selected', celltype)
}
</script>

<style scoped>
.candidate-list-header {
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-sm);
  padding: 8px 0;
  color: var(--color-accent);
}
.candidate-items {
  max-height: 240px;
  overflow-y: auto;
}
.candidate-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}
.candidate-item:hover {
  background: var(--color-border-light);
}
.candidate-item-active {
  background: var(--color-primary-light) !important;
}
.candidate-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.candidate-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-size-sm);
}
</style>
<!-- 全局样式：权重条形（与 FloatingPanel 共用） -->
<style>
.weight-bar-option {
  position: relative;
  display: flex;
  align-items: center;
  width: 80px;
  min-height: 18px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
  flex-shrink: 0;
}
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 0 2px 2px 0;
  pointer-events: none;
}
.weight-bar-value {
  position: relative;
  z-index: 1;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
</style>
```

### BestHomoloTable.vue 实现参考

BestHomoloTable 的设计与 WeightTable（18-B3 完成）几乎一致：

- `el-table` 展示
- 从 `useReportStore()` 读取数据
- 行点击 → store action
- 高亮行使用 `:deep()` + `!important`
- 使用 `$t('report.bestHomolo.*')` 国际化

```vue
<template>
  <div class="best-homolo-table" data-testid="best-homolo-table">
    <el-skeleton v-if="store.loading" :rows="4" animated />
    <template v-else-if="!store.graphUpstreamCelltype">
      <el-empty :description="$t('report.bestHomolo.emptySelect')" />
    </template>
    <template v-else-if="homoloList.length === 0">
      <el-empty :description="$t('report.bestHomolo.emptyNoData')" />
    </template>
    <el-table v-else :data="homoloList" size="small" style="width: 100%"
      :row-class-name="rowClassName"
      @row-click="handleRowClick">
      <el-table-column :label="$t('report.bestHomolo.gene')" prop="gene" />
      <el-table-column :label="$t('report.bestHomolo.homolo')" prop="homolo" />
    </el-table>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

const homoloList = computed(() => store.bestHomoloList)

function handleRowClick(row) {
  if (!row?.gene || !row?.homolo) return
  store.setHighlightPath({ gene: row.gene, homolo: row.homolo })
}

function rowClassName({ row }) {
  const hp = store.highlightPath
  return hp && row && row.gene === hp.gene && row.homolo === hp.homolo
    ? 'best-homolo-row-active'
    : ''
}
</script>

<style scoped>
.best-homolo-table { width: 100%; }
</style>
<!-- Global style for row highlight — matches FloatingPanel's bestHomolo CSS -->
<style>
.el-table__body tr.best-homolo-row-active > td.el-table__cell {
  background-color: var(--color-primary-light) !important;
}
.el-table__body tr.best-homolo-row-active:hover > td.el-table__cell {
  background-color: var(--color-primary-lighter) !important;
}
</style>
```

### SubclusterPanel.vue 实现参考

核心逻辑：细分生成 → 拉 UMAP 数据 → 渲染 Canvas。

注意：**不直接调用 `store.generateSubcluster()`**，因为该 action 只调 refine API 不返回 UMAP 数据。需参考 FloatingPanel 模式自行实现"生成+拉数据"两步流程。

关键代码段（从 FloatingPanel.vue 提取）：
```js
import { getRefineUmapData, saveRefineToGlobal } from '@/api/results'

async function generateSubcluster() {
  if (!store.canGenerateSubcluster || !store.taskId) return
  loading.value = true
  error.value = null
  
  try {
    const data = await getRefineUmapData(
      store.taskId,
      store.selectedCluster,
      store.subclusterCelltype1,
      store.subclusterCelltype2,
    )
    subclusterUmapData.value = data
    nextTick(() => renderSubclusterUmap(data))
  } catch (e) {
    error.value = 'Generation failed'
  } finally {
    loading.value = false
  }
}

async function saveSubclusterToGlobal() {
  // 构造 type_str，与 FloatingPanel 一致
  const celltypes = [store.subclusterCelltype1, store.subclusterCelltype2]
    .filter(Boolean)
    .sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
  const typeStr = celltypes.join('__')
  
  try {
    await saveRefineToGlobal(store.taskId, store.selectedCluster, typeStr)
    saved.value = true
    emit('saved')
  } catch (e) {
    error.value = 'Save failed'
  }
}
```

### i18n keys 确认

现有 locale 文件中的 keys（18-C3 已预定义）：

**en-US.js:**
```js
bestHomolo: {
  title: 'Best Homolog',
  gene: 'Gene',
  homolo: 'Best Homolog',
},
subcluster: {
  title: 'Subcluster',
  generate: 'Generate Subcluster',
  save: 'Save to Global',
  empty: 'Select two cell types to generate subcluster',
  saved: 'Saved',
},
candidate: {
  side1: 'Cell Type 1',
  side2: 'Cell Type 2',
  title: 'Candidate Cell Types',
},
```

**如缺少以下 key，需补充：**
- `report.bestHomolo.emptySelect` — "Click a cell type in the weight table first"
- `report.bestHomolo.emptyNoData` — "No best homolog data for this cell type"
- `report.candidate.empty` — "No candidate cell types available"

### 测试文件

**测试环境**（与 18-B3 一致）：
- Vitest + happy-dom + `@vue/test-utils`
- `mountWithI18n` helper（自动安装 Pinia + i18n）
- 使用 `setActivePinia(createPinia())` + `useReportStore()` 预填充 store state

### 并行编排定位

| 属性 | 值 |
|------|-----|
| **Track** | B（Umap+Export+Section 组件） |
| **轮次** | R3 |
| **依赖** | ⬅️ 18-A1 (Store 契约) ⬅️ 18-B3 (Section 组件模式) |
| **产出** | ➡️ 18-A3 (跨 Section 联动验证 — 集成本 story 产出) |

### 已知预防措施

| 风险 | 预防措施 |
|------|---------|
| `store.bestHomoloList` 在 `graphUpstreamCelltype` 为 null 时为空数组 | 模板中分别处理空态 1（无 celltype 选中）和空态 2（有 celltype 但无数据） |
| `store.weightsData` 在 SectionSubcluster 挂载时尚未加载 | onMounted 中一次性调用 `store.fetchWeights()` |
| `store.generateSubcluster()` 不返回 UMAP 数据 | SubclusterPanel 直接调用 `getRefineUmapData()` API，不依赖 store action |
| CandidateList 权重条形 CSS 与 FloatingPanel 冲突 | 使用相同的 class 名称（`.weight-bar-option` / `.weight-bar-fill`），全局 `<style>` 定义 |
| SectionSubcluster 修改后破坏原有布局 | 保持 `sub-grid` 布局 + `report-cell-left/right` 结构，仅替换占位为实际组件 |
| 细分生成成功后 store 状态未同步 | SubclusterPanel emit 'saved' → SectionSubcluster 处理 → 刷新权重/视图数据 |
| `report.bestHomolo.emptySelect` / `report.bestHomolo.emptyNoData` / `report.candidate.empty` i18n keys 在 en-US.js 和 zh-CN.js 中不存在 | Task 4 中需同步新增这些 key；BestHomoloTable 模板中引用前先确认 key 存在，否则 fallback 到硬编码文本 |

### References

- [Source: `_bmad-output/planning-artifacts/epics-v2-architecture-overhaul.md:750-786`] — Story 18.B4 完整 AC + 技术规格
- [Source: `_bmad-output/planning-artifacts/epics-v2-architecture-overhaul.md:505-510`] — 3 track × 4 轮编排表（R3=18.B4）
- [Source: `frontend/src/components/result/FloatingPanel.vue:186-338`] — 当前 Best Homolo + Subcluster 实现
- [Source: `frontend/src/stores/report.js`] — useReportStore 完整实现
- [Source: `frontend/src/stores/report.d.ts`] — 类型契约
- [Source: `frontend/src/utils/compute-best-homolo.js`] — `parseWeightedGraph()`/`computeBestHomolo()` 工具函数
- [Source: `frontend/src/components/report/SectionSubcluster.vue`] — Subcluster 占位容器
- [Source: `frontend/src/api/results.js:69-155`] — `getRefineUmapData()`/`saveRefineToGlobal()` API
- [Source: `frontend/src/i18n/locales/en-US.js:262-282`] — 现有 report.bestHomolo/subcluster/candidate keys
- [Source: `_bmad-output/implementation-artifacts/18-B3-MetaInfo-+-WeightTable-组件.md`] — 18-B3 实现模式参考（组件/测试/CSS 模式）

### ATDD Artifacts

- **Checklist**: `_bmad-output/test-artifacts/atdd-checklist-18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件.md`
- **Tests (Red Phase)**:
  - `frontend/tests/unit/BestHomoloTable.test.js` — 10 test.skip() 用例
  - `frontend/tests/unit/SubclusterPanel.test.js` — 17 test.skip() 用例
  - `frontend/tests/unit/CandidateList.test.js` — 21 test.skip() 用例
- **TDD 激活流程**: 开发每个 task 时，删除对应测试文件的 `test.skip()` → 确认 FAIL → 实现组件 → 确认 PASS → 重构

## Previous Story Intelligence (18-B3)

### 关键学习

1. **Store 直接读取模式已确立** — MetaInfo 和 WeightTable 均从 `useReportStore()` 读取数据（不接收 props），18-B4 的 BestHomoloTable 和 SubclusterPanel 同理
2. **CandidateList 需使用 props** — 因为 SectionSubcluster 需要为两列传递不同的 `selected` 绑定和 `excludeCelltype`
3. **`:deep()` + `!important` 行高亮模式** — `el-table` 行高亮使用 `:deep(.el-table__body tr.weight-row-active > td.el-table__cell)` + `!important`，已在 18-B3 code review 中确认为标准模式
4. **mountWithI18n helper** — 在 `tests/unit/_helpers/` 中已有，自动安装 Pinia + i18n
5. **测试使用 `setActivePinia(createPinia())`** — 预填充 store state 后 mount 组件
6. **i18n keys 预定义** — `report.bestHomolo.*` / `report.subcluster.*` / `report.candidate.*` 已在 18-C3 中预定义，需确认存在性
7. **组件自包含性** — MetaInfo/WeightTable 设计为独立于 Section 容器的 self-contained 组件（Section 容器只负责 import 和布局定位）

### 18-B3 Code Review 模式延续

- 行高亮 CSS 使用 `:deep()` 而非全局 `<style>`（针对 el-table 行的情况）
- `?.` 可选链防御 null/undefined 访问
- `formatDate` 检查 `isNaN(date.getTime())`
- `??` 而非 `||` 防止空数组显示 fallback
- 权重条形全局 CSS 定义在 `<style>`（非 scoped）中

## Git Intelligence Summary

### 最近提交（当前分支：workerB）

| 提交 | 关联 |
|------|------|
| `e854d1a finish story18-B3` | 前置故事完成 |
| `0cebe6e finish story18-C3` | i18n keys 预定义 |
| `cf8554e finish story18-B2` | 同 Track 前置故事 |

### 相关文件变更模式

- `frontend/src/components/report/` — 新组件都放此目录（与 MetaInfo/WeightTable 同级）
- `frontend/src/i18n/locales/en-US.js` / `zh-CN.js` — i18n keys 追加
- `frontend/tests/unit/` — 测试文件与组件 1:1 对应

### 项目結構注意事项

- **Pinia 仅用于 ReportPage 系列组件** — `useReportStore()` 仅在 `components/report/` 和 `views/ReportPage.vue` 中使用，不要在 LabDashboard 或其他地方使用
- **Section 容器不接收业务 props** — 只接收 store 引用，避免 prop drilling
- **后端不改动** — 所有 API 调用通过 store 或现有 api/results.js 函数

## Change Log

| Date | Change |
|------|--------|
| 2026-07-02 | Story 18.B4 created — BestHomoloTable + SubclusterPanel + CandidateList 组件，i18n keys 确认，SectionSubcluster 集成 |
| 2026-07-03 | BestHomoloTable + SubclusterPanel + CandidateList 组件实现完成; i18n keys 补充; 46 测试通过; lint+build 通过 |

## Dev Agent Record

### Debug Log

- Initial implementation of BestHomoloTable.vue, SubclusterPanel.vue, CandidateList.vue
- i18n keys: `report.bestHomolo.emptySelect`, `report.bestHomolo.emptyNoData`, `report.candidate.empty` added to en-US.js and zh-CN.js
- SubclusterPanel: Fixed v-if/v-else issue with save button (unified to single button with conditional text)
- SubclusterPanel: Fixed generate button disabled condition to not disable after success

### Implementation Plan

1. **BestHomoloTable**: Store-driven el-table component reading `useReportStore()`. Handles loading skeleton, 2 empty states (no celltype selected vs no data), row click → `store.setHighlightPath()`, active row highlight via `:deep()` + `!important`.

2. **SubclusterPanel**: Store-driven component with local ref for UMAP data. Generate button calls `getRefineUmapData()` API directly (not store action, per Dev Notes). Save button calls `saveRefineToGlobal()`. Canvas rendering reuses FloatingPanel's DPR-aware d3 pattern.

3. **CandidateList**: Props-driven component. Renders colored dot + celltype name + weight bar per row. Exclude logic handled by parent. Emits `update:selected` on click.

### Completion Notes

- 3 new report components created under `frontend/src/components/report/`
- 46 new tests total (10+16+20) — all pass
- npm run lint: pass
- npm run build: pass
- 12 pre-existing test failures (format.js color values, router-convergence, FloatingPanel/UmapCanvas mocks) unchanged — not related to 18-B4 changes

## File List

### New
- `frontend/src/components/report/BestHomoloTable.vue`
- `frontend/src/components/report/SubclusterPanel.vue`
- `frontend/src/components/report/CandidateList.vue`

### Modified
- `frontend/src/i18n/locales/en-US.js` — added `report.bestHomolo.emptySelect`, `report.bestHomolo.emptyNoData`, `report.candidate.empty`
- `frontend/src/i18n/locales/zh-CN.js` — added `report.bestHomolo.emptySelect`, `report.bestHomolo.emptyNoData`, `report.candidate.empty`

### Test Files (pre-existing, activated by removing .skip)
- `frontend/tests/unit/BestHomoloTable.test.js`
- `frontend/tests/unit/SubclusterPanel.test.js`
- `frontend/tests/unit/CandidateList.test.js`

## Review Findings (2026-07-03)

### decision-needed
- [x] [Review][Decision] AC3: CandidateList 添加 filterable 搜索框 — 团队确认需在组件内部实现 `<el-input>` 搜索过滤 (2026-07-03)
- [ ] [Review][Patch] CandidateList: 实现 filterable 搜索框（根据 AC3 决议）

### patch
- [x] [Review][Patch] CandidateList: 实现 filterable 搜索框（根据 AC3 决议）
- [x] [Review][Patch] SubclusterPanel: Canvas 双重渲染 — 移除 generateSubcluster() 中显式 nextTick 调用 [SubclusterPanel.vue:105]
- [x] [Review][Patch] SubclusterPanel: 异常信息被吞没 — 使用 e.message + i18n keys [SubclusterPanel.vue:107,172]
- [x] [Review][Patch] SubclusterPanel: UMAP 空数组绕过守卫 — 改用 `?.length` 检查 [SubclusterPanel.vue:134]
- [x] [Review][Patch] SubclusterPanel: Canvas 零尺寸 — 添加 rect.width/height 为零时提前返回 [SubclusterPanel.vue:117-122]
- [x] [Review][Patch] CandidateList: maxWeightVal=0 除零 — safeBarPct 函数 Math.max 保护 [CandidateList.vue:31]
- [x] [Review][Patch] SubclusterPanel: 缺少 onUnmounted 清理 — 添加 isDestroyed 标志 [SubclusterPanel.vue:73-75]
- [x] [Review][Patch] BestHomoloTable: rowClassName 添加 row?.gene guard [BestHomoloTable.vue:47]
- [x] [Review][Patch] CandidateList: init_weight 负值绕过 — Math.max + ?? 替代 || [CandidateList.vue:57]
- [x] [Review][Patch] AC5: 组件 generate 按钮 disabled 逻辑 — store.canGenerateSubcluster 增加 ct1!==ct2 检查 [report.js:83-85]
- [x] [Review][Patch] SubclusterPanel: 集群切换竞态 — generatingCluster 标记，API 返回后校验 [SubclusterPanel.vue:82-88,90-111]
- [x] [Review][Patch] SubclusterPanel: 保存流程陈旧状态 — clusterAtRequest 守卫 [SubclusterPanel.vue:82-88,158-176]
- [x] [Review][Patch] BestHomoloTable: homoloList 添加 `|| []` null 防护 [BestHomoloTable.vue:43]
- [x] [Review][Patch] SubclusterPanel: getContext 失败 — 设置 error 状态 [SubclusterPanel.vue:125-127]
- [x] [Review][Patch] CandidateList: 长 celltype 溢出 — 添加 min-width: 60px [CandidateList.vue:111]
- [x] [Review][Patch] BestHomoloTable: 添加 row-key="gene" prop [BestHomoloTable.vue:18]
- [x] [Review][Patch] BestHomoloTable.test: 行点击守卫增加 not.toHaveBeenCalled 断言 [BestHomoloTable.test.js:133-144]
- [x] [Review][Patch] BestHomoloTable.test: 活跃行断言改为 toBe(1) [BestHomoloTable.test.js:161]
- [x] [Review][Patch] CandidateList.test: 添加 maxWeightVal=0 及 null 边界测试 [CandidateList.test.js]
- [x] [Review][Patch] SubclusterPanel.test: 添加集群切换竞态测试 (generate + save) [SubclusterPanel.test.js]

### defer
- [x] [Review][Defer] en-US.js/zh-CN.js: report.weight i18n keys 重复 — MetaInfo 和 WeightTable 共用 weight 命名空间导致后定义的覆盖前者 [en-US.js:243-261 / zh-CN.js:238-256] — 预存问题（18-B3 引入），非本次变更导致

### dismiss (3)
- Non-scoped `<style>` 全局样式污染 — 故意设计（与 FloatingPanel 共用 weight-bar class）
- CandidateList side prop fallback — 正常设计，非 1 则视为 2
- 其他低信噪比发现已过滤
