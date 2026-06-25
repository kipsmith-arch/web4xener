---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8, 9]
lastStep: 9
status: 'updated'
updatedAt: '2026-06-25'
revisionNote: '根据代码实际实现全量重写，删除旧验收标准，仅记录当前状态和待办；2026-06-25补充Epic 16/17，对齐sprint-status reconciliation'
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
  - name: prd.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\prd.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
implementationAuditDate: '2026-06-24'
implementationAuditMethod: '全量代码扫描 (backend/ + frontend/src/)'
---

# Xener生信算法Web应用 - Epic Breakdown

## Overview

本文档记录各Epic的实现状态。已完成Epic仅保留实现摘要和关键文件引用；未完成Epic保留详细待办。

## Epic Summary

| Epic | 状态 | 说明 |
|------|------|------|
| 1: 项目基础设施 | ✅ DONE | 项目结构、依赖、配置模块 |
| 2: 任务提交与工作区管理 | ✅ DONE | 文件上传（简单+分片）、参数配置、工作区创建 |
| 3: 任务队列管理 | ✅ DONE | FIFO队列、状态跟踪、超时处理 |
| 4: 注释流程实现 | ✅ DONE | 7步注释pipeline |
| 5: 细分流程实现 | ✅ DONE | 簇细分+save-to-global |
| 6: 结果展示与下载 | ✅ DONE | UMAP/Graph/Table可视化+文件下载 |
| 7: 系统启动与队列重建 | ✅ DONE | PG+YAML双写、启动迁移 |
| 8: 前端可视化组件库 | ✅ DONE | Canvas UMAP、D3 Graph、EvidenceTable |
| 9: 实时状态推送 | ✅ DONE | WebSocket + HTTP轮询降级 |
| 10: 配置管理集中化 | ✅ DONE | pydantic-settings单例 |
| 11: 图谱API封装模块 | ✅ DONE | 5个KG端点+限流+并发控制 |
| 12: 用户系统 | ✅ DONE | 14 stories全部ACs满足；管理员后台为占位壳(scope gap→需future epic) |
| 13: 技术债修复 | ✅ DONE | 4 stories全部ACs满足；配额原子性等follow-up需新story |
| 14: UI v2 全面重构 | ✅ DONE | 三栏布局+路由+新组件 |
| 15: 技术债整理与代码质量加固 | ⚠️ PARTIAL | 15-5 pending(CI文件不存在), 其余8 stories done |
| 16: Epic 14 遗留Bug修复 | ✅ DONE | 16-1 done (AC4废弃,bugfixes已实现) |
| 17: 细分功能增强 | 🔄 IN-PROGRESS | save-to-global已完成，retrospective未做 |

---

## Epic 1: 项目基础设施 ✅ DONE

**实现摘要：** 项目使用 FastAPI + Vue 3 + Element Plus 技术栈。后端入口 `backend/main.py`，前端入口 `frontend/src/main.js`。配置通过 `backend/core/config.py`（pydantic-settings 单例，唯一 `load_dotenv()` 调用点）。`_resolve_path()` 对非空相对路径强制 `sys.exit(1)`。

**关键文件：** `backend/core/config.py`, `backend/main.py`, `frontend/package.json`, `backend/requirements.txt`

---

## Epic 2: 任务提交与工作区管理 ✅ DONE

**实现摘要：**

- **文件上传** — 支持简单上传（`/api/upload`）和分片上传（`/api/upload/chunk` + `/merge`），5MB分片，支持断点续传（`/api/upload/status`）、MD5完整性校验、上传前验证（`/api/upload/validate`）、旧会话清理（`/api/upload/cleanup-old`）。前端 `FileUpload.vue` 支持拖拽+类型/大小验证。
- **参数配置** — `TaskForm.vue` 包含 organ/species 下拉（从 `/api/config/options` 动态获取）、cluster key 输入、label 异步唯一性校验（`/api/config/validate-label`）、visibility toggle。
- **工作区创建** — PG+YAML 双写策略。`task_service.create_task()` 验证 label → 复制文件 → 写 YAML → 入队 → 创建 PG 记录。YAML 仅在引擎执行前临时生成，PG 为主要数据源。

**关键文件：** `frontend/src/components/FileUpload.vue`, `frontend/src/components/task/TaskForm.vue`, `backend/api/routes/files.py`, `backend/services/file_handler.py`, `backend/services/task_service.py`, `backend/api/routes/config.py`

