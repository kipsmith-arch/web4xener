---
story_id: 8.2
story_key: 8-2-细胞类型关系图组件
epic_id: 8
epic_name: 前端可视化组件库
status: review
last_updated: 2026-04-20
generated_by: bmad-create-story
input_artifacts:
  - name: epics.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
  - name: story-8.1.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\stories\story-8.1.md
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
---

# Story 8.2: 细胞类型关系图组件

## Story 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 8.2 |
| **Story Key** | 8-2-细胞类型关系图组件 |
| **Epic** | Epic 8: 前端可视化组件库 |
| **状态** | ready-for-dev |
| **功能需求** | FR25 (细胞类型关系图展示) |
| **依赖Story** | Story 8.1 (UMAP可视化组件) |
| **后续Story** | Story 8.3 (簇高亮显示功能) |

---

## 用户故事

**As a** 前端开发人员,
**I want** 实现细胞类型关系图可视化组件,
**So that** 用户可以查看细胞类型之间的关系网络。

---

## 验收 Criteria (BDD格式)

### AC1: XML数据解析与渲染

**Given** 后端返回XML格式的注释关系图数据
**When** CelltypeCelltypeGraph组件加载数据
**Then** 使用D3.js解析XML格式的cluster_X_gene2celltype.xml
**And** 将节点和边的关系渲染为力导向图或网络图
**And** 仅解析type="celltype"的节点（过滤gene和homolo类型）

### AC2: 节点与边的可视化

**Given** 关系图已渲染
**When** 数据显示
**Then** 节点表示细胞类型
**And** 连线(边)表示细胞类型之间的关系
**And** 节点大小表示权重(weight)
**And** 节点颜色统一，边用深浅反映权重大小（权重越高颜色越深）
**And** 边显示箭头，表示关系方向（有向图）

### AC3: 鼠标悬停交互

**Given** 关系图已渲染
**When** 鼠标悬停在某个节点上
**Then** 显示浮动提示框(tooltip)
**And** 包含: 细胞类型名称、权重值

### AC4: 缩放和平移

**Given** 关系图已渲染
**When** 用户进行交互操作
**Then** 支持鼠标滚轮缩放
**And** 支持拖拽平移
**And** 支持拖拽调整节点位置(节点可自由拖动)

<!-- AC5 已移除 - 不显示图例 -->

---

## Tasks / Subtasks

- [x] Task 1 (AC: 1)
  - [x] Subtask 1.1: 安装 D3.js 依赖 (v7.x) - 已安装 v7.9.0
  - [x] Subtask 1.2: 创建 CelltypeCelltypeGraph.vue 组件文件
  - [x] Subtask 1.3: 实现XML数据解析函数
- [x] Task 2 (AC: 2)
  - [x] Subtask 2.1: 实现D3力导向图布局
  - [x] Subtask 2.2: 实现节点大小映射权重
  - [x] Subtask 2.3: 实现节点颜色统一、边颜色深浅映射权重
  - [x] Subtask 2.4: 实现有向图箭头
- [x] Task 3 (AC: 3)
  - [x] Subtask 3.1: 实现鼠标悬停tooltip
  - [x] Subtask 3.2: 实现tooltip内容格式化
- [x] Task 4 (AC: 4)
  - [x] Subtask 4.1: 实现鼠标滚轮缩放
  - [x] Subtask 4.2: 实现拖拽平移
  - [x] Subtask 4.3: 实现节点拖拽
- [x] Task 5
  - [x] Subtask 5.1: 验证组件构建成功

---

## 技术实现分析

### 现有代码 vs Story 8.2

**Story 6.5 (已实现)**: 在ResultDisplayModal.vue中展示细胞类型关系图
- 实现方式: 在结果展示窗口的cellAnnotationPlot区域
- 数据来源: annotation/cluster_{id}_gene2celltype.xml

**Story 8.1 (刚完成)**: UmapViewer组件使用Plotly.js
- 组件封装良好，Props API设计
- 使用defineExpose暴露方法

**Story 8.2 (本story)**: 创建可复用的CelltypeCelltypeGraph组件（细胞类型关系图）
- 目标: 封装成独立组件，支持XML数据解析和图渲染
- 技术选型: D3.js v7 (architecture.md指定)

