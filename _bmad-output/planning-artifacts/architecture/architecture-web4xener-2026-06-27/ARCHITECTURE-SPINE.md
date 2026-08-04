---
name: web4xener 架构升级
type: architecture-spine
purpose: build-substrate
altitude: feature
paradigm: master-worker-mcp
scope: 全系统——Go Master + Python Worker(MCP Server) + Python Agent Service(MCP Client) + Vue 前端 + 存储层
status: draft
created: 2026-06-27
updated: 2026-07-01 (MCP 架构转向 + 审计修复 17 项 + 三文档对齐 + v2 评审修复: AD-32/33/34/35 + Stack 版本升级 + lint 顺序修复 + v3.1 AD-14 文字补全)
binds:
  - task-submission
  - annotation-pipeline
  - agent-autopilot
  - user-auth
  - file-management
  - result-visualization
sources:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
companions: []
---

# Architecture Spine — web4xener 架构升级

## Design Paradigm

**Master-Worker-MCP 三层架构**。Go Master 负责网关+调度+路由，Python Worker（MCP Server）负责纯计算+工具暴露（文件与执行同位），Agent Service（MCP Client + LangGraph）负责决策+对话，三者各自水平扩展。模块边界按职责划分：网关层（Master）、调度层（Master）、执行层（Worker MCP 工具）、决策层（Agent Service LangGraph agent）、存储层。Agent 通过 MCP 协议同步调用 Worker 工具，对 Agent 透明——Agent 以为在本地调函数，实际执行在远程 Worker。

依赖方向：Master 不依赖 Worker/Agent Service 的实现细节；Agent Service 通过 MCP 调用 Worker 工具（同步，Agent 主动）；Worker 不调用任何服务；Master 通过 gRPC 管理 Worker 生命周期和读取 Worker 数据。

**迁移策略**：这是对现有 Python FastAPI 单体的重新架构（非渐进演进）。Worker 全新代码库，作为**通用 script 执行器**（不内置任何 skill 特定代码）；Agent Service 全新编写（LangGraph + MCP Client + RAG + 审计 + skill_loader）；认证/用户/上传迁至 Go Master 全新编写。xener skill（SKILL.md + scripts）由 skill 作者提供，注册到 Agent Service，Worker 仅按路径执行。迁移方式：并行运行 + 功能开关切换（见 AD-23）。

## Invariants & Rules

### AD-1 — Go Master 为唯一入口与认证边界

- **Binds:** 所有外部请求
- **Prevents:** Worker 直接暴露端口被绕过认证；Python 代码重复实现鉴权
- **Rule:** 外部流量只经 Go Master（Gin + JWT），Worker 不监听公网可达端口，只接受集群内部 Master 的 gRPC 调用和 Agent Service 的 MCP 调用。Master 负责请求 schema 校验、限流、CORS。开发环境 Master CORS allow `localhost:5173`；生产环境 Nginx 同源代理，CORS 禁止非同源

**管理员端点**：Master 暴露 `/api/admin/*` 系列端点（需 JWT `is_admin=true`），包括：任务列表（含 uploading）、用户管理、Worker 状态查看、审计日志查询、手动触发数据清理、系统配置。所有管理员操作写 PG `admin_actions` 审计表

### AD-2 — Worker 为计算环境，文件与执行同位

- **Binds:** 任务执行、文件读写
- **Prevents:** 大文件跨节点搬运；xener 路径改造
- **Rule:** 每个 Worker 持有本地 `user_data/`，上传文件从 Master 边收边转发（AD-30），结果文件留在 Worker 本地。Master 维护 task→worker 路由表（PG），结果请求按路由转发。路由表在 Worker 心跳超时（3 次未收到，30s）时标记失效，该 Worker 上运行中任务标记 failed

**Worker 进程模型**：MCP Server（HTTP+SSE）和 gRPC Server 在同一 Python 进程中运行（asyncio 多协程），共享同一个 `script_runner`。`run_script` 可能同时被 MCP（Agent）和 gRPC（Master）调用，`script_runner` 维护 `running_scripts` 表（task_id→PID）实现 task_id 级互斥——同一 task_id 同时只有一个 script 在执行。第二个调用返回 `{success: false, errors: ["task {task_id} already has a running script"]}`

**Worker 选优策略**：任务分配选 least-loaded Worker（当前任务数最少优先）。Worker 注册时上报 `capacity`（环境变量 `MAX_PARALLEL_TASKS`，默认 2）。Master 实时追踪每个 Worker 的 `current_task_count`。任务终态（finished/failed/cancelled/timeout）→ Master 收到 task.status 广播 → 立刻将该 Worker 的负载计数减一，槽位即时释放

**uploading 状态占 capacity 槽位**：`current_task_count` 包含 uploading 状态的任务——uploading 开始即占一个槽位，上传完成 → queued 不释放槽位（任务仍由同一 Worker 持有），仅当任务进入终态（finished/failed/cancelled/timeout）或上传超时（1h）才释放。这避免上传期间大量并发任务撑爆 Worker 工作区

### AD-3 — 三通道通信模型

- **Binds:** Master-Worker-Agent Service 通信
- **Prevents:** 自研异步消息循环的复杂度与脆弱性；Agent 与执行环境耦合；Redis Pub/Sub 丢消息
- **Rule:** 通信分三个通道，各司其职：

**(1) gRPC：控制面**
- Worker 注册/心跳（10s 间隔，3 次未收到 30s 标记 dead）
- Master 读取 Worker 数据（结果查询、文件下载、KG 查询、配置查询）
- Master 边收边转发上传文件到 Worker（gRPC streaming）
- Agent Service 注册/心跳（同 Worker 机制）
- Agent Service 暴露 gRPC RPCs：`StreamTokens`（流式推送叙事）、`CancelTask`（Master 通知取消）、`FocusCluster`（前端→Agent 聚焦）、`PrepareShutdown`（优雅关停通知）
- Counselor 流式推送：Agent Service gRPC Stream → Master → WebSocket → 前端
- keepalive `Time=30s, Timeout=10s`；Master 按 worker_id 缓存 stub；心跳超时后关闭连接；UNAVAILABLE 重试 1 次

**(2) MCP HTTP+SSE：Agent ↔ Worker 工具调用**
- Agent Service（MCP Client）同步调用 Worker（MCP Server）暴露的工具
- Worker 暴露通用 MCP 工具集（run_script、read_file、write_file、list_files、query_data），Agent 连接时自动发现
- Agent 读 SKILL.md 知道调什么 script、传什么参数——跟 Claude Code 一样，Bash 换成 run_script
- 不走消息队列，天然同步，天然无重复投递问题

**(3) RabbitMQ：任务排队 + 状态广播**
- `task.dispatch`（direct）：Master → Agent Service 任务排队缓冲（仅 Worker 满载时排队）
- `task.status`（fanout）：Agent Service 状态变更广播 → Master 订阅 → WebSocket → 前端
- DLQ 配置：重试 3 次（30s/60s/120s 递增），超限进死信队列 → Master 定时扫描 + 告警
- 降级策略：RabbitMQ 不可用 → Master 内存队列（容量 100，超限返回 503），降级事件记 PG，恢复后自动切回；降级期间 Autopilot 暂停

Redis 退化为纯缓存（验证码存储、速率限制计数器），不再承担通信职责

**队列状态 API**：Master 暴露 `GET /api/queue/status`，返回 `{queue_depth, active_workers, available_slots, estimated_wait_s}`，供前端展示排队预估时间。数据来源：RabbitMQ API 插件取队列深度 + Master 内存实时 Worker 负载表

### AD-4 — Agent Service：通用 Skill-Agent，Worker 为通用执行器

- **Binds:** 注释流程、Agent Autopilot、用户对话、未来扩展能力
- **Prevents:** 自研异步 Optimizer/Counselor 的复杂度；三 Agent 伪拆分割裂上下文；为特定 skill 定制 agent 或 Worker 逻辑；横扩 Worker 连带扩 LLM 资源；Worker 承担决策职责
- **Rule:** Agent Service 使用 LangGraph 构建**通用 agent**（tool-calling loop），不包含任何领域特定逻辑——所有领域知识来自 skill。Worker 暴露**通用 MCP 工具集**，是 skill scripts 的执行环境，同样不含领域特定逻辑。

