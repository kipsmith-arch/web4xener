---
stepsCompleted: [1, 2, 3, 4]
lastStep: 4
status: 'draft'
validationNote: 'v4.1 并行重排：50 stories，20/20 FR 覆盖保留，35 AD 全映射。每个 Epic 附 3 人并行编排方案（依赖图 + 轮次表 + 接口契约），story 重编号为 {epic}.{Track}{N}（如 18.A1）按 track 分组。v4.1 由 v4.0 的 5 人并行收敛为 3 人并行（Track A~C），story 内容/AC 不变，仅重组 track 归属与轮次。'
createdAt: '2026-07-01'
updatedAt: '2026-07-02 (v4.1 3人并行重排)'
revisionNote: 'v4.1：基于 v4.0 收敛为 3 人并行开发场景（Dev A~C）。每个 Epic 拆为 3 track，track 内串行、track 间并行；轮次表重算（每轮最多 3 story）。story 重编号为 Track-based（A~C），原 v4.0 的 5 track（A~E）按亲和性合并为 3 track。接口契约先行原则保留，FR/NFR/AD 覆盖关系不变。'
inputDocuments:
  - name: prd.md (v5.0)
    path: _bmad-output/planning-artifacts/prd.md
  - name: architecture-spine (v3.1, 35 AD)
    path: _bmad-output/planning-artifacts/architecture/architecture-web4xener-2026-06-27/ARCHITECTURE-SPINE.md
  - name: project-context.md
    path: _bmad-output/project-context.md
  - name: design.md (原始算法 spec)
    path: design.md
priorityNote: 'Epic 18 (前端重构) 在当前 Python FastAPI 单体上交付，可立即用于论文配图；Epic 19-23 是后续分布式架构升级路径。Worker 不内置任何 skill 特定代码——所有 skill scripts 由 skill 作者通过 Agent 侧 SKILL.md 提供。'
uxSource: 'PRD §5.0~§5.6（页面设计）作为 UX 临时源，含 ReportPage/ReportHeader/CurtainDrawer/Section*/UmapCanvas/矢量导出等具体规格'
parallelismNote: 'v4.1 假设 3 人团队（Dev A~C），仅 Epic 内编排（不跨 Epic 联动）。每 Epic 拆为 3 track，track 内串行、track 间并行；轮次间靠"接口契约"解耦，不靠"等待完成"。每轮最多 3 个并行 story（一人一个）。'
---

# Xener生信算法Web应用 — Epic Breakdown v2（分布式架构升级路径）

## Overview

本文档记录从单体架构（Python FastAPI + Vue 3）升级到分布式架构（Go Master + Python Worker/MCP Server + Python Agent Service）的 Epic 拆分。

**核心原则：**
- Epic 18（前端重构）独立于后端改造，可在**当前单体**上交付，立即产出论文配图
- Epic 19-23 形成分布式架构升级路径：先建 Go Master 入口→通信层骨架→Worker/Agent 并行实现→运维可观测性
- 旧文档 `epics.md` (Epic 1-17) 保留为单体架构实现记录，本文档不重复

**关键架构原则（Worker 不内置 skill）：**
- Worker 是"哑执行器"——不感知任何 skill（xener 或其他）的领域逻辑
- Skill（SKILL.md + scripts + reference docs）由 skill 作者维护，位于 `agent/skills/{skill_name}/`
- Agent 通过 MCP `run_script` 工具调用 Worker 执行 skill 的 scripts
- Worker 仅暴露通用工具集（run_script/read_file/write_file/list_files/query_data）
- 这意味着 Epic 21 不包含"skill scripts 拆分"Story（v3.1 原 Story 21.2 已废弃，v4.0 中无对应 track）

**v4.1 并行编排原则（3 人团队，仅 Epic 内编排）：**
- 每个 Epic 拆为 3 条 track（Dev A~C），track 内串行、track 间并行
- 每个 Epic 开头有"并行编排方案"章节：依赖图 + 轮次表 + 接口契约 + 关键路径
- Story 重编号为 `{epic}.{Track}{N}`（如 `18.A1`、`19.B3`）；story 按依赖逻辑顺序排列，**编排方案轮次表为权威并行顺序**（同一 track 的 story 由同一 Dev 串行认领）
- **接口契约先行**：R1 启动前先对齐 schema/signature/props，使各 track 不需"等待完成"即可开工
- 原则：每轮最多 3 个并行 story（一人一个）；轮次表中有"联调/集成准备"表示该 track 当轮无新 story 但参与联调
- 长关键路径上的 story 拆为更细粒度（如 19.5a→B3+B4+B5，19.9→B5+C2）
- 跨 Epic 依赖仅在 story 的"基础前置"字段标注，不做跨 Epic 并行编排

## Requirements Inventory

### Functional Requirements (从 PRD v5.0 + Architecture Spine + UI-REDESIGN 提取)

```
FR18: Go Master 服务核心
  - Gin API 网关 + JWT 鉴权 + 限流 + 超时 + CORS
  - 验证码 + 邮件服务（SMTP + Redis 验证码存储）
  - 任务调度 → RabbitMQ producer（task_id 路由、Worker 选优 least-loaded）
  - 边收边转上传（gRPC streaming → Worker）+ uploading 状态 + 断点续查 + MD5
  - 结果/文件/KG/配置 读取代理 → Worker gRPC
  - Agent 会话路由（session_id → agent_service 表）
  - WebSocket → 订阅 RabbitMQ task.status fanout
  - 管理员端点 /api/admin/* + admin_actions 审计
  - 队列状态 API /api/queue/status
  - golang-migrate 启动独占执行（禁止 create_all）
  - 状态机 proto 生成代码校验（含 uploading 状态）

FR19: Python Worker (MCP Server)
  - MCP Server 通用工具集：run_script / read_file / write_file / list_files / query_data
  - gRPC Server 同进程（共享 script_runner）
  - script_runner 维护 task_id → PID 进程表实现 task_id 级互斥
  - **Worker 不内置任何 skill 特定脚本**——所有 step 逻辑由 skill 作者通过 SKILL.md + 脚本提供，由 Agent 通过通用 run_script 工具调用
  - 统一 JSON 输出格式（success/metrics/output_files/errors/duration_s）
  - 闭世界约束由 skill 脚本内部实现（Worker 不感知）
  - PG 只读连接（worker_readonly 角色）
  - YAML 降级为 xener 配置文件（移除 migrate_yaml_tasks_to_db）
  - CancelTask RPC → 查 PID → terminate + kill(5s) → 清理部分输出
  - gRPC 注册 + 心跳上报 capacity

FR20: Python Agent Service (MCP Client)
  - LangGraph 通用 agent（tool-calling loop）
  - skill_loader 三层：Registry 启动注入 / Core 按需加载 SKILL.md / Reference RAG 检索
  - MCP Client 动态发现 Worker 工具 → @tool 函数
  - LiteLLM 多模型代理 + fallback + 超时
  - 分层质量评估：script 硬地板 + agent 弹性评估
  - Autopilot：单向推进、SKILL.md 定义重试上限、30min 全局超时
  - candidate_annotation 闭世界约束
  - 审计日志写入 PG step_executions（JSONB）
  - 因果对写入 Qdrant（user_id payload filter）
  - 会话管理：agent_sessions PG 表（JSONB）+ 5h 空闲释放 + 恢复
  - gRPC RPCs：StreamTokens / CancelTask / FocusCluster / PrepareShutdown

FR21: ~~Skill Scripts 拆分~~ → **废弃（本项目无定制 skill 脚本）**
  - 原 FR21 描述 Worker 侧拆分 annotation_workflow.py 为 6 个 xener 脚本
  - 经架构澄清：Worker 仅为通用 script 执行器，不内置任何 skill 特定代码
  - xener skill 的 scripts 由 skill 作者提供，位于 `agent/skills/xener/scripts/`（Agent 侧）
  - 通过 MCP `run_script` 工具调用，Worker 不感知脚本语义
  - **本 FR 在 Epic 21 中无对应 Story；skill scripts 由 skill 作者与 Agent Skill Loader 协同提供**

FR22: Agent Autopilot 值守
  - 单向推进（不能回滚到更早步骤）
  - 分层质量评估：script 硬地板（确定性）+ agent 弹性评估（LLM）
  - SKILL.md 定义每步重试上限，Agent 自行遵守
  - 30min 全局超时为唯一硬性安全天花板
  - 疑点推进（深层问题记录疑点继续推进）
  - LLM 全不可用时：script 硬地板仍生效，弹性评估跳过，对话功能提示不可用

FR23: 前端 ReportPage 重构
  - 长页面四行网格布局（50:50 列宽比，正方形 UMAP）
  - Pinia store (useReportStore) 统一管理跨 Section 状态
  - FloatingPanel 拆散 → WeightTable / BestHomoloTable / MetaInfo / SubclusterPanel
  - CandidateList 双列 celltype 选择
  - CurtainDrawer（右侧覆盖层 + 毛玻璃 + 拖拽手柄）
  - UmapCanvas 改造（exportSVG + showMinimap prop + 💡徽标接口预留）
  - 矢量导出：UMAP SVG + Graph/Table DOM 序列化 + 整页 PDF
  - 跨 Section Pinia 联动（9 种映射）
  - AssemblyLine 7 站 → 6 站重构（合并 init + markers）
  - i18n 新增 report 相关 key

FR24: 三通道通信模型
  - gRPC 控制面：Worker 注册/心跳、Master 读取数据、Agent RPCs
  - MCP HTTP+SSE：Agent ↔ Worker 工具调用
  - RabbitMQ：task.dispatch (direct) + task.status (fanout) + DLQ
  - 降级策略：RabbitMQ 不可用 → Master 内存队列

FR25: PG 为运行时唯一真相
  - step_executions JSONB 表记录每个 step 的 metrics/output_files/errors/debug_info
  - YAML 降级为 xener 配置文件，不再作为状态存储
  - Worker 重启后从 PG 恢复断点，YAML 兜底交叉验证
  - 移除 migrate_yaml_tasks_to_db

FR26: 状态机升级
  - 新增 uploading 状态（文件上传进行中，仅对任务所有者可见）
  - 6 站状态：init → get_gene_weight → mapping → get_topk_gene → cell_annotation → saving
  - get_markers 不再作为独立步骤，合并入 init
  - 取消传播链：用户取消 → Master gRPC CancelTask → Agent + Worker
  - 优雅关停：Master 收 SIGTERM → gRPC PrepareShutdown → 等待注销（60s）

FR27: 可观测性三支柱
  - OTel SDK（Go + Python）+ Jaeger v2
  - Prometheus 拉取模式
  - Grafana dashboard + Alertmanager 规则
  - 核心指标：Pipeline 耗时直方图 / QG 评估计数 / 队列深度 / 心跳延迟 / LLM 延迟 / 基础设施
  - 告警规则：Worker 心跳超时 30s / 队列深度 > 10 / LLM 超时 > 30% / step 耗时 > P99 基线 2x

FR28: Agent 对话交互
  - 流式 token 推送（gRPC StreamTokens → Master → WS）
  - 双向联动：Agent 输出含 <<cluster:N>> 标记 → Master 解析 → WS cluster_highlight
  - 前端点击 → POST /api/sessions/{id}/focus → Master → Agent gRPC FocusCluster
  - 简报卡片（局部/全局调整确认）
  - 旧版对话标记（全局调整后受影响 cluster）
  - 三阶段会话恢复（摘要→完整历史→摘要叠加）
  - LLM 降级横幅 + 历史只读 + 输入禁用

FR29: Schema 迁移管理
  - golang-migrate 管理迁移脚本
  - Master 启动时独占执行
  - Worker/Agent Service 只检查 schema_migrations 表版本，不执行迁移
  - 禁止 create_all 或 ORM auto-migrate

FR30: Docker Compose 部署
  - 生产编排：master / agent / worker x N / nginx
  - dev compose：PG + Redis + RabbitMQ + Qdrant
  - mTLS（Master↔Worker 内部集群 CA）
  - 环境变量密钥管理
  - 优雅关停 stop_grace_period: 120s

FR31: 管理员端点
  - /api/admin/* 需 JWT 含 is_admin
  - admin_actions 审计表（操作类型、目标、时间、结果）
  - 任务列表（含 uploading 状态）
  - 用户管理 / Worker 状态查看 / 手动触发数据清理 / 系统配置

FR32: 脚本调用契约统一（AD-32）
  - gRPC RunScript（Master→Worker）与 MCP run_script（Agent→Worker）共用 protobuf 描述
  - 字段集：script_path / params(JSON) / task_id / execution_id(int64) / message_id(UUID v7) / timeout_s(int32)
  - 返回统一 {success, metrics, output_files, errors, duration_s, message_id}
  - 错误码：SCRIPT_NOT_FOUND / TASK_BUSY / TIMEOUT / INVALID_ARGUMENT / INTERNAL
  - script_runner 共用执行代码，仅 transport 层不同（gRPC vs MCP）

FR33: MCP 同步调用的取消传播与重试幂等（AD-33）
  - run_script 入参带 message_id（UUID v7）；Worker 收到先查 processed_messages 缓存命中即返回旧响应
  - SSE 断线重连后 Agent 重发同一 message_id 实现幂等
  - Agent 收到 Master CancelTask 后调 Worker MCP POST /mcp/cancel {task_id, message_id} 关闭在飞 HTTP 连接
  - running_scripts 互斥表反转语义：message_id 命中但 params 不同 → MESSAGE_REPLAYED（不是 TASK_BUSY）
  - Python mcp SDK 需支持 cancel context 传播

FR34: uploading→queued 通知路径与状态写权（AD-34）
  - Master 走 gRPC（不复用 RabbitMQ task.dispatch）调用 NotifyUploadComplete(task_id, execution_id) RPC
  - Agent Service 注册时声明此 RPC；收到后启动 LangGraph agent 并写 PG status=queued
  - uploading 阶段 PG 由 Master 写；uploading→queued 由 Agent Service 写——双写者用 AD-35 version 列做并发控制
  - execution_id 在 Master 分配 Worker 时生成（uploading 开始 =1），Agent 不重新生成

FR35: tasks.status 双写互斥与运维强制写（AD-35）
  - tasks.version BIGINT NOT NULL DEFAULT 0，所有 UPDATE 带 WHERE version=:expected；UPDATE 成功后 version=expected+1
  - 冲突 affected_rows=0 → 写者重读+重试或放弃（带审计）
  - tasks.status_source TEXT：agent_decision / ops_force / user_cancel / system_init
  - 双写冲突时 ops_force 优先覆盖 agent_decision 并记 audit_log（reason/prev_status/prev_source）
  - tasks.error_msg 仅 status IN failed/timeout/cancelled 填写；运维写必填，业务写可选

FR36: Agent 会话路由与会话生命周期（AD-16a）
  - Master 维护 agent_sessions PG 表（session_id → agent_id）
  - 用户发起会话时 Master 查路由表选最空闲 Agent Service 实例，后续 sticky 路由到同一实例
  - 用户可查看某 task 的所有活跃会话，选择任一会话重连
  - 空闲判定：任务执行完成但 5h 无用户输入 → 释放资源（对话历史持久化 PG）
  - 用户回来 → 恢复最近一次活跃会话（加载历史继续）

FR37: 用户可观测性 API（队列状态）
  - GET /api/queue/status 返回 {queue_depth, active_workers, available_slots, estimated_wait_s}
  - 数据来源：RabbitMQ API 插件取队列深度 + Master 内存实时 Worker 负载表
  - 降级时（RabbitMQ 不可用）estimated_wait_s 基于内存队列估算
```

### Non-Functional Requirements

```
NFR18: 性能
  - Agent 回复首 token 延迟 < 3 秒（gRPC StreamTokens + LiteLLM）
  - 双向联动响应延迟 < 200ms
  - 事后叙事生成延迟 < 15 秒
  - 会话恢复时间 < 2 秒
  - 脚本质量指标计算延迟 < 1 秒
  - LLM 调用超时可配置（AGENT_LLM_TIMEOUT 默认 60 秒）

NFR19: 可靠性
  - 多 Worker 并行消费 + 任务不被重复执行至结果冲突（at-least-once + 幂等）
  - 跨实例状态广播（任意 Master 实例的 WebSocket 连接都能收到）
  - 全链路 trace_id 串联
  - RabbitMQ 不可用时 Master 降级为内存队列（容量 100）
  - LLM 全不可用时：script 硬地板继续运行，对话功能提示不可用
  - 全局超时 30min（Master 通过 PG submit_time + 定时扫描检测）
  - 审计日志追加写不可篡改（PG INSERT-only）
  - Qdrant 数据按 user_id 隔离 + 任务清除级联删除

NFR20: 安全性
  - Master 验 JWT + Redis 黑名单
  - Worker 不验 JWT，按 task_id 查 PG
  - 业务约束（所有权/可见性）在 Master 网关层检查
  - 内部通信 mTLS（Master↔Worker 集群 CA）
  - MCP 调用不暴露外部
  - RabbitMQ/PG 连接启用 TLS
  - 所有密钥通过环境变量注入
  - 生产环境建议 Docker Secrets / Vault
  - 验证码存储于 Redis（GETDEL 原子操作）
  - 管理员密码 bcrypt 异步比对（抗时序攻击）
  - 任何登录校验失败统一提示，不暴露账户类型

NFR21: 可观测性
  - tracing 走 Jaeger v2（OTel Collector 模式）
  - metrics 走 Prometheus 拉取模式
  - 告警通道：日志 + Webhook
  - 告警规则存代码仓库 deploy/alerting/
  - 所有服务结构化 JSON 日志（含 trace_id/worker_id/task_id）

NFR22: 部署
  - Docker Compose 部署
  - Worker 配置全外部化（环境变量）
  - 暴露 /health + /ready 端点
  - K8s 迁移最小改造（Worker 需 StatefulSet + PVC 绑定 user_data/）
  - proto 同步：CI 在 proto PR 合并时自动生成 Go/Python 代码
  - 本地开发：deploy/docker-compose.dev.yml 一键启动 PG+Redis+RabbitMQ+Qdrant
  - 镜像版本：{service}:{proto_major}-{git_short_sha}

NFR23: 脚本调用契约
  - 软超时 timeout_s 默认随调用方传入；硬超时 Worker 全局兜底 30min
  - Script 返回 JSON 结构必含 success/metrics/output_files/errors/duration_s 字段
  - gRPC RunScript 与 MCP run_script 错误码 1:1 映射
  - Worker 收到未在 proto 中声明的字段返回 INVALID_ARGUMENT

NFR24: MCP 取消与重试幂等
  - processed_messages 缓存命中时返回旧响应延迟 < 100ms
  - Agent SSE 断线重连后 message_id 重发，Worker 端去重无副作用
  - Agent 收到 CancelTask → MCP POST /mcp/cancel → Worker 关闭在飞 HTTP 连接 端到端延迟 < 200ms
  - Worker running_scripts 命中 message_id 同 task_id+script_path+params 哈希 → 返回缓存
  - 冲突返回 MESSAGE_REPLAYED 而非 TASK_BUSY（让 Agent 端能区分协议错误与脚本失败）

NFR25: 状态写并发控制
  - tasks.version 列所有写者必须带 WHERE version=:expected
  - 双写冲突时 ops_force 覆盖胜出，agent_decision 检测到被覆盖不强反转，仅记审计
  - audit_log 记录 reason / prev_status / prev_source
  - error_msg 仅在终态填写，运维写必填字段（"Worker dead..."/"Master timeout..."）

NFR26: 优雅关停
  - Master SIGTERM → 标记 draining → gRPC PrepareShutdown → Worker SSE shutdown 通知 → 当前 step 完成 → ack → 断开
  - Master 等待所有 Worker/Agent Service 注销超时 60s 后关闭
  - Docker Compose stop_grace_period: 120s
  - uploading 状态下关停：Master 不下发 CancelTask（Worker 尚无 PID，Agent 未启动），仅写 PG + 通知 Worker 清理部分文件 + 释放 capacity

NFR27: Worker 心跳与故障检测
  - 心跳间隔 10s，3 次未收到（30s）标记 dead
  - Worker dead 时 Master 直接写 PG status=failed，status_source=ops_force
  - Agent Service dead 时其上活跃 agent 实例终止，用户收到通知后可恢复最近一次活跃会话
  - 路由表在 Worker 心跳超时（3次未收到，30s）时标记失效

NFR28: Agent 会话可靠性
  - 会话恢复时间 < 2秒（PG JSONB 读取 + 历史注入 context）
  - 全局调整后受影响 cluster 对话 100% 标记旧版
  - 对话历史不丢失：WebSocket 断连通过 HTTP API 补偿同步
  - 用户可查看某 task 所有活跃会话选择任一会话重连（sticky 路由）

NFR29: 任务超时与上传超时
  - 全局超时 30min（Master 通过 PG submit_time + 定时扫描检测）
  - uploading 状态超时 1h（Master 定时扫描标记 failed + 通知 Worker 清理部分文件）
  - 终态检测：cancel 子进程 SIGTERM 5s 后 SIGKILL
  - 清理部分输出文件保留上传原始 h5ad/fasta

NFR30: 步骤幂等性与断点恢复
  - 每个步骤中间结果存在则跳过（设计层面）
  - 步骤完成写 PG step_executions 一行（status/metrics/output_files/errors/debug_info）
  - Worker 重启后从 PG 恢复断点（PG 不可用时 YAML 兜底交叉验证）
```

### Additional Requirements (from Architecture Spine)

