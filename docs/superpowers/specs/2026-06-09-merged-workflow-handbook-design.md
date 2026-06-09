# Design: BMAD × Superpowers 合并工作流手册

**Date:** 2026-06-09
**Status:** Pending user review
**Source doc:** `BMAD-速通手册.md` (898 lines, v1.0)
**Target deliverable:** `BMAD-Superpowers-合并工作流手册.md` (project root, parallel to source)
**Next step:** writing-plans (after user approves this spec)

## Purpose

为已使用 BMAD 流程的团队写一份通用合并手册，回答"BMAD 流程中**哪些纪律层挂 Superpowers**"的问题。手册是**通用**的（不绑定特定项目），但**读者已懂 BMAD**（不重述 BMAD 基础）。

## Approach (1 line)

**分层职责**：BMAD 管流程推进 + 文档/模板产出；Superpowers 管工程纪律（计划执行 / TDD / 调试 / 审查 / 完成前自验）。两者不替代，按"BMAD 决定何时，Superpowers 决定怎么做"错峰接力。

## 关键原则（手册的"宪法"）

| # | 原则 | 含义 |
|---|------|------|
| P1 | 分层职责 | BMAD = 流程/文档；Superpowers = 纪律 |
| P2 | 错峰接力 | BMAD 决定何时挂 Superpowers；不互相替代 |
| P3 | 重叠处主管明确 | 重叠点（如头脑风暴/调试/审查）必须二选一并写明主管 |
| P4 | 手册通用化 | 不绑定项目；不写项目特定技术栈 / retro 案例 |
| P5 | 重在第 4 阶段 | 5 阶段中"实施"层 Superpowers 密度最高 |

## 层映射（手册第 1 章核心表）

| 关注层 | 主管 | 代表工具 | 执行机制 |
|--------|------|---------|---------|
| 流程推进 | BMAD | SP/CS/VS/ER | SOP 顺序 |
| 文档/模板产出 | BMAD | PRD/CA/CU/CE | 模板强制 |
| 需求风险定级 + NFR 标准 | BMAD | TD | 模板强制 |
| 验收测试设计（**故事级**红阶段） | BMAD | `bmad-testarch-atdd` (AT) | 工作流顺序：AT 在 DS 之前 |
| 单元 TDD 红绿（**函数级**红绿循环） | **Superpowers** | `test-driven-development` | **Skill 硬门：未红不许写实现** |
| 计划与任务拆解 | **Superpowers** | `writing-plans` | Skill 顺序（先计划后执行） |
| 计划执行追踪 | **Superpowers** | `executing-plans` | Skill 顺序 |
| 系统化调试 | **Superpowers** | `systematic-debugging` | **Skill 硬门：先复现再修根因** |
| 完成前自验 | **Superpowers** | `verification-before-completion` | Skill 硬门：必跑实测 |
| 代码审查（怎么发/接） | **Superpowers** | `requesting-code-review` / `receiving-code-review` | Skill 顺序 |
| 代码审查（什么时间审、审什么） | BMAD | CR 菜单码 | 工作流顺序 |
| 验收/收尾 | BMAD | CR/TR/ER/CC | 评审门禁 |
| 头脑风暴 | **Superpowers** | `superpowers:brainstorming` | Skill 硬门：先收敛再发散 |
| 多人并行调研/分析 | **Superpowers** | `dispatching-parallel-agents` / `subagent-driven-development` | Skill 顺序 |
| 分支收尾 | **Superpowers** | `finishing-a-development-branch` | Skill 顺序 |
| git worktree 隔离 | **Superpowers** | `using-git-worktrees` | 工具约定 |

## 重叠点的最终裁决（手册第 4 章决策树）

| 场景 | BMAD 旧选项 | Superpowers 新选项 | 结论 |
|------|------------|------------------|------|
| 头脑风暴 | `bmad-brainstorming` | `superpowers:brainstorming` | **用 Superpowers** |
| Bug 调查 | `bmad-investigate` (IN) | `superpowers:systematic-debugging` | **用 Superpowers** |
| 单元 TDD | 无 | `superpowers:test-driven-development` | **用 Superpowers**（BMAD 缺） |
| 计划编写 | 无 | `superpowers:writing-plans` | **用 Superpowers**（BMAD 缺） |
| 审查行为 | `bmad-code-review` (CR) | `requesting-code-review` / `receiving-code-review` | **分拆**：CR 调度，Superpowers 行为 |

## 5 阶段对接（手册第 2 章）

### 阶段 0：学习

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 测试方法论 | BMAD | `bmad-teach-me-testing` (TMT) 7 节课 |
| Superpowers 元方法 | **Superpowers** | `superpowers:using-superpowers` |

### 阶段 1：分析

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 头脑风暴 | **Superpowers** | `superpowers:brainstorming`（替代 BMAD 同名命令） |
| 市场/领域/技术调研 | BMAD | `bmad-market-research` / `bmad-domain-research` / `bmad-technical-research` |
| 产品定位/PRFAQ/简报 | BMAD | `bmad-product-brief` / `bmad-prfaq` |
| 多角度并行调研 | **Superpowers** | `dispatching-parallel-agents` |

### 阶段 2：规划

