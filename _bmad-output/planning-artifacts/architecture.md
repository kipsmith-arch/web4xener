---
status: 'deprecated'
deprecatedAt: '2026-07-01'
deprecatedReason: '架构转向分布式：Go Master + Python Worker(MCP Server) + Python Agent Service'
supersededBy:
  - path: '_bmad-output/planning-artifacts/architecture/architecture-web4xener-2026-06-27/ARCHITECTURE-SPINE.md'
    name: 'Architecture Spine (v3.1, 35 AD)'
    updatedAt: '2026-07-01'
completedAt: '2026-05-12'
updatedAt: '2026-07-01'
inputDocuments:
  - name: design.md
    path: design.md
  - name: 'Architecture Spine (v3.1, 35 AD)'
    path: '_bmad-output/planning-artifacts/architecture/architecture-web4xener-2026-06-27/ARCHITECTURE-SPINE.md'
workflowType: 'architecture'
project_name: web4xener
user_name: Kip
date: '2026-04-13'
---

# Architecture — Xener生信算法Web应用

> ## ⚠️ DEPRECATED — 本文档已废弃
>
> **废弃原因（2026-07-01）：** 架构转向分布式（Go Master + Python Worker MCP Server + Python Agent Service），新的权威架构文档为 [Architecture Spine v3.1](architecture/architecture-web4xener-2026-06-27/ARCHITECTURE-SPINE.md)（35 AD，含 AD-32/33/34/35 脚本调用契约、MCP 重试幂等、uploading→queued 通知、双写互斥）。
>
> **本文档保留为历史参考**：记录 FastAPI 单体架构期的实现状态与 AD-1~6 决策（subprocess 隔离、YAML 持久化、配置集中化、Pinia、Redis 降级等），可作为分布式架构迁移前的对比基线。
>
> ### 与新 spine 的冲突（不可用）
>
> | 本文档（已废弃） | 新 spine（权威） |
> |---|---|
> | §4 后端架构（FastAPI 单体） | AD-1 Go Master 为唯一入口；AD-23 代码迁移归属 |
> | AD-1 子进程（`multiprocessing.Process`） | AD-2 Worker 同位 + AD-21 Skill scripts 自包含 + AD-4 Worker MCP Server |
> | AD-2 认证为可选（不强制登录） | AD-10 JWT 在 Master 验；Worker 不验 |
> | AD-3 YAML 为持久源 + PG 镜像 | **AD-22 PG 唯一真相；YAML 仅 xener 子进程配置文件** |
> | AD-4 配置集中化（Settings 单例） | AD-22 PG 唯一真相；新架构保留 `core/config.py` 但去除 YAML 迁移逻辑 |
> | AD-6 Redis 操作有超时和降级 | AD-9 LiteLLM；Redis 退化为纯缓存（验证码 + 黑名单） |
> | §6 数据架构（PG + Redis + 文件系统） | 新增 RabbitMQ + Qdrant；AD-7 Qdrant 管向量 + AD-11 审计日志不可篡改 |
> | §8 API 端点（旧 `/api/*`） | 端点保留但由 Go Master 实现 + AD-28 WebSocket 消息格式统一 + AD-30 边收边转 |
>
> ### 仍适用的部分（保留参考）
>
> | 章节 | 说明 |
> |---|---|
> | §12 项目结构 | 当前 FastAPI 单体的目录布局作为分布式迁移的"出发态"基线 |
> | §13 实施模式与一致性规则 | 命名/格式/前端规则在分布式版本中部分沿用 |
> | AD-5 Pinia（ReportPage 用 Pinia，其余 ref()） | **仍适用**——spine "Deferred" 表中明确"当前仅 ReportPage 使用 Pinia store（其余保持 ref() 单例）" |
>
> ### 迁移路径参考
>
> - Epic 拆分：`epics-v2-architecture-overhaul.md`（Epic 18-23，39 stories）
> - 设计决策变更：spine `INTERVIEW-PREP.md`（13 个核心转折问答）
> - 实施细节：spine `SOLUTION-DESIGN.md`
>
> ---

本文档描述项目**旧版本**（FastAPI 单体）的实际实现架构。仅作为历史参考；所有新设计请参考上方 spine。

---

## 1. 项目概述

Xener是用于植物单细胞转录组数据分析的算法工具，主要功能是细胞类型注释和细分。本项目为其创建Web应用平台。

**核心功能**:
- 环境启动：Web应用启动时初始化Xener算法环境
- 注释流程：多步骤细胞注释流程（7步管线）
- 细分流程：对特定细胞簇进行进一步细分分析
- 用户系统：邮箱验证码鉴权，公共/个人/管理员三种账户

**部署环境**: Linux服务器（Docker部署），开发环境为Windows

---

## 2. 技术栈

```
┌─────────────────────────────────────────────┐
│              前端 (Vue 3 + Vite)             │
│  - Vue 3 Composition API                   │
│  - vue-router 4 (页面路由)                  │
│  - vue-i18n 9 (国际化, en-US/zh-CN)        │
│  - Element Plus (UI组件库)                  │
│  - Axios (HTTP客户端, 统一apiClient封装)     │
│  - D3.js 7 (Canvas UMAP + 力导向图 + 表格) │
│  - 状态管理: ref() + Pinia(ReportPage)       │
└────────────────────┬────────────────────────┘
                     │ REST API + WebSocket
┌────────────────────▼────────────────────────┐
│           后端 (FastAPI + Uvicorn)           │
│  - FastAPI (Web框架)                        │
│  - Pydantic / pydantic-settings (数据+配置) │
│  - SQLAlchemy 2.0 Async (ORM, asyncpg)      │
│  - redis.asyncio (缓存+验证码+黑名单+限流) │
│  - multiprocessing.Process (任务子进程)      │
│  - threading.Thread (Worker/超时/广播线程)  │
│  - PyJWT + bcrypt (认证)                    │
│  - slowapi (速率限制)                       │
│  - aiosmtplib (邮件)                        │
└────────────────────┬────────────────────────┘
                     │
┌────────────────────▼────────────────────────┐
│           算法引擎层                          │
│  - Xener (常驻内存单例, 外部wheel)           │
│  - Scanpy (单细胞分析)                       │
│  - BLAST+ (同源映射)                         │
└─────────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────┐
│           存储层                              │
│  - PostgreSQL (用户/任务/验证码ORM表)        │
│  - Redis (验证码/黑名单/缓存/限流)           │
│  - 文件系统 (user_data/ 工作区+算法输出)     │
│  - YAML (data_info.yaml, 管道瞬态I/O)       │
└─────────────────────────────────────────────┘
```

