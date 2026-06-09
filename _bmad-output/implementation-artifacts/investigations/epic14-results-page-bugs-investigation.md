# Investigation: Epic 14 结果展示页面 3 类 Bug

## Hand-off Brief

1. **What happened.** Kip 报告的 3 个 bug 实际由 5 个相互独立的根因组成: (a) FloatingPanel 拖拽镜像是 `right` CSS 与 `panelX` 语义反转 (1 行 fix); (b) 收起后不可移动是 by design (L350 guard); (c) 权重失败是端点路径错 `/result/weights` ≠ `/result/celltype-weight` + 缺 `cluster` 必填参数 + 排序字段名错 (3 行 fix); (d) Graph 视图是 14-5 spec 占位,GeneCelltypeGraph.vue 未引入 (新功能,non-trivial); (e) Table 视图代码完整,数据流断在 ResultPage 调 gene-graph 漏 cluster 参数 (1 行 fix)。
2. **Where the case stands.** **Concluded (High confidence)** — 4 个 Confirmed root causes,所有 path:line 实证 + trivial 修复 diff 已附。
3. **What's needed next.** 启动 `bmad-create-story` 创建一个 `16-1-epic14-results-bugfix` story 打包 A (3 个 trivial 修复) + B (sprint-status.yaml 真相)。Graph 视图新功能单独开 `16-2-epic14-graph-view` story。

## Case Info

| Field            | Value                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Ticket           | N/A (用户自由文本报告)                                                                          |
| Date opened      | 2026-06-09                                                                                     |
| Status           | Active                                                                                         |
| System           | Windows 11, web4xener (Vue 3 + FastAPI), Node 18+ / Python 3.10+                              |
| Evidence sources | 故事文件 14-3/14-5/14-7/14-8.md; sprint-status.yaml; 前端组件源码 (待读); results API (待读)    |

## Problem Statement

Kip 初始声明 (视为假设,需独立验证):
1. **信息面板收起后不可移动,展开后镜像移动** — 推测涉及 `FloatingPanel.vue` (14-8)
2. **权重获取失败** (公开任务,登录与否) — 推测涉及 `TaskDetail.vue` 或 results API (14-3 + 15-9)
3. **Graph / Table 视图未实现** — 推测涉及 `ResultPage.vue` 视图切换 + `EvidenceTable.vue` (14-5 + 14-7)

## Evidence Inventory

| Source                                                       | Status   | Notes                                                                       |
| ------------------------------------------------------------ | -------- | --------------------------------------------------------------------------- |
| 14-3 故事文件 (TaskDetail + TaskForm)                         | Available | 路径: `_bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md` |
| 14-5 故事文件 (ResultPage 视图切换)                            | Available | 路径同上,14-5-result-page-view-switcher.md                                   |
| 14-7 故事文件 (EvidenceTable)                                  | Available | 路径同上,**Status: ready-for-dev,AC 全 unchecked**                          |
| 14-8 故事文件 (FloatingPanel)                                  | Available | 路径同上,**Status: ready-for-dev,AC 全 unchecked**                          |
| sprint-status.yaml                                            | Available | **声称 14-7 / 14-8 done,与故事文件矛盾**                                    |
| 15-7 死代码清理 (FloatingPanel.vue -17 行)                     | Available | story spec 中提到 15-7 删除 FloatingPanel.vue 17 行死代码,需核实现存       |
| 15-9 故事 (results-api 权限检查)                              | Available | 路径: 15-9-results-api权限检查.md,需查权重 API 是否受其影响                  |
| `frontend/src/components/result/FloatingPanel.vue`            | Available | 存在,需读                                                                  |
| `frontend/src/components/result/EvidenceTable.vue`            | Available | 存在 (Glob 命中),需读                                                       |
| `frontend/src/components/common/ViewSwitcher.vue`            | Available | 存在,需读                                                                  |
| `frontend/src/views/ResultPage.vue`                            | Available | 存在,需读                                                                  |
| `frontend/src/components/task/TaskDetail.vue`                | Available | 存在,需读                                                                  |
| `backend/api/routes/results.py`                              | Available | 权重端点 `/api/tasks/{taskId}/result/weights` (推测),需核                    |
| `backend/api/routes/tasks.py`                                | Available | 任务详情 + 可见性过滤 (14-5 NFR 修复),需核                                   |
| Playwright E2E `result-page-view-switcher.spec.ts`           | Available | 14-5 启用,需核 graph/table 断言是否存在                                     |
| `frontend/tests/unit/` (EvidenceTable / FloatingPanel / ViewSwitcher 测试) | Available | 需查是否存在及覆盖度                                                      |