**规格差异：** 原规格无上传前验证、断点续传状态查询、旧会话清理端点。

---

## Epic 3: 任务队列管理 ✅ DONE

**实现摘要：**

- **FIFO队列** — `TaskQueue` 基于 `collections.deque` + `RLock`，`maxlen` 限制容量。`TaskRunner` 单线程执行（一次一个任务），使用 `multiprocessing.Process` 子进程隔离。
- **状态跟踪** — TaskRunner 每 1s 检查 YAML 状态变更并广播 WebSocket。`GET /api/tasks/{id}/status` 返回步骤+进度。子进程完成后同步最终状态到 PG 并清除 Redis 缓存。
- **超时处理** — 每 60s 检查执行时间，超时先设 `Event` 优雅退出，再 `terminate()` 强制终止。状态更新为 `timeout`。支持 `cancel_task()`。

**关键文件：** `backend/services/scheduler/task_queue.py`, `backend/services/scheduler/task_runner.py`

---

## Epic 4: 注释流程实现 ✅ DONE

**实现摘要：** `AnnotationWorkflow` 实现 7 步流程，每步幂等（跳过已存在输出），每步完成后写 YAML 用于崩溃恢复。步骤：`init_task()` → `get_markers()` → `get_gene_weight()` → `mapping()` → `get_topk_gene()` → `cell_annotation()` → `save_results()`。使用子进程执行，支持取消。

**关键文件：** `backend/services/annotation_workflow.py`

---

## Epic 5: 细分流程实现 ✅ DONE

**实现摘要：**

- `refine_single_cluster()` — 读取 h5ad + gene_homolo_weight，注入 cluster_key（修复缺失列），调用 xener 引擎细分，保存 refine CSV + GEXF 图谱。
- `get_refine_results()` — 列出所有 refine 输出文件。
- `save_refine_to_global()` — 细分结果合并回 xener_result.zip（UMAP 坐标匹配 + 原子文件写入 tmp+rename + 任务级锁防并发）。
- 前端 FloatingPanel subcluster section — 两个 celltype 选择 + 生成 + Canvas 预览 + save-to-global。

**关键文件：** `backend/services/refine_service.py`, `backend/api/routes/refine.py`, `frontend/src/components/result/FloatingPanel.vue`

**规格差异：** 原规格无 save-to-global 功能和 GEXF 图谱输出。

---

## Epic 6: 结果展示与下载 ✅ DONE

**实现摘要：**

- **任务参数** — TaskDetail.vue + FloatingPanel parameters section
- **UMAP可视化** — UmapCanvas.vue (Canvas + D3.js)，支持缩放/平移(d3-zoom)、quadtree悬停tooltip、可交互图例、140x90 minimap、DPR感知、PNG导出、controlled/self-managed两种highlight模式
- **簇高亮** — filterCluster prop 过滤 + 图例点击高亮
- **权重表格** — FloatingPanel weights section (el-table，排序+条形可视化+行点击触发展开)
- **关系图** — GeneCelltypeGraph.vue (D3 force-directed, GEXF解析, 3状态交互: celltype-only → 上游展开 → 路径高亮)
- **文件下载** — `/download/xener-result` + `/download/refine-result`，路径遍历防护+symlink解析+文件大小验证
- **权限检查** — 所有结果端点使用 `require_result_access()` (YAML-only视为public, private需owner/admin)

**关键文件：** `frontend/src/components/result/UmapCanvas.vue`, `frontend/src/components/GeneCelltypeGraph.vue`, `frontend/src/components/result/FloatingPanel.vue`, `backend/api/routes/results.py`, `backend/middleware/auth.py: require_result_access()`

**规格差异：** UMAP使用Canvas+D3.js（非Plotly.js）。FloatingPanel 5个面板（原4个，新增Best Homolo）。

---

## Epic 7: 系统启动与队列重建 ✅ DONE

**实现摘要：**

- `migrate_yaml_tasks_to_db()` — 启动时自动扫描 `data_info.yaml`，幂等插入 PG（以 label 为唯一键去重）。
- `TaskRunner` 启动 — 从 PG 查询 status IN ('queued', 'running') 的任务，验证工作区存在后加入队列。
- 任务创建仅写 PG + 临时 YAML，不再持久化 YAML。

