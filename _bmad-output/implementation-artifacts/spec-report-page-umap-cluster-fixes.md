---
title: 'ReportPage UMAP 全局坐标共享 + cluster 切换响应 + 按钮同行 + subcluster 高度自适应'
type: 'bugfix'
created: '2026-07-03'
status: 'done'
baseline_commit: '3abc3e6'
context:
  - 'frontend/src/stores/report.js'
  - 'frontend/src/components/result/UmapCanvas.vue'
  - 'frontend/src/components/report/SectionOverview.vue'
  - 'frontend/src/components/report/SectionCluster.vue'
  - 'frontend/src/components/report/SectionSubcluster.vue'
  - 'frontend/src/components/report/SubclusterPanel.vue'
  - 'frontend/src/components/report/WeightTable.vue'
  - 'frontend/src/components/report/CandidateList.vue'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** ReportPage 在 Epic 18 之后存在 4 处 UI/逻辑缺陷: (1) 三个 UMAP 图各自重算 extent/aspect 导致同一点位在不同 Section 像素位置不重合; (2) 用户切换 `selectedCluster` 后 SectionCluster 里的 WeightTable 与 SectionSubcluster 的 CandidateList 内容不刷新 (仍显示上一个 cluster 的数据); (3) SubclusterPanel 的 Generate 与 Save 按钮被两个独立 flex 容器包住, 实际分两行展示; (4) 展示用 subcluster UMAP 高度写死 `150px`, 与宽度比例失调。

**Approach:** 在 utils 层抽出 `computeGlobalUmapExtent(umapData)` 给所有 UMAP 共享 extent + 强制 square; 修复 store 的 `selectedCluster` watcher 让 `fetchWeights()` 也随切换触发; SubclusterPanel 把两个按钮合并到同一 flex 容器, 容器内高度走 `min(width, max-height)`。

## Boundaries & Constraints

**Always:**
- 共享坐标范围必须是任务级 (基于 `store.umapData` 全集) 而非各 Section 的子集, 保证三个 UMAP 像素对齐
- square 约束: 以 UMAP 数据较长轴为基准, 让横纵 scale 的"数据单位/像素"比例一致
- store 变更必须保持向后兼容, 不破坏现有 LabDashboard 的 UmapCanvas 用法 (`globalExtent` 为可选 prop, 不传时退化为原 per-data 行为)
- 所有改动严格落在 `frontend/src/**` 与 utils 层, 不动后端
- 现有 `data-testid` 命名不能破坏 (e.g. `subcluster-generate-btn` / `subcluster-save-btn` 必须保留)

**Ask First:**
- 若 store 修复后, `selectedCluster` 切换瞬间 WeightTable 闪一下旧数据, 是用 `key="cluster-${selectedCluster}"` 强制重建还是显示 loading skeleton? 默认: **加 `key` 强制重建** (更稳, 避免表格在切换瞬间渲染旧数据)
- 共享 extent 在 `umapData` 为空时的行为? 默认: **返回 null, 各 UmapCanvas 检测到 null 时退化为现有的 per-data 行为** (不阻塞初次加载)

