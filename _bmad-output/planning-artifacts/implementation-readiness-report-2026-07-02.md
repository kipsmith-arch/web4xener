---
stepsCompleted: ["step-01-document-discovery", "step-02-prd-analysis", "step-03-epic-coverage-validation", "step-04-ux-alignment", "step-05-epic-quality-review", "step-06-final-assessment"]
documents:
  prd: "_bmad-output/planning-artifacts/prd.md"
  architecture_primary: "_bmad-output/planning-artifacts/architecture/architecture-web4xener-2026-06-27/ARCHITECTURE-SPINE.md"
  architecture_solution: "_bmad-output/planning-artifacts/architecture/architecture-web4xener-2026-06-27/SOLUTION-DESIGN.md"
  architecture_deprecated: "_bmad-output/planning-artifacts/architecture.md"
  ux_primary: "_bmad-output/planning-artifacts/ux-designs/ux-web4xener-2026-07-01/UI-REDESIGN.md"
  ux_secondary: "_bmad-output/planning-artifacts/ux-design-specification.md"
  epics_v2: "_bmad-output/planning-artifacts/epics-v2-architecture-overhaul.md"
  epics_v1: "_bmad-output/planning-artifacts/epics.md"
overall_readiness: "READY"
critical_issues: 0
major_issues: 0
minor_issues: 2
warnings: 0
post_assessment_fixes_applied: ["Q1", "Q2", "M1/Q3", "W1"]
assessment_scope:
  focus: "v2 架构升级 Epic 18-23 的 v4.1 三人并行重排后就绪状态（上一份报告 2026-07-01 基于 36 stories，现已 50 stories）"
  prd: "prd.md (v5.0)"
  architecture: "ARCHITECTURE-SPINE.md (v3.1, 35 AD) 为主；architecture.md 已自标记 deprecated"
  ux: "UI-REDESIGN.md (Epic 18 详细源) + ux-design-specification.md (整体规范)"
  epics: "epics-v2-architecture-overhaul.md (v4.1, 50 stories, 3 人并行) 为主；epics.md (v1, Epic 1-17 已实现) 仅作上下文"
---

# Implementation Readiness Assessment Report

**Date:** 2026-07-02
**Project:** web4xener
**Assessor Role:** Product Manager（需求可追溯性与规划缺口识别）
**Focus:** v2 架构升级 Epic 18-23 在 v4.1 三人并行重排后是否满足实施推进要求

---

## Step 1: Document Discovery

### 1.1 文档清单

| 类型 | 文件 | 大小 | 修改日期 | 角色 |
|------|------|------|----------|------|
| PRD | `prd.md` | 76KB | 2026-07-01 | ✅ 权威（v5.0） |
| PRD 验证 | `prd-validation-report.md` | — | — | 辅助 |
| Architecture（主） | `architecture/.../ARCHITECTURE-SPINE.md` | 61KB | 2026-07-01 | ✅ 权威（v3.1, 35 AD） |
| Architecture（解） | `architecture/.../SOLUTION-DESIGN.md` | 28KB | 2026-07-01 | 配套 |
| Architecture（访） | `architecture/.../INTERVIEW-PREP.md` | 16KB | 2026-07-01 | 配套 |
| Architecture（旧） | `architecture.md` | 47KB | 2026-07-01 | ⚠️ 自标记 `status: deprecated`，`supersededBy: ARCHITECTURE-SPINE.md` |
| UX（主） | `ux-designs/.../UI-REDESIGN.md` | 29KB | 2026-07-01 | ✅ Epic 18 详细设计源 |
| UX（规范） | `ux-design-specification.md` | 77KB | 2026-07-01 | ✅ 整体 UX 规范（1472 行） |
| UX（过程产物） | `ux-designs/.../DESIGN.md`、`EXPERIENCE.md`、logo/、mockups/ | — | 2026-06-25 | 设计探索过程产物，非权威 |
| Epics（v2） | `epics-v2-architecture-overhaul.md` | 156KB | 2026-07-02 | ✅ 本次评估重点（v4.1, 50 stories, 3 人并行） |
| Epics（v1） | `epics.md` | 24KB | 2026-06-25 | 上下文（Epic 1-17 已实现审计） |
| 并行规划（旧） | `Parallelism.md` | — | 2026-05-13 | 上下文（Epic 12 并行，已过时） |
| 历史报告 | `implementation-readiness-report-2026-07-01.md` | — | 2026-07-01 | ⚠️ 基于 36 stories 的旧版本，结论已过时 |
| 变更提案 | `sprint-change-proposal-2026-*.md` ×3 | — | — | 历史决策记录 |

### 1.2 重复文档识别

| 候选对 | 关系 | 处置 |
|--------|------|------|
| `architecture.md` vs `ARCHITECTURE-SPINE.md` | 真重复，但 `architecture.md` frontmatter 已显式 `status: deprecated` + `supersededBy` 指向 SPINE | ✅ 已自解析——SPINE 为权威，旧文件保留作历史 |
| `ux-design-specification.md` vs `ux-designs/` 分片 | 非真重复——分片为设计探索过程产物（logo/landing/mockup），整体规范为权威；`UI-REDESIGN.md` 是 Epic 18 的详细设计源 | ✅ 互补关系——两者均纳入评估 |
| `epics.md` (v1) vs `epics-v2-architecture-overhaul.md` (v2) | 非重复——v1 覆盖已实现的 Epic 1-17，v2 覆盖待实施的 Epic 18-23 | ✅ 互补关系——v2 为本次重点 |
| `prd.md` vs `prds/` | `prds/` 目录为空 | ✅ 无重复 |

**结论：无未解析的阻塞性重复。** 所有"候选重复"要么已通过 frontmatter 自解析，要么是互补关系。

### 1.3 上一份就绪报告的状态

`implementation-readiness-report-2026-07-01.md` 的结论 `overall_readiness: "READY"`、`final_story_count: 36`。但该报告基于 v2 epics 的更早版本（36 stories）。自那以后：
- v4.0：36 → 50 stories（5 人并行，Track A~E）
- v4.1：50 stories 重排为 3 人并行（Track A~C），story ID 全部重编号

