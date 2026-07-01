---
stepsCompleted: [1, 2, 3, 4]
lastStep: 4
status: 'ready'
validationNote: 'v3.1 验证完成：39 stories, 20/20 FR 覆盖（含 1 个 minor gap FR36 Master session_router 由 Epic 19/22 后续补充），35 AD 全映射。所有 story 通过 Given/When/Then AC、依赖单向、文件 churn 可控。'
status: 'draft'
createdAt: '2026-07-01'
updatedAt: '2026-07-01 (v3.1 增量)'
revisionNote: 'v3.1：基于 Architecture Spine v3.1（35 AD，含 AD-32/33/34/35）+ PRD v5.0 + project-context.md + design.md。UX 临时源采用 PRD §5（无独立 bmad-ux 文档）。Epic 18-23 大框架保留，待 step 2/3 补 AD-32~35 story 与 ux-dr 细节。'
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
- 这意味着 Epic 21 不包含"skill scripts 拆分"Story（原 Story 21.2 已废弃）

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
Epic 18: 前端结果页重构（论文配图就绪）
Epic 19: Go Master 服务核心
Epic 20: Proto/通信层与生命周期
Epic 21: Python Worker — 通用 MCP Server
Epic 22: Agent Service — 通用 Skill-Agent
Epic 23: 可观测性与部署基础设施
```

---

## Epic 18: 前端结果页重构（论文配图就绪）

**Epic 目标：** 在当前 Python FastAPI 单体架构上，重构前端结果页为论文级报告页面。用户可同时看到 UMAP、Table、Graph、MetaInfo、WeightTable、BestHomoloTable、SubclusterPanel，并通过 CurtainDrawer（mock 流式）与报告交互。所有可视化支持矢量导出（SVG/PDF），可直接用于论文配图。

**基础前提：** 不修改后端 API 契约（仍调 FastAPI 端点），仅前端重构。

**FRs 覆盖：** FR23, UX-DR1~10
**FR 复用：** 现有 backend API（不依赖分布式架构）

### Story 18.1: Pinia Store 初始化与 useReportStore 设计

As a 前端开发者,
I want 把 ResultPage 的所有状态和逻辑迁移到 Pinia store,
So that 后续 Section 组件可共享状态，避免 prop drilling，并为 Epic 22 Agent 联动预留接口。

**基础前置：** 无（首个 story）

**Acceptance Criteria:**

**Given** 当前 ResultPage.vue 包含 taskDetail/clusters/umapData/celltypes/activeHighlight/graphUpstreamCelltype/highlightPath/geneGraphXml/evidenceData/weightsData/subcluster* 等状态

**When** 创建 frontend/src/stores/report.js 并初始化 Pinia

**Then**
- main.js 新增 `import { createPinia } from 'pinia'` 和 `app.use(createPinia())`
- useReportStore 导出 §3.1 PRD 中的全部 state（taskId/taskDetail/loading/error/clusters/selectedCluster/umapData/celltypes/activeHighlight/graphUpstreamCelltype/highlightPath/geneGraphXml/evidenceData/weightsData/subcluster*）
- 导出所有 computed（celltypeColorMap/activeCelltypes/weightedGraph/bestHomoloList/maxWeight/canGenerateSubcluster）
- 导出所有 actions（setHighlight/expandCelltype/setHighlightPath/selectCluster/fetchTaskDetail/fetchClusters/fetchViewData/fetchWeights/generateSubcluster/saveSubcluster）
- ResultPage.vue 改为从 store 读写（视觉行为完全不变）

**And**
- 现有所有交互正常（UMAP 缩放/平移、Cluster 选择、WeightTable 点击、GeneCelltypeGraph 三态、EvidenceTable 排序）
- unit tests 覆盖 store actions（setHighlight 切换行为、expandCelltype toggle、setHighlightPath toggle、selectCluster 触发 fetchViewData 并重置 graphUpstreamCelltype）
- `frontend/tests/unit/stores/report.test.js` 至少 8 个用例通过

**关键文件：** `frontend/src/stores/report.js`（新建）、`frontend/src/main.js`、`frontend/src/views/ResultPage.vue`

---

### Story 18.2: ReportPage 四行网格布局 + 6 个 Section 容器

As a 论文作者,
I want 把结果页改为长页面四行网格布局，所有 Section 同时可见,
So that 论文配图能展示完整的报告（不再需要 ViewSwitcher 切换）。

**基础前置：** Story 18.1（Pinia store）

**Acceptance Criteria:**

**Given** 当前 ResultPage.vue 用 ViewSwitcher 互斥切换 UMAP/Graph/Table，FloatingPanel 浮层展示图例/参数/权重/Best Homolo/细分

**When** 创建 ReportPage.vue + 4 个 Section 容器

**Then**
- `frontend/src/views/ReportPage.vue` 新建，路由从 ResultPage 重定向至 ReportPage
- 4 个 Section 组件新建于 `frontend/src/components/report/`：
  - `SectionOverview.vue`（Row 1：全量 UMAP + MetaInfo）
  - `SectionCluster.vue`（Row 2：cluster UMAP + WeightTable/BestHomoloTable）
  - `SectionEvidence.vue`（Row 3：EvidenceTable + GeneCelltypeGraph）
  - `SectionSubcluster.vue`（Row 4：CandidateList 双列 + SubclusterPanel）
- `.report-grid` CSS Grid 实现：`grid-template-columns: 1fr 1fr; gap: 0 16px; max-width: 1440px; margin: 0 auto; padding: 0 24px`
- `.umap-square` CSS：`aspect-ratio: 1 / 1; width: 100%; overflow: hidden`
- 所有 Section 同时渲染（删除 ViewSwitcher）
- FloatingPanel 已拆分完成（依赖 18.3）

**And**
- 路由 `/result/:taskId` → ReportPage（旧 ResultPage 删除）
- 页面无水平滚动条，1440px 宽度下完美显示
- min-width: 1024px（与 LabDashboard 一致，非响应式）
- 单元测试：ReportPage 渲染 4 个 Section，每个 Section 接收正确 props（从 store 读取）
- `frontend/tests/unit/views/ReportPage.test.js` 至少 6 个用例通过

**关键文件：** `frontend/src/views/ReportPage.vue`（新建）、`frontend/src/components/report/Section*.vue`（4 个新建）、`frontend/src/router/index.js`、`frontend/src/assets/report-grid.css`

---

### Story 18.3: FloatingPanel 拆散为 4 个独立 Section 组件

As a 论文作者,
I want 把 FloatingPanel 的图例/参数/权重/Best Homolo/细分面板拆为独立 Section 组件,
So that 每个面板可单独引用、可独立截图、可被 Paper 直接使用。

**基础前置：** Story 18.2（ReportPage + Section 容器）

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/result/FloatingPanel.vue` 包含 5 个面板：图例、参数、权重表、Best Homolo、细分

**When** 拆为 4 个独立组件

