# BMAD-Superpowers 合并工作流手册 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 写一份 `BMAD-Superpowers-合并工作流手册.md`（项目根），通用、不绑定项目，让任何已用 BMAD 流程的团队能直接套用 Superpowers 纪律层。

**Architecture:** 单一 markdown 交付物，6 章 + 1 张 mermaid 全流程图，500-800 行。内容全部源自已批准的 spec（`docs/superpowers/specs/2026-06-09-merged-workflow-handbook-design.md`），不引入新决策。**测试**采用 grep 静态守卫（与项目既有 static-source-checks 风格一致）。

**Tech Stack:** Markdown + Mermaid + 中文。**TDD 模式：** 写内容 → 跑 grep 守卫验证 → commit。

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `BMAD-Superpowers-合并工作流手册.md` | **CREATE** | 6 章合并工作流手册 |
| `frontend/tests/docs/handbook-static-checks.test.js` | **CREATE** | grep 静态守卫：验证手册含必备章节 / 表格 / 引用 |

---

## 通用规则

- 每完成一个 task 立即 `git add` + `git commit`
- 章节编号严格按 spec TOC：0 前言 / 1 整合原则 / 2 5 阶段对接 / 3 纪律挂钩 / 4 争议决策 / 5 附录
- 中文标点用全角（与 `BMAD-速通手册.md` 同款）
- 颜色 emoji 沿用：🔴 / 🟦 / 🟧 / ⬜ / 🟩

---

### Task 1: 创建文件 + 第 0 章前言 + 第 1 章整合原则 + 层映射表

**Files:**
- Create: `BMAD-Superpowers-合并工作流手册.md`
- Create: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 1.1: 创建空文件 + 写入文件头**

在项目根 `D:\data\university\BGI\researchgroup\mission\web4xener\` 下创建 `BMAD-Superpowers-合并工作流手册.md`，写入以下内容：

```markdown
# BMAD × Superpowers 合并工作流手册

> **适用对象：** 已使用 BMAD 流程、希望叠加 Superpowers 纪律层的团队
> **目标：** 回答"BMAD 流程中**哪些纪律层挂 Superpowers**"的问题
> **与 `BMAD-速通手册.md` 的关系：** 速通手册讲 BMAD 是什么、怎么走；本手册讲 Superpowers 怎么补

---

## 0. 前言：本手册与 BMAD-速通手册.md 的关系

| 维度 | BMAD-速通手册.md | 本手册 |
|------|------------------|--------|
| 范围 | BMAD 全流程（5 阶段 + 48 命令） | BMAD × Superpowers 交叉点 |
| 受众 | 团队新人（从零学 BMAD） | 现有团队（已懂 BMAD，加 Superpowers） |
| 主线 | BMAD 流程推进 | Superpowers 纪律挂钩 |
| 重叠内容 | — | 不重复；以交叉引用方式回到速通手册 |

阅读路径建议：先读 `BMAD-速通手册.md` 了解 BMAD 基础；本手册作为**附录/纪律层补充**。
```

- [ ] **Step 1.2: 追加第 1 章 — 整合原则（一句话）**

在文件末尾追加：

```markdown

## 1. 整合原则 + 层映射表

### 1.1 整合原则（一句话）

**BMAD 管流程推进 + 文档/模板产出；Superpowers 管工程纪律（计划执行 / TDD / 调试 / 审查 / 完成前自验）。两者不替代，按"BMAD 决定何时，Superpowers 决定怎么做"错峰接力。**

### 1.2 关键原则

| # | 原则 | 含义 |
|---|------|------|
| P1 | 分层职责 | BMAD = 流程/文档；Superpowers = 纪律 |
| P2 | 错峰接力 | BMAD 决定何时挂 Superpowers；不互相替代 |
| P3 | 重叠处主管明确 | 重叠点（头脑风暴/调试/审查）必须二选一并写明主管 |
| P4 | 手册通用化 | 不绑定项目；不写项目特定技术栈 / retro 案例 |
| P5 | 重在第 4 阶段 | 5 阶段中"实施"层 Superpowers 密度最高 |
```

- [ ] **Step 1.3: 追加第 1.3 节 — 层映射表**

在文件末尾追加：

```markdown