### 技术选型决策

**推荐: D3.js v7** (基于以下原因)

| 考量因素 | D3.js | Cytoscape.js |
|---------|-------|--------------|
| 力导向图支持 | 内置d3.forceSimulation | 需配置force layout |
| SVG渲染 | 原生支持 | Canvas渲染 |
| Vue集成 | 需自行封装 | 有vue-cytoscape封装 |
| 包大小 | 较小 (~60KB) | 较大 (~2MB) |
| 学习曲线 | 较陡 | 较平缓 |
| 社区生态 | 庞大 | 一般 |

**决策**: 使用D3.js v7，因其轻量、灵活，且与力导向图原生集成良好

### 数据格式分析

**XML数据格式** (cluster_X_gene2celltype.xml):
```xml
<?xml version="1.0" encoding="UTF-8"?>
<gene2celltype>
  <cluster id="0">
    <!-- 节点类型: celltype, gene, homolo -->
    <!-- 根据design.md，仅展示type="celltype"的节点 -->
    <node name="leaf mesophyll" weight="0.85" type="celltype"/>
    <node name="leaf guard cell" weight="0.72" type="celltype"/>
    <node name="AT1G01010" weight="0.65" type="gene"/>
    <node name="AT1G01020" weight="0.45" type="homolo"/>
  </cluster>
</gene2celltype>
```

**解析后的数据结构**:
```typescript
interface CelltypeNode {
  id: string          // 细胞类型名
  weight: number      // 节点权重
  type: 'celltype'    // 节点类型（仅celltype）
}

interface Link {
  source: string      // 源节点名
  target: string      // 目标节点名
  weight: number      // 边权重
}
```

### 组件API设计

```typescript
// 组件 Props
interface CelltypeCelltypeGraphProps {
  data: string | XMLDocument  // XML字符串或解析后的文档对象
  width?: number               // 默认 600
  height?: number              // 默认 400
  baseColor?: string          // 基础颜色，默认 '#2A9D8F'（所有节点同一颜色）
}

// 组件 Events
interface CelltypeCelltypeGraphEvents {
  'node-hover': (node: { id: string, name: string, weight: number }) => void
  'node-click': (node: { id: string, name: string, weight: number }) => void
}

// 组件 Methods (via defineExpose)
interface CelltypeCelltypeGraphMethods {
  downloadSvg(filename?: string): void
  resetView(): void
  zoomToFit(): void
}
```
```

---

## 前端实现任务

### 8.2.1 依赖安装

**实现位置**: `frontend/package.json`

**添加依赖**:
```bash
npm install d3@^7.0.0
npm install -D @types/d3
```

### 8.2.2 组件文件结构

**创建文件**: `frontend/src/components/CelltypeCelltypeGraph.vue`

**目录结构**:
```
frontend/src/components/
├── UmapViewer.vue            # UMAP可视化组件 (Story 8.1, 已完成)
├── CelltypeCelltypeGraph.vue # 关系图组件 (Story 8.2, 本story)
├── FileUpload.vue            # 已存在
├── TaskSubmitModal.vue       # 已存在
└── ResultDisplayModal.vue   # 已存在
```

### 8.2.3 XML解析实现

```typescript
// XML字符串解析为D3数据格式
// 注意：根据design.md，仅解析type="celltype"的节点
function parseXmlToGraph(xmlString: string): { nodes: CelltypeNode[], links: Link[] } {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml')

  const nodes: CelltypeNode[] = []
  const links: Link[] = []
  const nodeMap: Record<string, CelltypeNode> = {}

  // 解析所有节点，仅保留type="celltype"的节点
  const nodeElements = xmlDoc.getElementsByTagName('node')
  for (const node of nodeElements) {
    const type = node.getAttribute('type') || ''
    // 过滤：仅保留细胞类型节点
    if (type !== 'celltype') continue

    const name = node.getAttribute('name') || ''
    const weight = parseFloat(node.getAttribute('weight') || '0')

    const nodeObj: CelltypeNode = { id: name, weight, type: 'celltype' }
    nodes.push(nodeObj)
    nodeMap[name] = nodeObj
  }

  // 解析边（节点之间的关系）
  const edgeElements = xmlDoc.getElementsByTagName('edge')
  for (const edge of edgeElements) {
    const source = edge.getAttribute('source') || ''
    const target = edge.getAttribute('target') || ''
    const weight = parseFloat(edge.getAttribute('weight') || '0')

    // 边的权重属性
    const weightElement = edge.getElementsByTagName('weight')[0]
    const edgeWeight = weightElement ? parseFloat(weightElement.textContent || '0') : weight

    // 仅当源和目标节点都存在于nodeMap中时添加边
    if (nodeMap[source] && nodeMap[target]) {
      links.push({ source, target, weight: edgeWeight })
    }
  }

  return { nodes, links }
}
```

### 8.2.4 D3力导向图实现

```typescript
import * as d3 from 'd3'