```
AD-23 代码迁移归属：
  - Go Master：全新代码库，不迁 Python（认证/路由/限流/CORS/邮件/KG代理/管理端点全部 Go 重写）
  - Python Worker：全新代码库，作为**通用 script 执行器**——不内置任何 skill 特定代码。Worker 仅暴露 MCP 通用工具集（run_script/read_file/write_file/list_files/query_data），所有 skill scripts 由 skill 作者在 Agent 侧（`agent/skills/{skill_name}/scripts/`）提供，通过 MCP `run_script` 调用
  - Python Agent Service：全新编写（LangGraph + MCP Client + RAG + 审计 + 会话）
  - 共享代码：models/ 通过 monorepo 路径共享
  - 废弃：models/verification_code.py、quality_gate.py、annotation_workflow.py（由 skill scripts 替代）

AD-26 消息幂等：
  - 每条 RabbitMQ 消息携带 message_id（UUID v7）
  - Agent Service 消费时先查 PG processed_messages 表
  - 不存在 → 执行 → 写入 → ack；存在 → 跳过 → ack
  - processed_messages TTL 1h，pg_cron 每小时清理

AD-27 CI 流水线：
  - proto lint → proto 生成代码 → Go build+test → Python lint+test → Docker build → 集成测试
  - shared/models/ 变更触发 Worker + Agent Service 的测试

AD-29 Schema 迁移：
  - Go Master 使用 golang-migrate 管理迁移脚本
  - 迁移脚本存 deploy/migrations/，按时间戳命名
  - 禁止 create_all 或 ORM auto-migrate

AD-32 脚本调用契约统一：
  - 两条入口（gRPC RunScript / MCP run_script）共用 shared/proto/mcp_tools.proto
  - 字段集：script_path（必须在 skill_path_allowlist 中）/ params(JSON) / task_id / execution_id(int64) / message_id(UUID v7) / timeout_s(int32)
  - 返回统一 {success, metrics, output_files, errors, duration_s, message_id}
  - 错误码：SCRIPT_NOT_FOUND / TASK_BUSY / TIMEOUT / INVALID_ARGUMENT / INTERNAL
  - Worker script_runner 不区分调用方——gRPC 与 MCP 共用同一段执行代码，仅 transport 层不同

AD-33 MCP 重试幂等与取消传播：
  - MCP 重试幂等：message_id 命中 processed_messages 表（TTL 1h）→ 立即返回缓存响应
  - 取消传播：Agent 收到 Master gRPC CancelTask → 调 Worker MCP POST /mcp/cancel {task_id, message_id} 关闭在飞 HTTP 连接
  - Worker 收到后查 running_scripts 表，对应 PID 走 AD-31 流程（SIGTERM → 5s → SIGKILL）
  - running_scripts 反转语义：message_id 命中已存在条目但 params 不同 → MESSAGE_REPLAYED
  - Python mcp SDK 需支持 cancel context 传播

AD-34 uploading→queued 通知路径与状态写权：
  - Master 走 gRPC（不复用 RabbitMQ）定义 NotifyUploadComplete(task_id, execution_id) RPC
  - Agent Service 注册时声明；Master 上传完成时调用
  - uploading 阶段 PG 由 Master 写；uploading→queued 由 Agent Service 写——双写者用 AD-35 version 列控制
  - execution_id 在 Master 分配 Worker 时生成（uploading 开始 =1），Agent 不重新生成

AD-35 tasks.status 双写互斥：
  - tasks.version BIGINT NOT NULL DEFAULT 0 列
  - 所有 UPDATE 带 WHERE version=:expected；UPDATE 成功后 version=expected+1
  - 冲突 affected_rows=0 → 写者重读+重试或放弃（带审计）
  - tasks.status_source TEXT：agent_decision / ops_force / user_cancel / system_init
  - 冲突时 ops_force 优先覆盖 agent_decision，记 audit_log（reason/prev_status/prev_source）
  - tasks.error_msg 仅 status IN failed/timeout/cancelled 填写；运维写必填，业务写可选
```

### UX Design Requirements (from UI-REDESIGN.md)

```
UX-DR1: Pinia Store 初始化 — main.js 新增 app.use(createPinia())，useReportStore 统一管理所有跨 Section 状态

UX-DR2: ReportPage 四行网格布局 — 50:50 列宽比，正方形 UMAP（aspect-ratio: 1/1），行间分隔线 1px，max-width 1440px，行内 padding 16px

UX-DR3: FloatingPanel 拆散 — WeightTable / BestHomoloTable / MetaInfo / SubclusterPanel 从 FloatingPanel 拆出为独立组件

UX-DR4: ReportHeader — 标题 "Results - {label}" + Cluster 选择器（el-select） + 导出下拉（SVG/PDF）

UX-DR5: CandidateList — 两列 celltype 选择列表（替代 FloatingPanel 的 subcluster 双 select），点击设置 store.subclusterCelltype1/2

UX-DR6: CurtainDrawer — 半透明毛玻璃（backdrop-filter: blur(20px)）+ 拖拽手柄 + minWidth 320px + maxWidth 60vw + 边缘触发展开 + 吸合关闭

UX-DR7: UmapCanvas 改造 — 正方形约束（父容器 CSS aspect-ratio: 1/1）+ showMinimap prop（默认 false，报告模式不显示）+ exportSVG() 方法 + 💡浮动徽标接口预留（数据源 Epic 22 接入）

UX-DR8: 矢量导出 — UMAP exportSVG() 重绘 SVG / Graph & Table 序列化 SVG DOM + 内联 CSS / 整页 PDF 通过 window.print() + @media print CSS

UX-DR9: 跨 Section 联动 — Pinia store 驱动 9 种联动映射（高亮/展开/聚焦/选择/路径 + Agent 双向，静默联动不自动滚动）

UX-DR10: 删除旧组件 — ResultPage → ReportPage / FloatingPanel 删除

UX-DR11 (PRD §5.0 落地页): 全屏营销首页，固定顶部导航；Hero + Schematic + Graph + What's in the box + How it works + Cite 区块；Try → 跳转 /try；hideNavHeader=true；1500+ 行 CSS 支持 prefers-reduced-motion

UX-DR12 (PRD §5.1 Lab Dashboard 三栏): LeftBar 240px + Center Area + RightBar 400px（min-width: 1024px 非响应式）；左侧任务列表（运行中带脉冲动画、public/private 标识）；中央区域根据选中状态切换 UmapCanvas / AssemblyLine 6 站进度条（Init→Weight→Mapping→TopK→Annotation→Saving）/ 空状态

UX-DR13 (PRD §5.2 TaskForm): 嵌入右侧栏非独立弹窗；FileUpload x2（拖拽 + 文件信息 + 删除）；organ 下拉 / model_species 多选 / cluster_key 输入 / 任务标签（失焦异步校验）；可见性 toggle（默认private、切换public确认弹窗）；校验→上传→创建→重置

UX-DR14 (PRD §5.3 ReportPage): 独立全屏长页面（非弹窗）hideNavHeader=true；四行网格 50:50 列宽；行内 padding 16px / 行间分隔 1px / 最大宽度 1440px / 居中 / UMAP 容器 aspect-ratio: 1/1

UX-DR15 (PRD §5.3 ReportHeader): 高度 48px，背景 var(--color-surface)；左侧标题"Results - {label}"；右侧 Cluster 选择器 (el-select) + 导出下拉（UMAP SVG / Graph SVG / Table SVG / 分割线 / 整页 PDF）

UX-DR16 (PRD §5.3 Section 组件): SectionOverview（UmapCanvas 全量 + MetaInfo 纵向列表）；SectionCluster（UmapCanvas 当前 cluster + WeightTable/BestHomoloTable 50:50）；SectionEvidence（EvidenceTable + GeneCelltypeGraph min-height 400px）；SectionSubcluster（CandidateList 双列 + SubclusterPanel）

UX-DR17 (PRD §5.3 矢量导出): UmapCanvas.exportSVG() 重绘 SVG（{taskId}_umap_full.svg / {taskId}_umap_cluster{N}.svg）；Graph & Table 序列化 SVG DOM + 内联 CSS；整页 PDF 用 window.print() + @media print CSS 零依赖全矢量

UX-DR18 (PRD §5.3 CurtainDrawer): 右侧滑出 position:fixed 覆盖层，backdrop-filter:blur(20px) 半透明毛玻璃；拖拽手柄调宽（minWidth 320px / maxWidth 60vw）；边缘触发区展开 + 吸合关闭；Agent 对话功能默认展开可收窄条；简报卡片琥珀左边框 + 暖白背景 + Confirm/Adjust 按钮；旧版对话警告横幅；三阶段会话恢复（摘要→完整→叠加）；LLM 降级横幅 + 历史只读 + 输入禁用

UX-DR19 (PRD §5.3 双向联动协议): Pinia store (useReportStore) 统一管理 7 类状态（activeHighlight / graphUpstreamCelltype / highlightPath / celltypeColorMap / selectedCluster / agentFocusTarget / userBrokeFocus）；对话→报告 Agent 输出 <<cluster:N>> → Master 解析 → WS cluster_highlight；报告→对话 用户点击 → store.setHighlight() → CurtainDrawer 命令芯片 + 恢复聚焦按钮；静默联动（不自动滚动）

UX-DR20 (PRD §5.3 UmapCanvas 改造): 正方形父容器 aspect-ratio: 1/1 width: 100%；showMinimap prop（默认 false 报告模式不显示）；exportSVG() Canvas 重绘矢量；💡浮动徽标接口（20x20 琥珀色圆形，top-2 celltype init_weight 比值>0.5 时显示）

UX-DR21 (PRD §5.4 TaskDetail): 嵌入右侧栏；信息区（标签/时间/组织/物种）；状态区（指示灯+文本+进度条+步骤名+错误信息）；操作区（已完成）：Browse Result → /result/:taskId + 下载按钮；可见性 toggle（任务所有者）

UX-DR22 (PRD §5.5 LoginModal): Teleport 覆盖层；Step 1 邮箱+Send Code；Step 2 6位验证码（6个独立输入框自动进位支持粘贴）+ Login；60秒重发倒计时；修改邮箱链接（回 Step 1）；缩放+透明度过渡动画

UX-DR23 (PRD §5.6 AdminPage): 路由守卫 requiresAdmin=true 非管理员重定向 /try；占位页面 3 张卡片（Status / Users / Tasks）暂无实际管理功能
```

### FR Coverage Map

```
FR18 (Go Master)         → Epic 19
FR19 (Worker MCP Server) → Epic 21
FR20 (Agent Service)     → Epic 22
FR21 (Skill scripts)     → 已废弃（Worker 不内置 skill 脚本；由 skill 作者在 Agent 侧提供）
FR22 (Autopilot)         → Epic 22
FR23 (前端重构)           → Epic 18
FR24 (通信模型)           → Epic 20
FR25 (PG 唯一真相)        → Epic 19, Epic 21
FR26 (状态机)            → Epic 19, Epic 20, Epic 21
FR27 (可观测性)          → Epic 23
FR28 (Agent 对话交互)    → Epic 22
FR29 (Schema 迁移)       → Epic 19
FR30 (Docker Compose)    → Epic 23
FR31 (管理员端点)        → Epic 19, Epic 23
FR32 (脚本调用契约)       → Epic 21 (Worker gRPC RunScript) + Epic 22 (Agent MCP run_script) — 共用 shared/proto/mcp_tools.proto
FR33 (MCP 重试幂等/取消) → Epic 22 (Agent 端实现) + Epic 21 (Worker 端 processed_messages + MCP cancel endpoint)
FR34 (uploading→queued)  → Epic 19 (Master gRPC NotifyUploadComplete) + Epic 22 (Agent 接收后写 PG queued)
FR35 (双写互斥/version)  → Epic 19 (Master ops_force 写) + Epic 22 (Agent 业务写) — 共用 tasks.version/status_source
FR36 (Agent 会话路由)    → Epic 19 (Master session_router/agent_sessions) + Epic 22 (Agent 实例空闲判定+释放)
FR37 (队列状态 API)      → Epic 19 (Master /api/queue/status 聚合)

NFR18~22 → 分布式 epic 共用（详见各 epic story 验收）
NFR23 (脚本调用契约)    → Epic 21, Epic 22
NFR24 (MCP 重试幂等)    → Epic 21, Epic 22
NFR25 (双写并发)        → Epic 19, Epic 22
NFR26 (优雅关停)        → Epic 19 (Master) + Epic 21 (Worker) + Epic 22 (Agent)
NFR27 (心跳与故障)      → Epic 19 (Master) + Epic 21 (Worker) + Epic 22 (Agent)
NFR28 (会话可靠性)      → Epic 22 (会话持久化) + Epic 19 (路由)
NFR29 (任务超时)        → Epic 19 (Master 检测) + Epic 21 (Worker 上传超时清理)
NFR30 (步骤幂等/断点)    → Epic 21 (Worker step idempotent) + Epic 22 (Agent 驱动)

UX-DR1~10               → Epic 18
UX-DR11 (落地页)         → Epic 18
UX-DR12 (Lab Dashboard)  → Epic 18
UX-DR13 (TaskForm)       → Epic 18
UX-DR14 (ReportPage)     → Epic 18
UX-DR15 (ReportHeader)   → Epic 18
UX-DR16 (Section*)       → Epic 18
UX-DR17 (矢量导出)       → Epic 18
UX-DR18 (CurtainDrawer)  → Epic 18 (UI) + Epic 22 (Agent 流式协议)
UX-DR19 (双向联动)       → Epic 18 (Pinia store) + Epic 22 (Agent <<cluster:N>> 解析)
UX-DR20 (UmapCanvas)     → Epic 18
UX-DR21 (TaskDetail)     → Epic 18 (前端) + Epic 19 (Master API)
UX-DR22 (LoginModal)     → Epic 18 (前端) + Epic 19 (Master 鉴权)
UX-DR23 (AdminPage)      → Epic 18 (占位) + Epic 19 (Master 完整版)
```

### Epic List (Summary)

```
Epic 18: 前端结果页重构（论文配图就绪）       — 3 track × 4 轮，10 stories (A1/A2/A3 + B1-B4 + C1/C2/C3)
Epic 19: Go Master 服务核心                  — 3 track × 6 轮，12 stories (A1-A3 + B1-B5 + C1-C4)
Epic 20: Proto/通信层与生命周期              — 3 track × 4 轮，7 stories  (A1-A3 + B1/B2 + C1/C2)
Epic 21: Python Worker — 通用 MCP Server     — 3 track × 5 轮，7 stories  (A1/A2 + B1/B2 + C1-C3)
Epic 22: Agent Service — 通用 Skill-Agent    — 3 track × 6 轮，8 stories  (A1/A2 + B1-B3 + C1-C3)
Epic 23: 可观测性与部署基础设施              — 3 track × 3 轮，6 stories  (A1/A2 + B1/B2 + C1/C2)
```
合计 50 stories（v3.1 原 39 + 拆分新增 11）。

---

## Epic 18: 前端结果页重构（论文配图就绪）

**Epic 目标：** 在当前 Python FastAPI 单体架构上，重构前端结果页为论文级报告页面。用户可同时看到 UMAP、Table、Graph、MetaInfo、WeightTable、BestHomoloTable、SubclusterPanel，并通过 CurtainDrawer（mock 流式）与报告交互。所有可视化支持矢量导出（SVG/PDF），可直接用于论文配图。

**基础前提：** 不修改后端 API 契约（仍调 FastAPI 端点），仅前端重构。

**FRs 覆盖：** FR23, UX-DR1~10, UX-DR14~20

### 并行编排方案（3 人 × 4 轮）

**关键路径：** A1 → B3 → B4 → A3（Store 契约 → Section 组件 → BestHomolo/Subcluster 组件 → 跨 Section 联动验证）
**并行解耦点：** Track A 在 R1 先产出 `useReportStore` 的 schema & action signatures（JSDoc 类型定义），B/C track 按此契约实现，不等 A2/A3 完成；C3 在 R1 一次性准备全量 i18n key，供 B/C track 引用。

**依赖图：**
```
R1 (3-way)   A1 ──┬── B1   C3
                 │
R2 (3-way)   A2◄─A1  B3◄─A1  C1
                 │
R3 (2-way)   B4◄─A1+B3  C2◄─A1+C1   (A 联调：A3 待 B4)
                 │
R4 (2-way)   A3◄─A2+B4+C2  B2◄─B1
```

| 轮次 | Dev A (Store+Page+联动) | Dev B (Umap+Export+Section 组件) | Dev C (CurtainDrawer+Chat+i18n) |
|------|------|------|------|
| R1 | 18.A1 Store 骨架 | 18.B1 UmapCanvas 改造 | 18.C3 AssemblyLine 6站+i18n 全量 |
| R2 | 18.A2 ReportPage 网格 | 18.B3 MetaInfo+WeightTable | 18.C1 CurtainDrawer UI 骨架 |
| R3 | (A3 待 B4，做联调) | 18.B4 BestHomolo+Subcluster+CandidateList | 18.C2 useChatStream mock |
| R4 | 18.A3 跨 Section 联动验证 | 18.B2 矢量导出+ReportHeader | (E2E + i18n 校验) |

**接口契约（R1 启动前对齐，写入 `frontend/src/stores/report.d.ts`）：**
- **Store schema**：`useReportStore` 的 state/computed/actions 签名（A1 先出 JSDoc 类型定义文件，B/C 按此实现，禁止 A1 完成前阻塞）
- **Section 容器**：`SectionOverview/Cluster/Evidence/Subcluster` 仅接收 store 引用，不接收业务 props（避免 prop drilling）
- **UmapCanvas 新增 props**：`showMinimap` (boolean, default false), `highlightClusterId` (number|null, default null)；暴露方法 `exportSVG()` 返回 SVG 字符串
- **CurtainDrawer 暴露**：`pushMessage(role, content)`, `parseMarkers(text) → [{type:'cluster', id:N}]`；Props `visible` (default true)
- **i18n key 命名空间**：`report.meta.*` / `report.weight.*` / `report.bestHomolo.*` / `report.subcluster.*` / `report.candidate.*` / `curtain.*` / `assembly.steps.*`

---

### Story 18.A1: Pinia useReportStore 骨架（state + actions stubs + 类型契约）

As a 前端架构师,
I want 把 ResultPage 的所有状态和逻辑迁移到 Pinia store 并先产出类型契约,
So that 后续 B/C/D/E track 可按契约并行实现，不必等待 store 完整实现。

**基础前置：** 无（首个 story，R1 启动）
**所属 Track：** A（Store+Page+联动）
**并行解耦点：** 本 story 产出 `frontend/src/stores/report.d.ts` 类型定义 + store 骨架（state 初始化 + actions stubs），B/C/D/E track 按 d.ts 实现，A2/A3 后续填充真实逻辑。

**Acceptance Criteria:**

**Given** 当前 ResultPage.vue 包含 taskDetail/clusters/umapData/celltypes/activeHighlight/graphUpstreamCelltype/highlightPath/geneGraphXml/evidenceData/weightsData/subcluster* 等状态

**When** 创建 frontend/src/stores/report.js + report.d.ts 并初始化 Pinia

**Then**
- main.js 新增 `import { createPinia } from 'pinia'` 和 `app.use(createPinia())`
- `frontend/src/stores/report.d.ts` 导出 TypeScript-style JSDoc 类型定义（供其他 track 参考）：
  - state: `taskId/taskDetail/loading/error/clusters/selectedCluster/umapData/celltypes/activeHighlight/graphUpstreamCelltype/highlightPath/geneGraphXml/evidenceData/weightsData/subclusterCelltype1/subclusterCelltype2/subclusterUmapData/agentFocusTarget/userBrokeFocus`
  - computed: `celltypeColorMap/activeCelltypes/weightedGraph/bestHomoloList/maxWeight/canGenerateSubcluster`
  - actions: `setHighlight/expandCelltype/setHighlightPath/selectCluster/fetchTaskDetail/fetchClusters/fetchViewData/fetchWeights/generateSubcluster/saveSubcluster/setAgentFocus/breakAgentFocus`
- `frontend/src/stores/report.js` 初始化所有 state（从现有 ResultPage.vue 迁移初始值）+ actions 为 stubs（fetch* actions 调用现有 apiClient，set* actions 直接修改 state）
- ResultPage.vue 改为从 store 读写（视觉行为完全不变）

**And**
- 现有所有交互正常（UMAP 缩放/平移、Cluster 选择、WeightTable 点击、GeneCelltypeGraph 三态、EvidenceTable 排序）
- unit tests 覆盖 store actions（setHighlight 切换行为、expandCelltype toggle、setHighlightPath toggle、selectCluster 触发 fetchViewData 并重置 graphUpstreamCelltype）
- `frontend/tests/unit/useReportStore.test.js` 至少 8 个用例通过

**关键文件：** `frontend/src/stores/report.js`（新建）、`frontend/src/stores/report.d.ts`（新建）、`frontend/src/main.js`、`frontend/src/views/ResultPage.vue`

---

### Story 18.A2: ReportPage 四行网格布局 + 4 个 Section 容器壳

As a 论文作者,
I want 把结果页改为长页面四行网格布局，所有 Section 同时可见,
So that 论文配图能展示完整的报告（不再需要 ViewSwitcher 切换）。

**基础前置：** Story 18.A1（Pinia store 骨架）
**所属 Track：** A（Store+Page+联动）
**并行解耦点：** Section 容器仅渲染壳子 + 从 store 读数据占位，具体组件（MetaInfo/WeightTable 等）由 Track C 在 18.C1/C2 填充。

**Acceptance Criteria:**

**Given** 当前 ResultPage.vue 用 ViewSwitcher 互斥切换 UMAP/Graph/Table，FloatingPanel 浮层展示图例/参数/权重/Best Homolo/细分

**When** 创建 ReportPage.vue + 4 个 Section 容器壳

**Then**
- `frontend/src/views/ReportPage.vue` 新建，路由从 ResultPage 重定向至 ReportPage
- 4 个 Section 容器新建于 `frontend/src/components/report/`：
  - `SectionOverview.vue`（Row 1：全量 UMAP + MetaInfo）—— UmapCanvas 由本 story 挂载，MetaInfo 占位 slot 等 18.C1 填充
  - `SectionCluster.vue`（Row 2：cluster UMAP + WeightTable/BestHomoloTable）—— UmapCanvas 由本 story 挂载，WeightTable/BestHomoloTable 占位 slot 等 18.C1/C2 填充
  - `SectionEvidence.vue`（Row 3：EvidenceTable + GeneCelltypeGraph）—— 占位 slot，等 18.A3 集成轮从 ResultPage 迁移挂载
  - `SectionSubcluster.vue`（Row 4：CandidateList 双列 + SubclusterPanel）—— 占位 slot，等 18.C2 + 18.A3 集成
- SectionOverview 挂载 1 个 UmapCanvas 实例（全量 UMAP，`:show-minimap="false"` `:highlight-cluster-id="null"`）
- SectionCluster 挂载 1 个 UmapCanvas 实例（当前 cluster UMAP，`:show-minimap="false"` `:highlight-cluster-id="store.selectedCluster"`）
- `.report-grid` CSS Grid 实现：`grid-template-columns: 1fr 1fr; gap: 0 16px; max-width: 1440px; margin: 0 auto; padding: 0 24px`
- `.umap-square` CSS：`aspect-ratio: 1 / 1; width: 100%; overflow: hidden`
- 所有 Section 同时渲染（删除 ViewSwitcher）
- 路由 `/result/:taskId` → ReportPage（旧 ResultPage 删除）

**And**
- 页面无水平滚动条，1440px 宽度下完美显示
- min-width: 1024px（与 LabDashboard 一致，非响应式）
- 单元测试：ReportPage 渲染 4 个 Section，每个 Section 从 store 读取数据
- `frontend/tests/unit/ReportPage.test.js` 至少 6 个用例通过

**关键文件：** `frontend/src/views/ReportPage.vue`（新建）、`frontend/src/components/report/Section*.vue`（4 个新建）、`frontend/src/router/index.js`、`frontend/src/assets/report-grid.css`

---

### Story 18.A3: 跨 Section 联动验证（9 种映射）+ ResultPage 重定向收尾

As a 用户,
I want 任意 Section 的操作可联动其他 Section 静默高亮,
So that 我在一个区域操作时其他区域同步反映状态。