### 1.3 层映射表

| 关注层 | 主管 | 代表工具 | 执行机制 |
|--------|------|---------|---------|
| 流程推进 | BMAD | SP/CS/VS/ER | SOP 顺序 |
| 文档/模板产出 | BMAD | PRD/CA/CU/CE | 模板强制 |
| 需求风险定级 + NFR 标准 | BMAD | TD | 模板强制 |
| 验收测试设计（**故事级**红阶段） | BMAD | `bmad-testarch-atdd` (AT) | 工作流顺序：AT 在 DS 之前 |
| 单元 TDD 红绿（**函数级**红绿循环） | 🟧 Superpowers | `test-driven-development` | **Skill 硬门：未红不许写实现** |
| 计划与任务拆解 | 🟧 Superpowers | `writing-plans` | Skill 顺序（先计划后执行） |
| 计划执行追踪 | 🟧 Superpowers | `executing-plans` | Skill 顺序 |
| 系统化调试 | 🟧 Superpowers | `systematic-debugging` | **Skill 硬门：先复现再修根因** |
| 完成前自验 | 🟧 Superpowers | `verification-before-completion` | Skill 硬门：必跑实测 |
| 代码审查（怎么发/接） | 🟧 Superpowers | `requesting-code-review` / `receiving-code-review` | Skill 顺序 |
| 代码审查（什么时间审、审什么） | 🟦 BMAD | CR 菜单码 | 工作流顺序 |
| 验收/收尾 | 🟦 BMAD | CR/TR/ER/CC | 评审门禁 |
| 头脑风暴 | 🟧 Superpowers | `superpowers:brainstorming` | Skill 硬门：先收敛再发散 |
| 多人并行调研/分析 | 🟧 Superpowers | `dispatching-parallel-agents` / `subagent-driven-development` | Skill 顺序 |
| 分支收尾 | 🟧 Superpowers | `finishing-a-development-branch` | Skill 顺序 |
| git worktree 隔离 | 🟧 Superpowers | `using-git-worktrees` | 工具约定 |
```

- [ ] **Step 1.4: 创建 grep 静态守卫文件**

创建 `frontend/tests/docs/handbook-static-checks.test.js`：

```javascript
import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '../../..')
const HANDBOOK = resolve(ROOT, 'BMAD-Superpowers-合并工作流手册.md')

function readSrc(p) { return readFileSync(p, 'utf-8') }

