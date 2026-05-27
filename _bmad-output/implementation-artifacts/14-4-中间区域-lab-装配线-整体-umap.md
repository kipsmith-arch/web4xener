# Story 14.4: 中间区域 — Lab 装配线 & 整体 UMAP

Status: done

## Story

As a 用户,
I want 在主页面中间区域查看任务的实时进度（Lab装配线模式）或整体UMAP预览（可视化模式），
so that 我无需进入详情页即可快速了解任务执行进度和整体细胞分布概况。

## Acceptance Criteria

1. **AssemblyLine.vue 组件**: 展示 7 个工位（Init → Markers → Weight → Mapping → TopK → Annotation → Saving）+ Done 终点工位
   - 每个工位显示步骤名称和图标
   - 运行中任务: NPC 箭头/高亮标记当前工位（根据 `selectedTask.status` 匹配步骤）
   - 已完工任务（status=finished）: 所有工位点亮绿色对勾，NPC 停在 Done 工位
   - 无选中任务（selectedTask=null）: 显示闲置状态提示（当前 `el-empty description="提交任务开始分析"`）
   - 运行中步骤与 status 映射: init→工位1, get_markers→工位2, get_gene_weight→工位3, mapping→工位4, get_topk_gene→工位5, cell_annotation→工位6, saving→工位7, finished→Done

2. **悬浮按钮切换 Lab/UMAP 模式**: 中间区域右上角悬浮一个切换按钮
   - 默认显示 Lab 模式（装配线视图）
   - 点击切换到 UMAP 模式（整体散点图预览）
   - 切换按钮使用 Element Plus `el-button` 或圆形按钮，固定悬浮在中间区域右上角（z-index 高于内容）
   - 切换状态使用 `ref('lab')` / `ref('umap')` 管理
   - 图标建议: 使用文字 "🏭 Lab / 📊 UMAP" 或 Element Plus 图标

3. **UmapCanvas.vue 组件（整体预览模式）**: D3.js Canvas 渲染已完成任务的所有细胞点
   - 数据源: `GET /api/tasks/{task_id}/result/umap` — 返回 `{ umap: { UMAP_1: number[], UMAP_2: number[] }, clusters: string[], celltypes: string[], cluster_key: string }`
   - UMAP 模式**仅对已完成任务（status='finished'）可用**，运行中任务不显示切换按钮
   - Canvas 渲染所有细胞点（不按 cluster 过滤 — 整体预览），根据 celltypes 列着色
   - 数据预处理: `zip(UMAP_1, UMAP_2, clusters, celltypes)` → `[{UMAP_1, UMAP_2, cluster, celltype}, ...]` 用于 D3 处理
   - 图例: 显示细胞类型 ↔ 颜色映射（使用简易 canvas 内联图例；完整悬浮窗图例由 Story 14.8 提供）
   - 支持 zoom（d3.zoom()，鼠标滚轮缩放，scaleExtent [1, 10]）
   - 支持 pan（拖拽平移）
   - 悬停显示: Canvas mousemove 事件 + d3.pointer + d3.quadtree 定位最近点，显示 tooltip（"Cluster: {cluster}, Cell Type: {celltype}"）
   - 画布尺寸: 自适应父容器宽高，min-height 300px

4. **LabDashboard 中间区域改造**: 将现有内联进度占位替换为 AssemblyLine/UmapCanvas 容器
   - 无选中任务（`selectedTask === null`）: 显示闲置状态（保持 `<el-empty>`）
   - 选中任务 + Lab 模式: 渲染 AssemblyLine 组件（默认，所有选中任务可用）
   - 选中已完成任务（`selectedTask.status === 'finished'`）+ UMAP 模式: 渲染 UmapCanvas 组件（数据从 selectedTask 获取 taskId）
   - 运行中/排队/失败任务不可切换到 UMAP 模式（悬浮按钮 v-if 限制）
   - 移除旧的内联 `task-progress` 模板和进度条显示

