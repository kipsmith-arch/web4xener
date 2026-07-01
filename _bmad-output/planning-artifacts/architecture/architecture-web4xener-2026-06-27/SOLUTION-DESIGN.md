# Xener 生信算法平台 — 系统方案设计

## 1. 系统概述

Xener 是面向植物单细胞转录组数据分析的算法平台，核心能力是细胞类型注释和细分。本方案将系统从 Python 单体升级为 **Go Master + Python Worker(MCP Server) + Agent Service(MCP Client + LangGraph)** 分布式架构，支持多 Worker 并行、AI Agent Autopilot 值守优化、全链路追踪，面向生产级可靠性设计。

### 1.1 设计目标

| 目标 | 度量 |
|------|------|
| Worker 水平扩展 | 1→N Worker 线性扩容，无需改架构 |
| Agent 自主值守 | 全流程不阻塞等用户，step 执行硬性安全上限 10 次 |
| 全链路可追溯 | trace_id 串联 Go→Python 全调用链 |
| 面试可辩护 | 每个技术选型有 trade-off 可讲 |

---

## 2. 架构全景

```
                         ┌──────────────┐
                         │   Nginx      │
                         │   80/443     │
                         └──────┬───────┘
                                │ HTTPS
                         ┌──────▼───────┐
                         │  Go Master   │
                         │  ┌──────────┐│
              ┌──────────┤  │ Gin API  ││
              │  HTTPS   │  │ Gateway  ││
              │          │  ├──────────┤│
              │          │  │Scheduler ││──── RabbitMQ ────┐
              │          │  ├──────────┤│                   │
              │          │  │Router    ││            ┌──────▼──────┐
              │          │  ├──────────┤│            │ Agent Svc X │
              │          │  │Session   ││            │ LangGraph   │
              │          │  │Router    ││            │ MCP Client  │
              │          │  ├──────────┤│            └──────┬──────┘
              │          │  │KG Proxy  ││─── 外部KG        │ MCP
              │          │  ├──────────┤│            ┌──────▼──────┐
              │          │  │Mail Svc  ││─── SMTP    │  Worker A   │
              │          │  ├──────────┤│            │  MCP Server │
              │          │  │WebSocket ││            │  xener子进程│
              │          │  │← RMQ     ││            │  user_data/ │
              │          │  ├──────────┤│            └──────┬──────┘
              │          │  │Upload    ││── gRPC ──→        │
              │          │  │边收边转   ││            ┌──────▼──────┐
              │          │  └──────────┘│            │  Worker B   │
              │          └──────┬───────┘            │  MCP Server │
              │                 │ gRPC (mTLS)        └──────┬──────┘
              │                 │                     读/写 │
         ┌────▼─────┐    ┌─────▼────────────────────────────▼──────────┐
         │ Vue 3    │    │             存储层                           │
         │ SPA      │    │  ┌─────────┐ ┌───────┐ ┌───────────┐       │
         └──────────┘    │  │ PG 16   │ │Qdrant │ │ Redis 7.4 │       │
                         │  │(源+审计)│ │(向量) │ │(缓存)     │       │
                         │  └─────────┘ └───────┘ └───────────┘       │
                         └─────────────────────────────────────────────┘
```

### 2.1 核心设计原则

| 原则 | 体现 |
|------|------|
| **职责分离** | Go 管"指挥"，Python MCP Server 管"计算"，LangGraph 管"思考"，Qdrant 管"向量" |
| **同位计算** | Worker 文件与执行同位，大文件零搬运 |
| **Agent 透明调用** | MCP 让 Agent 以为在本地调函数，实际执行在远程 Worker |
| **按需演进** | Docker Compose 起点，架构预留 K8s 迁移路径；代码迁移采用并行切换 |

---

## 3. 技术选型与决策

### 3.1 为什么 Go + Python 双栈？

| 维度 | Go (Master) | Python (Worker) |
|------|-------------|-----------------|
| 并发 | goroutine 天然高并发，无 GIL | GIL 限制但计算走子进程 |
| 生态 | Gin/gRPC/OTel 成熟 | xener/scanpy/LiteLLM 只有 Python |
| 启动 | 毫秒级 | 秒级 |
| 类型安全 | 强类型编译期检查 | 运行时 |