**基础前置：** Story 18.A2（ReportPage 网格）+ Story 18.B4（Section 组件就位）+ Story 18.C2（CurtainDrawer 联动钩子就位）
**所属 Track：** A（Store+Page+联动）—— 集成验证轮

**Acceptance Criteria:**

**Given** 所有 Section 组件（18.B3/B4）、CurtainDrawer（18.C1/C2）、UmapCanvas（18.B1）已就位，store actions 已实现

**When** 端到端验证跨 Section 联动

**Then**
- Section 组件挂载（集成 C-track 产出 + 迁移现有组件）：
  - SectionOverview 右栏挂载 MetaInfo（18.C1）
  - SectionCluster 右栏分 2 列（50:50, gap: 12px）挂载 WeightTable（18.C1）+ BestHomoloTable（18.C2）
  - SectionSubcluster 左栏挂载两个 CandidateList（side=1 和 side=2）（18.C2）
  - SectionSubcluster 右栏挂载 SubclusterPanel（18.C2）
  - SectionEvidence 挂载 EvidenceTable + GeneCelltypeGraph（从旧 ResultPage 迁移）
  - FloatingPanel.vue 删除（所有功能已被新组件替代）
- 跨 Section 联动验证（9 种映射）：
  - 点击 WeightTable 行 → store.expandCelltype → EvidenceTable 列聚拢 + GeneCelltypeGraph 展开上游 + BestHomoloTable 更新
  - 点击 EvidenceTable celltype 节点 → store.expandCelltype → 同上
  - 点击 GeneCelltypeGraph celltype 节点 → store.expandCelltype → 同上
  - 点击 BestHomoloTable 行 → store.setHighlightPath → EvidenceTable 路径高亮 + GeneCelltypeGraph 路径高亮
  - 点击全量 UMAP 图例 → store.setHighlight → Cluster UMAP + EvidenceTable 同步高亮
  - 切换 Cluster（ReportHeader cluster 选择器）→ store.selectCluster → Cluster UMAP + WeightTable + Graph + Table 全部刷新
  - CurtainDrawer mock `<<cluster:N>>` → store.selectCluster + store.setHighlight → 报告同步高亮
  - 用户点击报告中对象 → store.setHighlight → CurtainDrawer 命令芯片更新
  - store.setAgentFocus → UMAP 聚焦；userBrokeFocus=true 后停止跟随
- 静默联动：操作某 Section 只改变共享状态，所有 Section 同步高亮/聚焦，不自动滚动
- Toggle 行为：点击同一 celltype/行 → 折叠；点击不同 → 切换
- ResultPage.vue 完全删除（无残留路由）

**And**
- E2E 测试（Playwright）：访问已完成任务 → 报告页正常渲染 4 个 Section + ReportHeader + CurtainDrawer → 切换 cluster → 跨 Section 联动 → 导出 UMAP SVG → 文件下载
- 单元测试：联动测试套件（mock store actions 验证调用链）

**关键文件：** `frontend/src/views/ReportPage.vue`、`frontend/tests/unit/cross-section-linkage.test.js`（新建）

---

### Story 18.B1: UmapCanvas 改造（exportSVG + showMinimap + 💡徽标接口预留）

As a 论文作者,
I want UMAP 支持矢量导出且报告模式下不显示 minimap,
So that 论文配图是矢量 SVG，且报告页面更简洁。

**基础前置：** 无（独立改造，R1 启动）
**所属 Track：** B（Umap+Export+Section 组件）
**并行解耦点：** 与 Track A 完全独立，不依赖 store；exportSVG() 方法签名在契约中对齐，18.B2 依赖此方法。

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/result/UmapCanvas.vue` 渲染 UMAP 散点图 + minimap + PNG 导出

**When** 改造 UmapCanvas

**Then**
- 新增 prop `showMinimap`（boolean, default: false）—— 报告模式不显示
- 新增 prop `highlightClusterId`（number|null, default: null）—— 用于未来 💡徽标定位（Epic 22 接入数据源）
- 新增方法 `exportSVG()` —— Canvas 内容重绘为 SVG（用 d3 scale + 相同 render 逻辑生成 circle 元素 + 背景 rect + 图例）
- `defineExpose({ exportPNG, exportSVG })` 暴露两个方法
- UmapCanvas 不设置自身 aspect-ratio（由父容器控制正方形比例，组件内不硬编码 layout CSS）

**And**
- LabDashboard 中现有 UmapCanvas 调用 `:show-minimap="false"` 保持一致
- exportSVG() 返回 SVG 字符串（非空，width/height/viewBox 正确，含所有可见点）
- exportSVG() 不修改 Canvas 状态（独立函数）
- 单元测试：UmapCanvas exportSVG() 返回合法 SVG（XMLSerializer 可解析）/ showMinimap prop 控制 minimap 渲染 / 不同 filterCluster 下 SVG 内容不同
- `frontend/tests/unit/UmapCanvas.test.js` 至少 5 个用例通过

**关键文件：** `frontend/src/components/result/UmapCanvas.vue`

---

### Story 18.B2: 矢量导出 utils + ReportHeader 导出下拉

As a 论文作者,
I want 把 UMAP/Graph/Table 导出为 SVG，把整页导出为 PDF,
So that 论文配图是矢量的、可直接插入 LaTeX。

**基础前置：** Story 18.B1（UmapCanvas.exportSVG）
**所属 Track：** B（Umap+Export+Section 组件）

**Acceptance Criteria:**

**Given** 当前仅支持 PNG 导出，且无法整页导出

**When** 实现矢量导出机制 + ReportHeader

**Then**
- `frontend/src/utils/export-svg.js` 新建：
  - `exportUmapSvg(canvasRef, filename)` —— 调用 UmapCanvas.exportSVG() + 序列化为 Blob + 触发下载
  - `exportSvgFromDOM(svgElement, filename)` —— 克隆 SVG DOM + 内联匹配 CSS rules + 序列化为 Blob + 触发下载
  - `exportFullPDF()` —— 调用 `window.print()`（用户选择"另存为 PDF"）
- `frontend/src/components/report/ReportHeader.vue` 新建：高度 48px，背景 var(--color-surface)，底边框 1px solid var(--color-border)
  - 左侧：标题 "Results - {taskDetail.label}"
  - 右侧：Cluster 选择器（el-select，绑定 store.selectedCluster）+ 导出下拉按钮
  - 导出下拉菜单项：导出 UMAP SVG / 导出 Cluster UMAP SVG / 导出 Graph SVG / 导出 Table SVG / 分割线 / 导出整页 PDF
- `@media print` CSS：
  - `.curtain-drawer` / `.drag-handle` / `.export-dropdown { display: none !important }`
  - `.report-grid { max-width: none; padding: 0 }`
  - `.report-row { break-inside: avoid; page-break-inside: avoid }`
  - `body { background: white }`

**And**
- 导出文件名格式：`{taskId}_umap_full.svg` / `{taskId}_umap_cluster{N}.svg` / `{taskId}_gene_graph.svg` / `{taskId}_evidence_table.svg`
- 内联 CSS 逻辑：遍历 document.styleSheets，收集匹配 SVG 元素选择器的 cssRules 注入 `<style>` 元素
- 跨域 CSS 跳过（try/catch）
- 单元测试：export-svg.js 工具函数（mock DOM API 验证 Blob/URL.createObjectURL 调用）/ ReportHeader 下拉菜单渲染
- 手动验证：在 Chrome 打印对话框选择"另存为 PDF"得到矢量 PDF（文本可选、缩放清晰）

**关键文件：** `frontend/src/components/report/ReportHeader.vue`（新建）、`frontend/src/utils/export-svg.js`（新建）、`frontend/src/assets/print.css`

---

### Story 18.B3: MetaInfo + WeightTable 组件

As a 论文作者,
I want 把 FloatingPanel 的图例/参数/权重表拆为独立组件,
So that 每个面板可单独引用、可独立截图、可被 Paper 直接使用。

**基础前置：** Story 18.A1（Store schema 契约，不依赖 A2 完成）
**所属 Track：** B（Umap+Export+Section 组件）
**并行解耦点：** 仅依赖 18.A1 的 store d.ts 契约，不依赖 ReportPage 网格（A2）；组件可独立开发测试。

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/result/FloatingPanel.vue` 包含 5 个面板：图例、参数、权重表、Best Homolo、细分

**When** 拆出 MetaInfo + WeightTable 两个独立组件

**Then**
- `MetaInfo.vue` 新建：key-value 纵向列表（organ/species/cluster_key/submitTime/clusters数/celltypes数/下载ZIP按钮）
  - 从 store 读取 taskDetail（不接收 props）
  - 下载ZIP按钮调用现有下载 API
- `WeightTable.vue` 新建：从 store 读取 weightsData + celltypeColorMap
  - 行点击触发 `store.expandCelltype(celltype)`
  - 当前展开行高亮（var(--color-primary-light)）
  - 权重值条形可视化（与原 FloatingPanel 一致）

**And**
- 原 FloatingPanel 交互保留（权重表点击展开）
- i18n key：`report.meta.*` / `report.weight.*`（由 18.C3 预定义）
- 单元测试：MetaInfo 显示所有字段 / WeightTable 行点击触发 expandCelltype / 展开行高亮
- `frontend/tests/unit/MetaInfo.test.js` + `WeightTable.test.js`，至少各 4 个用例通过

**关键文件：** `frontend/src/components/report/MetaInfo.vue`（新建）、`frontend/src/components/report/WeightTable.vue`（新建）

---

### Story 18.B4: BestHomoloTable + SubclusterPanel + CandidateList 组件

As a 用户,
I want 在细分面板中选择两个候选细胞类型并查看 Best Homolo,
So that 我能执行细分分析；并且任意 Section 的操作可联动其他 Section。

**基础前置：** Story 18.A1（Store schema 契约）+ Story 18.B3（Section 组件模式确立）
**所属 Track：** B（Umap+Export+Section 组件）

**Acceptance Criteria:**

**Given** 当前细分面板在 FloatingPanel 中用两个 el-select 选择 celltype

**When** 拆为 BestHomoloTable + SubclusterPanel + CandidateList 三个独立组件

**Then**
- `BestHomoloTable.vue` 新建：从 store 读取 bestHomoloList
  - 行点击触发 `store.setHighlightPath({gene, homolo})`
  - 路径高亮行视觉标记
- `SubclusterPanel.vue` 新建：从 store 读取 subclusterCelltype1/2 + subclusterUmapData
  - 含 Generate/Save to Global 按钮 + 空态提示
  - Generate 按钮 disabled until `store.canGenerateSubcluster`
- `CandidateList.vue` 新建：两列 celltype 列表
  - Props: `celltypes`, `colorMap`, `selected`, `side`（1 或 2）
  - 每行：色标点 + celltype 名 + weight bar（可选）
  - 选中行高亮（var(--color-primary-light)）
  - 排除另一列已选的 celltype
  - 点击 → 设置 store.subclusterCelltype1 或 store.subclusterCelltype2
- 三个组件均为独立可测的 standalone 组件（从 store 读数据，不依赖 Section 容器）；Section 内挂载由 18.A3 集成轮完成

**And**
- 原所有 FloatingPanel 交互保留（Best Homolo 点击高亮路径、Generate 按钮 disabled 逻辑）
- i18n key：`report.bestHomolo.*` / `report.subcluster.*` / `report.candidate.*`（由 18.C3 预定义）
- 单元测试：BestHomoloTable 行点击触发 setHighlightPath / SubclusterPanel 空态显示 / CandidateList 选中/排除逻辑
- `frontend/tests/unit/BestHomoloTable.test.js` + `SubclusterPanel.test.js` + `CandidateList.test.js`，至少各 4 个用例通过

**关键文件：** `frontend/src/components/report/BestHomoloTable.vue`、`SubclusterPanel.vue`、`CandidateList.vue`（新建）

---

### Story 18.C1: CurtainDrawer 拖拽 UI 骨架（毛玻璃 + 手柄 + 边缘触发）

As a 论文作者,
I want 在报告页面右侧有一个可拖拽的 AI 对话窗帘,
So that 论文配图展示完整的报告界面（含 AI 交互区）。

**基础前置：** 无（独立 UI 改造，R1 启动）
**所属 Track：** C（CurtainDrawer+Chat+i18n）
**并行解耦点：** UI 骨架不依赖 store；联动钩子（18.C2）依赖 store actions 契约。

**Acceptance Criteria:**

**Given** UX-REDESIGN.md §7 定义的 CurtainDrawer 设计

**When** 实现 CurtainDrawer UI 骨架（不含流式逻辑）

**Then**
- `frontend/src/components/report/CurtainDrawer.vue` 新建
- Props: `visible` (boolean, default true), `minWidth` (default 320), `maxWidth` (default window.innerWidth * 0.6)
- State: `drawerWidth` (number, 当前宽度 px), `messages` (Array, 初始空), `currentInput` (string)
- 暴露方法（defineExpose）：`pushMessage(role, content)`, `parseMarkers(text) → [{type:'cluster', id:N}]`
- 交互：
  - 边缘触发区（`.curtain-edge-zone`，width: 20px, fixed right: 0）显示拖拽手柄
  - 拖拽手柄（`.curtain-handle`，width: 8px，hover 时 12px）→ 拖拽调整宽度
  - 宽度 < minWidth → 吸合到 0（关闭）
  - 宽度 ≥ minWidth → 停在当前宽度（保持展开）
  - 点击窗帘外区域 → 关闭
- 样式：
  - `position: fixed; right: 0; top: 0; height: 100vh`
  - `background: rgba(255, 255, 255, 0.15)`
  - `backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px)`
  - `border-left: 1px solid rgba(255, 255, 255, 0.25)`
  - `box-shadow: -4px 0 24px rgba(15, 23, 42, 0.08)`
  - `z-index: 200`
  - `transition: width 0.05s linear`

**And**
- `parseMarkers()` 工具函数独立可测：输入 `"该任务 <<cluster:3>> 显示 T 细胞特征"` → 返回 `[{type:'cluster', id:3}]`
- 单元测试：CurtainDrawer 拖拽逻辑（mock mouse 事件）/ 宽度吸合逻辑 / parseMarkers 解析 / pushMessage 添加消息
- `frontend/tests/unit/CurtainDrawer.test.js` 至少 6 个用例通过（UI 部分）

**关键文件：** `frontend/src/components/report/CurtainDrawer.vue`（新建）

---

### Story 18.C2: useChatStream mock 流式 + 联动钩子

As a 论文作者,
I want CurtainDrawer 有 mock 流式对话内容并能触发报告联动,
So that 论文配图展示完整的 AI 交互（真实 WS 接入由 Epic 22 完成）。

**基础前置：** Story 18.A1（Store actions 契约）+ Story 18.C1（CurtainDrawer UI）
**所属 Track：** C（CurtainDrawer+Chat+i18n）

**Acceptance Criteria:**

**Given** CurtainDrawer UI 已就位（18.C1），store actions 已定义（18.A1）

**When** 实现 mock 流式对话 + 联动钩子

**Then**
- `frontend/src/composables/useChatStream.js` 新建（mock 实现）：
  - 返回 `{ messages, send, cleanup }`
  - `send(text)` —— 模拟 AI 回复：用 setInterval 逐 token 显示（每 50ms 推入 1 个字符/词），完成后停止
  - mock 启动：组件挂载时插入 1-2 条固定"AI 叙事样例"消息（如"该任务包含 12 个 cluster，其中 cluster 3 显示 T 细胞特征..."）
  - 卸载时 cleanup 清除 setInterval
- CurtainDrawer 集成 useChatStream：
  - 用户在输入框打字 → 点击"发送" → useChatStream.send()
  - 流式回复中含 `<<cluster:N>>` 标记 → parseMarkers() 解析 → 调用 `store.setHighlight('...')` + `store.selectCluster('N')` → 报告对应 Section 高亮
- 预留 WS 接口：useChatStream 接口签名与未来真实 WS 实现一致（Epic 22 Story 22.C2 替换 mock）

**And**
- 单元测试：mock 流式响应 / 标记解析触发 store actions / cleanup 函数被调用 / setInterval 清除
- `frontend/tests/unit/CurtainDrawer.test.js` 新增至少 4 个流式相关用例

**关键文件：** `frontend/src/composables/useChatStream.js`（新建，mock 实现）、`frontend/src/components/report/CurtainDrawer.vue`

---

### Story 18.C3: AssemblyLine 7 站 → 6 站重构 + i18n keys 全量准备

As a 用户,
I want LabDashboard 的 AssemblyLine 显示 6 站进度（init/weight/mapping/topk/annotation/saving）,
So that 进度条对齐新的 6 步 pipeline 状态机。

**基础前置：** 无（独立改造，R1 启动）
**所属 Track：** C（CurtainDrawer+Chat+i18n）
**并行解耦点：** i18n keys 全量准备是跨 track 的依赖项——其他 track（B3/B4/C1/C2）引用的 i18n key 在此 story 一次性定义。

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/common/AssemblyLine.vue` 显示 7 站：Init → Markers → Weight → Mapping → TopK → Annotation → Saving

**When** 重构为 6 站 + 全量准备 i18n keys

**Then**
- 删除 Markers 站（init 内联 markers 计算）
- 6 站顺序：Init → Weight → Mapping → TopK → Annotation → Saving
- 状态映射（step → 站）：
  - `init` → Init 站 running
  - `get_gene_weight` → Weight 站 running
  - `mapping` → Mapping 站 running
  - `get_topk_gene` → TopK 站 running
  - `cell_annotation` → Annotation 站 running
  - `saving` → Saving 站 running
- i18n 全量新增 key（en-US + zh-CN）：
  - `report.meta.*`（organ/species/cluster_key/submitTime/clusters/celltypes/downloadZip）
  - `report.weight.*`（title/columns）
  - `report.bestHomolo.*`（title/columns）
  - `report.subcluster.*`（title/generate/save/empty）
  - `report.candidate.*`（side1/side2/title）
  - `curtain.*`（placeholder/send/ariaLabel/sampleMessages）
  - `assembly.steps.init/weight/mapping/topk/annotation/saving`

**And**
- LabDashboard 中 AssemblyLine 显示 6 站且状态映射正确
- i18n locale files（en-US.js + zh-CN.js）中所有 `report.*` / `curtain.*` / `assembly.steps.*` namespace key 已添加（供其他 track 引用，避免 i18n missing warning）
- 单元测试：AssemblyLine 6 站渲染 / 不同 task.status 下高亮正确站 / i18n key 完整（遍历报告页所有 t() 调用，验证 key 存在）
- `frontend/tests/unit/AssemblyLine.test.js` 至少 5 个用例更新通过

**关键文件：** `frontend/src/components/common/AssemblyLine.vue`、`frontend/src/i18n/locales/en-US.js`、`frontend/src/i18n/locales/zh-CN.js`

---

## Epic 19: Go Master 服务核心

**Epic 目标：** 全新 Go/Gin 代码库作为分布式入口。所有外部请求经 Master 统一鉴权、调度、转发。Worker/Agent 只接收 Master 的内部调用。

**基础前提：** 现有 Python FastAPI 单体可继续运行（双栈并行，AD-23 描述的迁移通过功能开关切换）

**FRs 覆盖：** FR18, FR25, FR26, FR29, FR31, FR34(Master), FR35(Master), FR36(schema only—路由逻辑在 22.C1), FR37

### 并行编排方案（3 人 × 6 轮）

**关键路径：** A1 → A2 → B3 → C1（Gateway → Auth → Scheduler → Upload）；Track B 的 5 story 串行链（B1→B2→B3→B4→B5）决定 Epic 总轮次。
**并行解耦点：** Track B（migrations+scheduler）纯 SQL 可独立编写，B3 调度器需 A2 的路由分组；Track C（Upload/Realtime/Admin）C3 WS manager 可基于接口桩 R1 先行，C2 NotifyComplete 需 B2 的 tasks.version 列。A1 产出 Gin 骨架 + 路由分组后，A2/B3/C4 共享中间件接口。

**依赖图：**
```
R1 (3-way)   A1 ──┬── B1(SQL 独立)  C3(WS manager 桩)
                 │
R2 (2-way)   A2◄─A1  B2◄─B1                    (C 待 B2/B3)
                 │      │
R3 (3-way)   A3◄─A2  B3◄─A2+B1  C2◄─A1+B2
                          │
R4 (2-way)             B4◄─B3  C1◄─B3          (A 联调)
                          │