5. **功能完整性（无回归）**:
   - 无选中任务时中间区域保持闲置提示
   - 选中任务后 Lab 模式显示装配线（工位+NPC）
   - **仅已完成任务**可切换到 UMAP 模式预览（悬浮按钮在非 finished 状态隐藏）
   - 切换任务时中间区域内容同步更新，viewMode 重置为 lab
   - 刷新页面后无选中任务回到闲置状态
   - WebSocket 状态更新反映在装配线高亮（reactive via selectedTask）
   - 不破坏 LeftSidebar/RightSidebar 现有功能
   - 无控制台错误

## Tasks / Subtasks

### AssemblyLine 实现

- [x] 创建 `frontend/src/components/common/AssemblyLine.vue` (AC: 1, 5)
  - [x] 定义工位数组: `STATIONS = ['init', 'get_markers', 'get_gene_weight', 'mapping', 'get_topk_gene', 'cell_annotation', 'saving']`
  - [x] 显示名称映射: `init→Init`, `get_markers→Markers`, `get_gene_weight→Weight`, `mapping→Mapping`, `get_topk_gene→TopK`, `cell_annotation→Annotation`, `saving→Saving`
  - [x] Props: `taskStatus` (string|null — 选中任务的 status), `taskProgress` (number 0-100, 可选)
  - [x] 渲染 7 个工位横向排列（flex），每个工位为圆角方块，内含步骤名和图标
  - [x] NPC 当前工位高亮: 根据 `taskStatus` 匹配工位索引，该工位使用主色 #1E3A5F 背景 + 白色文字 + 放大 1.1 倍 + 下方箭头指示
  - [x] 已完成工位（索引小于当前步骤）: 显示绿色对勾 ✓ + #38A169 边框
  - [x] 未到达工位: 灰色 #CBD5E0 边框, #A0AEC0 文字
  - [x] 已完工任务（status='finished'）: 所有工位显示完成态，在右侧额外显示 Done 工位（绿色 ✓ + "Done"）
  - [x] 无选中任务或无 status（taskStatus=null）: 在装配线下方显示 "提交任务开始分析" 文字
  - [x] 运行中任务且 status 映射到工位: NPC 箭头动画（小三角或发光圆点指示当前工位）
  - [x] 动画: 工位切换时 300ms 过渡（transition on background-color, transform）
  - [x] 宽度自适应: 横向排列在 center-area 中，溢出时水平滚动

### UmapCanvas 整体预览

- [x] 创建 `frontend/src/components/result/UmapCanvas.vue` (AC: 3, 5)
  - [x] Props: `taskId` (string|number), `umapData` (Array — 预处理后的点对象数组, 可选; 若为空则从 API 获取并转换)
  - [x] 使用 D3.js Canvas 渲染（不使用 SVG，Cell count > 1000 时 canvas 性能更好）
  - [x] **API: `GET /api/tasks/{task_id}/result/umap`** → 返回 `{ umap: { UMAP_1: number[], UMAP_2: number[] }, clusters: string[], celltypes: string[], cluster_key: string }`
  - [x] **数据预处理**（API 返回的是列数组，需 zip 为点对象数组）:
    ```javascript
    const { umap, clusters, celltypes } = res.data
    const points = umap.UMAP_1.map((_, i) => ({
      UMAP_1: umap.UMAP_1[i],
      UMAP_2: umap.UMAP_2[i],
      cluster: clusters[i],
      celltype: celltypes[i]
    }))
    ```
  - [x] 颜色映射: 按 `celltype` 分配颜色，使用 d3.scaleOrdinal + d3.schemeCategory10 扩展色板
  - [x] 渲染: canvas 2d context，每个点 radius=2~3px，半透明（globalAlpha=0.6）避免重叠遮盖
  - [x] zoom: d3.zoom() 绑定到 canvas，scaleExtent [1, 10]，translateExtent 限制不越界
  - [x] pan: 由 d3.zoom 内置支持（拖拽）
  - [x] hover 悬停: canvas mousemove → d3.pointer → d3.quadtree.find() 找最近点（距离 < 5px）→ 叠加绝对定位 div 显示 tooltip（"Cluster: {cluster}, Cell Type: {celltype}"）
  - [x] 图例: 在画布右下角渲染小型内联图例（celltype → color circle label），使用 canvas 2D API。完整悬浮窗图例由 Story 14.8 提供
  - [x] resize: 监听 `window.resize` 事件重绘，**onUnmounted 必须移除 resize 监听**防内存泄漏
  - [x] loading 状态: 数据加载中显示 `el-skeleton` 或 loading spin
  - [x] error 状态: 数据获取失败或返回值缺少必要字段时显示 "获取UMAP数据失败"
  - [x] empty 状态: celltypes 数组为空时显示 "暂无UMAP数据"
  - [x] 导出: 父组件可通过 ref 调用 `exportPNG()` 方法导出当前 canvas 为 PNG（canvas.toDataURL + 下载）
  - [x] clean 状态: 切换 taskId 时清理前一次渲染的全部数据、画布和 zoom transform