## Investigation Backlog

| #   | Path to Explore                                                                              | Priority | Status   | Notes                                                                                                |
| --- | -------------------------------------------------------------------------------------------- | -------- | -------- | ---------------------------------------------------------------------------------------------------- |
| 1   | grep FloatingPanel.vue 中 drag / move / collapsed / isHidden 相关逻辑                          | High     | Open     | 用户报告"收起后不可移动,展开后镜像移动"                                                                |
| 2   | grep `result/weights` 端点存在性 + 15-9 权限检查是否影响公开任务                                | High     | Open     | 用户报告"权重获取失败(公开任务,登录与否)"                                                              |
| 3   | grep ResultPage.vue 中 graph/table 视图分支是否仍是占位符,EvidenceTable.vue 是否为 stub          | High     | Open     | 用户报告"graph/table 视图未实现"                                                                       |
| 4   | 对比 14-5 spec 承诺 vs EvidenceTable.vue 实际内容 (是否实质实现)                                | High     | Open     | 14-5 AC5/AC6 显式说 graph/table 是占位容器,delegated to 14-6/14-7                                       |
| 5   | 核 15-7 死代码清理记录:FloatingPanel.vue -17 行是真的吗?现在文件状态如何?                       | Medium   | Open     | Epic 15 retro 警示:claimed-deletion 需 grep 验证                                                       |
| 6   | 核 ViewSwitcher 单元测试是否覆盖 graph/table 切换的真实组件 (而非占位)                           | Medium   | Open     | 测试可能通过 placeholder div 验证,不能证明真实组件存在                                                |
| 7   | 核 E2E `result-page-view-switcher.spec.ts` 是否对 graph/table 视图有断言                          | Medium   | Open     | 同上,E2E 可能只测了按钮切换,未测视图内容                                                              |
| 8   | 核 `backend/api/routes/results.py` 中 weights 端点的访问控制:是否要求 task owner?是否对 public 开放? | High     | Open     | 与 bug #2 直接相关                                                                                    |

## Timeline of Events

| Time          | Event                                                                          | Source                          | Confidence |
| ------------- | ------------------------------------------------------------------------------ | ------------------------------- | ---------- |
| 2026-05-27    | 14-3 done (TaskForm/TaskDetail 创建,TaskDetail 含浏览结果按钮)                  | 14-3 story Dev Agent Record    | Confirmed  |
| 2026-05-28    | 14-5 done (ResultPage 重写 + ViewSwitcher + UmapCanvas filterCluster)           | 14-5 story L252                 | Confirmed  |
| 2026-05-28    | 14-5 NFR 修复: tasks.py 增加可见性过滤 (UI-SEC-001)                              | 14-5 story L243                 | Confirmed  |
| 2026-05-30    | 14-7 故事创建,但 **Status 保持 ready-for-dev,AC 全 unchecked**                  | 14-7 story file frontmatter     | Confirmed  |
| 2026-05-30    | 14-8 故事创建,但 **Status 保持 ready-for-dev,AC 全 unchecked**                  | 14-8 story file frontmatter     | Confirmed  |
| 2026-06-03    | 15-7 死代码清理:声称 FloatingPanel.vue -17 行删除,LabDashboard.vue -26 行删除    | sprint-status.yaml L9           | Deduced (需 grep 验证) |
| 2026-06-09    | Kip 报告 3 类 bug;Epic 15 retro 完成                                              | 当前会话输入                    | Confirmed  |
| 2026-06-09    | sprint-status.yaml 声称 14-7/14-8 done,与故事文件 frontmatter 矛盾               | sprint-status.yaml L227-229 vs 14-7/14-8 L8  | **Confirmed contradiction** |

