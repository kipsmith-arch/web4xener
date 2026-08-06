/**
 * English (en-US) locale messages
 *
 * Spec 1A (NavHeader pilot) + spec 1B-1 (/try page batch migration) +
 * spec 1B-2 (/result page batch migration) + spec 1C (LoginModal +
 * node-display + AdminPage).
 *
 * Conventions:
 *   - Title Case for buttons/labels ("Submit Task").
 *   - Sentence case for status hints ("Loading...").
 *   - `common.*` for terms shared across multiple namespaces
 *     (e.g. visibility labels) — single source of truth.
 */
export default {
  common: {
    language: 'Language',
    private: 'Private',
    public: 'Public',
    submit: 'Submit',
    cancel: 'Cancel',
    confirm: 'Confirm',
    loading: 'Loading...',
  },
  nav: {
    back: 'Back',
    logout: 'Logout',
    login: 'Login',
    goHome: 'Go to homepage',
    home: 'Home',
    try: 'Workspace',
    cite: 'Cite',
    geneTable: 'Marker',
    menu: 'Menu',
    closeMenu: 'Close menu',
  },
  task: {
    // List / sidebar
    list: {
      submitNew: 'Submit New Task',
      empty: 'No tasks',
      loading: 'Loading...',
      toggle: 'Open task list',
      close: 'Close task list',
    },
    // Form (TaskForm.vue)
    form: {
      title: 'Submit New Task',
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
      visibilityLabel: 'Visibility:',
      cancel: 'Cancel',
      submit: 'Submit Task',
      publicHint: 'Tasks submitted while not logged in are public and can be submitted without signing in.',
      // Validation rules
      organRequired: 'Please select organ type',
      speciesRequired: 'Please select at least one reference species',
      labelRequired: 'Please enter task label',
      labelEmpty: 'Please enter a task label',
      labelValidateFailed: 'Failed to validate label',
      // Confirm dialog (private → public)
      // Semantics: `confirmQuestion` is the user-facing yes/no question
      // shown in the dialog body; `confirmStatement` is the explanatory
      // title above it. These names track the *role* of each string,
      // not the original Chinese word order, so future readers know
      // which slot each one fills in ElMessageBox.confirm(body, title).
      confirmQuestion: 'Switch to public?',
      confirmStatement: 'This task will be visible to everyone',
      confirmOk: 'Confirm',
      confirmCancel: 'Cancel',
    },
    // Detail (TaskDetail.vue)
    detail: {
      title: 'Task Details',
      empty: 'No task selected',
      labelLabel: 'Label',
      submitTimeLabel: 'Submitted At',
      organLabel: 'Organ',
      speciesLabel: 'Species',
      browseButton: 'Browse Results',
      downloadResult: 'Download xener_result',
      visibilityLabel: 'Visibility:',
    },
    // Status messages (success / error)
    status: {
      submitted: 'Task submitted successfully',
      purged: 'Old tasks have been automatically cleaned up, new task submitted successfully',
    },
    error: {
      loadTaskList: 'Failed to load task list. Please try again later.',
      loadConfig: 'Failed to load config options',
      quotaExceeded: 'You have reached the task limit (10). Please delete some tasks before submitting a new one.',
      submitGeneric: 'Failed to submit task',
      uploadH5adMissing: 'Please upload h5ad file',
      uploadFastaMissing: 'Please upload fasta file',
      authRequired: 'Please log in first',
      noPermission: 'You do not have permission for this action',
      taskNotFound: 'Task not found',
      badRequest: 'Invalid request parameters',
      networkError: 'Network error, please try again later',
    },
  },
  assembly: {
    emptyHint: 'Submit a task to start analysis',
    done: 'Done',
    // AssemblyLine 6 station labels (18.C3)
    steps: {
      init: 'Init',
      weight: 'Weight',
      mapping: 'Mapping',
      topk: 'TopK',
      annotation: 'Annotation',
      saving: 'Saving',
    },
  },
  // /result page (ResultPage.vue) — top-level page chrome
  result: {
    loading: 'Loading...',
    notFound: 'Task not found',
    backHome: 'Back to Home',
    backToList: '← Back to Task List',
    navbarTitlePrefix: 'Results - ',
    downloadZip: 'Download Results.zip',
    // Graph view empty states
    graphEmptySelectCluster: 'Please select a cluster first',
    graphEmptyNoData: 'No relationship graph data',
    // Cluster selector placeholder states (state machine)
    clusterLoading: 'Loading clusters...',
    clusterLoadFailed: 'Failed to load clusters',
    clusterEmpty: 'No cluster data',
    clusterPlaceholder: 'Select a cluster',
    clusterLabel: 'Cluster:',
  },
  // UmapCanvas.vue — UMAP view states
  umap: {
    emptyForCluster: 'No UMAP data for this cluster',
    empty: 'No UMAP data',
    loadFailed: 'Failed to load UMAP data',
    resetView: 'Reset View',
  },
  // EvidenceTable.vue — Table view states
  evidenceTable: {
    empty: 'No evidence table data',
    searchGene: 'Gene',
    searchHomolo: 'Homolo',
    searchCelltype: 'Celltype',
  },
  // FloatingPanel.vue — right-side floating panel
  floatingPanel: {
    title: 'Info Panel',
    expand: 'Expand',
    collapse: 'Collapse',
    legend: 'Legend',
    legendEmpty: 'No legend data',
    params: 'Parameters',
    paramsOrgan: 'Organ:',
    paramsSpecies: 'Species:',
    paramsClusterKey: 'Cluster Key:',
    paramsSubmitTime: 'Submit Time:',
    weights: 'Weights',
    bestHomolo: 'Gene → Best Homolo',
    bestHomoloEmptySelect: 'Please select a cell type first',
    bestHomoloEmptyNoUpstream: 'No upstream genes',
    subcluster: 'Subcluster',
    subclusterPlaceholder1: 'Select cell type 1',
    subclusterPlaceholder2: 'Select cell type 2',
    subclusterGenerate: 'Generate Subcluster',
    weightsLoadFailed: 'Failed to load weight data',
    weightsEmpty: 'No weight data available',
    subclusterGenerateFailed: 'Failed to generate subcluster',
    subclusterSave: 'Save to Global',
    subclusterSaveSuccess: 'Refine result saved to global annotation',
    subclusterSaveFailed: 'Failed to save refine result',
    subclusterSaved: 'Saved',
    subclusterSameType: 'Please select two different cell types',
  },
  // LoginModal.vue — auth modal (email + verification code flow)
  login: {
    closeAria: 'Close',
    title: 'Login',
    subtitle: 'First-time users will be registered automatically.',
    emailLabel: 'Email',
    sendCode: 'Send Code',
    sending: 'Sending...',
    step2Title: 'Enter Verification Code',
    modify: 'Modify',
    login: 'Login',
    loggingIn: 'Logging in...',
    resendCountdown: 'Resend ({{countdown}}s)',
    resend: 'Resend',
    errorBadRequest: 'Invalid request parameters',
    errorNetwork: 'Network error, please try again later',
    errorInvalidEmail: 'Invalid email format',
    successCodeSent: 'Verification code has been sent to your email',
  },
  // utils/node-display.js — node tooltip (Graph + Table views share)
  nodeDisplay: {
    typeLabels: {
      gene: 'Gene',
      homolo: 'Homolo',
      celltype: 'Cell Type',
    },
    typeLabel: 'Type',
    weightLabel: 'Weight',
    related: 'Related',
    noRelated: 'No related nodes',
    empty: '—',
  },
  // ReportPage Section (Epic 18 — report page components)
  // Merged namespace: 18.A2 placeholders + 18.B2 ReportHeader + 18.B3 MetaInfo/WeightTable
  // + 18.B4 BestHomoloTable/SubclusterPanel/CandidateList. Single source — no duplicates.
  // === Explanation of merge (2026-07-03, Story 18.A3) ===
  // Before: two separate `report{}` blocks + two `weight{}` sub-objects caused key
  // overwriting (e.g. `report.weight.initWeight` / `report.weight.empty` were undefined
  // at runtime). Now all keys live in ONE `report{}` object with deduplicated top-level
  // keys and a single merged `report.weight{}`.
  report: {
    // --- ReportHeader / top-level keys (18.B2) ---
    title: 'Results - {label}',
    clusterPlaceholder: 'Select cluster',
    export: 'Export',
    exportUmapFull: 'Export UMAP SVG',
    exportUmapCluster: 'Export Cluster UMAP SVG',
    exportGraph: 'Export Graph SVG',
    exportTable: 'Export Table SVG',
    exportPDF: 'Export Full PDF',

    // --- Section heading titles (AC7 new keys) ---
    meta: {
      title: 'Meta Information',
      organ: 'Organ',
      species: 'Species',
      clusterKey: 'Cluster Key',
      submitTime: 'Submit Time',
      clusters: 'Clusters',
      celltypes: 'Cell Types',
      downloadZip: 'Download ZIP',
    },
    overview: { title: 'Overview' },
    cluster: { title: 'Cluster Analysis' },
    evidence: { title: 'Evidence & Gene Graph' },
    accordionExpand: 'Expand section',
    accordionCollapse: 'Collapse section',

    // --- Shared UMAP legend (impl-5/6) ---
    legend: {
      title: 'Cell Types',
      clear: 'Clear',
      empty: 'No cell types',
      tabCelltype: 'Celltype',
      tabCluster: 'Cluster',
    },

    // --- Per-module export error states (impl-5) ---
    exportFailed: 'Export failed. Please try again.',
    exportUnavailable: 'Export is not available for this view yet.',
    subcluster: {
      title: 'Subcluster Refinement',
      generate: 'Generate Subcluster',
      save: 'Save to Global',
      empty: 'Select two cell types to generate subcluster',
      saved: 'Saved',
      generateFailed: 'Generation failed',
      saveFailed: 'Save failed',
      canvasUnavailable: 'Canvas rendering unavailable',
    },

    // --- Backward-compat section placeholders (from 18.A2) ---
    section: {
      meta: { title: 'Meta Information' },
      cluster: { title: 'Cluster Analysis' },
      evidence: { title: 'Evidence & Gene Graph' },
      subcluster: { title: 'Subcluster Refinement' },
    },

    // --- WeightTable (18.B3) — single merged object ---
    weight: {
      title: 'Weight Table',
      celltype: 'Cell Type',
      initWeight: 'Init Weight',
      weight: 'Weight',
      empty: 'No weight data available',
      organ: 'Organ:',
      species: 'Species:',
      clusterKey: 'Cluster Key:',
      submitTime: 'Submitted At',
      clusters: 'Clusters',
      celltypes: 'Cell Types',
      downloadZip: 'Download Results.zip',
    },

    // --- BestHomoloTable (18.B4) ---
    bestHomolo: {
      title: 'Best Homolog',
      gene: 'Gene',
      homolo: 'Best Homolog',
      emptySelect: 'Click a cell type in the weight table first',
      emptyNoData: 'No best homolog data for this cell type',
    },

    // --- CandidateList (18.B4) ---
    candidate: {
      side1: 'Cell Type 1',
      side2: 'Cell Type 2',
      title: 'Candidate Cell Types',
      empty: 'No candidate cell types available',
      search: 'Search cell types...',
    },
  },
  // CurtainDrawer.vue — AI Chat Panel (18.C1/C2)
  curtain: {
    placeholder: 'Ask Agent...',
    send: 'Send',
    ariaLabel: 'AI Chat Panel',
    close: 'Close panel',
    openFullscreen: 'Open fullscreen panel',
    sampleMessage1: 'This task contains {n} clusters, where cluster {c} shows {celltype} features.',
    sampleMessage2: 'Currently selected cluster {c} — {celltype}, confidence {score}.',
    newMessages: 'New messages ↓',
  },
  // AdminPage.vue — admin landing
  admin: {
    title: 'Admin Panel',
    cardStatus: 'System Status',
    cardUsers: 'User Management',
    cardTasks: 'Task Management',
    placeholder: 'Specific admin features will be implemented in upcoming iterations',
    // backHome is reused from result.* — no separate key
  },
  // CitePage.vue — standalone citation page (extracted from Landing #cite)
  citePage: {
    title: 'Paper & Source',
    desc: 'Under review. Citation block will be filled in on acceptance.',
    copy: 'Copy Citation',
    copySuccess: 'Citation copied to clipboard',
    copyFailed: 'Failed to copy citation',
    authorsTitle: 'Authors',
    institutionsTitle: 'Institutions',
    linksTitle: 'Links',
  },
  // GeneTablePage.vue — filterable marker-gene table (static CSV)
  geneTable: {
    title: 'Marker',
    filterSpecies: 'Species',
    filterCelltype: 'Cell Type',
    empty: 'No matching rows',
    loading: 'Loading table...',
    loadError: 'Failed to load gene table data',
    copy: 'Copy CSV',
    copySuccess: 'Table copied as CSV',
    copyFailed: 'Failed to copy table',
    copyEmpty: 'No rows to copy',
    column: {
      species: 'Species',
      celltype: 'Cell Type',
      coreGenes: 'Core Genes',
      broadGenes: 'Broad Genes',
      narrowGenes: 'Narrow Genes',
      uniqueGenes: 'Unique Genes',
      coreGenesHint: 'Most conserved markers: cover the most species for this cell type (reach maximum observed species coverage).',
      broadGenesHint: 'Broadly conserved markers: cover many species but below the maximum.',
      narrowGenesHint: 'Markers with low coverage: found as markers for this cell type in only a few species (typically 2–3).',
      uniqueGenesHint: 'Species-specific markers: found as markers for this cell type in a single species.',
      evidence: 'Evidence',
      coreMarkerOccurrence: 'Core Marker Occurrence',
      broadMarkerOccurrence: 'Broad Marker Occurrence',
      narrowMarkerOccurrence: 'Narrow Marker Occurrence',
      uniqueMarkerOccurrence: 'Unique Marker Occurrence',
      coreUniqueGene: 'Core Unique Genes',
      broadUniqueGene: 'Broad Unique Genes',
      narrowUniqueGene: 'Narrow Unique Genes',
      uniqueUniqueGene: 'Unique Unique Genes',
      totalMarkerOccurrence: 'Total Marker Occurrence',
      totalUniqueGene: 'Total Unique Genes',
    },
  },
}
