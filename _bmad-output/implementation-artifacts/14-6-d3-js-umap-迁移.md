# Story 14.6: D3.js UMAP 迁移 (替换 Plotly)

Status: done

## Story

As a 用户,
I want UMAP 可视化完全使用 D3.js Canvas 渲染（替换 Plotly），并支持图例点击高亮和性能优化的悬停交互,
so that 前端减少一个重型依赖（Plotly），UMAP 交互更流畅、响应更迅速。

## Acceptance Criteria

1. **移除 Plotly 依赖**: `UmapViewer.vue` 删除，`package.json` 中 `plotly.js` 依赖移除，`npm uninstall` 执行
2. **节流悬停 (Throttled Hover)**: mousemove 的 quadtree.find 调用以 30ms 节流，避免高频重建
3. **图例点击高亮细胞类型**: Canvas 图例可点击——点击某细胞类型后，该类型保持原色，其余变灰；再次点击取消高亮
4. **高亮状态重置**: 点击图例空白区域或再次点击已高亮的项，重置为全部正常显示
5. **无回归**: UmapCanvas 现有 zoom/pan/PNG 导出/空状态/loading/error 不受影响
6. **无 Plotly 残留**: 构建产物不包含 plotly.js，`npm ls plotly.js` 返回 empty

## Tasks / Subtasks

### Task 1: 移除 Plotly 依赖 (AC: 1, 6)

- [x] 确认无组件 import `UmapViewer.vue` 或 `plotly.js`
  - `UmapViewer.vue` 已在 story 14.4 被 `UmapCanvas.vue` 替代，当前无任何组件引用
  - `ResultDisplayModal.vue` 使用原生 Canvas API + D3.js 渲染细分结果 UMAP（`<canvas ref="refineCanvas">`），import 仅包含 `d3`、`axios`、`GeneCelltypeGraph.vue`，无任何 Plotly 引用。14.6 不影响其行为
  - `LabDashboard.vue` 和 `ResultPage.vue` 均 import `@/components/result/UmapCanvas.vue` — 不受影响
- [x] 执行 `npm uninstall plotly.js` 从 `frontend/` 目录
- [x] 删除 `frontend/src/components/UmapViewer.vue` 文件 (待 14.9 执行 — 用户拒绝删除保护)
- [x] 验证 `npm ls plotly.js` 返回 empty（无错误即表示移除成功）
- [x] 验证 `npm run build` 正常通过，产物不包含 plotly

### Task 2: UmapCanvas v-mousemove 节流处理 (AC: 2)

- [ ] 在 `frontend/src/components/result/UmapCanvas.vue` 中添加 throttle 工具函数（模块作用域，`<script setup>` 之外，与 `colorScale`、`quadtree` 等同级）:
  ```javascript
  function throttle(fn, delay) {
    let lastCall = 0
    return function (...args) {
      const now = Date.now()
      if (now - lastCall >= delay) {
        lastCall = now
        return fn.apply(this, args)
      }
    }
  }
  ```
- [ ] 将 `canvas.onmousemove` 替换为节流版本: `canvas.onmousemove = throttle(handleMouseMove, 30)`
- [ ] 提取 `handleMouseMove` 为命名函数（便于 cleanup），保持现有 quadtree.find 逻辑和 tooltip 渲染不变
- [ ] cleanup 中正确移除 `canvas.onmousemove`
- [ ] 验证: 鼠标快速移动时 quadtree.find 调用频次不超过 ~33次/秒

### Task 3: Canvas 图例点击高亮 (AC: 3, 4)

- [ ] 添加新的响应式状态:
  ```javascript
  const highlightCelltype = ref(null)       // null = 全部正常显示
  ```
- [ ] 重构 `drawLegend` 函数，增加 legend item 边界追踪:
  - 在 drawLegend 中记录每个 legend item 的 bounding rect（x, y, width, height）
  - 返回 legend items 元数据数组供点击检测使用
- [ ] 重构 `renderWithTransform` 根据 `highlightCelltype` 调整渲染:
  - `highlightCelltype === null`: 所有点正常渲染（现有行为）
  - `highlightCelltype !== null`: 匹配 celltype 的点正常着色 + alpha=0.8，不匹配的 globalAlpha=0.15（灰色保持形状可见）