R5 (2-way)             B5◄─A1+B2  C4◄─A2       (A 联调)
R6 (集成)    端到端联调（ops_force 写 + NotifyUploadComplete + WebSocket 广播）
```

| 轮次 | Dev A (Gateway+Auth+验证码) | Dev B (Schema+Scheduler+Queue) | Dev C (Upload+Realtime+Admin) |
|------|------|------|------|
| R1 | 19.A1 Go 骨架+中间件 | 19.B1 golang-migrate+初始 schema | 19.C3 WS manager 桩 |
| R2 | 19.A2 JWT+Redis 黑名单 | 19.B2 worker_registry+version 迁移 | (C 待 B2/B3，做联调准备) |
| R3 | 19.A3 验证码+邮件 | 19.B3 调度器+RabbitMQ producer | 19.C2 NotifyUploadComplete gRPC |
| R4 | (A 联调支持) | 19.B4 队列状态 API | 19.C1 边收边转上传 |
| R5 | (A 联调支持) | 19.B5 双写互斥 ops_force | 19.C4 管理员端点+审计 |
| R6 | 集成测试 | 集成测试 | 集成测试 |

**接口契约（R1 启动前对齐）：**
- **路由分组**：`/api/public/*`（无 auth）/ `/api/*`（RequireAuth 或 OptionalAuth）/ `/api/admin/*`（RequireAdmin）/ `/ws/*`（WebSocket）
- **中间件链**：CORS → RequestID → Logger → Timeout → Auth（按路由分组选择性挂载）
- **PG schema 版本号**：B1 产出初始 schema v1，B2 产出 v2/v3 增量；Master 启动时 `migrate.Up()` 独占执行
- **RabbitMQ exchange 命名**：`task.dispatch`（direct）/ `task.status`（fanout）/ `task.dlx`（DLX）
- **tasks 表关键字段**（B1+B2 共维护）：`id/user_id/label/status/visibility/version/status_source/execution_id/worker_id/submit_time/finished_at/purged_at/error_msg`
- **gRPC proto**：NotifyUploadComplete RPC 签名（C2 实现，B5/C4 引用）

---

### Story 19.A1: Go 项目骨架 + Gin API 网关 + 中间件 + 健康端点

As a 架构师,
I want 创建 Go Master 项目骨架并实现 API 网关 + 通用中间件,
So that 所有外部请求经 Go 统一处理鉴权、限流、超时、CORS。

**基础前置：** 无
**所属 Track：** A（Gateway+Auth+验证码）
**并行解耦点：** 产出 Gin 引擎 + 路由分组（public/authenticated/admin）+ 中间件接口，A2/B3/C4 按路由分组挂载业务端点。

**Acceptance Criteria:**

**Given** AD-1 要求 Master 为唯一入口与认证边界，AD-17 要求 mTLS

**When** 创建 master/ 目录与初始代码

**Then**
- `master/` 目录结构：
  - `cmd/server/main.go` 入口
  - `internal/gateway/` Gin 路由注册（路由分组：public / authenticated / admin / ws）
  - `pkg/middleware/` 通用中间件库
  - `internal/auth/`（待 19.A2 填充）
  - `go.mod` / `go.sum`
  - `Dockerfile`
- Gin 引擎初始化 + 路由分组
- 中间件：
  - `pkg/middleware/cors.go`：CORS 配置（dev: localhost:5173 / prod: same-origin via Nginx）
  - `pkg/middleware/timeout.go`：context.WithTimeout，API_TIMEOUT 默认 30 秒
  - `pkg/middleware/request_id.go`：生成 X-Request-ID
  - `pkg/middleware/logger.go`：结构化 JSON 日志（含 trace_id/user_id/task_id/path/latency）
- `/health` 端点：返回 200 + 服务状态
- `/ready` 端点：检查 PG/Redis/RabbitMQ 连接健康

**And**
- `go build ./...` 通过
- `go test ./...` 通过
- 单元测试：每个 middleware 单独测试（CORS 头注入 / 超时返回 504 / request_id 透传 / 日志格式）
- 集成测试：`master/cmd/server/main.go` 启动 + curl `/health` 返回 200

**关键文件：** `master/cmd/server/main.go`、`master/internal/gateway/`、`master/pkg/middleware/`

---

### Story 19.A2: JWT 鉴权 + Redis 黑名单 + 用户管理

As a 用户,
I want 登录后用 JWT token 访问 API,
So that 我的身份在分布式系统中可验证，Master 统一管理 token 生命周期。

**基础前置：** Story 19.A1（Gin 骨架 + 路由分组）
**所属 Track：** A（Gateway+Auth+验证码）

**Acceptance Criteria:**

**Given** AD-10 要求 Master 验 JWT，Worker 不验；现有 FastAPI 已有 JWT_SECRET 共享

**When** 实现 JWT 鉴权模块

**Then**
- `master/internal/auth/jwt.go`：JWT 签发/验证（HS256，载荷 `{user_id, email, is_admin, exp, iat}`）
- `master/internal/auth/middleware.go`：
  - `RequireAuth()` —— 401 if 无 token / 过期 / 黑名单
  - `OptionalAuth()` —— 解析 token 但不强制要求（用于公共/私有双访问）
  - `RequireAdmin()` —— 403 if !is_admin
- `master/internal/auth/redis_blacklist.go`：登出时 `blacklist:{sha256(token)}` 写入 Redis（剩余 TTL），中间件检查存在则 401
- `master/internal/auth/password.go`：bcrypt 异步验证（goroutine + 异步 pool）
- 用户模型迁移：PG `users` 表（id PK, email unique, is_admin bool, created_at, last_login_at）
- API 端点：
  - `POST /api/auth/send-code` —— 发送验证码（待 19.A3 实现 SMTP）
  - `POST /api/auth/login` —— 验证码/密码登录，返回 JWT
  - `POST /api/auth/logout` —— JWT 入黑名单
  - `GET /api/auth/me` —— 当前用户信息

**And**
- Redis 不可用时跳过黑名单检查（超时 1 秒 + 日志警告）
- JWT 过期时间：JWT_EXPIRATION_DAYS（默认 7 天）
- 任何登录校验失败统一提示"验证码错误或已过期"，不暴露账户类型
- 单元测试：JWT 签发/验证 / 过期检测 / 黑名单逻辑 / bcrypt 异步
- 集成测试：登录流程端到端（发送验证码 → 登录 → 访问受保护端点 → 登出 → 再访问 401）

**关键文件：** `master/internal/auth/*.go`

---

### Story 19.A3: 验证码 + 邮件服务（Master 持有 SMTP）

As a 用户,
I want 输入邮箱后收到 6 位数字验证码,
So that 我能登录系统（首次即自动注册）。

**基础前置：** Story 19.A2（JWT 鉴权）
**所属 Track：** A（Gateway+Auth+验证码）

**Acceptance Criteria:**

**Given** AD-19 要求邮件发送归属 Master；现有 Redis 验证码存储 + SMTP 配置

**When** 实现邮件服务

**Then**
- `master/internal/mail/mailer.go`：SMTP 客户端（gopkg.in/gomail.v2 或类似）
- `master/internal/mail/templates.go`：6 位数字验证码邮件模板
- `master/internal/auth/verification.go`：
  - 发送验证码：`POST /api/auth/send-code` —— 检查邮箱不在黑名单 + 60s 限流 + Redis `verify:{email}` 存储 600s TTL
  - 登录：`POST /api/auth/login` —— 检测邮箱：
    - 管理员邮箱（ADMIN_EMAILS 环境变量）→ sleep 1.5s（抗时序） → bcrypt 密码验证
    - 普通用户 → Redis GETDEL `verify:{email}` 原子验证
- 首次登录自动创建账户（并发竞态：INSERT ... ON CONFLICT DO NOTHING）
- 失败统一提示"验证码错误或已过期"

**And**
- DEV_MODE 开启时：固定验证码"000000"，不实际发送邮件
- 发送验证码限流：同一邮箱 60 秒内仅一次
- 登录限流：同一邮箱 60 秒内最多 5 次尝试
- SMTP 凭据通过环境变量注入（SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASSWORD/EMAIL_FROM/SMTP_USE_TLS）
- 单元测试：验证码生成/验证 / 限流逻辑 / 管理员 vs 普通用户分支 / DEV_MODE
- 集成测试：发送验证码 → 收件箱（或 mock SMTP）收到 6 位码 → 登录成功

**关键文件：** `master/internal/mail/`、`master/internal/auth/verification.go`

---

### Story 19.B1: golang-migrate 集成 + 初始 Schema 迁移

As a 运维工程师,
I want Master 启动时自动执行 schema 迁移,
So that 多服务共享的 PG schema 始终一致。

**基础前置：** 无（SQL 脚本可独立编写；Go 集成依赖 19.A1 骨架，但 SQL 作者可与 A1 并行）
**所属 Track：** B（Schema+Scheduler+Queue）
**并行解耦点：** 初始 schema SQL 脚本可由 Dev B 独立编写，与 A1 Go 骨架并行；Go 集成代码（`migrate.Up()`）在 A1 完成后接入。

**Acceptance Criteria:**

**Given** AD-29 要求 Master 使用 golang-migrate 启动独占执行迁移；现有 create_all 模式不兼容

**When** 集成 golang-migrate + 编写初始 schema

**Then**
- `master/internal/migrate/migrate.go`：启动时执行 `migrate.Up()`（使用 `github.com/golang-migrate/migrate/v4` + `pgx` driver）
- `deploy/migrations/` 迁移脚本目录（按时间戳命名 `YYYYMMDDHHMMSS_name.{up,down}.sql`）
- 初始迁移：创建 `users` / `tasks` / `step_executions` / `agent_sessions` / `upload_sessions` / `processed_messages` / `schema_migrations`（golang-migrate 自动管理；`admin_actions` / `worker_registry` / `upload_chunks` / `tasks.version` 等业务增量表在 19.B2 增量迁移中创建）
- tasks 表字段：
  - `id` UUID PK, `user_id` FK, `label` unique, `organ`, `model_species` JSONB, `cluster_key`, `visibility` enum('public','private'), `status` enum(状态机所有状态), `error_msg`, `submit_time`, `finished_at`, `purged_at`, `worker_id`, `execution_id` UUID
- Worker PG 只读角色：`worker_readonly` + `GRANT SELECT ON tasks, step_executions, upload_sessions TO worker_readonly`
- Worker/Agent Service 启动时只检查 `schema_migrations` 表版本匹配，不执行迁移
- 迁移日志：每次执行记录 `version` / `applied_at`

**And**
- Master 启动失败时如果迁移未应用 → 不启动服务
- 禁止代码中调用 `create_all` 或 ORM auto-migrate
- 单元测试：迁移脚本顺序 / up/down 对称 / 表结构符合预期
- 集成测试：清空 PG → 启动 Master → 所有表创建成功 → 第二次启动幂等无变化

**关键文件：** `master/internal/migrate/`、`deploy/migrations/`

---

### Story 19.B2: worker_registry + upload_chunks + admin_actions + tasks.version/status_source 迁移

As a 架构师,
I want 为调度器/上传/管理员/双写互斥补充表结构,
So that B3/C1/C4/B5 story 有 schema 基础。

**基础前置：** Story 19.B1（初始 schema + golang-migrate 集成）
**所属 Track：** B（Schema+Scheduler+Queue）

**Acceptance Criteria:**

**Given** B3 需要 worker_registry、C1 需要 upload_chunks、C4 需要 admin_actions、B5 需要 tasks.version/status_source

**When** 编写增量迁移脚本

**Then**
- `deploy/migrations/YYYYMMDDHHMMSS_add_worker_registry.sql`：
  - `worker_registry` 表：`worker_id` PK, `capacity` int, `current_task_count` int, `last_heartbeat` timestamptz, `status` enum('alive','dead','draining')
- `deploy/migrations/YYYYMMDDHHMMSS_add_upload_chunks.sql`：
  - `upload_chunks` 表：`task_id` FK, `chunk_index` int, `received` bool, `md5` varchar, `received_at` timestamptz, PK(task_id, chunk_index)
- `deploy/migrations/YYYYMMDDHHMMSS_add_admin_actions.sql`：
  - `admin_actions` 表：`id` PK, `admin_user_id` FK, `action` varchar, `target` varchar, `result` varchar, `created_at` timestamptz, `trace_id` varchar
- `deploy/migrations/YYYYMMDDHHMMSS_tasks_version_status_source.sql`：
  - `ALTER TABLE tasks ADD COLUMN version BIGINT NOT NULL DEFAULT 0`
  - `ALTER TABLE tasks ADD COLUMN status_source TEXT`（值域：agent_decision / ops_force / user_cancel / system_init）
  - `ALTER TABLE tasks ADD COLUMN execution_id BIGINT NOT NULL DEFAULT 1`
  - `CREATE INDEX idx_tasks_version ON tasks (task_id, version)`

**And**
- 所有迁移脚本 up/down 对称（回滚不丢数据）
- 单元测试：每个迁移脚本独立验证表结构
- 集成测试：B1 初始 schema → B2 增量迁移 → 所有表就位 → Worker/Agent 启动版本检查通过

**关键文件：** `deploy/migrations/`（4 个新增迁移脚本）

---

### Story 19.B3: 任务调度器 + Worker 选优 + RabbitMQ Producer

As a 架构师,
I want Master 接收任务提交后选 least-loaded Worker 并通过 RabbitMQ 分发,
So that 任务在多 Worker 间负载均衡且不会被重复执行。

**基础前置：** Story 19.A2（JWT）+ Story 19.B1（PG schema）
**所属 Track：** B（Schema+Scheduler+Queue）

**Acceptance Criteria:**

**Given** AD-14 要求 Agent Service 负责任务全生命周期，但 Master 负责初始创建 + 调度分发

**When** 实现任务调度器（Worker 选优 + RabbitMQ 生产）

**Then**
- `master/internal/scheduler/scheduler.go`：
  - Worker 注册表（PG `worker_registry` 表：worker_id, capacity, current_task_count, last_heartbeat, status）
  - 任务分配：选择 current_task_count 最小的 Worker（least-loaded）
  - RabbitMQ producer：发送 `task.dispatch` direct exchange（key: task_id）
  - DLQ 配置：重试 3 次（30s/60s/120s 递增）
- 任务创建流程：
  - POST /api/tasks → Master 校验参数 → 写 PG tasks status='uploading' → 分配 Worker → 返回 {task_id, worker_id}
  - 通知 Agent Service（RabbitMQ task.dispatch → Agent 监听）

**And**
- Worker 容量由 MAX_PARALLEL_TASKS 控制（默认 2）
- 任务终态（finished/failed/cancelled/timeout）→ Master 收到 task.status 广播 → 立刻将该 Worker 负载计数减一
- 单元测试：Worker 选优算法 / RabbitMQ producer / task.status 广播 → 负载更新
- 集成测试：2 个 Worker 注册 → 提交 5 个任务 → 任务分配均衡（每个 Worker 接受 2-3 个）

**关键文件：** `master/internal/scheduler/scheduler.go`、`deploy/migrations/`（worker_registry 已在 19.B2）

---

### Story 19.B4: 队列状态 API (`/api/queue/status`)

As a 管理员/用户,
I want 通过 `/api/queue/status` 实时查看队列深度、Worker 负载、预估等待时间,
So that 我能监控任务调度状况，决定是否提交新任务。

**基础前置：** Story 19.B3（任务调度器）
**所属 Track：** B（Schema+Scheduler+Queue）

**Acceptance Criteria:**

**Given** PRD §3.1.3 + §6.6 + FR37 要求队列状态 API

**When** 实现队列状态查询端点

**Then**
- `master/internal/scheduler/queue_status.go`：
  - `GET /api/queue/status` —— 返回 `{queue_depth, active_workers, available_slots, estimated_wait_s}`
  - queue_depth 来自 RabbitMQ Prometheus 插件
  - active_workers = count(worker_registry where status='alive')
  - available_slots = sum(worker.capacity - worker.current_task_count)
  - estimated_wait_s = queue_depth / active_workers * avg_step_duration_s
- 缓存策略：5 秒 TTL（避免高频查询压垮 RabbitMQ）

**And**
- 单元测试：queue_depth 计算 / available_slots 计算 / 缓存命中
- 集成测试：提交 5 个任务 → 查询 /api/queue/status → queue_depth=5, available_slots=remaining

**关键文件：** `master/internal/scheduler/queue_status.go`

---

### Story 19.B5: tasks.version 双写互斥（Master ops_force 写）+ audit_log

As a Master 服务,
I want 在 Worker dead / 强杀 / 全局超时等运维场景下，原子写 PG tasks.status='failed'（带 version 期望值）,
So that 运维写与 Agent 业务写在并发场景下可控可追溯。

**基础前置：** Story 19.A1（Master 骨架）+ Story 19.B2（tasks.version/status_source 迁移）
**所属 Track：** B（Schema+Scheduler+Queue）
**并行解耦点：** 与 C2（NotifyUploadComplete）并行——B5 实现 ops_force 写入器，C2 实现 uploading→queued 通知；两者共用 tasks.version 列但写入场景不重叠。

**Acceptance Criteria:**

**Given** AD-35 要求 tasks.status 双写互斥与运维强制写

**When** 实现 ops_force 写入器 + audit_log

**Then**
- `master/internal/scheduler/task_writer.go`：
  - 公开方法：`WriteWithVersion(task_id, expectedVersion, newStatus, source, errorMsg)` → `UPDATE tasks SET status=:newStatus, status_source=:source, version=version+1, error_msg=:errorMsg WHERE task_id=:id AND version=:expectedVersion`
  - `affected_rows=0` → 冲突：记 `audit_log`（reason="version_conflict"），返回 ConflictError
  - `ops_force` 写者优先级：冲突时仍写成功（带 version+1），记 `audit_log`（reason="ops_force_override", prev_status, prev_source）
  - 业务写检测到被覆盖不强反转，仅记审计
- Master 在以下场景调 ops_force 写：
  - Worker dead（Story 20.C1 心跳超时 30s）→ `status='failed'`, `status_source='ops_force'`, `error_msg='Worker dead, forced fail by Master (timeout 30s)'`
  - 全局超时 30min → `status='timeout'`, `status_source='ops_force'`, `error_msg='Master timeout 30min'`
  - uploading 超时 1h → `status='failed'`, `status_source='ops_force'`, `error_msg='Upload timeout 1h'`
- `tasks.error_msg` 仅 status IN failed/timeout/cancelled 填写；运维写必填

**And**
- 单元测试：version 冲突场景 / ops_force 覆盖场景 / 业务写检测到被覆盖场景
- 集成测试：模拟 Worker dead → Master 30s 后 ops_force 写 → Agent 业务写尝试同时更新 → audit_log 包含 ops_force_override

**关键文件：** `master/internal/scheduler/task_writer.go`

---

### Story 19.C1: 边收边转上传 + uploading 状态 + 断点续查

As a 用户,
I want 上传大文件时分块上传 + 断点续传,
So that 网络中断后能恢复上传，且 Master 不暂存 GB 级文件。

**基础前置：** Story 19.B3（任务调度器，需要 worker_id 分配）
**所属 Track：** C（Upload+Realtime+Admin）

**Acceptance Criteria:**

**Given** AD-30 要求边收边转：Master 收到块后立即 gRPC streaming 转发 Worker；>100MB 自动分块（5MB/块）

**When** 实现上传端点

**Then**
- API 端点：
  - `POST /api/tasks` —— 创建任务（返回 task_id + worker_id）
  - `PUT /api/upload/{task_id}/chunk/{index}` —— 单块上传（携带 md5 字段）
  - `GET /api/upload/{task_id}/status` —— 返回 `{received_chunks, missing_chunks}`（断点续查）
  - `DELETE /api/tasks/{task_id}` —— 取消 uploading 任务
- `master/internal/upload/streaming.go`：
  - 收到块 → MD5 校验 → 标记 PG `upload_chunks` 表（task_id, chunk_index, received, md5）
  - 立即 gRPC streaming 转发到目标 Worker
  - 转发失败整块重传（内网，不需要断点续传）
- uploading 状态：
  - 任务对所有者可见（不在公共列表）
  - Master 定时扫描 uploading 超过 1h 的任务 → 标记 failed + 通知 Worker 清理
- ≤100MB 文件：整体上传不分块（单次 PUT）
- Master 写 `execution_id=1` 在 uploading 创建时（Agent 收到 NotifyUploadComplete 不重新生成）

**And**
- Master 不暂存文件（无 MASTER_TEMP_DIR 配置项）
- 块状态存 PG `upload_chunks` 表（19.B2 已迁移）
- 单元测试：MD5 校验 / 分块接收 / 断点续查 / 超时扫描
- 集成测试：上传 50MB 文件 → 取消 → 重新提交 → 续传缺失块 → 完成

**关键文件：** `master/internal/upload/`

---

### Story 19.C2: NotifyUploadComplete gRPC RPC + upload_complete handler

As a Master 服务,
I want 暴露 NotifyUploadComplete gRPC RPC 给 Agent Service,
So that uploading→queued 状态切换走专用通道不复用 RabbitMQ。

**基础前置：** Story 19.A1（Master 骨架）+ Story 19.C1（上传 + uploading 状态）+ Story 19.C3（WebSocket 状态广播，用于状态推送）
**所属 Track：** C（Upload+Realtime+Admin）
**并行解耦点：** 与 B5（ops_force 写）并行——B5 处理运维写，C2 处理 uploading→queued 通知；proto 契约与 Agent Story 22.A2 字段一致。

**Acceptance Criteria:**

**Given** AD-34 要求 uploading→queued 通知走 gRPC 专用通道

**When** 实现 NotifyUploadComplete gRPC RPC + upload_complete handler

**Then**
- `master/internal/gateway/worker.proto` + `master/internal/gateway/worker_grpc.pb.go`：
  - `rpc NotifyUploadComplete(NotifyUploadCompleteRequest) returns (NotifyUploadCompleteResponse)`
  - 请求：`{task_id, execution_id, worker_id, file_count, total_md5}`
  - 响应：`{accepted, current_status, current_version}`
- `master/internal/upload/upload_complete.go`：
  - 接收上传完成（来自 Story 19.C1 的块接收完成事件）→ 校验 MD5 全部通过 → 调 Agent Service `NotifyUploadComplete(task_id, execution_id)`（gRPC client stub）
  - 不复用 RabbitMQ task.dispatch（专门通道）
  - Agent Service 返回错误时 Master 重试 3 次（指数退避）+ 记 audit_log

**And**
- 单元测试：MD5 全部校验通过 → 调 Agent NotifyUploadComplete / Agent 返回错误 → 重试 3 次
- 集成测试：上传完成 → Master 调 NotifyUploadComplete → Agent 启动 LangGraph agent → 写 PG status=queued
- proto 契约与 `agent/api/worker.proto`（Story 22.A2）字段一致

**关键文件：** `master/internal/upload/upload_complete.go`、`master/internal/gateway/worker.proto`

---

### Story 19.C3: WebSocket 状态广播（订阅 RabbitMQ task.status fanout）

As a 用户,
I want 实时收到任务状态变化,
So that 我能跟踪进度，连接失败时降级为 HTTP 轮询。

**基础前置：** 无（WS manager 桩可在 R1 启动，订阅逻辑待 B3 RabbitMQ producer 就绪后接入）
**所属 Track：** C（Upload+Realtime+Admin）
**并行解耦点：** R1 可先实现 WS 连接管理 + 桩订阅；B3 完成后接入真实 RabbitMQ task.status fanout。

**Acceptance Criteria:**

**Given** AD-3 要求 Agent Service 通过 RabbitMQ task.status fanout 广播 → Master 订阅 → WebSocket 推送

**When** 实现 WebSocket Manager

**Then**
- `master/internal/ws/manager.go`：连接管理（task_id → Set[WebSocket]）
  - `subscribe(ws, task_id)` / `unsubscribe(ws, task_id)` / `broadcast(task_id, payload)`
- `master/internal/ws/subscriber.go`：订阅 RabbitMQ `task.status` fanout → 根据 task_id 路由到对应 WebSocket
- WebSocket 端点：`/ws/status`
- 客户端协议：
  - 客户端发送：`{"action":"subscribe","task_id":"..."}`
  - 服务端推送：`{"type":"task_status","task_id":"...","payload":{...}}`（payload 含完整状态快照）
- 自动重连：客户端连续 3 次重连失败 → 降级为 HTTP 轮询（GET /api/tasks/{id}/status 每 5s）
- WebSocket 恢复后自动切回

**And**
- 单元测试：连接管理（subscribe/unsubscribe）/ payload 格式
- 集成测试：2 个 WebSocket 客户端订阅同一 task → Agent 状态广播 → 两个客户端都收到

**关键文件：** `master/internal/ws/`

---

### Story 19.C4: 管理员端点 + admin_actions 审计表

As a 管理员,
I want 访问 /api/admin/* 查看系统状态、用户、任务并触发运维操作,
So that 我能监控系统健康。

**基础前置：** Story 19.A2（JWT 含 is_admin）
**所属 Track：** C（Upload+Realtime+Admin）

**Acceptance Criteria:**

**Given** PRD §7.1 + AD-1 + FR31 要求 /api/admin/* 需 is_admin

**When** 实现管理员端点

**Then**
- `master/internal/admin/router.go`：所有端点 RequireAdmin 中间件
- 端点：
  - `GET /api/admin/tasks` —— 列出所有任务（含 uploading 状态）
  - `GET /api/admin/users` —— 列出所有用户
  - `GET /api/admin/workers` —— Worker 状态（在线/离线/容量/当前任务数）
  - `GET /api/admin/audit-log` —— 审计日志查询
  - `POST /api/admin/cleanup/trigger` —— 手动触发数据清理
  - `PUT /api/admin/config` —— 系统配置（仅允许部分配置项）
- 所有管理员操作写入 PG `admin_actions` 表（19.B2 已迁移）：
  - `id` PK, `admin_user_id` FK, `action` varchar, `target` varchar, `result` varchar, `created_at`, `trace_id`

**And**
- 管理员路由前端占位页（沿用现有 AdminPage.vue 占位壳，路由守卫已实现）
- 单元测试：RequireAdmin 中间件（401/403 路径）/ 每个端点鉴权
- 集成测试：管理员登录 → 调用每个端点 → admin_actions 记录正确

**关键文件：** `master/internal/admin/`

---

## Epic 20: Proto/通信层与生命周期

**Epic 目标：** 定义 Master/Worker/Agent Service 通信契约，实现三通道通信模型（gRPC/MCP/RabbitMQ），支持生命周期管理（注册/心跳/死检测/优雅关停）。

**FRs 覆盖：** FR24, FR26

### 并行编排方案（3 人 × 4 轮）

**关键路径：** A1 → A2 → A3（Proto → 注册心跳 → 优雅关停取消）
**并行解耦点：** A1（proto）是 A2/B2/C1 的硬阻塞，但 B1（RabbitMQ 拓扑）只依赖 Epic 19 的 B3 producer，可与 A1 并行。C2（集成测试）可全程并行编写测试桩。

**依赖图：**
```
R1 (3-way)   A1(proto) ──┬── B1(RabbitMQ 拓扑, deps Epic19.B3)  C2(测试桩)
                         │
R2 (3-way)   A2◄─A1      B2◄─A1(mTLS)  C1◄─A1(OTel)
               │
R3 (1-way)   A3◄─A2      (B/C 联调)
               │
R4 (集成)    C2 finalize（proto conformance + RabbitMQ failover + lifecycle + mTLS 端到端）
```

| 轮次 | Dev A (Proto+Lifecycle) | Dev B (RabbitMQ+mTLS) | Dev C (Tracing+集成测试) |
|------|------|------|------|
| R1 | 20.A1 Proto+CI 生成 | 20.B1 RabbitMQ 拓扑+幂等 | 20.C2 测试桩+conformance |
| R2 | 20.A2 注册+心跳+死检测 | 20.B2 mTLS | 20.C1 OTel SDK |
| R3 | 20.A3 优雅关停+取消传播 | (B 联调) | 20.C1 Jaeger 部署（cont.） |
| R4 | 集成测试 | 集成测试 | 集成测试套件交付 |

**接口契约（R1 启动前对齐）：**
- **proto 文件清单**：`task.proto` / `task_state.proto` / `agent.proto` / `worker.proto` / `mcp_tools.proto`（AD-32 共维护）
- **gRPC service 签名**：Worker `{RegisterWorker, Heartbeat, UploadChunk, RunScript, ReadFile, WriteFile, ListFiles, QueryData, CancelTask, CleanupTask}`；Agent `{StreamTokens, CancelTask, FocusCluster, PrepareShutdown, NotifyUploadComplete}`
- **状态机枚举**：`uploading/queued/init/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving/finished/failed/timeout/cancelled`
- **RabbitMQ exchange**：`task.dispatch`（direct, durable）/ `task.status`（fanout, durable）/ `task.dlx`（DLX）
- **心跳常量**：`HEARTBEAT_INTERVAL=10s` / `HEARTBEAT_TIMEOUT=30s`（3 次未收到标记 dead）
- **mTLS CA**：`deploy/tls/` 集群内部 CA（开发用 mkcert）；gRPC server/client 共用 CA 验证

---

### Story 20.A1: Proto 定义 + CI 自动生成代码

As a 架构师,
I want 定义共享 proto 并在 proto PR 合并时自动生成 Go/Python 代码,
So that 三服务契约一致且同步更新。

**基础前置：** Story 19.A1（Go 骨架，proto 生成代码落到 master/internal/proto/）
**所属 Track：** A（Proto+Lifecycle）

**Acceptance Criteria:**

**Given** AD-3 + AD-27 + AD-32 要求 proto 共享 + CI 自动生成 + 共用契约

**When** 创建 proto/ + 生成代码 + CI 工作流

**Then**
- `proto/` 目录：
  - `task.proto`：task 完整信息（id, label, user_id, status, worker_id, params, timestamps, version, status_source, execution_id）
  - `task_state.proto`：状态机枚举 + 转换矩阵（uploading/queued/init/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving/finished/failed/timeout/cancelled）
  - `agent.proto`：Agent Service RPCs
    - `rpc StreamTokens(StreamTokensRequest) returns (stream TokenChunk)`
    - `rpc CancelTask(CancelTaskRequest) returns (CancelTaskResponse)`
    - `rpc FocusCluster(FocusClusterRequest) returns (FocusClusterResponse)`
    - `rpc PrepareShutdown(PrepareShutdownRequest) returns (PrepareShutdownResponse)`
    - `rpc NotifyUploadComplete(NotifyUploadCompleteRequest) returns (NotifyUploadCompleteResponse)`
  - `worker.proto`：Worker RPCs
    - `rpc RegisterWorker(RegisterRequest) returns (RegisterResponse)`
    - `rpc Heartbeat(HeartbeatRequest) returns (HeartbeatResponse)`
    - `rpc UploadChunk(stream ChunkData) returns (UploadChunkResponse)`
    - `rpc RunScript(RunScriptRequest) returns (RunScriptResponse)`
    - `rpc ReadFile(ReadFileRequest) returns (ReadFileResponse)`
    - `rpc WriteFile(WriteFileRequest) returns (WriteFileResponse)`
    - `rpc ListFiles(ListFilesRequest) returns (ListFilesResponse)`
    - `rpc QueryData(QueryDataRequest) returns (QueryDataResponse)`
    - `rpc CancelTask(CancelTaskRequest) returns (CancelTaskResponse)`
    - `rpc CleanupTask(CleanupTaskRequest) returns (CleanupTaskResponse)`
  - `mcp_tools.proto`：共用 RunScriptRequest/Response + ScriptErrorCode（AD-32，详见 Story 21.B2）
- CI 工作流（`.github/workflows/proto-ci.yml`，仅在本地复现）：
  - proto lint（protolint 或 buf lint）
  - 生成 Go 代码（protoc-gen-go）→ `master/internal/proto/`
  - 生成 Python 代码（grpc_tools.protoc）→ `agent/proto/` + `worker/proto/`
  - 服务版本号跟随 proto 版本（semver）
- 镜像版本格式：`{service}:{proto_major}-{git_short_sha}`

**And**
- proto 编译通过（`protoc --go_out=. --go-grpc_out=. proto/*.proto`）
- 生成的 Go 代码 `go build` 通过
- 生成的 Python 代码 `python -c "import proto.task_pb2"` 通过
- 单元测试：proto 字段完整性 / 状态机转换矩阵验证

**关键文件：** `proto/*.proto`、`master/internal/proto/`（生成）、`agent/proto/`（生成）、`worker/proto/`（生成）

---

### Story 20.B1: RabbitMQ 拓扑 + 消息幂等（processed_messages）

As a 架构师,
I want 配置 RabbitMQ 拓扑（task.dispatch + task.status + DLQ）+ Agent Service 消费幂等,
So that 消息不丢失不重复。

**基础前置：** Story 19.B3（RabbitMQ producer 已在 Master）
**所属 Track：** B（RabbitMQ+mTLS）
**并行解耦点：** 与 A1（proto）完全独立——B1 处理 RabbitMQ 拓扑 + 幂等表，不依赖 proto 定义。

**Acceptance Criteria:**

**Given** AD-3 + AD-26 要求幂等消费

**When** 部署 RabbitMQ + 实现幂等消费

**Then**
- RabbitMQ 拓扑（在 Master 启动时声明）：
  - Exchange `task.dispatch` (direct, durable) → Queue `agent.task.dispatch` (durable)
  - Exchange `task.status` (fanout, durable) → Queue `master.task.status` (durable) + 可选多订阅
  - DLX `task.dlx` + Queue `task.dlq` (durable)
  - 重试机制：消费者 reject → 30s 后重试 → 60s → 120s → DLQ
- `processed_messages` 表：`(message_id UUID PK, processed_at TIMESTAMP)`，TTL 1h
- pg_cron job：每小时 `DELETE WHERE processed_at < now() - interval '1 hour'`
- Agent Service 消费逻辑：
  1. 收到消息 → 检查 `properties.message_id` (UUID v7)
  2. INSERT INTO processed_messages (message_id) ON CONFLICT DO NOTHING → 返回 rows affected
  3. rows=1 → 执行 → ack
  4. rows=0 → 已处理过 → ack
- 降级策略：RabbitMQ 不可用 → Master 内存队列（容量 100，超限返回 503）→ 降级事件记 PG → 恢复后自动切回 → 降级期间 Autopilot 暂停

**And**
- 单元测试：消息幂等（同 message_id 两次消费只执行一次）/ DLQ 重试 3 次后入死信
- 集成测试：RabbitMQ 不可用 → Master 启动 → 内存队列工作 → 提交 5 个任务 → RabbitMQ 恢复 → 自动切回

**关键文件：** `master/internal/rabbitmq/`、`agent/consumer/`

---

### Story 20.A2: Worker/Agent Service 注册 + 心跳 + 死检测

As a 架构师,
I want Worker 和 Agent Service 启动时注册到 Master 并定期发送心跳,
So that Master 实时掌握在线实例并能检测 dead 状态。

**基础前置：** Story 20.A1（proto 定义）+ Story 19.B3（Worker 注册表）
**所属 Track：** A（Proto+Lifecycle）

**Acceptance Criteria:**

**Given** AD-16 + NFR27 要求 10s 心跳间隔，3 次未收到（30s）标记 dead

**When** 实现生命周期管理

**Then**
- Worker 启动：`worker/main.py` 调用 gRPC `RegisterWorker({worker_id, capacity})` → Master 写 worker_registry
- Agent Service 启动：`agent/main.py` 调用 gRPC `RegisterAgentService({agent_id})` → Master 写 agent_service_registry
- 心跳：每 10s 发送 `Heartbeat({worker_id, current_task_count})` → Master 更新 last_heartbeat
- 死检测：Master 定时器每 10s 扫描：
  - `now - last_heartbeat > 30s` → 标记 dead
  - Worker dead → 该 Worker 上 running 任务标记 failed（error_msg="Worker dead, forced fail by Master (timeout 30s)"）+ 通知 Agent（取消其 agent 实例）→ 调 Story 19.C3 ops_force 写
  - Agent Service dead → 通知用户"Agent 暂时不可用，请稍后重试"
- 心跳超时常量：`HEARTBEAT_INTERVAL=10s`, `HEARTBEAT_TIMEOUT=30s`

**And**
- 单元测试：心跳间隔 / 超时检测 / dead 状态触发任务 failed
- 集成测试：Worker 注册 → 发送心跳 → 停止发送 → 30s 后 Master 标记 dead → 该 Worker 任务标记 failed

**关键文件：** `master/internal/lifecycle/`、`worker/main.py`、`agent/main.py`

---

### Story 20.A3: 优雅关停 + CancelTask 取消传播链

As a 运维工程师,
I want Master 收到 SIGTERM 后优雅关停（通知 Worker/Agent 完成当前 step）,
So that 正在执行的任务不丢失，用户取消的 task 能完整传播。

**基础前置：** Story 20.A2（生命周期）
**所属 Track：** A（Proto+Lifecycle）

**Acceptance Criteria:**

**Given** AD-16 优雅关停时序 + AD-31 + NFR26 取消传播链

**When** 实现优雅关停 + 取消传播

**Then**
- **优雅关停（Master SIGTERM）**：
  1. Master 标记 draining → 停止接受新任务
  2. gRPC `PrepareShutdown` 通知所有 Worker/Agent Service
  3. Worker：MCP Server 发 SSE `{"type":"shutdown"}` → 停止接受新 MCP 调用 → current step 完成 → 发状态 → 断开 gRPC
  4. Agent Service：完成当前推理轮次 + PG 写入 → 断开 MCP + gRPC
  5. Master 等待所有 Worker/Agent 注销（超时 60s）→ 关闭自身
- **取消传播链（用户取消 task）**：
  1. `POST /api/tasks/{id}/cancel` → Master 写 PG cancelled（status_source='user_cancel'）+ RabbitMQ task.status 广播
  2. Master gRPC `CancelTask(task_id)` → Agent Service（标记 LangGraph state cancelled，停止推理）
  3. Master gRPC `CancelTask(task_id)` → Worker（script_runner 查 task_id→PID → SIGTERM，5s 后 SIGKILL）
  4. Worker 清理部分输出文件（保留上传的原始 h5ad/fasta）
  5. Agent Service gRPC Stream → Master → WebSocket → 前端"任务已取消"
- Docker Compose `stop_grace_period: 120s`
- uploading 状态下关停/取消：Master 不下发 CancelTask（Worker 尚无 PID，Agent 未启动），仅写 PG + 通知 Worker 清理部分文件 + 释放 capacity

**And**
- 单元测试：draining 状态拒绝新任务 / CancelTask 完整链路 mock / PID terminate 逻辑
- 集成测试：提交任务 → 任务进入 running → 用户取消 → Agent + Worker 都收到 CancelTask → 30s 内任务标记 cancelled

**关键文件：** `master/internal/shutdown/`、`worker/script_runner.py`、`agent/cancel_handler.py`

---

### Story 20.B2: mTLS 内部通信（集群 CA + gRPC 配置）

As a 安全工程师,
I want Master↔Worker gRPC 使用 mTLS,
So that 内部通信加密且证书可验证。

**基础前置：** Story 20.A1（proto 定义）
**所属 Track：** B（RabbitMQ+mTLS）
**并行解耦点：** 与 C1（OTel）并行——B2 处理传输层加密，C1 处理追踪层；两者都依赖 A1 proto 但互不依赖。

**Acceptance Criteria:**

**Given** AD-17 要求 mTLS 集群内部 CA

**When** 实现 mTLS 配置

**Then**
- mTLS（Master↔Worker/Agent Service）：
  - `deploy/tls/` 生成集群内部 CA（开发用 mkcert 或自签脚本）
  - gRPC server 配置：`tls.Config{ Certificates: []tls.Certificate{...}, ClientCAs: caPool, ClientAuth: tls.RequireAndVerifyClientCert }`
  - gRPC client 配置：相同 CA 验证 server
- RabbitMQ/PG 连接启用 TLS（生产环境）
- 证书轮换：证书有效期 90 天，到期前 7 天告警（与 23.C1 联动）

**And**
- mTLS 配置错误时启动失败（fail-fast）
- 单元测试：证书加载 / CA 验证 / 无证书连接被拒
- 集成测试：Master ↔ Worker gRPC 调用走 mTLS / 无证书客户端被拒

**关键文件：** `deploy/tls/`、`master/internal/gateway/tls.go`、`worker/tls.py`、`agent/tls.py`

---

### Story 20.C1: OTel SDK + Jaeger v2 + 全链路 trace_id

As a 安全工程师,
I want OTel trace_id 贯穿 Master/Worker/Agent 全链路,
So that 问题可追踪。

**基础前置：** Story 20.A1（proto 定义，gRPC interceptor 需要 proto 生成代码）
**所属 Track：** C（Tracing+集成测试）

**Acceptance Criteria:**

**Given** AD-8 要求 OTel 全链路追踪

**When** 实现 OTel SDK 集成 + Jaeger v2 部署

**Then**
- OTel SDK 接入：
  - Go：`go.opentelemetry.io/otel/sdk/trace` + `otelgrpc` interceptor（自动注入/提取 span）
  - Python：`opentelemetry-sdk` + `opentelemetry-instrumentation-grpc` + `opentelemetry-instrumentation-pika`
  - gRPC interceptor 自动注入/提取 trace_id
  - MCP HTTP+SSE 调用通过 HTTP header 自动传播
  - RabbitMQ message property 手动实现 TextMapPropagator 注入/提取
- Jaeger v2 (OTel Collector 模式) 做可视化
  - 接收 gRPC OTLP 协议
  - 存储 trace（默认内存 + ES 后端可选）
- trace_id 字段贯穿：step_executions 表 / Agent 输出 / 日志 / WebSocket 推送

**And**
- 单元测试：OTel span 创建 / trace_id 透传 / RabbitMQ 注入提取
- 集成测试：Master → Worker 调用 → Jaeger UI 中可见完整 trace

**关键文件：** `master/internal/otel/`、`worker/otel.py`、`agent/otel.py`、`deploy/jaeger/`

---

### Story 20.C2: 通信层集成测试套件

As a QA 工程师,
I want 通信层有完整的集成测试套件,
So that proto/RabbitMQ/lifecycle/mTLS 变更有回归保障。

**基础前置：** 无（测试桩可 R1 启动；真实断言随各 story 完成逐步接入）
**所属 Track：** C（Tracing+集成测试）
**并行解耦点：** 测试套件全程并行编写，各 story 完成后接入对应断言。

**Acceptance Criteria:**

**Given** A1/A2/A3/B1/B2/C1/C2 各 story 产出通信层能力

**When** 编写通信层集成测试套件

**Then**
- `tests/integration/proto_conformance.py`：
  - 三服务（Master/Worker/Agent）生成的 proto 代码字段一致
  - 状态机转换矩阵验证（非法转换抛错）
- `tests/integration/rabbitmq_failover.py`：
  - RabbitMQ 不可用 → Master 内存队列降级 → 恢复后切回
  - processed_messages 幂等（同 message_id 两次消费只执行一次）
  - DLQ 重试 3 次后入死信
- `tests/integration/lifecycle.py`：
  - Worker 注册 → 心跳 → 停止 → 30s 标记 dead → 任务 failed
  - 优雅关停：Master SIGTERM → Worker 完成当前 step → 安全退出
  - CancelTask 完整链路：用户取消 → Agent + Worker 都收到
- `tests/integration/mtls.py`：
  - Master ↔ Worker gRPC 走 mTLS
  - 无证书客户端被拒
  - OTel trace_id 贯穿 Master → Worker → Agent

**And**
- 测试套件可独立运行（`pytest tests/integration/ -k "comm_layer"`）
- CI 流水线（23.C1）引用此套件
- 各 story 的集成测试断言汇集到此套件（避免散落）

**关键文件：** `tests/integration/proto_conformance.py`、`rabbitmq_failover.py`、`lifecycle.py`、`mtls.py`

---

## Epic 21: Python Worker — 通用 MCP Server

**Epic 目标：** Worker 成为通用 script 执行器，**不内置任何 skill 特定代码**——所有 skill 的 scripts 由 skill 作者在 Agent 侧提供，Worker 仅暴露通用 MCP 工具（run_script/read_file/write_file/list_files/query_data）。文件与执行同位，task_id 级互斥。

**架构原则（关键澄清）：**
- Worker 是"哑执行器"——不感知 xener 是什么
- Skill（SKILL.md + scripts + reference docs）由 skill 作者维护，位于 `agent/skills/{skill_name}/`（Agent 侧）
- Agent 通过 MCP `run_script` 工具调用 Worker 执行 skill 的 scripts
- Worker 不知道也不关心脚本语义，只负责子进程管理、互斥、取消、超时

**FRs 覆盖：** FR19, FR25, FR26, FR32(Worker), FR33(Worker)

### 并行编排方案（3 人 × 5 轮）

**关键路径：** A1 → B1 → B2（MCP Server → script_runner → 契约统一）；C3（MCP cancel）与 C2（幂等）都依赖 B1，在 Track C 串行。
**并行解耦点：** A1（MCP+gRPC Server 同进程）是 B1/B2/C2/C3 的硬阻塞；C1（PG 只读）只依赖 Epic 19.B1 schema 可 R1 并行；A2（Worker 生命周期）只依赖 Epic 20.A2 lifecycle 骨架可 R2 并行。

**依赖图：**
```
R1 (2-way)   A1 ──┬── C1(deps Epic19.B1)
                 │
R2 (2-way)   A2(deps Epic20.A2)  B1◄─A1      (C 待 B1)
                               │
R3 (2-way)                     B2◄─A1+B1  C2◄─B1     (A 联调)
                                          │
R4 (1-way)                                C3◄─A1+B1  (A/B 联调)
R5 (集成)    端到端联调（MCP 调用 → script 执行 → 取消传播 → 幂等重试）
```

| 轮次 | Dev A (MCP Server+Lifecycle) | Dev B (Script Runner) | Dev C (PG+幂等+Cancel) |
|------|------|------|------|
| R1 | 21.A1 MCP+gRPC Server+工具集 | (待 A1) | 21.C1 PG 只读+YAML 降级 |
| R2 | 21.A2 注册+心跳+关停 | 21.B1 script_runner+互斥 | (C 待 B1，做联调准备) |
| R3 | (A 联调支持) | 21.B2 契约统一+allowlist | 21.C2 processed_messages |
| R4 | (A 联调支持) | (B 联调支持) | 21.C3 MCP cancel endpoint |
| R5 | 集成测试 | 集成测试 | 集成测试 |

**接口契约（R1 启动前对齐）：**
- **MCP 工具签名**：`run_script(script_path, params, task_id, execution_id, message_id, timeout_s)` / `read_file(path)` / `write_file(path, content)` / `list_files(directory)` / `query_data(query_type, params)`
- **统一返回 JSON**：`{success, metrics, output_files, errors, duration_s, message_id}`
- **错误码枚举**：`SCRIPT_NOT_FOUND=1, TASK_BUSY=2, TIMEOUT=3, INVALID_ARGUMENT=4, INTERNAL=5, MESSAGE_REPLAYED=6`
- **路径白名单**：所有工具的 path 必须位于 worker 工作区 `user_data/{task_label}/` 内，越界拒绝
- **skill_path_allowlist**：Worker 启动时由 Master gRPC `RegisterSkill` 注册，禁止未声明脚本执行
- **processed_messages schema**：`(message_id PK, task_id, script_path, params_hash, response JSONB, processed_at TIMESTAMPTZ)`，TTL 1h
- **running_scripts 反转语义**：存的是已确认在飞的执行（不是按 task_id 单一锁）；message_id 命中已存在条目但 params 不同 → MESSAGE_REPLAYED（不是 TASK_BUSY）

---

### Story 21.A1: MCP Server + gRPC Server 同进程 + 通用工具集

As a Agent Service,
I want 通过 MCP 调用 Worker 通用工具（run_script/read_file/write_file/list_files/query_data）,
So that 我能在不感知具体 step 语义的情况下驱动 pipeline。

**基础前置：** Story 20.A1（proto 定义）
**所属 Track：** A（MCP Server+Lifecycle）
**并行解耦点：** 产出 MCP Server + gRPC Server 同进程骨架 + 5 个工具的接口签名（实现为 stubs 调用 script_runner），B1/C2/C3 按此骨架填充执行逻辑。

**Acceptance Criteria:**

**Given** AD-4 + AD-21 要求 Worker 暴露通用 MCP 工具集，与 Claude Code Bash/Read/Write 对等

**When** 实现 Worker MCP Server + gRPC Server 同进程

**Then**
- `worker/mcp_server.py`：使用 MCP Python SDK（HTTP+SSE transport）
- 工具实现（**所有工具不感知领域语义，路径由调用方提供**）：
  - `run_script(script_path, params, task_id, execution_id, message_id, timeout_s)` —— 通过 task_id 互斥执行 `script_path` 指向的 Python 脚本（**脚本文件由调用方负责部署到 Worker 工作区**，Worker 不感知 skill 是什么）
  - `read_file(path)` —— 读取 Worker 工作区文件（路径由调用方提供）
  - `write_file(path, content)` —— 写入 Worker 工作区文件（路径由调用方提供）
  - `list_files(directory)` —— 列出 Worker 工作区目录
  - `query_data(query_type, params)` —— 查询结构化数据（注释结果、metrics）
- 所有工具不感知领域语义（不区分 xener vs 其他 skill）
- 通用防护：script 不存在返回错误、超时中断、幂等性保障、path 越界拒绝（必须位于 worker 工作区 `user_data/{task_label}/`）
- Worker 启动时 MCP Server 和 gRPC Server 在同一 Python 进程中运行（asyncio 多协程）
- Worker gRPC 暴露 RunScript RPC（与 MCP run_script 对等，Master 通过 gRPC 调用时同样传完整 script_path）
- run_script 实现 stub：调用 `script_runner.execute()`（21.B1 实现真实逻辑，本 story 先返回 NOT_IMPLEMENTED）

**And**
- 单元测试：每个工具独立测试（mock script / mock file system）/ path 越界拒绝
- 集成测试：MCP Client 调用 → Worker 执行 → 返回正确结果（stub 阶段返回 NOT_IMPLEMENTED，B1 完成后端到端）

**关键文件：** `worker/mcp_server.py`、`worker/api/grpc_server.py`

---

### Story 21.B1: script_runner + task_id 互斥 + CancelTask terminate

As a 架构师,
I want Worker 的 script_runner 维护 task_id→PID 进程表,
So that 同一 task_id 同时只有一个 script 在执行，取消时能正确终止。

**基础前置：** Story 21.A1（MCP Server 骨架）
**所属 Track：** B（Script Runner）

**Acceptance Criteria:**

**Given** AD-2 要求 script_runner 维护 running_scripts 表

**When** 实现 script_runner 真实执行逻辑（替换 A1 的 stub）

**Then**
- `worker/script_runner.py`：
  - `running_scripts: dict[task_id, PID]`
  - `run_script(task_id, script_path, params)`（与 MCP run_script 工具签名一致，**script_path 由调用方提供**）：
    - 查 task_id 是否在 running_scripts 中 → 是 → 返回 `{success: false, errors: ["task {task_id} already has a running script"]}`
    - 校验 script_path 在 worker 工作区白名单内（防止越界执行）
    - 子进程执行 script（subprocess.Popen + asyncio.create_subprocess_exec）
    - 注册 task_id → PID
    - 等待完成 + 捕获 stdout（解析 JSON）+ 超时管理
    - 完成后从 running_scripts 移除
  - `cancel_task(task_id)`（gRPC CancelTask 调用）：
    - 查 PID → `terminate()` (SIGTERM) → 5s 后若仍存活 → `kill()` (SIGKILL)
    - 清理部分输出文件（保留上传的原始 h5ad/fasta）
    - 从 running_scripts 移除
- 超时：全局 30min（Master 通过 PG submit_time + 定时扫描检测），单个 script 可配置（SKILL.md 定义）

**And**
- 单元测试：task_id 互斥（同 task_id 第二次调用返回错误）/ 超时管理 / 取消时 PID terminate
- 集成测试：提交 task → 立即取消 → 30s 内子进程终止 + 部分输出清理

**关键文件：** `worker/script_runner.py`

---

### Story 21.B2: 脚本调用契约统一 + skill_path_allowlist

As a Worker 服务,
I want gRPC RunScript 与 MCP run_script 共用同一套契约（字段集/错误码/执行代码）,
So that 两条入口对调用方行为一致（Master 走 gRPC + Agent 走 MCP）。

**基础前置：** Story 21.A1（MCP + gRPC Server 同进程）+ Story 21.B1（script_runner 互斥）
**所属 Track：** B（Script Runner）
**并行解耦点：** 与 C2/C3 并行——B2 统一契约 + allowlist，C2 处理幂等缓存，C3 处理 cancel endpoint；三者都基于 B1 的 script_runner。

**Acceptance Criteria:**

**Given** AD-32 要求 gRPC RunScript ≡ MCP run_script 共用契约

**When** 实现脚本调用契约统一 + skill_path_allowlist

**Then**
- `shared/proto/mcp_tools.proto`（AD-4 + AD-32 共维护，已在 20.A1 定义）：
  - 公共 message `RunScriptRequest`：
    - `script_path` string（必填，Worker 校验必须在 `skill_path_allowlist` 注册表中）
    - `params` bytes (JSON 编码)
    - `task_id` string
    - `execution_id` int64
    - `message_id` string (UUID v7，重试幂等键)
    - `timeout_s` int32（软超时；硬超时 Worker 全局兜底 30min）
  - 公共 message `RunScriptResponse`：
    - `success` bool
    - `metrics` bytes (JSON)
    - `output_files` repeated string
    - `errors` repeated string
    - `duration_s` double
    - `message_id` string (echo)
  - 公共 enum `ScriptErrorCode`：`SCRIPT_NOT_FOUND=1, TASK_BUSY=2, TIMEOUT=3, INVALID_ARGUMENT=4, INTERNAL=5, MESSAGE_REPLAYED=6`
  - gRPC service：`service WorkerScriptRunner { rpc RunScript(RunScriptRequest) returns (RunScriptResponse); }`
- `worker/script_runner.py` 重构：两条入口共用同一段执行代码
  - `def execute(req: RunScriptRequest) -> RunScriptResponse` — 不区分调用方，仅 transport 层不同
  - 输入校验：`script_path` 必须在 `skill_path_allowlist`（Worker 启动时由 Master gRPC `RegisterSkill` 注册，禁止未声明脚本）
  - 输入校验：未在 proto 中声明的字段返回 `INVALID_ARGUMENT`
  - 软超时 `timeout_s`：到时 SIGTERM；硬超时 30min：到时 SIGKILL
- `worker/mcp_server.py`：
  - MCP `run_script` 工具：包装 `script_runner.execute()`，返回统一 JSON `{success, metrics, output_files, errors, duration_s, message_id}`

**And**
- 单元测试：proto 字段校验 / skill_path_allowlist 拒绝未注册脚本 / INVALID_ARGUMENT 返回
- 集成测试：Master gRPC RunScript(task_A, msg_X) + Agent MCP run_script(task_A, msg_X) → 共用执行（Worker 不重启，依赖 21.C2 幂等）
- proto 生成代码与 Master（Story 19.x）+ Agent（Story 22.A2）三方一致

**关键文件：** `shared/proto/mcp_tools.proto`、`worker/script_runner.py`、`worker/mcp_server.py`

---

### Story 21.C1: PG 只读连接 + YAML 降级

As a Worker,
I want 通过专用 worker_readonly 角色连接 PG 读取 tasks/step_executions/upload_sessions,
So that Worker 与 Agent Service 数据隔离，Worker 故障不污染主库。

**基础前置：** Story 19.B1（Schema 迁移，worker_readonly 角色已 GRANT）
**所属 Track：** C（PG+幂等+Cancel）
**并行解耦点：** 与 A1 完全独立——C1 处理 PG 连接 + YAML 降级，不依赖 MCP Server 骨架。

**Acceptance Criteria:**

**Given** AD-22 要求 Worker PG 只读范围（tasks/step_executions/upload_sessions 三表）

**When** 实现 PG 只读连接 + YAML 降级

**Then**
- `worker/core/database.py`：使用 `worker_readonly` 角色连接（DATABASE_URL_READONLY 环境变量）
- GRANT SELECT ON tasks, step_executions, upload_sessions TO worker_readonly
- 用途：
  - 断点恢复：读取 task 当前状态 + 已完成 step 的 metrics/output_files
  - 上传 chunk 状态：确认所有块已接收
- YAML 降级：
  - `data_info.yaml` 仅作为 skill 子进程的配置文件传入（不再作为状态存储）
  - Worker 不感知 YAML 内容——只透传给 skill 子进程
  - 移除 `migrate_yaml_tasks_to_db()` 迁移逻辑
  - 新架构不兼容旧 YAML 任务（启动时不加载旧 YAML 工作区）
- Worker 重启后从 PG 恢复断点（PG 不可用时 YAML 兜底交叉验证）

**And**
- 单元测试：worker_readonly 角色权限验证（GRANT 只 SELECT）/ PG 读取逻辑 / YAML 兜底
- 集成测试：Worker 启动 → 从 PG 恢复断点 → 任务继续执行

**关键文件：** `worker/core/database.py`、`deploy/migrations/XXXX_grant_worker_readonly.sql`

---

### Story 21.C2: processed_messages 缓存 + MESSAGE_REPLAYED 区分

As a Worker 服务,
I want 收到调用时先查 processed_messages 缓存命中即返回旧响应,
So that SSE 断线重连后 Agent 重发同一 message_id 实现幂等。

**基础前置：** Story 21.B1（script_runner 互斥）
**所属 Track：** C（PG+幂等+Cancel）
**并行解耦点：** 与 B2/C3 并行——C2 处理幂等缓存，B2 处理契约统一，C3 处理 cancel endpoint；三者都基于 B1。

**Acceptance Criteria:**

**Given** AD-33 要求 MCP 重试幂等：message_id 命中 processed_messages 表（TTL 1h）→ 立即返回缓存响应

**When** 实现 processed_messages 缓存 + MESSAGE_REPLAYED 区分

**Then**
- `worker/processed_messages.py`：
  - PG 表 `processed_messages (message_id PK, task_id, script_path, params_hash, response JSONB, processed_at TIMESTAMPTZ)`
  - 收到调用时先查表：`message_id` 存在且 `task_id+script_path+params_hash` 完全相同 → 返回缓存 response，不重启子进程
  - `message_id` 存在但 `task_id+script_path+params_hash` 不同 → 返回 `MESSAGE_REPLAYED`（**不是 `TASK_BUSY`**——让 Agent 区分协议错误与脚本失败）
  - TTL 1h：worker 启动时建 pg_cron job `DELETE FROM processed_messages WHERE processed_at < now() - interval '1 hour'`
- 缓存命中延迟 < 100ms（NFR24）

**And**
- 单元测试：processed_messages 缓存命中 / MESSAGE_REPLAYED vs TASK_BUSY 区分 / TTL 清理
- 集成测试：Master gRPC RunScript(task_A, msg_X) + Agent MCP run_script(task_A, msg_X) → 共用执行（Worker 不重启）

**关键文件：** `worker/processed_messages.py`

---

### Story 21.C3: MCP POST /mcp/cancel endpoint + running_scripts 反转语义

As a Worker 服务,
I want 提供 MCP /mcp/cancel 取消端点 + running_scripts 反转语义,
So that Agent 收到 CancelTask 后能关闭在飞 HTTP+SSE 连接，且重复投递能正确区分。

**基础前置：** Story 21.A1（MCP Server）+ Story 21.B1（script_runner 互斥）
**所属 Track：** C（PG+幂等+Cancel）

**Acceptance Criteria:**

**Given** AD-33 要求取消传播：Agent 收到 Master gRPC CancelTask → 调 Worker MCP POST /mcp/cancel

**When** 实现 MCP cancel endpoint + running_scripts 反转语义

**Then**
- `worker/mcp_server.py`：
  - MCP 新增 `POST /mcp/cancel`（HTTP POST，非 MCP 协议本身）：
    - 请求：`{task_id, message_id}`
    - Worker 收到后查 `running_scripts` 表，对应 PID 走 AD-31 流程（SIGTERM → 5s → SIGKILL）
    - 关闭在飞 HTTP+SSE 连接（abort response）
- `worker/running_scripts.py` 重构：互斥表反转语义
  - 存的是**已确认在飞**的执行（不是按 task_id 单一锁）
  - 新调用时若 `task_id` 已存在条目：
    - `message_id` 相同 → 返回已存在的结果（重复投递）
    - `message_id` 不同但 `script_path+params_hash` 相同 → 返回已存在的结果
    - `message_id` 不同 + `script_path+params_hash` 不同 → 返回 `TASK_BUSY`

**And**
- 单元测试：MCP /mcp/cancel → running_scripts 中 PID SIGTERM → 5s 后 SIGKILL / running_scripts 反转语义三种分支
- 集成测试：MCP /mcp/cancel → running_scripts 中 PID SIGTERM → 5s 后 SIGKILL
- 端到端延迟 < 200ms（NFR24）

**关键文件：** `worker/mcp_server.py`、`worker/running_scripts.py`

---

### Story 21.A2: Worker 启动注册 + 心跳上报 + 优雅关停 SSE shutdown

As a Worker 服务,
I want 启动时注册到 Master + 定期心跳 + 收到 shutdown 通知优雅退出,
So that Master 实时掌握 Worker 状态且关停不丢任务。

**基础前置：** Story 20.A2（proto + Master lifecycle 框架，Worker 侧实现）
**所属 Track：** A（MCP Server+Lifecycle）
**并行解耦点：** 与 A1 并行——A2 实现 Worker 侧注册/心跳/关停客户端，A1 实现 MCP/gRPC Server；两者在 Worker main.py 中组装。

**Acceptance Criteria:**

**Given** AD-16 + NFR26/NFR27 要求 Worker 注册 + 心跳 + 优雅关停

**When** 实现 Worker 侧生命周期客户端

**Then**
- `worker/main.py` 启动流程：
  1. 加载配置（环境变量）
  2. 连接 PG（worker_readonly 角色，21.C1）
  3. 启动 MCP Server + gRPC Server 同进程（21.A1，asyncio 多协程）
  4. gRPC `RegisterWorker({worker_id, capacity})` → Master 写 worker_registry
  5. 启动心跳协程：每 10s 发送 `Heartbeat({worker_id, current_task_count})`
- 心跳上报：`current_task_count` 从 `running_scripts` 表实时读取
- 优雅关停（接收 Master gRPC `PrepareShutdown`）：
  1. MCP Server 发 SSE `{"type":"shutdown"}` → 停止接受新 MCP 调用
  2. current step 完成 → 发状态 → 断开 gRPC
  3. 心跳停止 → Master 标记 draining
- `HEARTBEAT_INTERVAL=10s` / `HEARTBEAT_TIMEOUT=30s`

**And**
- 单元测试：启动流程顺序 / 心跳上报 current_task_count / PrepareShutdown 触发关停
- 集成测试：Worker 启动 → 注册 → 心跳 → Master PrepareShutdown → Worker 完成当前 step → 安全退出

**关键文件：** `worker/main.py`、`worker/lifecycle_client.py`

---

## Epic 22: Agent Service — 通用 Skill-Agent

**Epic 目标：** Agent Service 提供认知层——Autopilot 值守自主优化、对话栏、事后续事、双向联动。

**FRs 覆盖：** FR20, FR22, FR28, FR32(Agent), FR33(Agent), FR34(Agent), FR35(Agent), FR36(Agent)

### 并行编排方案（3 人 × 6 轮）

**关键路径：** A1 → B2 → B3 → C1 → C2（Agent 骨架 → LLM+质量评估 → 审计 → 会话 → UI 集成）；C3（取消链路）依赖 A2 可与 B3 并行。
**并行解耦点：** A1（LangGraph 骨架）是 B1/B2 的硬阻塞；B1（skill_loader）与 B2（LiteLLM）在 Track B 串行；B3（审计）只依赖 B2 的质量评估输出；C1（会话）依赖 B3；C2（UI）依赖 Epic 18.C2 + C1；C3（取消链路）依赖 21.C3 + A2。

**依赖图：**
```
R1 (2-way)   A1 ──┬── B1◄─A1
                 │
R2 (2-way)   A2◄─19.C2+21.B2  B2◄─A1+B1      (C 待 B3/A2)
                 │
R3 (2-way)                 B3◄─B2  C3◄─21.C3+A2   (A 联调)
                              │
R4 (1-way)                   C1◄─B3              (A/B 联调)
                              │
R5 (1-way)                   C2◄─18.C2+C1        (A/B 联调)
R6 (集成)    端到端联调（Autopilot 全流程 + 双向联动 + 取消传播 + 会话恢复）
```

| 轮次 | Dev A (LangGraph Agent) | Dev B (SkillLoader+LLM+Audit) | Dev C (Sessions+UI+重连) |
|------|------|------|------|
| R1 | 22.A1 Agent 骨架+MCP Client | 22.B1 skill_loader 三层 | (C 待 B3/A2，做联调准备) |
| R2 | 22.A2 NotifyUploadComplete+业务写 | 22.B2 LiteLLM+质量评估+闭世界 | (C 待 B3/A2，做联调准备) |
| R3 | (A 联调支持) | 22.B3 审计+因果对+RAG | 22.C3 MCP 重连+cancel |
| R4 | (A 联调支持) | (B 联调支持) | 22.C1 会话+三阶段恢复 |
| R5 | (A 联调支持) | (B 联调支持) | 22.C2 UI 集成+双向联动 |
| R6 | 集成测试 | 集成测试 | 集成测试 |

**接口契约（R1 启动前对齐）：**
- **LangGraph state schema**：`{messages: [...], tool_calls: [...], current_step: str, message_id: str, execution_id: int64}`
- **MCP Client 工具发现**：连接 `worker:port/mcp` → 列出工具 → 注册为 LangGraph @tool 函数；调用时强制携带 `message_id`（UUID v7）
- **skill 目录结构**：`agent/skills/{skill_name}/{SKILL.md, references/, scripts/}`（通用格式，xener 为示例）
- **质量评估分层**：script 硬地板（skill script 内部确定性，返回 `success: false` 不达标）+ LLM 弹性评估（agent 层，硬地板通过后调 LLM）
- **审计 schema**：`step_executions (task_id, execution_id, step_name, status, started_at, finished_at, duration_s, metrics JSONB, output_files JSONB, errors JSONB, debug_info JSONB, trace_id)` INSERT-only
- **因果对 Qdrant payload**：`{user_id, task_id, step, parameter, old_value, new_value, metric_before, metric_after, timestamp}`，按 user_id payload filter 隔离
- **会话恢复三阶段**：摘要恢复（<500ms）→ 完整历史（1-2s）→ 摘要叠加
- **双向联动协议**：Agent 输出 `<<cluster:N>>` → Master 解析 → WS cluster_highlight；用户点击 → store.setHighlight → CurtainDrawer 命令芯片

---

### Story 22.A1: LangGraph 通用 Agent 骨架 + MCP Client tools 注册

As a Agent Service,
I want 用 LangGraph 构建通用 tool-calling loop agent，并通过 MCP Client 动态发现 Worker 工具,
So that Agent 是通用执行器，不内置任何 skill 特定逻辑。

**基础前置：** Story 21.A1（MCP Server）
**所属 Track：** A（LangGraph Agent）
**并行解耦点：** 产出 LangGraph state schema + MCP Client 工具发现机制，B1/C1 按此骨架填充 skill_loader + LLM 调用。

**Acceptance Criteria:**

**Given** AD-4 要求通用 Skill-Agent，不包含任何领域特定逻辑

**When** 实现 LangGraph agent + MCP Client

**Then**
- `agent/agent/graph.py`：LangGraph agent 定义
  - 状态：`{messages: [...], tool_calls: [...], current_step: str, message_id: str, execution_id: int64}`
  - 节点：`llm_call`（调 LLM 决定 tool） → `tool_execution`（MCP 调用） → 循环
  - 无领域逻辑：所有决策基于 system prompt + 当前消息 + tool 返回
- `agent/agent/tools.py`：MCP Client 工具注册
  - 动态发现 Worker 暴露的 MCP 工具
  - 包装为 LangGraph @tool 函数（每个工具一个函数）
  - 工具描述从 MCP tool schema 动态生成
  - 工具调用时 `message_id` 自动注入（LangGraph state 维护，UUID v7 每次新生成）
- `agent/core/mcp_client.py`：MCP HTTP+SSE client 实现
  - 连接 `worker:port/mcp` → 列出工具 → 注册为 LangGraph tools
  - 连接管理：heartbeat + 自动重连

**And**
- 单元测试：MCP Client 工具发现 / LangGraph 状态机 / tool_execution 节点
- 集成测试：Agent 启动 → 发现 Worker 工具 → 调用 `run_script` → 返回结果

**关键文件：** `agent/agent/graph.py`、`agent/agent/tools.py`、`agent/core/mcp_client.py`

---

### Story 22.A2: Agent 端 NotifyUploadComplete 接收 + 业务写 version 校验

As a Agent Service,
I want 接收 Master gRPC NotifyUploadComplete 后启动 LangGraph agent + 写 PG status=queued（带 version 期望值）,
So that uploading→queued 切换走专用通道，Agent 业务写与 Master 运维写可控可重试。

**基础前置：** Story 19.C2（Master NotifyUploadComplete + 双写互斥）+ Story 21.B2（Worker 端契约统一）+ Story 22.A1（LangGraph agent 骨架）
**所属 Track：** A（LangGraph Agent）

**Acceptance Criteria:**

**Given** AD-34/35 要求 Agent 端实现 NotifyUploadComplete 接收 + 业务写 version 校验

**When** 实现 Agent 端 NotifyUploadComplete 接收 + 业务写

**Then**
- `agent/api/worker.proto` + 生成代码：
  - `rpc NotifyUploadComplete(NotifyUploadCompleteRequest) returns (NotifyUploadCompleteResponse)`（与 Master Story 19.C2 字段一致）
  - Agent Service 启动时通过 gRPC 注册该 RPC
- `agent/api/worker_service.py`：
  - 接收 `NotifyUploadComplete(task_id, execution_id)`：
    1. 校验 PG `tasks.execution_id` 与传入一致（防止重放）
    2. 写 PG `status='queued'`（带 `WHERE version=:expected` + `status_source='agent_decision'` + `execution_id` 确认）
    3. 创建 `agent_sessions` 行（JSONB，关联 task_id + session_id）
    4. 启动 LangGraph agent 实例（Story 22.A1）
    5. 广播 RabbitMQ `task.status`
    6. 返回 `{accepted=true, current_status='queued', current_version=expected+1}`
  - `version` 冲突返回 `{accepted=false, current_status=..., current_version=...}` → Master 重试
- 审计日志：`step_executions.debug_info` 增加字段：`{message_id, retry_count, cancel_reason}`

**And**
- 单元测试：NotifyUploadComplete 接收后状态转换 / version 冲突处理 / execution_id 校验防重放
- 集成测试：上传完成 → Master 调 NotifyUploadComplete → Agent 启动 → 写 PG status=queued
- 集成测试：Agent 业务写与 Master ops_force 写并发 → ops_force 胜出 + audit_log 记录

**关键文件：** `agent/api/worker.proto`、`agent/api/worker_service.py`

---

### Story 22.B1: skill_loader 三层机制（Registry/Core/Reference）

As a skill 作者,
I want 通过 skill_loader 三层（Registry/Core/Reference）注入领域知识,
So that 新增 skill 零代码改动（仅添加 SKILL.md + scripts/）。

**基础前置：** Story 22.A1（LangGraph agent 骨架）
**所属 Track：** B（SkillLoader+LLM+Audit）
**并行解耦点：** 与 B2 并行——B1 处理 skill 知识注入，B2 处理 LLM 调用 + 质量评估；B1 产出 skill 注册表供 B2 的 system prompt 引用。

**Acceptance Criteria:**

**Given** AD-4 + AD-11 要求 skill_loader 三层机制

**When** 实现 skill_loader

**Then**
- `agent/skill_loader.py`：三层加载
  - **Registry**：Agent 启动时扫描 `skills/`，生成所有 skill 的 name + description（frontmatter）→ 注入 system prompt（Agent 启动时即知所有 skill 列表）
  - **Core**：Agent 判断需要时加载 SKILL.md 全文（决策矩阵、约束、流程）→ 追加到会话 context
  - **Reference**：`skills/*/references/` 详细文档 → 启动时索引到 Qdrant，RAG 检索时按 skill_name 过滤
- skill 目录结构（**通用格式**——`{skill_name}` 是占位符，下面以 xener skill 为示例）：
  ```
  agent/skills/{skill_name}/
    SKILL.md          # 决策矩阵 + 步骤定义 + 参数 + 重试上限
    references/
      step1.md        # 详细文档（RAG 检索）
      step2.md
      ...
    scripts/          # 由 skill 作者提供，Worker 通过 MCP run_script 调用
      step1.py
      step2.py
      ...
  ```

  **示例**：xener skill 的实际目录：
  ```
  agent/skills/xener/
    SKILL.md          # 决策矩阵 + 6 步 pipeline + candidate_annotation 闭世界约束
    references/
      step1_init.md   # init 步骤详细说明
      step2_weight.md
      step3_mapping.md
      step4_topk.md
      step5_annotate.md  # 包含闭世界约束详解
      step6_saving.md
    scripts/
      step1_init.py
      step2_weight.py
      step3_mapping.py
      step4_topk.py
      step5_annotate.py  # 内含闭世界约束检查
      step6_saving.py
      refine_cluster.py
  ```
- skill 注册机制：`skill_loader.register(skill_path)` → 解析 frontmatter → 添加到 Registry
- **脚本部署流程**（重要 — Worker 不感知 skill）：
  1. skill scripts 由 skill 作者维护在 `agent/skills/{skill_name}/scripts/`
  2. Agent 启动时（或 skill 注册时）扫描所有 skill 的 `scripts/` 目录
  3. 通过 gRPC `RunScript` 的 `script_path` 参数 + `WriteFile` 把脚本文件 push 到 Worker 工作区（`user_data/{task_label}/skills/{skill_name}/`）
  4. 后续通过 MCP `run_script(script_path, params, task_id)` 调用（script_path 为绝对路径，指向 Worker 工作区内的脚本文件）
  5. Worker 仅按路径执行，不感知 skill 名称或脚本语义

**And**
- 单元测试：skill_loader 三层加载 / Registry frontmatter 解析 / Core 按需加载 / Reference RAG 索引
- 集成测试：注册 xener skill → Agent 启动注入 Registry → 决策时加载 SKILL.md Core → RAG 检索 references/

**关键文件：** `agent/skill_loader.py`、`agent/skills/xener/SKILL.md`

---

### Story 22.B2: LiteLLM 多模型代理 + 分层质量评估 + 闭世界约束

As a Agent Service,
I want 通过 LiteLLM 调用多模型 LLM，结合 script 硬地板和 agent 弹性评估做分层质量评估,
So that 确定性守卫和 LLM 判断结合，既保证安全又保留弹性。

**基础前置：** Story 22.A1（LangGraph agent）+ Story 22.B1（skill_loader，硬地板阈值定义在 SKILL.md）
**所属 Track：** B（SkillLoader+LLM+Audit）
**并行解耦点：** 与 B1 并行——B2 实现 LLM 调用 + 质量评估，B1 实现 skill 知识注入；B2 的硬地板阈值从 B1 的 SKILL.md 读取。

**Acceptance Criteria:**

**Given** AD-9 + AD-4 要求 LiteLLM 多模型 + 分层质量评估

**When** 集成 LiteLLM + 质量评估

**Then**
- `agent/core/litellm_config.py`：LiteLLM 配置（多模型 + fallback + 超时，模型清单在 `.env` 配置：`AGENT_LITELLM_MODELS=gpt-4o,claude-sonnet-4-5,gemini-2.5-pro`，fallback 顺序见 SKILL.md）
- 分层质量评估：
  - **代码硬地板**（skill script 内部确定性，由 skill 作者实现）：
    - 每个 skill 的 step script 自行检查硬性下限（不依赖 LLM）
    - 硬地板指标由各 skill 的 SKILL.md 定义（silhouette 系数下限 / 同源命中率下限 / KG 一致性得分下限 / 置信度下限等）
    - 不达标 → script 返回 `success: false`，记入 `step_executions` JSONB `errors`
    - Worker 仅透传 script 返回结果，不感知硬地板语义
  - **LLM 弹性评估**（agent 层）：
    - 硬地板通过后，agent 结合 SKILL.md + 上下文评估质量
    - 自主决定推进或调参（无硬编码阈值）
- 闭世界约束（xener skill 的 `agent/skills/xener/scripts/step5_annotate.py` 内部实现）：
  - 首次运行 `candidate_annotation` 必须为空（skill 自行推断）
  - 后续优化只能从首次运行返回的候选类型中选取
  - 超出范围 → script 返回 error，记录到 `step_executions` JSONB `errors`
  - **约束由 skill 脚本实现，不是 Worker 层级的守卫**
- 降级策略：LLM 全不可用时
  - skill script 硬地板仍生效（挡致命错误）
  - 弹性评估跳过（默认 passed 推进）
  - 对话功能提示"Agent 暂时不可用"

**And**
- 单元测试：LiteLLM 调用 / 硬地板通过后调 agent 评估 / 闭世界约束越界返回 error / LLM 不可用降级
- 集成测试：xener skill step1 硬地板通过 → agent 弹性评估推进 / step1 硬地板失败 → agent 调参重试（最多 3 次由 SKILL.md 定义）

**关键文件：** `agent/core/litellm_config.py`、`agent/skills/xener/SKILL.md`（硬地板阈值定义）、`agent/skills/xener/scripts/step5_annotate.py`（闭世界约束实现）

---

### Story 22.B3: 审计日志（step_executions JSONB）+ 因果对 + RAG 写入 Qdrant

As a 架构师,
I want 每个 step 执行写入 PG step_executions（JSONB），因果对写入 Qdrant,
So that 审计可追溯，RAG 检索可用于未来调参决策。

**基础前置：** Story 22.B2（质量评估，产出 metrics + 调参记录）
**所属 Track：** B（SkillLoader+LLM+Audit）

**Acceptance Criteria:**

**Given** AD-11 + AD-7 要求审计日志追加写 + RAG 记忆

**When** 实现审计日志 + 因果对写入

**Then**
- `agent/audit.py`：审计写入
  - 每次 step 完成 → INSERT INTO step_executions (task_id, execution_id, step_name, status, started_at, finished_at, duration_s, metrics JSONB, output_files JSONB, errors JSONB, debug_info JSONB, trace_id)
  - INSERT-only（PG 权限：REVOKE UPDATE, DELETE FROM app_user ON step_executions）
  - debug_info JSONB：`{step, parameter, old_value, new_value, metric_before, metric_after, timestamp, message_id, retry_count, cancel_reason}`
- `agent/rag.py`：RAG 写入
  - 因果对结构化摘要 → embedding（OpenAI 或本地模型）→ 写入 Qdrant collection `causal_pairs`
  - Payload：`{user_id, task_id, step, parameter, old_value, new_value, metric_before, metric_after, timestamp}`
  - **数据隔离**：Qdrant 按 user_id 做 payload filter（检索时强制过滤）→ 用户只能检索自己的因果对
  - Skill reference 文档写入 collection `skill_references`（全局共享，无 user_id 过滤）
  - 任务清除时级联删除该任务下该用户的 embedding
- 审计日志按月分区，12 个月后归档至冷存储

**And**
- 单元测试：step_executions 写入格式 / Qdrant payload filter 隔离 / 因果对结构
- 集成测试：Agent 调参重试 1 次 → step_executions 写入 2 行 + Qdrant 写入 1 个因果对 → 检索时仅返回当前用户数据

**关键文件：** `agent/audit.py`、`agent/rag.py`

---

### Story 22.C1: 会话管理（agent_sessions PG JSONB）+ 三阶段恢复

As a 用户,
I want 关闭浏览器后重新打开能恢复上次对话上下文（< 2 秒）,
So that 我能继续与 Agent 讨论任务结果。

**基础前置：** Story 22.B3（审计日志，会话历史持久化复用 PG JSONB 模式）
**所属 Track：** C（Sessions+UI+重连）

**Acceptance Criteria:**

**Given** AD-16a + FR36 + NFR28 要求 Master 维护 agent_sessions 路由表 + 会话历史持久化到 PG

**When** 实现会话管理

**Then**
- `agent/agent/sessions.py`：会话管理
  - 会话创建：任务完成后自动创建 Agent 会话，绑定 task_id + cluster_id
  - 历史持久化：对话消息写入 PG `agent_sessions` 表 JSONB 字段
  - 空闲释放：任务执行完成但 5 小时无用户输入 → 释放资源（对话历史仍保留）
  - 恢复：用户回来 → 加载最近一次活跃会话
- Master 维护 `agent_sessions` 路由表（session_id → agent_id）：
  - 用户发起会话时 Master 选最空闲 Agent Service 实例
  - 后续该会话 sticky 路由到同一实例
- 三阶段会话恢复：
  1. **摘要恢复**（< 500ms）—— 加载会话摘要卡片
  2. **完整历史**（1-2s）—— 加载所有消息
  3. **摘要叠加**—— 历史加载完成后叠加在摘要下方

**And**
- 单元测试：会话创建/持久化/恢复 / 空闲释放 / 三阶段加载时序
- 集成测试：用户对话 → 关闭浏览器 → 5 小时后重新打开 → 摘要卡片先显示 → 完整历史随后加载

**关键文件：** `agent/agent/sessions.py`、`master/internal/session_router/`、`deploy/migrations/XXXX_add_agent_sessions.sql`

---

### Story 22.C2: Agent 对话 UI 集成 + 双向联动 + 简报卡片

As a 用户,
I want 在结果页 CurtainDrawer 中与 Agent 对话，Agent 提及的对象在报告中高亮,
So that 我能与 AI 协作讨论任务结果。

**基础前置：** Story 18.C2（CurtainDrawer mock 流式 + useChatStream 接口）+ Story 22.C1（会话管理）
**所属 Track：** C（Sessions+UI+重连）

**Acceptance Criteria:**

**Given** UX-DR6 + AD-13 + AD-15 要求 CurtainDrawer 双向联动

**When** 接入真实 Agent 流式 + 双向联动

**Then**
- `frontend/src/composables/useChatStream.js`：替换 mock 实现为真实 WS 订阅
  - 连接 `ws://master/ws/chat?session_id={sid}`（Master 转发 Agent Service gRPC StreamTokens）
  - 接收 `{type:"token", content:"..."}` 事件 → 逐 token 渲染
  - 接收 `{type:"cluster_highlight", cluster_id:N}` → 解析 `<<cluster:N>>` 标记后调用 `store.selectCluster(N)` + `store.setHighlight(...)`
  - 接收 `{type:"report_card", card_type:"adjustment_local|adjustment_global|legacy_warning", data:{...}}` → 渲染简报卡片
  - cleanup 函数关闭 WS 连接
