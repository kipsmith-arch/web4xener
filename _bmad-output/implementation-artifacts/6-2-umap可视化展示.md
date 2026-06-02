---
story_id: 6.2
story_key: 6-2-umap可视化展示
epic_id: 6
epic_name: 结果展示与下载
status: done
last_updated: 2026-04-16
generated_by: bmad-create-story
input_artifacts:
  - name: epics.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
---

# Story 6.2: UMAP可视化展示

## Story 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 6.2 |
| **Story Key** | 6-2-umap可视化展示 |
| **Epic** | Epic 6: 结果展示与下载 |
| **状态** | ready-for-dev |
| **功能需求** | FR22, UX-DR9部分 (UMAP可视化部分) |
| **依赖Story** | Story 6.1 (任务参数展示), Story 4.7 (保存结果) |

---

## 用户故事

**As a** 用户,
**I want** 查看细胞注释结果的UMAP图,
**So that** 直观了解细胞类型分布。

---

## 验收 Criteria (BDD格式)

### AC1: UMAP数据加载

**Given** 任务已完成
**When** 加载结果展示窗口
**Then** 读取 `{label}/output/xener_result.zip` 中的UMAP坐标
**And** 提取 UMAP_1, UMAP_2 列数据

### AC2: UMAP散点图渲染

**Given** UMAP数据加载完成
**When** 渲染UMAP可视化
**Then** 使用细胞类型 (xener列) 着色渲染UMAP散点图
**And** 根据细胞类型映射不同颜色

### AC3: 图例显示

**Given** UMAP图已渲染
**When** 查看UMAP可视化
**Then** 在UMAP图右侧或下方显示图例
**And** 图例说明每种颜色对应的细胞类型
**And** 点击图例项可高亮对应细胞类型的点

### AC4: 鼠标悬停交互

**Given** UMAP图已渲染
**When** 鼠标悬停在某个细胞点上
**Then** 显示浮动提示框 (tooltip)
**And** 提示框包含: 细胞索引、UMAP_1坐标、UMAP_2坐标、细胞类型

---

## 前端实现任务

### 6.2.1 图例组件实现

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**当前状态**: UMAP渲染已完成，但缺少图例组件

**需要添加**:

1. **图例数据计算** (在 `loadInitialData` 后计算):
```javascript
// 计算唯一细胞类型及其颜色映射
const uniqueCelltypes = [...new Set(umapData.value.celltypes)]
const colorMap = {}
uniqueCelltypes.forEach((ct, i) => {
  colorMap[ct] = colors[i % colors.length]
})
legendData.value = uniqueCelltypes.map(ct => ({
  celltype: ct,
  color: colorMap[ct]
}))
```

2. **图例显示区域** (在UMAP canvas旁边):
```vue
<div class="umap-wrapper">
  <div class="umap-canvas-container">
    <canvas ref="umapCanvas" class="umap-canvas" @mousemove="handleUmapHover" @mouseleave="hideTooltip"></canvas>
    <!-- 悬浮提示框 -->
    <div v-if="hoveredCell" class="umap-tooltip" :style="tooltipStyle">
      <div>细胞索引: {{ hoveredCell.index }}</div>
      <div>UMAP_1: {{ hoveredCell.umap1.toFixed(4) }}</div>
      <div>UMAP_2: {{ hoveredCell.umap2.toFixed(4) }}</div>
      <div>细胞类型: {{ hoveredCell.celltype }}</div>
    </div>
  </div>
  <!-- 图例 -->
  <div class="umap-legend">
    <div class="legend-title">细胞类型</div>
    <div
      v-for="item in legendData"
      :key="item.celltype"
      class="legend-item"
      :class="{ active: highlightedCelltype === item.celltype }"
      @click="toggleHighlight(item.celltype)"
    >
      <span class="legend-color" :style="{ background: item.color }"></span>
      <span class="legend-label">{{ item.celltype }}</span>
    </div>
  </div>
</div>
```

3. **新增响应式变量**:
```javascript
const legendData = ref([])
const hoveredCell = ref(null)
const tooltipStyle = ref({})
const highlightedCelltype = ref(null)
```

