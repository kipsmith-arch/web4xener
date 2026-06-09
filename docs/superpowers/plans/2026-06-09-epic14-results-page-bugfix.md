# Story 16.1: Epic 14 结果展示页面 Bug 修复 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 `/result/{taskId}` 页面 4 个独立根因 (FloatingPanel 拖拽镜像 / 权重 API + 字段 / Table 视图数据流 / Graph 视图占位) + 1 个 sprint-status 真相修复,使 3 个用户报告的 bug 全部解决。

**Architecture:** 纯前端修复 (后端 `results.py:142-213` 端点契约正确)。2 个源文件 (FloatingPanel.vue, ResultPage.vue) 修语义/接 API/接组件,1 个新组件 import (GeneCelltypeGraph),1 个新静态守卫测试 (static-source-checks-16-1.test.js),1 个 sprint-status.yaml 真相校验。Epic 15 retro 的 "静态源码检查 > mount 行为测试" 协议 → Task 5 静态守卫覆盖所有回归点。

**Tech Stack:** Vue 3.3.4 (Composition API + `<script setup>`) + Element Plus 2.3.14 + Vitest 1.x (含 `node:fs` + `ripgrep` 静态守卫) + js-yaml (间接依赖,sprint-status 解析)。

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/src/components/result/FloatingPanel.vue` | **MODIFY** | 拖拽语义 (rename `panelX` → `panelRightOffset`, 反转 onDrag 公式) + 权重 API 改用 `getCelltypeWeight` + 模板字段 `init_weight` + `selectedCluster` prop + watch 触发清空 weightsData |
| `frontend/src/views/ResultPage.vue` | **MODIFY** | 引入 `GeneCelltypeGraph` + `getGeneGraph` API + `gene-graph` cluster 参数 + watch 双源 (taskId + cluster) + 给 FloatingPanel 传 `:selected-cluster` + graph 分支条件渲染 |
| `frontend/tests/unit/static-source-checks-16-1.test.js` | **CREATE** | 8 个 describe 块,grep + rg + node:fs 静态守卫覆盖 8 个回归点 (5.1-5.5 + 5.3b) |
| `_bmad-output/implementation-artifacts/sprint-status.yaml` | **VERIFY (AC4)** | 14-7/14-8: in-progress, epic-14: in-progress, epic-16 + 16-1: 已就位, last_updated: 2026-06-09 — 大概率 story 创建时已写入,本 plan Task 4 做最终验证 + 防止后续回归 |
| `frontend/src/components/GeneCelltypeGraph.vue` | **NO CHANGE** | 762 行现有组件,内部 ResizeObserver,本 story 仅 wire-in 不修改 |

---

### Task 1: 修复 FloatingPanel 拖拽镜像 (AC: #1)

**Files:**
- Modify: `frontend/src/components/result/FloatingPanel.vue:259,264,289-292,359,374-378`
- Test: `frontend/tests/unit/static-source-checks-16-1.test.js` (Task 5 创建,本 Task 先 stub `describe`)

- [ ] **Step 1.1: 在 static-source-checks-16-1.test.js 写入 FloatingPanel 拖拽语义失败守卫**

在 `static-source-checks-16-1.test.js` 顶部添加 `describe('Task 1: FloatingPanel 拖拽语义')` 块,先 grep 验证当前文件含 `panelX` (标识 bug 未修):

```javascript
import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const FLOATING_PANEL = resolve(FRONTEND_DIR, 'src/components/result/FloatingPanel.vue')
const RESULT_PAGE = resolve(FRONTEND_DIR, 'src/views/ResultPage.vue')
const SPRINT_STATUS = resolve(__dirname, '../../../_bmad-output/implementation-artifacts/sprint-status.yaml')

function readSrc(p) { return readFileSync(p, 'utf-8') }
function scriptBlock(src) {
  const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  return m ? m[1] : ''
}
function templateBlock(src) {
  const m = src.match(/<template[^>]*>([\s\S]*?)<\/template>/)
  return m ? m[1] : ''
}