describe('BMAD-Superpowers 合并工作流手册 — 静态守卫', () => {
  let src
  beforeAll(() => {
    expect(existsSync(HANDBOOK)).toBe(true)
    src = readSrc(HANDBOOK)
  })

  test('1.1 文件含前言、整合原则、层映射表三块', () => {
    expect(src).toMatch(/^## 0\. 前言/m)
    expect(src).toMatch(/^## 1\. 整合原则/m)
    expect(src).toMatch(/^### 1\.3 层映射表/m)
  })

  test('1.2 层映射表 16 行全覆盖', () => {
    const table = src.match(/^### 1\.3 层映射表[\s\S]*?\n\n/m)
    expect(table).toBeTruthy()
    const rows = table[0].split('\n').filter(l => l.startsWith('|') && !l.startsWith('|---') && !l.startsWith('| 关注层'))
    expect(rows.length).toBeGreaterThanOrEqual(16)
  })

  test('1.3 Superpowers 硬门标记在位', () => {
    expect(src).toMatch(/Skill 硬门：未红不许写实现/)
    expect(src).toMatch(/Skill 硬门：先复现再修根因/)
    expect(src).toMatch(/Skill 硬门：必跑实测/)
  })
})
```

- [ ] **Step 1.5: 跑守卫确认 Task 1 完整**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
```

Expected: 3 tests PASS

- [ ] **Step 1.6: Commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §0+§1 (intro + layer map)"
```

---

### Task 2: 第 2 章 — 5 阶段对接 + mermaid 全流程图

**Files:**
- Modify: `BMAD-Superpowers-合并工作流手册.md`
- Modify: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 2.1: 追加第 2 章标题 + 阶段 0 / 1**

在文件末尾追加：

```markdown

## 2. 5 阶段对接

> 本章按 BMAD 5 阶段（0 学习 / 1 分析 / 2 规划 / 3 方案 / 4 实施）逐阶段说明 Superpowers 在哪里挂钩。BMAD 命令细节见 `BMAD-速通手册.md` 对应阶段。

### 2.0 阶段 0：学习

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 测试方法论 | 🟦 BMAD | `bmad-teach-me-testing` (TMT) 7 节课 |
| Superpowers 元方法 | 🟧 Superpowers | `superpowers:using-superpowers` |

### 2.1 阶段 1：分析

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 头脑风暴 | 🟧 Superpowers | `superpowers:brainstorming`（替代 BMAD 同名命令） |
| 市场/领域/技术调研 | 🟦 BMAD | `bmad-market-research` / `bmad-domain-research` / `bmad-technical-research` |
| 产品定位/PRFAQ/简报 | 🟦 BMAD | `bmad-product-brief` / `bmad-prfaq` |
| 多角度并行调研 | 🟧 Superpowers | `dispatching-parallel-agents` |
```

- [ ] **Step 2.2: 追加阶段 2 / 3**

在文件末尾追加：

```markdown

### 2.2 阶段 2：规划

| 关注点 | 主管 | 工具 |
|--------|------|------|
| PRD 撰写与编辑 | 🟦 BMAD | `bmad-prd` / `bmad-create-prd` / `bmad-edit-prd` / `bmad-validate-prd` |
| UX 设计 | 🟦 BMAD | `bmad-create-ux-design` / `bmad-ux` |
| 文档压缩/索引/切分 | 🟦 BMAD | `bmad-distillator` / `bmad-index-docs` / `bmad-shard-doc` |
| 对抗式审视（可选） | 🟦 BMAD | `bmad-review-adversarial-general` / `bmad-review-edge-case-hunter` |

### 2.3 阶段 3：方案

| 关注点 | 主管 | 工具 |
|--------|------|------|
| 技术架构 | 🟦 BMAD | `bmad-create-architecture` (CA) |
| 拆分故事 | 🟦 BMAD | `bmad-create-epics-and-stories` (CE) |
| 测试设计（风险定级） | 🟦 BMAD | `bmad-testarch-test-design` (TD) |
| 测试框架 | 🟦 BMAD | `bmad-testarch-framework` (TF) |
| CI 流水线 | 🟦 BMAD | `bmad-testarch-ci` (CI_S) |
| 就绪检查 | 🟦 BMAD | `bmad-check-implementation-readiness` (IR) |
| 文档化（如需要） | 🟦 BMAD | `bmad-document-project` / `bmad-generate-project-context` |
```

- [ ] **Step 2.3: 追加阶段 4 — 实施（混合最深处）**

在文件末尾追加：

```markdown

### 2.4 阶段 4：实施（混合最深处）

> BMAD 的"故事循环"在阶段 4 反复执行。Superpowers 纪律按"BMAD 决定何时 → Superpowers 决定怎么做"错峰挂入。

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
```

- [ ] **Step 2.4: 追加 2.5 mermaid 全流程图**

在文件末尾追加：

```markdown

### 2.5 全流程图（BMAD 故事循环 × Superpowers 纪律挂钩）

```mermaid
flowchart TD
    SP["🟦 SP: Sprint 规划"]
    CS["🟦 CS: 创建 story"]
    PLAN["🟧 writing-plans<br/>产出 plan 文件"]
    AT["🟦 AT: 验收测试（红）"]
    TDD_R["🟧 TDD: 红测试纪律"]
    DS["🟦 DS: 开发实现"]
    TDD_G["🟧 TDD: 绿实现纪律"]
    VER["🟧 verification-before-<br/>completion: 自验"]
    CR["🟦 CR: 调度审查"]
    REQ_CR["🟧 requesting-code-review"]
    REC_CR["🟧 receiving-code-review"]
    NEXT{"下一 story？"}

    SP --> CS --> PLAN --> AT --> TDD_R --> DS --> TDD_G --> VER
    VER -->|"通过"| CR --> REQ_CR --> REC_CR --> NEXT
    VER -->|"未通过"| DS
    NEXT -->|"有"| CS
    NEXT -->|"无"| EPIC_END["Epic 完成 → ER"]
```

- [ ] **Step 2.5: 在守卫文件加 5 阶段 + mermaid 检查**

在 `frontend/tests/docs/handbook-static-checks.test.js` 末尾的 `describe` 块内追加：

```javascript
  test('2.1 5 阶段小节全覆盖（2.0-2.4）', () => {
    expect(src).toMatch(/^### 2\.0 阶段 0：学习/m)
    expect(src).toMatch(/^### 2\.1 阶段 1：分析/m)
    expect(src).toMatch(/^### 2\.2 阶段 2：规划/m)
    expect(src).toMatch(/^### 2\.3 阶段 3：方案/m)
    expect(src).toMatch(/^### 2\.4 阶段 4：实施/m)
  })

  test('2.2 阶段 4 表格含 writing-plans / TDD / verification 三挂钩', () => {
    expect(src).toMatch(/writing-plans/)
    expect(src).toMatch(/test-driven-development/)
    expect(src).toMatch(/verification-before-completion/)
  })

  test('2.3 含至少 1 张 mermaid 全流程图', () => {
    const mermaidCount = (src.match(/```mermaid/g) || []).length
    expect(mermaidCount).toBeGreaterThanOrEqual(1)
  })