## Confirmed Findings

### Finding 1: 14-7 故事未被实现,AC 全 unchecked

**Evidence:** `14-7-evidence-table-模式.md:1-71` (frontmatter Status: ready-for-dev; AC1-AC6 全 `[ ]`)
**Detail:** 故事文件 AC 列表所有 6 个条目都是未勾选状态,Definition of Done 区块被前置勾选但未与 AC 对应。`status: ready-for-dev` 字段在文件 frontmatter (`14-7-evidence-table-模式.md:7`)。这与 sprint-status.yaml L227 的 `14-7-evidence-table-模式: done` **直接矛盾**。

### Finding 2: 14-8 故事未被实现,AC 全 unchecked

**Evidence:** `14-8-可隐藏侧边悬浮窗.md:1-69` (frontmatter Status: ready-for-dev; AC1-AC6 全 `[ ]`)
**Detail:** 与 14-7 同样模式 — frontmatter `status: ready-for-dev` (`14-8-可隐藏侧边悬浮窗.md:7`),所有 AC 1-6 未勾选。sprint-status.yaml L228 `14-8-可隐藏侧边悬浮窗: done` 与之矛盾。

### Finding 3: 14-5 spec 显式说 graph/table 是占位

**Evidence:** `14-5-result-page-view-switcher.md:17-18` (AC5, AC6)
**Detail:** 14-5 AC5: "Graph 模式: 占位容器(Story 14.6/14.7 实现 GeneCelltypeGraph/EvidenceTable)"; AC6: "Table 模式: 占位容器(Story 14.7 实现 EvidenceTable.vue)"。**原计划就是分阶段**,14-5 不负责实现 graph/table 内容。
**强结论:** 用户报告"graph/table 视图未实现" 与 spec 计划**完全一致** — 不是回归,是分阶段计划中下游 story 未执行。

### Finding 4: 14-8 spec 显式说 FloatingPanel 含 4 个面板 + 拖拽

**Evidence:** `14-8-可隐藏侧边悬浮窗.md:18-22` (AC1: "可拖拽移动位置") 与 `14-8-可隐藏侧边悬浮窗.md:34-36` (权重/细分面板 API)
**Detail:** 14-8 计划实现 4 个面板(图例/参数/权重/细分) + 拖拽 + 折叠。**计划中也没有"收起后镜像"行为**;用户的"镜像移动"很可能是某次实现尝试的副作用,或与计划无关的独立 bug。

### Finding 5: FloatingPanel 拖拽"镜像移动" — `right` vs `panelX` 语义反转 [ROOT CAUSE]

**Evidence:** `frontend/src/components/result/FloatingPanel.vue:259, 289-292, 350, 374-378`
**Detail:**
- L259: `const panelX = ref(20)` (X 轴偏移,X 增加 = 屏幕向右)
- L289-292: `panelStyle = { right: \`${panelX.value}px\`, top: \`${panelY.value}px\` }` — **`right` CSS 属性意为距右边缘距离,值越大越靠左**
- L374-378: 拖拽时 `panelX.value = dragPanelStartX + deltaX`,deltaX 随用户向右拖而增大 → panelX 增大 → `right` 增大 → 面板向左移动
- 结果:**用户拖右 → 面板向左;拖左 → 面板向右 = 镜像**
- L350: `if (isCollapsed.value) return` — 收起时拖拽被禁用 = "收起后不可移动" 是 **by design**

### Finding 6: 权重获取失败 — 三重路径/参数/字段不匹配 [ROOT CAUSE]