**因此 2026-07-01 报告的"READY"结论已不适用于当前 v4.1 状态，本次评估需重新覆盖。**

### 1.4 本次评估采用的文档集

- **PRD**：`prd.md` (v5.0)
- **Architecture**：`ARCHITECTURE-SPINE.md` (v3.1, 35 AD) + `SOLUTION-DESIGN.md` 配套
- **UX**：`UI-REDESIGN.md`（Epic 18 详细源）+ `ux-design-specification.md`（整体规范）
- **Epics**：`epics-v2-architecture-overhaul.md` (v4.1, 50 stories) 为重点；`epics.md` (v1) 仅作已实现上下文

---

## Step 2: PRD Analysis

### 2.1 PRD 概况

- **版本**：v5.0（2026-07-01）
- **结构**：8 大章节（产品概述 / 用户需求 / 功能需求 / 系统设计 / 页面设计 / 非功能需求 / 验收标准 / 技术选型）
- **组织方式**：PRD 采用**模块化组织**（§3.1.1-3.1.10 功能模块 + §6.1-6.6 非功能维度），未使用显式 `FR1/FR2` 编号
- **FR 编号来源**：`epics-v2` 文件将 PRD 模块映射为分布式架构显式 FR18-FR37 + NFR18-NFR23（FR1-FR17 对应已实现的 v1 Epic 1-17）

### 2.2 Functional Requirements Extracted（PRD §3 模块 → epics-v2 FR 映射）

| PRD 模块 | PRD § | epics-v2 FR | 状态 |
|----------|-------|-------------|------|
| 环境初始化 | §3.1.1 | FR18 (Go Master /api/init/status) | active |
| 任务提交（文件上传/分块/标签校验） | §3.1.2 | FR18 (边收边转 + uploading 状态) | active |
| 任务队列管理 | §3.1.3 | FR18 (RabbitMQ producer) + FR26 (状态机) + FR37 (队列状态 API) | active |
| 注释流程（含 Autopilot 集成） | §3.1.4 | FR19 (Worker) + FR22 (Autopilot) + FR25 (PG 真相) + FR26 | active |
| 细分流程 | §3.1.5 | FR19 (refine script via MCP) + FR28 (Agent 触发) | active |
| 结果展示（四行网格 ReportPage） | §3.1.6 | FR23 (前端重构) | active |
| 图谱 API 封装 | §3.1.7 | FR18 (Go Master KG 代理) | active |
| 用户系统（验证码/可见性/配额/过期） | §3.1.8 | FR18 (JWT+验证码+配额) + FR29 (Schema) + FR31 (管理员端点) | active |
| 其他功能（config/public download） | §3.1.9 | FR18 | active |
| AI Agent Autopilot | §3.1.10 | FR20 (Agent Service) + FR22 (Autopilot) + FR28 (对话) + FR36 (会话路由) | active |
| Skill Scripts 拆分 | (原 v2 提案) | FR21 | **deprecated**（Worker 不内置 skill） |
| 三通道通信模型 | §4.1 架构 | FR24 | active |
| 可观测性三支柱 | §6.6 分布式 | FR27 | active |
| Docker Compose 部署 | §8.2 | FR30 | active |
| 脚本调用契约统一 | AD-32 衍生 | FR32 | active（v4.1 新增） |
| MCP 取消传播与重试幂等 | AD-33 衍生 | FR33 | active（v4.1 新增） |
| uploading→queued 通知路径 | AD-34 衍生 | FR34 | active（v4.1 新增） |
| tasks.status 双写互斥 | AD-35 衍生 | FR35 | active（v4.1 新增） |
| Agent 会话路由与生命周期 | AD-16a 衍生 | FR36 | active（v4.1 新增） |
| 用户可观测性 API（队列状态） | §3.1.3 + §6.6 | FR37 | active（v4.1 新增） |

**FR 计数**：20 个 FR（FR18-FR37），其中 **19 active + 1 deprecated (FR21)**。

### 2.3 Non-Functional Requirements Extracted（PRD §6 → NFR 映射）

| PRD § | NFR | 覆盖内容 |
|-------|-----|---------|
| §6.1 性能 | NFR18 | 首 token < 3s / 联动 < 200ms / 叙事 < 15s / 会话恢复 < 2s / 指标计算 < 1s / LLM 超时可配 |
| §6.2 可靠性 | NFR19 | 多 Worker at-least-once + 幂等 / 跨实例广播 / trace_id / RabbitMQ 降级内存队列 / LLM 降级 / 30min 全局超时 / 审计追加写 / Qdrant user_id 隔离 |
| §6.3 可用性 | NFR18 partial + NFR19 partial | WS 降级 HTTP 轮询 / 错误提示 / 简单流程 |
| §6.4 安全性 | NFR20 | JWT+Redis 黑名单 / Worker 不验 JWT / mTLS / MCP 不外暴露 / 验证码 GETDEL / 管理员 bcrypt 抗时序 / 统一登录失败提示 |
| §6.5 图谱 API 并发控制 | NFR18 partial (FR18 KG 限流) | 100/min / 并发 10 / 超时 30s |
| §6.6 AI Agent 性能与可靠性 | NFR18 + NFR19 + NFR20 + NFR21 | 分层质量评估 / 重试可靠性 / 延迟 / 审计 / RAG / 会话 / LLM 可用性 / 分布式架构 / 管理端点 / 队列状态 |
| (分布式可观测性) | NFR21 | Jaeger v2 / Prometheus 拉取 / 告警通道 / 结构化 JSON 日志 |
| (部署) | NFR22 | Docker Compose / Worker 配置外部化 / health+ready / K8s 迁移 / proto CI 同步 / 镜像版本 |
| (脚本调用契约) | NFR23 | 软/硬超时 / JSON 结构 / 错误码 1:1 映射 / 未知字段拒绝（v4.1 新增） |
| (MCP 取消与重试幂等) | NFR24 | processed_messages 缓存命中 < 100ms / SSE 断线重连 message_id 重发 / cancel 端到端 < 200ms / MESSAGE_REPLAYED 区分（v4.1 新增） |
| (状态写并发控制) | NFR25 | tasks.version WHERE 子句 / ops_force 覆盖胜出 / audit_log 记录 / error_msg 终态填写（v4.1 新增） |
| (优雅关停) | NFR26 | SIGTERM→draining→PrepareShutdown→SSE shutdown→当前 step 完成→ack→断开 / 60s 超时 / 120s grace / uploading 状态特殊处理（v4.1 新增） |
| (Worker 心跳与故障检测) | NFR27 | 心跳 10s / 3 次未收到 30s 标记 dead / Worker dead→Master 写 failed / Agent dead→用户通知恢复（v4.1 新增） |
| (Agent 会话可靠性) | NFR28 | 恢复 < 2s / 旧版对话 100% 标记 / WS 断连 HTTP 补偿 / sticky 路由（v4.1 新增） |
| (任务超时与上传超时) | NFR29 | 全局 30min / uploading 1h / SIGTERM 5s→SIGKILL / 清理保留原始 h5ad/fasta（v4.1 新增） |
| (步骤幂等性与断点恢复) | NFR30 | 中间结果存在则跳过 / step_executions 写一行 / PG 不可用 YAML 兜底（v4.1 新增） |