```

- [ ] **Step 2.6: 跑守卫确认**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
```

Expected: 6 tests PASS

- [ ] **Step 2.7: Commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §2 (5-phase integration + mermaid)"
```

---

### Task 3: 第 3 章 — 纪律挂钩硬性要求（R1-R5）

**Files:**
- Modify: `BMAD-Superpowers-合并工作流手册.md`
- Modify: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 3.1: 追加第 3 章**

在文件末尾追加：

```markdown

## 3. 纪律挂钩的硬性要求

> 阶段 4 中以下 5 条**不可绕过**。每条都对应 Superpowers 的硬门（skill 内置约束），不是流程"建议"。

| # | 要求 | 主管 skill | 触发点 | 失败后果 |
|---|------|-----------|--------|---------|
| 🔴 R1 | 每个 story 必须先有 plan 文件再开始 DS | `writing-plans` | CS 之后 | 写实现前没有可执行计划 → 返工 |
| 🔴 R2 | 每个函数必须红绿循环 | `test-driven-development` | 写实现时 | 未红先绿 → 测试覆盖假象 |
| 🔴 R3 | 每个 story 完成前必须自验 | `verification-before-completion` | DS 提交前 | 声明"完成"但未跑实测 → 发布事故 |
| 🔴 R4 | 每个 PR/合入前必走 CR | `requesting-code-review` | 提交前 | 跳过审查 → 回归漏洞流入主线 |
| 🔴 R5 | 被审者必走接收流程 | `receiving-code-review` | 收到审查意见时 | 只看不改 → 审查形式化 |

### 3.1 R1 详解：plan 文件的最低要求

- 文件位置：`docs/superpowers/plans/<story-id>.md`（沿用项目既有 plans 目录约定）
- 必含：每步 checkbox、对应文件路径、commit 命令
- 来源：使用 `superpowers:writing-plans` skill 生成

### 3.2 R3 详解：完成前自验清单