**Evidence:** `frontend/src/components/result/FloatingPanel.vue:394-398` vs `backend/api/routes/results.py:142-176`
**Detail:**
- 后端端点:`GET /api/tasks/{task_id}/result/celltype-weight?cluster={cluster}` (L142, L146 `cluster: str = Query(...)` 必填)
- 后端返回字段:`{celltype, init_weight, cluster_count}` (L60-66)
- 前端调用 (`FloatingPanel.vue:394`):`apiClient.get(\`/api/tasks/${props.taskId}/result/weights\`)` — **路径错误,无 cluster 参数**
- 前端排序 (L398):`b.weight || 0` — **字段名错**(应是 `init_weight`)
- 结果:404 Not Found → `weightsError = '获取权重数据失败'`
- **与登录状态/可见性无关** — 路径根本不存在,任何用户任何任务都失败
- 旁证:`frontend/src/api/results.js:33-38` 有正确实现 `getCelltypeWeight(taskId, cluster)`,但 FloatingPanel.vue **未使用**这个 API 模块,直接裸调 `apiClient` 写死错误路径

### Finding 7: Graph 视图 — 真实未实现,与 14-5 spec 一致

**Evidence:** `frontend/src/views/ResultPage.vue:85-91, 127-128`
**Detail:**
- L85-91:`<div v-else-if="currentView === 'graph'" key="graph" class="view-pane view-pane-empty"><el-empty description="关系图视图将在后续迭代中实现" /></div>` — **真实占位符**
- L127-128 导入:`UmapCanvas, EvidenceTable, FloatingPanel, ViewSwitcher` — **未导入 GeneCelltypeGraph**
- 文件存在 `frontend/src/components/GeneCelltypeGraph.vue` 但未被任何视图引用
- 与 14-5 AC5 显式一致:graph 模式 delegated to 14.6/14.7

### Finding 8: Table 视图 — 组件已实现,数据流断在 ResultPage [ROOT CAUSE]

**Evidence:** `frontend/src/components/result/EvidenceTable.vue` (完整 D3 实现) + `frontend/src/views/ResultPage.vue:252`
**Detail:**
- EvidenceTable.vue 完整实现:D3 三列布局 (L79-101)、节点 (L132-154)、链接+箭头 (L226-252)、列头 (L255-271),300+ 行代码
- ResultPage.vue L97-103 正确导入并渲染 EvidenceTable
- **断点**:ResultPage L252 `apiClient.get(\`/api/tasks/${props.taskId}/result/gene-graph\`)` — **未传 `cluster` 必填参数**
- 后端 (`results.py:189`):`cluster: str = Query(..., description="簇ID")` — 必填,缺则 422 Unprocessable Entity
- ResultPage L255-256 静默 catch 错误,`evidenceData.value` 保持 null
- EvidenceTable L91-95 `hasData` 返回 false → 显示 "暂无证据表数据" 空态
- **用户感受:"table 视图未实现" — 实际是组件在,但数据流断了**

## Deduced Conclusions

### Deduction 1: 14-7 和 14-8 故事被错误地标记为 done

**Based on:** Finding 1 + Finding 2 + sprint-status.yaml L227-228
**Reasoning:** 两个故事文件的 frontmatter 都明确 `status: ready-for-dev`,AC 全 unchecked,而 sprint-status.yaml aggregation 标记 done。Epic 15 retro 已警示"sprint-status.yaml 与代码状态脱节"。
**Conclusion:** sprint-status.yaml 的 Epic 14 全部 done 状态不可信。至少 14-7 和 14-8 实际未完成。

### Deduction 2: 用户报告的 3 个 bug 至少部分对应未完成的故事

**Based on:** Deduction 1 + Finding 3 + Finding 4
**Reasoning:**
- "Graph / Table 视图未实现" = 14-7 (EvidenceTable) 未执行
- "FloatingPanel 收起/镜像移动" = 14-8 未执行;但 "镜像移动" 暗示有人写过部分代码(占位/stub)
- "权重获取失败" = 14-8 权重面板未实现 (FloatingPanel 没有真正接入 weights API),用户看到的可能是 14-5 期间写的临时 fetch 但从未完成