**Then**
- `MetaInfo.vue` 新建：key-value 纵向列表（organ/species/cluster_key/submitTime/clusters数/celltypes数/下载ZIP按钮）
- `WeightTable.vue` 新建：从 store 读取 weightsData + celltypeColorMap，行点击触发 store.expandCelltype(celltype)
- `BestHomoloTable.vue` 新建：从 store 读取 bestHomoloList，行点击触发 store.setHighlightPath({gene, homolo})
- `SubclusterPanel.vue` 新建：从 store 读取 subclusterCelltype1/2 + subclusterUmapData，含 Generate/Save to Global 按钮 + 空态提示
- SectionCluster 右栏内部再分 2 列（50:50, gap: 12px）容纳 WeightTable + BestHomoloTable
- SectionOverview 右栏容纳 MetaInfo
- SectionSubcluster 右栏容纳 SubclusterPanel，左栏容纳 CandidateList（依赖 18.4）
- FloatingPanel.vue 删除

**And**
- 所有原 FloatingPanel 交互保留（权重表点击展开、Best Homolo 点击高亮路径、Generate 按钮 disabled until canGenerateSubcluster）
- i18n 新增 key：report.meta.*、report.weight.*、report.bestHomolo.*、report.subcluster.*
- 单元测试：MetaInfo 显示所有字段 / WeightTable 行点击触发 expandCelltype / BestHomoloTable 行点击触发 setHighlightPath / SubclusterPanel 空态显示
- `frontend/tests/unit/components/report/MetaInfo.test.js` 等 4 个测试文件，至少各 4 个用例通过

**关键文件：** `frontend/src/components/report/MetaInfo.vue`、`WeightTable.vue`、`BestHomoloTable.vue`、`SubclusterPanel.vue`（新建）、`FloatingPanel.vue`（删除）

---

### Story 18.4: CandidateList 双列 celltype 选择 + 跨 Section 联动验证

As a 用户,
I want 在细分面板中选择两个候选细胞类型,
So that 我能执行细分分析；并且任意 Section 的操作可联动其他 Section 静默高亮。

**基础前置：** Story 18.3（SectionSubcluster 容器存在）

**Acceptance Criteria:**

**Given** 当前细分面板在 FloatingPanel 中用两个 el-select 选择 celltype

**When** 拆为 CandidateList 双列布局

**Then**
- `frontend/src/components/report/CandidateList.vue` 新建：两列 celltype 列表（props: `celltypes`, `colorMap`, `selected`, `side`）
- 每行：色标点 + celltype 名 + weight bar（可选）
- 选中行高亮（var(--color-primary-light)）
- 排除另一列已选的 celltype
- 点击 → 设置 store.subclusterCelltype1 或 store.subclusterCelltype2
- SectionSubcluster 左栏容纳两个 CandidateList（side=1 和 side=2）

**And**
- 跨 Section 联动验证（端到端）：
  - 点击 WeightTable 行 → store.expandCelltype → EvidenceTable 列聚拢 + GeneCelltypeGraph 展开上游 + BestHomoloTable 更新
  - 点击 EvidenceTable celltype 节点 → store.expandCelltype → 同上
  - 点击 GeneCelltypeGraph celltype 节点 → store.expandCelltype → 同上
  - 点击 BestHomoloTable 行 → store.setHighlightPath → EvidenceTable 路径高亮 + GeneCelltypeGraph 路径高亮
  - 点击全量 UMAP 图例 → store.setHighlight → Cluster UMAP + EvidenceTable 同步高亮
  - 切换 Cluster（ReportHeader cluster 选择器）→ store.selectCluster → Cluster UMAP + WeightTable + Graph + Table 全部刷新
- 静默联动：操作某 Section 只改变共享状态，所有 Section 同步高亮/聚焦，不自动滚动
- Toggle 行为：点击同一 celltype/行 → 折叠；点击不同 → 切换
- 单元测试：CandidateList 选中/排除逻辑 + 联动测试（mock store actions 验证调用）

**关键文件：** `frontend/src/components/report/CandidateList.vue`、`frontend/src/components/report/SectionSubcluster.vue`

---

### Story 18.5: UmapCanvas 改造（exportSVG + showMinimap + 💡徽标接口预留）

As a 论文作者,
I want UMAP 支持矢量导出且报告模式下不显示 minimap,
So that 论文配图是矢量 SVG，且报告页面更简洁。