- [ ] 实际跑了 `npm run test` / `pytest` 等所有声明的测试
- [ ] 实际启服看接口（不只信测试 pass）
- [ ] grep/rg 实测关键回归点（不依赖 commit message）
- [ ] 任何"已修复"声明都附实测命令与输出
```

- [ ] **Step 3.2: 在守卫文件加 R1-R5 检查**

在 `frontend/tests/docs/handbook-static-checks.test.js` 末尾的 `describe` 块内追加：

```javascript
  test('3.1 5 条硬性要求 R1-R5 全部出现', () => {
    expect(src).toMatch(/🔴 R1.*plan 文件/)
    expect(src).toMatch(/🔴 R2.*红绿循环/)
    expect(src).toMatch(/🔴 R3.*完成前必须自验/)
    expect(src).toMatch(/🔴 R4.*必走 CR/)
    expect(src).toMatch(/🔴 R5.*接收流程/)
  })

  test('3.2 R3 详解含"grep/rg 实测"和"附实测命令与输出"', () => {
    expect(src).toMatch(/grep\/rg 实测关键回归点/)
    expect(src).toMatch(/附实测命令与输出/)
  })
```

- [ ] **Step 3.3: 跑守卫 + commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §3 (R1-R5 hard requirements)"
```

Expected: 8 tests PASS

---

### Task 4: 第 4 章 — 争议场景决策树

**Files:**
- Modify: `BMAD-Superpowers-合并工作流手册.md`
- Modify: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 4.1: 追加第 4 章 — 决策原则**

在文件末尾追加：

```markdown

## 4. 争议场景的决策树

> 当 BMAD 和 Superpowers 都能做同一件事时，按以下决策树裁决。

### 4.1 通用决策原则

```
问：这个动作是「决定做什么」还是「执行纪律」？
├── 决定做什么（流程 / 文档 / 角色调度）→ 主管：BMAD
└── 执行纪律（怎么写 / 怎么测 / 怎么审）→ 主管：Superpowers
```

### 4.2 具体场景裁决

| 场景 | BMAD 旧选项 | Superpowers 新选项 | 结论 | 理由 |
|------|------------|------------------|------|------|
| 头脑风暴 | `bmad-brainstorming` | `superpowers:brainstorming` | **用 Superpowers** | 后者带"先收敛再发散"硬门 |
| Bug 调查 | `bmad-investigate` (IN) | `superpowers:systematic-debugging` | **用 Superpowers** | 后者带"先复现再修根因"硬门 |
| 单元 TDD | 无 | `superpowers:test-driven-development` | **用 Superpowers**（BMAD 缺） | BMAD 无函数级红绿循环纪律 |
| 计划编写 | 无 | `superpowers:writing-plans` | **用 Superpowers**（BMAD 缺） | BMAD 无 step-by-step plan 模板 |
| 审查行为 | `bmad-code-review` (CR) | `requesting-code-review` / `receiving-code-review` | **分拆**：CR 调度，Superpowers 行为 | "何时审"是流程，"怎么审"是纪律 |
| 完成前自验 | 无 | `verification-before-completion` | **用 Superpowers**（BMAD 缺） | BMAD 缺"声明必附实测"硬门 |
| 多 agent 协作 | 无 | `dispatching-parallel-agents` / `subagent-driven-development` | **用 Superpowers**（BMAD 缺） | BMAD 无并行调度纪律 |
| 工作树隔离 | 无 | `using-git-worktrees` | **用 Superpowers**（BMAD 缺） | BMAD 无 git worktree 强制 |

### 4.3 决策树的"反模式"（不要这样做）

- ❌ "我两个都跑一下" → 决策疲劳，浪费时间
- ❌ "BMAD 是老的，先试它" → 默认走 BMAD 会让纪律挂不上
- ❌ "Superpowers 是新工具，先观望" → 纪律层不强制就形同虚设
- ❌ "看心情选" → 团队不一致，质量漂移
```

- [ ] **Step 4.2: 在守卫文件加决策树检查**

在 `frontend/tests/docs/handbook-static-checks.test.js` 末尾的 `describe` 块内追加：

