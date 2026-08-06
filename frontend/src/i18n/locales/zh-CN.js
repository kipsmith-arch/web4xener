/**
 * Simplified Chinese (zh-CN) locale messages
 *
 * Spec 1A (NavHeader pilot) + spec 1B-1 (/try page batch migration) +
 * spec 1B-2 (/result page batch migration) + spec 1C (LoginModal +
 * node-display + AdminPage).
 *
 * Mirrors the structure of en-US.js. The zh-CN values are the original
 * Chinese strings that previously lived in component templates, faithfully
 * translated back so the catalog is a complete drop-in replacement.
 */
export default {
  common: {
    language: '语言',
    private: '私有',
    public: '公开',
    submit: '提交',
    cancel: '取消',
    confirm: '确定',
    loading: '加载中...',
  },
  nav: {
    back: '返回',
    logout: '登出',
    login: '登录',
    goHome: '返回首页',
    home: '首页',
    try: '工作区',
    cite: '引用',
    geneTable: '标记',
    menu: '菜单',
    closeMenu: '关闭菜单',
  },
  task: {
    // 列表 / 侧边栏
    list: {
      submitNew: '+ 提交新任务',
      empty: '暂无任务',
      loading: '加载中...',
      toggle: '打开任务列表',
      close: '关闭任务列表',
    },
    // 表单
    form: {
      title: '提交新任务',
      sectionUpload: 'Upload Files',
      sectionParameters: 'Task Parameters',
      sectionVisibility: 'Visibility',
      h5adTitle: 'H5AD File',
      fastaTitle: 'FASTA File',
      organLabel: 'Organ Type',
      organPlaceholder: 'Please select organ type',
      speciesLabel: 'Reference Species',
      speciesPlaceholder: 'Please select reference species (at least 1)',
      clusterKeyLabel: 'Cluster Key',
      clusterKeyPlaceholder: 'leiden',
      labelLabel: 'Task Label',
      labelPlaceholder: 'Please enter a unique label',
      visibilityLabel: '可见性:',
      cancel: '取消',
      submit: '提交任务',
      publicHint: '未登录状态下提交的任务为公共任务，无需登录即可提交',
      organRequired: 'Please select organ type',
      speciesRequired: 'Please select at least one reference species',
      labelRequired: 'Please enter task label',
      labelEmpty: 'Please enter a task label',
      labelValidateFailed: 'Failed to validate label',
      // 与 en-US.js 对齐: confirmQuestion = 弹出框正文(问句),
      // confirmStatement = 标题(陈述句). 原始中文里"该任务将向所有人展示"
      // 出现位置是 title, "确定切换为公开?" 是 body;名字按 role 命名.
      confirmQuestion: '确定切换为公开？',
      confirmStatement: '该任务将向所有人展示',
      confirmOk: '确定',
      confirmCancel: '取消',
    },
    // 详情
    detail: {
      title: '任务详情',
      empty: '未选择任务',
      labelLabel: 'Label',
      submitTimeLabel: '提交时间',
      organLabel: '组织',
      speciesLabel: '物种',
      browseButton: '浏览结果',
      downloadResult: '下载 xener_result',
      visibilityLabel: '可见性:',
    },
    status: {
      submitted: 'Task submitted successfully',
      purged: '旧任务已自动清理，新任务提交成功',
    },
    error: {
      loadTaskList: 'Failed to load task list. Please try again later.',
      loadConfig: 'Failed to load config options',
      quotaExceeded: '任务数量已达上限（10个），请删除部分任务后再提交',
      submitGeneric: 'Failed to submit task',
      uploadH5adMissing: 'Please upload h5ad file',
      uploadFastaMissing: 'Please upload fasta file',
      authRequired: '请先登录',
      noPermission: '无操作权限',
      taskNotFound: '任务不存在',
      badRequest: '请求参数错误',
      networkError: '网络异常，请稍后重试',
    },
  },
  assembly: {
    emptyHint: '提交任务开始分析',
    done: '完成',
    // AssemblyLine 6 站 labels (18.C3)
    steps: {
      init: '初始化',
      weight: '权重',
      mapping: '映射',
      topk: 'TopK',
      annotation: '注释',
      saving: '保存',
    },
  },
  // /result 页面 (ResultPage.vue) — 顶层页面框架
  result: {
    loading: '加载中...',
    notFound: '任务未找到',
    backHome: '返回主页',
    backToList: '← 返回任务列表',
    navbarTitlePrefix: '结果展示 - ',
    downloadZip: '下载结果.zip',
    // Graph 视图空态
    graphEmptySelectCluster: '请先选择簇',
    graphEmptyNoData: '暂无关系图数据',
    // 簇选择器 placeholder 状态(状态机)
    clusterLoading: '加载簇列表中...',
    clusterLoadFailed: '获取簇列表失败',
    clusterEmpty: '暂无簇数据',
    clusterPlaceholder: '选择簇',
    clusterLabel: 'Cluster：',
  },
  // UmapCanvas.vue — UMAP 视图状态
  umap: {
    emptyForCluster: '该 cluster 无 UMAP 数据',
    empty: '暂无UMAP数据',
    loadFailed: '获取UMAP数据失败',
    resetView: '重置视图',
  },
  // EvidenceTable.vue — Table 视图状态
  evidenceTable: {
    empty: '暂无证据表数据',
    searchGene: '基因',
    searchHomolo: '同源',
    searchCelltype: '细胞类型',
  },
  // FloatingPanel.vue — 右侧浮动面板
  floatingPanel: {
    title: '信息面板',
    expand: '展开',
    collapse: '收起',
    legend: '图例',
    legendEmpty: '暂无图例数据',
    params: '参数',
    paramsOrgan: 'Organ:',
    paramsSpecies: 'Species:',
    paramsClusterKey: 'Cluster Key:',
    paramsSubmitTime: '提交时间:',
    weights: '权重',
    bestHomolo: '基因 → 最佳同源',
    bestHomoloEmptySelect: '请先选择细胞类型',
    bestHomoloEmptyNoUpstream: '无上游基因',
    subcluster: '细分',
    subclusterPlaceholder1: '选择细胞类型1',
    subclusterPlaceholder2: '选择细胞类型2',
    subclusterGenerate: '生成细分',
    weightsLoadFailed: '获取权重数据失败',
    weightsEmpty: '暂无权重数据',
    subclusterGenerateFailed: '生成细分失败',
    subclusterSave: '保存到全局',
    subclusterSaveSuccess: '细分结果已保存至全局注释',
    subclusterSaveFailed: '保存细分结果失败',
    subclusterSaved: '已保存',
    subclusterSameType: '请选择两个不同的细胞类型',
  },
  // LoginModal.vue — 认证弹窗 (邮箱 + 验证码两步)
  login: {
    closeAria: '关闭',
    title: '登录',
    subtitle: '首次使用将自动创建账户',
    emailLabel: '邮箱',
    sendCode: '发送验证码',
    sending: '发送中...',
    step2Title: '输入验证码',
    modify: '修改',
    login: '登录',
    loggingIn: '登录中...',
    resendCountdown: '重新发送 ({{countdown}}s)',
    resend: '重新发送',
    errorBadRequest: '请求参数错误',
    errorNetwork: '网络异常，请稍后重试',
    errorInvalidEmail: '邮箱格式无效',
    successCodeSent: '验证码已发送至您的邮箱',
  },
  // utils/node-display.js — 节点 tooltip (Graph + Table 视图共用)
  nodeDisplay: {
    typeLabels: {
      gene: '基因',
      homolo: '同源',
      celltype: '细胞类型',
    },
    typeLabel: '类型',
    weightLabel: '权重',
    related: '相连',
    noRelated: '无相连节点',
    empty: '—',
  },
  // ReportPage Section (Epic 18 — 报告页组件)
  // Story 18.A3 合并命名空间：18.A2 占位 + 18.B2 ReportHeader + 18.B3 MetaInfo/WeightTable
  // + 18.B4 BestHomoloTable/SubclusterPanel/CandidateList。单源无重复。
  // === 合并说明 (2026-07-03, Story 18.A3) ===
  // 修复前：两个独立 report{} 块 + 两个 weight{} 子对象导致 key 覆盖
  // （如 report.weight.initWeight / report.weight.empty 运行时为 undefined）。
  // 现在所有 key 归入单个 report{}，顶部 Key 去重，weight 合并。
  report: {
    // --- ReportHeader / 顶层级 keys (18.B2) ---
    title: '结果 - {label}',
    clusterPlaceholder: '选择簇',
    export: '导出',
    exportUmapFull: '导出 UMAP SVG',
    exportUmapCluster: '导出 Cluster UMAP SVG',
    exportGraph: '导出 Graph SVG',
    exportTable: '导出 Table SVG',
    exportPDF: '导出整页 PDF',

    // --- Section 标题 (AC7 新增 keys) ---
    meta: {
      title: '元信息',
      organ: '组织',
      species: '物种',
      clusterKey: '簇键',
      submitTime: '提交时间',
      clusters: '簇数',
      celltypes: '细胞类型',
      downloadZip: '下载 ZIP',
    },
    overview: { title: '概览' },
    cluster: { title: '簇分析' },
    evidence: { title: '证据与基因图谱' },
    accordionExpand: '展开区域',
    accordionCollapse: '收起区域',

    // --- 共享 UMAP 图例 (impl-5/6) ---
    legend: {
      title: '细胞类型',
      clear: '清除',
      empty: '暂无细胞类型',
      tabCelltype: '细胞类型',
      tabCluster: '聚类',
    },

    // --- 模块导出错误 (impl-5) ---
    exportFailed: '导出失败，请重试。',
    exportUnavailable: '当前视图暂不可导出。',
    subcluster: {
      title: '细分优化',
      generate: '生成细分',
      save: '保存到全局',
      empty: '请选择两个细胞类型生成细分',
      saved: '已保存',
      generateFailed: '生成失败',
      saveFailed: '保存失败',
      canvasUnavailable: 'Canvas 渲染不可用',
    },

    // --- 向后兼容占位 (18.A2) ---
    section: {
      meta: { title: '元信息' },
      cluster: { title: '簇分析' },
      evidence: { title: '证据与基因图谱' },
      subcluster: { title: '细分优化' },
    },

    // --- WeightTable (18.B3) — 单一合并对象 ---
    weight: {
      title: '权重表',
      celltype: '细胞类型',
      initWeight: '初始权重',
      weight: '权重',
      empty: '暂无权重数据',
      organ: '组织：',
      species: '物种：',
      clusterKey: 'Cluster Key：',
      submitTime: '提交时间',
      clusters: '簇数',
      celltypes: '细胞类型',
      downloadZip: '下载结果.zip',
    },

    // --- BestHomoloTable (18.B4) ---
    bestHomolo: {
      title: '最佳同源',
      gene: '基因',
      homolo: '最佳同源',
      emptySelect: '请先在权重表中选择一个细胞类型',
      emptyNoData: '该细胞类型无最佳同源数据',
    },

    // --- CandidateList (18.B4) ---
    candidate: {
      side1: '细胞类型 1',
      side2: '细胞类型 2',
      title: '候选细胞类型',
      empty: '无可用候选细胞类型',
      search: '搜索细胞类型...',
    },
  },
  // CurtainDrawer.vue — AI 对话面板 (18.C1/C2)
  curtain: {
    placeholder: '向 Agent 提问...',
    send: '发送',
    ariaLabel: 'AI 对话面板',
    close: '关闭面板',
    openFullscreen: '打开全屏面板',
    sampleMessage1: '该任务包含 {n} 个 cluster，其中 cluster {c} 显示 {celltype} 特征。',
    sampleMessage2: '当前选中 cluster {c} — {celltype}，置信度 {score}。',
    newMessages: '新消息 ↓',
  },
  // AdminPage.vue — 管理员着陆页
  admin: {
    title: '管理后台',
    cardStatus: '系统状态',
    cardUsers: '用户管理',
    cardTasks: '任务管理',
    placeholder: '具体管理功能将在后续迭代中实现',
    // 返回主页复用 result.* — 不另设 key
  },
  // CitePage.vue — 独立引用页（从 Landing #cite 抽离）
  citePage: {
    title: '论文与数据来源',
    desc: '审稿中。录用后填充引用信息。',
    copy: '复制引用',
    copySuccess: '引用已复制到剪贴板',
    copyFailed: '复制引用失败',
    authorsTitle: '作者',
    institutionsTitle: '机构',
    linksTitle: '链接',
  },
  // GeneTablePage.vue — 可过滤的标记基因表（静态 CSV）
  geneTable: {
    title: '标记',
    filterSpecies: '物种',
    filterCelltype: '细胞类型',
    empty: '无匹配行',
    loading: '加载表中...',
    loadError: '加载基因表数据失败',
    copy: '复制 CSV',
    copySuccess: '表格已复制为 CSV',
    copyFailed: '复制表格失败',
    copyEmpty: '没有可复制的行',
    column: {
      species: '物种',
      celltype: '细胞类型',
      coreGenes: 'Core 基因',
      broadGenes: 'Broad 基因',
      narrowGenes: 'Narrow 基因',
      uniqueGenes: 'Unique 基因',
      coreGenesHint: '跨物种最保守的标记基因：在该细胞类型中覆盖物种数最多（达到最大物种覆盖度）。',
      broadGenesHint: '跨物种较保守的标记基因：覆盖较多物种，但未达到最大覆盖度。',
      narrowGenesHint: '覆盖度较低的标记基因：仅在少数物种中作为该细胞类型的标记出现（通常 2–3 个）。',
      uniqueGenesHint: '物种特有的标记基因：仅在单一物种中作为该细胞类型的标记出现。',
      evidence: '证据',
      coreMarkerOccurrence: 'Core 标记出现次数',
      broadMarkerOccurrence: 'Broad 标记出现次数',
      narrowMarkerOccurrence: 'Narrow 标记出现次数',
      uniqueMarkerOccurrence: 'Unique 标记出现次数',
      coreUniqueGene: 'Core 唯一基因数',
      broadUniqueGene: 'Broad 唯一基因数',
      narrowUniqueGene: 'Narrow 唯一基因数',
      uniqueUniqueGene: 'Unique 唯一基因数',
      totalMarkerOccurrence: '总标记出现次数',
      totalUniqueGene: '总唯一基因数',
    },
  },
}