- 双向联动：
  - **对话 → 报告**：Agent 输出含 `<<cluster:N>>` 标记 → 解析 → `store.selectCluster(N)` + `store.setHighlight(celltype)` → 报告对应 Section 高亮
  - **报告 → 对话**：用户点击报告中对象 → `store.setHighlight(...)` → CurtainDrawer 命令芯片更新 + 显示"恢复 Agent 聚焦"按钮
  - 恢复聚焦：点击恢复按钮 → `userBrokeFocus = false` → UMAP 恢复至 `agentFocusTarget`
- 简报卡片（3 种通用类型，**具体描述由 Agent 根据 SKILL.md 动态生成**）：
  - **局部调整**（绿色左边框）：skill 单步骤调参，在闭世界约束下重试（具体步骤编号由 skill 决定）
  - **全局调整**（琥珀左边框）：skill 多步骤重跑，影响范围确认弹窗（具体步骤范围由 skill 决定）
  - **旧版对话警告**（灰色左边框）：全局调整后受影响的 cluster 对话
- LLM 降级横幅："Agent 暂时不可用" + 历史只读 + 输入禁用

**And**
- 删除 useChatStream.js 的 mock 实现（保留接口签名）
- 单元测试：WS 消息解析 / `<<cluster:N>>` 提取触发 store actions / 简报卡片渲染 / 降级横幅
- E2E 测试：用户在 CurtainDrawer 输入"解释 cluster 3" → Agent 回复含 `<<cluster:3>>` 标记 → 报告 UMAP 高亮 cluster 3