**Never:**
- 不引入 d3-scale 新版本; 继续使用项目内的 d3 ^7.9.0
- 不改 `useReportStore` 的字段语义 (字段重命名需写 ADR)
- 不动 `UmapCanvas` 已有的 legend / minimap / zoom 等交互逻辑
- 不破坏 e2e / 单测对 `subcluster-umap-canvas` 等 testid 的引用
- 不修改后端 API 任何 schema / endpoint

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_UMAP_ALIGN | ReportPage 加载完成, 选中 cluster 0 | Overview UMAP 与 SectionCluster UMAP 上同一 celltype 的点像素位置重合 (肉眼可对照) | N/A |
| HAPPY_CLUSTER_REFRESH | 用户点击 cluster 2 | WeightTable 在 1s 内显示 cluster 2 的权重数据; CandidateList 显示 cluster 2 的候选 celltype 列表; 已选中的 graphUpstreamCelltype/subclusterCelltype1/2 清空 | N/A |
| HAPPY_BUTTONS_ROW | SubclusterPanel 任意状态 | Generate 与 Save 按钮处于同一行 (Generate 在左, Save 在右); Save 在数据未生成时隐藏但占位 (不撑开容器) | N/A |
| HAPPY_SUBCLUSTER_HEIGHT | subcluster UMAP 容器宽度变化 (e.g. 浏览器 resize) | 高度 = min(宽度, 360px), 始终为正方形; 极窄屏保留正方形, 不破坏布局 | N/A |
| EDGE_EMPTY_UMAP | `store.umapData` 为空 | `computeGlobalUmapExtent` 返回 null; 各 UmapCanvas 走 fallback 分支 (per-data extent) | N/A |
| EDGE_CLUSTER_CLEAR | `selectedCluster` 被清空 (e.g. cluster 列表为空) | WeightTable 显示 `el-empty` "No data"; CandidateList 显示 `el-empty`; graphUpstreamCelltype / subclusterCelltype1/2 清空 (已存在) | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/utils/compute-global-umap-extent.js` -- **NEW** 工具函数: 输入 umapData 数组 (含 UMAP_1/UMAP_2 字段), 输出 `{ xDomain, yDomain, aspect: 'square', range: [0, 1] }` 或 null
- `frontend/src/components/result/UmapCanvas.vue` -- 主 UMAP canvas: 新增 `globalExtent` 可选 prop; 渲染时优先使用 prop 中的 extent + 强制 square range
- `frontend/src/components/report/SubclusterPanel.vue` -- 细分 UMAP canvas: 新增 `globalExtent` prop; 高度改为 `aspect-ratio: 1/1; max-height: 360px`; Generate 与 Save 合并到同一 flex 容器
- `frontend/src/components/report/SectionOverview.vue` -- 计算 `globalExtent` (从 store.umapData) 并传给 UmapCanvas
- `frontend/src/components/report/SectionCluster.vue` -- 透传 `globalExtent` 给 cluster-filtered UmapCanvas
- `frontend/src/components/report/SectionSubcluster.vue` -- 透传 `globalExtent` 给 SubclusterPanel
- `frontend/src/stores/report.js` -- `watch(selectedCluster)` 改为同时 `await fetchViewData()` + `fetchWeights()`; `loadPageData` 移除冗余的 fetchWeights 调用 (由 watcher 统一处理)
- `frontend/src/components/report/WeightTable.vue` -- 给 `<el-table>` 加 `key="cluster-${store.selectedCluster ?? 'none'}"` 强制重建, 避免切换 cluster 时残留旧激活态
- `frontend/src/components/report/CandidateList.vue` -- 已基于 store.weightsData 派生 (在 SectionSubcluster), 跟随 store 修复自动刷新; 无需改动 (若发现 key 残留问题再加 key)

## Tasks & Acceptance

**Execution:**

- [ ] `frontend/src/utils/compute-global-umap-extent.js` -- 新建工具: 输入 `{UMAP_1, UMAP_2}[]` 数组, 用 d3.extent 计算 x/y domain; 若数据为空/字段缺失返回 null; 输出 `{ xDomain: [xmin, xmax], yDomain: [ymin, ymax], aspect: 'square', range: [0, 1] }`。square 约束由调用方根据 domain 长度比决定 (本 util 不做 scale, 只输出 extent 元数据)
- [ ] `frontend/src/components/result/UmapCanvas.vue` -- 新增 prop `globalExtent: { type: Object, default: null }`; `render()` 内若 `globalExtent` 存在, 用其替换 `meanX/meanY/xSpread/ySpread` 计算; square 强制: `const sideLen = Math.max(xDomain[1]-xDomain[0], yDomain[1]-yDomain[0]); xScale = scaleLinear().domain([xDomain[0], xDomain[0]+sideLen]).range([30, w-30]); yScale 同理`
- [ ] `frontend/src/components/report/SectionOverview.vue` -- 引入 `computeGlobalUmapExtent`, 用 `computed(() => store.umapData && computeGlobalUmapExtent(store.umapData))` 算出 `globalExtent`, 传给 UmapCanvas
- [ ] `frontend/src/components/report/SectionCluster.vue` -- 同上, 透传 `globalExtent`
- [ ] `frontend/src/components/report/SectionSubcluster.vue` -- 透传 `globalExtent` 给 `<SubclusterPanel>`
- [ ] `frontend/src/components/report/SubclusterPanel.vue` -- 新增 prop `globalExtent`; `renderSubclusterUmap` 用 prop 替换当前 `d3.extent` 计算 (并加 square 约束); 改 CSS: `.subcluster-umap { width: 100%; aspect-ratio: 1/1; max-height: 360px; height: auto; }`; 合并 Generate/Save 到同一 `<div class="subcluster-actions">` flex 容器, Save 在没有 `subclusterUmapDataLocal` 时 `v-show="false"` 但保留 DOM 占位
- [ ] `frontend/src/stores/report.js` -- `watch(selectedCluster)` 在 `fetchViewData()` 之后追加 `await fetchWeights()` (并行用 Promise.all); `loadPageData` 移除末尾的 `await fetchWeights()` (避免初次加载时重复请求)
- [ ] `frontend/src/components/report/WeightTable.vue` -- `<el-table :data="weightsData">` 加 `:key="\`cluster-${store.selectedCluster ?? 'none'}\`"` 强制重建, 切换 cluster 时旧激活态/旧滚动位置不会残留

**Acceptance Criteria:**

- Given 打开 ReportPage, when Overview UMAP 与 SectionCluster UMAP 都渲染完成, then 选中同一 cluster 时, 同一 celltype (例如 cluster 0 内的某个 celltype) 的散点像素位置在两个 UMAP 中视觉一致 (允许 ≤2px 误差, 因中心定位偏移)
- Given 用户在 Overview UMAP 点击 cluster 1, when cluster 切换完成, then WeightTable 与 CandidateList 在 1s 内显示 cluster 1 的数据 (表格内容、首行激活、CandidateList 列表项均刷新); 已激活的 graphUpstreamCelltype / subclusterCelltype1/2 被清空
- Given 任意 cluster 被选中, when SubclusterPanel 渲染, then Generate 与 Save 按钮在同一水平行排列; Save 按钮在未生成数据时虽不显示但保留布局占位 (避免按钮跳动)
- Given subcluster UMAP 容器宽度从 800px 缩到 300px, when 浏览器 resize, then subcluster UMAP 高度 = min(宽度, 360px), 整体保持正方形; 不出现 150px 写死高度

## Spec Change Log

- **Round 1 / patch #1 — Race condition on cluster switch.** Reviewer
  flagged: `fetchViewData` and `fetchWeights` in `stores/report.js` had no
  sequence guard, so rapid cluster switches could let a slow cluster-A
  response overwrite fresh cluster-B data. **Amendment**: added
  `clusterFetchSeq` counter bumped in both the `selectedCluster` watcher
  and `loadPageData`; both fetches accept the seq and bail if it no longer
  matches. Mirrors the existing `UmapCanvas.vue` `fetchId` pattern.
  **Known-bad state avoided**: User clicks cluster 2 → cluster 5 quickly;
  cluster 2's slower response would have re-overwritten `weightsData` and
  `geneGraphXml` with cluster-2 content after cluster 5 was selected.
- **Round 1 / patch #2 — Subcluster UMAP not square at wide widths.**
  Reviewer flagged: CSS `aspect-ratio: 1/1` + `max-height: 360px` alone
  left a 520x360 rectangle when the parent column exceeded 360 px.
  **Amendment**: added `max-width: 360px` + `margin-inline: auto` so the
  width is also capped. The square invariant now holds across all
  container widths.
- **Round 1 / patch #3 — WeightTable flash of stale data.** Reviewer
  flagged: the Ask-First `:key` fix cleared DOM state (active row, scroll
  position) but left the previous cluster's rows visible for the network
  round-trip. **Amendment**: the `selectedCluster` watcher now sets
  `weightsData.value = null` synchronously before awaiting, so the
  `<el-empty>` branch shows briefly during the fetch instead of stale rows.
- **Round 1 / patch #4 — Zero test coverage for new util.** Reviewer
  flagged: `computeGlobalUmapExtent` had no unit tests despite being on
  the critical path for pixel alignment of all 3 UMAPs. **Amendment**: added
  `frontend/tests/unit/compute-global-umap-extent.test.js` covering 11
  scenarios (empty, non-array, all-non-finite, per-axis filter, single
  point, all-collinear, missing keys, non-numeric strings, aspect
  invariant). **KEEP**: util's per-axis filter (drop non-finite values
  independently per x and y so partial bad data doesn't lose the point)
  is intentional — preserve this behavior in any future refactor.

- **Round 1 / defer #5 — SubclusterPanel guard doesn't check celltype
  changes.** Reviewer flagged: `generateSubcluster`'s stale-response
  guard tracks `selectedCluster` but not `subclusterCelltype1/2`, so a
  celltype change mid-flight could let stale UMAP data overwrite the
  fresh celltype selection. **Decision**: defer. The cluster-change
  watcher resets `subclusterCelltype1/2` to null, which masks this in
  practice. Surface in a separate story if celltype-changes-mid-generate
  becomes a real bug report.

## Suggested Review Order

**UMAP global extent — entry point & shared scale**

- The shared extent utility — per-axis filter, square-constraint hint, null on empty.
  [`compute-global-umap-extent.js:1`](../../frontend/src/utils/compute-global-umap-extent.js#L1)
- Main canvas adopts shared extent + square scale; falls back to per-data on null.
  [`UmapCanvas.vue:384`](../../frontend/src/components/result/UmapCanvas.vue#L384)
- Subcluster canvas adopts shared extent; CSS caps width+height at 360 px for true square.
  [`SubclusterPanel.vue:180`](../../frontend/src/components/report/SubclusterPanel.vue#L180)
- The three sections feed `store.umapData` through the util to a `globalExtent` computed.
  [`SectionOverview.vue:56`](../../frontend/src/components/report/SectionOverview.vue#L56)

**Cluster reactivity + race guard**

- New `clusterFetchSeq` counter and `isInitializing` sentinel that suppresses initial double-fetch.
  [`report.js:49`](../../frontend/src/stores/report.js#L49)
- The `selectedCluster` watcher now resets state + bumps seq before awaiting fetches.
  [`report.js:115`](../../frontend/src/stores/report.js#L115)
- `fetchViewData` and `fetchWeights` accept a seq and bail if a newer one arrived mid-flight.
  [`report.js:253`](../../frontend/src/stores/report.js#L253)
- Initial-load path bumps seq alongside `isInitializing` to cover any stale call from prior mount.
  [`report.js:355`](../../frontend/src/stores/report.js#L355)

**UI polish (Subcluster panel)**

- Generate + Save now share one flex row; Save uses `v-show` to keep its DOM slot.
  [`SubclusterPanel.vue:18`](../../frontend/src/components/report/SubclusterPanel.vue#L18)
- Subcluster canvas uses `aspect-ratio: 1/1` + `max-width/-height: 360px` so it stays square.
  [`SubclusterPanel.vue:282`](../../frontend/src/components/report/SubclusterPanel.vue#L282)

**UI polish (WeightTable)**

- `<el-table>` keyed on selectedCluster so switching cluster kills stale activation/scroll.
  [`WeightTable.vue:21`](../../frontend/src/components/report/WeightTable.vue#L21)

**Test coverage for the new util**

- 11 scenarios: empty, non-array, all-non-finite, per-axis filter, single point, collinear, missing keys, strings, aspect invariant.
  [`compute-global-umap-extent.test.js:1`](../../frontend/tests/unit/compute-global-umap-extent.test.js#L1)

## Design Notes

- `computeGlobalUmapExtent` 不返回具体 scale, 仅返回 extent 元数据。各 UmapCanvas 各自根据容器尺寸算 scale (因为容器大小不同), 但 extent 来源统一。这是用户选定的"共享 extent"方案, 比预计算像素坐标侵入性小
- square 约束实现: 取 `max(xRange, yRange)` 作为统一的"边长", 让 x 和 y scale 共享同一"数据单位", 这样不同 UMAP 即便容器长宽比不同, 同一数据点落在相同数据空间内的相对位置一致
- store 的 `selectedCluster` watcher 之前漏掉 `fetchWeights()` 是导致 cluster 切换后表格不刷新的根因。`loadPageData` 末尾的 `fetchWeights()` 是补丁式补救, 现在合并到 watcher 里更彻底
- WeightTable 的 `key` 强制重建是为了规避 Vue 的 DOM diff 在切换 cluster 时不会清掉 el-table 内部激活态/排序/滚动位置 — 这是 el-table 的已知行为, key 是最干净的解
- SubclusterPanel 的按钮合并: 保留两个 `<div class="subcluster-actions">` 与 `<div class="subcluster-save">` 的现有 markup 不变, 但改 CSS 让它们在同一 flex 行, 并用 `v-show` 替代 `v-if` 保证 Save 始终占位
- subcluster 高度自适应: 选 `aspect-ratio: 1/1; max-height: 360px` 而非 `height = width` 是为了防止极端窄屏时高度过大撑破 grid 行高。`max-height: 360px` 是与 SectionCluster UMAP 默认渲染高度对齐的合理上限

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 0 errors
- `cd frontend && npm run build` -- expected: build success
- `cd frontend && npm test` -- expected: 所有单测通过 (重点: `CandidateList.test.js`, `ReportHeader.test.js`)

**Manual checks (if no CLI):**
- 打开 `/result/{taskId}`, 同时观察 Overview 与 SectionCluster 两个 UMAP, 同一 celltype 散点像素位置应重合 (允许 ≤2px)
- 在 Overview UMAP 依次点击 cluster 0/1/2, WeightTable 与 CandidateList 应在 1s 内刷新 (表格首行激活态、列表内容都跟随变化)
- SubclusterPanel 中 Generate 与 Save 按钮应在同一水平行, 浏览器 resize 时布局稳定
- 浏览器窗口缩放到 300px 宽, subcluster UMAP 应保持正方形 (高度 = 宽度), 不超过 360px
- 切换 cluster 后, 旧的 WeightTable 行激活态/排序应清空 (因 key 重建)