**面试话术**：网关层选 Go 因为高并发无 GIL、强类型编译期防错、启动毫秒级适合无状态网关；计算层选 Python 因为生信生态只有 Python。各取所长，gRPC 是天然桥梁。

### 3.2 为什么 RabbitMQ 而不是 Kafka？

| 维度 | RabbitMQ | Kafka |
|------|----------|-------|
| 定位 | 任务队列 | 流式日志 |
| 吞吐 | 万级 TPS | 百万级 TPS |
| 持久化 | 消息级确认 | 分区日志 |
| 适合场景 | 任务可靠投递 | 多团队数据流 |

**面试话术**：我们量级是 10 并发任务，差了 4-5 个数量级。RabbitMQ 的消息确认和死信队列保证任务不丢，按场景选中间件体现判断力。

### 3.3 为什么 MCP 而不是自研 gRPC 代理？

| 维度 | MCP | gRPC 代理 |
|------|-----|----------|
| 工具注册 | Worker 动态注册，Agent 自动发现 | 每个工具改三处代码（proto+stub+@tool） |
| 胶水代码 | LangGraph MCP adapter 现成 | 每个工具写包装函数 |
| 生态兼容 | Claude Code / 任何 MCP 客户端直接接入 | 只能自己用 |
| 面试叙事 | 用行业标准解耦 Agent 和执行环境 | 可能被追问"为什么不用 MCP" |

**面试话术**：Agent 和执行环境需要标准接口解耦，MCP 是 Anthropic 主导的开放标准，恰好解决动态工具注册和透明远程调用问题。自研 gRPC 代理能工作但每次加工具改三处代码，MCP 零胶水。选标准而非造轮子体现判断力。

### 3.4 为什么 Qdrant 而不是 pgvector？

| 维度 | Qdrant | pgvector |
|------|--------|----------|
| 职责 | 专注向量检索 | 耦合在 PG 里 |
| 独立扩容 | 可以 | 扩容即扩 PG |
| 混合检索 | 原生支持 | 需手写 SQL |

**面试话术**：向量检索与关系存储职责不同——Qdrant 独立扩容不影响主库。pgvector 把两种工作负载绑在一起，一损俱损。

### 3.5 为什么 Master-Worker 同位而非共享存储？

| 方案 | 文件处理 | 架构复杂度 |
|------|---------|-----------|
| 共享存储 (JuiceFS/NFS) | FUSE 开销，首次读大文件等同下载 | 多维护 JuiceFS + MinIO |
| MinIO 显式下载上传 | 每次执行搬运 GB 级文件 | 多维护 MinIO |
| **Worker 同位** | 零搬运，xener 零改造 | 仅需路由表 |

**面试话术**：h5ad 文件 GB 级且全量读写，不存在"只读一部分"的优化空间。Worker 同位 = 零搬运 + xener 零改造，代价是 Worker 故障数据丢失，但我们的场景可接受。

---

## 4. Agent 架构

### 4.1 通用 Skill-Agent + 通用执行器