**基础前置：** 无（独立改造）

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/result/UmapCanvas.vue` 渲染 UMAP 散点图 + minimap + PNG 导出

**When** 改造 UmapCanvas

**Then**
- 新增 prop `showMinimap`（default: false）—— 报告模式不显示
- 新增方法 `exportSVG()` —— Canvas 内容重绘为 SVG（用 d3 scale + 相同 render 逻辑生成 circle 元素 + 背景 rect + 图例）
- `defineExpose({ exportPNG, exportSVG })` 暴露两个方法
- 父容器 CSS 控制正方形（`.umap-square { aspect-ratio: 1/1; width: 100%; overflow: hidden }`），UmapCanvas 内部不感知
- 新增 prop `highlightClusterId`（default: null）—— 用于未来 💡徽标定位（Epic 22 接入数据源）

**And**
- ReportPage 中两个 UmapCanvas 实例（全量 + cluster）均不显示 minimap
- LabDashboard 中现有 UmapCanvas 调用 `:show-minimap="false"` 保持一致
- exportSVG() 返回 SVG 字符串（非空，width/height/viewBox 正确，含所有可见点）
- exportSVG() 不修改 Canvas 状态（独立函数）
- 单元测试：UmapCanvas exportSVG() 返回合法 SVG（XMLSerializer 可解析）/ showMinimap prop 控制 minimap 渲染 / 不同 filterCluster 下 SVG 内容不同
- `frontend/tests/unit/components/result/UmapCanvas.test.js` 至少 5 个用例通过

**关键文件：** `frontend/src/components/result/UmapCanvas.vue`

---

### Story 18.6: 矢量导出机制（SVG 序列化 + 整页 PDF）

As a 论文作者,
I want 把 UMAP/Graph/Table 导出为 SVG，把整页导出为 PDF,
So that 论文配图是矢量的、可直接插入 LaTeX。

**基础前置：** Story 18.5（UmapCanvas.exportSVG）

**Acceptance Criteria:**

**Given** 当前仅支持 PNG 导出，且无法整页导出

**When** 实现矢量导出机制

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

### Story 18.7: CurtainDrawer 组件（完整 UI + mock 流式 + WS 接口预留）

As a 论文作者,
I want 在报告页面右侧有一个可拖拽的 AI 对话窗帘,
So that 论文配图展示完整的报告界面（含 AI 交互区），交互用 mock 数据即可。

**基础前置：** Story 18.2（ReportPage 布局存在）

**Acceptance Criteria:**

**Given** UX-REDESIGN.md §7 定义的 CurtainDrawer 设计

**When** 实现 CurtainDrawer

**Then**
- `frontend/src/components/report/CurtainDrawer.vue` 新建
- Props: `visible` (boolean, default true), `minWidth` (default 320), `maxWidth` (default window.innerWidth * 0.6)
- State: `drawerWidth` (number, 当前宽度 px)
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

**And** mock 流式对话内容（不接 WS/Agent）：
- 内部 state：`messages` (Array<{id, role, content, streaming}>), `currentInput` (string)
- mock 启动：组件挂载时插入 1-2 条固定"AI 叙事样例"消息（如"该任务包含 12 个 cluster，其中 cluster 3 显示 T 细胞特征..."）
- 用户在 mock 输入框打字 → 点击"发送" → 模拟 AI 回复：用 setInterval 逐 token 显示（每 50ms 推入 1 个字符/词），完成后停止
- 联动钩子：mock 回复中含 `<<cluster:3>>` 标记 → 解析后调用 `store.setHighlight('T cell')` 和 `store.selectCluster('3')` → 报告对应 Section 高亮
- 预留 WS 接口：`useChatStream()` composable 返回 `{ messages, send, cleanup }`，当前 mock 实现返回 mock 流；Epic 22 接入时只需替换为真实 WS 实现
- 卸载时 cleanup 清除 setInterval
- 单元测试：CurtainDrawer 拖拽逻辑（mock mouse 事件）/ mock 流式响应 / 标记解析触发 store actions / cleanup 函数被调用
- `frontend/tests/unit/components/report/CurtainDrawer.test.js` 至少 8 个用例通过

**关键文件：** `frontend/src/components/report/CurtainDrawer.vue`（新建）、`frontend/src/composables/useChatStream.js`（新建，mock 实现）

---

### Story 18.8: AssemblyLine 7 站 → 6 站重构 + i18n 收尾

As a 用户,
I want LabDashboard 的 AssemblyLine 显示 6 站进度（init/weight/mapping/topk/annotation/saving）,
So that 进度条对齐新的 6 步 pipeline 状态机。

**基础前置：** 无（独立改造）

**Acceptance Criteria:**

**Given** 当前 `frontend/src/components/common/AssemblyLine.vue` 显示 7 站：Init → Markers → Weight → Mapping → TopK → Annotation → Saving

**When** 重构为 6 站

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
- i18n 新增 key：
  - `report.*`（meta/weight/bestHomolo/subcluster/candidate 等 Section 相关）
  - `assembly.steps.init/weight/mapping/topk/annotation/saving`
  - `curtain.*`（mock 流式对话相关）

**And**
- ReportPage 中所有 i18n key 已添加（en-US + zh-CN）
- LabDashboard 中 AssemblyLine 显示 6 站且状态映射正确
- 单元测试：AssemblyLine 6 站渲染 / 不同 task.status 下高亮正确站 / i18n key 完整
- `frontend/tests/unit/components/common/AssemblyLine.test.js` 至少 5 个用例更新通过
- E2E 测试（Playwright）：访问已完成任务 → 报告页正常渲染 4 个 Section + ReportHeader + CurtainDrawer → 切换 cluster → 跨 Section 联动 → 导出 UMAP SVG → 文件下载

**关键文件：** `frontend/src/components/common/AssemblyLine.vue`、`frontend/src/i18n/locales/en-US.json`、`frontend/src/i18n/locales/zh-CN.json`

---

## Epic 19: Go Master 服务核心

**Epic 目标：** 全新 Go/Gin 代码库作为分布式入口。所有外部请求经 Master 统一鉴权、调度、转发。Worker/Agent 只接收 Master 的内部调用。

**基础前提：** 现有 Python FastAPI 单体可继续运行（双栈并行，AD-23 描述的迁移通过功能开关切换）

**FRs 覆盖：** FR18, FR25, FR26, FR29, FR31

### Story 19.1: Go 项目骨架 + Gin API 网关 + 中间件

As a 架构师,
I want 创建 Go Master 项目骨架并实现 API 网关 + 通用中间件,
So that 所有外部请求经 Go 统一处理鉴权、限流、超时、CORS。

**基础前置：** 无

**Acceptance Criteria:**

**Given** AD-1 要求 Master 为唯一入口与认证边界，AD-17 要求 mTLS

**When** 创建 master/ 目录与初始代码

**Then**
- `master/` 目录结构：
  - `cmd/server/main.go` 入口
  - `internal/gateway/` Gin 路由注册
  - `internal/middleware/`（待后续 story 填充）
  - `pkg/middleware/` 通用中间件库
  - `internal/auth/`（待后续 story 填充）
  - `go.mod` / `go.sum`
  - `Dockerfile`
- Gin 引擎初始化 + 路由分组（public / authenticated / admin）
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

### Story 19.2: JWT 鉴权 + Redis 黑名单 + 用户管理

As a 用户,
I want 登录后用 JWT token 访问 API,
So that 我的身份在分布式系统中可验证，Master 统一管理 token 生命周期。

**基础前置：** Story 19.1（Gin 骨架）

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
- `master/internal/auth/password.go`：bcrypt 异步验证（asyncio.to_thread 等价：goroutine + 异步 pool）
- 用户模型迁移：PG `users` 表（id PK, email unique, is_admin bool, created_at, last_login_at）
- API 端点：
  - `POST /api/auth/send-code` —— 发送验证码（待 19.3）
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

### Story 19.3: 验证码 + 邮件服务（Master 持有 SMTP）

As a 用户,
I want 输入邮箱后收到 6 位数字验证码,
So that 我能登录系统（首次即自动注册）。

**基础前置：** Story 19.2（JWT 鉴权）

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

### Story 19.4: golang-migrate Schema 迁移 + 启动独占执行

As a 运维工程师,
I want Master 启动时自动执行 schema 迁移,
So that 多服务共享的 PG schema 始终一致。

**基础前置：** Story 19.1（Gin 骨架）

**Acceptance Criteria:**

**Given** AD-29 要求 Master 使用 golang-migrate 启动独占执行迁移；现有 create_all 模式不兼容

**When** 集成 golang-migrate

**Then**
- `master/internal/migrate/migrate.go`：启动时执行 `migrate.Up()`（使用 `github.com/golang-migrate/migrate/v4` + `pgx` driver）
- `deploy/migrations/` 迁移脚本目录（按时间戳命名 `YYYYMMDDHHMMSS_name.{up,down}.sql`）
- 初始迁移：创建 `users` / `tasks` / `step_executions` / `agent_sessions` / `admin_actions` / `upload_sessions` / `processed_messages` / `schema_migrations`（golang-migrate 自动管理）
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

### Story 19.5a: 任务调度器 → Worker 选优 + RabbitMQ Producer + 任务创建流程

As a 架构师,
I want Master 接收任务提交后选 least-loaded Worker 并通过 RabbitMQ 分发,
So that 任务在多 Worker 间负载均衡且不会被重复执行。

**基础前置：** Story 19.4（PG schema）、Story 19.2（JWT）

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

**关键文件：** `master/internal/scheduler/scheduler.go`、`deploy/migrations/XXXX_add_worker_registry.sql`

---

### Story 19.5b: 队列状态 API (`/api/queue/status`)

As a 管理员/用户,
I want 通过 `/api/queue/status` 实时查看队列深度、Worker 负载、预估等待时间,
So that 我能监控任务调度状况，决定是否提交新任务。

**基础前置：** Story 19.5a（任务调度器）

**Acceptance Criteria:**

**Given** PRD §3.1.3 + §6.6 要求队列状态 API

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

### Story 19.6: 边收边转上传 + uploading 状态 + 断点续查

As a 用户,
I want 上传大文件时分块上传 + 断点续传,
So that 网络中断后能恢复上传，且 Master 不暂存 GB 级文件。

**基础前置：** Story 19.5（任务调度器）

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

**And**
- Master 不暂存文件（无 MASTER_TEMP_DIR 配置项）
- 块状态存 PG `upload_chunks` 表
- 单元测试：MD5 校验 / 分块接收 / 断点续查 / 超时扫描
- 集成测试：上传 50MB 文件 → 取消 → 重新提交 → 续传缺失块 → 完成

**关键文件：** `master/internal/upload/`、`deploy/migrations/XXXX_add_upload_chunks.sql`

---

### Story 19.7: WebSocket 状态广播（订阅 RabbitMQ task.status fanout）

As a 用户,
I want 实时收到任务状态变化,
So that 我能跟踪进度，连接失败时降级为 HTTP 轮询。

**基础前置：** Story 19.5（RabbitMQ producer）

**Acceptance Criteria:**

**Given** AD-3 要求 Agent Service 通过 RabbitMQ task.status fanout 广播 → Master 订阅 → WebSocket 推送

**When** 实现 WebSocket Manager

**Then**
- `master/internal/ws/manager.go`：连接管理（task_id → Set[WebSocket]）
- `master/internal/ws/subscriber.go`：订阅 RabbitMQ `task.status` fanout → 根据 task_id 路由到对应 WebSocket
- WebSocket 端点：`/ws/status`
- 客户端协议：
  - 客户端发送：`{"action":"subscribe","task_id":"..."}`
  - 服务端推送：`{"type":"task_status","task_id":"...","payload":{...}}`（payload 含完整状态快照）
- 自动重连：客户端连续 3 次重连失败 → 降级为 HTTP 轮询（GET /api/tasks/{id}/status 每 5s）
- WebSocket 恢复后自动切回

**And**
- 单元测试：连接管理（subscribe/unsubscribe）/ RabbitMQ 消息路由 / payload 格式
- 集成测试：2 个 WebSocket 客户端订阅同一 task → Agent 状态广播 → 两个客户端都收到

**关键文件：** `master/internal/ws/`

---

### Story 19.8: 管理员端点 + admin_actions 审计表

As a 管理员,
I want 访问 /api/admin/* 查看系统状态、用户、任务并触发运维操作,
So that 我能监控系统健康。

**基础前置：** Story 19.2（JWT 含 is_admin）

**Acceptance Criteria:**

**Given** PRD §7.1 + AD-1 要求 /api/admin/* 需 is_admin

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
- 所有管理员操作写入 PG `admin_actions` 表：
  - `id` PK, `admin_user_id` FK, `action` varchar, `target` varchar, `result` varchar, `created_at`, `trace_id`

**And**
- 管理员路由前端占位页（沿用现有 AdminPage.vue 占位壳，路由守卫已实现）
- 单元测试：RequireAdmin 中间件（401/403 路径）/ 每个端点鉴权
- 集成测试：管理员登录 → 调用每个端点 → admin_actions 记录正确

**关键文件：** `master/internal/admin/`、`deploy/migrations/XXXX_add_admin_actions.sql`

---

### Story 19.9: tasks.version + status_source 双写互斥（Master ops_force 写）+ NotifyUploadComplete gRPC（AD-34 + AD-35 Master 侧）

As a Master 服务，
I want 在 Worker dead / 强杀 / 全局超时等运维场景下，原子写 PG tasks.status='failed'（带 version 期望值），并暴露 NotifyUploadComplete gRPC RPC 给 Agent Service，
So that 运维写与 Agent 业务写在并发场景下可控可追溯，且 uploading→queued 状态切换走专用通道不复用 RabbitMQ。

**基础前置：** Story 19.1（Master 骨架）+ Story 19.6（上传 + uploading 状态）+ Story 19.7（WebSocket 状态广播）

**Acceptance Criteria:**

**Given** AD-34 + AD-35 要求双写互斥与 uploading 完成通知路径

**When** 实现 tasks.version + status_source 列迁移与双写互斥代码，以及 NotifyUploadComplete gRPC RPC

**Then**
- `deploy/migrations/XXXX_tasks_version_status_source.sql`：
  - `ALTER TABLE tasks ADD COLUMN version BIGINT NOT NULL DEFAULT 0`
  - `ALTER TABLE tasks ADD COLUMN status_source TEXT`（值域：agent_decision / ops_force / user_cancel / system_init）
  - `ALTER TABLE tasks ADD COLUMN execution_id BIGINT NOT NULL DEFAULT 1`
  - `CREATE INDEX idx_tasks_version ON tasks (task_id, version)`
- `master/internal/scheduler/task_writer.go`：
  - 公开方法：`WriteWithVersion(task_id, expectedVersion, newStatus, source, errorMsg)` → `UPDATE tasks SET status=:newStatus, status_source=:source, version=version+1, error_msg=:errorMsg WHERE task_id=:id AND version=:expectedVersion`
  - `affected_rows=0` → 冲突：记 `audit_log`（reason="version_conflict"），返回 ConflictError
  - `ops_force` 写者优先级：冲突时仍写成功（带 version+1），记 `audit_log`（reason="ops_force_override", prev_status, prev_source）
  - 业务写检测到被覆盖不强反转，仅记审计
- Master 在以下场景调 ops_force 写：
  - Worker dead（Story 20.3 心跳超时 30s）→ `status='failed'`, `status_source='ops_force'`, `error_msg='Worker dead, forced fail by Master (timeout 30s)'`
  - 全局超时 30min → `status='timeout'`, `status_source='ops_force'`, `error_msg='Master timeout 30min'`
  - uploading 超时 1h → `status='failed'`, `status_source='ops_force'`, `error_msg='Upload timeout 1h'`
- `master/internal/gateway/worker.proto` + `master/internal/gateway/worker_grpc.pb.go`：
  - `rpc NotifyUploadComplete(NotifyUploadCompleteRequest) returns (NotifyUploadCompleteResponse)`
  - 请求：`{task_id, execution_id, worker_id, file_count, total_md5}`
  - 响应：`{accepted, current_status, current_version}`
- `master/internal/upload/upload_complete.go`：
  - 接收上传完成（来自 Story 19.6 的块接收完成事件）→ 校验 MD5 全部通过 → 调 Agent Service `NotifyUploadComplete(task_id, execution_id)`（gRPC client stub）
  - 不复用 RabbitMQ task.dispatch（专门通道）
  - Agent Service 返回错误时 Master 重试 3 次（指数退避）+ 记 audit_log
- Master 写 `execution_id=1` 在 uploading 创建时（Story 19.6 一起），Agent 收到通知不重新生成

**And**
- 单元测试：version 冲突场景 / ops_force 覆盖场景 / 业务写检测到被覆盖场景
- 集成测试：模拟 Worker dead → Master 30s 后 ops_force 写 → Agent 业务写尝试同时更新 → audit_log 包含 ops_force_override
- 集成测试：上传完成 → Master 调 NotifyUploadComplete → Agent 启动 LangGraph agent → 写 PG status=queued
- proto 契约与 `agent/api/worker.proto`（Story 22.6）字段一致

**关键文件：** `master/internal/scheduler/task_writer.go`、`master/internal/upload/upload_complete.go`、`master/internal/gateway/worker.proto`、`deploy/migrations/XXXX_tasks_version_status_source.sql`

---

## Epic 20: Proto/通信层与生命周期

**Epic 目标：** 定义 Master/Worker/Agent Service 通信契约，实现三通道通信模型（gRPC/MCP/RabbitMQ），支持生命周期管理（注册/心跳/死检测/优雅关停）。

**FRs 覆盖：** FR24, FR26

### Story 20.1: Proto 定义 + CI 自动生成代码

As a 架构师,
I want 定义共享 proto 并在 proto PR 合并时自动生成 Go/Python 代码,
So that 三服务契约一致且同步更新。

**基础前置：** Story 19.1（Go 骨架）

**Acceptance Criteria:**

**Given** AD-3 + AD-27 要求 proto 共享 + CI 自动生成

**When** 创建 proto/ + 生成代码

**Then**
- `proto/` 目录：
  - `task.proto`：task 完整信息（id, label, user_id, status, worker_id, params, timestamps）
  - `task_state.proto`：状态机枚举 + 转换矩阵（uploading/queued/init/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving/finished/failed/timeout/cancelled）
  - `agent.proto`：Agent Service RPCs
    - `rpc StreamTokens(StreamTokensRequest) returns (stream TokenChunk)`
    - `rpc CancelTask(CancelTaskRequest) returns (CancelTaskResponse)`
    - `rpc FocusCluster(FocusClusterRequest) returns (FocusClusterResponse)`
    - `rpc PrepareShutdown(PrepareShutdownRequest) returns (PrepareShutdownResponse)`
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

### Story 20.2: RabbitMQ 拓扑 + 消息幂等（processed_messages）

As a 架构师,
I want 配置 RabbitMQ 拓扑（task.dispatch + task.status + DLQ）+ Agent Service 消费幂等,
So that 消息不丢失不重复。

**基础前置：** Story 19.5（RabbitMQ producer 已在 Master）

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

### Story 20.3: Worker/Agent Service 注册 + 心跳 + 死检测

As a 架构师,
I want Worker 和 Agent Service 启动时注册到 Master 并定期发送心跳,
So that Master 实时掌握在线实例并能检测 dead 状态。

**基础前置：** Story 20.1（proto 定义）、Story 19.5（Worker 注册表）

**Acceptance Criteria:**

**Given** AD-16 要求 10s 心跳间隔，3 次未收到（30s）标记 dead

**When** 实现生命周期管理

**Then**
- Worker 启动：`worker/main.py` 调用 gRPC `RegisterWorker({worker_id, capacity})` → Master 写 worker_registry
- Agent Service 启动：`agent/main.py` 调用 gRPC `RegisterAgentService({agent_id})` → Master 写 agent_service_registry
- 心跳：每 10s 发送 `Heartbeat({worker_id, current_task_count})` → Master 更新 last_heartbeat
- 死检测：Master 定时器每 10s 扫描：
  - `now - last_heartbeat > 30s` → 标记 dead
  - Worker dead → 该 Worker 上 running 任务标记 failed（error_msg="Worker dead, forced fail by Master (timeout 30s)"）+ 通知 Agent（取消其 agent 实例）
  - Agent Service dead → 通知用户"Agent 暂时不可用，请稍后重试"
- 心跳超时常量：`HEARTBEAT_INTERVAL=10s`, `HEARTBEAT_TIMEOUT=30s`

**And**
- 单元测试：心跳间隔 / 超时检测 / dead 状态触发任务 failed
- 集成测试：Worker 注册 → 发送心跳 → 停止发送 → 30s 后 Master 标记 dead → 该 Worker 任务标记 failed

**关键文件：** `master/internal/lifecycle/`、`worker/main.py`、`agent/main.py`

---

### Story 20.4: 优雅关停 + CancelTask 取消传播链

As a 运维工程师,
I want Master 收到 SIGTERM 后优雅关停（通知 Worker/Agent 完成当前 step）,
So that 正在执行的任务不丢失，用户取消的 task 能完整传播。

**基础前置：** Story 20.3（生命周期）

**Acceptance Criteria:**

**Given** AD-16 优雅关停时序 + AD-31 取消传播链

**When** 实现优雅关停 + 取消传播

**Then**
- **优雅关停（Master SIGTERM）**：
  1. Master 标记 draining → 停止接受新任务
  2. gRPC `PrepareShutdown` 通知所有 Worker/Agent Service
  3. Worker：MCP Server 发 SSE `{"type":"shutdown"}` → 停止接受新 MCP 调用 → current step 完成 → 发状态 → 断开 gRPC
  4. Agent Service：完成当前推理轮次 + PG 写入 → 断开 MCP + gRPC
  5. Master 等待所有 Worker/Agent 注销（超时 60s）→ 关闭自身
- **取消传播链（用户取消 task）**：
  1. `POST /api/tasks/{id}/cancel` → Master 写 PG cancelled + RabbitMQ task.status 广播
  2. Master gRPC `CancelTask(task_id)` → Agent Service（标记 LangGraph state cancelled，停止推理）
  3. Master gRPC `CancelTask(task_id)` → Worker（script_runner 查 task_id→PID → SIGTERM，5s 后 SIGKILL）
  4. Worker 清理部分输出文件（保留上传的原始 h5ad/fasta）
  5. Agent Service gRPC Stream → Master → WebSocket → 前端"任务已取消"
- Docker Compose `stop_grace_period: 120s`

**And**
- 单元测试：draining 状态拒绝新任务 / CancelTask 完整链路 mock / PID terminate 逻辑
- 集成测试：提交任务 → 任务进入 running → 用户取消 → Agent + Worker 都收到 CancelTask → 30s 内任务标记 cancelled

**关键文件：** `master/internal/shutdown/`、`worker/script_runner.py`、`agent/cancel_handler.py`

---

### Story 20.5: mTLS 内部通信 + OTel 全链路追踪

As a 安全工程师,
I want Master↔Worker gRPC 使用 mTLS，OTel trace_id 贯穿全链路,
So that 内部通信加密且问题可追踪。

**基础前置：** Story 20.1（proto 定义）

**Acceptance Criteria:**

**Given** AD-17 要求 mTLS 集群内部 CA，AD-8 要求 OTel 全链路

**When** 实现 mTLS + OTel 集成

**Then**
- mTLS（Master↔Worker/Agent Service）：
  - `deploy/tls/` 生成集群内部 CA（开发用 mkcert 或自签脚本）
  - gRPC server 配置：`tls.Config{ Certificates: []tls.Certificate{...}, ClientCAs: caPool, ClientAuth: tls.RequireAndVerifyClientCert }`
  - gRPC client 配置：相同 CA 验证 server
- RabbitMQ/PG 连接启用 TLS（生产环境）
- OTel SDK 接入：
  - Go：`go.opentelemetry.io/otel/sdk/trace` + `otelgrpc` interceptor（自动注入/提取 span）
  - Python：`opentelemetry-sdk` + `opentelemetry-instrumentation-grpc` + `opentelemetry-instrumentation-pika`
  - gRPC interceptor 自动注入/提取 trace_id
  - MCP HTTP+SSE 调用通过 HTTP header 自动传播
  - RabbitMQ message property 手动实现 TextMapPropagator 注入/提取
- Jaeger v2 (OTel Collector 模式) 做可视化
- trace_id 字段贯穿：step_executions 表 / Agent 输出 / 日志 / WebSocket 推送

**And**
- mTLS 配置错误时启动失败（fail-fast）
- 单元测试：OTel span 创建 / trace_id 透传 / RabbitMQ 注入提取
- 集成测试：Master → Worker 调用 → Jaeger UI 中可见完整 trace

**关键文件：** `deploy/tls/`、`master/internal/otel/`、`worker/otel.py`、`agent/otel.py`

---

## Epic 21: Python Worker — 通用 MCP Server

**Epic 目标：** Worker 成为通用 script 执行器，**不内置任何 skill 特定代码**——所有 skill 的 scripts 由 skill 作者在 Agent 侧提供，Worker 仅暴露通用 MCP 工具（run_script/read_file/write_file/list_files/query_data）。文件与执行同位，task_id 级互斥。

**架构原则（关键澄清）：**
- Worker 是"哑执行器"——不感知 xener 是什么
- Skill（SKILL.md + scripts + reference docs）由 skill 作者维护，位于 `agent/skills/{skill_name}/`（Agent 侧）
- Agent 通过 MCP `run_script` 工具调用 Worker 执行 skill 的 scripts
- Worker 不知道也不关心脚本语义，只负责子进程管理、互斥、取消、超时

**FRs 覆盖：** FR19, FR25

### Story 21.1: MCP Server + gRPC Server 同进程 + 通用工具集

As a Agent Service,
I want 通过 MCP 调用 Worker 通用工具（run_script/read_file/write_file/list_files/query_data）,
So that 我能在不感知具体 step 语义的情况下驱动 pipeline。

**基础前置：** Story 20.1（proto 定义）

**Acceptance Criteria:**

**Given** AD-4 + AD-21 要求 Worker 暴露通用 MCP 工具集，与 Claude Code Bash/Read/Write 对等

**When** 实现 Worker MCP Server

**Then**
- `worker/mcp_server.py`：使用 MCP Python SDK（HTTP+SSE transport）
- 工具实现（**所有工具不感知领域语义，路径由调用方提供**）：
  - `run_script(script_path, params, task_id)` —— 通过 task_id 互斥执行 `script_path` 指向的 Python 脚本（**脚本文件由调用方负责部署到 Worker 工作区**，Worker 不感知 skill 是什么）
  - `read_file(path)` —— 读取 Worker 工作区文件（路径由调用方提供）
  - `write_file(path, content)` —— 写入 Worker 工作区文件（路径由调用方提供）
  - `list_files(directory)` —— 列出 Worker 工作区目录
  - `query_data(query_type, params)` —— 查询结构化数据（注释结果、metrics）
- 所有工具不感知领域语义（不区分 xener vs 其他 skill）
- 通用防护：script 不存在返回错误、超时中断、幂等性保障、path 越界拒绝（必须位于 worker 工作区 `user_data/{task_label}/`）
- Worker 启动时 MCP Server 和 gRPC Server 在同一 Python 进程中运行（asyncio 多协程）
- Worker gRPC 暴露 RunScript RPC（与 MCP run_script 对等，Master 通过 gRPC 调用时同样传完整 script_path）

**And**
- 单元测试：每个工具独立测试（mock script / mock file system）
- 集成测试：MCP Client 调用 → Worker 执行 → 返回正确结果

**关键文件：** `worker/mcp_server.py`、`worker/api/grpc_server.py`

---

### Story 21.2: script_runner + task_id 互斥 + CancelTask terminate

As a 架构师,
I want Worker 的 script_runner 维护 task_id→PID 进程表,
So that 同一 task_id 同时只有一个 script 在执行，取消时能正确终止。

**基础前置：** Story 21.1（MCP Server）

**Acceptance Criteria:**

**Given** AD-2 要求 script_runner 维护 running_scripts 表

**When** 实现 script_runner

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

### Story 21.3: PG 只读连接 + YAML 降级

As a Worker,
I want 通过专用 worker_readonly 角色连接 PG 读取 tasks/step_executions/upload_sessions,
So that Worker 与 Agent Service 数据隔离，Worker 故障不污染主库。

**基础前置：** Story 19.4（Schema 迁移）

**Acceptance Criteria:**

**Given** AD-22 要求 Worker PG 只读范围（tasks/step_executions/upload_sessions 三表）

**When** 实现 PG 只读连接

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

### Story 21.4: 脚本调用契约统一 + MCP 重试幂等/取消传播（AD-32 + AD-33 Worker 端）

As a Worker 服务，
I want gRPC RunScript 与 MCP run_script 共用同一套契约（字段集/错误码/执行代码），并实现 message_id 幂等缓存 + /mcp/cancel 取消传播，
So that 两条入口对调用方行为一致（Master 走 gRPC + Agent 走 MCP），SSE 断线重试不会重复执行，取消信号端到端传播。

**基础前置：** Story 21.1（MCP + gRPC Server 同进程）+ Story 21.2（script_runner 互斥）

**Acceptance Criteria:**

**Given** AD-32 要求 gRPC RunScript ≡ MCP run_script 共用契约；AD-33 要求 MCP 重试幂等与取消传播

**When** 实现脚本调用契约统一 + processed_messages 缓存 + MCP cancel endpoint

**Then**
- `shared/proto/mcp_tools.proto`（AD-4 + AD-32 共维护）：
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
  - MCP 新增 `POST /mcp/cancel`（HTTP POST，非 MCP 协议本身）：
    - 请求：`{task_id, message_id}`
    - Worker 收到后查 `running_scripts` 表，对应 PID 走 AD-31 流程（SIGTERM → 5s → SIGKILL）
    - 关闭在飞 HTTP+SSE 连接（abort response）
- `worker/processed_messages.py`：
  - PG 表 `processed_messages (message_id PK, task_id, script_path, params_hash, response JSONB, processed_at TIMESTAMPTZ)`
  - 收到调用时先查表：`message_id` 存在且 `task_id+script_path+params_hash` 完全相同 → 返回缓存 response，不重启子进程
  - `message_id` 存在但 `task_id+script_path+params_hash` 不同 → 返回 `MESSAGE_REPLAYED`（**不是 `TASK_BUSY`**——让 Agent 区分协议错误与脚本失败）
  - TTL 1h：worker 启动时建 pg_cron job `DELETE FROM processed_messages WHERE processed_at < now() - interval '1 hour'`
- `worker/running_scripts.py` 重构：互斥表反转语义
  - 存的是**已确认在飞**的执行（不是按 task_id 单一锁）
  - 新调用时若 `task_id` 已存在条目：
    - `message_id` 相同 → 返回已存在的结果（重复投递）
    - `message_id` 不同但 `script_path+params_hash` 相同 → 返回已存在的结果
    - `message_id` 不同 + `script_path+params_hash` 不同 → 返回 `TASK_BUSY`

**And**
- 单元测试：proto 字段校验 / `MESSAGE_REPLAYED` vs `TASK_BUSY` 区分 / processed_messages 缓存命中 / skill_path_allowlist 拒绝未注册脚本
- 集成测试：Master gRPC RunScript(task_A, msg_X) + Agent MCP run_script(task_A, msg_X) → 共用执行（Worker 不重启）
- 集成测试：MCP /mcp/cancel → running_scripts 中 PID SIGTERM → 5s 后 SIGKILL
- proto 生成代码与 Master（Story 19.x）+ Agent（Story 22.6）三方一致

**关键文件：** `shared/proto/mcp_tools.proto`、`worker/script_runner.py`、`worker/mcp_server.py`、`worker/processed_messages.py`、`worker/running_scripts.py`

---

## Epic 22: Agent Service — 通用 Skill-Agent

**Epic 目标：** Agent Service 提供认知层——Autopilot 值守自主优化、对话栏、事后续事、双向联动。

**FRs 覆盖：** FR20, FR22, FR28

### Story 22.1a: LangGraph 通用 Agent 骨架 + MCP Client tools 注册

As a Agent Service,
I want 用 LangGraph 构建通用 tool-calling loop agent，并通过 MCP Client 动态发现 Worker 工具,
So that Agent 是通用执行器，不内置任何 skill 特定逻辑。

**基础前置：** Story 21.1（MCP Server）

**Acceptance Criteria:**

**Given** AD-4 要求通用 Skill-Agent，不包含任何领域特定逻辑

**When** 实现 LangGraph agent + MCP Client

**Then**
- `agent/agent/graph.py`：LangGraph agent 定义
  - 状态：`{messages: [...], tool_calls: [...], current_step: str}`
  - 节点：`llm_call`（调 LLM 决定 tool） → `tool_execution`（MCP 调用） → 循环
  - 无领域逻辑：所有决策基于 system prompt + 当前消息 + tool 返回
- `agent/agent/tools.py`：MCP Client 工具注册
  - 动态发现 Worker 暴露的 MCP 工具
  - 包装为 LangGraph @tool 函数（每个工具一个函数）
  - 工具描述从 MCP tool schema 动态生成
- `agent/core/mcp_client.py`：MCP HTTP+SSE client 实现
  - 连接 `worker:port/mcp` → 列出工具 → 注册为 LangGraph tools
  - 连接管理：heartbeat + 自动重连

**And**
- 单元测试：MCP Client 工具发现 / LangGraph 状态机 / tool_execution 节点
- 集成测试：Agent 启动 → 发现 Worker 工具 → 调用 `run_script` → 返回结果

**关键文件：** `agent/agent/graph.py`、`agent/agent/tools.py`、`agent/core/mcp_client.py`

---

### Story 22.1b: skill_loader 三层机制（Registry/Core/Reference）

As a skill 作者,
I want 通过 skill_loader 三层（Registry/Core/Reference）注入领域知识,
So that 新增 skill 零代码改动（仅添加 SKILL.md + scripts/）。

**基础前提：** Story 22.1a（LangGraph agent 骨架）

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

### Story 22.2: LiteLLM 多模型代理 + 分层质量评估 + 闭世界约束

As a Agent Service,
I want 通过 LiteLLM 调用多模型 LLM，结合 script 硬地板和 agent 弹性评估做分层质量评估,
So that 确定性守卫和 LLM 判断结合，既保证安全又保留弹性。

**基础前置：** Story 22.1a + 22.1b（LangGraph agent + skill_loader）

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

### Story 22.3: 审计日志（step_executions JSONB）+ 因果对 + RAG 写入 Qdrant

As a 架构师,
I want 每个 step 执行写入 PG step_executions（JSONB），因果对写入 Qdrant,
So that 审计可追溯，RAG 检索可用于未来调参决策。

**基础前置：** Story 22.2（质量评估）

**Acceptance Criteria:**

**Given** AD-11 + AD-7 要求审计日志追加写 + RAG 记忆

**When** 实现审计日志 + 因果对写入

**Then**
- `agent/audit.py`：审计写入
  - 每次 step 完成 → INSERT INTO step_executions (task_id, execution_id, step_name, status, started_at, finished_at, duration_s, metrics JSONB, output_files JSONB, errors JSONB, debug_info JSONB, trace_id)
  - INSERT-only（PG 权限：REVOKE UPDATE, DELETE FROM app_user ON step_executions）
  - debug_info JSONB：`{step, parameter, old_value, new_value, metric_before, metric_after, timestamp}`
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

### Story 22.4: 会话管理（agent_sessions PG JSONB）+ 三阶段恢复

As a 用户,
I want 关闭浏览器后重新打开能恢复上次对话上下文（< 2 秒）,
So that 我能继续与 Agent 讨论任务结果。

**基础前置：** Story 22.3（审计日志）

**Acceptance Criteria:**

**Given** AD-16a 要求 Master 维护 agent_sessions 路由表 + 会话历史持久化到 PG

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

### Story 22.5: Agent 对话 UI 集成 + 双向联动 + 简报卡片

As a 用户,
I want 在结果页 CurtainDrawer 中与 Agent 对话，Agent 提及的对象在报告中高亮,
So that 我能与 AI 协作讨论任务结果。

**基础前置：** Story 18.7（CurtainDrawer mock 流式）、Story 22.4（会话管理）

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

### Story 22.6: Agent 端 NotifyUploadComplete 接收 + 业务写 version 校验 + MCP 重连 message_id + CancelTask 触发 MCP cancel（AD-32/33/34/35 Agent 侧）

As a Agent Service，
I want 接收 Master gRPC NotifyUploadComplete 后启动 LangGraph agent + 写 PG status=queued（带 version 期望值），并在 MCP 调用时携带 message_id 做重试幂等 + 收到 CancelTask 时通过 MCP /mcp/cancel 传播到 Worker，
So that uploading→queued 切换走专用通道，Agent 业务写与 Master 运维写可控可重试，取消信号端到端。

**基础前置：** Story 21.4（Worker 端契约统一 + MCP cancel endpoint）+ Story 22.1a（LangGraph agent 骨架）+ Story 19.9（Master NotifyUploadComplete + 双写互斥）

**Acceptance Criteria:**

**Given** AD-32/33/34/35 要求 Agent 端实现完整的契约、双写、重连、取消

**When** 实现 Agent 端 NotifyUploadComplete 接收、业务写 version 校验、MCP message_id 重连、CancelTask → MCP cancel 链路

**Then**
- `agent/api/worker.proto` + 生成代码：
  - `rpc NotifyUploadComplete(NotifyUploadCompleteRequest) returns (NotifyUploadCompleteResponse)`（与 Master Story 19.9 字段一致）
  - Agent Service 启动时通过 gRPC 注册该 RPC
- `agent/api/worker_service.py`：
  - 接收 `NotifyUploadComplete(task_id, execution_id)`：
    1. 校验 PG `tasks.execution_id` 与传入一致（防止重放）
    2. 写 PG `status='queued'`（带 `WHERE version=:expected` + `status_source='agent_decision'` + `execution_id` 确认）
    3. 创建 `agent_sessions` 行（JSONB，关联 task_id + session_id）
    4. 启动 LangGraph agent 实例（Story 22.1a）
    5. 广播 RabbitMQ `task.status`
    6. 返回 `{accepted=true, current_status='queued', current_version=expected+1}`
  - `version` 冲突返回 `{accepted=false, current_status=..., current_version=...}` → Master 重试
- `agent/core/mcp_client.py` 增强（基于 Story 22.1a）：
  - 调用 MCP 工具时**强制携带** `message_id`（UUID v7，每次调用新生成，但 SSE 断线重连后**重发同一 message_id**）
  - 调用前 `processed_messages` 缓存命中检查：Worker 端去重（Story 21.4）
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
  - 工具调用时 `message_id` 自动注入（LangGraph state 维护）
  - 工具调用结果写入 `step_executions` JSONB `debug_info`（含 message_id 便于追溯）
- 审计日志：`step_executions.debug_info` 增加字段：`{message_id, retry_count, cancel_reason}`

**And**
- 单元测试：NotifyUploadComplete 接收后状态转换 / version 冲突处理 / message_id UUID v7 格式 / MCP 重连 message_id 不变 / CancelTask 触发 MCP cancel
- 集成测试：上传完成 → Agent 启动 → 调用 Worker run_script(msg_X) → 模拟 SSE 断线 → Agent 重连重发 msg_X → Worker 返回缓存（无副作用）
- 集成测试：Agent 业务写与 Master ops_force 写并发 → ops_force 胜出 + audit_log 记录
- 集成测试：用户取消 → Master gRPC CancelTask → Agent 调 MCP /mcp/cancel → Worker SIGTERM

**关键文件：** `agent/api/worker.proto`、`agent/api/worker_service.py`、`agent/api/cancel_handler.py`、`agent/core/mcp_client.py`、`agent/agent/tools.py`

---

## Epic 23: 可观测性与部署基础设施

**Epic 目标：** 系统具备生产级可观测性、故障告警、优雅部署、运维管控能力。

**FRs 覆盖：** FR27, FR30, FR31

### Story 23.1: OTel SDK + Jaeger v2 + Prometheus + Grafana

As a 运维工程师,
I want 所有服务接入 OTel，指标走 Prometheus，可视化用 Grafana,
So that 我能监控 Pipeline 性能、队列深度、LLM 延迟。

**基础前置：** Story 20.5（OTel 集成）

**Acceptance Criteria:**

**Given** AD-8 + AD-24 要求 OTel 全链路追踪 + Prometheus metrics

**When** 部署可观测性栈

**Then**
- OTel SDK（Go + Python）已配置
- Jaeger v2 (OTel Collector 模式) 部署
  - 接收 gRPC OTLP 协议
  - 存储 trace（默认内存 + ES 后端可选）
- Prometheus 拉取模式
  - Go Master 暴露 `/metrics` 端点（promhttp.Handler()）
  - Python Worker / Agent Service 暴露 `/metrics` 端点（prometheus_client）
  - RabbitMQ Prometheus 插件启用
  - PG / Redis exporter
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
- 集成测试：提交任务 → Grafana dashboard 显示该 step 耗时 / Jaeger UI 显示完整 trace

**关键文件：** `deploy/grafana/`、`deploy/prometheus.yml`、`deploy/jaeger/`

---

### Story 23.2: Alertmanager 告警规则 + 告警通道

As a 运维工程师,
I want 异常指标触发告警（Worker 心跳超时 / 队列深度过高 / LLM 超时率过高）,
So that 故障能被及时发现。

**基础前置：** Story 23.1（Prometheus）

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

### Story 23.3: Docker Compose 生产编排 + dev compose 一键启动

As a 运维工程师,
I want 用 docker-compose 一键启动所有依赖（dev）和生产服务,
So that 部署简单可重复。

**基础前置：** Story 19.1（Master）、Story 21.1（Worker）、Story 22.1（Agent）

**Acceptance Criteria:**

**Given** AD-12 + AD-27 要求 Docker Compose

**When** 创建 docker-compose 配置

**Then**
- `deploy/docker-compose.yml`（生产）：
  - services: master, agent (x2), worker (x2), nginx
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

### Story 23.4: 数据生命周期 + 管理员清理端点

As a 管理员,
I want 通过 /api/admin/cleanup/trigger 手动清理过期任务,
So that 我能控制存储增长。

**基础前置：** Story 19.8（管理员端点）、Story 22.3（审计日志）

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

### Story 23.5: CI 流水线（proto lint → 生成代码 → 构建测试）+ 集成测试套件

As a 运维工程师,
I want CI 自动跑 proto lint、代码生成、单元测试、Docker 构建、集成测试,
So that 代码变更质量有保障。

**基础前置：** Story 20.1（proto 定义）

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
  - Worker dead 检测：提交任务 → 停止 Worker → 30s 内任务标记 failed
  - 取消传播链：提交任务 → 立即取消 → Agent + Worker 都收到 CancelTask
  - 优雅关停：Master SIGTERM → Worker 完成当前 step → 安全退出
  - LLM 降级：LiteLLM mock 失败 → script 硬地板继续 → Agent 弹性评估跳过
  - 状态机非法转换：尝试 uploading → finished → 异常抛错 + 审计日志
- shared/models/ 变更触发 Worker + Agent Service 的测试

**And**
- 单元测试：CI 脚本各步骤（mock protoc / mock pytest）
- 端到端测试：scripts/ci-local.sh 在干净环境跑通

**关键文件：** `scripts/ci-local.sh`、`tests/integration/`

---

## 总览：Epic 状态

| Epic | Story 数 | 优先级 | 依赖 |
|------|---------|--------|------|
| 18: 前端重构 | 8 | 🔴 P0（论文配图） | 无（独立于后端改造） |
| 19: Go Master | 10 (含 19.5a/19.5b + 新增 19.9 AD-34/35 Master 侧) | 🟡 P1 | 19.1→19.2→19.3 顺序 |
| 20: 通信层 | 5 | 🟡 P1 | 19.1（Master 骨架） |
| 21: Worker | 4 (新增 21.4 AD-32/33 Worker 端契约统一 + MCP 重试/取消) | 🟡 P1 | 20.1（proto） |
| 22: Agent | 7 (含 22.1a/22.1b + 新增 22.6 AD-32/33/34/35 Agent 端) | 🟢 P2 | 21.1（MCP Server） + 21.4（契约） + 19.9（双写+NotifyUploadComplete） |
| 23: 可观测+部署 | 5 | 🟢 P2 | 19.1（Master）+ 21 + 22 |
| **合计** | **39** | | |

### v3.1 增量变更

| 新增 Story | 覆盖 AD | 说明 |
|---|---|---|
| **19.9** | AD-34 Master 侧 + AD-35 Master 侧 | tasks.version + status_source 列迁移 + ops_force 写代码 + NotifyUploadComplete gRPC RPC |
| **21.4** | AD-32 Worker 端 + AD-33 Worker 端 | shared/proto/mcp_tools.proto 共契约 + processed_messages + /mcp/cancel + running_scripts 反转语义 |
| **22.6** | AD-32/33/34/35 Agent 端 | NotifyUploadComplete 接收 + 业务写 version 校验 + MCP message_id 重连 + CancelTask → MCP cancel 链路 |

---

## 交付里程碑建议

**M1（论文配图就绪）—— Epic 18 完成后**
- 用户可在 ReportPage 看到完整四行网格布局
- 矢量导出 SVG/PDF 可直接用于论文
- CurtainDrawer mock 流式展示完整 UI
- 可发表论文（无需后端改造）

**M2（Go Master 上线）—— Epic 19 完成后**
- 新请求经 Go Master 统一处理
- 旧 FastAPI 仍在运行（双栈并行）
- 管理员端点可监控 Worker/Agent

**M3（分布式骨架）—— Epic 20 完成后**
- proto 定义稳定
- 三通道通信就绪
- 优雅关停 + 取消传播链可用

**M4（Worker/Agent 上线）—— Epic 21 + 22 完成后**
- Worker 提供通用 MCP 工具集（不内置 skill scripts）
- xener skill 通过 SKILL.md + scripts 注册到 Agent
- Agent Service 提供 Autopilot 值守
- 旧 FastAPI 可下线

**M5（生产就绪）—— Epic 23 完成后**
- Grafana dashboard + Alertmanager
- Docker Compose 一键部署
- 集成测试套件保障质量