**NFR 计数**：13 个 NFR（NFR18-NFR30），其中 **NFR23-NFR30（8 个）为 v4.1 从 AD-32~35 + AD-16a 衍生新增**——上一份报告（2026-07-01）仅识别 NFR18-NFR22（5 个），v4.1 新增 8 个细化 NFR。

### 2.4 Additional Requirements（约束/技术要求）

| 类别 | 内容 |
|------|------|
| 数据约束（§3.4） | 最大文件 1GB / 最大运行 1800s / 每用户 10 任务 / private 保留 7 天 |
| 用户输入参数（§3.2） | h5ad+fasta 文件 / organ / model_species / cluster_key / 任务标签 / 可见性 |
| 状态机（§4.3） | 12 状态：uploading/queued/init/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving/finished/failed/timeout/cancelled |
| 队列重建（§4.4） | PG 优先 → 孤儿检测 → YAML 兜底 → 合并入队 |
| MoSCoW 优先级（§3.1.10） | Must: Autopilot+Skill-Agent+审计+闭世界约束；Should: RAG+叙事；Could: embedding 增强；Won't: 三 Agent 拆分/回滚/跨用户记忆 |
| 技术选型（§8） | Go Master(Gin) / Python Agent(LangGraph) / Python Worker(MCP) / RabbitMQ 4.1+ / PG 16+ / Qdrant 1.8+ / Redis 7.4+ / OTel+Jaeger v2+Prometheus+Grafana / golang-migrate |

### 2.5 PRD Completeness Assessment

| 维度 | 评估 | 说明 |
|------|------|------|
| 功能覆盖完整性 | ✅ 完整 | 10 个功能模块（§3.1.1-3.1.10）全部有 FR 映射；分布式架构衍生 FR32-FR37 均可追溯到 PRD §3.1.10/§4.1/§6.6 |
| 非功能覆盖完整性 | ✅ 完整 | 6 个 NFR 维度覆盖性能/可靠性/安全性/可观测性/部署/契约 |
| 验收标准完整性 | ✅ 完整 | §7.1 功能验收 + §7.2 用户系统验收 + §7.3 Agent 验收 + §7.4 错误处理验收，每项均有可测条件 |
| MoSCoW 优先级 | ✅ 明确 | Must/Should/Could/Won't 四级清晰标注 |
| 技术选型对齐 | ✅ 对齐 | §8.2 技术栈与 ARCHITECTURE-SPINE v3.1 一致（Go Master / Python Agent+Worker / RabbitMQ / PG / Qdrant） |
| 状态机完整性 | ✅ 完整 | 12 状态含 uploading/cancelled，转换路径明确 |
| **PRD 版本新鲜度** | ⚠️ 注意 | PRD v5.0 最后更新 2026-07-01；epics-v2 v4.1 在 2026-07-02 重排，FR32-FR37/NFR23 为 epics 侧从 AD 衍生补充，**PRD 本身未显式列出 FR32-FR37 编号**——但内容在 PRD §3.1.10/§6.6 中有描述 |

**PRD 整体评估**：✅ 完整、清晰、可追溯。FR/NFR 编号虽由 epics-v2 侧建立（PRD 用模块化组织），但每个 FR/NFR 均可追溯到 PRD 具体章节，无悬空需求。

---

## Step 3: Epic Coverage Validation

### 3.1 Epic 概览（v4.1）

| Epic | 名称 | Track | Story 数 | 轮次 | FRs 覆盖声明 |
|------|------|-------|---------|------|-------------|
| 18 | 前端结果页重构 | A/B/C | 10 | 4 | FR23, UX-DR1~10, UX-DR14~20 |
| 19 | Go Master 服务核心 | A/B/C | 12 | 6 | FR18, FR25, FR26, FR29, FR31, FR34(M), FR35(M), FR36(M), FR37 |
| 20 | Proto/通信层与生命周期 | A/B/C | 7 | 4 | FR24, FR26 |
| 21 | Python Worker MCP Server | A/B/C | 7 | 5 | FR19, FR25, FR26, FR32(W), FR33(W) |
| 22 | Agent Service Skill-Agent | A/B/C | 8 | 6 | FR20, FR22, FR28, FR32(A), FR33(A), FR34(A), FR35(A), FR36(A) |
| 23 | 可观测性与部署 | A/B/C | 6 | 3 | FR27, FR30, FR31 |
| **合计** | | **18** | **50** | | |

### 3.2 FR Coverage Matrix（PRD FR → Epic Story 验证）