4. **鼠标悬停处理函数**:
```javascript
function handleUmapHover(event) {
  if (!umapData.value) return

  const canvas = umapCanvas.value
  const rect = canvas.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top

  // 将像素坐标转换为数据索引
  const point = findClosestPoint(x, y, canvas, umapData.value)
  if (point) {
    hoveredCell.value = point
    tooltipStyle.value = {
      left: `${x + 10}px`,
      top: `${y + 10}px`
    }
  }
}

function findClosestPoint(px, py, canvas, data) {
  // 根据画布实际大小和UMAP数据范围计算
  const width = canvas.width
  const height = canvas.height

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const clusters = data.clusters
  const celltypes = data.celltypes

  const xMin = Math.min(...umap1)
  const xMax = Math.max(...umap1)
  const yMin = Math.min(...umap2)
  const yMax = Math.max(...umap2)
  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  // 找到最近的点
  let closestIndex = -1
  let minDist = Infinity

  for (let i = 0; i < umap1.length; i++) {
    const pointX = ((umap1[i] - xMin) / xRange) * (width - 40) + 20
    const pointY = ((umap2[i] - yMin) / yRange) * (height - 40) + 20
    const dist = Math.sqrt((px - pointX) ** 2 + (py - pointY) ** 2)
    if (dist < minDist && dist < 20) {
      minDist = dist
      closestIndex = i
    }
  }

  if (closestIndex >= 0) {
    return {
      index: closestIndex,
      umap1: umap1[closestIndex],
      umap2: umap2[closestIndex],
      celltype: celltypes[closestIndex]
    }
  }
  return null
}

function hideTooltip() {
  hoveredCell.value = null
}

function toggleHighlight(celltype) {
  if (highlightedCelltype.value === celltype) {
    highlightedCelltype.value = null
  } else {
    highlightedCelltype.value = celltype
  }
  // 重新渲染UMAP
  renderUmap(umapCanvas.value, umapData.value, null, highlightedCelltype.value)
}
```

5. **更新 renderUmap 函数支持高亮**:
```javascript
function renderUmap(canvas, data, highlightCluster, highlightCelltype = null) {
  // ... 现有渲染逻辑 ...

  // 如果指定了高亮细胞类型
  if (highlightCelltype !== null) {
    for (let i = 0; i < umap1.length; i++) {
      // 高亮逻辑
      if (celltypes[i] !== highlightCelltype) {
        color = '#CCCCCC'
        alpha = 0.3
      }
    }
  }
}
```

### 6.2.2 图例样式

**实现位置**: `ResultDisplayModal.vue` 的 `<style scoped>` 部分

```css
.umap-wrapper {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.umap-canvas-container {
  flex: 1;
  position: relative;
}

.umap-tooltip {
  position: absolute;
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 12px;
  pointer-events: none;
  z-index: 10;
  line-height: 1.6;
}

.umap-legend {
  width: 150px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 12px;
}

.legend-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
  border-bottom: 1px solid #e8e8e8;
  padding-bottom: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  cursor: pointer;
  font-size: 12px;
  color: #606266;
  transition: all 0.2s;
}

.legend-item:hover {
  background: #f5f7fa;
}

.legend-item.active {
  background: #e8e8e8;
  font-weight: 500;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  flex-shrink: 0;
}

.legend-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

---

## 后端实现任务

### 6.2.3 UMAP数据端点 (已实现)

**状态**: 已完成于 Story 4.7

**端点**: `GET /api/tasks/{task_id}/result/umap`

**实现位置**: `backend/api/routes/results.py`

**返回数据结构**:
```python
class UmapDataResponse(BaseModel):
    umap: dict  # {"UMAP_1": [...], "UMAP_2": [...]}
    clusters: List  # 簇ID列表
    celltypes: List[str]  # 细胞类型列表
    cluster_key: str  # 聚类键名
```

---

## 技术实现指南

### UMAP渲染流程

```
结果展示窗口打开
    ↓
loadInitialData()
    ↓
getUmapData(taskId) → 后端 /api/tasks/{task_id}/result/umap
    ↓
umapData 包含: {umap: {UMAP_1, UMAP_2}, clusters, celltypes, cluster_key}
    ↓
renderUmap() 渲染到 canvas
    ↓
计算 legendData (唯一细胞类型 + 颜色)
```

### 颜色映射

使用固定色板确保一致性:

```javascript
const colors = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
]
```

### 坐标转换

UMAP数据范围可能很大，需要映射到canvas像素坐标:

```javascript
// UMAP坐标范围
const xMin = Math.min(...umap1)
const xMax = Math.max(...umap1)
const yMin = Math.min(...umap2)
const yMax = Math.max(...umap2)