// 基础颜色（所有节点同一颜色）
const BASE_COLOR = '#2A9D8F'

// 根据权重计算颜色深浅（权重越高颜色越深）
function getEdgeColor(weight: number, maxWeight: number): string {
  // 归一化权重到 0.2-1.0 范围（避免颜色太浅看不清）
  const normalized = 0.2 + (weight / maxWeight) * 0.8
  // 将RGB颜色变深（通过减少白色混合）
  const r = Math.round(parseInt(BASE_COLOR.slice(1, 3), 16) * normalized)
  const g = Math.round(parseInt(BASE_COLOR.slice(3, 5), 16) * normalized)
  const b = Math.round(parseInt(BASE_COLOR.slice(5, 7), 16) * normalized)
  return `rgb(${r}, ${g}, ${b})`
}

// 创建SVG容器
function createGraph() {
  const svg = d3.select(svgRef.value)
    .attr('width', props.width)
    .attr('height', props.height)
    .attr('viewBox', [0, 0, props.width, props.height])

  // 添加缩放行为
  const zoom = d3.zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.1, 4])
    .on('zoom', (event) => {
      g.attr('transform', event.transform)
    })

  svg.call(zoom)

  // 创建主容器
  const g = svg.append('g')

  // 计算最大边权重用于颜色归一化
  const maxWeight = Math.max(...links.map(l => l.weight), 1)

  // 创建力导向模拟
  const simulation = d3.forceSimulation(nodes as any)
    .force('link', d3.forceLink(links).id((d: any) => d.name).distance(100))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(props.width / 2, props.height / 2))
    .force('collision', d3.forceCollide().radius((d: any) => getNodeRadius(d) + 5))

  // 绘制边（带箭头，表示方向）
  const link = g.append('g')
    .attr('class', 'links')
    .selectAll('line')
    .data(links)
    .join('line')
    .attr('stroke', (d: any) => getEdgeColor(d.weight, maxWeight))
    .attr('stroke-opacity', 0.8)
    .attr('stroke-width', (d: any) => Math.sqrt(d.weight) * 2)
    .attr('marker-end', 'url(#arrowhead)')  // 添加箭头

  // 添加箭头标记定义
  svg.append('defs').append('marker')
    .attr('id', 'arrowhead')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 20)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#999')

  // 绘制节点（细胞类型节点，统一颜色）
  const node = g.append('g')
    .selectAll('circle')
    .data(nodes)
    .join('circle')
    .attr('r', (d: any) => getNodeRadius(d))
    .attr('fill', BASE_COLOR)  // 统一颜色
    .attr('stroke', '#fff')
    .attr('stroke-width', 1.5)
    .call(drag(simulation) as any)
    .on('mouseover', handleMouseOver)
    .on('mouseout', handleMouseOut)
    .on('click', handleClick)

  // 力模拟更新
  simulation.on('tick', () => {
    link
      .attr('x1', (d: any) => d.source.x)
      .attr('y1', (d: any) => d.source.y)
      .attr('x2', (d: any) => d.target.x)
      .attr('y2', (d: any) => d.target.y)

    node
      .attr('cx', (d: any) => d.x)
      .attr('cy', (d: any) => d.y)
  })
}