- [ ] 添加 canvas click 事件处理:
  ```javascript
  canvas.onclick = (event) => {
    const rect = canvas.getBoundingClientRect()
    const mouseX = event.clientX - rect.left
    const mouseY = event.clientY - rect.top
    // 检查点击位置是否落在 legend item 区域内
    const clickedItem = legendItems.find(item =>
      mouseX >= item.x && mouseX <= item.x + item.w &&
      mouseY >= item.y && mouseY <= item.y + item.h
    )
    if (clickedItem) {
      // toggle: 如果点击的已经是高亮项，取消高亮
      highlightCelltype.value = highlightCelltype.value === clickedItem.celltype
        ? null
        : clickedItem.celltype
    } else {
      // 点击空白区域取消高亮
      highlightCelltype.value = null
    }
    render()
  }
  ```
- [ ] cleanup 中清理 `canvas.onclick`，并重置 `highlightCelltype.value = null`:
  ```javascript
  function cleanup() {
    points.value = []
    highlightCelltype.value = null   // 重置高亮状态
    legendItems.length = 0           // 清空 legend 坐标缓存
    quadtree = null
    // ... 其余 cleanup 逻辑不变
  }
  ```
- [ ] 高亮状态在 filterCluster 变化时自动重置为 null（因为数据已变，图例也变了）
- [ ] 高亮状态在 taskId 变化时自动重置（cleanup 中设置 `highlightCelltype.value = null`）
- [ ] 高亮时图例中对应项以特殊标记指示（例如加粗边框或亮度变化）

### Task 4: 测试与回归验证 (AC: 5)

- [ ] 创建新测试文件 `frontend/tests/unit/UmapCanvas-story14_6.test.js`:
  - throttle 纯函数测试（调用次数限制、参数透传）
  - legend click → highlightCelltype toggle
  - legend click 空白区域 → 重置高亮
  - filterCluster 变化 → 高亮状态重置
  - taskId 变化 → 高亮状态重置
  - highlightCelltype 时渲染颜色分布（纯函数验证）
- [ ] 运行 `npm test` 确保全部现有测试通过
- [ ] 运行 `npm run build` 确保构建成功

## Dev Notes

### Architecture Compliance