**关键文件：** `frontend/src/composables/useChatStream.js`、`frontend/src/components/report/CurtainDrawer.vue`

---

### Story 22.C3: MCP message_id 重连 + CancelTask → MCP cancel 链路

As a Agent Service,
I want MCP 调用时携带 message_id 做重试幂等 + 收到 CancelTask 时通过 MCP /mcp/cancel 传播到 Worker,
So that SSE 断线重连不会重复执行，取消信号端到端传播。

**基础前置：** Story 21.C3（Worker 端 MCP cancel endpoint + running_scripts 反转语义）+ Story 22.A2（Agent 业务写 + LangGraph agent）
**所属 Track：** C（Sessions+UI+重连）

**Acceptance Criteria:**

**Given** AD-32/33 要求 Agent 端实现 MCP message_id 重连 + CancelTask → MCP cancel 链路

**When** 实现 Agent 端 MCP 重连 + cancel 链路

**Then**
- `agent/core/mcp_client.py` 增强（基于 Story 22.A1）：
  - 调用 MCP 工具时**强制携带** `message_id`（UUID v7，每次调用新生成，但 SSE 断线重连后**重发同一 message_id**）
  - 调用前 `processed_messages` 缓存命中检查：Worker 端去重（Story 21.C2）
  - SSE 重连策略：连接断开 → 自动重连 → 重发**同一 message_id** → Worker 返回缓存（无副作用）
  - 超时：`timeout_s` 参数从 SKILL.md step 定义中读取（默认随调用方传入）