| FR | 描述 | PRD § | 声明覆盖 Epic | Story 级验证 | 状态 |
|----|------|-------|-------------|-------------|------|
| FR18 | Go Master 服务核心 | §3.1.1/2/3/7/8/9 | Epic 19 | 19.A1(Gin)/A2(JWT)/A3(验证码)/B3(调度)/C1(上传)/C3(WS)/C4(admin) | ✅ |
| FR19 | Python Worker MCP Server | §3.1.4/5 | Epic 21 | 21.A1(MCP+gRPC)/B1(script_runner)/B2(契约)/C1(PG只读)/C2(幂等)/C3(cancel) | ✅ |
| FR20 | Python Agent Service | §3.1.10 | Epic 22 | 22.A1(LangGraph)/B1(skill_loader)/B2(LiteLLM+QG)/B3(审计+RAG) | ✅ |
| FR21 | ~~Skill Scripts 拆分~~ | (废弃) | — | 已废弃（Worker 不内置 skill） | ✅ 废弃 |
| FR22 | Agent Autopilot 值守 | §3.1.10 | Epic 22 | 22.B2(分层QG+闭世界)+A2(NotifyUpload) | ✅ |
| FR23 | 前端 ReportPage 重构 | §3.1.6/§5.3 | Epic 18 | 18.A1/A2/A3/B1-B4/C1-C3 | ✅ |
| FR24 | 三通道通信模型 | §4.1 | Epic 20 | 20.A1(proto)/B1(RabbitMQ)/B2(mTLS) | ✅ |
| FR25 | PG 为运行时唯一真相 | §4.1/§6.6 | Epic 19, 21 | 19.B1(step_executions schema)/21.C1(Worker PG只读+YAML降级) | ✅ |
| FR26 | 状态机升级 | §4.3 | Epic 19, 20, 21 | 19.B3(scheduler)/C1(uploading)/20.A3(cancel+graceful)/21.B1(Worker cancel) | ✅ |
| FR27 | 可观测性三支柱 | §6.6 | Epic 23 | 23.A1(OTel+Jaeger)/B1(Prom+Grafana)/A2(Alertmanager) | ✅ |
| FR28 | Agent 对话交互 | §3.1.10/§5.3 | Epic 22 | 22.C2(UI集成+双向联动+简报) | ✅ |
| FR29 | Schema 迁移管理 | §8.2 | Epic 19 | 19.B1(golang-migrate 独占执行) | ✅ |
| FR30 | Docker Compose 部署 | §8.2 | Epic 23 | 23.B2(prod+dev compose) | ✅ |
| FR31 | 管理员端点 | §3.1.8/§6.6 | Epic 19, 23 | 19.C4(admin endpoints+audit)/23.C2(cleanup endpoint) | ✅ |
| FR32 | 脚本调用契约统一 | AD-32 | Epic 21(W)+22(A) | 21.B2(Worker 共契约)+22.A2/C3(Agent 调用) | ✅ |
| FR33 | MCP 重试幂等/取消 | AD-33 | Epic 22(A)+21(W) | 21.C2(processed_messages)+21.C3(/mcp/cancel)+22.C3(Agent 重连) | ✅ |
| FR34 | uploading→queued 通知 | AD-34 | Epic 19(M)+22(A) | 19.C2(Master gRPC NotifyUploadComplete)+22.A2(Agent 接收写 queued) | ✅ |
| FR35 | tasks.status 双写互斥 | AD-35 | Epic 19(M)+22(A) | 19.B5(Master ops_force 写)+22.A2(Agent 业务写 version 校验) | ✅ |
| FR36 | Agent 会话路由与生命周期 | AD-16a | Epic 19(M)+22(A) | 19.B1(agent_sessions 表 schema)+22.C1(Master 路由逻辑+Agent 空闲释放) | ✅ |
| FR37 | 队列状态 API | §3.1.3/§6.6 | Epic 19 | 19.B4(/api/queue/status 聚合) | ✅ |

### 3.3 NFR Coverage Matrix

| NFR | 描述 | 声明覆盖 Epic | Story 级验证 | 状态 |
|-----|------|-------------|-------------|------|
| NFR18 | 性能 | Epic 18, 22, 23 | 18.C2(mock流式)/22.B2(LLM)/23.B1(指标) | ✅ |
| NFR19 | 可靠性 | Epic 19, 21 | 19.B5(双写)/21.C1(PG只读)/21.C2(幂等) | ✅ |
| NFR20 | 安全性 | Epic 19, 23 | 19.A2(JWT)/20.B2(mTLS)/23.B2(密钥) | ✅ |
| NFR21 | 可观测性 | Epic 23 | 23.A1(OTel)/B1(Prom)/A2(Alert) | ✅ |
| NFR22 | 部署 | Epic 23 | 23.B2(Docker)/C1(CI) | ✅ |
| NFR23 | 脚本调用契约 | Epic 21, 22 | 21.B2(契约)/22.C3(Agent 调用) | ✅ |
| NFR24 | MCP 取消与重试幂等 | Epic 21, 22 | 21.C2/C3+22.C3 | ✅ |
| NFR25 | 状态写并发控制 | Epic 19, 22 | 19.B5+22.A2 | ✅ |
| NFR26 | 优雅关停 | Epic 19, 21, 22 | 20.A3(取消+graceful)/21.A2(SSE shutdown)/22.C3 | ✅ |
| NFR27 | Worker 心跳与故障检测 | Epic 19, 21, 22 | 20.A2(注册+心跳+死检测) | ✅ |
| NFR28 | Agent 会话可靠性 | Epic 22, 19 | 22.C1(三阶段恢复) | ✅ |
| NFR29 | 任务超时与上传超时 | Epic 19, 21 | 19(全局超时扫描)/21.C1(uploading 超时清理) | ✅ |
| NFR30 | 步骤幂等性与断点恢复 | Epic 21, 22 | 21.C1(PG恢复+YAML兜底)/22.B3(step_executions) | ✅ |

### 3.4 UX-DR Coverage Matrix（23 项）