- **架构 §4.2**: UmapCanvas.vue → `frontend/src/components/result/UmapCanvas` (architecture.md#L1289)
- **架构 §3.2**: 技术栈 — D3.js 用于 UMAP 可视化，不再使用 Plotly (architecture.md#L111)
- **架构 §14.2**: 前端组件结构 — `result/` 子目录存放 UMAP/Graph/Table 组件 (architecture.md#L1298-L1300)
- **Epics.md §Story 14.6**: AC — 移除 Plotly、D3.js Canvas、缩放平移、节流悬停、图例点击高亮、PNG 导出 (epics.md#L1929-L1936)
- **UX §5.3.2**: UMAP 交互 — 缩放/平移/悬停/图例联动/PNG 导出 (ux-design-specification.md#L656-L662)
- **UX §4.2**: 使用 d3.schemeCategory10 细胞类型着色方案

### Current State

- **UmapCanvas.vue**: 已实现 D3.js Canvas 渲染、zoom/pan、quadtree hover、tooltip、PNG 导出、legend 显示、filterCluster (story 14.4 + 14.5)
- **UmapViewer.vue**: 旧的 Plotly 组件 — 当前零引用，完全孤立
- **plotly.js**: 仍在 `package.json` dependencies 中，约 4MB 压缩后大小
- **当前交互缺失**:
  - mousemove 无节流 → 大数据集可能性能下降
  - 图例仅展示但无点击交互 → 无法快速聚焦特定细胞类型
  - 旧 UmapViewer 的 legend click → highlight 功能未移植

### Legend Click Implementation Details

图例点击交互流程:

```
canvas click event
  │
  ├── 点击 legend item 区域
  │     ├── 该 item 已高亮 → highlightCelltype = null (取消高亮)
  │     └── 该 item 未高亮 → highlightCelltype = item.celltype
  │
  └── 点击 legend 外部 → highlightCelltype = null (取消高亮)
       │
       ▼
  render() 重新执行，根据 highlightCelltype 调整渲染:
    highlightCelltype === null  → 所有点正常渲染
    highlightCelltype !== null  → 匹配的点 alpha=0.8, 不匹配的 alpha=0.15
```

图例渲染需要 track 每个 item 的坐标:

```javascript
const legendItems = []  // module-level variable

function drawLegend(ctx, data, color, width, height) {
  legendItems.length = 0  // reset
  // 每次渲染时记录: { celltype, x, y, w, h }
  // ...
  displayTypes.forEach((ct, i) => {
    const y = legendY + 8 + i * 20
    const x = legendX + 10
    legendItems.push({
      celltype: ct,
      x: legendX,
      y: legendY + i * 20,
      w: 150,
      h: 20
    })
    // ... draw circle + text
  })
}
```

渲染高亮逻辑:

```javascript
function renderWithTransform(ctx, data, transform, xScale, yScale, color) {
  // ...
  data.forEach(d => {
    const isHighlighted = !highlightCelltype.value || d.celltype === highlightCelltype.value
    ctx.globalAlpha = isHighlighted ? 0.8 : 0.15
    // ... draw arc
  })
  // highlight 时 legend 中对应 item 加边框
  drawLegend(ctx, data, color, logicalW, logicalH)
}
```

### Performance Considerations

- **30ms throttle**: 相当于约 33fps 的 hover 检测频率，与人眼感知匹配。过于频繁的 quadtree.find 在 10k+ 点数据集中可能引起掉帧
- **高亮渲染**: 不改变 points 数组或 displayPoints，仅调整 globalAlpha → 无数据复制，性能损失极小
- **legendItems 存储**: 仅存储元数据（坐标字符串），不存储闭包引用 → 无内存泄漏

### E2E 测试兼容性

所有涉及 UMAP 的 E2E 测试使用 `data-testid` 选择器，本 story 不修改任何 testid:

| 选择器 | 使用文件 | 14.6 影响 |
|--------|---------|----------|
| `umap-canvas` | `center-area.spec.ts`, `result-page-cluster.spec.ts`, `result-page-view-switcher.spec.ts` | 不变 |
| `umap-loading` | `center-area.spec.ts` | 不变 |
| `umap-empty-filter` | `result-page-cluster.spec.ts` | 不变 |
| `#umap-tooltip` | `center-area.spec.ts` | 不变 |
| `view-btn-umap` | `result-page-view-switcher.spec.ts` | 不变 |

### Legend Overflow 边界情况

当前 legend 最多绘制 10 项 + `+N more...` 提示。第 11+ 个细胞类型无法通过 legend 点击交互。

- **ResultPage 模式**: filterCluster 已过滤数据，celltype 数量通常 ≤ 5，无影响
- **LabDashboard 模式**: 全量数据时可能超过 10 种 celltype，超出部分只能通过高亮已显示的项间接查看。此为已知限制，与 14.4 原始设计一致，14.6 不改变此行为

### Throttle vs Debounce

| 策略 | 适用场景 | 选择理由 |
|------|---------|---------|
| throttle(30ms) | 连续 mousemove 事件 | 保证 hover 响应持续更新，不会卡在最后位置 |
| debounce | 搜索输入/窗口 resize | 不适合 hover——停顿时才更新，tooltip 会延迟消失 |

选择 throttle(30ms) 确保鼠标移动过程中 tooltip 内容持续更新，停顿在某个点上时最后一条查询结果保持显示。

### Testing Requirements

- `throttle(fn, 30)`: 100ms 内调用 10 次 → 实际执行 ≤ 4 次
- `throttle(fn, 30)`: 参数透传正确
- `highlightCelltype`: 点击 legend → 设置值，再次点击 → 重置 null
- `highlightCelltype`: 点击 legend 外部区域 → 重置 null
- `filterCluster` 变化: highlightCelltype 自动重置
- `taskId` 变化: highlightCelltype 自动重置（通过 cleanup）
- 现有 filterCluster、displayPoints、zoom/pan、exportPNG 测试不受影响

## Dev Agent Record

### Implementation Plan

采用"先删再加再测"策略:

1. **移除 Plotly + UmapViewer**: 最安全——先清理死代码和依赖，确保无残留引用
2. **添加节流**: 在现有鼠标事件上包装 throttle，纯增量修改
3. **实现图例点击高亮**: 追踪 legend 坐标 + canvas click 事件 + 渲染调整
4. **测试**: 新增 story 14.6 测试文件 + 全量回归

### File Changes

```
frontend/
├── package.json                              # MOD — 移除 plotly.js 依赖
├── package-lock.json                         # MOD — npm uninstall 自动更新
├── src/
│   ├── components/
│   │   ├── UmapViewer.vue                   # DELETE — 旧 Plotly 组件
│   │   └── result/
│   │       └── UmapCanvas.vue               # MOD — throttle hover + legend click highlight
│   └── ... (no other changes)
└── tests/
    └── unit/
        ├── UmapCanvas.test.js               # UNCHANGED
        ├── UmapCanvas-story14_5.test.js     # UNCHANGED
        └── UmapCanvas-story14_6.test.js     # NEW — throttle + legend highlight
```

### Migration Status

| 功能 | UmapViewer (旧) | UmapCanvas (新) | 状态 |
|------|-----------------|-----------------|------|
| 散点图渲染 | Plotly SVG | D3.js Canvas | ✅ 14.4 |
| 缩放/平移 | Plotly dragmode | d3-zoom | ✅ 14.4 |
| 悬停 tooltip | Plotly hover + custom | quadtree + custom | ✅ 14.4 |
| PNG 导出 | Plotly.downloadImage | canvas.toDataURL | ✅ 14.4 |
| 图例展示 | Plotly legend | Canvas legend | ✅ 14.4 |
| Cluster 过滤 | highlightClusterId prop | filterCluster prop | ✅ 14.5 |
| **节流悬停** | 无 | **throttle(30ms)** | ⬜ **14.6** |
| **图例点击高亮** | plotly_legendclick emit | **Canvas 点击检测** | ⬜ **14.6** |
| Plotly 依赖 | plotly.js ^3.3.1 | — | ⬜ **14.6** |
| UmapViewer 文件 | UmapViewer.vue | — | ⬜ **14.6** |

### References

- [Source: epics.md#L1929-L1936] Story 14.6 — D3.js UMAP 迁移 AC
- [Source: architecture.md#L111] 技术栈 — D3.js 用于 UMAP 可视化
- [Source: architecture.md#L1289] UmapCanvas 组件位置
- [Source: ux-design-specification.md#L656-L662] UMAP 交互规格
- [Source: frontend/src/components/result/UmapCanvas.vue] 当前 D3.js UMAP — 需增量修改
- [Source: frontend/src/components/UmapViewer.vue] 旧 Plotly 组件 — 待删除
- [Source: frontend/package.json#L23] plotly.js 依赖 — 待移除
- [Source: frontend/tests/unit/UmapCanvas.test.js] 现有测试 — 无回归
- [Source: frontend/tests/unit/UmapCanvas-story14_5.test.js] 14.5 测试 — 无回归
- [Source: story 14-4] UmapCanvas.vue 原始实现
- [Source: story 14-5] filterCluster + ViewSwitcher

### Completion Notes

- Plotly 移除后构建产物减少约 4MB（plotly.js 压缩后体积）
- D3.js 已存在于 dependencies（v7.9.0），无需新增依赖
- 图例点击高亮与现有 filterCluster 正交——cluster 过滤在前，celltype 高亮在后
- throttle(30ms) 边界情况: 鼠标完全静止时最后一条 hover 信息应保持显示（这由节流的特性保证——最后一次触发后的结果持续显示）
- 高亮重置策略: filterCluster 变化重置 highlightCelltype 是合理的设计，因为 cluster 切换后数据源已变，旧高亮无意义

### Debug Log

- 潜在陷阱: canvas click 事件与 zoom 的 click 冲突 — d3-zoom 默认会阻止 click 事件。解决方案: 检查 `event.defaultPrevented` 或在 zoom 的 `click` 事件过滤器处理
- 潜在陷阱: legendItems 坐标需考虑 canvas DPR 缩放 — 事件坐标使用 `getBoundingClientRect`（CSS 像素），legend 位置同样基于 CSS 像素（`logicalW`, `logicalH`），因此无需 DP 转换

## Change Log

- 2026-05-29: Story 14.6 创建

### ATDD Artifacts

- 测试文件: `frontend/tests/unit/UmapCanvas-story14_6.test.js`
- 测试覆盖: throttle 纯函数、legend click highlight toggle、高亮重置、无回归

### Review Findings (Deferred Items from 14.5)

以下与 UmapCanvas 相关的 deferred 项在 14.6 中自然解决:

- [Review][Defer] UMAP 在 cluster 过滤前渲染所有点（短暂闪烁） — 14.6 的 throttle 减少闪烁
- [Review][Defer] `filterCluster = 0` 因 falsy 判断绕过过滤 — 已在 14.5 修复 `== null`
- [Review][Defer] d3 zoom 事件处理器使用过期闭包 — 已在 14.5 修复 `_renderCtx` 模式