- `agent/api/cancel_handler.py`：
  - 收到 Master gRPC `CancelTask(task_id)`：
    1. 写 PG `status='cancelled'`（带 version 期望值，`status_source='user_cancel'`，仅在 Agent 业务写权限时；Master 可能已写则跳过）
    2. LangGraph state 标记 cancelled，停止当前推理轮次
    3. **立刻调用 Worker MCP `POST /mcp/cancel`** `{task_id, message_id}`（取最近一次在飞调用的 message_id）
    4. 关闭 Agent 端在飞的 MCP HTTP+SSE 连接（Python `mcp` SDK cancel context 传播）
    5. Worker 收到 → 查 running_scripts → 对应 PID SIGTERM → 5s → SIGKILL
  - uploading 状态下 Master 不下发 CancelTask（Worker 尚无 PID 进程表项，Agent 尚未启动）—— Agent 端不处理此场景
- `agent/agent/tools.py` 增强：
  - 工具调用结果写入 `step_executions` JSONB `debug_info`（含 message_id 便于追溯）

**And**
- 单元测试：message_id UUID v7 格式 / MCP 重连 message_id 不变 / CancelTask 触发 MCP cancel
- 集成测试：上传完成 → Agent 启动 → 调用 Worker run_script(msg_X) → 模拟 SSE 断线 → Agent 重连重发 msg_X → Worker 返回缓存（无副作用）
- 集成测试：用户取消 → Master gRPC CancelTask → Agent 调 MCP /mcp/cancel → Worker SIGTERM
- 端到端延迟 < 200ms（NFR24）

**关键文件：** `agent/core/mcp_client.py`、`agent/api/cancel_handler.py`、`agent/agent/tools.py`

---

## Epic 23: 可观测性与部署基础设施

**Epic 目标：** 系统具备生产级可观测性、故障告警、优雅部署、运维管控能力。

**FRs 覆盖：** FR27, FR30, FR31

### 并行编排方案（3 人 × 3 轮）

**关键路径：** B1 → A2（Prometheus 指标 → Alertmanager 告警）
**并行解耦点：** A1/B1/C1 完全独立可 R1 同时启动；A2 依赖 B1 的指标定义；C2 依赖 Epic 19.C4 + 22.B3。

**依赖图：**
```
R1 (3-way)   A1(OTel+Jaeger)  B1(Prometheus+Grafana)  C1(CI 流水线)
                     │
R2 (3-way)   A2◄─B1(Alertmanager)  B2(Docker Compose)  C2◄─Epic19.C4+22.B3(数据清理)
                     │
R3 (集成)    端到端联调（指标 → 告警 → Grafana → CI 回归）
```

| 轮次 | Dev A (OTel+Alerting) | Dev B (Prom+Docker) | Dev C (CI+Cleanup) |
|------|------|------|------|
| R1 | 23.A1 OTel SDK+Jaeger v2 | 23.B1 Prometheus+/metrics+Grafana | 23.C1 CI 流水线+集成测试 |
| R2 | 23.A2 Alertmanager 规则 | 23.B2 Docker Compose 编排 | 23.C2 数据生命周期+清理端点 |
| R3 | 集成测试 | 集成测试 | 集成测试 |

**接口契约（R1 启动前对齐）：**
- **指标命名规范**：`xener_<subsystem>_<metric>`（如 `xener_pipeline_step_duration_seconds`、`xener_llm_calls_total`、`xener_queue_depth`）
- **/metrics 端点**：Master `:8080/metrics`、Worker `:8081/metrics`、Agent `:8082/metrics`（prometheus_client 拉取模式）
- **Grafana dashboard 命名**：`Pipeline Overview` / `Worker Health` / `LLM Performance` / `Queue & Tasks` / `Infrastructure`
- **告警规则文件**：`deploy/alerting/rules.yml`；告警接收器：日志（stdout）+ Webhook（Slack/钉钉）
- **Docker Compose 服务清单**：master / agent (x2) / worker (x2) / nginx / postgres / redis / rabbitmq / qdrant / jaeger / prometheus / grafana / alertmanager
- **镜像版本**：`{service}:{proto_major}-{git_short_sha}`，CI 自动构建
- **数据保留策略**：private 任务 7 天；审计日志按月分区 12 个月归档；processed_messages TTL 1h

---

### Story 23.A1: OTel SDK + Jaeger v2 部署

As a 运维工程师,
I want 所有服务接入 OTel，trace 走 Jaeger v2,
So that 我能追踪 Pipeline 全链路。

**基础前置：** Story 20.C1（OTel SDK 集成已在通信层完成）
**所属 Track：** A（OTel+Alerting）
**并行解耦点：** 与 B1/B2/C1 完全独立——A1 部署 Jaeger v2 + 验证 OTel SDK 接入（通信层已实现 SDK，本 story 聚焦部署 + dashboard）。

**Acceptance Criteria:**

**Given** AD-8 + AD-24 要求 OTel 全链路追踪；20.C1 已实现 SDK 接入

**When** 部署 Jaeger v2 + 验证全链路 trace

**Then**
- Jaeger v2 (OTel Collector 模式) 部署
  - 接收 gRPC OTLP 协议
  - 存储 trace（默认内存 + ES 后端可选）
- `deploy/jaeger/jaeger-config.yaml`：OTel Collector pipeline 配置（receiver: otlp/grpc → processor: batch → exporter: jaeger）
- 验证 trace_id 贯穿：Master → Worker → Agent（依赖 20.C1 的 SDK 接入）
- trace_id 字段贯穿：step_executions 表 / Agent 输出 / 日志 / WebSocket 推送

**And**
- 单元测试：Jaeger 配置 schema 验证
- 集成测试：提交任务 → Jaeger UI 中可见完整 trace（Master → Worker → Agent）

**关键文件：** `deploy/jaeger/`

---

### Story 23.B1: Prometheus 拉取 + /metrics 端点 + Grafana dashboards

As a 运维工程师,
I want Prometheus 拉取所有服务的 /metrics，Grafana 可视化,
So that 我能监控 Pipeline 性能、队列深度、LLM 延迟。

**基础前置：** 无（/metrics 端点可在各服务独立实现）
**所属 Track：** B（Prom+Docker）
**并行解耦点：** 与 A1/B2/C1 完全独立；A2（Alertmanager）依赖本 story 的指标定义。

**Acceptance Criteria:**

**Given** AD-8 + AD-24 要求 Prometheus metrics

**When** 部署 Prometheus + 实现各服务 /metrics + Grafana dashboards

**Then**
- Prometheus 拉取模式
  - Go Master 暴露 `/metrics` 端点（promhttp.Handler()）
  - Python Worker / Agent Service 暴露 `/metrics` 端点（prometheus_client）
  - RabbitMQ Prometheus 插件启用
  - PG / Redis exporter
- `deploy/prometheus.yml`：scrape 配置（master:8080/metrics、worker:8081/metrics、agent:8082/metrics、rabbitmq:15692/metrics、postgres:9187/metrics、redis:9121/metrics）
- 核心指标：
  - Pipeline：step 执行耗时（Histogram，labels: step_name, worker_id, status）
  - Pipeline：QG 评估总次数 / 通过次数（Counter）
  - 队列：RabbitMQ 队列深度（Gauge）、消息 age（Histogram）
  - 生命周期：Worker/Agent Service 心跳延迟（Histogram）、在线实例数（Gauge）
  - LLM：调用延迟 P50/P99（Histogram）、错误率（Counter）、token 消耗（Counter）、成本（Counter）
  - 基础设施：PG 连接池使用率（Gauge）、Redis 内存（Gauge）、CPU/内存（Gauge）