```javascript
  test('4.1 决策树含"决定做什么 vs 执行纪律"原则', () => {
    expect(src).toMatch(/决定做什么.*执行纪律/s)
  })

  test('4.2 8 个具体场景裁决全部出现', () => {
    const sceneKeywords = [
      '头脑风暴', 'Bug 调查', '单元 TDD', '计划编写',
      '审查行为', '完成前自验', '多 agent 协作', '工作树隔离'
    ]
    for (const kw of sceneKeywords) {
      expect(src).toMatch(new RegExp(kw))
    }
  })

  test('4.3 4 条反模式标记', () => {
    const antipatterns = ['两个都跑一下', '先试它', '先观望', '看心情选']
    for (const ap of antipatterns) {
      expect(src).toMatch(new RegExp(ap))
    }
  })
```

- [ ] **Step 4.3: 跑守卫 + commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §4 (controversy decision tree)"
```

Expected: 11 tests PASS

---

### Task 5: 第 5 章 — 附录（A / B / C）

**Files:**
- Modify: `BMAD-Superpowers-合并工作流手册.md`
- Modify: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 5.1: 追加附录 A — BMAD 命令全分类**

在文件末尾追加：

```markdown

## 5. 附录

### 附录 A：BMAD 命令全分类（主管：BMAD）

按用途分组；每个命令都标"是否被 Superpowers 替代/补充"。

#### A.1 流程推进
- SP/CS/VS/SS/ER — 故事与 Sprint 生命周期（**BMAD 主管**）
- CC — 纠偏（**BMAD 主管**）
- IR — 就绪检查（**BMAD 主管**）
- CK — checkpoint 走查（**BMAD 主管**）

#### A.2 文档/模板产出
- PRD 族：`bmad-prd` / `bmad-create-prd` / `bmad-edit-prd` / `bmad-validate-prd`（**BMAD 主管**）
- CA — 技术架构（**BMAD 主管**）
- CE — Epic/Story 拆分（**BMAD 主管**）
- CU — UX 设计（**BMAD 主管**）

#### A.3 测试设计/评审（故事级）
- TD — 风险定级（**BMAD 主管**）
- TF — 测试框架（**BMAD 主管**）
- CI_S — CI 流水线（**BMAD 主管**）
- AT — 验收测试（**BMAD 主管**，但函数级用 Superpowers TDD）
- TA — 扩展自动化（**BMAD 主管**）
- QA — E2E 测试（**BMAD 主管**）
- RV — Test Review（**BMAD 主管**）
- NR — NFR 评估（**BMAD 主管**）
- TR_T — Traceability 门禁（**BMAD 主管**）

#### A.4 角色代理
- analyst / architect / dev / pm / ux-designer / tech-writer（**BMAD 主管**）

#### A.5 文档工具
- DP/ID/SD/EP/ES/AR/ECH/DG — 文档化/索引/切分/审查（**BMAD 主管**）

#### A.6 短期/实验工具
- QQ — 快速开发（**BMAD 主管**）
- SA / SAR — 自动 story + 自动审查（**BMAD 主管**）

#### A.7 帮助/定制
- BH/BC — 帮助/自定义（**BMAD 主管**）
- TMT — 测试培训（**BMAD 主管**）
```

- [ ] **Step 5.2: 追加附录 B — Superpowers skill 全表**

在文件末尾追加：

```markdown

### 附录 B：Superpowers skill 全表（主管：Superpowers）