**关键文件：** `backend/core/database.py`, `backend/services/scheduler/task_runner.py`

---

## Epic 8: 前端可视化组件库 ✅ DONE

**实现摘要：**

- **UmapCanvas.vue** — Canvas + D3.js 渲染（替代 Plotly.js），d3-zoom 缩放/平移，quadtree 悬停，minimap，图例交互，PNG导出，DPR感知
- **GeneCelltypeGraph.vue** — D3 force-directed graph，3状态交互模型(celltype-only/upstream-expand/path-highlight)，GEXF XML解析，SVG下载
- **EvidenceTable.vue** — 三列(gene/homolo/celltype) SVG布局，barycenter交叉减少排序，三种高亮模式，列内drag-to-reorder
- 共享模块 — `node-display.js`(统一节点颜色/半径/tooltip)、`compute-table-highlight.js`(高亮计算+barycenter排序)、`compute-best-homolo.js`(GEXF边数据最佳同源)、`parse-gene-graph-xml.js`(GEXF→JSON)

**关键文件：** `frontend/src/components/result/UmapCanvas.vue`, `frontend/src/components/GeneCelltypeGraph.vue`, `frontend/src/components/result/EvidenceTable.vue`, `frontend/src/utils/`

---

## Epic 9: 实时状态推送 ✅ DONE

**实现摘要：** WebSocket端点 `/ws/status`，连接管理器 `task_id → Set[WebSocket]`，subscribe/unsubscribe消息。前端 `websocketService.js` 自动重连(3次，递增延迟) + HTTP轮询降级(5s)。终端状态自动断连。TaskRunner每1s检查YAML变更并广播。

**关键文件：** `backend/api/routes/websocket.py`, `backend/services/websocket_manager.py`, `frontend/src/services/websocketService.js`

---

## Epic 10: 配置管理集中化 ✅ DONE

**实现摘要：** `backend/core/config.py` 使用 pydantic-settings 管理，唯一 `load_dotenv()` 调用点，导出全局 `settings` 实例。所有模块通过 `from backend.core.config import settings` 访问。前端 ESLint `no-restricted-imports` 规则防止裸 axios。前端 `apiClient` 集中在 `frontend/src/api/client.js`（Authorization拦截器）。

**关键文件：** `backend/core/config.py`, `frontend/src/api/client.js`

---

## Epic 11: 图谱API封装模块 ✅ DONE

