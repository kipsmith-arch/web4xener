/**
 * #############################################################################
 * useReportStore — TypeScript-style JSDoc 类型契约
 *
 * 本文件仅供 B/C track 开发者参考类型签名，不参与打包编译。
 * 所有类型定义必须与 store (`report.js`) 中的实现签名完全一致。
 * #############################################################################
 *
 * --- State 类型 ---
 *
 * @typedef {Object} ReportState
 * @property {string|null}           taskId              - 当前任务 ID（初始值: null）
 * @property {Object|null}           taskDetail          - 任务详情（初始值: null）
 *   @property {string}              taskDetail.label
 *   @property {string}              taskDetail.organ
 *   @property {string}              taskDetail.species
 *   @property {string}              taskDetail.cluster_key
 *   @property {string}              taskDetail.submitTime
 *   @property {string}              taskDetail.status
 * @property {boolean}               loading             - 页面加载状态（初始值: true）
 * @property {boolean}               error               - 加载失败状态（初始值: false）
 * @property {number[]}              clusters            - 排序后的簇列表（初始值: []）
 * @property {number|null}           selectedCluster     - 当前选中的簇（初始值: null）
 * @property {boolean}               loadingClusters     - 簇加载中（初始值: false）
 * @property {string|null}           clusterError        - 簇加载错误信息（初始值: null）
 * @property {Array<{UMAP_1: number, UMAP_2: number, cluster: (string|number), celltype: string}>} umapData  - UMAP 坐标数据（初始值: []）
 * @property {string[]}              celltypes           - 所有细胞类型列表（初始值: []）
 * @property {string|null}           activeHighlight     - 当前高亮的 celltype（初始值: null）
 * @property {string|null}           graphUpstreamCelltype - 当前展开的 celltype 上游路径（初始值: null）
 * @property {{gene: string, homolo: string, celltype: string}|null} highlightPath - 高亮路径（初始值: null）
 * @property {string}                geneGraphXml        - 基因图谱 XML 原始数据（初始值: ''）
 * @property {{nodes: Array, edges: Array}|null} evidenceData - EvidenceTable JSON 数据（初始值: null）
 * @property {Array|null}            weightsData         - 细胞类型权重数据（初始值: null）
 * @property {string|null}           subclusterCelltype1 - 细分候选 celltype 1（初始值: null）
 * @property {string|null}           subclusterCelltype2 - 细分候选 celltype 2（初始值: null）
 * @property {Array}                 subclusterUmapData  - 细分 UMAP 数据（初始值: []）
 * @property {string|null}           agentFocusTarget    - Agent 聚焦对象（初始值: null）
 * @property {boolean}               userBrokeFocus      - 用户是否打断聚焦（初始值: false）
 * @property {'umap'|'graph'|'table'} currentView       - 当前视图（初始值: 'umap'）
 *
 * --- Computed Getters ---
 *
 * @typedef {Object} ReportGetters
 * @property {Record<string,string>} celltypeColorMap    - d3.scaleOrdinal(d3.schemeCategory10) 映射
 * @property {Set<string>}           activeCelltypes     - selectedCluster 对应的 celltype 集合
 * @property {Object}                weightedGraph       - parseWeightedGraph(geneGraphXml) 结果
 * @property {Array}                 bestHomoloList      - 当前 graphUpstreamCelltype 在 weightedGraph 中的最佳同源
 * @property {number}                maxWeight           - weightsData 的最大权重值
 * @property {boolean}               canGenerateSubcluster - subclusterCelltype1 && subclusterCelltype2
 * @property {boolean}               clusterDisabled     - 簇选择器禁用状态
 *
 * --- Actions ---
 *
 * @typedef {Object} ReportActions
 * @property {(celltype: string|null) => void}                 setHighlight              - 设置 activeHighlight
 * @property {(celltype: string|null) => void}                 expandCelltype            - toggle graphUpstreamCelltype
 * @property {(path: {gene: string, homolo: string, celltype: string}|null) => void} setHighlightPath - toggle 设置/清除 highlightPath
 * @property {(cluster: number|null) => Promise<void>}         selectCluster             - 设置 selectedCluster，清空 graphUpstreamCelltype，调用 fetchViewData()
 * @property {() => Promise<void>}                             fetchTaskDetail           - GET /api/tasks/:taskId
 * @property {() => Promise<void>}                             fetchClusters             - GET /api/tasks/:taskId/result/clusters，数值排序
 * @property {() => Promise<void>}                             fetchViewData             - 并行调 umap + gene-graph，预处理数据
 * @property {() => Promise<void>}                             fetchWeights              - 调 celltype-weight 端点
 * @property {(ct1: string, ct2: string) => Promise<void>}     generateSubcluster        - POST /api/tasks/:id/refine
 * @property {() => Promise<void>}                             saveSubcluster            - POST /api/tasks/:id/refine/save
 * @property {(target: string|null) => void}                   setAgentFocus             - 设置 agentFocusTarget，重置 userBrokeFocus
 * @property {() => void}                                      breakAgentFocus           - 设置 userBrokeFocus = true
 * @property {() => Promise<void>}                             handleRefineSaved         - 刷新 UMAP 数据
 * @property {() => void}                                      handleDownload            - 下载结果文件
 * @property {(celltype: string) => void}                      handleCelltypeClick       - 处理 celltype 点击（toggle）
 * @property {(node: Object) => void}                          handleGraphNodeClick      - 处理图节点点击（仅 celltype 类型）
 * @property {(celltype: string) => void}                      handleGraphExpandChange   - 处理展开变更
 * @property {({gene, homolo}: {gene: string, homolo: string}) => void} handleHighlightPathChange - 处理高亮路径变更
 * @property {(celltype: string|null) => void}                 handleHighlightChange     - 处理高亮变更
 */

// 本文件仅包含 JSDoc 类型定义，无实际代码导出。
export {}