| UX-DR | 描述 | 覆盖 Epic | Story | 状态 |
|-------|------|---------|-------|------|
| UX-DR1~10 | ReportPage 设计需求 | Epic 18 | 18.A1/A2/A3/B1-B4/C1-C3 | ✅ 全覆盖 |
| UX-DR11 | 落地页 | Epic 18 | (v1 已实现，Epic 18 不涉及) | ✅ v1 |
| UX-DR12 | Lab Dashboard 三栏 | Epic 18 | (v1 已实现) | ✅ v1 |
| UX-DR13 | TaskForm | Epic 18 | (v1 已实现) | ✅ v1 |
| UX-DR14 | ReportPage 长页面 | Epic 18 | 18.A2 | ✅ |
| UX-DR15 | ReportHeader | Epic 18 | 18.B2 | ✅ |
| UX-DR16 | Section 组件 | Epic 18 | 18.A2/A3/B3/B4 | ✅ |
| UX-DR17 | 矢量导出 | Epic 18 | 18.B2 | ✅ |
| UX-DR18 | CurtainDrawer | Epic 18(UI)+22(协议) | 18.C1/22.C2 | ✅ |
| UX-DR19 | 双向联动 | Epic 18(store)+22(Agent) | 18.A3/22.C2 | ✅ |
| UX-DR20 | UmapCanvas 改造 | Epic 18 | 18.B1 | ✅ |
| UX-DR21 | TaskDetail | Epic 18+19 | (v1+19.API) | ✅ |
| UX-DR22 | LoginModal | Epic 18+19 | (v1+19.A2/A3) | ✅ |
| UX-DR23 | AdminPage | Epic 18+19 | 18(占位)+19.C4 | ✅ |

### 3.5 Missing Coverage

**无缺失覆盖。** 所有 19 个 active FR（FR21 废弃）、13 个 NFR、23 个 UX-DR 均有 story 级覆盖。

### 3.6 发现的轻微归因问题（非阻塞）

| # | 问题 | 严重度 | 说明 |
|---|------|--------|------|
| M1 | Epic 19 "FRs 覆盖" 声称 FR36(Master)，但 Master 侧路由逻辑实际在 22.C1 实现 | 🟡 低 | 19.B1 仅建 `agent_sessions` 表 schema；路由逻辑（`master/internal/session_router/`）在 22.C1。覆盖完整，仅 Epic 19 的 FRs 覆盖标签略有误导。建议 Epic 19 FRs 覆盖改为 "FR36(schema only)" |

### 3.7 Coverage Statistics

| 指标 | 计数 |
|------|------|
| Total active FRs (PRD + AD 衍生) | 19 |
| FRs covered in epics | 19 |
| FR coverage percentage | **100%** |
| Total NFRs | 13 |
| NFRs covered in epics | 13 |
| NFR coverage percentage | **100%** |
| Total UX-DRs | 23 |
| UX-DRs covered | 23 |
| UX-DR coverage percentage | **100%** |
| Deprecated FRs | 1 (FR21) |
| Missing FRs | **0** |
| Missing NFRs | **0** |

---

## Step 4: UX Alignment

### 4.1 UX Document Status

**Found** — 2 份 UX 文档：

| 文档 | 大小 | 角色 | Epic 18 设计源 |
|------|------|------|---------------|
| `ux-design-specification.md` | 77KB / 1472 行 | 整体 UX 规范（§1-§5 全页面） | 整体规范 |
| `ux-designs/.../UI-REDESIGN.md` | 29KB / 844 行 | Epic 18 ReportPage 详细设计 | ✅ 权威设计源 |

### 4.2 UX ↔ PRD Alignment

| UX-DR | PRD § | 对齐状态 | 说明 |
|-------|-------|---------|------|
| UX-DR1 (Pinia Store) | §5.3 "Pinia store (useReportStore)" | ✅ | 一致 |
| UX-DR2 (ReportPage 网格) | §5.3 "四行网格 50:50" | ✅ | 一致 |
| UX-DR3 (FloatingPanel 拆散) | §5.3 "FloatingPanel 拆散" | ✅ | 一致 |
| UX-DR4 (ReportHeader) | §5.3 ReportHeader 规格 | ✅ | 一致 |
| UX-DR5 (CandidateList) | §5.3 CandidateList 双列 | ✅ | 一致 |
| UX-DR6 (CurtainDrawer) | §5.3 CurtainDrawer 规格 | ✅ | 一致 |
| UX-DR7 (UmapCanvas 改造) | §5.3 UmapCanvas 改造 | ✅ | 一致 |
| UX-DR8 (矢量导出) | §5.3 矢量导出机制 | ✅ | 一致 |
| UX-DR9 (跨 Section 联动) | §5.3 跨组件交互 9 种映射 | ✅ | 一致 |
| UX-DR10 (删除旧组件) | §5.3 "ResultPage → ReportPage" | ✅ | 一致 |
| UX-DR11 (落地页) | §5.0 | ✅ | v1 已实现 |
| UX-DR12 (Lab Dashboard) | §5.1 | ✅ | v1 已实现 |
| UX-DR13 (TaskForm) | §5.2 | ✅ | v1 已实现 |
| UX-DR14-20 (ReportPage 细节) | §5.3 | ✅ | 全部一致 |
| UX-DR21 (TaskDetail) | §5.4 | ✅ | v1 已实现 |
| UX-DR22 (LoginModal) | §5.5 | ✅ | v1 已实现 |
| UX-DR23 (AdminPage) | §5.6 | ✅ | v1 占位 + v2 完整 |

**UX ↔ PRD 对齐**：✅ 23/23 UX-DR 全部可追溯到 PRD §5，无悬空 UX 需求。

### 4.3 UX ↔ Architecture Alignment

| 检查项 | UX 要求 | Architecture Spine 支持 | 状态 |
|--------|---------|------------------------|------|
| Pinia Store | UX-DR1: main.js 新增 createPinia() | SPINE line 878: "PRD 硬约束：仅 ReportPage 使用 Pinia，新组件继续禁用" | ✅ 已文档化例外 |
| CurtainDrawer 流式 | UX-DR18: mock 流式 (Epic 18) → 真实流式 (Epic 22) | SPINE line 68/177: Agent gRPC Stream → Master → WS → 前端 | ✅ 分阶段对齐 |
| 双向联动协议 | UX-DR19: <<cluster:N>> 标记 → WS cluster_highlight | SPINE line 205: 完整协议文档 | ✅ 一致 |
| WebSocket 降级 | UX-DR18: WS 断连降级 | SPINE line 487: 3 次失败降级 HTTP 轮询 5s | ✅ 一致 |
| UmapCanvas 💡徽标 | UX-DR20: 接口预留，数据源 Epic 22 | 18.B1 预留 highlightClusterId prop | ✅ 分阶段对齐 |
| 矢量导出 | UX-DR8/17: SVG/PDF 客户端导出 | 纯前端，无架构依赖 | ✅ 一致 |
| ReportHeader 导出下拉 | UX-DR15: SVG/PDF 导出菜单 | 纯前端 | ✅ 一致 |