describe('Task 1: FloatingPanel 拖拽语义 (AC1)', () => {
  let fpScript
  beforeAll(() => { fpScript = scriptBlock(readSrc(FLOATING_PANEL)) })

  test('1.1 panelX 已被重命名为 panelRightOffset (距右边缘距离)', () => {
    expect(fpScript).not.toMatch(/\bpanelX\b/)
    expect(fpScript).toMatch(/const\s+panelRightOffset\s*=\s*ref\(/)
  })

  test('1.2 panelStyle computed 保持 right: panelRightOffset 不变', () => {
    expect(fpScript).toMatch(/right:\s*`\$\{panelRightOffset\.value\}px`/)
  })

  test('1.3 onDrag 公式: panelRightOffset = Math.max(0, dragStartRightOffset - deltaX)', () => {
    expect(fpScript).toMatch(
      /panelRightOffset\.value\s*=\s*Math\.max\(\s*0\s*,\s*dragStartRightOffset\.value\s*-\s*deltaX\s*\)/
    )
    expect(fpScript).toMatch(/dragStartRightOffset\b/)
    expect(fpScript).not.toMatch(/\bdragPanelStartX\b/)
  })

  test('1.4 isCollapsed 守卫 (L350) 保持不变: 收起时不响应拖拽', () => {
    expect(fpScript).toMatch(/if\s*\(\s*isCollapsed\.value\s*\)\s*return/)
  })
})
```

- [ ] **Step 1.2: 运行测试,验证 1.1 失败 (panelX 仍在)**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 1"`
Expected: FAIL — `expect(fpScript).not.toMatch(/\bpanelX\b/)` 失败,因为 FloatingPanel.vue:259 仍有 `const panelX = ref(20)`

- [ ] **Step 1.3: 重命名 `panelX` → `panelRightOffset` (FloatingPanel.vue:259)**

修改 `frontend/src/components/result/FloatingPanel.vue:259`:

```javascript
// OLD: const panelX = ref(20)
const panelRightOffset = ref(20)
```

- [ ] **Step 1.4: 修改 `panelStyle` computed (L289-292),保持 `right` 不变**

修改 `frontend/src/components/result/FloatingPanel.vue:289-292`:

```javascript
const panelStyle = computed(() => ({
  right: `${panelRightOffset.value}px`,
  top: `${panelY.value}px`,
}))
```

- [ ] **Step 1.5: 重命名 `dragPanelStartX` → `dragStartRightOffset` (L264, L359)**

修改 `frontend/src/components/result/FloatingPanel.vue:264`:

```javascript
// OLD: const dragPanelStartX = ref(0)
const dragStartRightOffset = ref(0)
```

修改 `frontend/src/components/result/FloatingPanel.vue:359`:

```javascript
// OLD: dragPanelStartX.value = panelX.value
dragStartRightOffset.value = panelRightOffset.value
```

- [ ] **Step 1.6: 修改 `onDrag` 公式 (L374-378),反转 deltaX 符号**

修改 `frontend/src/components/result/FloatingPanel.vue:374-378`:

```javascript
const deltaX = clientX - dragStartX.value
const deltaY = clientY - dragStartY.value

// 拖右 = 距右边缘减小 (同向)
panelRightOffset.value = Math.max(0, dragStartRightOffset.value - deltaX)
panelY.value = Math.max(0, dragPanelStartY.value + deltaY)
```

- [ ] **Step 1.7: 运行 Task 1 测试,验证 4 个全 PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 1"`
Expected: PASS — 4 个 test 全过

- [ ] **Step 1.8: 提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/result/FloatingPanel.vue frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "fix(16-1.1): FloatingPanel 拖拽镜像修复 (rename panelX→panelRightOffset + 反转 onDrag 公式)"
```

---

### Task 2: 修复 FloatingPanel 权重面板 (AC: #2)

**Files:**
- Modify: `frontend/src/components/result/FloatingPanel.vue:230,233-250,389-406,476-485`
- Modify: `frontend/src/components/result/FloatingPanel.vue:140-148` (模板)
- Modify: `frontend/src/views/ResultPage.vue:112-117` (传 selectedCluster)

- [ ] **Step 2.1: 在 static-source-checks-16-1.test.js 追加 Task 2 失败守卫**

在 `static-source-checks-16-1.test.js` 追加:

```javascript
describe('Task 2: FloatingPanel 权重 API + 模板字段 (AC2)', () => {
  let fpScript, fpTemplate
  beforeAll(() => {
    fpScript = scriptBlock(readSrc(FLOATING_PANEL))
    fpTemplate = templateBlock(readSrc(FLOATING_PANEL))
  })

  test('2.1 FloatingPanel.vue 从 @/api/results 导入 getCelltypeWeight', () => {
    expect(fpScript).toMatch(
      /import\s*\{[^}]*\bgetCelltypeWeight\b[^}]*\}\s*from\s*['"]@\/api\/results(?:\.js)?['"]/
    )
  })

  test('2.2 fetchWeights 内部调 getCelltypeWeight(taskId, cluster), 不裸调 apiClient 写死错误路径', () => {
    // 错误路径应消失
    expect(fpScript).not.toMatch(/\/api\/tasks\/\$\{props\.taskId\}\/result\/weights['"`]/)
    // 正确调用应出现
    expect(fpScript).toMatch(/getCelltypeWeight\(\s*props\.taskId\s*,\s*props\.selectedCluster\s*\)/)
  })

  test('2.3 排序键为 init_weight (非 weight), 并对未定义值有兜底', () => {
    expect(fpScript).toMatch(
      /\(\s*b\.init_weight\s*\|\|\s*0\s*\)\s*-\s*\(\s*a\.init_weight\s*\|\|\s*0\s*\)/
    )
    expect(fpScript).not.toMatch(/\bb\.weight\b/)
  })

  test('2.4 props 增加 selectedCluster: [String, Number], default null', () => {
    expect(fpScript).toMatch(
      /selectedCluster\s*:\s*\{\s*type\s*:\s*\[String\s*,\s*Number\][\s\S]*?default\s*:\s*null\s*,?[\s\S]*?\}/
    )
  })

  test('2.5 fetchWeights 顶部守卫: taskId 或 selectedCluster 缺失时直接返回', () => {
    expect(fpScript).toMatch(
      /function\s+fetchWeights\s*\(\s*\)\s*\{[\s\S]*?if\s*\(\s*!props\.taskId\s*\|\|\s*!props\.selectedCluster\s*\)\s*return/
    )
  })

  test('2.6 watch 监听 weightsOpen 和 selectedCluster 双源, 触发时清空 weightsData + weightsError', () => {
    expect(fpScript).toMatch(
      /watch\(\s*\[\s*weightsOpen\s*,\s*\(\s*\)\s*=>\s*props\.selectedCluster\s*\][\s\S]*?weightsData\.value\s*=\s*\[\][\s\S]*?weightsError\.value\s*=\s*null/
    )
  })

  test('2.7 el-table-column prop="init_weight" (非 prop="weight")', () => {
    expect(fpTemplate).toMatch(/<el-table-column[^>]*\bprop=["']init_weight["']/)
    expect(fpTemplate).not.toMatch(/<el-table-column[^>]*\bprop=["']weight["']/)
  })

  test('2.8 #default 插槽读 rowData?.init_weight?.toFixed(4) (非 rowData?.weight)', () => {
    expect(fpTemplate).toMatch(/rowData\?\.init_weight\?\.toFixed\(4\)/)
    expect(fpTemplate).not.toMatch(/rowData\?\.weight\?\.toFixed/)
  })
})

describe('Task 2 联动: ResultPage 传 selectedCluster 给 FloatingPanel (AC2)', () => {
  let rpTemplate
  beforeAll(() => { rpTemplate = templateBlock(readSrc(RESULT_PAGE)) })

  test('2.9 <FloatingPanel> 标签含 :selected-cluster="selectedCluster" 绑定', () => {
    expect(rpTemplate).toMatch(/<FloatingPanel[^>]*\b:selected-cluster=["']selectedCluster["']/)
  })
})
```

- [ ] **Step 2.2: 运行测试,验证 9 个全 FAIL**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 2"`
Expected: FAIL — 9 个全失败 (FloatingPanel 仍裸调 `apiClient.get(.../result/weights)`,模板仍 `prop="weight"`,ResultPage 未传 `selected-cluster`)

- [ ] **Step 2.3: 修改 FloatingPanel.vue:230 import 行**

修改 `frontend/src/components/result/FloatingPanel.vue:230`:

```javascript
// OLD: import { apiClient } from '@/api/tasks'
import { getCelltypeWeight } from '@/api/results'
import { formatSpecies } from '@/utils/format.js'
```

> 注意:`apiClient` 还在 `generateSubcluster` (L460) 使用,不要删整行 import。本步只追加 `getCelltypeWeight` 导入,保留 `apiClient` 用于 subcluster。

- [ ] **Step 2.4: 修改 `props` 段,新增 `selectedCluster` (L233-250 区域)**

修改 `frontend/src/components/result/FloatingPanel.vue:233-250`,在 `selectedCelltype` 之后追加:

```javascript
const props = defineProps({
  taskId: {
    type: [String, Number],
    default: null,
  },
  taskDetail: {
    type: Object,
    default: null,
  },
  celltypes: {
    type: Array,
    default: () => [],
  },
  selectedCelltype: {
    type: String,
    default: null,
  },
  selectedCluster: {
    type: [String, Number],
    default: null,
  },
})
```

- [ ] **Step 2.5: 修改 `fetchWeights` 函数 (L389-406)**

修改 `frontend/src/components/result/FloatingPanel.vue:389-406`:

```javascript
function fetchWeights() {
  if (!props.taskId || !props.selectedCluster) return
  weightsLoading.value = true
  weightsError.value = null

  getCelltypeWeight(props.taskId, props.selectedCluster)
    .then(data => {
      // Sort by init_weight descending
      weightsData.value = (data.weights || []).sort(
        (a, b) => (b.init_weight || 0) - (a.init_weight || 0)
      )
    })
    .catch(() => {
      weightsError.value = '获取权重数据失败'
    })
    .finally(() => {
      weightsLoading.value = false
    })
}
```

> `getCelltypeWeight` (api/results.js:33-38) 已直接返回 `response.data`,**不**是 `res.data`,所以 `.then(data => ...)` 而非 `.then(res => res.data)`。

- [ ] **Step 2.6: 修改 watch 触发器 (L476-485)**

修改 `frontend/src/components/result/FloatingPanel.vue:476-485`:

```javascript
watch([weightsOpen, () => props.selectedCluster], (openOrCluster) => {
  // 触发时先清空, 避免旧 cluster celltype 残留闪烁
  weightsData.value = []
  weightsError.value = null
  if (openOrCluster[0] && openOrCluster[1]) {
    fetchWeights()
  }
})

watch([() => props.taskId, () => props.taskDetail], () => {
  weightsData.value = []
  weightsError.value = null
})
```

- [ ] **Step 2.7: 修改 el-table 模板 (L136-148)**

修改 `frontend/src/components/result/FloatingPanel.vue:136-148`:

```html
<el-table-column
  prop="celltype"
  label="Celltype"
/>
<el-table-column
  prop="init_weight"
  label="Init_weight"
  sortable
>
  <template #default="{ row: rowData }">
    {{ rowData?.init_weight?.toFixed(4) || '-' }}
  </template>
</el-table-column>
```

- [ ] **Step 2.8: 修改 ResultPage.vue:112-117,传 selectedCluster**

修改 `frontend/src/views/ResultPage.vue:112-117`:

```html
<FloatingPanel
  :task-id="taskId"
  :task-detail="taskDetail"
  :celltypes="celltypes"
  :selected-cluster="selectedCluster"
  @highlight-change="handleHighlightChange"
/>
```

- [ ] **Step 2.9: 运行 Task 2 测试,验证 9 个全 PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 2"`
Expected: PASS — 9 个 test 全过

- [ ] **Step 2.10: 提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/result/FloatingPanel.vue frontend/src/views/ResultPage.vue frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "fix(16-1.2): FloatingPanel 权重 API + 模板字段 + selectedCluster 联动"
```

---

### Task 3: 修复 Table 视图 (EvidenceTable) 数据流 (AC: #3)

**Files:**
- Modify: `frontend/src/views/ResultPage.vue:225-257,266-269`

- [ ] **Step 3.1: 在 static-source-checks-16-1.test.js 追加 Task 3 失败守卫**

追加:

```javascript
describe('Task 3: Table 视图数据流 (AC3)', () => {
  let rpScript
  beforeAll(() => { rpScript = scriptBlock(readSrc(RESULT_PAGE)) })

  test('3.1 fetchViewData 中 gene-graph 调用带 cluster 必填参数 (params: { cluster: )', () => {
    expect(rpScript).toMatch(
      /\/api\/tasks\/\$\{props\.taskId\}\/result\/gene-graph`[\s\S]*?params\s*:\s*\{\s*cluster\s*:\s*selectedCluster\.value\s*,?\s*\}/
    )
  })

  test('3.2 ResultPage watch 同时监听 taskId 和 selectedCluster, 触发 loadPageData', () => {
    expect(rpScript).toMatch(
      /watch\(\s*\[\s*\(\s*\)\s*=>\s*props\.taskId\s*,\s*\(\s*\)\s*=>\s*selectedCluster\.value\s*\][\s\S]*?loadPageData\(\)/
    )
  })
})
```

- [ ] **Step 3.2: 运行测试,验证 2 个全 FAIL**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 3"`
Expected: FAIL — `gene-graph` 调用缺 `cluster` 参数;watch 只监听 `taskId`

- [ ] **Step 3.3: 修改 ResultPage.vue:250-256,补 cluster 参数**

修改 `frontend/src/views/ResultPage.vue:250-256`:

```javascript
// Fetch evidence graph data once (for EvidenceTable)
try {
  const res = await apiClient.get(
    `/api/tasks/${props.taskId}/result/gene-graph`,
    { params: { cluster: selectedCluster.value } }
  )
  evidenceData.value = res.data
} catch (err) {
  console.error('Failed to load evidence data:', err)
}
```

- [ ] **Step 3.4: 修改 ResultPage.vue:266-269,watch 双源**

修改 `frontend/src/views/ResultPage.vue:266-269`:

```javascript
watch([() => props.taskId, () => selectedCluster.value], () => {
  loading.value = true
  loadPageData()
})
```

- [ ] **Step 3.5: 运行 Task 3 测试,验证 2 个 PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 3"`
Expected: PASS — 2 个 test 全过

- [ ] **Step 3.6: 提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/views/ResultPage.vue frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "fix(16-1.3): ResultPage gene-graph cluster 参数 + watch 双源触发"
```

---

### Task 3b: 接入 Graph 视图 (GeneCelltypeGraph wire-in) (AC: #3b)

**Files:**
- Modify: `frontend/src/views/ResultPage.vue:85-91,127-128,158-159,225-257`

- [ ] **Step 3b.1: 在 static-source-checks-16-1.test.js 追加 Task 3b 失败守卫**

追加:

```javascript
describe('Task 3b: Graph 视图 wire-in (AC3b)', () => {
  let rpScript, rpTemplate
  beforeAll(() => {
    rpScript = scriptBlock(readSrc(RESULT_PAGE))
    rpTemplate = templateBlock(readSrc(RESULT_PAGE))
  })

  test('3b.1 ResultPage imports 含 GeneCelltypeGraph 和 getGeneGraph', () => {
    expect(rpScript).toMatch(
      /import\s+GeneCelltypeGraph\s+from\s+['"]@\/components\/GeneCelltypeGraph\.vue['"]/
    )
    expect(rpScript).toMatch(
      /import\s*\{[^}]*\bgetGeneGraph\b[^}]*\}\s*from\s*['"]@\/api\/results(?:\.js)?['"]/
    )
  })

  test('3b.2 ResultPage 顶层声明 geneGraphXml ref (与 evidenceData 同级)', () => {
    expect(rpScript).toMatch(/const\s+geneGraphXml\s*=\s*ref\(\s*['"]['"]?\s*\)/)
  })

  test('3b.3 fetchViewData 内调 getGeneGraph(taskId, selectedCluster) 且有 selectedCluster 守卫', () => {
    expect(rpScript).toMatch(/getGeneGraph\(\s*props\.taskId\s*,\s*selectedCluster\.value\s*\)/)
    expect(rpScript).toMatch(/if\s*\(\s*!selectedCluster\.value\s*\)\s*return/)
  })

  test('3b.4 graph 分支使用 <GeneCelltypeGraph :data="geneGraphXml" /> (非 el-empty 占位)', () => {
    expect(rpTemplate).toMatch(/<GeneCelltypeGraph\b[^>]*\b:data=["']geneGraphXml["']/)
    // 旧的 el-empty 占位应消失
    expect(rpTemplate).not.toMatch(/关系图视图将在后续迭代中实现/)
  })
})
```

- [ ] **Step 3b.2: 运行测试,验证 4 个全 FAIL**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 3b"`
Expected: FAIL — imports 缺 `GeneCelltypeGraph`/`getGeneGraph`;graph 分支仍是 `<el-empty>`

- [ ] **Step 3b.3: 修改 ResultPage.vue:127-128,追加 imports**

修改 `frontend/src/views/ResultPage.vue:127-130`:

```javascript
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import FloatingPanel from '@/components/result/FloatingPanel.vue'
import ViewSwitcher from '@/components/common/ViewSwitcher.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'
import { getGeneGraph } from '@/api/results'
```

- [ ] **Step 3b.4: 修改 ResultPage.vue:158-159,声明 geneGraphXml ref**

修改 `frontend/src/views/ResultPage.vue:157-159`:

```javascript
// UMAP and Evidence data (fetched once at parent level to avoid redundant fetches on view switch)
const umapData = ref([])
const evidenceData = ref(null)
const geneGraphXml = ref('')
```

- [ ] **Step 3b.5: 修改 ResultPage.vue:225-257,fetchViewData 加 graph 拉取 + 守卫**

修改 `frontend/src/views/ResultPage.vue:225-257`:

```javascript
async function fetchViewData() {
  // Guard: no cluster selected → skip cluster-dependent fetches
  if (!selectedCluster.value) return

  // Fetch UMAP data once (for both UmapCanvas and FloatingPanel)
  try {
    const res = await apiClient.get(`/api/tasks/${props.taskId}/result/umap`)
    const data = res.data
    // Preprocess into points format for UmapCanvas
    if (data?.umap?.UMAP_1 && data?.umap?.UMAP_2) {
      const len = data.umap.UMAP_1.length
      if (data.umap.UMAP_2.length === len) {
        umapData.value = data.umap.UMAP_1.map((_, i) => ({
          UMAP_1: data.umap.UMAP_1[i],
          UMAP_2: data.umap.UMAP_2[i],
          cluster: data.clusters?.[i] ?? '',
          celltype: data.celltypes?.[i] ?? '',
        }))
      }
    }
    // Extract celltypes for floating panel legend
    if (data?.celltypes) {
      celltypes.value = [...new Set(data.celltypes.filter(Boolean))]
    }
  } catch (err) {
    console.error('Failed to load UMAP data:', err)
  }

  // Fetch evidence graph data once (for EvidenceTable)
  try {
    const res = await apiClient.get(
      `/api/tasks/${props.taskId}/result/gene-graph`,
      { params: { cluster: selectedCluster.value } }
    )
    evidenceData.value = res.data
  } catch (err) {
    console.error('Failed to load evidence data:', err)
  }

  // Fetch gene graph XML (for GeneCelltypeGraph)
  try {
    const xml = await getGeneGraph(props.taskId, selectedCluster.value)
    geneGraphXml.value = xml
  } catch (err) {
    // 404 / 422 → empty data → 组件内部空态兜底
    console.error('Failed to load gene graph XML:', err)
    geneGraphXml.value = ''
  }
}
```

- [ ] **Step 3b.6: 修改 ResultPage.vue:85-91,graph 分支条件渲染**

修改 `frontend/src/views/ResultPage.vue:85-91`:

```html
<div
  v-else-if="currentView === 'graph'"
  key="graph"
  class="view-pane"
>
  <GeneCelltypeGraph
    v-if="geneGraphXml"
    :data="geneGraphXml"
  />
  <el-empty
    v-else-if="!selectedCluster"
    description="请先选择簇"
  />
  <el-empty
    v-else
    description="暂无关系图数据"
  />
</div>
```

- [ ] **Step 3b.7: 运行 Task 3b 测试,验证 4 个 PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 3b"`
Expected: PASS — 4 个 test 全过

- [ ] **Step 3b.8: 提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/views/ResultPage.vue frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "feat(16-1.3b): Graph 视图接入 GeneCelltypeGraph 组件 + cluster 联动"
```

---

### Task 4: 验证 sprint-status.yaml 真相修复 (AC: #4)

**Files:**
- Verify: `_bmad-output/implementation-artifacts/sprint-status.yaml:224,231,232,241,242,10`
- Modify (if drift): 上述行

- [ ] **Step 4.1: 读 sprint-status.yaml 当前状态**

Run: `grep -nE "^  (epic-14|14-7|14-8|epic-16|16-1):|last_updated" _bmad-output/implementation-artifacts/sprint-status.yaml`
Expected (写故事时已更新,确认): 见到 `epic-14: in-progress`,`14-7-evidence-table-模式: in-progress`,`14-8-可隐藏侧边悬浮窗: in-progress`,`epic-16: in-progress`,`16-1-epic14-results-page-bugfix: ready-for-dev`,`last_updated: 2026-06-09`

- [ ] **Step 4.2: 若 4.1 状态不符 AC4,手动修正**

如果 4.1 漏任何一项,逐项修正:
- `epic-14: done` → `epic-14: in-progress`
- `14-7-evidence-table-模式: done` → `14-7-evidence-table-模式: in-progress`
- `14-8-可隐藏侧边悬浮窗: done` → `14-8-可隐藏侧边悬浮窗: in-progress`
- 在 Epic 16 区块追加 `epic-16: in-progress` 和 `16-1-epic14-results-page-bugfix: ready-for-dev`
- 顶部 `last_updated: 2026-06-09` 已有,无需改

- [ ] **Step 4.3: 在 static-source-checks-16-1.test.js 追加 Task 4 失败守卫**

追加:

```javascript
import yaml from 'js-yaml'

describe('Task 4: Sprint Status 真相 (AC4)', () => {
  let status
  beforeAll(() => {
    const raw = readFileSync(SPRINT_STATUS, 'utf-8')
    // 截取 development_status 段, 避免根级 last_updated 注释冲突
    const match = raw.match(/development_status:\n([\s\S]*?)(?=\n[a-zA-Z_]|\Z)/)
    status = yaml.load(match ? match[1] : raw)
  })

  test('4.1 epic-14 不为 done (in-progress 或 backlog)', () => {
    expect(status['epic-14']).not.toBe('done')
  })

  test('4.2 14-7-evidence-table-模式 不为 done', () => {
    expect(status['14-7-evidence-table-模式']).not.toBe('done')
  })

  test('4.3 14-8-可隐藏侧边悬浮窗 不为 done', () => {
    expect(status['14-8-可隐藏侧边悬浮窗']).not.toBe('done')
  })

  test('4.4 epic-16 已创建且 in-progress', () => {
    expect(status['epic-16']).toBe('in-progress')
  })

  test('4.5 16-1-epic14-results-page-bugfix 已创建 (ready-for-dev)', () => {
    expect(status['16-1-epic14-results-page-bugfix']).toBe('ready-for-dev')
  })
})
```

- [ ] **Step 4.4: 验证 js-yaml 在 frontend 依赖链中可用**

Run: `cd frontend && node -e "import('js-yaml').then(m => console.log('ok:', typeof m.load))"`
Expected: `ok: function` (js-yaml 经 vitest/node_modules 间接存在;若失败,改用 `import { parse } from 'yaml'` 并装 `yaml` 包,或硬编码行号 grep 兜底)

> 兜底方案:若 js-yaml 不可用,改用行号 grep 守卫 (无需 yaml 解析):
> ```javascript
> test('4.1 epic-14 不为 done', () => {
>   const src = readSrc(SPRINT_STATUS)
>   expect(src).not.toMatch(/^  epic-14:\s*done\b/m)
> })
> ```

- [ ] **Step 4.5: 运行 Task 4 测试,验证 5 个全 PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js -t "Task 4"`
Expected: PASS — 5 个 test 全过 (写故事时已修正)

- [ ] **Step 4.6: 提交 (仅当有手改)**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add _bmad-output/implementation-artifacts/sprint-status.yaml frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "fix(16-1.4): 验证 sprint-status.yaml 真相 (14-7/14-8 in-progress + epic-16 entry)"
```

> 若 4.1 已符合 AC4 且本 Task 仅追加测试,提交信息可改为 `test(16-1.4): 添加 sprint-status 真相守卫`

---

### Task 5: 静态源码检查守卫测试 — 完整套件 (AC: #5)

**Files:**
- Modify: `frontend/tests/unit/static-source-checks-16-1.test.js` (合并 Task 1-4 的 describe 块 + 添加 Live rg 守卫)

- [ ] **Step 5.1: 在 test 文件顶部追加 rg 工具函数 (沿用 15-7 模式)**

在 `static-source-checks-16-1.test.js` 顶部 (imports 之后) 追加:

```javascript
import { execFileSync } from 'child_process'

function rgAvailable() {
  try {
    execFileSync('rg', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const RG_PRESENT = rgAvailable()

function tryRg(pattern, globs) {
  if (!RG_PRESENT) {
    throw new Error('ripgrep (rg) not on PATH')
  }
  try {
    const out = execFileSync('rg', ['-nU', '--no-heading', pattern, ...globs], {
      cwd: FRONTEND_DIR,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return out.split('\n').filter(Boolean)
  } catch (err) {
    if (err.status === 1) return []
    throw err
  }
}

function isCommentLine(rgLine) {
  const code = rgLine.replace(/^[^:]+:\d+:/, '').trimStart()
  return code.startsWith('//') || code.startsWith('/*') || code.startsWith('*') || code.startsWith('-->') || code.startsWith('<!--')
}

const describeRg = RG_PRESENT ? describe : describe.skip
```

- [ ] **Step 5.2: 追加 Live rg 守卫 describe 块**

在文件末尾追加:

```javascript
describeRg('Story 16.1 — live rg drift guards (regression safety net)', () => {
  test('5.R1 FloatingPanel.vue 不含孤立 panelX 标识 (P11 multiline)', () => {
    const hits = tryRg('\\bpanelX\\b', ['src/components/result/FloatingPanel.vue'])
      .filter(l => !isCommentLine(l))
    expect(hits).toEqual([])
  })

  test('5.R2 FloatingPanel.vue 不裸调 result/weights 端点', () => {
    const hits = tryRg('/result/weights[`"]', ['src/components/result/FloatingPanel.vue'])
    expect(hits).toEqual([])
  })

  test('5.R3 FloatingPanel.vue 排序键全部用 init_weight, 不含 b.weight', () => {
    const hits = tryRg('\\bb\\.weight\\b', ['src/components/result/FloatingPanel.vue'])
      .filter(l => !isCommentLine(l))
    expect(hits).toEqual([])
  })

  test('5.R4 ResultPage.vue gene-graph 调用必带 cluster 参数', () => {
    const hits = tryRg('/result/gene-graph', ['src/views/ResultPage.vue'])
    // 至少一处出现, 且该处上下文应含 cluster
    expect(hits.length).toBeGreaterThanOrEqual(1)
    for (const h of hits) {
      const block = readSrc(RESULT_PAGE)
      // 简单上下文检查: gene-graph 字符串前后 80 字符内含 cluster
      const idx = block.indexOf('/result/gene-graph')
      const ctx = block.slice(Math.max(0, idx - 80), idx + 200)
      expect(ctx).toMatch(/cluster\s*:/)
    }
  })

  test('5.R5 ResultPage.vue graph 分支使用 <GeneCelltypeGraph> 标签', () => {
    const hits = tryRg('<GeneCelltypeGraph', ['src/views/ResultPage.vue'])
    expect(hits.length).toBeGreaterThanOrEqual(1)
  })

  test('5.R6 ResultPage.vue 不含 关系图视图将在后续迭代中实现 占位字符串', () => {
    const hits = tryRg('关系图视图将在后续迭代中实现', ['src'])
    expect(hits).toEqual([])
  })
})
```

- [ ] **Step 5.3: 运行整个 static-source-checks-16-1.test.js,所有 test PASS**

Run: `cd frontend && npx vitest run tests/unit/static-source-checks-16-1.test.js`
Expected: PASS — 全部 4 个 Task describe (1-4) + Live rg 守卫 (6 个) = 25 个 test 左右全过

- [ ] **Step 5.4: 提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add frontend/tests/unit/static-source-checks-16-1.test.js
git commit -m "test(16-1.5): 静态源码守卫完整套件 + Live rg drift guards"
```

---

### Task 6: 验证无回归 (AC: #6)

**Files:**
- 无源码改动,纯验证

- [ ] **Step 6.1: lint 通过**

Run: `cd frontend && npm run lint`
Expected: 0 error (warning 可接受)

- [ ] **Step 6.2: 完整 vitest 套件 0 新失败**

Run: `cd frontend && npm test 2>&1 | tail -30`
Expected: 之前 baseline 577 tests + 本 story 新增 25 个 test ≈ 602 tests,0 failed,1 skipped (来自 pre-existing axios mock issue, 15-7 已记录)

- [ ] **Step 6.3: build 成功**

Run: `cd frontend && npm run build 2>&1 | tail -20`
Expected: `✓ built in Xs`,无 error

- [ ] **Step 6.4: 手动验证 3 个 bug 实际修复**

启动 backend + frontend:

```bash
# Terminal 1
cd D:/data/university/BGI/researchgroup/mission/web4xener
uvicorn main:app --port 8000

# Terminal 2
cd D:/data/university/BGI/researchgroup/mission/web4xener/frontend
npm run dev
```

然后浏览器验证:

- [ ] **6.4.1** 打开 `http://localhost:5173/result/<public-task-id>`,确认 FloatingPanel 展开,在 header 上鼠标向右拖 100px,确认**面板向右移动 100px** (非镜像)
- [ ] **6.4.2** 展开"权重"section,确认显示 celltype + init_weight 表格(按 init_weight 降序),**非**"获取权重数据失败"
- [ ] **6.4.3** 切换 cluster,确认权重表格**重新拉取** (无旧 cluster celltype 残留)
- [ ] **6.4.4** 点 ViewSwitcher 的 Table 按钮,确认 D3 渲染三列(基因/同源/细胞类型),**非**"暂无证据表数据"
- [ ] **6.4.5** 点 ViewSwitcher 的 Graph 按钮,确认显示 GeneCelltypeGraph 关系图(节点+边+箭头),**非**"关系图视图将在后续迭代中实现"
- [ ] **6.4.6** 切换 cluster,确认 evidenceData + geneGraphXml **都重新拉取**

- [ ] **Step 6.5: E2E (若 CI 环境可跑)**

Run: `cd frontend && npx playwright test e2e/result-page-view-switcher.spec.ts --reporter=line 2>&1 | tail -15`
Expected: 通过 (若环境不跑,记录到 Dev Agent Record 后跳过)

- [ ] **Step 6.6: 填写 Dev Agent Record**

修改 `_bmad-output/implementation-artifacts/16-1-epic14-results-page-bugfix.md` 底部 Dev Agent Record 三段:

```markdown
### Agent Model Used

{{agent_model_name_version}} → 替换为实际 (e.g. claude-sonnet-4-6)

### Debug Log References

无 — 4 个根因 + sprint-status 真相均无意外

### Completion Notes List

- Task 1: FloatingPanel 拖拽镜像修复 (panelX → panelRightOffset, 反转 onDrag 公式)
- Task 2: 权重 API 改用 getCelltypeWeight + 模板 prop="init_weight" + selectedCluster 联动 + cluster 切换清空 weightsData
- Task 3: ResultPage gene-graph cluster 参数 + watch 双源 (taskId + cluster)
- Task 3b: Graph 视图接入 GeneCelltypeGraph 组件 + getGeneGraph API + cluster 联动 + 422 守卫
- Task 4: sprint-status.yaml 真相 (写故事时已就位, 本 plan 仅验证 + 守卫)
- Task 5: static-source-checks-16-1.test.js 25 个新 test (4 个 Task describe + 6 个 Live rg 守卫) 全过
- Task 6: lint 0 error / build ok / 0 新失败 (baseline 577 → 602 tests)

### File List

- frontend/src/components/result/FloatingPanel.vue [MOD]
- frontend/src/views/ResultPage.vue [MOD]
- frontend/tests/unit/static-source-checks-16-1.test.js [NEW]
- _bmad-output/implementation-artifacts/16-1-epic14-results-page-bugfix.md [MOD, Dev Agent Record]
```

- [ ] **Step 6.7: 最终提交**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add _bmad-output/implementation-artifacts/16-1-epic14-results-page-bugfix.md
git commit -m "docs(16-1.6): fill Dev Agent Record + final file list"
```

---

## Self-Review (执行后)

**Spec coverage check (执行后填写):**

- [ ] AC1 (拖拽镜像) → Task 1 (1.1-1.8)
- [ ] AC2 (权重面板) → Task 2 (2.1-2.10) + 联动 (2.9)
- [ ] AC3 (Table 视图) → Task 3 (3.1-3.6)
- [ ] AC3b (Graph 视图 wire-in) → Task 3b (3b.1-3b.8)
- [ ] AC4 (sprint-status 真相) → Task 4 (4.1-4.6)
- [ ] AC5 (静态守卫) → Task 5 (5.1-5.4) 覆盖 8 个 grep 守卫 (5.1-5.5, 5.3b 在 Task 3b 1 步)
- [ ] AC6 (无回归) → Task 6 (6.1-6.7)

**Placeholder scan (执行后填写):**

- [ ] 无 TBD / TODO / "fill in" / "implement later"
- [ ] 无 "add appropriate error handling" 类笼统描述
- [ ] 每 step 都有实际代码或实际命令
- [ ] 无 "Similar to Task N" 引用,代码都重复完整

**Type consistency check (执行后填写):**

- [ ] `panelRightOffset` (Task 1) 命名贯穿所有引用点 (L259, L289-292, L359, L377)
- [ ] `dragStartRightOffset` (Task 1) 命名贯穿 (L264, L359, L377)
- [ ] `getCelltypeWeight` (Task 2) 来自 `@/api/results`,与 `api/results.js:33-38` 导出名一致
- [ ] `getGeneGraph` (Task 3b) 来自 `@/api/results`,与 `api/results.js:46-54` 导出名一致
- [ ] `geneGraphXml` (Task 3b) 命名贯穿 (ref 声明, fetchViewData 赋值, 模板 `:data` 绑定)
- [ ] `selectedCluster` (Task 2 + 3b) 命名贯穿 (FloatingPanel prop 定义 + ResultPage 传参)