**通用 Skill 机制**（遵循 [Agent Skills 规范](https://agentskills.io)，与 Claude Code skill 兼容）。Skill 目录布局规范：

```
skills/<skill_name>/
  SKILL.md              # 必需：决策矩阵 + 步骤定义 + 硬地板阈值 + 重试上限
  references/           # 可选：详细文档，RAG 检索源
  scripts/              # 必需：可执行脚本，Agent 通过 run_script 调度
  workflows/            # 可选：工作流模板（多步骤串联的预定义模式）
```

| 层级 | 内容 | 何时加载 | 实现方式 |
|------|------|---------|---------|
| **Registry** | 所有 skill 的 name + description（frontmatter） | Agent 启动时，始终在 system prompt | `skill_loader` 扫描 `skills/`，生成 registry 文本 |
| **Core** | SKILL.md 全文（决策矩阵、约束、流程） | agent 判断需要时，追加到会话 context | `skill_loader` 读取并注入 |
| **Reference** | skills/*/references/ 下的详细文档 | agent 推理中按需检索 | `skill_loader` 启动时索引到 Qdrant，RAG 检索时按 skill_name 过滤 |

Agent 自行判断何时需要哪个 skill（基于 registry description + 用户意图），无需代码调度。新增 skill 只需在 `skills/` 下加目录，零代码改动。xener 是第一个 skill，不是唯一的 skill。

**Worker 通用 MCP 工具集**：Worker 不暴露领域特定工具（如 execute_step），只暴露通用执行能力，与 Claude Code 的 Bash/Read/Write 等工具对等：

| MCP 工具 | 等价 Claude Code 工具 | 作用 |
|----------|---------------------|------|
| `run_script` | Bash | 执行 skills/*/scripts/ 下的脚本，返回 stdout + 结构化结果 |
| `read_file` | Read | 读取 Worker 工作区文件内容 |
| `write_file` | Write | 写入 Worker 工作区文件（如配置生成） |
| `list_files` | Glob | 列出 Worker 工作区文件 |
| `query_data` | — | 查询 Worker 上的结构化数据（注释结果、metrics 等） |

**MCP 工具 schema 在 spine 级别定义**：5 个工具的入参/出参/错误码结构在 `shared/proto/mcp_tools.proto` 中定义，Master/Worker/Agent Service 三方共享生成代码——不再推迟到 story 级别。`run_script` 的字段集至少包含 `script_path`（Agent 拼写，来自 skill SKILL.md 中注册的合法 script 名）、`params`（JSON）、`task_id`、`message_id`（UUID v7，用于 SSE 重试幂等）、`timeout_s`。Worker 收到未在 proto 中声明的字段返回 INVALID_ARGUMENT

Agent 读 SKILL.md 知道该调什么 script、传什么参数——跟 Claude Code 使用 skill 一模一样，只是 Bash 换成 `run_script`。

**守卫在 script 内部实现**：领域特定的守卫（步骤顺序、硬地板、闭世界约束等）由各 skill 的 scripts/ 自行实现，而非 Worker 预定义。Worker 只提供通用防护：script 不存在返回错误、超时中断、幂等性保障（AD-33 message_id 去重）。

**分层质量评估**：
1. **代码硬地板**（script 内部，确定性）：每个 step 的 script 自行检查硬性下限，不达标返回 success:false。LLM 降级时硬地板仍生效（script 不依赖 LLM）
2. **LLM 弹性评估**（agent 层）：硬地板通过后，agent 结合 skill 知识 + 上下文评估质量，自主决定推进或调参。无硬编码阈值

LLM 全不可用时：script 硬地板仍生效挡致命错误，弹性评估跳过（默认 passed 推进），对话功能提示不可用（AD-9）

### AD-5 — PG 为 source of truth，Worker 无本地元数据持久状态

- **Binds:** 任务状态、用户数据、审计日志、会话历史、Agent 运行时状态
- **Prevents:** Worker 故障后状态不可恢复；多 Worker 数据不一致
- **Rule:** 任务进度、审计日志、会话历史、Agent 状态写入 PG。Worker 本地仅存计算 I/O 文件，无元数据持久状态。允许的本地文件类型：

| 类别 | 文件 |
|------|------|
| 上传文件 | h5ad, fasta |
| xener 配置 | data_info.yaml |
| xener 日志 | xener.log |
| Step 输出 | markers.zip, marker_weight.zip, gene_homolo_weight.zip, topk_markers.zip, celltype_weight.zip, cluster2celltype.yaml |
| 最终结果 | xener_result.zip |
| 细分结果 | refine_output/, annotation/ |
| 调试信息 | debug_params.yaml（新架构移入 step_executions.debug_info） |

**step_executions 表**：记录每个 step 的执行细节，PG 表结构：`{task_id, execution_id, step_name, status, started_at, finished_at, duration_s, metrics(JSONB), output_files(JSONB), errors(JSONB), debug_info(JSONB), trace_id}`。每完成一个 step，Agent Service 写入一行。`debug_info` 存储原 `debug_params.yaml` 内容（参数快照），供断点恢复 + 审计追溯

新增文件类型需 AD 修订。Worker 重启后从 PG 恢复断点（PG 优先，YAML 兜底交叉验证）

### AD-6 — [DEPRECATED，保留 ID 作历史兼容性占位]

- **Binds:** （无——内容已并入 AD-3）
- **Prevents:** （无——内容已并入 AD-3）
- **Rule:** AD-6 原内容（RabbitMQ + Redis Pub/Sub 状态广播）已合并到 AD-3。Redis Pub/Sub 职责由 RabbitMQ `task.status` 队列替代，**AD-3 是唯一权威**。本 AD 保留 ID 不再修改，仅作历史兼容性占位（外部文档/旧会话可能仍引用 AD-6）。任何关于状态广播的新讨论须在 AD-3 上进行

### AD-7 — Qdrant 管向量，PG 管关系，KG 走 Master 只读代理

- **Binds:** RAG 记忆、因果对存储、KG 查询
- **Prevents:** pgvector 绑定 PG 导致职责耦合；Agent 直接访问 KG 误操作删库
- **Rule:** 因果对 embedding 写入 Qdrant，审计日志和结构化数据写入 PG。Go Master 封装 KG Service（只读代理，转发请求到外部 KG API 并统一响应格式），Agent 和业务层通过 Master 的 KG Service 访问外部 KG，不持有底层连接凭证。Qdrant 数据随任务清除级联删除

**RAG 数据隔离**：Qdrant 按 `user_id` 做 payload filter，用户只能检索自己的因果对 embedding。Skill reference 文档为全局共享（无 user_id 过滤）。任务清除时级联删除该任务下该用户的 embedding

### AD-8 — OpenTelemetry 全链路追踪

- **Binds:** 跨 Go/Python 调用链
- **Prevents:** 手动 trace_id 透传容易遗漏
- **Rule:** Go 和 Python 均接入 OTel SDK。gRPC interceptor 自动注入/提取 span；MCP 调用通过 HTTP header 自动传播；RabbitMQ message property 需手动实现 TextMapPropagator 注入/提取。trace_id 贯穿 Agent 调工具 → Worker 执行 → 状态广播 全链路。Jaeger v2 (OTel Collector 模式) 做可视化

### AD-9 — LiteLLM 统一多模型代理，LLM 调用限于 Agent Service

- **Binds:** Agent 推理、对话/叙事
- **Prevents:** Go 端手写 LLM 流式解析；多模型切换改代码；Worker 承担 LLM 职责打破纯计算边界
- **Rule:** 所有 LLM 调用走 Agent Service 的 LiteLLM（配置切换模型、内置 fallback、超时管理）。流式推送路径：Agent Service gRPC Stream → Master → WebSocket → 前端。Go 只透传，不做 LLM 逻辑。LLM 全不可用时：所有步骤默认 passed 直接推进，Counselor 返回不可用提示（可视化仍可用）

### AD-10 — JWT 认证在 Master，Worker 不验

- **Binds:** 认证鉴权
- **Prevents:** Worker 持 JWT 公钥或 Redis 连接验黑名单的双向耦合
- **Rule:** Go Master 验 JWT + Redis 黑名单。Worker 按 task_id 查 PG 获取完整上下文，不依赖 JWT。业务约束（所有权/可见性）在 Master 网关层检查（替代原 `require_result_access()`）

### AD-11 — 审计日志追加写不可篡改

- **Binds:** Autopilot 审计、因果对追溯
- **Prevents:** 审计数据被修改或删除导致追溯链断裂
- **Rule:** audit_log 表 INSERT-only，PG 权限 revoke UPDATE/DELETE from app_user。因果对数据结构：`{step, parameter, old_value, new_value, metric_before, metric_after, timestamp, trace_id}`。审计日志按月分区，12 个月后归档。仅 admin 角色可读

### AD-12 — Docker Compose 部署，预留 K8s 迁移路径

- **Binds:** 部署架构
- **Prevents:** K8s 对当前规模过重；架构锁定无法水平扩展
- **Rule:** Docker Compose 部署。Worker 配置全外部化（环境变量）、暴露 `/health` + `/ready` 端点。K8s 迁移最小改造：Worker 需 StatefulSet + PVC 绑定 `user_data/`（保证 Pod 重启后文件不丢），Master 和 Agent Service 用 Deployment

### AD-13 — 前端保持 Vue 3，Agent 对话栏自建，API 层需适配

- **Binds:** 前端架构
- **Prevents:** 全量重写 ROI 极低；通用 Chat 库不适配定制需求
- **Rule:** Vue 3 + Element Plus + D3.js 框架不变，API 层需适配（详见 AD-28）。Agent 对话栏自建组件（绑定 cluster、双向联动、叙事卡片、流式渲染）

**i18n 保留**：前端 vue-i18n 机制不变（composition mode + en-US/zh-CN + `src/i18n/locales/`），新增 Agent 对话栏相关翻译 key；后端错误消息统一英文（API response），前端负责翻译展示（详细 key 表见 AD-28）

**双向联动协议**：前端→Agent：用户点击 cluster → `POST /api/sessions/{id}/focus` `{cluster_id}` → Master 转发 Agent Service → Agent 注入上下文。Agent→前端：Agent 输出含 `<<cluster:123>>` 标记 → Master 解析 → WebSocket 推送 `{type:"cluster_highlight", cluster_id:123}` → 前端高亮对应 cluster

### AD-14 — Agent Service 负责任务全生命周期（创建→驱动→状态更新）

- **Binds:** tasks 表写入、任务状态管理
- **Prevents:** Master 创建任务但 Agent 不驱动导致任务悬挂；多服务写状态导致竞态
- **Rule:** Agent Service 负责任务全生命周期（**与 AD-34 协同**——uploading 阶段由 Master 写，queued 之后由 Agent Service 写；写权边界与并发互斥见 AD-35）：
  1. Master 完成鉴权 + 选 Worker + 转发文件 + 上传完成（见 AD-30/AD-34）→ gRPC `NotifyUploadComplete` 通知 Agent Service
  2. Agent Service 收到通知后写 PG `status=queued`（带 `version` 期望值，AD-35）+ 创建 LangGraph agent 实例 + 开始驱动
  3. Agent 调 MCP 工具执行步骤 → Agent 更新 PG 状态（带 `version` 期望值，`status_source='agent_decision'`，AD-35）
  4. 每次状态变更后通过 RabbitMQ `task.status` 广播

异常路径：Worker dead 时 Master 心跳超时 30s 后**直接**写 PG `tasks.status='failed'`，标注 `status_source='ops_force'`、`error_msg="Worker dead, forced fail by Master (timeout 30s)"`（带 `version` 期望值，AD-35 冲突时 ops_force 胜出）。审计日志区分"业务决策写入"和"运维强制写入"

### AD-15 — 全局调整作为新执行周期经 Master 重新调度

- **Binds:** 两层调整模型、路由一致性
- **Prevents:** Agent 直接重跑 step1-5 导致 Master 路由表过期；Master 不知道重跑发生无法管理资源
- **Rule:** 全局调整（step1-5 重跑）Agent 通过 gRPC 通知 Master 重新调度，**Master 生成新 `execution_id`** 重新入队 RabbitMQ。原 task_id 保持，execution_id 区分运行次数。**execution_id 由 Master 在任务 uploading→queued 转换时生成**（同时初始化为 1；后续每次全局调整 +1），PG 任务记录 `tasks.current_execution_id` 与 `tasks.execution_count` 维护。局部调整（step6）Agent 实例内部处理无需经 Master，不增 execution_count

### AD-16 — Worker 与 Agent Service 生命周期管理

- **Binds:** Worker/Agent Service 注册、心跳、故障转移
- **Prevents:** Worker/Agent 静默挂掉导致任务永远卡住；新实例上线无人知道
- **Rule:** Worker 和 Agent Service 启动时通过 gRPC 向 Master 注册。Worker 注册 `{worker_id, capacity}`，Agent Service 注册 `{agent_id}`。心跳间隔 10s，Master 3 次未收到（30s）标记 dead。Worker dead 时该 Worker 上运行中任务标记 failed（AD-14）、路由表标记失效。Agent Service dead 时其上活跃 agent 实例终止，用户收到通知后可恢复最近一次活跃会话（路由到新实例）

**优雅关停时序**（gRPC `PrepareShutdown` RPC 由 AD-3 定义）：
1. Master 收到 SIGTERM → 标记 draining，停止接受新任务，gRPC `PrepareShutdown` 通知所有 Worker/Agent Service
2. Worker 收到 `PrepareShutdown` 通知 → MCP Server 关闭 SSE 连接（发送 `{"type":"shutdown"}` 通知 Agent）→ 停止接受新 MCP 调用 → basic_cancel 停止消费新 command → 当前 step 执行完 → 发状态 → 手动 ack → 断开 gRPC
3. Agent Service 收到 `PrepareShutdown` 通知 → 完成当前 agent 推理轮次 + PG 写入 → 断开 MCP 连接 → 断开 gRPC
4. Master 等待所有 Worker/Agent Service 注销（超时 60s），然后关闭自身
5. Docker Compose: `stop_grace_period: 120s`

### AD-16a — Agent 会话管理与路由

- **Binds:** Agent 会话连续性、多会话并行
- **Prevents:** 会话路由到不同 Agent Service 实例导致对话上下文丢失
- **Rule:** Master 维护 `agent_sessions` PG 表（`session_id → agent_id`）。用户发起会话时 Master 查路由表选最空闲 Agent Service 实例，后续该会话 sticky 路由到同一实例。用户可查看某 task 的所有活跃会话，选择任一会话重连。Agent 实例空闲判定：任务执行完成但 5 小时无用户输入 → 释放资源（对话历史持久化到 PG）。用户回来 → 恢复最近一次活跃会话（加载历史继续）

### AD-17 — 内部通信安全与密钥管理

- **Binds:** Master-Worker gRPC、MCP、RabbitMQ、PG 连接
- **Prevents:** 内部流量明文传输导致横向渗透；密钥硬编码泄漏
- **Rule:** Master↔Worker gRPC 使用集群内部自签 CA 的 mTLS。MCP 调用在内部网络，不暴露外部。RabbitMQ/PG 连接启用 TLS。所有密钥通过环境变量注入，不写入代码或配置文件。生产环境建议使用 Docker Secrets 或 Vault

### AD-18 — 数据生命周期

- **Binds:** 任务过期、审计日志、Qdrant、Worker 文件
- **Prevents:** 数据无限增长；任务清除后 Qdrant 残留；Worker 文件孤岛
- **Rule:** private 任务 7 天过期（与 PRD 一致），清理由 Master 发起：PG 标记 purged_at → gRPC 通知持有该任务的 Worker 清理本地文件 → Qdrant 级联删除该任务的 embedding。审计日志按月分区，12 个月后归档至冷存储。Worker 故障后的文件清理在 Worker 恢复上线时由 Master 补发清理指令。Worker 故障时 Master 向用户发送邮件通知"任务因服务器故障丢失，请重新上传"

### AD-19 — 邮件/验证码服务归属 Go Master

- **Binds:** 验证码发送、过期通知
- **Prevents:** Worker 承担非计算职责打破职责边界；两套 SMTP 配置分散
- **Rule:** 邮件发送（验证码 + 过期通知）归属 Go Master。Master 持 SMTP 配置和 Redis 验证码存储，Worker 不涉及邮件逻辑

### AD-20 — 读取操作不经 Agent Service，直接走 Master → Worker

- **Binds:** 结果查询、文件下载、KG 查询、细分执行
- **Prevents:** 不需要 Agent 决策的操作过 Agent Service 增加延迟和复杂度
- **Rule:** 按是否需要 Agent 决策划分路径：

| 操作类型 | 需要Agent | 路径 | 说明 |
|---------|----------|------|------|
| 结果查询/文件下载/KG 查询/配置查询 | 否 | Master → Worker gRPC | 读取类操作，直接转发 |
| 细分执行（用户 UI 点击） | 否 | Master → Worker gRPC RunScript | 用户明确指令，不经 Agent |
| 细分执行（Agent 建议） | 是 | Agent → Worker MCP run_script | Agent 自主决定细分 |
| 任务列表/详情/初始化状态 | 否 | Master → PG | 纯查询，初始化状态查 Worker gRPC |
| Autopilot 流程推进 | 是 | Agent → Worker MCP run_script | Agent 读 SKILL.md 自主驱动 |
| 调参重跑 | 是 | Agent → Worker MCP run_script | Agent 决策 |

细分两条路径最终执行同一个 `refine_cluster.py` script，Worker 内部无区分——只是入口不同（gRPC vs MCP）。Worker gRPC service 暴露 `RunScript` RPC，让 Master 可直接调用 script（与 MCP run_script 对等，不同协议）

### AD-21 — Skill scripts 为自包含执行单元，script 返回统一 JSON 结构

- **Binds:** 注释流程步骤执行、Agent 调用 run_script
- **Prevents:** 现有 AnnotationWorkflow 7 个 step 方法重复 try/except/config-save 模式无法复用；为每个 step 定制 MCP 工具
- **Rule:** 每个 skill 的 scripts/ 目录下的脚本为自包含执行单元——自身负责前置条件检查、硬地板校验、结果输出。Worker 的 `run_script` 工具只做通用执行（调用脚本、捕获输出、超时管理），不理解任何 step 语义。

所有 script 需遵循统一输出格式（JSON stdout），便于 Agent 解析：

```json
{
  "success": true,
  "metrics": {"blast_hit_rate": 0.25, "n_homologs": 150},
  "output_files": ["gene_homolo_weight.csv"],
  "errors": [],
  "duration_s": 45.2
}
```

`success: false` 即硬地板失败或前置条件不满足——Agent 收到后自行调整策略。领域特定守卫（步骤顺序、硬地板下限、闭世界约束）均在 script 内部实现，Worker 不预定义

### AD-22 — PG 为运行时唯一真相，YAML 降级为 xener 子进程配置文件

- **Binds:** 任务状态、断点恢复、Worker 重启
- **Prevents:** 现有 YAML 双源真相问题（YAML 是运行时真相，PG 是事后镜像，可不一致）；Worker 重启后从不可靠的 YAML 恢复断点
- **Rule:** PG 为运行时唯一状态源。Worker step 完成后不发 PG（由 Agent Service 写，见 AD-14），但 Worker 可读 PG 获取断点信息。`data_info.yaml` 仅作为 xener 子进程的配置文件传入，不再作为状态存储。Worker 重启后从 PG 恢复断点，PG 不可用时 YAML 兜底交叉验证。移除 `migrate_yaml_tasks_to_db()` 迁移逻辑——新架构不兼容旧 YAML 任务

**Worker PG 只读范围**：Worker 通过 PG 只读连接读取 `tasks`（断点恢复 + task 上下文）、`step_executions`（前置步骤结果）、`upload_sessions`（文件块状态）。不读 `users`、`audit_log`、`agent_sessions` 等表。Worker PG 连接使用专用 `worker_readonly` 角色（`GRANT SELECT only ON tasks, step_executions, upload_sessions TO worker_readonly`，显式 `only` 不含 INSERT/UPDATE/DELETE/TRUNCATE），不允许写

### AD-23 — 代码迁移归属：鉴权切至 Master，Pipeline 重封装为 MCP 工具，Agent 全新编写

- **Binds:** 现有 `backend/` 代码库拆分迁移
- **Prevents:** 迁移时职责归属不清导致代码重复或遗漏；新架构与旧代码的接口错位
- **Rule:** 现有代码按以下归属迁移：

#### Go Master（全新代码库，不迁 Python）

| 来源 | 目标模块 | 迁移方式 |
|------|---------|---------|
| `api/routes/auth.py` | `internal/auth/` | Go 重写 |
| `middleware/auth.py` | `internal/auth/` | Go 重写 |
| `middleware/rate_limit.py` | `pkg/middleware/` | Go 重写（Gin 中间件 + DEV_MODE 开关） |
| `middleware/timeout.py` | `pkg/middleware/` | Go 重写（Gin middleware + context.WithTimeout） |
| `services/user_service.py` | `internal/auth/` | Go 重写 |
| `services/email_service.py` | `internal/mail/` | Go 重写 |
| `services/cleanup_service.py` | `internal/scheduler/` | Go 重写：Master 扫描过期 + gRPC 通知 Worker 清理 |
| `services/config_service.py` | `internal/gateway/` | Go 重写：Master 代理 → Worker gRPC 查询 |
| `api/routes/kg.py` | `internal/kg/` | Go 重写：只读代理转发外部 KG API |
| `api/routes/init.py` | `internal/gateway/` | Go 重写：Master 代理 → Worker gRPC 查询初始化状态 |
| `api/routes/files.py` | `internal/upload/` | Go 重写：边收边转（AD-30） |
| `api/routes/public_file.py` | `internal/gateway/` | Go 重写 |
| `api/routes/websocket.py` | `internal/ws/` | Go 重写：订阅 RabbitMQ `task.status` + WebSocket 管理 |
| `api/routes/tasks.py` | `internal/gateway/` + `internal/scheduler/` | Go 重写：创建→通知 Agent Service，列表/详情→PG，队列状态→调度器 |
| `api/routes/results.py` | `internal/gateway/` | Go 重写：代理 → Worker gRPC |
| `api/routes/refine.py` | `internal/gateway/` | Go 重写：代理 → Worker gRPC |
| `api/routes/config.py` | `internal/gateway/` | Go 重写：代理 → Worker gRPC |
| `services/file_handler.py` | `internal/upload/` | Go 重写：边收边转逻辑 |
| `services/websocket_manager.py` | `internal/ws/` | Go 重写：RabbitMQ 订阅 + 连接管理 |
| `models/user.py` | Go ORM / sqlc | Go 重写 |
| `models/auth_schemas.py` | Go structs | Go 重写 |
| `main.py` 队列重建逻辑 | `internal/scheduler/` | Go 重写：从 PG 读未完成任务重新入队 |
| `main.py` xener 初始化 | **废弃** | xener 初始化迁移到 xener skill 的脚本（不在 Worker 启动流程中） |
| `main.py` SPA 托管 | Nginx | Nginx 配置 |

#### Python Worker（通用 script 执行器，零领域逻辑）

**关键原则：** Worker 不内置任何 skill 特定代码（xener scripts、xener_engine 单例等都不在 Worker 中）。xener skill 的 scripts 由 skill 作者在 Agent 侧（`agent/skills/xener/scripts/`）提供，Worker 仅按路径执行。

| 来源 | 目标模块 | 迁移方式 |
|------|---------|---------|
| `services/annotation_workflow.py` | **废弃** | 由 xener skill 的 6 个独立 script 替代（位于 `agent/skills/xener/scripts/`） |
| `services/scheduler/task_runner.py` | 废弃 | agent 自主驱动替代 while 循环 |
| `services/scheduler/task_queue.py` | 废弃 | RabbitMQ 替代 |
| `services/refine_service.py` | **废弃** | 由 xener skill 的 `refine_cluster.py` 替代 |
| `services/task_service.py`（业务查询） | Worker `query_data` MCP 工具 | 迁移+适配（去 YAML fallback） |
| `core/xener_engine.py` | **废弃** | 由 xener skill 自行管理（不放在 Worker） |
| `core/config.py` | `core/config.py` | 重写 Settings |
| `core/database.py` | `core/database.py` | 重写（去 YAML 迁移逻辑，去 create_all，使用 worker_readonly 角色） |
| `models/task.py` | `shared/models/task.py` | 迁移+新增列 |
| `models/task_schemas.py` | `shared/models/schemas.py` | 迁移+适配 |
| (新增) | `mcp_server.py` | 新写：通用 MCP Server（run_script/read_file/write_file/list_files/query_data，路径由调用方提供） |
| (新增) | `script_runner.py` | 新写：通用 script 执行器（按 script_path 执行、捕获输出、超时管理、task_id 互斥） |

**Worker 启动时不做任何 xener 初始化。** xener 初始化发生在 xener skill 脚本首次调用时（由 Agent 通过 `run_script` 触发）。

#### Python Agent Service（通用 Skill-Agent）

| 模块 | 说明 |
|------|------|
| `agent/graph.py` | 新写：LangGraph agent 定义（通用 tool-calling 循环） |
| `agent/tools.py` | 新写：MCP Client 工具注册 + 动态生成 @tool 函数 |
| `agent/sessions.py` | 新写：会话管理、历史持久化、空闲超时释放 |
| `skill_loader.py` | 新写：通用 skill 机制（registry + 按需加载 + RAG 索引） |
| `audit.py` | 新写：因果对追加写 PG |
| `rag.py` | 新写：Qdrant embedding + 检索（因果对 + skill 文档） |
| `core/litellm_config.py` | 新写：LiteLLM 多模型配置 |
| `core/config.py` | 新写：Settings |
| `core/database.py` | 新写：AsyncEngine |

#### 共享代码

| 来源 | 目标 | 说明 |
|------|------|------|
| `models/task.py` | `shared/models/` | Worker + Agent Service 通过 monorepo 路径引用，Dockerfile 各自 COPY |

#### 废弃

| 来源 | 原因 |
|------|------|
| `models/verification_code.py` | 验证码全走 Redis，此模型废弃 |
| `quality_gate.py`（原计划新写） | QG 硬地板由 skill scripts/ 自行实现，不再需要独立 QG 模块 |

### AD-24 — 可观测性三支柱：Tracing + Metrics + Alerting

- **Binds:** 生产监控、故障诊断、性能调优
- **Prevents:** 只有 tracing 无法发现性能劣化；无告警导致故障被动发现
- **Rule:** OTel SDK 同时输出 tracing 和 metrics。Tracing 走 Jaeger v2；Metrics 走 Prometheus 拉取模式。核心指标：

| 指标组 | 具体指标 | 类型 | 来源 |
|--------|---------|------|------|
| Pipeline | step 执行耗时 | Histogram | Worker |
| Pipeline | QG 评估总次数 / 通过次数 | Counter | Agent Service |
| 队列 | RabbitMQ 队列深度、消息 age | Gauge | RabbitMQ Prometheus 插件 |
| 生命周期 | Worker/Agent Service 心跳延迟、在线实例数 | Gauge | Master |
| LLM | 调用延迟 P50/P99、错误率、token 消耗、成本 | Histogram/Counter | Agent Service |
| 基础设施 | PG 连接池使用率、Redis 内存、CPU/内存 | Gauge | 基础设施 |

告警规则：Worker 心跳超时 30s（与 dead 判定同步）、队列深度 > 10、LLM 超时率 > 30%、step 耗时 > P99 基线 2x。告警通道：日志 + Webhook。Alerting 规则存代码仓库 `deploy/alerting/`

### AD-25 — 任务状态机形式化定义

- **Binds:** Master 调度、Worker 执行、Agent Service 决策、前端展示
- **Prevents:** 三个服务各自硬编码状态转换导致不一致；非法状态转换无法检测
- **Rule:** 任务状态定义为有限状态机，写入 `proto/task_state.proto`，三个服务共享生成代码做校验。状态集：

```
uploading → queued → init → get_gene_weight → mapping → get_topk_gene → cell_annotation → saving → finished
                 ↑                                                                ├→ failed
                 │                                                                ├→ timeout
                 └→ uploading                                                       └→ cancelled
```

`uploading`：文件上传进行中（仅对任务所有者可见，不出现在公共列表）。上传完成 → `queued`；上传超时 1h 或取消 → `failed`/`cancelled`

`get_markers` 不再作为独立步骤，init 步骤合并其功能。终态（failed/timeout/cancelled）可从任意状态到达

转换触发者与守卫：

| 转换 | 触发者 | 守卫 |
|------|--------|------|
| (新) → uploading | 用户提交 → Master | 分配 Worker + 创建工作区路径 |
| uploading → queued | Master（上传完成） | 所有块已接收 + MD5 校验通过 |
| uploading → failed | Master（上传超时 1h） | — |
| uploading → cancelled | 用户 → Master | — |
| queued → init | Master → Agent Service | Worker 已注册且有余量 |
| step_n → step_n+1 | Agent Service（LLM 判断达标） | 无硬性守卫，LLM 自行决定 |
| step_n → step_n（重跑） | Agent Service（LLM 判断不达标） | 无硬性守卫——重试上限由各 skill SKILL.md 定义，agent 自行遵守。Master 全局超时 30min 为唯一硬性安全天花板 |
| step_n → step_1（全局调整） | Agent → Master 重调度 | 新 execution_id 生成 |
| any → failed | Agent Service / Master | Agent 判断无法推进 或 Worker dead |
| any → timeout | Master | 超过全局超时 30min |
| any → cancelled | 用户 → Master | 任务未 finished |

全局超时 30min，Master 通过 PG `tasks.submit_time` + 定时扫描检测。非法转换抛异常并记审计日志

### AD-26 — RabbitMQ 任务分发的消息幂等

- **Binds:** RabbitMQ `task.dispatch` 消息投递
- **Prevents:** RabbitMQ at-least-once 投递导致同一任务被 Agent Service 重复创建
- **Rule:** 每条 RabbitMQ 消息携带 `message_id`（UUID v7）放入 AMQP `properties.message_id`。Agent Service 消费时先查 PG `processed_messages` 表（message_id 为 PK）：不存在 → 执行 → 写入 → ack；存在 → 跳过 → ack。`processed_messages` TTL 1h，由 pg_cron 每小时清理 `DELETE WHERE processed_at < now() - interval '1 hour'`。超过 1h 的重复投递：任务已是终态（failed/timeout），查 PG 任务状态即可拦截。MCP 同步调用天然无重复投递问题，不适用本 AD

### AD-27 — 多服务开发工作流与 CI/CD

- **Binds:** 本地开发、CI 流水线、proto 变更同步、版本一致性
- **Prevents:** proto 变更导致三个服务生成代码不同步；本地开发无法同时运行全部依赖
- **Rule:**

**(1) Proto 同步**：共享 `proto/` 目录，CI 在 proto PR 合并时自动生成 Go/Python 代码并分别创建服务 PR。服务版本号跟随 proto 版本（semver）

**(2) 本地开发**：`deploy/docker-compose.dev.yml` 一键启动 PG + Redis + RabbitMQ + Qdrant。Master: `cd master && go run cmd/server/main.go`。Worker: `cd worker && python main.py`。Agent: `cd agent && python main.py`。`.env.dev` 统一本地配置模板

**(3) CI 流水线**：`proto lint → proto 生成代码 → Go build+test → Python lint+test → Docker build → 集成测试`

**(4) Docker 镜像版本**：`{service}:{proto_major}-{git_short_sha}`

**(5) Shared models**：`shared/models/` 变更触发 Worker + Agent Service 的测试

**(6) 启动顺序**：`docker-compose` 配置 depends_on 含 `condition: service_healthy`——Master 必须先于 Worker/Agent Service 起来（Master 跑迁移、注册中心、空闲容量表）；Worker/Agent Service 起来时只做版本检查 + 注册，不阻塞 Master

### AD-28 — 前端适配范围

- **Binds:** Vue 3 前端与后端 API 对接
- **Prevents:** "前端不变"的误导；API 契约不明确
- **Rule:** 前端框架不变（Vue 3 + Element Plus + D3.js），但 API 层必须适配：

| 变更项 | 现状 | 新架构 |
|--------|------|--------|
| API baseURL | 直连 `localhost:8000` | 切换到 Master（同域名，Nginx 代理） |
| WebSocket 消息格式 | 旧 FastAPI 扁平格式 | 统一 `{type, task_id, payload}`（payload 含完整状态快照） |
| 新增 WebSocket 通道 | 无 | Agent 流式推送通道 |
| 结果下载 | 直连 backend | 经 Master 路由转发 |
| JWT 格式 | 旧 Python 签发 | Master Go 签发（payload 兼容） |
| apiClient | Axios 直连 FastAPI | baseURL 改为 Master |
| `api/results.js` | 部分用裸 axios | 全部切到 apiClient |
| `api/upload.js` | 自定义 uploadClient | baseURL 切 Master，适配边收边转 |
| `api/config.js` | 用裸 axios | 切到 apiClient 或标注公开端点 |
| 错误格式 | `{detail: "..."}` | OpenAPI spec 统一 |

**i18n 保留**：前端 i18n 机制不变（Vue-i18n + `src/i18n/locales/`），新增 Agent 对话栏相关翻译 key。后端错误消息统一英文（API response），前端负责翻译展示

WebSocket 重连：步骤状态用全量快照渲染（非增量），重连后前端调 `GET /api/tasks/{id}/status` 拿完整状态。Agent 流式推送断线后调 `GET /api/sessions/{id}/latest` 拿已有叙事。WebSocket 连续 3 次重连失败后降级为 HTTP 轮询（5s 间隔），WebSocket 恢复后自动切回。所有 API 契约通过 OpenAPI spec 驱动

### AD-29 — Schema 迁移管理

- **Binds:** PG schema 变更、多服务共享数据库、部署可靠性
- **Prevents:** `create_all` 无法 ALTER 已有列导致 schema 漂移；多服务各自建表产生冲突
- **Rule:** Go Master 使用 golang-migrate 管理迁移脚本，Master 启动时独占执行迁移。Python Worker 和 Agent Service 启动时只检查 `schema_migrations` 表版本是否匹配，不执行迁移。迁移脚本存 `deploy/migrations/`，按时间戳命名。禁止 `create_all` 或 ORM auto-migrate

### AD-30 — 文件上传：边收边转 + 断点续查

- **Binds:** h5ad/fasta 上传、Master→Worker 文件传输、任务创建时序
- **Prevents:** Master 暂存 GB 级文件占用磁盘；两次全量传输延迟；上传期间 PG 无记录导致用户丢失上传进度
- **Rule:**

**分块策略**：>100MB 自动分块（5MB/块），≤100MB 整体上传不分块（与 PRD 一致）

**上传流程**：

```
1. 前端提交表单 → POST /api/tasks → Master 创建任务(PG status=uploading) + 分配 Worker + 创建上传目标路径 + 生成 execution_id=1
   → 返回 {task_id, worker_id, execution_id}
2. 前端按 task_id 逐块上传 → PUT /api/upload/{task_id}/chunk/{index}
   → 每块携带 md5 校验字段 → Master 校验 MD5 → 标记已接收 → gRPC streaming 转发到目标 Worker
   → ≤100MB 文件：整体上传，不分块（单次 PUT）
3. 断线恢复 → GET /api/upload/{task_id}/status → 返回 {received_chunks, missing_chunks}
   → 前端重传缺失块
4. 所有块完成 → Master 确认 → Master gRPC NotifyUploadComplete(task_id, execution_id) → Agent Service
   → Agent Service 写 PG status=queued（WHERE version=expected, AD-35）→ 启动 LangGraph agent → 广播 task.status
```

**uploading 状态占 capacity 槽位**（与 AD-2 一致）：uploading 开始即占 Worker 一个 capacity 槽位，任务全程持有同一 Worker，Worker 工作区路径随即确定

**Master 不暂存文件**：收到块后立即 gRPC streaming 转发 Worker，Master 只维护块接收状态（PG `upload_chunks` 表：task_id, chunk_index, received, md5）。转发失败整块重传（内网，不需要断点续传）

**uploading 状态**（新增状态机状态）：
- 任务对所有者可见（显示上传进度），不出现在公共任务列表
- Master 定时扫描 uploading 超过 1h 的任务，标记 failed + 通知 Worker 清理部分文件
- 用户可取消 uploading 状态任务（POST /api/tasks/{task_id}/cancel）

### AD-31 — 任务取消传播链

- **Binds:** 取消操作跨服务传播
- **Prevents:** 用户取消后 Agent/Worker 继续执行导致资源浪费和结果残留
- **Rule:** 取消信号从 Master 向下游逐级传播：

```
用户 → POST /api/tasks/{id}/cancel → Master
  → Master 写 PG status=cancelled (status_source=user_cancel, AD-35) + RabbitMQ task.status 广播
  → Master gRPC CancelTask(task_id) → Agent Service
    → Agent Service: LangGraph state 标记 cancelled，停止当前推理轮次
    → Agent Service: 立刻中断在飞的 MCP HTTP+SSE 调用（abort HTTP request, AD-33）→ 不再调 run_script
  → Master gRPC CancelTask(task_id) → Worker
    → Worker script_runner: 查 task_id→PID 进程表 → terminate + kill 子进程 → 清理部分输出文件
  → Agent Service gRPC Stream → Master → WebSocket → 前端: "任务已取消"
```

Worker `script_runner` 维护正在执行的进程表（task_id → PID）。收到 CancelTask RPC 时查找 PID 并 terminate（SIGTERM），5s 后若进程仍存活则 kill（SIGKILL）。清理：删除该 task 工作区中的部分输出文件（保留上传的原始 h5ad/fasta）

**uploading 状态的取消**：Master 不下发 gRPC CancelTask（Worker 尚无 PID 进程表项，Agent 尚未启动），仅写 PG status=cancelled + 通知 Worker 清理已上传的部分文件 + 释放 capacity 槽位

### AD-32 — 脚本调用契约统一：gRPC RunScript ≡ MCP run_script

- **Binds:** Worker 对外暴露的两种调用入口——Master→Worker gRPC `RunScript` 与 Agent→Worker MCP `run_script`
- **Prevents:** 两条入口产出不可比较的返回（字段命名、超时语义、错误码不一致），导致上下游各自按 AD-20 拼接时数据不兼容
- **Rule:** 两条入口的入参/出参/超时/错误码共用同一 protobuf 描述（定义在 `shared/proto/mcp_tools.proto` 中，由 AD-4 / AD-27 共同维护），具体契约：

| 字段 | 类型 | 含义 |
|------|------|------|
| `script_path` | string | Agent/Master 拼写，Worker 校验必须在 `skill_path_allowlist`（注册表）中 |
| `params` | JSON | 脚本入参 |
| `task_id` | string | 绑定任务，用于 PID 互斥表（AD-2） |
| `execution_id` | int64 | 当前执行周期（AD-15） |
| `message_id` | string (UUID v7) | 重试幂等键（AD-33） |
| `timeout_s` | int32 | 软超时；硬超时由 Worker 全局兜底 30min |

返回统一 `{success, metrics, output_files, errors, duration_s, message_id}`。错误码：`SCRIPT_NOT_FOUND` / `TASK_BUSY` / `TIMEOUT` / `INVALID_ARGUMENT` / `INTERNAL`。Worker 内部 `script_runner` 不区分调用方——gRPC 与 MCP 共用同一段执行代码，**仅 transport 层不同**

### AD-33 — MCP 同步调用的取消传播与重试幂等

- **Binds:** Agent Service ↔ Worker 的 MCP HTTP+SSE 长连接；SSE 断线重试场景
- **Prevents:** (1) SSE 断线 → Agent 重试 → Worker `running_scripts` 互斥表已存在旧条目 → 第二次调用返回 `TASK_BUSY` 错误但 Agent 误判为脚本失败；(2) Master CancelTask → Agent 收到但无法中断在飞 HTTP+SSE → Worker 脚本继续跑完浪费资源
- **Rule:**

**(1) 重试幂等**：`run_script` 入参带 `message_id`（UUID v7，AD-32）。Worker 收到调用时先查 `processed_messages`（TTL 1h，AD-26）——存在且属于同一 task_id+script_path+params 哈希 → 立即返回缓存的成功响应，不重启子进程。Agent 端 SSE 断线重连后重发**同一 message_id**，Worker 端去重

**(2) 取消传播**：MCP 协议层在 HTTP/SSE 之上承载取消信号。Agent Service 收到 Master gRPC `CancelTask` 后，立刻调用 Worker MCP 端点 `POST /mcp/cancel` `{task_id, message_id}` 关闭在飞 HTTP 连接。Worker 收到后查 `running_scripts` 表，对应 PID 走 AD-31 流程（SIGTERM → 5s → SIGKILL）。MCP 客户端库（Python `mcp` SDK）需支持 cancel context 传播

**(3) running_scripts 互斥表的反转语义**：`running_scripts` 中存的是**已确认在飞**的执行——若 `message_id` 命中已存在条目但 params 不同，Worker 返回 `MESSAGE_REPLAYED`（不是 `TASK_BUSY`），让 Agent 端能区分协议错误与脚本失败

### AD-34 — uploading→queued 通知路径与状态写权

- **Binds:** 上传完成事件从 Master 到 Agent Service 的传递；PG 任务记录在 uploading→queued 转换时的写权
- **Prevents:** (1) AD-30 提"通知 Agent Service"但未指定走 gRPC 还是 RabbitMQ——两个团队实现不兼容；(2) AD-14 提 Agent 负责任务全生命周期，但 uploading 阶段由 Master 写 PG 记录——uploading→queued 转换时由谁写 PG 不明确
- **Rule:**

**(1) 通知路径**：Master 走 gRPC（不复用 RabbitMQ task.dispatch）——定义 `NotifyUploadComplete(task_id, execution_id)` RPC，Agent Service 注册时声明。Master 在上传完成时调用，Agent 收到后启动 LangGraph agent 并写 PG status=queued

**(2) PG 写权**：uploading 阶段 PG 记录由 Master 写（status=uploading、worker_id、upload_chunks）；uploading→queued 转换由 Agent Service 写（status=queued、execution_id 确认、session 创建）——两个写者用 AD-35 的 `version` 列做并发控制

**(3) execution_id 流转**：execution_id 在 Master 分配 Worker 时生成（uploading 开始即写入 tasks.execution_id=1，AD-15），上传完成通知 Agent 时随 RPC 一起带过去。Agent 不重新生成

### AD-35 — tasks.status 双写互斥与运维强制写

- **Binds:** `tasks.status` 列在两个写者（Agent Service 业务写 vs Master 运维写）之间的并发控制；版本号管理
- **Prevents:** (1) Agent 正在写 `status=saving` 与 Master 运维写 `status=failed`（Worker dead）并发时，后写者覆盖前写者无审计，追溯链断裂；(2) 错误消息语义重叠（业务失败 vs 运维失败都写 failed，无法区分）
- **Rule:**

**(1) version 列**：`tasks` 表加 `version BIGINT NOT NULL DEFAULT 0` 列。所有写者 UPDATE 必须带 `WHERE version = :expected_version`；UPDATE 成功后 `version = expected + 1`。冲突时（affected_rows = 0）写者重读 + 重试或放弃（带审计）

**(2) status_source 列**：`tasks` 表加 `status_source TEXT` 列，标识写者类别：
- `agent_decision` — Agent Service 业务写
- `ops_force` — Master 运维写（Worker dead、Master 强杀、全局超时）
- `user_cancel` — 用户主动取消
- `system_init` — Master 初始创建

**(3) 冲突仲裁**：双写冲突时 `ops_force` 优先——Master 运维写覆盖 Agent 业务写并记审计 `audit_log` 表（reason、prev_status、prev_source）。Agent 业务写检测到被覆盖时不强反转，仅记审计（视为运维介入）

**(4) error_msg 列语义**：`error_msg` 仅在 `status IN ('failed', 'timeout', 'cancelled')` 时填写；运维写必填 `error_msg`，业务写可选

### AD-36 — 前端响应式断点（移动端适配）

- **Binds:** 前端断点统一为三档：桌面 >1024px / 平板 768-1024px / 移动 <768px；共享交互组件（UmapCanvas/TopNav/CurtainDrawer 等）的触摸支持集中实现，各页面域（Lab/Report/内容页）仅做布局级适配
- **Prevents:** 各页面各自实现断点导致漂移；共享组件（UMAP 被 Lab+Report 共用）的触摸逻辑在各页面重复且互相冲突
- **Rule:** 断点常量定义在 design-tokens.css；新增页面级适配必须复用 useBreakpoint；共享组件的触摸改造在 Epic 24.0 hub 中一次性完成

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| 命名 — Go | PascalCase 导出，camelCase 私有，包名小写单词 |
| 命名 — Python | snake_case 函数/变量，PascalCase 类，模块全小写 |
| 命名 — Proto | PascalCase service/message，snake_case field |
| 命名 — API | `/api/{resource}` 复数名词，操作 kebab-case，查询参数 snake_case |
| 数据格式 | JSON 字段 snake_case，日期 ISO 8601，错误 `{detail: "..."}` |
| 状态 & 变更 | Agent Service 业务写 + Master 运维写；`tasks.version` 控制并发；`tasks.status_source` 标识写者（AD-35） |
| 脚本调用契约 | gRPC RunScript 与 MCP run_script 字段集、超时、错误码统一（AD-32）；MCP 调用携带 message_id 做重试幂等（AD-33） |
| 追踪 | OTel trace_id 贯穿全链路，gRPC/MCP 自动传播，RabbitMQ 手动传播 |
| 认证 | Master 统一验 JWT，Worker 不验；可见性检查在 Master 网关层 |
| 日志 | 结构化 JSON 日志，含 trace_id / worker_id / task_id / execution_id，输出 stdout 供 Docker 收集 |
| 迁移期 JWT | 新旧服务共享 JWT_SECRET；Go user_id 用 float64 兼容 Python int；Redis 黑名单 key 格式统一 |

## Stack

| Name | Version | 钉版理由 |
| --- | --- | --- |
| Go | 1.24+ | Gin 1.12 minimum Go 1.24，gRPC-Go 1.79+ 编译要求 |
| Gin | 1.10+ | 当前 stable（2026-07） |
| gRPC-Go | 1.72+ | 当前 stable，覆盖 otelgrpc v1.44 兼容矩阵 |
| opentelemetry-go-contrib | v1.44+ | 含 otelgrpc 子包，实测兼容 gRPC-Go 1.79+ |
| Python | 3.12+ | LangGraph / MCP / LiteLLM 实际约束（3.11 EOL 临近） |
| LangGraph | latest | 钉到 0.5+ |
| MCP SDK (Python) | >=1.27,<2.0 | 避开 v1→v2 切换窗口（v2.0 stable 4 周后发布，含破坏性变更） |
| SQLAlchemy 2.0 | 2.0+ (asyncpg) | 与现有 `requirements.txt` 对齐 |
| LiteLLM | >=1.80,<2.0 | 1.90.x stable，2.x 重写 stream API |
| xener | 外部 wheel | 不变 |
| RabbitMQ | 4.1+ | 当前 LTS，3.x 已 EOL |
| Redis | 7.4+ | 当前 stable OSS，7.4 末班 7.x 模块完整 |
| PostgreSQL | 16+ | 16.14 stable，17/18 升级路径在 ADR 备选 |
| Qdrant | 1.10+ | 1.8+ 太旧，1.10+ 覆盖 v1.10~v1.14 |
| OpenTelemetry | SDK latest (Go + Python) | OTel Go/Python SDK latest（实际 1.40+/1.30+） |
| Jaeger | v2.10+ (OTel Collector 模式) | v1 已 EOL，v2 是当前 |
| Prometheus | 3.0+ | 2.x 已 EOL，3.x 是当前 stable（3.12.0） |
| Grafana | 11.6+ LTS | 10.x EOL，11.6 是当前 LTS（13.x 是滚动版） |
| golang-migrate | 4.17+ | 不变 |
| Vue 3 | 3.4+ | 不变 |
| Element Plus | 2.7+ | 不变 |
| D3.js | 7.9+ | 不变 |
| Docker Compose | CLI 5.0+ / Spec >=3.8 | CLI 已进入 5.x，Spec 3.8 兼容；区分 file format 与 binary |
| Protobuf | proto3 | 不变 |

## Structural Seed

```mermaid
graph TB
    subgraph Client
        FE[Vue 3 SPA]
    end

    subgraph Master["Go Master (Gin)"]
        GW[API Gateway + JWT Auth + 限流 + 可见性检查]
        SCH[Scheduler → RabbitMQ]
        KG_SVC[KG Service 只读代理 → 外部KG]
        WS_MGR[WebSocket Manager ← RabbitMQ task.status]
        ROUTE[Task Router → PG路由表]
        MAIL[Mail Service 验证码+通知]
        UPLOAD[边收边转 Upload → Worker gRPC]
    end

    subgraph MQ["消息层"]
        RMQ[RabbitMQ 4.1]
    end

    subgraph AgentX["Agent Service X (Python + LangGraph)"]
        AG_X[LangGraph Agent]
        MCP_CLI_X[MCP Client]
    end

    subgraph AgentY["Agent Service Y (Python + LangGraph)"]
        AG_Y[LangGraph Agent]
        MCP_CLI_Y[MCP Client]
    end

    subgraph WorkerA["Worker A (Python MCP Server)"]
        MCP_SRV_A[MCP Server — 工具注册]
        PIPE_A[Pipeline Step 执行]
        SUB_A[xener 子进程]
        FS_A[本地 user_data/]
    end

    subgraph WorkerB["Worker B (Python MCP Server)"]
        MCP_SRV_B[MCP Server — 工具注册]
        PIPE_B[Pipeline Step 执行]
        SUB_B[xener 子进程]
        FS_B[本地 user_data/]
    end

    subgraph Storage["存储层"]
        PG[(PostgreSQL)]
        QD[(Qdrant)]
        RD[(Redis 缓存)]
    end

    FE -->|HTTPS/WS| GW
    GW --> SCH
    SCH -->|task.dispatch| RMQ
    RMQ -->|consume 任务| AG_X
    RMQ -->|consume 任务| AG_Y
    AG_X --> MCP_CLI_X
    AG_Y --> MCP_CLI_Y
    MCP_CLI_X -->|MCP HTTP+SSE| MCP_SRV_A
    MCP_CLI_X -->|MCP HTTP+SSE| MCP_SRV_B
    MCP_CLI_Y -->|MCP HTTP+SSE| MCP_SRV_A
    MCP_CLI_Y -->|MCP HTTP+SSE| MCP_SRV_B
    MCP_SRV_A --> PIPE_A
    MCP_SRV_B --> PIPE_B
    PIPE_A --> SUB_A
    PIPE_B --> SUB_B
    AG_X -->|gRPC Stream token流| WS_MGR
    AG_Y -->|gRPC Stream token流| WS_MGR
    AG_X -->|状态变更| RMQ
    AG_Y -->|状态变更| RMQ
    RMQ -->|task.status| WS_MGR
    WS_MGR --> FE
    AG_X --> PG
    AG_Y --> PG
    AG_X --> QD
    AG_Y --> QD
    GW --> ROUTE
    ROUTE -->|gRPC 读取结果/文件| MCP_SRV_A
    ROUTE -->|gRPC 读取结果/文件| MCP_SRV_B
    GW --> UPLOAD
    UPLOAD -->|gRPC streaming 边收边转| MCP_SRV_A
    UPLOAD -->|gRPC streaming 边收边转| MCP_SRV_B
    GW --> MAIL
    GW --> KG_SVC
```

```text
web4xener/
  master/                          # Go Master (全新代码库)
    cmd/server/main.go
    internal/
      gateway/                     # Gin 路由 + 中间件(限流/超时/CORS)
      auth/                        # JWT 验证 + Redis 黑名单
      scheduler/                   # 任务调度 → RabbitMQ
      router/                      # task→worker 路由表(PG)
      session_router/              # session→agent_service 路由表(PG)
      kg/                          # KG 只读代理(转发外部API)
      ws/                          # WebSocket 管理 ← RabbitMQ task.status
      upload/                      # 边收边转 → Worker gRPC streaming
      mail/                        # 验证码 + 过期通知(SMTP)
      proto/                       # gRPC proto 生成代码
    pkg/
      middleware/                  # 限流、超时、CORS
    go.mod
    Dockerfile

  agent/                           # Agent Service (Python + LangGraph)
    main.py                        # 入口：gRPC server + RabbitMQ consumer
    agent/
      graph.py                     # LangGraph agent 定义 (通用 tool-calling loop)
      tools.py                     # MCP Client 工具注册 + 动态 @tool
      sessions.py                  # 会话管理 + 历史持久化 + 空闲释放
    skills/                        # Skill 仓库（遵循 Agent Skills 规范）
      xener/                       # 细胞注释 skill（从 .opencode/skills/xener/ 迁移）
        SKILL.md                   # 决策矩阵 + 步骤定义 + 硬地板阈值 + 重试上限
        references/                # 详细文档（RAG 检索）
        workflows/                 # 可选：工作流模板
        scripts/                   # xener skill 脚本（由 Agent 通过 gRPC WriteFile push 到 Worker 工作区）
          step1_init.py
          step2_weight.py
          step3_mapping.py
          step4_topk.py
          step5_annotate.py       # 含闭世界约束检查
          step6_saving.py
          refine_cluster.py
      # 未来: rna-velocity/, trajectory/, ...
    skill_loader.py                # 通用 skill 机制：registry + 按需加载 + RAG 索引
    audit.py                       # 审计日志追加写(PG)
    rag.py                         # Qdrant embedding + 检索（因果对 + skill 文档）
    core/
      config.py                    # Settings
      database.py                  # AsyncEngine
      litellm_config.py            # LiteLLM 多模型配置
    api/                           # gRPC service 实现
    Dockerfile

  worker/                          # Python Worker (通用 MCP Server + script 执行器，零领域逻辑)
    main.py                        # 入口：gRPC server + MCP Server
    mcp_server.py                  # 通用 MCP Server：run_script(script_path, params, task_id) / read_file / write_file / list_files / query_data
    script_runner.py               # 通用 script 执行器：按 script_path 执行、JSON 输出解析、超时管理、task_id 互斥
    core/
      config.py                    # Settings
      database.py                  # AsyncEngine (只读，worker_readonly 角色)
    api/                           # gRPC service 实现
    # 不包含 skills/ 目录——skill scripts 由 Agent 部署到 user_data/{task}/skills/{skill_name}/
    Dockerfile

  shared/                          # 跨服务共享代码
    models/
      task.py                      # SQLAlchemy Task 模型
      schemas.py                   # Pydantic schemas

  proto/                           # 共享 Protobuf 定义
    task.proto
    task_state.proto               # 状态机枚举 + 转换矩阵
    agent.proto
    worker.proto

  frontend/                        # Vue 3 (框架不变，API 层适配)
    src/

  deploy/                          # 部署配置
    docker-compose.yml
    docker-compose.dev.yml          # 本地开发：PG+Redis+RabbitMQ+Qdrant
    .env.example
    .env.dev
    nginx.conf
    migrations/                     # golang-migrate 迁移脚本
    alerting/                       # Prometheus 告警规则 + Grafana dashboard JSON

  user_data/                       # 运行时 Docker volume 挂载到 Worker
```

## Capability → Architecture Map

| Capability / Area | Lives in | Governed by |
| --- | --- | --- |
| 认证鉴权 | Master gateway/auth | AD-1, AD-10 |
| 验证码/邮件 | Master mail/ | AD-19 |
| 任务提交与调度 | Master scheduler + RabbitMQ | AD-3, AD-14 |
| 文件上传 | Master 边收边转 + 断点续查 + uploading 状态 | AD-30 |
| 任务创建 | Master(PG uploading) → Agent Service(queued) | AD-14, AD-30 |
| 任务状态管理 | Agent Service 全生命周期 | AD-14 |
| Pipeline 执行 | Worker 通用 run_script + skill scripts/ | AD-4, AD-5, AD-21 |
| Autopilot 决策 + 用户对话 | Agent Service 通用 Skill-Agent | AD-4, AD-9 |
| 结果/文件读取 | Master → Worker gRPC | AD-2, AD-20 |
| 细分执行(UI) | Master → Worker gRPC RunScript | AD-20 |
| 细分执行(Agent) | Agent → Worker MCP run_script | AD-20 |
| Agent 会话路由 | Master session_router/ | AD-3, AD-16a |
| 状态广播 | Agent → RabbitMQ → Master ws/ | AD-3, AD-14 |
| 审计日志 | PG audit_log | AD-11 |
| RAG 记忆 | Qdrant + Agent Service rag.py | AD-7 |
| KG 查询 | Master kg/ → 外部 API | AD-7 |
| 全链路追踪 | OTel (Master + Agent + Worker) | AD-8 |
| 数据生命周期 | Master 发起 + Worker 执行 | AD-18 |
| Worker 生命周期 | Master router/ + gRPC 心跳 | AD-16 |
| Agent Service 生命周期 | Master session_router/ + gRPC 心跳 | AD-16 |
| QG 硬地板 | skill scripts/ 内部实现 | AD-4, AD-21 |
| LLM 降级 | Agent Service：硬地板生效 + 弹性评估跳过 | AD-4, AD-9 |
| 两层调整 | 局部 Agent 内部 + 全局经 Master 重调度 | AD-14, AD-15 |
| 运行时状态真相 | PG 唯一真相，YAML 降级为 xener 配置 | AD-22 |
| 代码迁移归属 | 鉴权→Master，Pipeline→skill scripts，Agent→新写 | AD-23 |
| 前端 | Vue 3 SPA + API 适配 | AD-13, AD-28 |
| 部署 | Docker Compose | AD-12, AD-27 |
| 安全 | mTLS + 环境变量密钥 | AD-17 |
| 可观测性 | OTel Tracing + Prometheus Metrics + Grafana + Alerting | AD-8, AD-24 |
| 任务状态机 | proto 定义 + 生成代码校验 + uploading 状态 | AD-25 |
| 消息幂等 | processed_messages + 任务终态拦截 | AD-26 |
| 开发工作流 | docker-compose.dev.yml + proto CI + shared models | AD-27 |
| Schema 迁移 | golang-migrate，Master 独占执行 | AD-29 |
| 文件上传 | 边收边转 + 断点续查 + MD5 + uploading 状态 | AD-30 |
| 任务取消 | Master → Agent + Worker CancelTask 传播 | AD-31 |
| 脚本调用契约 | gRPC RunScript ≡ MCP run_script，proto 共享 | AD-32 |
| MCP 取消与重试幂等 | message_id 去重 + MCP cancel context | AD-33 |
| uploading 完成通知 | Master gRPC NotifyUploadComplete → Agent | AD-34 |
| tasks.status 写权 | version + status_source 双写互斥 | AD-35 |

## Deferred

| 决策 | 原因 |
| --- | --- |
| Worker 自动伸缩（HPA 等效） | 当前规模手动扩容足够，迁 K8s 时再引入 |
| 会话持久化具体 schema | PG JSONB 已确定，表结构在 story 级别设计 |
| Agent 对话栏前端组件细节 | UX 规格已定义，组件拆分在 story 级别设计 |
| gRPC proto 完整字段 | 最小骨架需在编码前产出，**关键契约**（MCP 工具、task.status、CancelTask）已在 AD-32/33/34 锁定；其余字段在 story 级别填充 |
| Worker 间文件迁移 | Worker 故障后文件丢失可接受，跨 Worker 迁移暂不实现 |
| **前端 Pinia 状态管理** | **PRD 硬约束**：当前**仅 ReportPage** 使用 Pinia store（其余保持 `ref()` 单例）——**新组件继续禁用 Pinia**，统一用 composable 单例（`useXxx.js`）；全局迁移待状态复杂度进一步上升时再启动 |
| KG API 代理实现细节 | 架构模式已定（Master只读代理转发），CSR矩阵编码在 story 级别设计 |
| Agent Service 实例内并发模型 | LangGraph 内部管理，story 级别设计 |