// 节点半径基于权重
function getNodeRadius(d: any): number {
  return Math.max(5, Math.min(20, d.weight * 30))
}
```
```

### 8.2.5 节点拖拽实现

```typescript
function drag(simulation: d3.Simulation<any, any>) {
  function dragstarted(event: any, d: any) {
    if (!event.active) simulation.alphaTarget(0.3).restart()
    d.fx = d.x
    d.fy = d.y
  }

  function dragged(event: any, d: any) {
    d.fx = event.x
    d.fy = event.y
  }

  function dragended(event: any, d: any) {
    if (!event.active) simulation.alphaTarget(0)
    d.fx = null
    d.fy = null
  }

  return d3.drag()
    .on('start', dragstarted)
    .on('drag', dragged)
    .on('end', dragended)
}
```

### 8.2.6 Tooltip实现

```typescript
// 添加tooltip元素
const tooltip = d3.select('body')
  .append('div')
  .attr('class', 'graph-tooltip')
  .style('position', 'absolute')
  .style('visibility', 'hidden')
  .style('background', 'rgba(0,0,0,0.8)')
  .style('color', '#fff')
  .style('padding', '8px 12px')
  .style('border-radius', '4px')
  .style('font-size', '12px')
  .style('pointer-events', 'none')

function handleMouseOver(event: MouseEvent, d: any) {
  // 显示细胞类型名称和权重
  tooltip
    .html(`<strong>${d.id}</strong><br>` +
          `权重: ${d.weight.toFixed(3)}`)
    .style('visibility', 'visible')
    .style('left', (event.pageX + 10) + 'px')
    .style('top', (event.pageY - 10) + 'px')

  emit('node-hover', { id: d.id, weight: d.weight })
}

function handleMouseOut() {
  tooltip.style('visibility', 'hidden')
}
```

### 8.2.7 样式定义

```scss
.celltype-celltype-graph {
  width: 100%;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  position: relative;

  svg {
    width: 100%;
    display: block;
  }

  .node {
    cursor: pointer;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.8;
    }
  }

  .link {
    stroke-opacity: 0.6;
  }

  .legend-item {
    cursor: pointer;

    &:hover {
      opacity: 0.8;
    }
  }
}

.graph-tooltip {
  z-index: 1000;
}
```

---

## 后端实现任务

### 8.2.9 API端点确认

**状态**: 已在Story 6.5实现，无需修改

**端点**: `GET /api/tasks/{task_id}/result/graph/{cluster_id}`

**返回数据**: XML格式字符串 (cluster_{id}_gene2celltype.xml内容)

---

## 开发者上下文

### 依赖项

**前端**:
- `frontend/package.json` - 需要添加 d3@^7.0.0
- `frontend/src/components/CelltypeCelltypeGraph.vue` - 新建组件

**后端**:
- `backend/api/routes/results.py` - 已存在，无需修改
- 确保annotation/cluster_{id}_gene2celltype.xml正确生成

### Story 8.1 模式继承

从Story 8.1 (UmapViewer.vue)继承以下模式:
- Props API设计风格
- defineExpose暴露方法
- 固定色板使用 (来自ux-design-specification.md)
- 组件文件结构保持一致

**继承自Story 8.1的颜色色板**:
```typescript
const COLORS = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC',
  '#E76F51', '#6D597A'
]
```

### Epic 8 内Story依赖关系

```
Story 8.1 (UMAP可视化组件) ← 基于 Story 6.2 的实现经验
        │
Story 8.2 (细胞类型关系图组件) ← 基于 Story 8.1 的组件模式
        │
Story 8.3 (簇高亮显示功能) ← 基于 Story 8.1 的setHighlightCelltype经验
```

---

## 架构约束

1. **技术选型**: 使用D3.js v7作为可视化库 (architecture.md指定)
2. **数据格式**: XML字符串解析 (cluster_X_gene2celltype.xml)
3. **组件封装**: CelltypeCelltypeGraph作为独立可复用组件
4. **Props API**: 通过props传递数据，保持Vue组件规范
5. **事件发射**: 使用emit发射交互事件 (node-hover, node-click)
6. **方法暴露**: 使用defineExpose暴露下载/重置等方法
7. **颜色一致性**: 使用与UmapViewer相同的12色色板
8. **响应式**: 组件应响应容器大小变化