| Skill | 用途 | 硬门 | 在 BMAD 阶段 |
|-------|------|------|-------------|
| `using-superpowers` | 元方法（何时用 skill） | — | 全程 |
| `brainstorming` | 头脑风暴 | 先收敛再发散 | 1 |
| `writing-plans` | 把任务细化成可执行步骤 | — | 4（CS 之后） |
| `executing-plans` | 按计划执行 | — | 4 |
| `test-driven-development` | 函数级红绿循环 | 未红不许写实现 | 4（AT + DS 期间） |
| `systematic-debugging` | 系统化调试 | 先复现再修根因 | 4（任何时机） |
| `verification-before-completion` | 完成前自验 | 必跑实测 | 4（DS 结束前） |
| `requesting-code-review` | 发起代码审查 | — | 4（CR 期间） |
| `receiving-code-review` | 接收审查意见 | — | 4（被审时） |
| `dispatching-parallel-agents` | 并行 agent 调度 | — | 1 / 4 |
| `subagent-driven-development` | 子 agent 驱动开发 | — | 4（大型 story） |
| `using-git-worktrees` | git worktree 隔离 | — | 4（大改动前） |
| `finishing-a-development-branch` | 分支收尾 | — | 4（合入前） |
```

- [ ] **Step 5.3: 追加附录 C — 交叉对照速查表**

在文件末尾追加：

```markdown

### 附录 C：交叉对照速查表（按"动作"找主管）