| 关注点 | 主管 | 工具 |
|--------|------|------|
| PRD 撰写与编辑 | BMAD | `bmad-prd` / `bmad-create-prd` / `bmad-edit-prd` / `bmad-validate-prd` |
| UX 设计 | BMAD | `bmad-create-ux-design` / `bmad-ux` |
| 文档压缩/索引/切分 | BMAD | `bmad-distillator` / `bmad-index-docs` / `bmad-shard-doc` |
| 对抗式审视（可选） | BMAD | `bmad-review-adversarial-general` / `bmad-review-edge-case-hunter` |

### 阶段 3：方案

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 技术架构 | BMAD | `bmad-create-architecture` (CA) |
| 拆分故事 | BMAD | `bmad-create-epics-and-stories` (CE) |
| 测试设计（风险定级） | BMAD | `bmad-testarch-test-design` (TD) |
| 测试框架 | BMAD | `bmad-testarch-framework` (TF) |
| CI 流水线 | BMAD | `bmad-testarch-ci` (CI_S) |
| 就绪检查 | BMAD | `bmad-check-implementation-readiness` (IR) |
| 文档化（如需要） | BMAD | `bmad-document-project` / `bmad-generate-project-context` |

### 阶段 4：实施（混合最深处）

| BMAD 步骤 | Superpowers 纪律挂钩 | 挂钩方式 |
|----------|---------------------|---------|
| **SP** Sprint 规划 | — | BMAD 决定做哪些 story |
| **CS/VS** 创建/验证 story | `writing-plans` | **CS 之后强制**：把 story 细化成可执行 plan 文件 |
| **AT** ATDD 验收测试（红） | `test-driven-development` | **AT 期间**：TDD 纪律教"如何写会失败的测试" |
| **DS** 开发实现 | `test-driven-development` + `verification-before-completion` | **DS 期间**：每个函数先红后绿；**DS 结束前**：自验 |
| **TA** 扩展自动化 | — | BMAD 继续 |
| **QA** E2E 生成 | — | BMAD 继续 |
| **RV/NR** 评审 | — | BMAD 继续 |
| **TR** 门禁 | — | BMAD 继续 |
| **CR** 调度审查 | `requesting-code-review` | 发起方用 skill |
| 被审者 | `receiving-code-review` | 接收方用 skill |
| 任何时机调试 | `systematic-debugging` | **替代** `bmad-investigate` |
| 分支收尾 | `finishing-a-development-branch` | 每次合入前 |
| 大型 story 多 agent | `subagent-driven-development` / `dispatching-parallel-agents` | 视情况 |
| 工作树隔离 | `using-git-worktrees` | 大改动前 |

## 纪律挂钩的硬性要求（手册第 3 章）

| # | 要求 | 主管 | 触发点 |
|---|------|------|--------|
| R1 | 每个 story 必须先有 plan 文件再开始 DS | `writing-plans` | CS 之后 |
| R2 | 每个函数必须红绿循环 | `test-driven-development` | 写实现时 |
| R3 | 每个 story 完成前必须自验 | `verification-before-completion` | DS 提交前 |
| R4 | 每个 PR/合入前必走 CR | `requesting-code-review` | 提交前 |
| R5 | 被审者必走接收流程 | `receiving-code-review` | 收到审查意见时 |

## 文档元信息

| 项 | 值 |
|----|----|
| 文件名 | `BMAD-Superpowers-合并工作流手册.md` |
| 位置 | 项目根目录（与 `BMAD-速通手册.md` 平级） |
| 受众 | 已懂 BMAD 的团队 |
| 篇幅 | 500-800 行（短于速通手册 898 行） |
| 语言 | 中文 |
| 格式 | mermaid + 表格 + 代码块（与速通手册同款） |
| 颜色 | 🔴 必须 / 🟦 BMAD / 🟧 Superpowers / ⬜ 自动 / 🟩 随时可用 |
| 通用性 | 不绑定项目；不写项目特定技术栈 / retro / Epic 案例 |

## 手册 TOC（6 节）

```
0. 前言：本手册与 BMAD-速通手册.md 的关系
1. 整合原则 + 层映射表
2. 5 阶段对接（阶段 0-4）
3. 纪律挂钩的硬性要求（5 条）
4. 争议场景的决策树（重叠时怎么办）
5. 附录：BMAD 命令全分类 / Superpowers skill 全表 / 交叉对照表
```

## 验收标准

- [ ] 每个 BMAD 命令都标了"主管是谁"
- [ ] 每个 Superpowers skill 都标了"在哪个阶段挂"
- [ ] 5 个阶段的纪律挂钩表覆盖完整
- [ ] 至少含 1 张 mermaid 全流程图（建议放在第 2 章"5 阶段对接"末尾）
- [ ] 交叉引用速通手册 §位置 不空
- [ ] 任何新团队（不熟 BMAD 也可）能照着手册走完 1 个 story

## 已知未决（不在 v1 范围）

- 手册的维护协议（谁维护、什么频率更新）
- 文档版本号策略
- 是否同步到 Notion 等外部知识库

## 风险登记

| 风险 | 等级 | 缓解 |
|------|------|------|
| 速通手册更新时新手册不同步 | 中 | 验收时强制交叉引用 §位置 |
| 团队跳过纪律挂钩（"太麻烦"） | 中 | R1-R5 在手册中加粗 + 与 BMAD 门禁挂钩 |
| 新增 Superpowers skill 时手册过时 | 低 | 已知未决项中规划维护协议 |
| 手册内容偏离通用化原则 | 中 | 验收时审稿必查"是否含项目特定内容" |
