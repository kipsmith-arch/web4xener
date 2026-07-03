---
title: 'Report 页面 UI 细节优化 (Legend 共享 / 表格激活 / 证据图路径过滤 / 搜索定位 / 导出拆分 / 候选类型)'
type: 'feature'
created: '2026-07-03'
status: 'done'
baseline_commit: '3abc3e6'
context:
  - 'frontend/src/components/report/ReportHeader.vue'
  - 'frontend/src/components/report/SectionOverview.vue'
  - 'frontend/src/components/report/SectionCluster.vue'
  - 'frontend/src/components/report/SectionEvidence.vue'
  - 'frontend/src/components/report/SectionSubcluster.vue'
  - 'frontend/src/components/result/EvidenceTable.vue'
  - 'frontend/src/components/GeneCelltypeGraph.vue'
  - 'frontend/src/components/report/WeightTable.vue'
  - 'frontend/src/components/report/BestHomoloTable.vue'
  - 'frontend/src/components/report/CandidateList.vue'
  - 'frontend/src/components/result/UmapCanvas.vue'
  - 'frontend/src/stores/report.js'
  - 'frontend/src/views/ReportPage.vue'
  - 'frontend/src/i18n/locales/zh-CN.js'
  - 'frontend/src/i18n/locales/en-US.js'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Report 页面 (4 行 Section 布局) 在 Epic 18 重构后仍存在 6 处 UI 细节问题: UMAP 图例在两处重复渲染、表格未提供激活默认行/固定最大高度的浏览体验、证据 SVG 渲染不完整路径、缺少快速定位入口、导出菜单粒度太粗、细分候选类型与注释类型混淆。

**Approach:** 一次性收敛这 6 个互相耦合的 UI 调整 (一处改动需联动另一处, 如证据 SVG 路径过滤与 header 搜索联动) —— 全部落在前端 `frontend/src/components/report/*` 与 `stores/report.js`, 无后端改动。

## Boundaries & Constraints

**Always:**
- 严格遵循 `frontend/src/assets/design-tokens.css` + `report-grid.css` 既有视觉语言
- 共享状态 (激活路径 / 激活 celltype) 必须走 `useReportStore` 单源 (per Epic 18), 组件内禁止复制局部 ref
- 所有新增 UI 文案必须在 `zh-CN` + `en-US` 两个 locale 同时新增 (key 前缀: `report.evidence.*` / `report.weight.*` / `report.bestHomolo.*` / `report.candidate.*`)
- 现有 `data-testid` 命名不能破坏 (e2e 用例引用)

**Ask First:**
- 若证据 SVG 高度固定后, 内部内容超过高度时是改为容器内滚动 (overflow:auto) 还是外部滚动? 默认: **改为 overflow:auto, 容器尺寸不强制固定数值, 而由 grid 行高决定** (沿用现状)
- 拆分后, 整个 report 的导出按钮 (ReportHeader) 保留哪些命令? 默认: **保留 `PDF` 与 `UMAP 全图` 两个** (跨模块), 其它下放到对应模块头部