### 4.4 已知张力点（已文档化，非阻塞）

| # | 张力点 | 文档化位置 | 评估 |
|---|--------|-----------|------|
| T1 | **Pinia enablement 打破 AGENTS.md "no Pinia" 约束** | ARCHITECTURE-SPINE line 878 显式记录"仅 ReportPage 使用 Pinia，新组件继续禁用" | ✅ Architecture 已文档化为 deliberate exception。**但 AGENTS.md / project-context.md 仍说 "createPinia() is never called"**——Epic 18 完成后需更新此约束文档（见建议 R1） |
| T2 | CurtainDrawer mock 流式 (Epic 18 M1) vs 真实 Agent 流式 (Epic 22 M4) | 18.C2 AC 明确 "mock 流式"，22.C2 AC 明确 "真实 Agent 集成" | ✅ 分阶段交付设计合理——M1 论文配图无需后端 Agent |

### 4.5 Alignment Issues

**无阻塞性对齐问题。** UX ↔ PRD ↔ Architecture 三方对齐良好。

### 4.6 Warnings

| # | 警告 | 严重度 | 建议 |
|---|------|--------|------|
| W1 | AGENTS.md / project-context.md 的 "No Pinia stores" 约束在 Epic 18 后将过时 | 🟡 低 | Epic 18 完成后更新 AGENTS.md，改为"仅 ReportPage 使用 Pinia，其余组件禁用" |

---

## Step 5: Epic Quality Review

### 5.1 Epic 结构验证

#### A. User Value Focus Check

| Epic | 标题 | 用户价值 | 评估 |
|------|------|---------|------|
| 18 | 前端结果页重构（论文配图就绪） | ✅ 用户可生成论文级配图 | 用户价值明确 |
| 19 | Go Master 服务核心 | ⚠️ 技术里程碑 | 分布式架构升级的必要基础设施；用户价值在 M2 里程碑交付（用户经 Go Master 提交任务）。**技术 epic 但在架构升级上下文中可接受** |
| 20 | Proto/通信层与生命周期 | ⚠️ 技术里程碑 | 三通道通信基础设施；用户价值间接（启用分布式任务执行） |
| 21 | Python Worker MCP Server | ⚠️ 技术里程碑 | 通用 script 执行器；用户价值间接（启用任务执行） |
| 22 | Agent Service Skill-Agent | ⚠️ 技术里程碑 | Agent Autopilot + 对话；用户价值在 M4 交付 |
| 23 | 可观测性与部署基础设施 | ⚠️ 技术里程碑 | 生产就绪基础设施；用户价值在 M5 交付 |

**评估**：Epic 19-23 均为技术里程碑 epic，但在"分布式架构升级路径"上下文中这是预期且必要的——每个 epic 在对应里程碑（M2-M5）交付用户价值。Epic 18 是唯一纯用户价值 epic（M1 论文配图）。**非违规，但需注意技术 epic 的 story 内部仍需有可验证的交付物。**

#### B. Epic Independence Validation

| Epic | 独立性 | 依赖 | 评估 |
|------|--------|------|------|
| 18 | ✅ 完全独立 | 无（"不修改后端 API 契约"） | 可独立交付 M1 |
| 19 | ✅ 独立 | 无前置 epic | 可独立交付 M2（但 FR34/35 的 Agent 侧在 Epic 22） |
| 20 | ✅ 依赖 19.A1 | Go 骨架（proto 代码生成目标） | 文档化依赖 |
| 21 | ✅ 依赖 20.A1 | proto 定义 | 文档化依赖 |
| 22 | ✅ 依赖 21.A1 + 21.B2 + 19.C2 | MCP Server + 契约 + NotifyUpload | 文档化依赖 |
| 23 | ✅ 依赖 19+21+22 | 各服务就绪 | 文档化依赖 |

**评估**：✅ 无循环依赖，无逆向依赖（Epic N 不依赖 Epic N+1）。跨 epic 依赖均在"基础前置"字段显式标注。

### 5.2 Story Quality Assessment

#### A. Story Sizing & BDD AC Quality

| 维度 | 评估 | 说明 |
|------|------|------|
| BDD 格式 | ✅ 全部 50 stories 使用 Given/When/Then + And | 格式一致 |
| 可测试性 | ✅ 每个 AC 有具体验证条件 | 含文件路径、单元测试用例数、集成测试场景 |
| 文件路径 | ✅ 全部指向真实代码库路径 | 如 `frontend/src/stores/report.js`、`master/internal/migrate/` |
| 独立完成性 | ✅ 无 story 需要未来 story 才能完成 | 每个 story 的 AC 自包含 |

#### B. Dependency Analysis（Within-Epic）

全 50 stories 的"基础前置"字段检查：

| Epic | Story 数 | 无前置 | 有前置 | 前向依赖 | 评估 |
|------|---------|--------|--------|---------|------|
| 18 | 10 | 4 (A1/B1/C1/C3) | 6 | 0 | ✅ |
| 19 | 12 | 3 (A1/B1/C3) | 9 | 0 | ✅ |
| 20 | 7 | 2 (A1/C2) | 5 | 0 | ✅ |
| 21 | 7 | 0 | 7 | 0 | ✅ |
| 22 | 8 | 0 | 8 | 0 | ✅ |
| 23 | 6 | 2 (B1/C1) | 4 | 0 | ✅ |

**✅ 零前向依赖。** 所有"基础前置"引用均指向同 epic 内更早的 story 或跨 epic 已文档化的依赖。

### 5.3 发现的质量问题

#### 🔴 Critical Violations

无。

#### 🟠 Major Issues