- Grafana dashboard JSON 存 `deploy/grafana/dashboards/`：
  - Pipeline Overview
  - Worker Health
  - LLM Performance
  - Queue & Tasks
  - Infrastructure

**And**
- 单元测试：指标埋点（每个 step 完成时记录 duration_s）
- 集成测试：提交任务 → Grafana dashboard 显示该 step 耗时

**关键文件：** `deploy/grafana/`、`deploy/prometheus.yml`

---

### Story 23.A2: Alertmanager 告警规则 + 告警通道

As a 运维工程师,
I want 异常指标触发告警（Worker 心跳超时 / 队列深度过高 / LLM 超时率过高）,
So that 故障能被及时发现。

**基础前置：** Story 23.B1（Prometheus 指标定义）
**所属 Track：** A（OTel+Alerting）

**Acceptance Criteria:**

**Given** AD-24 要求告警规则

**When** 配置 Alertmanager

**Then**
- 告警规则存 `deploy/alerting/rules.yml`：
  - WorkerDead：`up{job="worker"} == 0` for 30s → critical
  - QueueDepthHigh：`rabbitmq_queue_messages{queue="agent.task.dispatch"} > 10` for 5m → warning
  - LLMTimeoutHigh：LLM 调用超时率 `rate(llm_timeouts_total[5m]) / rate(llm_calls_total[5m]) > 0.3` → warning
  - StepSlow：step P99 耗时 `histogram_quantile(0.99, rate(step_duration_seconds_bucket[5m])) > on(step_name) (2 * baseline_p99)` → warning
- Alertmanager 配置 `deploy/alerting/alertmanager.yml`：
  - 接收器：日志（stdout）+ Webhook（可配置 Slack / 钉钉）
  - 路由：critical → 立即通知，warning → 5 分钟合并
- 告警测试：手动触发 WorkerDead → Alertmanager 收到告警

**And**
- 单元测试：规则表达式解析 / Alertmanager 配置 schema 验证
- 集成测试：模拟 Worker 心跳停止 → 30s 后告警触发 → Webhook 收到

**关键文件：** `deploy/alerting/rules.yml`、`deploy/alerting/alertmanager.yml`

---

### Story 23.B2: Docker Compose 生产编排 + dev compose 一键启动

As a 运维工程师,
I want 用 docker-compose 一键启动所有依赖（dev）和生产服务,
So that 部署简单可重复。

**基础前置：** Story 19.A1（Master）、Story 21.A1（Worker）、Story 22.A1（Agent）
**所属 Track：** B（Prom+Docker）
**并行解耦点：** Dockerfile 可独立编写（multi-stage build）；compose 编排引用各服务镜像，与 A1/B1/C1 并行。

**Acceptance Criteria:**

**Given** AD-12 + AD-27 + FR30 要求 Docker Compose

**When** 创建 docker-compose 配置 + Dockerfiles

**Then**
- `deploy/docker-compose.yml`（生产）：
  - services: master, agent (x2), worker (x2), nginx, postgres, redis, rabbitmq, qdrant, jaeger, prometheus, grafana, alertmanager
  - master：depends_on postgres/redis/rabbitmq/qdrant
  - agent：depends_on master/rabbitmq/qdrant
  - worker：depends_on master/postgres
  - nginx：reverse proxy `/api` → master, `/ws` → master
  - volumes：worker x N 各自挂载 user_data（NFS 或独立）
  - networks：内部网络 + mTLS 配置
  - `stop_grace_period: 120s`
- `deploy/docker-compose.dev.yml`（开发）：
  - services: postgres, redis, rabbitmq, qdrant
  - 一键启动全部依赖
- `master/Dockerfile`、`worker/Dockerfile`、`agent/Dockerfile`：各自构建（multi-stage）
- 镜像版本：`{service}:{proto_major}-{git_short_sha}`，通过 CI 自动构建
- 环境变量：所有密钥通过环境变量注入，不写入代码
- K8s 迁移最小改造：Worker 需 StatefulSet + PVC 绑定 `user_data/`（保证 Pod 重启后文件不丢），Master 和 Agent Service 用 Deployment

**And**
- 单元测试：docker-compose 配置 schema 验证（docker compose config 命令）
- 集成测试：dev compose 启动 → 提交任务 → 任务完成
- 部署测试：prod compose 启动 → 模拟 Worker 故障 → Master 检测 dead

**关键文件：** `deploy/docker-compose.yml`、`deploy/docker-compose.dev.yml`、`deploy/nginx.conf`、`master/Dockerfile`、`worker/Dockerfile`、`agent/Dockerfile`

---

### Story 23.C1: CI 流水线 + 集成测试套件

As a 运维工程师,
I want CI 自动跑 proto lint、代码生成、单元测试、Docker 构建、集成测试,
So that 代码变更质量有保障。

**基础前置：** Story 20.A1（proto 定义）
**所属 Track：** C（CI+Cleanup）
**并行解耦点：** CI 脚本可独立编写（mock 各步骤）；集成测试套件引用 20.C2 的通信层测试 + 各 epic 的集成断言。

**Acceptance Criteria:**

**Given** AD-27 要求 CI 流水线

**When** 实现 CI 流水线（本地复现 `scripts/ci-local.sh`）

**Then**
- `scripts/ci-local.sh` 流水线：
  1. proto lint（protolint / buf lint）
  2. proto 生成代码（Go + Python）
  3. Go build + test（master/）
  4. Python lint + test（worker/ + agent/）
  5. Docker build（master + worker + agent）
  6. 集成测试套件（docker-compose.dev.yml 启动 → 端到端流程）
- 集成测试套件（`tests/integration/`）：
  - 通信层测试（20.C2）：proto conformance + RabbitMQ failover + lifecycle + mTLS
  - Worker dead 检测：提交任务 → 停止 Worker → 30s 内任务标记 failed
  - 取消传播链：提交任务 → 立即取消 → Agent + Worker 都收到 CancelTask
  - 优雅关停：Master SIGTERM → Worker 完成当前 step → 安全退出
  - LLM 降级：LiteLLM mock 失败 → script 硬地板继续 → Agent 弹性评估跳过
  - 状态机非法转换：尝试 uploading → finished → 异常抛错 + 审计日志
  - 双写互斥：Agent 业务写与 Master ops_force 写并发 → ops_force 胜出 + audit_log
  - MCP 重连幂等：SSE 断线 → Agent 重发同一 message_id → Worker 返回缓存
- shared/models/ 变更触发 Worker + Agent Service 的测试

**And**
- 单元测试：CI 脚本各步骤（mock protoc / mock pytest）
- 端到端测试：scripts/ci-local.sh 在干净环境跑通

**关键文件：** `scripts/ci-local.sh`、`tests/integration/`

---

### Story 23.C2: 数据生命周期 + 管理员清理端点

As a 管理员,
I want 通过 /api/admin/cleanup/trigger 手动清理过期任务,
So that 我能控制存储增长。

**基础前置：** Story 19.C4（管理员端点）+ Story 22.B3（审计日志 + Qdrant RAG）
**所属 Track：** C（CI+Cleanup）

**Acceptance Criteria:**

**Given** AD-18 要求数据生命周期 + Qdrant 级联删除

**When** 实现清理逻辑

**Then**
- `master/internal/scheduler/cleanup.go`：
  - 定时扫描：每小时一次
  - 清理范围：status IN ('finished', 'failed', 'queued', 'cancelled') + private + purged_at 为空
  - 保留期：private 任务 7 天（与 PRD 一致）
  - 过期前 3 天和最后 1 天邮件通知（Redis 去重防止重复）
  - 处理流程：
    1. PG 标记 `purged_at`
    2. gRPC 通知持有该任务的 Worker 清理本地文件
    3. Qdrant 级联删除该任务的 embedding（user_id payload filter）
    4. 审计日志保留（按月分区 12 个月后归档）
- Worker 端：`worker/main.py` 接收 gRPC `CleanupTask` → 删除 user_data/{label}/
- Qdrant 端：`agent/rag.py` 删除该 task_id 的所有 payload
- 手动触发：`POST /api/admin/cleanup/trigger` —— 立即扫描并清理过期任务

**And**
- 单元测试：清理条件 / 级联删除 / 邮件去重 / 手动触发
- 集成测试：创建 private 任务 + 时间快进 8 天 → 自动清理 → Worker 文件删除 → Qdrant embedding 删除

**关键文件：** `master/internal/scheduler/cleanup.go`、`worker/cleanup_handler.py`、`agent/rag.py`

---

## Epic 24: 移动端适配（响应式全页面）

**Epic 目标：** 在现有前端基础上，将 Landing / Lab Dashboard / ReportPage / AdminPage / 全局导航适配到移动端与平板。核心难点：三栏布局→单栏堆叠、2×2 报告网格→单列、鼠标 hover 交互→触摸（tap）交互。

**基础前提：** 不修改后端 API 契约，纯前端 CSS + 交互改造。

**断点规格：**
- 桌面 >1024px（现状，保持不变）
- 平板 768-1024px（三栏→两栏/抽屉）
- 移动 <768px（单栏 + 底部导航/抽屉）

**关键路径：** 24.0 → A/B/C 三 track 并行（每 track 2 story）

**并行约束：** 各 track 仅依赖 24.0 产出的契约；track 之间禁止相互依赖（按域划分：Lab 域 / Report 域 / 内容页域，共享组件全部下沉到 24.0）。

**共享组件归属（保证 track 无交叉）：**

| 组件 | 使用域 | 归属 |
|------|--------|------|
| UmapCanvas / TopNav / SiteFooter / LoginModal / 断点基建 | 全局 | **24.0** |
| AssemblyLine / TaskForm / TaskDetail / LeftSidebar / RightSidebar | 仅 Lab | Track A |
| report-grid / Section* / EvidenceTable / CurtainDrawer | 仅 Report | Track B |
| Landing / Cite / GeneTable / Admin | 仅内容页 | Track C |

### Story 24.0（Hub，先行，不并行 — 它是并行的前提）

As a 前端架构师,
I want 建立移动端公共支撑层，让 A/B/C track 可按契约独立实现,
So that 三个 track 无需等待彼此即可并行开发。

**并行解耦点：** 本 story 是唯一前置；产出断点 token / useBreakpoint / TopNav 汉堡 / UmapCanvas 触摸基础 / Playwright 移动 fixtures，后续 track 按契约实现，禁止 track 间互相依赖。

**Acceptance Criteria:**

**Given** 当前前端为桌面专用（`min-width: 1024px` 硬约束、无移动断点、UMAP tooltip 仅 mousemove）

**When** 完成 24.0 hub

**Then**
- `design-tokens.css` 定义断点 token（`--bp-desktop: 1024px` / `--bp-tablet: 768px`），新增 `useBreakpoint` composable 单例（isDesktop / isTablet / isMobile）
- TopNav 移动断点下导航链接收敛为汉堡菜单（可展开/收起）；SiteFooter 移动断点堆叠；LoginModal 移动适配（44px 触控目标）
- UmapCanvas 支持 tap 显示/隐藏 tooltip、双指 pinch 缩放、图例 touch 拖拽（沿用现有 touch 基础），触控目标 ≥44×44px
- Playwright 移动视口 fixtures（iPhone/Pixel 模拟）+ touch 断言工具
- 契约文档产出：断点 class 命名规范 / useBreakpoint API / UmapCanvas tap 行为

### Story 24.A1: LabDashboard 响应式（三栏 → 移动抽屉/底栏 + AssemblyLine 移动布局）

As a 前端工程师,
I want LabDashboard 在移动端将三栏布局切换为抽屉/底栏导航,
So that 用户在手机上可查看任务列表、提交表单并查看进度。

**基础前置：** 24.0
**所属 Track：** A（Lab 域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 访问 /try

**Then**
- 三栏布局切换为单栏堆叠：LeftSidebar 任务列表收敛为抽屉/底栏，RightSidebar 表单/详情纵向排列
- AssemblyLine 移动布局适配（工位节点不横向溢出）
- 桌面视口（>1024px）布局保持不变，回归通过

### Story 24.A2: TaskForm/TaskDetail 移动表单重排 + Lab 域移动 E2E

As a 前端工程师,
I want TaskForm/TaskDetail 在移动端重新排列表单与文件上传区,
So that 用户可在手机上完成任务提交与详情操作。

**基础前置：** 24.0
**所属 Track：** A（Lab 域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 使用任务提交表单 / 任务详情

**Then**
- 文件上传区（H5AD/FASTA）、参数区、可见性区纵向重排，不横向溢出
- 表单控件触控目标 ≥44×44px
- Playwright 移动视口 E2E：提交任务 + 查看任务详情通过

### Story 24.B1: ReportPage 响应式（report-grid → 单列 + Section* 移动布局）

As a 前端工程师,
I want ReportPage 在移动端将 2×2 报告网格切换为单列堆叠,
So that 用户在手机上可纵向阅读论文级结果报告。

**基础前置：** 24.0
**所属 Track：** B（Report 域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 访问 /result/:taskId

**Then**
- `report-grid` 2×2 网格（`min-width: 1024px` 硬约束）切换为单列堆叠，Section 按 Row 顺序纵向排列
- 各 Section* 组件（Overview/Cluster/Evidence/Subcluster）移动布局适配
- 桌面视口（>1024px）布局保持不变，回归通过

### Story 24.B2: EvidenceTable/WeightTable 触摸 + CurtainDrawer 移动全屏 + 报告域移动 E2E

As a 前端工程师,
I want 报告页表格与窗帘抽屉在移动端支持触摸交互,
So that 用户可在手机上操作证据表、权重表与 Agent 对话抽屉。

**基础前置：** 24.0
**所属 Track：** B（Report 域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 操作证据表/权重表/窗帘抽屉

**Then**
- EvidenceTable/WeightTable 改为横向滚动容器，保留点击高亮，tooltip 支持 tap
- CurtainDrawer 移动端默认收起为窄条，点击展开全屏覆盖
- Playwright 移动视口 E2E：报告页表格点击高亮 + 抽屉展开/收起通过

### Story 24.C1: Landing + CitePage + GeneTablePage 响应式

As a 前端工程师,
I want 落地页、引用页、基因表页在移动端适配,
So that 内容型页面在手机上可读。

**基础前置：** 24.0
**所属 Track：** C（内容页域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 访问 /、/cite、/gene-table

**Then**
- Landing 的 Hero/Schematic/Graph/What's in the box/How it works 区块移动端纵向堆叠
- CitePage、GeneTablePage 表格/链接移动端不横向溢出（可横向滚动）
- 桌面视口（>1024px）布局保持不变，回归通过

### Story 24.C2: AdminPage + 全局移动 E2E 冒烟

As a 前端工程师,
I want AdminPage 适配移动端并完成全局移动端冒烟测试,
So that 管理员可在手机上访问后台且全站移动端可用性有保障。

**基础前置：** 24.0
**所属 Track：** C（内容页域）

**Acceptance Criteria:**

**Given** 移动视口（<768px）

**When** 管理员访问 /admin

**Then**
- AdminPage 三张卡片（Status/Users/Tasks）移动端纵向堆叠
- 全局移动 E2E 冒烟：Landing → LabDashboard → ReportPage → Admin 全路径移动视口通过

---

## 总览：Epic 状态

| Epic | Track 数 | Story 数 | 优先级 | 关键路径 | 依赖 |
|------|---------|---------|--------|---------|------|
| 18: 前端重构 | 3 (A/B/C) | 10 (A1-A3 + B1-B4 + C1-C3) | 🔴 P0（论文配图） | A1→B3→B4→A3 | 无（独立于后端改造） |
| 19: Go Master | 3 (A/B/C) | 12 (A1-A3 + B1-B5 + C1-C4) | 🟡 P1 | A1→A2→B3→C1 | 19.A1 Gin 骨架 |
| 20: 通信层 | 3 (A/B/C) | 7 (A1-A3 + B1-B2 + C1-C2) | 🟡 P1 | A1→A2→A3 | 19.A1（Master 骨架） |
| 21: Worker | 3 (A/B/C) | 7 (A1-A2 + B1-B2 + C1-C3) | 🟡 P1 | A1→B1→B2 | 20.A1（proto） |
| 22: Agent | 3 (A/B/C) | 8 (A1-A2 + B1-B3 + C1-C3) | 🟢 P2 | A1→B2→B3→C1→C2 | 21.A1（MCP Server）+ 21.B2（契约）+ 19.C2（NotifyUploadComplete） |
| 23: 可观测+部署 | 3 (A/B/C) | 6 (A1-A2 + B1-B2 + C1-C2) | 🟢 P2 | B1→A2 | 19.A1（Master）+ 21 + 22 |
| 24: 移动端适配 | 3 (A/B/C) | 7 (Hub 24.0 + A1-A2 + B1-B2 + C1-C2) | 🟢 P2 | 24.0 → A/B/C 并行 | 24.0（Hub 先行） |
| **合计** | **21 track** | **57** | | | |

### v4.1 并行重排变更（3 人团队，相对 v3.1 的 story 拆分）

| 原 Story | 拆分/重编号（v4.1 Track A/B/C） | 覆盖 AD/FR | 说明 |
|---|---|---|---|
| 18.1~18.8 | 18.A1/A2/A3 + B1-B4 + C1-C3 | FR23, UX-DR1~10,14~20 | 拆 8→10 story，3 track 并行（B=可视化组件，C=交互+i18n） |
| 19.1~19.9 | 19.A1-A3 + B1-B5 + C1-C4 | FR18,25,26,29,31,34,35,36,37 | 拆 10→12 story；原 19.9 拆为 B5（ops_force 写）+ C2（NotifyUploadComplete） |
| 20.1~20.5 | 20.A1-A3 + B1-B2 + C1-C2 | FR24,26 | 拆 5→7 story；C2 集成测试套件 |
| 21.1~21.4 | 21.A1-A2 + B1-B2 + C1-C3 | FR19,25,26,32,33 | 拆 4→7 story；原 21.4 拆为 B2（契约统一）+ C2（幂等）+ C3（cancel） |
| 22.1a/b~22.6 | 22.A1-A2 + B1-B3 + C1-C3 | FR20,22,28,32,33,34,35,36 | 拆 7→8 story；原 22.6 拆为 A2（NotifyComplete 接收）+ C3（MCP 重连+cancel） |
| 23.1~23.5 | 23.A1-A2 + B1-B2 + C1-C2 | FR27,30,31 | 拆 5→6 story；原 23.1 拆为 A1（OTel+Jaeger）+ B1（Prom+Grafana） |

> v4.1 由 v4.0（5 人/5 track A~E）收敛为 3 人/3 track（A~C）：按亲和性合并 track，story 内容/AC 不变，仅重组 track 归属、重算轮次表、重编 story ID。原 v4.0 track D/E 的 story 并入新 A/B/C（详见各 Epic 编排方案）。

### v3.1 AD 覆盖保留（无变化）

| AD | 覆盖 Story | 说明 |
|---|---|---|
| AD-32（脚本调用契约统一） | 20.A1（proto）+ 21.B2（Worker 共契约）+ 22.A2/C3（Agent 调用） | 三方共用 shared/proto/mcp_tools.proto |
| AD-33（MCP 重试幂等/取消） | 21.C2（processed_messages）+ 21.C3（/mcp/cancel）+ 22.C3（Agent 重连+cancel） | Worker 端缓存 + Agent 端 message_id 重发 |
| AD-34（uploading→queued 通知） | 19.C2（Master gRPC NotifyUploadComplete）+ 22.A2（Agent 接收+写 queued） | 专用通道不复用 RabbitMQ |
| AD-35（双写互斥/version） | 19.B5（Master ops_force 写）+ 22.A2（Agent 业务写） | 共用 tasks.version/status_source |

---

## 交付里程碑建议

**M1（论文配图就绪）—— Epic 18 完成后**
- 用户可在 ReportPage 看到完整四行网格布局
- 矢量导出 SVG/PDF 可直接用于论文
- CurtainDrawer mock 流式展示完整 UI
- 可发表论文（无需后端改造）
- **并行交付**：3 人 × 4 轮，关键路径 A1→B3→B4→A3 约 3 周完成

**M2（Go Master 上线）—— Epic 19 完成后**
- 新请求经 Go Master 统一处理
- 旧 FastAPI 仍在运行（双栈并行）
- 管理员端点可监控 Worker/Agent
- **并行交付**：3 人 × 6 轮，关键路径 A1→A2→B3→C1 约 5.5 周完成

**M3（分布式骨架）—— Epic 20 完成后**
- proto 定义稳定
- 三通道通信就绪
- 优雅关停 + 取消传播链可用
- **并行交付**：3 人 × 4 轮，关键路径 A1→A2→A3 约 3 周完成

**M4（Worker/Agent 上线）—— Epic 21 + 22 完成后**
- Worker 提供通用 MCP 工具集（不内置 skill scripts）
- xener skill 通过 SKILL.md + scripts 注册到 Agent
- Agent Service 提供 Autopilot 值守
- 旧 FastAPI 可下线
- **并行交付**：Epic 21（3 人 × 5 轮）与 Epic 22（3 人 × 6 轮）可错峰启动；Epic 22 的 A1 依赖 Epic 21 的 A1

**M5（生产就绪）—— Epic 23 完成后**
- Grafana dashboard + Alertmanager
- Docker Compose 一键部署
- 集成测试套件保障质量
- **并行交付**：3 人 × 3 轮，R1 即可 3-way 全开，约 2 周完成

### 3 人团队跨 Epic 调度建议

| 阶段 | Dev A | Dev B | Dev C | 备注 |
|------|-------|-------|-------|------|
| W1-W3 | Epic 18 Track A | Epic 18 Track B | Epic 18 Track C | M1 论文配图（4 轮） |
| W3-W8 | Epic 19 Track A | Epic 19 Track B | Epic 19 Track C | M2 Go Master（6 轮，与 Epic 18 收尾重叠 1 周） |
| W7-W10 | Epic 20 Track A | Epic 20 Track B | Epic 20 Track C | M3 通信层（4 轮，与 Epic 19 收尾重叠 1 周） |
| W10-W14 | Epic 21 Track A | Epic 21 Track B | Epic 21 Track C | Worker（5 轮，依赖 Epic 20.A1，与 Epic 20 收尾重叠 1 周） |
| W14-W19 | Epic 22 Track A | Epic 22 Track B | Epic 22 Track C | Agent（6 轮，依赖 Epic 21.A1，与 Epic 21 收尾重叠 1 周） |
| W18-W20 | Epic 23 Track A | Epic 23 Track B | Epic 23 Track C | M5 生产就绪（3 轮，与 Epic 22 收尾重叠 1 周） |

**总工期**：约 20 周（~5 个月），含 1 周/Epic 的重叠收尾。3 人团队下 Epic 19/22 的 6 轮串行链（Scheduler / SkillLoader→LLM→Audit→Sessions→UI）是主要工期瓶颈；如团队可扩至 6 人，可让 Epic 21/22 并行启动，缩短至约 14 周。