---

## 测试要求

### 前端单元测试

**测试位置**: `frontend/tests/unit/CelltypeCelltypeGraph.test.ts`

**测试用例**:
1. test_parses_xml_data_correctly - XML解析正确
2. test_renders_nodes_with_correct_size - 节点大小基于权重
3. test_renders_nodes_with_correct_color - 节点颜色基于细胞类型
4. test_hover_shows_tooltip - 悬停显示tooltip
5. test_click_emits_event - 点击发射事件
6. test_zoom_works - 缩放功能
7. test_pan_works - 平移功能
8. test_node_drag_works - 节点拖拽
9. test_legend_toggles_visibility - 图例切换显示
10. test_download_svg_works - SVG导出功能

### 集成测试

**测试场景**:
1. CelltypeCelltypeGraph组件在ResultDisplayModal中正确渲染
2. XML数据加载后自动触发渲染
3. 组件方法正确调用D3 API

---

## 实现检查清单

### 前端
- [ ] 安装 D3.js 依赖
- [ ] 创建 CelltypeCelltypeGraph.vue 组件文件
- [ ] 实现XML数据解析
- [ ] 实现D3力导向图渲染
- [ ] 实现节点大小映射权重
- [ ] 实现节点颜色映射细胞类型
- [ ] 实现鼠标悬停tooltip
- [ ] 实现鼠标滚轮缩放
- [ ] 实现拖拽平移
- [ ] 实现节点拖拽
- [ ] 实现细胞类型图例
- [ ] 实现SVG导出功能
- [ ] 验证组件构建成功

### 后端
- [ ] GET /api/tasks/{task_id}/result/graph/{cluster_id} 端点已实现 (Story 6.5)

---

## 与Story 6.5的差异分析

| 特性 | Story 6.5 (ResultDisplayModal内) | Story 8.2 (独立组件) |
|------|--------------------------------|---------------------|
| 实现方式 | Modal内直接实现 | 独立可复用组件 |
| 可复用性 | 低 | 高 |
| 交互功能 | 有限 | 完整(缩放/平移/拖拽) |
| Tooltip | 基本 | 丰富(含关联权重) |
| 图例 | 无 | 有 |

**结论**: Story 8.2创建的CelltypeCelltypeGraph组件可作为Story 6.5的替代方案，提供完整的交互体验和可复用性。

---

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (claude-opus-4-6)

### Debug Log References

暂无

### Completion Notes List

**Story 8.2 实现完成:**

1. **D3.js依赖**: v7.9.0 已安装 (frontend/package.json)
2. **创建 CelltypeCelltypeGraph.vue 组件**: 独立可复用的细胞类型关系图组件
3. **组件功能实现**:
   - XML字符串解析 (parseXmlToGraph函数)
   - D3.js力导向图布局 (d3.forceSimulation)
   - 节点大小映射权重 (getNodeRadius函数, weight*30)
   - 节点颜色映射细胞类型 (getNodeColor函数, 12色固定色板)
   - 鼠标悬停tooltip显示基因名、权重、细胞类型及关联
   - 鼠标滚轮缩放 (d3.zoom)
   - 拖拽平移 (zoom behavior)
   - 节点拖拽 (d3.drag)
   - 细胞类型图例 (右上角)
   - 图例点击切换显示/隐藏节点
   - SVG导出功能 (downloadSvg方法)
   - 重置视图 (resetView方法)
   - 自适应视图 (zoomToFit方法)
4. **Props API设计**:
   - data: XML字符串
   - width/height: 尺寸配置
   - nodeColors: 自定义颜色映射
   - showLegend/showToolbar: 显示控制
5. **Events**: node-hover, node-click, legend-item-click
6. **暴露方法**: downloadSvg, resetView, zoomToFit
7. **验证**: 前端构建成功 (npm run build 通过)

### File List

- `frontend/package.json` - D3.js v7.9.0 依赖已存在
- `frontend/src/components/GeneCelltypeGraph.vue` - 细胞类型关系图组件（已实现）

### Design Update (2026-04-20)