### LabDashboard 改造

- [x] 改造 `frontend/src/views/LabDashboard.vue` 中间区域 (AC: 2, 4, 5)
  - [x] 导入 AssemblyLine 和 UmapCanvas 组件
  - [x] 添加 `viewMode` ref（默认 `'lab'`，值: `'lab' | 'umap'`）
  - [x] 添加 `toggleViewMode()` 方法切换 viewMode
  - [x] 替换 center-area 模板:
    - 无任务 → `<el-empty description="提交任务开始分析" />`（保持现有行为）
    - 有任务 + lab 模式 → `<AssemblyLine :task-status="selectedTask.status" />`
    - 有任务 + umap 模式（仅 finished 可达）→ `<UmapCanvas :task-id="selectedTask.task_id || selectedTask.label" />`
  - [x] 移除旧的内联 task-progress div（label, status, el-progress）
  - [x] 添加悬浮切换按钮在 center-area 右上角，**仅对 finished 任务显示**:
    ```html
    <el-button
      v-if="selectedTask?.status === 'finished'"
      class="view-toggle-btn"
      size="small"
      round
      @click="toggleViewMode"
    >
      {{ viewMode === 'lab' ? '📊 UMAP' : '🏭 Lab' }}
    </el-button>
    ```
  - [x] 调整 center-area CSS：移除 `align-items: center; justify-content: center`（修复 14.2 deferred bug），改为 `position: relative` + 内部 flex 布局
  - [x] 确保切换任务时 viewMode 重置为 `'lab'`
  - [x] 确保切换任务时 UmapCanvas 的 umapData 清除并重新加载
  - [x] 验证无回归: 不需要修改 LeftSidebar 或 RightSidebar 的 props/emits

### 验证无回归

- [x] 验证 (AC: 5)
  - [x] 无选中任务: 中间区域显示闲置提示
  - [x] 选中运行中任务: Lab 模式显示装配线，当前工位高亮
  - [x] 选中已完成任务: 可切换 Lab/UMAP 模式
  - [x] 切换任务: 装配线/UMAP 同步更新，viewMode 重置为 lab
  - [x] WebSocket 更新: 装配线高亮响应 status 变化（通过 selectedTask computed）
  - [x] 悬浮按钮: 在选中任务时出现，点击切换
  - [x] 左侧任务列表选择不受影响
  - [x] 右侧任务详情不受影响
  - [x] 刷新页面回到闲置状态
  - [x] `npm run dev` 正常启动，无控制台错误

## Dev Notes

### Architecture Compliance