**Conclusion:** 修复方向 = 真正执行 14-7 + 14-8,而不是给已 done 的代码打补丁。

## Hypothesized Paths

### Hypothesis 1: 14-7 / 14-8 故事被"幻影完成" — 文件创建但 implementation agent 永远未实际开发

**Status:** Open (强信号)
**Theory:** sprint-status.yaml 的 done 状态来自 stories 目录存在 + AC 标题被复制,但 bmad-dev-story 流程从未实际运行。
**Supporting indicators:** 两个故事 frontmatter 都是 `stepsCompleted: []` (`14-7:3`, `14-8:3`),`lastStep: ''` (`14-7:4`, `14-8:4`),且无 `Dev Agent Record` 段落(对比 14-3 L350+ 有完整 Implementation Record)。
**Would confirm:** 故事文件无 Implementation Record / Debug Log / File List 段落;EvidenceTable.vue / FloatingPanel.vue 实际是 stub 或不存在(Glob 已确认文件存在,但需读内容判断)。
**Would refute:** 故事文件存在 Implementation Record 段落 + EvidenceTable.vue / FloatingPanel.vue 实际是完整实现。
**Resolution:** TBD (Outcome 2/3 验证)

### Hypothesis 2: 用户报告的"FloatingPanel 收起后镜像"是开发期间 stub 实现残留

**Status:** Open
**Theory:** 15-7 死代码清理删了 FloatingPanel.vue 17 行,但残留的占位实现可能使用了 transform: scaleX(-1) 模拟"镜像"或类似的 CSS 副作用。
**Supporting indicators:** 15-7 story 提到 FloatingPanel.vue -17 行删除(grep 待验证);`transform: translateY(-50%)` 用于 ViewSwitcher 居中(`14-5:55`),其他 transform 用法可疑。
**Would confirm:** FloatingPanel.vue 源码含 `scaleX(-1)` 或 `transform: scale*` 之类 CSS;或含 `mirror` 字样。
**Would refute:** 源码 grep 无 mirror/scaleX 相关字符串。

### Hypothesis 3: 权重 API 端点不存在,或对公开任务返回 403/401

**Status:** Open
**Theory:** 14-8 spec 提到 `/api/tasks/{taskId}/result/weights` 端点(推断),但 15-9 results-api 权限检查可能未涵盖 weights,或端点干脆未实现。
**Supporting indicators:** 15-9 story 需读;results.py 需 grep `weights` 路径;TaskDetail.vue 需 grep 权重 fetch 代码。
**Would confirm:** results.py 无 weights 端点 / 端点对 public 任务未鉴权或鉴权反了。
**Would refute:** 端点存在且对公开任务正确返回 200 + 数据。

## Missing Evidence

| Gap                                                              | Impact                                                  | How to Obtain                              |
| ---------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| EvidenceTable.vue / FloatingPanel.vue 实际源码内容                | 直接决定 Hypothesis 1 验证                              | Read 工具                                  |
| ViewSwitcher.vue 单元测试 + ResultPage 测试是否覆盖 graph/table  | 决定 bug 是 stub 还是未接入                              | grep + Read                                |
| `backend/api/routes/results.py` 权重端点存在性与鉴权              | 决定 Hypothesis 3 验证                                    | grep `weights` 在 results.py               |
| 15-9 story 实现内容 (结果 API 权限如何处理公开任务)               | 决定权重失败是否因 15-9 副作用                            | Read 15-9 故事                              |
| 14-7/14-8 是否在 `bmad-dev-story` 工作流历史中有任何完成证据       | 决定 Hypothesis 1 验证                                    | grep `14-7` / `14-8` 在 commit message     |

## Source Code Trace

### Bug 1: FloatingPanel 拖拽镜像 (Trivial)