**Never:**
- 不动后端 schema / API
- 不改 `useReportStore` 的字段语义 (字段重命名需写 ADR)
- 不破坏现有 e2e / 单测断言 (e.g. `data-testid="report-header"`, `data-testid="weight-bar-fill"`)
- 不引入新依赖 (Element Plus 已含 `el-input` / `el-dropdown` / `el-tooltip` / `el-button` / `el-table` / `el-empty` / `el-skeleton` 等, 必须用)
- 不写 `import axios` (用 `apiClient`)

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_LEGEND | ReportPage 加载, 任一 Section 切换 cluster | UMAP 图例只在 MetaInfo 下方渲染一次, 不在两个 UmapCanvas 内重复 | N/A |
| HAPPY_TABLE_DEFAULT | WeightTable / BestHomoloTable 数据加载完成 | 第一行默认激活 (高亮), 容器 max-height 固定, 内容超出可纵向滚动 | N/A |
| EDGE_TABLE_EMPTY | WeightTable 数据为空 | 显示 `el-empty`, 无默认行激活 | N/A |
| HAPPY_PATH_FILTER | 后端返回 GEXF, 含孤立 homolo (无下游 celltype) | GeneCelltypeGraph 只渲染完整路径 gene→homolo→celltype, 孤立节点不渲染 | N/A |
| HAPPY_PATH_HIGHLIGHT | 用户点击 BestHomoloTable 一行 | 证据 SVG 高亮对应 gene→homolo→celltype, 其它节点路径不渲染 (由淡化改为取消渲染) | N/A |
| EDGE_SEARCH_MISS | 在证据 header 输入 `XYZ_NOT_EXIST` | 三个输入框任一找不到时, 取消所有路径激活, SVG 回到初始展示 | N/A |
| HAPPY_SEARCH_HIT | 在 evidence header 输入 `GENE_X`, 提交 | 搜索框接受 Gene/Homolo/Celltype 任一字段, 自动匹配并激活对应路径, 滚动到对应节点 | N/A |
| HAPPY_EXPORT_SPLIT | 用户点 ReportHeader 导出下拉 | 只剩 "PDF" 与 "UMAP 全图" 两项; `UmapCluster` / `Graph` / `Table` 三个按钮移到对应模块头部 | N/A |
| HAPPY_CANDIDATE_TYPES | store.celltypes 非空 | CandidateList 显示候选 celltype 列表 (而非 weightsData 里的 celltype); 已选 celltype 高亮 | N/A |
| EDGE_CANDIDATE_NO_DATA | store.celltypes 为空 | CandidateList 显示 `el-empty` "无可用候选" | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/ReportPage.vue` -- 顶层容器, 持有 4 个 Section 的 ref, 需新增子组件 emit 路径
- `frontend/src/components/report/ReportHeader.vue` -- 顶部 header; 改造 export 下拉 (保留 PDF/UMAP Full)
- `frontend/src/components/report/SectionOverview.vue` -- UMAP 全图 + MetaInfo; `UmapCanvas` 的 `show-legend` 改为 `false`, MetaInfo 下方新增共享 Legend
- `frontend/src/components/report/SectionCluster.vue` -- Cluster UMAP + WeightTable + BestHomoloTable; `UmapCanvas` 的 `show-legend` 改为 `false`
- `frontend/src/components/report/SectionEvidence.vue` -- EvidenceTable + GeneCelltypeGraph; 容器布局调整
- `frontend/src/components/result/EvidenceTable.vue` -- 证据表; header-bar 改造, 加 3 个 `el-input` 搜索框; SVG 高度走容器 overflow:auto
- `frontend/src/components/GeneCelltypeGraph.vue` -- 证据图; 接受 highlight/expand 时只渲染激活路径, 未激活的孤立节点/边不渲染
- `frontend/src/components/report/WeightTable.vue` -- 权重表; 默认激活第一行, 容器 max-height 固定 + 滚动
- `frontend/src/components/report/BestHomoloTable.vue` -- 最佳同源表; 默认激活第一行, 容器 max-height 固定 + 滚动
- `frontend/src/components/report/CandidateList.vue` -- 候选 celltype 列表; 修复 celltypes 来源
- `frontend/src/stores/report.js` -- 共享状态: `expandCelltype` 默认值, `setHighlightPath` 默认值 (若需要)
- `frontend/src/components/result/UmapCanvas.vue` -- UMAP 组件; `show-legend` 已存在, 传 `false` 即可关闭自带图例
- `frontend/src/i18n/locales/{zh-CN,en-US}.js` -- 新增/调整 i18n key

## Tasks & Acceptance

**Execution:**

- [ ] `frontend/src/components/report/WeightTable.vue` -- 默认激活第一行 (`highlightPath` 为首行 celltype), 容器 `max-height` 固定 (如 `300px`), 内容超出时容器内 `overflow-y: auto`; 移除骨架/空态时的激活态
- [ ] `frontend/src/components/report/BestHomoloTable.vue` -- 同上, 默认激活第一行, max-height + overflow-y:auto
- [ ] `frontend/src/components/result/EvidenceTable.vue` -- `evidence-header-bar` 改造: 3 个 `el-input` 输入框 (Gene/Homolo/Celltype), 回车触发定位; 定位时: 若命中, 设置 `selectedNode` 激活并 `applyFocus({recenter:true})`; 若任一未命中, 清空 `selectedNode` 并发出 `search-miss` 事件; SVG 高度走容器 overflow:auto (不再无限增高)
- [ ] `frontend/src/components/GeneCelltypeGraph.vue` -- `getVisibleElements` 改造: 删除不完整路径 (孤立 homolo/孤立 gene/孤立 celltype 不渲染); highlightPath / showAllUpstream 时只渲染激活路径上的节点 + 边; `isDimmedNode` 改写: 未激活节点/边不进入 `visibleNodes/visibleLinks` (由淡化改为不渲染)
- [ ] `frontend/src/components/report/SectionOverview.vue` -- `UmapCanvas` 的 `show-legend` 改为 `false`; MetaInfo 下方新增共享 `UmapLegend` 组件 (或内联)
- [ ] `frontend/src/components/report/SectionCluster.vue` -- `UmapCanvas` 的 `show-legend` 改为 `false`
- [ ] `frontend/src/components/report/ReportHeader.vue` -- export 下拉改造: 只保留 `PDF` 与 `UMAP 全图` (跨模块); `UmapCluster` / `Graph` / `Table` 三个按钮移到对应 Section/组件头部 (新加 props 传 ref)
- [ ] `frontend/src/components/report/MetaInfo.vue` -- 下方新增共享 Legend (只显示当前激活 celltype 的图例色块)
- [ ] `frontend/src/components/report/SectionCluster.vue` -- 在 WeightTable 头部新增 "导出 Cluster UMAP" 按钮; 在右侧面板头部新增 "导出 Graph" 与 "导出 Table" 按钮 (或合并到 SectionEvidence 头部)
- [ ] `frontend/src/components/report/SectionEvidence.vue` -- 在 header (或 EvidenceTable 容器上方) 新增 3 个导出按钮
- [ ] `frontend/src/components/report/CandidateList.vue` -- `celltypes` prop 改为接收真正的候选 celltype 列表 (从 store.celltypes 而非 weightsData); 修复 active 高亮逻辑: 通过 selected 比对 celltype 字符串
- [ ] `frontend/src/stores/report.js` -- 调整: 若 `weightsData` 改变时默认激活第一行 (e.g. `watch(weightsData, ...)` 触发 `expandCelltype(weightsData[0].celltype)` 仅当当前无激活)
- [ ] `frontend/src/i18n/locales/zh-CN.js` + `en-US.js` -- 新增/调整 keys: `report.evidence.searchGene/Homolo/Celltype/placeholder` 等
- [ ] `frontend/src/views/ReportPage.vue` -- 由于 ReportHeader 拆分导出按钮, 调整 ref 传递: clusterUmapCanvasRef / graphSvgRef / tableSvgRef 仍通过 SectionCluster/SectionEvidence 上抛

**Acceptance Criteria:**

- Given 打开 ReportPage, when 任一 cluster 切换, then 整个 report 只渲染一份图例 (位于 MetaInfo 下方), 两个 UmapCanvas 自带图例均不显示
- Given WeightTable 加载完成, when 显示数据, then 第一行默认高亮 (背景色 `var(--color-primary-light)`), 容器 `max-height: 300px`, 内容超出时容器内出现纵向滚动条
- Given 后端返回的 GEXF 含孤立 homolo (无下游 celltype), when GeneCelltypeGraph 渲染, then 孤立节点不进入 DOM (不渲染, 非淡化)
- Given 用户在 evidence header 输入框输入 `GENE_X` 并回车, when 该 gene 存在, then evidence SVG 激活对应 path (gene→homolo→celltype), 自动滚到该节点; 当任一输入未命中, then 取消所有 path 激活, SVG 回到初始展示
- Given 用户点 ReportHeader 导出按钮, when 下拉展开, then 只显示 `导出整页 PDF` 与 `导出 UMAP 全图`; `导出 Cluster UMAP` / `导出 Graph SVG` / `导出 Table SVG` 三个按钮分别出现在对应 Section 头部
- Given store.celltypes 为 `['TypeA', 'TypeB', 'TypeC']` 且 store.weightsData 为 `[{celltype:'TypeB', init_weight:0.8}, ...]`, when CandidateList 渲染, then 列表展示 `['TypeA', 'TypeB', 'TypeC']` (候选类型), 选中项以 `store.subclusterCelltype1` / `subclusterCelltype2` 标识

## Spec Change Log

## Design Notes

- 共享图例 (`UmapLegend`) 建议抽成新组件 `frontend/src/components/report/UmapLegend.vue`: 接收 `celltypes` + `colorMap` + `activeHighlight`, 显示色块列表; 高度受 MetaInfo 高度限制, 过长时内部滚动
- GeneCelltypeGraph 的"由淡化改为取消渲染"实现细节: 把 `isDimmedNode` 改造为 `isIncluded` —— `getVisibleElements` 直接过滤掉未激活的孤立节点; 当 highlightPath / showAllUpstream 激活时, 只构造激活路径上的节点 + 边子集, 其余不进入 `visibleNodes/visibleLinks`
- 表格 max-height: 300px (与 EvidenceTable 容器高度一致), 容器外层用 `display: flex; flex-direction: column`, 内层 table 区域 `flex: 1; min-height: 0; overflow-y: auto`
- evidence-header-bar 三个输入框布局: `display: flex; gap: 8px; padding: 8px 16px; border-bottom: 1px solid var(--color-border)`, 每个 input `width: 30%`, placeholder 分别为 `Gene` / `Homolo` / `Celltype`, 回车触发

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 0 errors
- `cd frontend && npm run build` -- expected: build success
- `cd frontend && npm test` -- expected: all unit tests pass
- `PYTHONPATH=. python -m pytest backend/tests/ -m unit` -- expected: backend unit tests pass (no backend changes; sanity check)

**Manual checks (if no CLI):**
- 打开 `/result/{taskId}`, 切换不同 cluster → 整个 report 只看到一份 legend, 两个 UMAP 自带图例均不渲染
- 在 WeightTable 看到数据 → 第一行高亮, 内容超 5 行时容器内出现滚动条
- 在 EvidenceTable header 三个输入框分别输入已知 gene / 不存在名称, 观察 SVG 是否按预期激活 / 全部取消
- 点击 ReportHeader 导出按钮 → 下拉只显示 2 项; 检查 SectionCluster / SectionEvidence 头部是否出现对应导出按钮
- 在 SectionSubcluster 选两个 celltype → CandidateList 显示的是 `store.celltypes` 列表 (而非 `weightsData` 里的 celltype)