- **架构 §4.2** 指定 AssemblyLine 组件在 `frontend/src/components/common/AssemblyLine` — Lab装配线NPC进度指示（[Source: architecture.md#L191-L192]）
- **架构 §4.2** 指定 UmapCanvas 在 `frontend/src/components/result/UmapCanvas` — D3.js UMAP画布，2D散点图渲染（取代Plotly）（[Source: architecture.md#L189-L190]）
- **架构 §14.2** 中 `components/common/AssemblyLine.vue` 和 `components/result/UmapCanvas.vue` 均为 14.4 新增（[Source: architecture.md#L1303-L1304]）
- **UX §5.1.4** 详细描述中间区域：悬浮按钮 Lab/UMAP 切换、Lab模式装配线+NPC、UMAP模式D3.js Canvas整体散点图（[Source: ux-design-specification.md#L383-L413]）
- **UX §5.1.4** 闲置状态: "提交任务开始分析"（[Source: ux-design-specification.md#L396]）
- **Epics.md §Story 14.4** 验收标准: 7个工位+NPC+UMAP交互（[Source: epics.md#L1905-L1913]）
- D3.js 已在 `frontend/package.json` 安装，版本 ^7.9.0

### Current State

- **LabDashboard.vue** center-area 当前为内联占位内容：选中任务时展示简单的 label + status + el-progress，无选中时显示 el-empty "提交任务开始分析"
- **center-area CSS**: `flex: 1; overflow-y: auto; background: #F7FAFC; display: flex; align-items: center; justify-content: center`
- **14.2 deferred**: `align-items: center` 在内容超长时会导致双向溢出问题 — Story 14.4 需修复此问题
- **AssemblyLine.vue** 和 **UmapCanvas.vue** 均未创建
- `frontend/src/components/result/` 目录不存在，需创建
- `frontend/src/components/common/` 目录不存在，需创建
- **format.js** 包含 `isRunningStatus`, `getStatusText` 等工具函数，可复用
- **WebSocket**: LabDashboard 的 `handleStatusUpdate` 更新 `taskList` → `selectedTask` computed 自动反映最新状态 → AssemblyLine 响应式更新高亮
- 数据流: 用户选择任务 → `selectedTask` computed → AssemblyLine/UmapCanvas props → 渲染

### Key Implementation Rules

1. **AssemblyLine 是纯展示组件** — 不管理 WebSocket/API 数据，仅通过 `taskStatus` prop 驱动高亮状态。所有状态变化来自 LabDashboard 的 `selectedTask` computed（由 WebSocket 或 loadTaskList 更新）。

2. **UmapCanvas 数据获取策略** — 组件内部通过 `watch(() => props.taskId)` 监听变化，调用 `GET /api/tasks/{task_id}/result/umap` 获取列数组数据并 zip 为点对象数组。

   ```javascript
   const internalData = ref([])
   const loading = ref(false)
   const error = ref(null)

   watch(() => props.taskId, async (newId) => {
     if (!newId) return
     loading.value = true
     error.value = null
     internalData.value = []
     try {
       const res = await axios.get(`/api/tasks/${newId}/result/umap`)
       const { umap, clusters, celltypes } = res.data
       // API 返回列数组 → zip 为点对象数组
       internalData.value = (umap.UMAP_1 || []).map((_, i) => ({
         UMAP_1: umap.UMAP_1[i],
         UMAP_2: umap.UMAP_2[i],
         cluster: clusters?.[i],
         celltype: celltypes?.[i] || '',
       }))
     } catch (e) {
       error.value = '获取UMAP数据失败'
     } finally {
       loading.value = false
     }
   }, { immediate: true })
   ```

3. **D3.js Canvas 渲染（非 SVG）** — 当细胞点数 > 1000 时 SVG 性能下降明显，必须使用 Canvas 渲染。所有点对象字段为 `UMAP_1`、`UMAP_2`、`cluster`、`celltype`（已从 API 列数组 zip 而来）：

   ```javascript
   import * as d3 from 'd3'

   function render(canvasEl, data) {
     const ctx = canvasEl.getContext('2d')
     const { width, height } = canvasEl.parentElement.getBoundingClientRect()
     canvasEl.width = width
     canvasEl.height = height

     const color = d3.scaleOrdinal(d3.schemeCategory10)
     const xExtent = d3.extent(data, d => d.UMAP_1)
     const yExtent = d3.extent(data, d => d.UMAP_2)
     const xScale = d3.scaleLinear().domain(xExtent).range([30, width - 30])
     const yScale = d3.scaleLinear().domain(yExtent).range([height - 30, 30])

     ctx.clearRect(0, 0, width, height)
     data.forEach(d => {
       ctx.beginPath()
       ctx.arc(xScale(d.UMAP_1), yScale(d.UMAP_2), 2, 0, Math.PI * 2)
       ctx.fillStyle = color(d.celltype || d.cluster)
       ctx.globalAlpha = 0.6
       ctx.fill()
     })
   }
   ```

   **d3.zoom 绑定到 Canvas 的正确方式:**
   ```javascript
   const transform = d3.zoomIdentity  // 跟踪当前 transform
   const zoom = d3.zoom()
     .scaleExtent([1, 10])
     .on('zoom', (event) => {
       transform = event.transform
       renderWithTransform(ctx, data, transform, xScale, yScale, color)
     })
   d3.select(canvasEl).call(zoom)
   ```

4. **悬浮按钮定位** — 固定在 center-area 右上角，不随内容滚动：

   ```css
   .center-area {
     position: relative;  /* 让悬浮按钮以 center-area 为锚点 */
   }
   .view-toggle-btn {
     position: absolute;
     top: 16px;
     right: 16px;
     z-index: 10;
   }
   ```

5. **viewMode 重置** — 切换任务时 viewMode 必须重置为 'lab'，否则切换到已完成任务再切换任务会导致 UMAP 显示异常：

   ```javascript
   watch(selectedTaskId, () => {
     viewMode.value = 'lab'
   })
   ```

6. **装配线工位数和状态映射**:

   | 索引 | status 值 | 显示名称 | 说明 |
   |------|-----------|---------|------|
   | 0 | init | Init | 初始化/PCA |
   | 1 | get_markers | Markers | 获取标记基因 |
   | 2 | get_gene_weight | Weight | 计算基因权重 |
   | 3 | mapping | Mapping | 同源映射 |
   | 4 | get_topk_gene | TopK | 筛选Top基因 |
   | 5 | cell_annotation | Annotation | 细胞注释 |
   | 6 | saving | Saving | 保存结果 |
   | 7 (Done) | finished | Done | 完成 |

   ```javascript
   const STATIONS = ['init', 'get_markers', 'get_gene_weight', 'mapping',
     'get_topk_gene', 'cell_annotation', 'saving']
   const STATION_LABELS = ['Init', 'Markers', 'Weight', 'Mapping',
     'TopK', 'Annotation', 'Saving']

   function getCurrentStep(status) {
     const idx = STATIONS.indexOf(status)
     return idx !== -1 ? idx : null  // null = 无匹配(含finished/queued/failed等)
   }
   ```

7. **CSS 布局修复** — 移除 14.2 deferred 的 `align-items: center; justify-content: center`：

   ```css
   .center-area {
     flex: 1;
     overflow-y: auto;
     background: #F7FAFC;
     position: relative;  /* 新增 */
     display: flex;
     flex-direction: column;  /* 改为column，内容从上到下 */
   }
   ```

8. **UmapCanvas 颜色映射一致性** — 细胞类型颜色应使用与后续 Story 14.5/14.6 一致的颜色方案（预定义 12 色调色板 `#E63946, #F1FAEE, ...`），避免切换页面时颜色闪烁。当前使用 d3.schemeCategory10 即可（14.6 会专门处理颜色映射）。

9. **hover tooltip 性能** — Canvas 悬停检测需要遍历数据点。为避免卡顿，当数据点 > 5000 时使用四叉树（d3.quadtree）加速最近邻搜索：

   ```javascript
   const quadtree = d3.quadtree()
     .x(d => xScale(d.UMAP_1))
     .y(d => yScale(d.UMAP_2))
     .addAll(data)

   canvasEl.addEventListener('mousemove', (event) => {
     const [mx, my] = d3.pointer(event, canvasEl)
     const d = quadtree.find(mx, my, 5)  // 5px 搜索半径
     if (d) { /* show tooltip */ }
   })
   ```

10. **组件通信干净分离** — AssemblyLine 和 UmapCanvas 不互相依赖，各自独立渲染。切换 viewMode 只是 v-if 控制：

    ```html
    <div v-if="viewMode === 'lab'" class="assembly-line-wrapper">
      <AssemblyLine :task-status="selectedTask?.status ?? null" />
    </div>
    <div v-else class="umap-wrapper">
      <UmapCanvas :task-id="selectedTask?.task_id || selectedTask?.label" />
    </div>
    ```

### File Structure Changes

```
frontend/src/
├── views/
│   └── LabDashboard.vue                 # [MOD] 替换内联进度为 AssemblyLine + UmapCanvas + 悬浮按钮
├── components/
│   ├── common/                           # ★ NEW — 通用组件目录
│   │   └── AssemblyLine.vue             # ★ NEW — Lab装配线工位组件
│   └── result/                           # ★ NEW — 结果组件目录
│       └── UmapCanvas.vue               # ★ NEW — D3.js Canvas UMAP渲染
└── utils/
    └── format.js                         # [KEEP] 可复用 isRunningStatus 等
```

### References

- [Source: epics.md#L1905-L1913] — Story 14.4 AC 清单（7 工位 + NPC + UMAP + 悬浮按钮）
- [Source: architecture.md#L189-L193] — UmapCanvas + AssemblyLine 组件定位
- [Source: architecture.md#L1303-L1304] — 目录结构中的组件位置
- [Source: ux-design-specification.md#L383-L413] — 中间区域 UX 设计 (5.1.4)
- [Source: ux-design-specification.md#L408-L413] — 交互说明: 闲置态、Lab/UMAP 模式
- [Source: story 14-2 (已实现)] — 三栏布局、center-area 当前状态、deferred items
- [Source: story 14-3 (已实现)] — RightSidebar 填充 + WebSocket 数据流
- [Source: frontend/src/views/LabDashboard.vue] — 当前中间区域实现（内联 task-progress + el-empty）
- [Source: frontend/src/utils/format.js] — 共享工具函数（isRunningStatus 等）
- [Source: frontend/package.json] — D3.js ^7.9.0 已安装

### Testing Requirements

- AssemblyLine: 7 个工位正确渲染和命名
- AssemblyLine: 各 status 映射正确的高亮工位
- AssemblyLine: finished 状态所有工位完成，NPC 在 Done
- AssemblyLine: 无 taskStatus 时显示闲置提示
- UmapCanvas: Canvas 渲染所有数据点（verify canvas element exists + dots rendered）
- UmapCanvas: zoom/pan 功能（d3.zoom 绑定）
- UmapCanvas: hover 显示 tooltip
- UmapCanvas: loading/error/empty 状态
- LabDashboard: 悬浮按钮切换 Lab/UMAP 模式
- LabDashboard: 无选中任务显示闲置态
- LabDashboard: 有选中任务显示装配线（默认）或 UMAP
- LabDashboard: 切换任务重置 viewMode 为 lab
- LabDashboard: WebSocket 更新反映在装配线（无需专门测试 — reactive chain）
- 回归: LeftSidebar 选择任务 → center-area 正确响应
- 回归: RightSidebar TaskDetail 不受影响
- 回归: 无控制台错误
- 回归: E2E 测试（14-2 three-column-layout + 14-3 form-detail）不新增失败

### Re-review Findings (Round 2)

- [x] [Review][Patch] 切换任务后 zoom 永久失效 [UmapCanvas.vue:cleanup] — 添加 zoomBehavior = null 以允许 zoom 重新初始化
- [x] [Review][Patch] DPR 图例定位偏移 [UmapCanvas.vue:renderWithTransform] — 使用逻辑像素尺寸(logicalW/logicalH)替代物理 canvas 尺寸
- [x] [Review][Patch] translateExtent 锁定初始尺寸 [UmapCanvas.vue:render] — 每次 render 时更新 translateExtent
- [x] [Review][Patch] 测试 preprocessData mirror 缺少长度检查 [UmapCanvas.test.js] — 同步长度检查并新增测试用例

## Review Findings

### Patch (13 items)

- [x] [Review][Patch] 图例在缩放变换内部绘制 [UmapCanvas.vue:62-82] — drawLegend() 移到 save/restore 外部
- [x] [Review][Patch] 空数据与错误状态混为一谈 [UmapCanvas.vue:191-196] — 空数据仅设置 points.value = []
- [x] [Review][Patch] render()中 zoom 状态被重置/重建 [UmapCanvas.vue:134-146] — zoom 只创建一次，不重置 currentTransform
- [x] [Review][Patch] rapid taskId 切换无请求取消 [UmapCanvas.vue:180-205] — 添加 fetchId 计数器防竞态
- [x] [Review][Patch] WebSocket 状态变化导致 viewMode 卡在 'umap' [LabDashboard.vue] — 添加 watch selectedTask.status
- [x] [Review][Patch] WebSocket 订阅积累不清理 [LabDashboard.vue:149-156] — 添加 currentWsSubId 追踪
- [x] [Review][Patch] Retina 屏画布模糊 [UmapCanvas.vue:116-118] — 乘以 window.devicePixelRatio
- [x] [Review][Patch] factory 字段名不匹配 [factories.ts] — 统一为 UMAP_1/UMAP_2/cluster/celltype
- [x] [Review][Patch] running + null stepName 全显示 pending [AssemblyLine.vue:54-56] — 添加 fallback return 0
- [x] [Review][Patch] 零尺寸容器导致不可见画布 [UmapCanvas.vue] — 添加 guard rect.width === 0 || rect.height === 0
- [x] [Review][Patch] 图例在细胞类型过多时溢出 [UmapCanvas.vue:88-91] — 最大显示 10 项 + "+N more"
- [x] [Review][Patch] 测试函数未实现 stepName 逻辑 [AssemblyLine.test.js] — 同步 stepName 逻辑并新增测试
- [x] [Review][Patch] preprocessData 不防范数组长度不匹配 [UmapCanvas.vue] — 添加长度一致性检查

### Dismiss (5 items)

- DOM 事件绕过 Vue 生命周期 — 模式正确，清理完整，非问题
- taskProgress prop 未定义 — spec 维护问题，非代码缺陷
- cluster_key 静默丢弃 — 本 story 不需要，后续 story 可添加
- ResizeObserver 替代 window.resize — 更好的实现方式
- d3.quadtree 无条件使用 — 功能正确，简化实现

## Dev Agent Record

### Agent Model Used

DeepSeek V4 Flash (BMad create-story skill) + Claude Code (implementation)

### File List

- `frontend/src/components/common/AssemblyLine.vue` — ★ NEW, 装配线工位组件
- `frontend/src/components/result/UmapCanvas.vue` — ★ NEW, D3.js Canvas UMAP 渲染
- `frontend/src/views/LabDashboard.vue` — MOD, 中间区域改造
- `frontend/tests/unit/AssemblyLine.test.js` — MOD, 激活安装测试

### Completion Notes

- 创建 AssemblyLine.vue: 7 个工位横向 flex 布局，支持 running/finished/pending/idle 状态，NPC 箭头动画，300ms 过渡，Done 终点工位
- 创建 UmapCanvas.vue: D3.js Canvas 渲染，API 数据获取 → zip 列数组为点对象数组，d3.zoom/pan (scaleExtent [1,10])，d3.quadtree hover tooltip，canvas 内联图例，ResizeObserver 自适应，loading/error/empty 状态，exportPNG()
- 改造 LabDashboard.vue: 导入新组件，viewMode ref + toggleViewMode，悬浮切换按钮（仅 finished 任务显示），切换任务时 viewMode 重置为 lab，修复 14.2 deferred CSS 溢出问题
- 更新 AssemblyLine.test.js: 从 RED PHASE 的 .skip 占位切换为完整的挂载测试（@vue/test-utils + Element Plus），验证 7 工位渲染、状态高亮、Done 终点、闲置态、transition、queued/failed 状态、任务切换
- 全部 273 项测试通过（11 个测试文件），零回归