Agent Service 运行**通用 LangGraph agent**（tool-calling loop），不包含任何领域特定逻辑。Worker 是**通用 script 执行器**，也不包含领域特定逻辑。所有领域知识来自 skill（遵循 [Agent Skills 规范](https://agentskills.io)，与 Claude Code skill 兼容）。

**Skill 加载机制**（通用，零领域定制）：

| 层级 | 内容 | 何时加载 |
|------|------|---------|
| Registry | 所有 skill 的 name + description | Agent 启动时，始终在 system prompt |
| Core | SKILL.md 全文 | agent 判断需要时，追加到会话 context |
| Reference | references/ 下的详细文档 | 推理中按需 RAG 检索（Qdrant，按 skill_name 过滤） |

Agent 自行判断何时需要哪个 skill（基于 registry + 用户意图），无需代码调度。新增 skill 只需在 `skills/` 下加目录，零代码改动。

**RAG 数据隔离**：Qdrant 因果对 embedding 按 `user_id` 做 payload filter——用户只检索自己的因果对。Skill reference 文档全局共享（无 user_id 过滤）。任务清除时级联删除该用户该任务的 embedding。

```
Agent 启动 → skill_loader 扫描 skills/ → 生成 registry 注入 system prompt

用户发起会话(task_id=123)
  → Master 查路由表 → task_123 在 Worker_A
  → Master 通知 Agent Service {task_id, worker_id, session_id, user_id, params...}
  → Agent Service:
      session 已存在？→ 加载历史，恢复会话
      新会话？→ 创建 agent 实例 + MCP 连接 Worker_A
  → Agent 读 registry → 判断需要 xener skill → 加载 SKILL.md → 自主驱动：

  Agent 推理（基于 SKILL.md）：第一步是 init，参数从 task params 取
  Agent 调用 run_script(script_path="user_data/123/skills/xener/step1_init.py", params={config: "config.yaml"}, task_id=123)
    → MCP → Worker_A 执行 script → 返回 JSON {success, metrics, output_files}
    → metrics: n_clusters=15 → SKILL.md 说 >0 是硬地板 → 通过
    → LLM 弹性评估：簇大小分布合理 → 达标
  Agent 推理：下一步是 get_gene_weight
  Agent 调用 run_script(script_path="user_data/123/skills/xener/step2_weight.py", params={config: "config.yaml"}, task_id=123)
    → 返回 JSON → 硬地板通过 → 推进
  Agent 推理：下一步是 mapping
  Agent 调用 run_script(script_path="user_data/123/skills/xener/step3_mapping.py", params={config: "config.yaml"}, task_id=123)
    → 返回 JSON → blast_hit_rate=0.25 → LLM 评估偏低
  Agent 推理（读 SKILL.md self-tuning-protocol）：降低 pident 重跑
  Agent 调用 run_script(script_path="user_data/123/skills/xener/step3_mapping.py", params={config: "config.yaml", pident: 40, baseline: "prev_outdir"}, task_id=123)
    → 返回 JSON → blast_hit_rate=0.4 → 改善 → 推进
  ...
  Agent 调用 run_script(script_path="user_data/123/skills/xener/step6_saving.py", params={config: "config.yaml"}, task_id=123)
    → 完成 → 更新 PG 状态 → 广播状态变更

  用户：cluster 3 为什么注释成 mesophyll？
  Agent 查询审计日志 + RAG 检索相关 skill 文档 → 组织回复 → 流式推送
```

**关键**：跟 Claude Code 用 xener skill 一模一样——Agent 读 SKILL.md 知道调什么 script、传什么参数。唯一区别是 Bash 换成 `run_script`。守卫在 script 内部实现，Worker 不预定义。

### 4.2 Worker 通用 MCP 工具集

Worker 不暴露领域特定工具（如 execute_step），只暴露通用执行能力，与 Claude Code 的 Bash/Read/Write 等工具对等：

| MCP 工具 | 等价 Claude Code 工具 | 参数 | 返回值 |
|----------|---------------------|------|--------|
| `run_script` | Bash | `{script_path, params, task_id}` | `{success, stdout, metrics, output_files, errors, duration_s}` |
| `read_file` | Read | `{task_id, path}` | `{content}` |
| `write_file` | Write | `{task_id, path, content}` | `{success}` |
| `list_files` | Glob | `{task_id, pattern}` | `{files: [{name, size, mtime}]}` |
| `query_data` | — | `{task_id, data_type}` | `{records}` |

**`run_script` 是核心工具**——Agent 读 SKILL.md 知道该调什么 script、传什么参数（script_path 指向已部署到 Worker 工作区的脚本文件）。Worker 不感知 skill 名称，路径由 Agent 负责部署 + 提供。

**script 输出统一 JSON 格式**（所有 skill 的 scripts/ 都遵循）：

```json
{
  "success": true,
  "metrics": {"blast_hit_rate": 0.25, "n_homologs": 150},
  "output_files": ["gene_homolo_weight.csv"],
  "errors": [],
  "duration_s": 45.2
}
```

`success: false` = 硬地板失败或前置条件不满足——Agent 收到后自行调整策略。

**守卫在 script 内部实现**（详见 AD-21）：
- 步骤顺序 → script 检查前置条件，不满足返回 `{success: false, errors: ["step3 requires step2 output"]}`
- 硬地板 → script 检查 metrics 下限，不满足返回 `{success: false, errors: ["blast_hit_rate=0"]}`
- 闭世界约束 → xener 的 script 内部实现
- Worker 只提供通用防护：script 不存在返回错误、超时中断

**分层质量评估**（详见 AD-4）：script 内硬地板 + agent 层 LLM 弹性评估。硬地板不通过 → script 返回 success:false；通过 → agent 结合 SKILL.md 知识弹性评估。LLM 降级时硬地板仍生效，弹性评估跳过（默认 passed 推进）。

**Worker PG 只读范围**：Worker 通过 PG 只读连接读取 `tasks`（断点恢复+上下文）、`step_executions`（前置步骤结果）、`upload_sessions`（文件块状态）。不读 `users`、`audit_log`、`agent_sessions` 等表。使用专用 `worker_readonly` 角色（GRANT SELECT ON 上述三表），不允许写。

### 4.3 状态一致性保证

| 问题 | 解决方案 |
|------|---------|
| Agent 独占任务状态写入 | Agent Service 负责任务全生命周期（创建→驱动→状态更新），Worker 通过 MCP 返回结果，不写 PG 状态 |
| Worker dead 状态悬挂 | Master 心跳超时 30s 直接写 PG `failed`，标注运维强制写入 |
| 全局调整路由表过期 | 全局调整经 Master 重新调度，生成新 execution_id |
| PG+Qdrant 跨存储一致性 | PG 事务原子提交 → Qdrant 异步写入（最终一致性，失败记补偿日志重试） |

---

## 5. 通信路径

```
路径 1: 任务分发
  用户提交 → Master(鉴权+选Worker+创建PG任务uploading) → 边收边转文件 → 上传完成 → PG status→queued → RabbitMQ task.dispatch → Agent Service 消费
  → Agent Service 创建 agent 实例 + 开始驱动

路径 2: Autopilot 决策循环（同步）
  Agent 读 SKILL.md → 调 MCP run_script → Worker 执行 script → 返回 JSON → Agent 判断 → 调下一个 script

路径 3: 用户对话驱动
  用户 → Master → Agent Service → MCP run_script → Worker 执行 → 结果返回 → Agent 推理 → gRPC Stream → Master → WebSocket → 前端

路径 4: Agent 流式推送
  Agent Service → gRPC Stream → Master → WebSocket → 前端（逐 token）

路径 5: 状态广播
  Agent Service(写 PG 后) → RabbitMQ task.status → Master → WebSocket → 前端

路径 6: 结果/文件读取 + 细分 + 初始化状态查询（不经 Agent）
  前端 → Master → 查路由表 → gRPC Worker.RunScript 或 gRPC 数据读取 → 响应原路返回
  （细分双路径：UI 发起走此路径，Agent 发起走路径 2 的 MCP run_script）
  （初始化状态查询：Master→PG 查 tasks 表，或 gRPC→Worker 查初始化状态）

路径 7: 全局调整重调度
  Agent → gRPC 通知 Master → Master 重新入队 RabbitMQ → Agent Service 消费 → 新 execution_id

路径 8: Worker/Agent Service 心跳
  Worker/Agent → gRPC 心跳(10s) → Master → 路由表维护

路径 8a: Agent Service gRPC RPCs（Master→Agent Service 控制面）
  StreamTokens: Agent → Master 流式推送叙事 token
  CancelTask: Master 通知 Agent 取消任务（LangGraph state 标记 cancelled）
  FocusCluster: Master 转发前端 cluster 聚焦请求 → Agent 注入上下文
  PrepareShutdown: Master 通知 Agent 优雅关停

路径 9: 文件上传（边收边转 + 断点续查）
  前端 POST /api/tasks → Master 创建任务(uploading) + 分配 Worker
  前端 PUT /api/upload/{task_id}/chunk/{index} → Master MD5校验 → gRPC streaming 转发 Worker
  断线恢复: GET /api/upload/{task_id}/status → 返回缺失块 → 重传
  上传完成 → Master 通知 Agent Service → status→queued

路径 10: 队列状态查询
  前端 GET /api/queue/status → Master → 返回 {queue_depth, active_workers, available_slots, estimated_wait_s}
  （数据来源：RabbitMQ API + Master 内存 Worker 负载表）

路径 11: 管理员操作
  管理员 → Master /api/admin/* (JWT is_admin=true) → 任务列表/用户管理/Worker状态/审计日志/手动清理/系统配置
  所有管理员操作写 PG admin_actions 审计表

路径 12: 双向联动（cluster 聚焦/高亮）
  前端→Agent: 用户点击 cluster → POST /api/sessions/{id}/focus {cluster_id} → Master 转发 Agent Service → Agent 注入上下文
  Agent→前端: Agent 输出含 <<cluster:123>> 标记 → Master 解析 → WebSocket 推送 {type:"cluster_highlight", cluster_id:123} → 前端高亮
```

---

## 6. 可靠性设计

### 6.1 降级策略

| 故障场景 | 降级行为 |
|---------|---------|
| RabbitMQ 不可用 | Master 退化为内存队列（容量 100），Autopilot 暂停，降级事件记 PG，恢复后自动切回 |
| LLM 全不可用 | QG 硬地板仍生效（代码判定），弹性评估跳过（默认 passed 推进），Counselor 提示不可用 |
| Worker 心跳超时 | 3 次（30s）标记 dead，Master 直接写 PG `failed` |
| 外部 KG 不可用 | KG 查询返回错误，Agent 标注疑点继续推进 |
| Agent Service dead | 活跃 agent 实例终止，用户可恢复最近会话（路由到新实例） |
| WebSocket 连接失败 | 连续 3 次重连失败 → 降级 HTTP 轮询（5s 间隔），WebSocket 恢复后自动切回 |

### 6.2 优雅关停

关停时序：
1. Master 收 SIGTERM → 标记 draining → 停止接受新任务 → gRPC 通知所有 Worker/Agent Service `PrepareShutdown`
2. Worker → MCP Server 关闭 SSE 连接（发 `{"type":"shutdown"}` 通知 Agent）→ 停止接受新 MCP 调用 → 当前 step 执行完 → 发状态 → 断开 gRPC
3. Agent Service → 完成当前推理轮次 + PG 写入 → 断开 MCP → 断开 gRPC
4. Master 等待所有 Worker/Agent Service 注销（超时 60s）→ 关闭自身
5. Docker Compose `stop_grace_period: 120s`

### 6.3 数据一致性

| 场景 | 保证 |
|------|------|
| 任务状态 | Agent Service 单一写入者 + PG 先写 + RabbitMQ 广播后发 |
| 审计日志 | INSERT-only + PG 权限 revoke UPDATE/DELETE |
| PG 唯一真相 → YAML 仅为 xener 配置 | Worker 断点从 PG 恢复 |
| PG + Qdrant | PG 事务原子 → Qdrant 异步最终一致 → 任务清除时级联删 |
| 任务创建 | Master 选 Worker + 转文件 → Agent Service 写 PG（创建和驱动同一方，不存在悬挂） |

**step_executions 表**：记录每 step 执行细节，表结构 `{task_id, execution_id, step_name, status, started_at, finished_at, duration_s, metrics(JSONB), output_files(JSONB), errors(JSONB), debug_info(JSONB), trace_id}`。Agent Service 每完成一个 step 写入一行。`debug_info` 存储原 `debug_params.yaml` 内容（参数快照），YAML 不再是状态存储。

---

## 7. 安全设计

| 层 | 措施 |
|----|------|
| 外部入口 | Nginx HTTPS 终止 → Go Master（唯一入口），Worker 不监听公网可达端口 |
| 认证 | JWT HS256 + Redis 黑名单，Master 统一验证 |
| 内部通信 | gRPC mTLS（集群内部自签 CA）；MCP 在内部网络 |
| 数据库 | TLS 连接，app_user 权限最小化 |
| 密钥 | 全部环境变量注入，不硬编码 |
| KG | Master 只读代理，Worker 不持底层凭证 |
| 迁移期 JWT | 新旧服务共享 JWT_SECRET；Go user_id 用 float64；Redis 黑名单 key 格式统一 |

---

## 8. 扩容路径

```
当前: Docker Compose (1 Master + N Worker 手动扩容)
  │
  │ Worker 不够 → docker compose up --scale worker=N
  │ Agent 不够 → docker compose up --scale agent=M
  │
  ▼
下一阶段: K8s
  │
  │ 迁移条件: Worker > 5 或需要自动伸缩
  │ 迁移成本: Worker 需 StatefulSet + PVC 绑定 user_data/
  │           Master/Agent 用 Deployment
  │
  ▼
远期: 按模块拆微服务
   │
   │ 拆分条件: 团队 > 3 人
   │ 候选: File Service（对象存储统一管理）
```

---

## 9. 面试高频问题预案

### Q: 为什么用 Go 和 Python 两种语言？
Go 解决高并发网关层的类型安全和启动速度问题，Python 复用生信计算生态。gRPC 是两者间的标准桥梁。

### Q: 为什么不用 Kafka？
量级是 10 并发任务，Kafka 面向百万级 TPS。按场景选中间件体现判断力。

### Q: 为什么用 MCP 而不是自研代理？
Agent 和执行环境需要标准接口解耦。MCP 是开放标准，动态工具注册零胶水代码，任何 MCP 客户端都能驱动 Worker。

### Q: Worker 故障数据丢失怎么办？
接受丢失——标记 failed。h5ad 文件 GB 级且全量读写，共享存储搬运开销不可接受。这是有意识的 trade-off。

### Q: Agent 怎么保证不进入死循环？
跟 Claude Code 一样——SKILL.md 壊议了重试上限，agent 自行管理。script 返回的 metrics 不改善时 agent 自然停止。 Worker 的 `run_script` 提供超时中断作为安全兜底。

### Q: 为什么是通用 agent + skill 而不是三 Agent（QG/Optimizer/Counselor）？
三 Agent 是旧架构没有真正 agent 框架时的逻辑拆分。通用 agent + skill 才是正确架构：agent 是通用的推理+执行引擎，skill 是可插拔的领域知识。这跟 Claude Code 一样——Claude Code 本身不懂 xener，但加载 xener skill 后就能自主驱动注释流程。新增能力只需加 skill 目录，零代码改动。

### Q: Agent 降级怎么办？
LLM 全不可用时 QG 硬地板（工具层代码判定）仍生效挡致命错误，弹性评估跳过（默认 passed 推进），对话功能提示不可用。确定性守卫兜底，流程不卡住。

### Q: 任务状态谁写？
Agent Service 负责任务全生命周期——创建、驱动、状态更新。Worker 只返回执行结果不写状态。Worker dead 时 Master 有权直接写 failed（运维强制写入，审计日志标注）。

---

## 10. 现有代码迁移方案

### 10.1 迁移策略

**并行运行 + 功能开关切换。** 旧 `backend/` 保持运行，新服务逐个上线后切换流量。

### 10.2 代码归属映射

详见 ARCHITECTURE-SPINE AD-23。

### 10.3 核心重封装：Pipeline → skill scripts/

| 现有 | 新架构 |
|------|--------|
| 7 个 step 方法各自 try/except/config-save | skill scripts/（自含守卫 + 统一 JSON 辐出） |
| 无 QG 评估，只有 success | script 内硬地板 + agent 弹性评估（详见 AD-4） |
| YAML 是运行时真相 | PG 为唯一真相，YAML 仅作 xener 配置 |
| while 循环驱动 | Agent 自主调 run_script（跟 Claude Code 用 skill 一模一样） |
| 串行不可中断 | 每步独立 run_script，Agent 可随时调整 |

**前端 i18n 保留**：Vue-i18n 机制 + `src/i18n/locales/` 不变，新增 Agent 对话栏相关翻译 key。后端 API 错误消息统一英文，前端负责翻译展示。

### 10.4 切换策略

```
阶段 1: 新服务并行运行
  ├── 旧 backend/ 继续服务现有流量
  ├── Go Master 上线（只代理到旧 backend，验证网关层）
  └── 功能开关：新任务路由到新 Worker

阶段 2: Pipeline 切换
  ├── 新 Worker + Agent Service 上线
  ├── 新任务走新路径，旧任务继续在旧 backend 完成
  └── 双写验证：新 PG 数据与旧 YAML 交叉比对

阶段 3: 切断旧系统
  ├── 所有流量走新路径
  ├── 旧 backend/ 下线
  └── 移除功能开关代码
```

---

## 11. 可观测性设计

### 11.1 三支柱

| 支柱 | 工具 | 覆盖范围 |
|------|------|---------|
| Tracing | OTel SDK + Jaeger v2 | 全链路请求追踪 |
| Metrics | OTel SDK + Prometheus | 服务级 + 业务级指标 |
| Alerting | Prometheus Alertmanager + Webhook | 故障自动发现 |

### 11.2 核心指标

| 指标组 | 指标 | 类型 | 来源 |
|--------|------|------|------|
| Pipeline | step 执行耗时 | Histogram | Worker |
| Pipeline | QG 评估总次数 / 通过次数 | Counter | Agent Service |
| 队列 | RabbitMQ 队列深度 | Gauge | RabbitMQ |
| 生命周期 | Worker/Agent 心跳延迟 | Gauge | Master |
| LLM | 调用延迟 P50/P99 | Histogram | Agent Service |
| LLM | 错误率、token 消耗 | Counter | Agent Service |

### 11.3 告警规则

| 告警 | 条件 | 级别 |
|------|------|------|
| Worker 死亡 | 心跳超时 30s | Critical |
| 队列堆积 | 深度 > 10 | Warning |
| LLM 超时 | 错误率 > 30% | Warning |
| Step 异常耗时 | > P99 基线 2x | Info |

---

## 12. 任务状态机

### 12.1 状态定义

```
uploading → queued → init → get_gene_weight → mapping → get_topk_gene → cell_annotation → saving → finished
                 ↑                                                                ├→ failed
                 │                                                                ├→ timeout
                 └→ uploading                                                       └→ cancelled
```

`uploading`：文件上传进行中（仅对任务所有者可见）。`get_markers` 不再作为独立步骤，init 合并其功能。终态可从任意状态到达。

### 12.2 转换触发者

| 转换 | 触发者 | 守卫 |
|------|--------|------|
| (新) → uploading | 用户提交 → Master | 分配 Worker + 创建工作区 |
| uploading → queued | Master（上传完成） | 所有块接收 + MD5 通过 |
| uploading → failed | Master（上传超时 1h） | — |
| uploading → cancelled | 用户 → Master | — |
| queued → init | Master → Agent Service | Worker 已注册且有余量 |
| step_n → step_n+1 | Agent Service（LLM 判断达标） | 无硬性守卫 |
| step_n → step_n（重跑） | Agent Service（LLM 判断不达标） | 重试上限由 SKILL.md 定义，agent 自行遵守。30min 全局超时为唯一硬性安全天花板 |
| step_n → step_1（全局调整） | Agent → Master 重调度 | 新 execution_id |
| any → failed | Agent / Master | Agent 判断无法推进 或 Worker dead |
| any → timeout | Master | 超过 30min |
| any → cancelled | 用户 → Master | 任务未 finished |

### 12.3 execution_id 语义

execution_id 在 Agent Service 创建任务记录时生成。全局调整时生成新 execution_id，旧 execution_id 的记录保留供审计回溯。

---

## 13. 消息幂等性

RabbitMQ `task.dispatch` 的 at-least-once 投递需处理重复消息：

1. 每条消息携带 `message_id`（UUID v7）放入 AMQP `properties.message_id`
2. Agent Service 消费时先查 PG `processed_messages` 表：不存在→执行→写入→ack；存在→跳过→ack
3. `processed_messages` TTL 1h，pg_cron 每小时清理
4. 超过 1h 的重复投递：任务已是终态，查 PG 任务状态拦截

MCP 同步调用天然无重复投递问题。

---

## 14. 开发工作流与 Schema 管理

### 14.1 本地开发

```bash
docker compose -f deploy/docker-compose.dev.yml up -d
cd master && go run cmd/server/main.go
cd worker && python main.py
cd agent && python main.py
```

### 14.2 Proto 变更流程

Proto PR 合并 → CI 自动生成 Go/Python 代码 → 分别创建服务 PR。

### 14.3 CI 流水线

```
proto lint → proto 生成 → Go build+test → Python lint+test → Docker build → 集成测试
```

### 14.4 Schema 迁移

Go Master 使用 golang-migrate，Master 启动时独占执行迁移。Python 服务只检查版本匹配，不执行迁移。禁止 `create_all`。