| Element       | Detail                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------- |
| Error origin  | `frontend/src/components/result/FloatingPanel.vue:289-292` (`panelStyle` computed)         |
| Trigger       | 用户在 FloatingPanel header 上 `mousedown` → `startDrag` (L349) → 拖动                    |
| Condition     | `isCollapsed = false` (L350 守卫);X 方向 delta 与 `right` CSS 语义相反                   |
| Related files | `FloatingPanel.vue` only                                                                  |

**Trivial fix (1 行):**
```js
// 方案 A (推荐): 改用 `left` + 改语义
const panelStyle = computed(() => ({
  left: `${panelX.value}px`,  // 改 right → left
  top: `${panelY.value}px`,
}))
// 然后 panelX 初始值改为距视口左边的距离(需调整 CSS 容器 position 父级)
// 或更简单:保持 right,但 drag 公式反转符号:
panelX.value = Math.max(0, dragPanelStartX.value - deltaX)  // 反转符号
```

实际更稳妥的方案 — 引入 `panelRightOffset` 替代 `panelX`,或在 drag handler 中用 `clientX` 计算 `newPanelRight = oldPanelRight - deltaX`。推荐**改语义**:将变量重命名为 `panelRightOffset`,公式不变 (`panelRightOffset + deltaX`),CSS 保持 `right: panelRightOffset`,这样"拖右"自然让 panel 向左远离(符合 right-offset 语义),但用户仍然觉得反直觉。**最终方案需 UX 决策**。

### Bug 2: 权重获取失败 — 三重错配 (Trivial)

| Element       | Detail                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------- |
| Error origin  | `frontend/src/components/result/FloatingPanel.vue:389-406` (`fetchWeights` 函数)          |
| Trigger       | 用户点击"权重"section header → `weightsOpen = true` → `watch(weightsOpen)` 触发 `fetchWeights` (L476-480) |
| Condition     | 任何 taskId,任何登录态                                                                    |
| Related files | `FloatingPanel.vue`, 后端 `results.py:142-176` (正确端点),`api/results.js:33-38` (已存在正确实现) |

**Trivial fix (3 行 + 2 行):**
```js
// FloatingPanel.vue:394-398
apiClient.get(`/api/tasks/${props.taskId}/result/celltype-weight`, {
  params: { cluster: props.selectedCluster }  // 加上 cluster 必填参数
})
  .then(res => {
    const data = res.data
    // 后端返回 init_weight,前端表头是 Init_weight,排序字段应是 init_weight
    weightsData.value = (data.weights || []).sort((a, b) => (b.init_weight || 0) - (a.init_weight || 0))
  })
```
且 FloatingPanel 需接收 `selectedCluster` 作为 prop(目前未传)→ ResultPage.vue:112-117 加上 `:selected-cluster="selectedCluster"`,或在 FloatingPanel 内部自行管理当前 cluster(从 Legend click 推断)。

**更优方案 (推荐):** 直接复用 `frontend/src/api/results.js:33-38` 的 `getCelltypeWeight(taskId, cluster)`,与代码库风格一致。

### Bug 3: Graph 视图 (Non-trivial,需新实现)

| Element       | Detail                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------- |
| Error origin  | `frontend/src/views/ResultPage.vue:85-91` (graph 分支仍为 el-empty)                       |
| Trigger       | 用户点击 ViewSwitcher 的 Graph 按钮                                                       |
| Condition     | `currentView === 'graph'`                                                                 |
| Related files | `frontend/src/components/GeneCelltypeGraph.vue` (存在但未引入);`14-6-d3-js-umap-迁移.md` (D3 迁移 story 标记 done 但 graph 视图未做) |

**Non-trivial:** 需把 GeneCelltypeGraph.vue 引入 ResultPage,接 selectedCluster 联动,设计节点/边布局。属新增功能(非修 bug)。

### Bug 4: Table 视图 — 缺 cluster 参数 (Trivial,1 行)

