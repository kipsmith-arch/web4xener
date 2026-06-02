---
stepsCompleted: []
lastStep: ''
storyId: '14.7'
storyKey: '14-7-evidence-table-模式'
storyFile: '_bmad-output/implementation-artifacts/14-7-evidence-table-模式.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-7-evidence-table.md'
inputDocuments: []
generatedTestFiles: []
---

# Story 14.7: Evidence Table 模式

## Story Metadata
- **Story ID**: 14.7
- **Story Key**: 14-7-evidence-table-模式
- **Epic**: Epic 14: UI v2 全面重构
- **Status**: ready-for-dev
- **Created**: 2026-05-30

## Background
ResultPage.vue currently shows a placeholder for "证据表视图将在后续迭代中实现". This story implements the EvidenceTable.vue component with D3.js for the Table view mode in result display.

## Technical Context
- **Location**: `frontend/src/components/result/EvidenceTable.vue` (NEW)
- **Parent View**: `frontend/src/views/ResultPage.vue` - Table mode placeholder to be replaced
- **API Data Source**: `getGeneGraph(taskId, cluster)` returns XML/JSON with Gene-Homolo-Celltype relationships
- **UI Framework**: Vue 3 + D3.js + Element Plus

## Design Reference
See UX Design Specification Section 5.3.2 "主展示区 Table":
- D3.js 渲染，分层固定布局
- 三列横向固定位置: Gene 列 | Homolo 列 | Celltype 列
- 同列节点垂直排列（Y 轴自动布局）
- 有向边用箭头线从左向右绘制
- 不显示 celltype-celltype 之间的边
- 悬停 Gene -> 高亮路径到对应的 Homolo -> Celltype
- 点击 Celltype -> 展开侧边悬浮窗显示权重详情
- 支持纵向滚动（节点过多时）

## Acceptance Criteria

### AC1: EvidenceTable.vue 组件结构
- [ ] 组件文件创建在正确位置 `frontend/src/components/result/EvidenceTable.vue`
- [ ] 接收 `taskId` 和 `filterCluster` props（与 UmapCanvas 一致）
- [ ] D3.js SVG 容器，自适应尺寸

### AC2: 三列分层布局
- [ ] 三列固定宽度: Gene(30%) | Homolo(30%) | Celltype(40%)
- [ ] 同列节点 Y 轴自动垂直分布
- [ ] 支持纵向滚动

### AC3: 有向边渲染
- [ ] Gene → Homolo 边用实线箭头（蓝色）
- [ ] Homolo → Celltype 边用实线箭头（橙色）
- [ ] 不渲染 celltype-celltype 边

### AC4: 路径高亮交互
- [ ] 悬停 Gene 节点，高亮该基因到 Homolo 到 Celltype 的完整路径
- [ ] 高亮样式: 边加粗 + 节点放大 + 透明度变化
- [ ] 移出后恢复默认状态

### AC5: Celltype 点击交互
- [ ] 点击 Celltype 节点，触发 `celltype-click` 事件，传递 celltype 名称
- [ ] 用于触发侧边悬浮窗显示权重详情

### AC6: 集成到 ResultPage
- [ ] ResultPage.vue Table 模式使用 EvidenceTable.vue 替代占位符
- [ ] 传入正确的 taskId 和 filterCluster
- [ ] 与 UMAP/Graph 模式切换行为一致

## Technical Notes

### Data Structure Expected
```javascript
// From getGeneGraph API
{
  nodes: [
    { id: 'gene:AT1G01010', type: 'gene', label: 'AT1G01010' },
    { id: 'homolo:Os01g01010', type: 'homolo', label: 'Os01g01010' },
    { id: 'celltype:leaf', type: 'celltype', label: 'Leaf' }
  ],
  edges: [
    { source: 'gene:AT1G01010', target: 'homolo:Os01g01010' },
    { source: 'homolo:Os01g01010', target: 'celltype:leaf' }
  ]
}
```

### D3 Layout Strategy
- Use D3 force simulation or simple table layout
- X positions fixed per column type
- Y positions auto-calculated based on node count per column
- Links rendered as curved paths with arrows

## Tasks

### Implementation
1. Create `EvidenceTable.vue` with D3.js SVG rendering
2. Implement three-column fixed layout
3. Render directed edges with arrows (gene→homolo, homolo→celltype)
4. Implement hover highlight for path highlighting
5. Implement click handler for celltype nodes
6. Update `ResultPage.vue` to use EvidenceTable component

### Testing
1. Create unit tests for EvidenceTable component
2. Create E2E test for Table view mode

## Definition of Done
- [x] EvidenceTable.vue renders correctly with mock data
- [x] Three-column layout displays correctly
- [x] Path highlighting works on hover
- [x] Celltype click emits event
- [x] ResultPage integration works
- [x] All tests pass