| # | 问题 | 位置 | 说明 | 修复建议 |
|---|------|------|------|---------|
| Q1 | **admin_actions 表重复创建** | 19.B1 (L1101) + 19.B2 (L1138) | 19.B1 初始 schema 已含 `admin_actions` 表；19.B2 又创建 `deploy/migrations/...add_admin_actions.sql`。迁移执行时会因表已存在而失败 | **方案 A**：从 19.B1 初始 schema 移除 `admin_actions`，仅在 19.B2 创建<br>**方案 B**：19.B2 改为 ALTER TABLE ADD COLUMN trace_id（如果 19.B1 已建基本列） |
| Q2 | **陈旧 v4.0 track 引用未更新** | 19.B2 (L1122, L1129) + 20.C2 (L1689) | v4.1 重编号后，prose 中仍残留 v4.0 的 D/E track 引用：<br>- L1122: "C1/D1/E2/C3 story" → 应为 "B3/C1/C4/B5"<br>- L1129: "C1 需要 worker_registry、D1 需要 upload_chunks、E2 需要 admin_actions、C3 需要 tasks.version" → 应为 "B3 需要 worker_registry、C1 需要 upload_chunks、C4 需要 admin_actions、B5 需要 tasks.version"<br>- L1689: "A1/B1/C1/C2/D1/D2 的 story" → 应为 "A1/A2/A3/B1/B2/C1/C2" | 全文替换陈旧 track 字母引用为 v4.1 对应 ID |

#### 🟡 Minor Concerns

| # | 问题 | 说明 |
|---|------|------|
| Q3 | Epic 19 "FRs 覆盖"标签 FR36(Master) 略有误导 | 19.B1 仅建 `agent_sessions` 表 schema；路由逻辑在 22.C1。覆盖完整，仅标签精度问题（同 M1） |
| Q4 | 22.B2 story 偏大 | "LiteLLM 多模型代理 + 分层质量评估 + 闭世界约束"组合了 3 个子主题。但三者紧密耦合（LLM 调用→QG 评估→闭世界约束），拆分反而增加接口开销。可接受 |
| Q5 | 19.B3 story 偏大 | "任务调度器 + Worker 选优 + RabbitMQ Producer"组合了 3 个子主题。但调度器+选优+ producer 是同一流程的三个步骤。可接受 |

### 5.4 Best Practices Compliance Checklist

| 检查项 | Epic 18 | Epic 19 | Epic 20 | Epic 21 | Epic 22 | Epic 23 |
|--------|---------|---------|---------|---------|---------|---------|
| Epic 交付用户价值 | ✅ | ⚠️技术 | ⚠️技术 | ⚠️技术 | ⚠️技术 | ⚠️技术 |
| Epic 可独立运作 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Story 大小合理 | ✅ | ✅ | ✅ | ⚠️Q5 | ⚠️Q4 | ✅ |
| 无前向依赖 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| DB 表按需创建 | ✅ | 🟠Q1 | ✅ | ✅ | ✅ | ✅ |
| AC 清晰可测 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| FR 可追溯 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| v4.1 track 引用一致 | ✅ | 🟠Q2 | 🟠Q2 | ✅ | ✅ | ✅ |

### 5.5 Quality Assessment Summary

| 严重度 | 计数 | 阻塞实施？ |
|--------|------|-----------|
| 🔴 Critical | 0 | — |
| 🟠 Major | 2 (Q1, Q2) | **是——需在 Epic 19/20 实施前修复** |
| 🟡 Minor | 3 (Q3, Q4, Q5) | 否 |

**结论**：2 个 Major 问题（Q1 重复表创建、Q2 陈旧 track 引用）需在 Epic 19/20 story 创建阶段修复，但不阻塞整体就绪性——修复量小（< 10 行编辑），且不影响 story 内容/AC/覆盖完整性。

---

## Step 6: Final Assessment

### 6.1 Overall Readiness Status

# ✅ **READY**（需 2 处 spec 微修后可全面推进）

v4.1 三人并行重排后的 Epic 18-23 **满足后续实施推进要求**。FR/NFR/UX-DR 覆盖率 100%，无前向依赖，AC 质量高。2 个 Major 问题为 spec 层面笔误（非设计缺陷），修复量 < 10 行，不阻塞 Epic 18（P0）立即启动。

### 6.2 Findings Summary

| 类别 | 计数 | 详情 |
|------|------|------|
| 🔴 Critical | 0 | — |
| 🟠 Major | 2 | Q1: admin_actions 表重复创建（19.B1+19.B2）；Q2: 陈旧 v4.0 track 引用（19.B2 L1122/1129、20.C2 L1689） |
| 🟡 Minor | 4 | M1: FR36 归因标签；Q3: 同 M1；Q4: 22.B2 story 偏大；Q5: 19.B3 story 偏大 |
| ⚠️ Warning | 1 | W1: AGENTS.md "no Pinia" 约束在 Epic 18 后需更新 |
| ℹ️ Tension | 1 | T1: Pinia enablement（已在 Architecture Spine 文档化） |

### 6.3 Coverage Statistics

| 维度 | 总数 | 覆盖 | 覆盖率 |
|------|------|------|--------|
| Active FR | 19 | 19 | **100%** |
| Deprecated FR | 1 (FR21) | — | — |
| NFR | 13 | 13 | **100%** |
| UX-DR | 23 | 23 | **100%** |
| Stories | 50 | 50 | 全部有 BDD AC |
| 前向依赖 | 0 | — | ✅ 零违规 |

### 6.4 Critical Issues Requiring Immediate Action

无 Critical 问题。以下 2 个 Major 问题需在对应 Epic 实施前修复：

#### Q1: admin_actions 表重复创建（阻塞 Epic 19 实施）

- **位置**：19.B1 (L1101) 初始 schema 含 `admin_actions` + 19.B2 (L1138) 增量迁移又创建 `admin_actions`
- **影响**：迁移执行时表已存在，migration 失败
- **修复**（二选一）：
  - **方案 A（推荐）**：从 19.B1 L1101 的初始 schema 列表中移除 `admin_actions`，仅在 19.B2 创建
  - **方案 B**：19.B2 改为 `ALTER TABLE admin_actions ADD COLUMN trace_id varchar`