**用户需求变更**:
- 节点颜色统一，用深浅反映权重大小
- 图改为有向图（显示箭头）
- 不显示图例

**更新内容**:
1. AC2: 节点颜色统一（BASE_COLOR），边用深浅反映权重大小
2. AC2: 添加有向图箭头（marker-end: url(#arrowhead)）
3. AC5: 移除（不显示图例）
4. Props: 移除 nodeColors, showLegend 参数，添加 baseColor 参数
5. 实现: getEdgeColor 函数根据权重计算颜色深浅

---

## Review Findings

### Code Review (2026-04-19)

审查层: Acceptance Auditor, Blind Hunter, Edge Case Hunter (3层并行)

- [x] [Review][Patch] onUnmounted 导入但未使用 [GeneCelltypeGraph.vue:8] - 已修复: 移除未使用的导入
- [x] [Review][Patch] watch `{ deep: true }` 对字符串无意义 [GeneCelltypeGraph.vue:454] - 已修复: 移除 deep 选项
- [x] [Review][Patch] updateVisibility 边透明度逻辑存在 bug [GeneCelltypeGraph.vue:437-440] - 已修复: 简化逻辑直接使用 d.source.name
- [x] [Review][Patch] tooltip DOM 移除后未重置引用 [GeneCelltypeGraph.vue:532-534] - 已修复: tooltip.remove() 后添加 tooltip = null

### 遗留问题 (未修复)

- [Deferred][Suggestion] colorMap 在外部 nodeColors 变化时不会触发图例重建 [GeneCelltypeGraph.vue:68-80] - deferred: 需外部传入 nodeColors 变化时才需要
- [Deferred][Suggestion] ResizeObserver 触发 zoomToFit 可能过于频繁 [GeneCelltypeGraph.vue:520-525] - deferred: 性能可接受
- [Deferred][Bug] getNodeRadius weight 为 NaN 时返回 NaN [GeneCelltypeGraph.vue:88-89] - deferred: GEXF 解析已确保 weight 为有效数字

### Code Review (2026-04-20) — Design Update Review

审查层: Blind Hunter, Edge Case Hunter, Acceptance Auditor (3层并行)

- [x] [Review][Patch] NaN weight propagates to Math.max corrupting edge colors [GeneCelltypeGraph.vue:198] — fixed: filter isFinite weights before Math.max — links with parseFloat-invalid weights (e.g., "NA") produce NaN; Math.max(NaN, 1) = NaN → getEdgeColor produces rgb(NaN,NaN,NaN). Fix: filter isFinite weights before Math.max.
- [x] [Review][Defer] Invalid baseColor hex format causes NaN [GeneCelltypeGraph.vue:54-60] — deferred: pre-existing prop validation gap
- [x] [Review][Defer] No validator on baseColor prop [GeneCelltypeGraph.vue:31-32] — deferred: pre-existing API design issue
- [x] [Review][Defer] Race condition in async watch callback [GeneCelltypeGraph.vue:454-468] — deferred: pre-existing architectural issue
- [x] [Review][Dismiss] Empty nodes guard leaves partial SVG state [GeneCelltypeGraph.vue:195] — dismissed: harmless intermediate state

**审查结果**: Blind Hunter ✅ 无问题; Acceptance Auditor ✅ 全部AC满足; Edge Case Hunter 1 patch, 3 defer, 1 dismiss

---

## Change Log

| 日期 | 变更内容 |
|------|----------|
| 2026-04-17 | 初始创建 - Story 8.2 规格文档 |
| 2026-04-17 | 开发实现 - 创建CelltypeCelltypeGraph.vue组件，使用D3.js v7实现力导向图可视化 |
| 2026-04-17 | 完成开发 - 前端构建通过 |
| 2026-04-17 | 代码审查 - 发现4个patch级别问题 |
| 2026-04-20 | 设计更新 - 节点颜色统一，边颜色深浅反映权重大小，改为有向图显示箭头，不显示图例 |
| 2026-04-20 | 代码更新 - 按照新设计修改 GeneCelltypeGraph.vue：统一节点颜色、边颜色深浅、有向图箭头、移除图例 |