| 我想做的动作 | 找谁 | 工具 |
|-------------|------|------|
| 启动一个 epic | 🟦 BMAD | SP |
| 创建一个 story | 🟦 BMAD | CS |
| 把 story 拆成可执行步骤 | 🟧 Superpowers | writing-plans |
| 写 story 的验收测试（红） | 🟦 BMAD + 🟧 Superpowers | AT + TDD skill |
| 写实现代码（绿） | 🟧 Superpowers | TDD skill |
| 修一个 bug | 🟧 Superpowers | systematic-debugging |
| 自验"完成" | 🟧 Superpowers | verification-before-completion |
| 发起代码审查 | 🟧 Superpowers | requesting-code-review |
| 接收审查意见 | 🟧 Superpowers | receiving-code-review |
| 合入前收尾 | 🟧 Superpowers | finishing-a-development-branch |
| 头脑风暴 | 🟧 Superpowers | brainstorming |
| 大改动前隔离 | 🟧 Superpowers | using-git-worktrees |
| 多 agent 协作 | 🟧 Superpowers | dispatching-parallel-agents / subagent-driven-development |
| 写 PRD | 🟦 BMAD | bmad-prd |
| 拆 epic/story | 🟦 BMAD | CE |
| 设计架构 | 🟦 BMAD | CA |
| 风险定级 | 🟦 BMAD | TD |
| E2E 测试 | 🟦 BMAD | QA |
| 发布门禁 | 🟦 BMAD | TR |
| Epic 复盘 | 🟦 BMAD | ER |
```

- [ ] **Step 5.4: 在守卫文件加附录检查**

在 `frontend/tests/docs/handbook-static-checks.test.js` 末尾的 `describe` 块内追加：

```javascript
  test('5.1 附录 A 含 BMAD 全分类（流程/文档/测试/角色/文档工具/短期/帮助）', () => {
    expect(src).toMatch(/#### A\.1 流程推进/)
    expect(src).toMatch(/#### A\.2 文档\/模板产出/)
    expect(src).toMatch(/#### A\.3 测试设计\/评审/)
    expect(src).toMatch(/#### A\.4 角色代理/)
    expect(src).toMatch(/#### A\.5 文档工具/)
    expect(src).toMatch(/#### A\.6 短期\/实验工具/)
    expect(src).toMatch(/#### A\.7 帮助\/定制/)
  })

  test('5.2 附录 B 列全 13 个 Superpowers skill', () => {
    const skills = [
      'using-superpowers', 'brainstorming', 'writing-plans', 'executing-plans',
      'test-driven-development', 'systematic-debugging', 'verification-before-completion',
      'requesting-code-review', 'receiving-code-review',
      'dispatching-parallel-agents', 'subagent-driven-development',
      'using-git-worktrees', 'finishing-a-development-branch'
    ]
    for (const s of skills) {
      expect(src).toMatch(new RegExp(s))
    }
  })

  test('5.3 附录 C 交叉对照含至少 12 行', () => {
    const table = src.match(/### 附录 C：交叉对照速查表[\s\S]*?\n\n/m)
    expect(table).toBeTruthy()
    const rows = table[0].split('\n').filter(l => l.startsWith('|') && !l.startsWith('|---') && !l.startsWith('| 我想做的动作'))
    expect(rows.length).toBeGreaterThanOrEqual(12)
  })
```

- [ ] **Step 5.5: 跑守卫 + commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §5 (appendices A/B/C)"
```

Expected: 14 tests PASS

---

### Task 6: 验收 — 全手册对齐 spec 验收标准

**Files:**
- Modify: `BMAD-Superpowers-合并工作流手册.md`（仅做最终微调）
- Modify: `frontend/tests/docs/handbook-static-checks.test.js`

- [ ] **Step 6.1: 添加最终验收守卫**

在 `frontend/tests/docs/handbook-static-checks.test.js` 末尾的 `describe` 块内追加：

```javascript
  test('6.1 验收 — 手册 6 大章节标题齐', () => {
    expect(src).toMatch(/^## 0\. /m)
    expect(src).toMatch(/^## 1\. /m)
    expect(src).toMatch(/^## 2\. /m)
    expect(src).toMatch(/^## 3\. /m)
    expect(src).toMatch(/^## 4\. /m)
    expect(src).toMatch(/^## 5\. /m)
  })

  test('6.2 验收 — 交叉引用速通手册 §位置 不空', () => {
    expect(src).toMatch(/BMAD-速通手册/)
  })

  test('6.3 验收 — 不含项目特定内容（web4xener / Epic 15）', () => {
    expect(src).not.toMatch(/web4xener/i)
    expect(src).not.toMatch(/Epic 15/)
  })

  test('6.4 验收 — 颜色 emoji 沿用', () => {
    expect(src).toMatch(/🟦/)
    expect(src).toMatch(/🟧/)
    expect(src).toMatch(/🔴/)
  })

  test('6.5 验收 — 篇幅 500-1500 行（上下限留给后续优化）', () => {
    const lineCount = src.split('\n').length
    expect(lineCount).toBeGreaterThanOrEqual(500)
    expect(lineCount).toBeLessThanOrEqual(1500)
  })
```

- [ ] **Step 6.2: 跑守卫 + 修任何失败**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run frontend/tests/docs/handbook-static-checks.test.js
```

如有失败：根据失败信息补章节 / 删项目特定内容 / 加交叉引用。**特别注意 6.3**（不能含 web4xener/Epic 15 字符串）。

Expected: 19 tests PASS

- [ ] **Step 6.3: 完整跑一遍（无 --runInBand 限制）**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
npx vitest run tests/docs/
```

Expected: All 19 tests PASS

- [ ] **Step 6.4: 最终 commit**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git add "BMAD-Superpowers-合并工作流手册.md" "frontend/tests/docs/handbook-static-checks.test.js"
git commit -m "docs: add merged handbook §6 acceptance checks + final alignment"
```

- [ ] **Step 6.5: push 到 dev 分支**

```bash
cd D:/data/university/BGI/researchgroup/mission/web4xener
git push origin dev
```

Expected: 6 commits ahead of origin/dev → push succeeds

---

## Self-Review Checklist（执行人自查）

完成后逐项打勾：

- [ ] Task 1：前言 + 整合原则 + 层映射表 3 个守卫 PASS
- [ ] Task 2：5 阶段对接 + mermaid 图 3 个守卫 PASS
- [ ] Task 3：R1-R5 硬要求 2 个守卫 PASS
- [ ] Task 4：决策树 3 个守卫 PASS
- [ ] Task 5：附录 A/B/C 3 个守卫 PASS
- [ ] Task 6：5 个验收守卫 PASS（特别是 6.3 不含项目特定内容）
- [ ] 总计 19 个守卫全绿
- [ ] git log 6 次 commit 顺序与本 plan 一致
- [ ] git push 成功
- [ ] 手册最终篇幅 500-1500 行