- **修复量**：1-3 行

#### Q2: 陈旧 v4.0 track 引用（影响 Epic 19/20 story 可读性）

- **位置**：
  - L1122: "C1/D1/E2/C3 story" → 应为 "B3/C1/C4/B5"
  - L1129: "C1 需要 worker_registry、D1 需要 upload_chunks、E2 需要 admin_actions、C3 需要 tasks.version" → 应为 "B3 需要 worker_registry、C1 需要 upload_chunks、C4 需要 admin_actions、B5 需要 tasks.version"
  - L1689: "A1/B1/C1/C2/D1/D2 的 story" → 应为 "A1/A2/A3/B1/B2/C1/C2"
- **修复量**：3 行 prose 替换

### 6.5 Recommended Next Steps

| 优先级 | 行动 | 时机 |
|--------|------|------|
| **P0** | **修复 Q1 + Q2**（< 10 行编辑） | Epic 19/20 story 创建前 |
| P0 | **Epic 18 立即启动**（无阻塞问题，P0 论文配图） | 即刻——3 人 × 4 轮，约 3 周 |
| P1 | Epic 19 启动（修复 Q1/Q2 后） | Epic 18 收尾时重叠 1 周 |
| P1 | 跨 Epic 调度按 W1-W20 表执行 | 3 人团队，约 20 周 |
| P2 | Epic 18 完成后更新 AGENTS.md Pinia 约束（W1） | M1 里程碑后 |
| P2 | 若团队可扩至 6 人，Epic 21/22 并行启动可缩至 14 周 | 资源允许时 |

### 6.6 Implementation Readiness by Epic

| Epic | 就绪状态 | 阻塞项 | 可启动？ |
|------|---------|--------|---------|
| 18 (前端重构) | ✅ READY | 无 | **即刻** |
| 19 (Go Master) | ✅ READY (修 Q1/Q2 后) | Q1, Q2 | 修复后即刻 |
| 20 (通信层) | ✅ READY (修 Q2 后) | Q2 (L1689) | 修复后即刻 |
| 21 (Worker) | ✅ READY | 无 | Epic 20.A1 后 |
| 22 (Agent) | ✅ READY | 无 | Epic 21.A1 后 |
| 23 (可观测+部署) | ✅ READY | 无 | Epic 19+21+22 后 |

### 6.7 Final Note

本次评估覆盖 v4.1 三人并行重排后的 Epic 18-23（50 stories），识别 **2 个 Major 问题 + 4 个 Minor 关注 + 1 个 Warning**。所有问题均为 spec 层面（非设计缺陷），修复总量 < 15 行。FR/NFR/UX-DR 覆盖率 100%，零前向依赖，AC 全部 BDD 格式。

**与上一份报告（2026-07-01）对比**：上一份报告基于 36 stories（v4.0 前），结论 READY。v4.1 扩展至 50 stories + 8 个新 NFR（NFR23-NFR30）+ 6 个新 FR（FR32-FR37），本次评估确认扩展后仍满足就绪要求，新增 2 个 spec 笔误需修复。

**文档对齐结论**：PRD v5.0 ↔ Architecture Spine v3.1 ↔ epics-v2 v4.1 ↔ UI-REDESIGN 四方对齐良好，无矛盾设计决策。唯一文档滞后是 AGENTS.md 的 Pinia 约束（Epic 18 后需更新）。

---

**Assessment Date**: 2026-07-02
**Assessor**: PM (Implementation Readiness Workflow)
**Documents Assessed**: prd.md (v5.0) + ARCHITECTURE-SPINE.md (v3.1) + epics-v2-architecture-overhaul.md (v4.1) + UI-REDESIGN.md + ux-design-specification.md
**Report**: `_bmad-output/planning-artifacts/implementation-readiness-report-2026-07-02.md`

---

## Appendix: Post-Assessment Fix Log（2026-07-02）

评估完成后，用户确认修复以下 4 项问题。所有修复已通过一致性扫描验证。

| # | 问题 | 修复内容 | 验证 |
|---|------|---------|------|
| Q1 | admin_actions 表重复创建 | 19.B1 L1101 移除 `admin_actions`，仅保留在 19.B2 创建；19.B1 注明"业务增量表在 19.B2 增量迁移中创建" | ✅ admin_actions 创建点仅 19.B2 一处 |
| Q2 | 陈旧 v4.0 track 引用 | 19.B2 L1122: "C1/D1/E2/C3" → "B3/C1/C4/B5"；19.B2 L1129: 同步替换 story 归因；20.C2 L1689: "A1/B1/C1/C2/D1/D2" → "A1/A2/A3/B1/B2/C1/C2" | ✅ 全文扫描无残留 D/E track 引用 |
| M1/Q3 | Epic 19 FR36 归因标签 | L920: "FR36(Master)" → "FR36(schema only—路由逻辑在 22.C1)" | ✅ 标签精确反映 19.B1 仅建 schema、22.C1 实现路由 |
| W1 | AGENTS.md Pinia 约束 | AGENTS.md L29: "No Pinia stores" → "Pinia limited to ReportPage（createPinia() 仅用于 useReportStore，新组件禁用 Pinia）" | ✅ 与 Architecture Spine L878 一致 |

### 修复后状态

- **Major Issues**: 0（Q1/Q2 已修复）
- **Minor Issues**: 2（Q4 22.B2 story 偏大、Q5 19.B3 story 偏大——均评估为"可接受"，无需修复）
- **Warnings**: 0（W1 已修复；project-context.md 建议在 Epic 18 实施后用 `bmad-generate-project-context` 重新生成）
- **所有 6 Epic 即刻可启动**（Epic 18 无依赖；Epic 19-23 按依赖图推进）

### 一致性校验结果

- 50 stories，0 重复 ID，0 个 D/E track ID
- admin_actions 创建点仅 19.B2 一处
- 0 个残留陈旧 D/E track 引用
- All Story refs valid（FR Coverage Map 无悬空引用）
- AGENTS.md Pinia 约束与 Architecture Spine 一致