---

## 3. 系统架构

```
┌──────────────────────────────────────────────────────────────────┐
│                        前端层 (Vue 3)                             │
│  ┌──────────┐ ┌──────────────┐ ┌──────────────┐ ┌───────────┐  │
│  │ Landing  │ │ LabDashboard │ │ ResultPage   │ │ AdminPage  │  │
│  │ /        │ │ /try         │ │ /result/:id  │ │ /admin     │  │
│  └──────────┘ └──────────────┘ └──────────────┘ └───────────┘  │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTP/WebSocket
┌──────────────────────────▼──────────────────────────────────────┐
│                      后端服务层 (FastAPI)                         │
│  ┌─────────┐ ┌─────────┐ ┌──────────┐ ┌───────────┐ ┌───────┐ │
│  │ auth    │ │ tasks   │ │ results  │ │ scheduler │ │ kg    │ │
│  │ routes  │ │ routes  │ │ routes   │ │ (Process) │ │ routes│ │
│  └─────────┘ └─────────┘ └──────────┘ └───────────┘ └───────┘ │
│  ┌─────────┐ ┌─────────┐ ┌──────────┐ ┌───────────┐ ┌───────┐ │
│  │ files   │ │ config  │ │ refine   │ │ websocket │ │ public│ │
│  │ routes  │ │ routes  │ │ routes   │ │ manager   │ │ routes│ │
│  └─────────┘ └─────────┘ └──────────┘ └───────────┘ └───────┘ │
│  Middleware: timeout → rate_limit(IP) → auth(可选JWT)            │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      算法引擎层                                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              XenerEngine (单例, xener_engine.py)            ││
│  │  - init_from_yaml(): 环境初始化                              ││
│  │  - annotation_pipeline(): 注释流程 (通过子进程执行)         ││
│  │  - refine_single_cluster(): 细分流程                        ││
│  └─────────────────────────────────────────────────────────────┘│
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      存储层                                       │
│  ┌───────────┐ ┌──────────┐ ┌──────────────────────────────────┐│
│  │ PostgreSQL│ │  Redis   │ │  文件系统                        ││
│  │ users     │ │ verify:* │ │  user_data/{label}/              ││
│  │ tasks     │ │ blacklist│ │    data_info.yaml (瞬态)         ││
│  │ verif_code│ │ task_list│ │    output/*.zip (算法输出)       ││
│  └───────────┘ └──────────┘ └──────────────────────────────────┘│
│  ┌──────────────────────────────────────────────────────────────┐│
│  │  外部 SMTP (邮件发送)                                       ││
│  └──────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

### 请求管道

```
HTTP 请求
  │
  ├── timeout (30s 上限)
  ├── rate_limit (IP, 100/min 默认)
  ├── auth (可选 JWT → Optional[User])
  │     └── slowapi (仅 /api/auth/* 路由级 Depends, 3/min + 5/min)
  │
  ├── /api/auth/*        → auth.py
  ├── /api/tasks/*       → tasks.py
  ├── /api/tasks/{id}/result/* → results.py
  ├── /api/tasks/{id}/refine/* → refine.py
  ├── /api/upload/*      → files.py (分片上传)
  ├── /api/config/*      → config.py
  ├── /api/init/*        → init.py
  ├── /api/kg/*          → kg.py
  ├── /api/public/*      → public_file.py
  └── /ws/status         → websocket.py
```

---

## 4. 后端架构

### 4.1 核心模块

| 模块 | 文件 | 职责 |
|------|------|------|
| 入口 | `main.py` | FastAPI app, lifespan初始化DB/Redis/引擎/队列/清理 |
| 配置 | `core/config.py` | Settings单例, _resolve_path绝对路径校验 |
| 数据库 | `core/database.py` | AsyncEngine, AsyncSessionLocal, redis_client, get_db |
| 算法引擎 | `core/xener_engine.py` | XenerEngine单例, init_from_yaml封装 |
| 认证路由 | `api/routes/auth.py` | send-code/login/logout/me |
| 认证中间件 | `middleware/auth.py` | get_current_user(可选), require_auth, require_owner, require_result_access |
| 速率限制 | `middleware/rate_limit.py` | IP并发控制, ConcurrencyLimitExceeded |
| 超时中间件 | `middleware/timeout.py` | 请求超时 |
| ORM模型 | `models/user.py` | User (id, email, is_admin, created_at, last_login_at) |
| ORM模型 | `models/task.py` | Task (id, label, user_id, visibility, organ, model_species(JSON), cluster_key, status, error_msg, submit_time, outdir, purged_at, ...) |
| ORM模型 | `models/verification_code.py` | VerificationCode (PG表, 但实际验证码存储在Redis) |
| Pydantic | `models/task_schemas.py` | TaskSubmitRequest, TaskInfo, VisibilityRequest等 |
| Pydantic | `models/auth_schemas.py` | SendCodeRequest, LoginRequest, UserResponse等 |
| 任务服务 | `services/task_service.py` | 任务CRUD, 用户关联, 配额检查, 状态查询 |
| 用户服务 | `services/user_service.py` | 验证码生成/校验(Redis GETDEL), 用户创建/查询, bcrypt比对 |
| 邮件服务 | `services/email_service.py` | SMTP发送 (DEV_MODE下跳过) |
| 注释流程 | `services/annotation_workflow.py` | 管线步骤封装, 断点恢复逻辑 |
| 细分服务 | `services/refine_service.py` | 细分分析逻辑 |
| 文件处理 | `services/file_handler.py` | 文件上传, 分片合并, 校验 |
| 配置服务 | `services/config_service.py` | 算法配置生成, organ/species查询 |
| 清理服务 | `services/cleanup_service.py` | 后台线程每小时清理过期任务, 3天/1天邮件通知 |
| WebSocket | `services/websocket_manager.py` | 任务状态广播, subscribe/unsubscribe |
| 任务队列 | `services/scheduler/task_queue.py` | 自定义FIFO队列(RLock), 最大容量MAX_QUEUE_LEN |
| 任务运行器 | `services/scheduler/task_runner.py` | multiprocessing.Process子进程执行, 3个守护线程(Worker/超时/广播) |

### 4.2 任务管道与状态机

**实际步骤序列（正常流程，跳过get_markers）**:

```
queued → init → get_gene_weight → mapping → get_topk_gene → cell_annotation → saving → finished
                │
                ├── get_markers (仅在断点恢复时, markers.zip缺失时执行)
                │
                └── → failed / timeout / cancelled (任一步骤出错)
```

**完整状态集合**:

| 状态 | 类型 | 进度值 |
|------|------|--------|
| `queued` | 排队 | 0 |
| `init` | 执行中 | 1 |
| `get_markers` | 执行中(断点恢复) | 2 |
| `get_gene_weight` | 执行中 | 3 |
| `mapping` | 执行中 | 4 |
| `get_topk_gene` | 执行中 | 5 |
| `cell_annotation` | 执行中 | 6 |
| `saving` | 执行中 | 7 |
| `finished` | 终态成功 | — |
| `failed` | 终态失败 | — |
| `timeout` | 终态超时 | — |
| `cancelled` | 终态取消 | — |

**任务运行器实现关键点**:
- 单任务并发：`_run_loop`确保只有1个任务在执行
- 子进程隔离：`multiprocessing.Process`执行，避免scanpy/xener内存泄漏影响主进程
- 断点恢复：`annotation_workflow.py`每步检查已有中间文件，跳过已完成步骤
- 原子YAML写入：tmp file + `replace()` rename防止并发写损坏
- DB同步：子进程退出后读取YAML最终状态，通过`run_coroutine_threadsafe()`同步到PG
- 取消机制：`multiprocessing.Event` → SIGTERM → SIGKILL 三级递进
- 队列重建：启动时从PG扫描active状态任务，验证文件目录存在后重新入队

---

## 5. 前端架构

### 5.1 路由

| 路径 | 组件 | meta |
|------|------|------|
| `/` | `views/Landing.vue` | `hideNavHeader: true` |
| `/try` | `views/LabDashboard.vue` | — |
| `/result/:taskId` | `views/ResultPage.vue` | `hideNavHeader: true`, `props: true` |
| `/admin` | `components/AdminPage.vue` | `requiresAdmin: true` |
| `/:pathMatch(.*)*` | → 重定向到 `/` | — |

**导航守卫**: `beforeEach`检查`requiresAdmin`，非管理员重定向到`/try`。

### 5.2 核心组件

**Views (3)**:

| 组件 | 职责 |
|------|------|
| `Landing.vue` | 营销落地页, 纯静态内容 |
| `LabDashboard.vue` | 三栏布局: LeftSidebar(任务列表) + 中间(AssemblyLine+UmapCanvas) + RightSidebar(TaskForm/TaskDetail) |
| `ResultPage.vue` → `ReportPage.vue` | 全屏长页面报告: 四行网格布局 (SectionOverview/Cluster/Evidence/Subcluster) + 右侧CurtainDrawer + Pinia store |

**Layout (3)**:

| 组件 | 职责 |
|------|------|
| `NavHeader.vue` | 顶部导航, logo/标题/登录按钮/条件返回按钮 |
| `LeftSidebar.vue` | 任务列表侧边栏, 状态指示+可见性标签 |
| `RightSidebar.vue` | 条件容器: 无选中→TaskForm, 有选中→TaskDetail |

**Common (3)**:

| 组件 | 职责 |
|------|------|
| `AssemblyLine.vue` | 7工位管线进度可视化 |
| `LanguageSwitcher.vue` | EN/中文切换（**存在但未渲染**, 产品决策先发英文版） |
| `ViewSwitcher.vue` | UMAP/Graph/Table垂直切换按钮组 |

**Result (3)**:

| 组件 | 职责 |
|------|------|
| `UmapCanvas.vue` | Canvas+D3.zoom UMAP散点图, 双模式: 自拉取(Lab) / 父传数据(Result) |
| `GeneCelltypeGraph.vue` | D3力导向知识图谱, 三态交互(celltype→展开→高亮路径) |
| `EvidenceTable.vue` | SVG三列表格(Gene/Homolo/Celltype), 贝塞尔连线, 拖拽排序 |

**注意**: `GeneCelltypeGraph.vue`位于`components/`顶层（不在`result/`子目录）。

**Result辅助 (1)**:

| 组件 | 职责 |
|------|------|
| ~~`FloatingPanel.vue`~~ (已拆散) | 内容分发至各 Section 组件内部：MetaInfo, WeightTable+BestHomoloTable, SubclusterPanel |
| `CurtainDrawer.vue` | 右侧覆盖层窗帘抽屉：拖拽手柄调宽、边缘触发区、MCP毛玻璃、含Agent对话功能 |
| `stores/report.js` | Pinia store: useReportStore — 跨Section高亮/聚焦/选中状态管理，静默联动 |

**Task (2)**:

| 组件 | 职责 |
|------|------|
| `TaskForm.vue` | 任务提交表单, 文件上传+organ/species+label+可见性 |
| `TaskDetail.vue` | 任务详情, 状态+进度+浏览/下载/可见性切换 |

**全局 (2)**:

| 组件 | 职责 |
|------|------|
| `LoginModal.vue` | 两步登录弹窗(email→验证码), 60秒重发倒计时 |
| `FileUpload.vue` | 拖拽上传组件, 类型+大小校验 |
| `AdminPage.vue` | 管理员后台(占位卡片), is_admin守卫 |

### 5.3 API模块

| 模块 | 文件 | 客户端 | 端点数 |
|------|------|--------|--------|
| 统一客户端 | `api/client.js` | Axios单例+JWT拦截器 | — |
| 认证 | `api/auth.js` | 裸axios(pre-token)+apiClient(post) | 4 |
| 任务 | `api/tasks.js` | apiClient | 5 |
| 结果 | `api/results.js` | apiClient | 12 |
| 上传 | `api/upload.js` | 自建uploadClient(600s超时) | 7 (含分片) |
| 配置 | `api/config.js` | 裸axios(pre-auth) | 2 |

**ESLint规则**: `no-restricted-imports`禁止裸`axios`导入，仅`client.js`/`auth.js`/`upload.js`有eslint-disable。

**分片上传**: ≥100MB文件自动分片(5MB/chunk, 3次重试), 流程: chunk→merge→status查询。

### 5.4 状态管理

- **认证/全局**: `composables/useAuth.js` — 模块级`ref()`单例（保持不变）
- **ReportPage**: `stores/report.js` — Pinia store (`useReportStore`)，管理跨 Section 高亮/聚焦/选中状态
- `createPinia()` 在 `main.js` 中调用（仅 ReportPage 及子组件使用）
- 认证状态：`currentUser`(ref) / `isLoggedIn`(computed) / `isAdmin`(computed)
- token存储在`localStorage.xener_token`
- `checkAuth()`启动时检查token有效性(401→清空, 网络错误→保留)

### 5.5 WebSocket

`services/websocketService.js`:
- 连接: `ws[s]://{host}/ws/status`
- subscribe: `{action:"subscribe", task_id}`
- unsubscribe: `{action:"unsubscribe", task_id}`
- 重连: 最多3次, 指数退避(1s/2s/3s)
- HTTP轮询降级: 3次失败后, 每5s轮询`GET /api/tasks/{id}/status`
- 自动断开: 状态达终态(finished/failed/timeout/cancelled)时

### 5.6 i18n

- `legacy: false`, `globalInjection: true`, `fallbackLocale: 'en-US'`
- 初始locale: `localStorage.locale` (有效值) → `en-US` (默认)
- Element Plus locale绑定在`App.vue`(`<el-config-provider>`)，不在i18n/index.js（避免测试引入EP bundle）
- 产品决策: 当前只发英文版, LanguageSwitcher组件存在但未渲染

### 5.7 工具模块 (`utils/`)

| 文件 | 职责 |
|------|------|
| `compute-best-homolo.js` | 最佳同源基因计算 |
| `compute-table-highlight.js` | 表格高亮路径计算 |
| `format.js` | 格式化工具 |
| `node-display.js` | 图节点显示逻辑 |
| `parse-gene-graph-xml.js` | GEXF XML解析 |

---

## 6. 数据架构

### 6.1 PostgreSQL ORM模型

**users表**:

| 列 | 类型 | 约束 |
|----|------|------|
| id | Integer | PK, autoincrement |
| email | String(255) | UNIQUE, NOT NULL, indexed |
| is_admin | Boolean | default=False |
| created_at | DateTime | server_default=now() |
| last_login_at | DateTime | nullable |

**tasks表**:

| 列 | 类型 | 约束 |
|----|------|------|
| id | Integer | PK, autoincrement |
| label | String(255) | UNIQUE, NOT NULL, indexed |
| user_id | Integer | FK(users.id), nullable, indexed |
| visibility | String(10) | default="public" |
| organ | String(255) | nullable |
| _model_species | Text | JSON序列化列表, nullable |
| cluster_key | String(255) | default="leiden" |
| status | String(50) | default="queued", indexed |
| error_msg | Text | default="" |
| submit_time | DateTime | server_default=now(), indexed |
| outdir | String(500) | nullable |
| non_model_fasta | String(500) | nullable |
| non_model_h5ad | String(500) | nullable |
| purged_at | DateTime | nullable, indexed |

**复合索引**: `ix_tasks_vis_purged_time` on (visibility, purged_at, submit_time)

**model_species属性**: getter/setter将`_model_species`列(JSON Text)与Python list互转。

**verification_codes表**: ORM模型存在(id/email/code/created_at/expires_at/used), **但实际验证码仅存储在Redis**, PG表未在认证流程中使用。

### 6.2 Redis数据结构

| Key模式 | Value | TTL | 用途 |
|---------|-------|-----|------|
| `verify:{email}` | 6位验证码 | 600s | 验证码, GETDEL原子消费 |
| `rate:send_code:{email}` | "1" | 10s | 发码频率锁, SET NX |
| `rate:login:{email}` | INCR计数 | 60s | 登录频率限制 |
| `blacklist:{sha256(token)}` | "1" | JWT剩余有效期 | 登出黑名单 |
| `task_list:public` | JSON序列化任务列表 | 60s | 公共任务缓存 |
| `task_list:user:{user_id}` | JSON序列化任务列表 | 60s | 用户任务缓存 |
| `notify:3d:{task.id}` | "1" | — | 3天过期通知去重 |
| `notify:1d:{task.id}` | "1" | — | 1天过期通知去重 |

### 6.3 文件系统

| 目录/文件 | 用途 |
|-----------|------|
| `user_data/{label}/` | 任务工作区 |
| `user_data/{label}/data_info.yaml` | 管道瞬态配置(算法I/O), 执行后不保留 |
| `user_data/{label}/output/*.zip` | 算法输出结果 |
| `user_data/{label}/output/annotation/` | 基因-细胞类型XML路径 |
| `user_data/{label}/output/refine_output/` | 细分结果 |
| `user_data/{label}/XXXX.h5ad` | 上传的h5ad文件 |
| `user_data/{label}/XXXX.fasta` | 上传的fasta文件 |
| `temp_uploads/` | 分片上传暂存 |

### 6.4 数据读写策略

```
读: 前端 → API → Redis缓存 → 命中返回 / 未命中 → PostgreSQL → 回填Redis
写: 前端 → API → PostgreSQL(源) → 更新/失效Redis缓存
算法执行: YAML为主状态源 → 子进程退出后 → 同步到PG
```

**YAML与PG共存**: PostgreSQL是唯一持久数据源。YAML是算法引擎的瞬态输入, 执行前从PG生成, 执行后结果回写PG。API读取优先查PG, YAML作为fallback(兼容未迁移的旧任务)。

---

## 7. 认证架构

### 7.1 认证流程

```
普通用户:
  send-code → Redis SET verify:{email} {code} EX 600 (原子NX锁10s) → SMTP发邮件
  login     → Redis GETDEL verify:{email} → 校验 → PG INSERT/UPDATE User → JWT签发
  logout    → Redis SET blacklist:{sha256(token)} "1" EX {jwt_remaining_ttl}

管理员:
  send-code → 检测ADMIN_EMAILS → 不发邮件, 1.5s延迟(防枚举)
  login     → bcrypt比对ADMIN_PASSWORD_HASH → JWT签发(is_admin=true)

DEV_MODE (dev_mode=True):
  验证码固定"000000", 管理员密码"000000", SMTP跳过, 限流绕过
```

### 7.2 JWT

- 算法: HS256
- Payload: `{user_id, email, is_admin, exp, iat}`
- 过期: 7天(JWT_EXPIRATION_DAYS)
- 无Refresh Token
- 黑名单: Redis `blacklist:{sha256(token)}` TTL=剩余有效期

### 7.3 认证中间件

- `get_current_user()`: **可选认证**, 从不返回401, 未认证→`None`(公共账户)
- `require_auth(user)`: handler内调用, None→401
- `require_owner(task, user)`: handler内调用, 验证task.user_id == user.id or is_admin
- `require_result_access(task_id, user)`: 结果端点, 检查PG任务可见性, YAML-only任务视为public

### 7.4 速率限制

| 端点 | 限制 | 机制 |
|------|------|------|
| `/api/auth/send-code` | 3/min(IP) + 10s/email原子锁 | slowapi路由级Depends + Redis NX |
| `/api/auth/login` | 5/min(email) | slowapi路由级Depends + Redis INCR |
| 其他端点 | 100/min(IP) | rate_limit全局中间件 |

DEV_MODE下所有限流绕过(`_DevModeAwareLimiter`)。

---

## 8. API端点

### 8.1 Auth (`/api/auth`)

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/auth/send-code` | 无 | 发送验证码 |
| POST | `/api/auth/login` | 无 | 登录(email+code / admin密码) |
| POST | `/api/auth/logout` | Bearer | JWT加入黑名单 |
| GET | `/api/auth/me` | Required | 获取当前用户 |

### 8.2 Tasks (`/api/tasks`)

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/tasks` | Optional | 创建任务(影响可见性/配额) |
| GET | `/api/tasks` | Optional | 任务列表(角色过滤) |
| GET | `/api/tasks/{id}` | Optional | 任务详情(可见性检查) |
| GET | `/api/tasks/{id}/status` | 无 | 任务状态 |
| PATCH | `/api/tasks/{id}/visibility` | Required+Owner | 切换可见性 |
| DELETE | `/api/tasks/{id}` | — | 删除任务 |
| GET | `/api/queue/status` | 无 | 队列状态 |

### 8.3 Results (`/api/tasks/{id}/result`)

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| GET | `/api/tasks/{id}/result/clusters` | Optional(require_result_access) | 簇列表 |
| GET | `/api/tasks/{id}/result/celltypes` | Optional | 细胞类型列表 |
| GET | `/api/tasks/{id}/result/celltype-weight` | Optional | 细胞类型权重 |
| GET | `/api/tasks/{id}/result/gene-graph` | Optional | 基因图谱XML |
| GET | `/api/tasks/{id}/result/umap` | Optional | UMAP数据 |
| GET | `/api/tasks/{id}/result/refine-umap` | Optional | 细分UMAP |
| GET | `/api/tasks/{id}/result/refine-list` | Optional | 细分结果列表 |
| GET | `/api/tasks/{id}/download/xener-result` | Optional | 下载主结果 |
| GET | `/api/tasks/{id}/download/refine-result` | Optional | 下载细分结果 |

### 8.4 Refine (`/api/tasks/{id}/refine`)

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/tasks/{id}/refine` | Optional | 执行细分 |
| POST | `/api/tasks/{id}/refine/save` | Optional | 保存细分到全局 |

### 8.5 Upload (`/api/upload`)

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| POST | `/api/upload` | 无 | 单文件上传 |
| POST | `/api/upload/validate` | 无 | 文件校验 |
| POST | `/api/upload/chunk` | 无 | 分片上传 |
| POST | `/api/upload/merge` | 无 | 合并分片 |
| GET | `/api/upload/status` | 无 | 上传进度查询 |
| DELETE | `/api/upload/cleanup` | 无 | 清理临时文件 |
| POST | `/api/upload/cleanup-old` | 无 | 清理旧上传 |

### 8.6 其他

| 方法 | 端点 | 认证 | 说明 |
|------|------|------|------|
| GET | `/api/config/options` | 无 | organ+species选项 |
| POST | `/api/config/validate-label` | 无 | 标签唯一性校验 |
| GET | `/api/init/status` | 无 | 引擎初始化状态 |
| GET | `/api/init/organs` | 无 | 可用organs |
| GET | `/api/init/species` | 无 | 可用species |
| GET | `/api/kg/genecount/{celltype}` | 无 | 基因计数 |
| GET | `/api/kg/celltypecount/{gene}` | 无 | 细胞类型计数 |
| POST | `/api/kg/gene2celltype` | 无 | 基因-细胞类型矩阵 |
| POST | `/api/kg/celltype2celltype` | 无 | 细胞类型-细胞类型矩阵 |
| GET | `/api/kg/species-organ-cell` | 无 | 物种-组织-细胞层级 |
| GET | `/api/public/download` | 无 | 公共文件下载 |
| GET | `/health` | 无 | 健康检查 |
| WebSocket | `/ws/status` | 无 | 任务状态推送 |

---

## 9. 配置管理

### 9.1 Settings类 (`backend/core/config.py`)

`Settings(BaseSettings)`单例, `load_dotenv()`仅在此处调用一次。

| 分组 | 字段 | 默认值 | 说明 |
|------|------|--------|------|
| 服务 | `backend_host` | `"0.0.0.0"` | |
| 服务 | `backend_port` | `8000` | |
| CORS | `allowed_origins` | `"http://localhost:5173"` | 逗号分隔字符串 |
| 路径 | `frontend_dist_dir` | `""` | 空→不提供静态文件 |
| 路径 | `user_data_dir` | `""` | 空→`CWD/user_data` |
| 路径 | `temp_upload_path` | `""` | 空→`CWD/user_data` |
| 任务 | `max_file_size` | `1073741824` | 1GB |
| 任务 | `max_queue_len` | `10` | |
| 任务 | `max_time_limits` | `1800` | 30分钟 |
| 算法 | `default_cluster_key` | `"leiden"` | |
| 算法 | `xener_config` | `""` | 算法配置YAML路径 |
| 限流 | `api_rate_limit` | `"100/minute"` | |
| 限流 | `api_concurrency` | `10` | |
| 限流 | `api_timeout` | `30` | |
| 公共文件 | `public_file_dir` | `""` | |
| 数据库 | `database_url` | `""` | postgresql+asyncpg://... |
| 数据库 | `redis_url` | `""` | redis://... |
| Redis | `redis_socket_timeout` | `1` | |
| Redis | `redis_socket_connect_timeout` | `1` | |
| 认证 | `jwt_secret` | `""` | |
| 认证 | `jwt_expiration_days` | `7` | |
| 管理员 | `admin_emails` | `""` | 逗号分隔 |
| 管理员 | `admin_password_hash` | `""` | bcrypt哈希 |
| 邮件 | `smtp_host/port/user/password/email_from` | — | SMTP配置 |
| 邮件 | `smtp_use_tls` | `False` | |
| 邼件 | `smtp_start_tls` | `True` | |
| 邼件 | `smtp_timeout` | `10` | |
| 开发 | `dev_mode` | `False` | 绕过限流/验证码/SMTP |

**关键规则**:
- `_resolve_path()`: 非空路径必须绝对, 相对路径`sys.exit(1)`
- `Config`: `env_file=".env"`, `case_sensitive=False`, `extra="allow"`

---

## 10. 部署架构

### 10.1 开发环境

```bash
# 后端 (PYTHONPATH必须包含repo root)
python -m uvicorn backend.main:app --reload

# 前端
cd frontend && npm install && npm run dev
```

Vite代理: `/api` → `http://localhost:8000`, `/ws` → WebSocket

### 10.2 Docker部署

```
              ┌─────────────────┐
              │  Nginx (反向代理) │
              │  端口: 80/443    │
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │  Uvicorn Server  │
              │  (FastAPI应用)   │
              │  端口: 8000     │
              │  CMD: uvicorn main:app │ (容器内import路径不同)
              └─┬──────┬──────┬─┘
                │      │      │
     ┌──────────▼┐ ┌──▼────┐ ┌▼──────────┐
     │ PostgreSQL │ │ Redis │ │ 外部 SMTP  │
     │ (外部服务)  │ │(外部) │ │ (外部服务)  │
     └────────────┘ └───────┘ └───────────┘
```

- PostgreSQL和Redis为外部服务(用户自行维护), 不新增Docker容器
- 连接信息通过`.env`注入
- 容器内CMD: `uvicorn main:app`(工作目录`/app`, 包含backend代码直接)
- 本地开发CMD: `python -m uvicorn backend.main:app`(PYTHONPATH含repo root)
- 前端预构建(`npm run build`), FastAPI/nginx提供`frontend/dist/`静态文件+SPA fallback

### 10.3 环境要求

| 组件 | 版本 | 说明 |
|------|------|------|
| Python | 3.9+ | 必需 |
| Node.js | 20 | 前端构建(per `.nvmrc`) |
| PostgreSQL | — | 外部服务 |
| Redis | — | 外部服务 |
| Nginx | — | 生产反向代理 |

---

## 11. 关键架构决策

### AD-1: 任务执行使用子进程而非线程

- **Binds**: 每个任务在独立`multiprocessing.Process`中执行
- **Prevents**: scanpy/xener内存泄漏影响主进程; 多任务间数据隔离失败
- **Rule**: 单任务并发, 3守护线程管理队列/超时/广播

### AD-2: 认证为可选, 不强制登录

- **Binds**: `get_current_user()`永不返回401, None=公共账户
- **Prevents**: 公共功能因认证阻断; 与"不强制登录"需求冲突
- **Rule**: 业务约束(require_auth/require_owner)在handler内调用

### AD-3: YAML为算法瞬态I/O, PG为唯一持久源

- **Binds**: 执行前从PG生成临时YAML, 执行后结果回写PG
- **Prevents**: YAML与PG双源不一致; 算法依赖YAML格式被阻断
- **Rule**: API读取优先PG, YAML仅作为旧任务fallback

### AD-4: 配置集中化(Settings单例)

- **Binds**: `load_dotenv()`仅在`config.py`调用, 所有模块通过`from backend.core.config import settings`访问
- **Prevents**: 重复加载; 配置分散无校验; 子模块绕过统一入口
- **Rule**: 非空路径必须绝对; 禁止子模块调用`load_dotenv()`

### AD-5 — 前端状态管理：ReportPage使用Pinia，其余保持ref()

- **Binds**: `useAuth.js`使用模块级`ref()`单例；ReportPage 因跨 Section 静默联动需求，使用 Pinia store (`useReportStore`)
- **Prevents**: ReportPage 多组件高亮/聚焦联动用 props/emit 无法维护；全局共享组件（useAuth）保持简单 ref() 无需 Pinia
- **Rule**: `createPinia()` 在 `main.js` 中调用；仅 ReportPage 及其子组件使用 Pinia store；其他共享状态（auth、locale）继续使用 composable ref() 单例

### AD-6: Redis操作有超时和降级策略

- **Binds**: socket_timeout=1s, socket_connect_timeout=1s, retry_on_timeout=False
- **Prevents**: Redis不可用时阻塞认证/缓存流程
- **Rule**: 黑名单检查超时→跳过(信任JWT); 缓存不可用→直接查PG

### AD-7: 任务过期清理不清理running任务

- **Binds**: CleanupService只清理status in (finished/failed/queued)且>7天的任务
- **Prevents**: 正在执行的任务被误删
- **Rule**: private任务3天/1天过期前邮件通知(Redis去重)

### AD-8: 所有权验证在后端, 不信任前端

- **Binds**: 所有修改端点(PATCH/DELETE)后端验证`task.user_id == user.id or is_admin`
- **Prevents**: 前端绕过权限控制
- **Rule**: require_owner()在handler内调用

---

## 12. 项目结构

```
web4xener/
├── backend/
│   ├── main.py                       # FastAPI入口, lifespan
│   ├── api/
│   │   └── routes/
│   │       ├── auth.py               # 认证端点
│   │       ├── config.py             # 配置选项+标签校验
│   │       ├── files.py              # 文件上传(含分片)
│   │       ├── init.py               # 引擎状态查询
│   │       ├── kg.py                 # 知识图谱查询
│   │       ├── public_file.py        # 公共文件下载
│   │       ├── refine.py             # 细分分析
│   │       ├── results.py            # 结果数据端点
│   │       ├── tasks.py              # 任务CRUD+可见性
│   │       └── websocket.py          # WebSocket端点
│   ├── core/
│   │   ├── config.py                 # Settings单例
│   │   ├── database.py               # AsyncEngine+Redis连接+get_db
│   │   └── xener_engine.py           # XenerEngine单例(不是engine_init.py)
│   ├── middleware/
│   │   ├── auth.py                   # get_current_user, require_auth, require_owner, require_result_access
│   │   ├── rate_limit.py             # IP并发控制+DevModeLimiter
│   │   └── timeout.py                # 请求超时
│   ├── models/
│   │   ├── auth_schemas.py           # Pydantic: SendCode/Login/UserResponse
│   │   ├── task_schemas.py           # Pydantic: TaskSubmit/TaskInfo/Visibility
│   │   ├── task.py                   # SQLAlchemy: Task
│   │   ├── user.py                   # SQLAlchemy: User
│   │   └── verification_code.py      # SQLAlchemy: VerificationCode(PG表, 实际用Redis)
│   ├── services/
│   │   ├── annotation_workflow.py    # 注释管线(断点恢复)
│   │   ├── cleanup_service.py        # 过期清理(1h间隔, 邮件通知)
│   │   ├── config_service.py         # 算法配置生成
│   │   ├── email_service.py          # SMTP(DEV_MODE跳过)
│   │   ├── file_handler.py           # 文件上传处理
│   │   ├── refine_service.py         # 细分逻辑
│   │   ├── task_service.py           # 任务CRUD+配额+用户关联
│   │   ├── user_service.py           # 验证码Redis+用户PG+bcrypt
│   │   ├── websocket_manager.py      # 状态广播
│   │   └── scheduler/
│   │       ├── task_queue.py         # FIFO队列(RLock)
│   │       └── task_runner.py        # multiprocessing.Process子进程执行器
│   └── tests/
│       ├── conftest.py               # autouse: _no_real_network, _default_no_pg_task
│       ├── _factories.py             # 测试数据工厂
│       ├── api/                      # 9个API级测试文件
│       ├── integration/              # 需真实PG+Redis, httpx.AsyncClient
│       ├── nfr/                      # k6性能测试
│       ├── unit/                     # 单元测试
│       └── (28+个根级test_*.py)
│
├── frontend/
│   ├── package.json
│   ├── vite.config.js                # 代理/api→8000, /ws→8000
│   ├── .nvmrc                        # Node 20
│   └── src/
│       ├── main.js                   # Vue3+ElementPlus+router+i18n
│       ├── App.vue                   # el-config-provider(locale), router-view
│       ├── router/
│       │   └── index.js              # 4路由+catch-all, requiresAdmin守卫
│       ├── views/
│       │   ├── Landing.vue           # 落地页 /
│       │   ├── LabDashboard.vue      # 三栏 /try
│       │   └── ReportPage.vue        # 结果报告 /result/:taskId
│       ├── api/
│       │   ├── client.js             # Axios单例+JWT拦截器
│       │   ├── auth.js               # 认证API(4端点)
│       │   ├── tasks.js              # 任务API(5端点)
│       │   ├── results.js            # 结果API(12端点)
│       │   ├── upload.js             # 分片上传(7端点)
│       │   └── config.js             # 配置API(2端点)
│       ├── components/
│       │   ├── AdminPage.vue         # 管理员后台
│       │   ├── LoginModal.vue        # 两步登录弹窗
│       │   ├── FileUpload.vue        # 拖拽上传
│       │   ├── GeneCelltypeGraph.vue # D3力导向图(顶层)
│       │   ├── common/
│       │   │   ├── AssemblyLine.vue
│       │   │   ├── LanguageSwitcher.vue (未渲染)
│       │   │   └── ViewSwitcher.vue
│       │   ├── layout/
│       │   │   ├── NavHeader.vue
│       │   │   ├── LeftSidebar.vue
│       │   │   └── RightSidebar.vue
│       │   ├── result/
│       │   │   ├── UmapCanvas.vue     # Canvas+D3.zoom + exportSVG()
│       │   │   ├── GeneCelltypeGraph.vue → 顶层, 不在此
│       │   │   ├── EvidenceTable.vue  # SVG三列表格
│       │   │   └── CurtainDrawer.vue  # 右侧覆盖层窗户抽屉
│       │   └── task/
│       │       ├── TaskForm.vue
│       │       └── TaskDetail.vue
│       ├── stores/
│       │   └── report.js          # Pinia store: useReportStore
│       ├── composables/
│       │   └── useAuth.js            # ref()单例, 不是Pinia
│       ├── i18n/
│       │   ├── index.js              # vue-i18n配置
│       │   ├── useLocale.js          # locale切换composable
│       │   └── locales/
│       │       ├── en-US.js
│       │       └── zh-CN.js
│       ├── services/
│       │   └── websocketService.js   # 重连+HTTP轮询降级
│       ├── utils/
│       │   ├── compute-best-homolo.js
│       │   ├── compute-table-highlight.js
│       │   ├── format.js
│       │   ├── node-display.js
│       │   └── parse-gene-graph-xml.js
│       └── assets/
│           ├── design-tokens.css     # 全局CSS变量+EP覆盖
│           └── logo.svg
│
├── user_data/                        # 任务工作区(gitignored)
├── temp_uploads/                     # 分片上传暂存(gitignored)
├── .env                              # 环境配置
├── .env.example                      # 示例(注意: 相对路径不能运行时用)
├── Dockerfile                        # 多阶段构建
├── docker-compose.yml                # 后端only, PG/Redis外部
├── nginx.conf                        # 生产反向代理
├── design.md                         # 算法设计文档(中文)
└── AGENTS.md                         # AI智能体指引
```

---

## 13. 实施模式与一致性规则

### 13.1 命名模式

**数据库**: 表名snake_case复数, 列名snake_case, PK=`id`, FK=`{table}_id`, 索引=`ix_{table}_{column}`

**API**: 资源复数名词(`/api/tasks`), 操作kebab-case(`/api/auth/send-code`), 查询参数snake_case

**Python**: 类PascalCase, 函数/变量snake_case, 私有方法`_`前缀, 导入用完整项目路径(`from backend.models.user import User`)

**JavaScript/Vue**: 组件PascalCase.vue, 变量camelCase, API模块kebab-case文件名

### 13.2 结构模式

- `backend/models/`: 扁平结构, `*_schemas.py`(Pydantic) vs `*.py`(SQLAlchemy ORM)
- 前端组件按功能子目录: `common/` `layout/` `result/` `task/`
- 服务遵循单例模式: 顶层`class XService`, 底层`x_service = XService()`

### 13.3 格式模式

- API响应: Pydantic直接返回(与FastAPI默认一致), 仅复合数据用`{success, message, data}`包装
- 错误响应: `HTTPException(detail=...)`, 前端读`err.response.data.detail`
- JSON字段: snake_case(不转camelCase, 限制影响范围)
- 日期: ISO 8601字符串

### 13.4 前端规则

- 禁止裸`axios`导入(ESLint `no-restricted-imports`), 仅`client.js`/`auth.js`/`upload.js`有eslint-disable
- 新API模块使用`BASE_URL = '/api'`(不复制`tasks.js`的`API_BASE_URL = ''`模式)
- 所有Vue组件使用`<style scoped>`
- 全局样式仅`App.vue` + `design-tokens.css`

### 13.5 安全规则

- 认证中间件永不401未认证请求 → 返回None
- 业务约束在handler内调用, 不在Depends层
- 所有修改端点(PATCH/DELETE)后端验证所有权
- 清理查询必须同时检查status和submit_time; 绝不清理running任务
- Redis操作有超时+降级(不可用时跳过黑名单检查, 信任JWT)
- 后台任务直接从`AsyncSessionLocal()`获取会话, 不用FastAPI Depends
- 前端缓存key必须含用户标识; currentUser变更时清空缓存

### 13.6 任务运行规则

- 单任务并发: 队列FIFO, 一次只执行1个
- 子进程隔离: `multiprocessing.Process`, 避免内存泄漏
- 原子YAML写入: tmp + replace() rename
- 取消: Event → SIGTERM → SIGKILL 三级递进
- 队列重建: 从PG扫描active任务, 验证文件目录存在
- 管道断点恢复: 每步检查已有中间文件, 跳过已完成步骤

---

_文档版本: 2.0_
_创建日期: 2026-04-13_
_更新日期: 2026-06-25 (v2.0: 基于实际实现全面重写, 移除过期规划内容)_