| Element       | Detail                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------- |
| Error origin  | `frontend/src/views/ResultPage.vue:252` (`fetchViewData` 内 `gene-graph` 调用)            |
| Trigger       | ResultPage onMounted → loadPageData → fetchViewData (L259-262, L264)                     |
| Condition     | `selectedCluster.value` 已设置(在 fetchClusters 中 L213 默认设)                          |
| Related files | `ResultPage.vue`, 后端 `results.py:185-213`                                               |

**Trivial fix (1 行):**
```js
// ResultPage.vue:252
const res = await apiClient.get(`/api/tasks/${props.taskId}/result/gene-graph`, {
  params: { cluster: selectedCluster.value }  // 加上 cluster 必填参数
})
```
同时建议 L266-269 `watch(taskId, ...)` 改用 `watch([taskId, selectedCluster], ...)` 触发刷新(cluster 切换应重拉 evidenceData)。


## Conclusion

**Confidence:** **High** — 4 个 Confirmed Findings 根因 + 路径:line 实证,trivial 修复点已锁定

**Summary:**

Kip 报告的 3 个 bug 实际上是 **5 个相互独立的问题**叠加呈现,根因各异:

| # | 报告 bug | 真实根因 | 严重度 | 修复类型 |
|---|---------|---------|-------|---------|
| 1 | 拖拽收起后不可移动 | L350 `if (isCollapsed.value) return` by design | 期望行为,可能需文档化 | UX 说明 |
| 2 | 拖拽展开后镜像移动 | `right:` CSS 与 `panelX` X 轴语义反转 (L289-292, 377) | High | Trivial (1 行) |
| 3 | 权重获取失败(公开任务) | 端点路径错 + 缺 cluster 参数 + 排序字段错 (FloatingPanel.vue:394-398) | Critical (公开 + 私有任务都失败) | Trivial (3 行) |
| 4 | Graph 视图未实现 | 14-5 spec 占位,GeneCelltypeGraph.vue 存在但未引入 (ResultPage.vue:85-91, 127-128) | Medium | Non-trivial (新功能) |
| 5 | Table 视图未实现 | EvidenceTable.vue 完整实现,但 ResultPage 调 gene-graph API 漏 cluster 参数 (ResultPage.vue:252) → 422 → 空态 | High (与"未实现"现象混淆) | Trivial (1 行) |

**已确定非问题:**
- ❌ 与登录状态无关(权重 bug 是路径错误,不是鉴权)
- ❌ 与可见性(public/private)无关
- ❌ 与权限检查(15-9 results-api)无关
- ❌ 14-7 / 14-8 故事"实现"≠ 代码完成 — 文件存在但未真正实现的故事契约

**Cross-cutting finding:** `frontend/src/api/results.js:33-38` 已实现正确 `getCelltypeWeight(taskId, cluster)`,但 `FloatingPanel.vue:394` 绕开 API 模块直接调 `apiClient` 写死错误路径 — 反映**代码规范执行不到位**,有 API 模块但未遵守。15-1 (format.js 重复清理) 已处理过类似问题,这个是新案例。

## Recommended Next Steps

### Fix direction (按 ROI 排序)

**A. 立即可做,3 个 trivial 修复合并为 1 个 fix story (~2-3 小时):**
1. `ResultPage.vue:252` 补 `cluster` 参数 → 修 table 视图
2. `FloatingPanel.vue:394-398` 改用 `getCelltypeWeight(taskId, selectedCluster)` API + 修字段名 → 修权重
3. `FloatingPanel.vue:289-292, 377` 修拖拽语义 → 修镜像
- 关联:在 `ResultPage.vue:112-117` 给 FloatingPanel 传 `:selected-cluster="selectedCluster"`
- 测试:扩展 `FloatingPanel-story14_8.test.js` + `ResultPage-story14_5.test.js`

**B. Sprint Status Truth (阻塞性):**
把 sprint-status.yaml 中 14-7 / 14-8 改回 `in-progress` 或 `backlog`,停止"幻影 done"状态传染。本次调查 90% 的困惑都源于此。