**实现摘要：**

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/kg/genecount/{celltype}` | GET | 细胞类型的基因计数 |
| `/api/kg/celltypecount/{gene}` | GET | 基因的细胞类型计数 |
| `/api/kg/gene2celltype` | POST | 基因-细胞类型关联矩阵(CSR) |
| `/api/kg/celltype2celltype` | POST | 细胞类型关系矩阵(CSR) |
| `/api/kg/species-organ-cell` | GET | 物种-器官-细胞层级数据 |

限流：`_DevModeAwareLimiter`(slowapi, DEV_MODE跳过) + `asyncio.Semaphore`(per-IP并发, 默认10)。超时中间件返回504。429响应含Retry-After头。

**关键文件：** `backend/api/routes/kg.py`, `backend/middleware/rate_limit.py`, `backend/middleware/timeout.py`

**规格差异：** gene2celltype 和 celltype2celltype 为 POST（非 GET），因请求体参数复杂。

---

## Epic 12: 用户系统 ✅ DONE

**已完成功能：**

### 后端认证
- 邮箱验证码鉴权 — `POST /api/auth/send-code`（6位数字，Redis TTL 600s，GETDEL原子验证，60s频率限制，DEV_MODE固定"000000"）
- 登录/登出 — `POST /api/auth/login`（普通用户验证码，管理员bcrypt异步比对），`POST /api/auth/logout`（JWT SHA256哈希入Redis黑名单）
- JWT — 7天过期，HS256，`Authorization: Bearer`，Redis不可用时跳过黑名单检查(1s超时+日志警告)
- 认证中间件 — `get_current_user()`(可选JWT，返回Optional[User])，`require_auth()`(401)，`require_owner()`(404/401/403)，`require_result_access()`(YAML-only视为public)

### 任务-用户关联
- visibility字段 — public/private，PATCH `/api/tasks/{id}/visibility`（owner/admin可操作）
- 配额管理 — 每用户10任务上限，公共超限删最旧，个人超限返回400
- 过期清理 — `CleanupService` 每小时扫描，private任务7天过期(soft-delete: purged_at)，3天+1天邮件警告(Redis去重)，批量处理1000/批次
- 任务列表过滤 — `GET /api/tasks`：匿名仅public，登录public+自己的private，admin全部+owner_email。Redis缓存60s TTL。

### 前端
- LoginModal.vue — 两步登录(邮箱→验证码)，60s倒计时，6位码自动聚焦+粘贴，Escape关闭
- useAuth.js — 模块级ref()单例，login/logout/checkAuth/clearCachedTasks
- LeftSidebar.vue — 任务列表(状态点+visibility标签)，排序(public先)
- TaskForm.vue — visibility toggle(默认private)，private→public确认弹窗，匿名提示
- TaskDetail.vue — 信息展示+状态+进度+浏览+下载+visibility toggle(owner)

### PG+YAML双写
- Task ORM模型 — label(unique), user_id(FK), visibility, organ, model_species(JSON), cluster_key, status, error_msg, submit_time, purged_at
- 迁移 — `migrate_yaml_tasks_to_db()` 启动时自动执行，幂等

**关键文件：** `backend/api/routes/auth.py`, `backend/middleware/auth.py`, `backend/services/user_service.py`, `backend/services/task_service.py`, `backend/services/cleanup_service.py`, `frontend/src/components/LoginModal.vue`, `frontend/src/composables/useAuth.js`

### ✅ Story 12.8: 管理员后台 — done (ACs满足)

**注意：** AC2刻意scope为"预留的功能区域"，占位壳符合story设计。管理员后台的真实功能（系统监控、用户管理、任务管理）属于 **scope gap**，需在未来新Epic中添加stories。管理员认证完整（ADMIN_EMAILS + bcrypt），路由守卫已实现。

### 死代码（需单独追踪，不在任何story scope中）

- `backend/models/verification_code.py` — VerificationCode ORM 模型已定义但从未使用（验证码存Redis）
- `frontend/src/components/common/LanguageSwitcher.vue` — 已实现但未在UI中渲染（English-only决策）
- `frontend/src/api/tasks.js: deleteTask()` — 定义但后端无DELETE端点

---

## Epic 13: 技术债修复 ✅ DONE

### ✅ Story 13.1: 测试修复 — 已完成

测试套件已大幅更新。当前35+测试文件覆盖 auth、task、result、refine、KG、cleanup、middleware、rate-limit、visibility等。集成测试6个文件（需真实PG+Redis），API测试9个文件，k6 NFR负载测试1个。

### ✅ Story 13.2: Code Review Deferred Items — done

**ACs全部满足：** IntegrityError兜底(Ac1)、datetime类型修复(Ac2)、YAML原子写入(Ac3)、全量测试通过(Ac4)、内部捕获(Ac5)。

**Follow-up（超出13-2 scope）：** 配额检查的`create_task`先查后插仍非完全原子（需INSERT ... ON CONFLICT或SELECT FOR UPDATE），`submit_time`被yaml.safe_load解析为datetime时迁移脚本静默丢数据。这些应作为新story追踪。

### ✅ Story 13.3: 异步模式不一致 — done

**ACs全部满足：** asyncio.run→run_coroutine_threadsafe(Ac1)、broadcast在锁内(Ac2)、提取_read_task_status_from_yaml消重(Ac3)、测试通过(Ac4)。

**Follow-up（超出13-3 scope）：** `_broadcast_final_status`可能存在新变体的锁外访问；`get_task_status`同步/异步虽已提取共享私有方法但仍有约10行重复。这些应作为新story追踪。

### ✅ Story 13.4: 集成测试 — 已完成

**关键文件：** `backend/tests/integration/` (6文件), `backend/tests/api/` (9文件), `backend/tests/nfr/performance.k6.js`

---

## Epic 14: UI v2 全面重构 ✅ DONE

**实现摘要：**

- **路由系统** — `/` Landing, `/try` LabDashboard, `/result/:taskId` ResultPage, `/admin` AdminPage。Landing无NavHeader，ResultPage无NavHeader，AdminPage需admin guard。
- **三栏布局** — LabDashboard: LeftSidebar(任务列表) / Center(AssemblyLine+UMAP) / RightSidebar(TaskForm/TaskDetail)
- **TaskForm** — 从TaskSubmitModal迁移，含文件上传+参数+visibility toggle
- **TaskDetail** — 任务信息+状态+进度+浏览按钮+下载+visibility toggle
- **AssemblyLine** — 7工位流水线可视化(Init→Markers→Weight→Mapping→TopK→Annotation→Saving)，running/finished/pending状态，compact模式
- **ResultPage** — 独立结果页，ViewSwitcher切换UMAP/Graph/Table，cluster选择器联动，共享highlight状态，共享d3.schemeCategory10色图
- **GeneCelltypeGraph** — 3状态交互(celltype-only/upstream-expand/path-highlight)，GEXF解析
- **EvidenceTable** — 三列SVG布局，barycenter排序，3种高亮模式
- **FloatingPanel** — 5面板(图例/参数/权重/Best Homolo/细分)，可拖拽
- **旧组件已迁移清理** — TaskSubmitModal→TaskForm, ResultDisplayModal→ResultPage+子组件, UmapViewer→UmapCanvas, App.vue简化为路由容器

**关键文件：** `frontend/src/router/index.js`, `frontend/src/views/LabDashboard.vue`, `frontend/src/views/ResultPage.vue`, `frontend/src/views/Landing.vue`, `frontend/src/components/layout/`, `frontend/src/components/task/`, `frontend/src/components/result/`, `frontend/src/components/common/`

**规格差异：** 原规格 `/` → LabDashboard，实际 `/` → Landing（新增落地页），LabDashboard移至 `/try`。

---

## Epic 15: 技术债整理与代码质量加固 ⚠️ PARTIAL

### ✅ Story 15.1: 格式化函数重复 — done

LeftSidebar.vue本地formatTime已删除，改用import from format.js。FloatingPanel.vue ALLOWED_SPECIES/formatSpecies/allowedLower已删除（formatSpecies移至format.js import）。

### ✅ Story 15.2: API 模块 Lint 检查 — done

`apiClient` 已提取到 `frontend/src/api/client.js`。所有API模块使用apiClient。ESLint `no-restricted-imports` 已添加（warn级别）。auth.js 的 sendCode/login 仍用裸axios（pre-token端点，有eslint-disable注释）。

### ✅ Story 15.3: Playwright 坑点文档化 — done

docs/e2e-test-pitfalls.md (198行) 已包含全部3类坑点。5个文档修复patch已应用。

### ✅ Story 15.4: WebKit 隔离讨论 — done

决策：Option B — WebKit仅本地跑，CI排除。playwright.config.ts已修改（CI=true时排除WebKit）。

### ⏳ Story 15.5: CI/CD Pipeline 验证 — ready-for-dev

**问题：** Story声称reviewed并fixed了`.github/workflows/test.yml`，但该文件**在repo中不存在**。AGENTS.md明确"No GitHub Actions"。需重新实现。

### ✅ Story 15.6: UMAP 过滤闪烁优化 — done

UmapCanvas.vue新增clearCanvas()+resetZoom()+requestAnimationFrame时序优化。23个新单测通过。

### ✅ Story 15.7: 死代码清理验证 — done

FloatingPanel.vue ALLOWED_SPECIES/formatSpecies/allowedLower已删除；LabDashboard.vue viewResult+7个死imports已清理；21个守卫测试通过。

**超出scope的遗留死代码**（不在15-7 AC中，需单独追踪）：
- `backend/models/verification_code.py` — 未使用的ORM模型（15行）
- `frontend/src/api/tasks.js: deleteTask()` — 无后端端点

### ✅ Story 15.8: Epic 13 行动项收尾 — done

2个.tmp孤儿已删除；4个mock工厂已修复；CI scope已恢复全量；守卫测试已创建。

### ✅ Story 15.9: Results API 权限检查 — done

---

## Epic 16: Epic 14 遗留Bug修复 ✅ DONE

**目标：** 修复Epic 14结果页调查发现的bug（FloatingPanel拖拽/权重和Table/Graph视图）

**需求来源：** `bmad-investigate epic14-results-page-bugs-investigation.md`

### ✅ Story 16.1: Epic14 Results Page Bugfix — done

**实现摘要：** 修复4个独立bug — FloatingPanel拖拽镜像(panelX→panelRightOffset)、权重API改用getCelltypeWeight+init_weight字段、Table视图XML解析(parseGeneGraphXml)+immediate watcher、Graph视图GeneCelltypeGraph wire-in。655 tests passed, lint+build clean。

**注：** AC4（sprint-status真相修复）已废弃——基于错误的"phantom done"诊断，2026-06-25 reconciliation确认14-7/14-8代码完成。

---

## Epic 17: 细分功能增强 🔄 IN-PROGRESS

**目标：** 增强细分流程，新增"细分结果写回全局注释"功能

**需求来源：** 用户对话

### ✅ Story 17.1: 细分结果保存至全局注释 — done

**实现摘要：** FloatingPanel细分面板增加save-to-global按钮，细分结果合并回xener_result.zip（UMAP坐标匹配+任务级锁+原子写入tmp+rename）。code review完成，16 patches applied。

**关键文件：** `frontend/src/components/result/FloatingPanel.vue`, `backend/services/refine_service.py`, `backend/api/routes/refine.py`

### Retrospective: optional

---

## 未在Epic中记录的已实现功能

以下功能已在代码中实现，但未出现在任何Epic/Story中：

1. **Landing Page** (`/` 路由) — 全屏营销首页，Hero + 功能示意 + 图数据库展示 + 功能卡片 + 使用流程 + 引用
2. **Public File Download** (`GET /api/public/download`) — 从 PUBLIC_FILE_DIR 下载文件，路径遍历防护+隐藏文件拒绝
3. **Dev Mode** (`DEV_MODE` 环境变量) — 跳过限流、固定验证码"000000"、跳过邮件发送
4. **Engine Init Status** (`/api/init/status`, `/api/init/organs`, `/api/init/species`) — 引擎初始化状态检查
5. **Upload Validation** (`POST /api/upload/validate`) — 上传前文件验证
6. **Upload Status** (`GET /api/upload/status`) — 断点续传状态查询
7. **Old Upload Cleanup** (`POST /api/upload/cleanup-old`) — 自动清理24h旧上传会话
8. **AssemblyLine Pipeline Visualization** — 7工位流水线进度可视化，running/finished/pending状态+compact模式
9. **EvidenceTable** — 三列(gene/homolo/celltype) SVG分层可视化，barycenter交叉减少，3种高亮模式
10. **Best Homolog Computation** (`compute-best-homolo.js`) — 从GEXF边数据计算gene→best-homolo映射(relation_confidence)
11. **Table Highlight Computation** (`compute-table-highlight.js`) — 纯函数式高亮计算 + barycenter列排序 + 焦点聚合
12. **Shared Node Display Module** (`node-display.js`) — graph+table统一视觉配置(颜色/半径/tooltip)
13. **Design Tokens CSS** (`assets/design-tokens.css`) — 单一来源设计令牌 + Element Plus CSS变量覆写
14. **Save Refine to Global** — 细分结果合并回全局注释(UMAP坐标匹配+任务级锁+原子写入)
15. **Minimap in UMAP** — 140x90px minimap嵌入UmapCanvas
16. **k6 Performance Test** (`backend/tests/nfr/performance.k6.js`) — 5→20→50 VUs负载测试，P95<3s，error<1%
17. **Cluster Key Injection** — refine时自动注入缺失的cluster_key列到h5ad文件
18. **Atomic YAML Writes** — tmp + rename 防止YAML写入损坏
19. **Redis Dedup for Notifications** — 过期邮件通知去重(防重复发送)
20. **Time-side-channel Mitigation** — 管理员登录bcrypt比对使用异步防时序攻击

---

## 规格与实现差异汇总

### API端点差异

| 原规格 | 实际实现 | 原因 |
|--------|---------|------|
| `GET /api/kg/gene2celltype` | `POST /api/kg/gene2celltype` | 请求体参数复杂 |
| `GET /api/kg/celltype2celltype` | `POST /api/kg/celltype2celltype` | nodes参数为列表 |

### 路由差异

| 原规格 | 实际实现 | 原因 |
|--------|---------|------|
| `/` → LabDashboard | `/` → Landing | 新增落地页 |

### 技术选型差异

| 原规格 | 实际实现 | 原因 |
|--------|---------|------|
| UMAP: Plotly.js | UMAP: Canvas + D3.js | 更好的性能和交互控制 |
| 存储: YAML为主 | 存储: PG为主+YAML辅助 | 关系型数据更适合用户系统 |
| 验证码: PostgreSQL | 验证码: Redis | 原子操作(GETDEL)+TTL天然支持 |