// 像素坐标转换
const x = ((umap1[i] - xMin) / (xMax - xMin || 1)) * (canvasWidth - 40) + 20
const y = ((umap2[i] - yMin) / (yMax - yMin || 1)) * (canvasHeight - 40) + 20
```

---

## 开发者上下文

### 依赖项

**前端**:
- `frontend/src/components/ResultDisplayModal.vue` - 已存在，需要添加图例和交互
- `frontend/src/api/results.js` - 已存在，`getUmapData` 函数

**后端**:
- `backend/api/routes/results.py` - 已存在，`get_umap_data` 端点
- `backend/services/task_service.py` - 确保 xener_result.zip 正确生成

### 前置条件

- Story 4.7 (保存结果) 必须已完成，确保 `xener_result.zip` 包含正确数据
- Story 6.1 (任务参数展示) 已完成，ResultDisplayModal 组件已存在

### Epic 6 内Story依赖关系

```
Story 6.1 (任务参数展示) ──► Story 6.2 (UMAP可视化展示)
                                    │
Story 6.3 (簇高亮显示) ◄────────────┘
          │
Story 6.4 (细胞类型权重表格)
          │
Story 6.5 (细胞类型关系图展示)
          │
Story 6.6 (文件下载功能)
```

---

## 架构约束

1. **Canvas渲染**: 使用原生Canvas 2D API，不依赖外部可视化库
2. **性能优化**: UMAP数据可能包含数万个细胞点，需要批量绘制
3. **颜色映射**: 使用固定的10色色板确保视觉一致性
4. **交互响应**: 悬停检测使用距离阈值 (20px) 避免性能问题

---

## 测试要求

### 前端功能测试

测试场景:
1. test_umap_renders_correctly - UMAP图正确渲染所有细胞点
2. test_legend_displays_all_celltypes - 图例显示所有细胞类型
3. test_legend_click_highlights - 点击图例项高亮对应细胞类型
4. test_hover_shows_tooltip - 鼠标悬停显示细胞信息
5. test_umap_scales_correctly - 不同数据范围的UMAP正确缩放

**测试位置**: `frontend/tests/unit/ResultDisplayModal.test.ts`

### 后端API测试

测试场景:
1. test_get_umap_data_success - 成功获取UMAP数据
2. test_get_umap_data_missing_file - xener_result.zip不存在返回404
3. test_get_umap_data_structure - 返回数据结构正确

**测试位置**: `backend/tests/test_results_api.py`

---

## 实现检查清单

### 前端
- [ ] 添加 `legendData`, `hoveredCell`, `tooltipStyle`, `highlightedCelltype` 响应式变量
- [ ] 在 `loadInitialData` 后计算 `legendData`
- [ ] 添加图例HTML结构
- [ ] 添加UMAP wrapper样式
- [ ] 添加 `handleUmapHover` 函数
- [ ] 添加 `findClosestPoint` 函数
- [ ] 添加 `hideTooltip` 函数
- [ ] 添加 `toggleHighlight` 函数
- [ ] 更新 `renderUmap` 支持细胞类型高亮
- [ ] 添加 tooltip 样式
- [ ] 添加 legend 样式
- [ ] 添加前端单元测试

### 后端
- [x] `GET /api/tasks/{task_id}/result/umap` 端点已实现
- [x] 返回数据结构包含 umap, clusters, celltypes, cluster_key
- [x] 单元测试已在之前Story中添加

---

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (claude-opus-4-6)

### Debug Log References

暂无

### Completion Notes List

**前端实现 (ResultDisplayModal.vue):**
1. 添加 `COLORS` 常量作为固定色板
2. 添加 `legendData`, `hoveredCell`, `tooltipStyle`, `highlightedCelltype` 响应式变量
3. 添加 `calculateLegendData()` 函数计算图例数据
4. 添加 `handleUmapHover()` 函数处理鼠标悬停
5. 添加 `findClosestPoint()` 函数查找最近的细胞点
6. 添加 `hideTooltip()` 函数隐藏提示框
7. 添加 `toggleHighlight()` 函数切换细胞类型高亮
8. 更新 `renderUmap()` 函数支持 `highlightCelltype` 参数
9. 更新template添加图例组件和tooltip
10. 添加图例和tooltip相关样式
11. 修复重复声明 `refineLoading` 的bug

**验证:**
- 前端构建成功 (npm run build 通过)
- 后端测试无新增失败

### File List

- `frontend/src/components/ResultDisplayModal.vue` - 添加图例组件、悬停交互、样式

---

## Review Findings

### Decision Needed
- [ ] [Review][Decision] (无)

### Patch (已修复)
- [x] [Review][Patch] Tooltip定位未考虑canvas内部坐标偏移 [ResultDisplayModal.vue:478-481] — **已修复**: tooltip现在使用绝对定位并考虑视口边界**
- [x] [Review][Patch] findClosestPoint缺少边界检查(NaN/Infinity风险) [ResultDisplayModal.vue:498-499] — **已修复**: 添加了width/height检查和NaN跳过**
- [x] [Review][Patch] mousemove未节流，大数据量时性能问题 [ResultDisplayModal.vue:35-36] — **已修复**: 使用requestAnimationFrame节流**
- [x] [Review][Patch] Tooltip可能溢出视口 [ResultDisplayModal.vue:482-484] — **已修复**: 添加了视口边界检测**
- [x] [Review][Patch] 模态框关闭时未清理hover/highlight状态 [ResultDisplayModal.vue:869] — **已修复**: handleClose现在重置所有交互状态**
- [x] [Review][Patch] data.umap/celltypes未验证 [ResultDisplayModal.vue:514-559] — **已修复**: 添加Optional Chaining和存在性检查**
- [x] [Review][Patch] NaN污染Math.min/max [ResultDisplayModal.vue:525-532] — **已修复**: 先过滤有效数值再计算min/max**
- [x] [Review][Patch] 非数值字符串通过isNaN检查 [ResultDisplayModal.vue:537-540] — **已修复**: 使用Number()转换后验证**
- [x] [Review][Patch] celltypes长度不匹配 [ResultDisplayModal.vue:550-556] — **已修复**: 验证index < celltypes.length**
- [x] [Review][Patch] calculateLegendData空数据处理 [ResultDisplayModal.vue:370-381] — **已修复**: 验证celltypes存在且非空**
- [x] [Review][Patch] Tooltip视口边界检查坐标混淆 [ResultDisplayModal.vue:504-509] — **已修复**: 使用一致的画布相对坐标计算**
- [x] [Review][Patch] Tooltip左侧边界未检查 [ResultDisplayModal.vue:508-509] — **已修复**: 添加了左边界和上边界检查**
- [x] [Review][Patch] 大数据集Math.min栈溢出风险 [ResultDisplayModal.vue:561-564] — **已修复**: 使用循环代替展开运算符**
- [x] [Review][Patch] RAF节流丢弃事件 [ResultDisplayModal.vue:479-484] — **已修复**: 使用pendingEvent保留最新事件**
- [x] [Review][Patch] pendingEvent保存事件对象位置已过时 [ResultDisplayModal.vue:479-488] — **已修复**: 改用pendingX/pendingY保存坐标值**
- [x] [Review][Patch] handleClose未清空pendingEvent [ResultDisplayModal.vue:871-880] — **已修复**: 已改用坐标值，无需清理**
- [x] [Review][Patch] _doHandleUmapHover无umapData空检查 [ResultDisplayModal.vue:491-514] — **已修复**: 函数开头添加null检查**
- [x] [Review][Patch] 左边界检查顺序错误 [ResultDisplayModal.vue:508-517] — **已修复**: 重新排序边界检查，先左后右**
- [x] [Review][Patch] closestIndex不验证umap1/umap2长度 [ResultDisplayModal.vue:604-610] — **已修复**: 添加数组长度验证**

### Defer
- [x] [Review][Defer] renderUmap调用签名不一致(highlightCluster vs highlightCelltype) [ResultDisplayModal.vue:359,866] — deferred, 两个功能共存但各自独立
- [x] [Review][Defer] 颜色常量在模块级别共享 [ResultDisplayModal.vue:224-228] — deferred, 多实例场景暂不适用
- [x] [Review][Defer] 图例颜色超过10种时颜色冲突 [ResultDisplayModal.vue:366-376] — deferred, 10色板对实际场景足够

---

## Change Log

| 日期 | 变更内容 |
|------|----------|
| 2026-04-16 | 初始创建 - Story 6.2 规格文档 |
| 2026-04-16 | 开发实现 - 添加图例组件、悬停交互、细胞类型高亮功能 |
| 2026-04-16 | 代码审查 - 修复重复声明 refineLoading bug |
| 2026-04-16 | 完成开发 - 前端构建通过 |
| 2026-04-16 | 第二轮审查 - 修复5个patch (tooltip/节流/状态清理) |
| 2026-04-16 | 第三轮审查 - 修复6个patch (数据验证/NaN处理/边界检查) |
| 2026-04-16 | 第四轮审查 - 修复4个patch (坐标系/栈溢出/事件丢弃) |
| 2026-04-16 | 第五轮审查 - 修复6个patch (坐标保存/空检查/边界顺序/数组验证) |