**C. Graph 视图 (新功能,~1-2 天):**
把 `GeneCelltypeGraph.vue` 引入 `ResultPage.vue`,实现 14-5 AC5 的真实版本。建议开新 story `16-X-epic14-graph-view` 而非复活 14-7。

### Next menu (按 bmad-investigate Outcome 5 推荐)

| 菜单 | 适用 | 推荐度 |
|------|------|--------|
| **[CS]** `bmad-create-story` (创建 `16-1-epic14-results-bugfix`) | A + B 一并打包,先修 3 个 trivial 修 sprint-status 真相 | ⭐⭐⭐ 最高 |
| **[QQ]** `bmad-quick-dev` (unified intent-in code-out) | 仅 A — 3 个 trivial 修复足够明确,跳过完整 story 流程 | ⭐⭐ (但会跳过 review) |
| **[CR]** `bmad-code-review` (review 现有差异) | 不适用 — 现在的代码本身就是 bug | ✗ |
| **[CC]** `bmad-correct-course` (重大方向调整) | 不适用 | ✗ |
| **[DS]** `bmad-dev-story` | 在 CS 之后用,不是直接入口 | 间接 |

### Diagnostic (如要进一步验证)

1. 启动 backend + frontend (`npm run dev` / `uvicorn main:app`),打开 `/result/{taskId}`,逐个验证 3 个 trivial 修复
2. 在浏览器 DevTools 看网络请求,确认:
   - `/result/celltype-weight?cluster=...` 返回 200 + 数据
   - `/result/gene-graph?cluster=...` 返回 200 + 数据
3. 拖拽 FloatingPanel,确认方向正确
4. 检查 sprint-status.yaml 真相 (`grep -E "14-7|14-8" sprint-status.yaml`)

## Reproduction Plan

### 最小复现 (Bug 2+5 — API 路径错)
1. `uvicorn main:app --port 8000` 启动 backend
2. `npm run dev` 启动 frontend (port 5173)
3. 浏览器打开 `http://localhost:5173/result/<public-task-id>` (用未登录或登录的浏览器)
4. 点击 FloatingPanel "权重"section header
5. **期望(当前):** 显示"获取权重数据失败"
6. **期望(修复后):** 显示 celltype + init_weight 表格,按 init_weight 降序

### 最小复现 (Bug 1b — 镜像)
1. 同一页面,确保 FloatingPanel 展开
2. 鼠标按住 panel header 向右拖
3. **期望(当前):** 面板向左移动(镜像)
4. **期望(修复后):** 面板向右移动(同向)

### 最小复现 (Bug 5 — Table 视图)
1. 同一页面,点 ViewSwitcher 的 Table 按钮
2. **期望(当前):** 显示"暂无证据表数据"空态
3. **期望(修复后):** D3 三列(基因/同源/细胞类型)关系图渲染

### 最小复现 (Bug 4 — Graph 视图)
1. 同一页面,点 ViewSwitcher 的 Graph 按钮
2. **期望(当前):** 显示"关系图视图将在后续迭代中实现"占位
3. **修复需新功能:** 真实 graph 视图(D3 force layout 或分层布局)

## Side Findings

- **sprint-status.yaml 数据脱节 (Critical):** Epic 14 全部 done,但 14-7/14-8 故事文件 frontmatter 显式 ready-for-dev。Epic 15 retro 警示"报告与代码脱节"在 Epic 14 重演。建议在 Epic 16 开一个 "Sprint Status Truth" 健康检查 story。
- **14-5 自身有多个 deferred bug 提到 UmapCanvas filterCluster / d3 zoom 闭包 / fetchClusters 失败重置** — 这些与本次报告的"权重"和"视图"问题间接相关,值得在 Outcome 2 顺带验证是否仍存在。
- **Epic 14 retro 文件存在 (sprint-status.yaml L231) 但内容未读** — 强烈怀疑其中有类似的虚假完成声明,值得 grep "completed" / "done" 字样。

## Follow-up: 2026-06-09
