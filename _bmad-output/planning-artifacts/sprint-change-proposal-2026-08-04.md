# Sprint Change Proposal — 移动端适配（响应式全页面）

**日期:** 2026-08-04
**工作流:** bmad-correct-course (CC)
**模式:** Incremental（逐提案审批，全部批准）

---

## Section 1: Issue Summary

### 问题陈述

当前前端仅适配桌面端，移动端/平板设备无法正常使用。PRD 与 UX 规格明确将移动端排除在设计范围外（`prd.md:795` 三栏布局标注 `min-width: 1024px`，**非响应式**），但目标用户（生信研究人员）可能通过平板/手机查看任务状态与论文级结果报告。

### 发现背景

- 用户（Kip）主动提出移动端适配需求，非现有 story 暴露的 bug。
- 代码证据：
  - `frontend/src/views/LabDashboard.vue:251` — `min-width: 1024px; overflow-x: auto`
  - `frontend/src/assets/report-grid.css:20` — `min-width: 1024px`
  - `frontend/src/views/ReportPage.vue:152` — `min-width: 1024px`
  - `TopNav.vue:213` — 已有 `@media (max-width: 768px)` 隐藏导航链接（雏形，无汉堡菜单）
  - `CurtainDrawer.vue` — 已有 touchstart/touchmove 拖拽基础
  - `UmapCanvas.vue` — legend 拖拽有 touch 支持，但 hover tooltip 仅 `onmousemove`（Line 557）

### 额外背景：分布式架构已独立

- 分布式架构（Go Master / Worker / Agent / RabbitMQ / Qdrant）已**独立成单独项目**。
- 当前仓库 `master` 分支为 FastAPI 单体（无 `.go`/`.proto` 文件，无 RabbitMQ/Qdrant 依赖），分布式代码位于独立项目的 `dev_agent`/`workerA/B/C` 分支。
- **决策（用户选择"只追加不动"）：** 不清除/回退现有分布式文档（PRD §4.1/§8.2、spine v3.1、Epic 19-23），仅追加移动适配内容，避免干扰。

---

## Section 2: Impact Analysis

### Epic 影响

| Epic | 影响 |
|------|------|
| Epic 18（前端重构，DONE） | 无修改。移动适配是对其产物的**新增增强** |
| Epic 19-23（分布式升级，backlog） | 无影响。已独立成单独项目，本次不改动 |
| **新增 Epic 24（移动端适配）** | 需创建，7 stories |

### Story 影响

- 无现有 story 需要修改或回滚。
- 新增 Epic 24 的 7 个 story（见 Section 4）。

### Artifact Conflicts

| 工件 | 冲突 | 处理 |
|------|------|------|
| `prd.md` §5.0/§5.1/§5.3 | 明确标注"非响应式" | 改为响应式规格（提案 2，批准） |
| `ux-design-specification.md` | 无移动断点/触摸规则 | 追加 UX-DR24（提案 3，批准） |
| `epics-v2-architecture-overhaul.md` | 无移动 Epic | 追加 Epic 24（提案 1 修订版，批准） |
| `sprint-status.yaml` | 无 Epic 24 条目 | 追加 Epic 24 登记（提案 4 修订版，批准） |
| `ARCHITECTURE-SPINE.md` | 无前端断点 AD | 追加 AD-25（提案 5，批准） |

### Technical Impact

- **纯前端工作**，不修改后端 API 契约。
- 布局硬约束需解除：LabDashboard 三栏、report-grid 2×2、ReportPage 网格。
- 交互范式改造：hover → tap（UMAP tooltip、EvidenceTable tooltip）、桌面拖拽 → 触摸拖拽（CurtainDrawer）、双指 pinch 缩放。
- 需 Playwright 移动视口 + touch E2E。

---

## Section 3: Recommended Approach

### 推荐路径：Option 1 — 直接调整（新增独立 Epic）

- **选择理由：** 移动适配是横切前端工作，无法塞入已完成的 Epic 18，也非任何现有 Epic 范围；独立 Epic 才能承载 7 个 story 的规模与验收标准。
- **优先级：** 分布式已独立，移动适配自然成为下一个前端工作项，无需"插队"。
- **Effort estimate:** Medium-High
- **Risk level:** Medium（纯前端，不触碰后端/数据）
- **Alternatives considered:**
  - Option 2（回滚）— 不适用，无已完成工作需回滚。
  - Option 3（MVP 削减）— 备选；用户已选"全部页面"，不采纳。

---

## Section 4: Detailed Change Proposals

### 4.1 提案 1（修订版）：新增 Epic 24「移动端适配」（`epics-v2-architecture-overhaul.md`）

**性质：** 追加全新 Epic，不改动现有 Epic 18-23（"只追加不动"）。

```
## Epic 24: 移动端适配（响应式全页面）

**Epic 目标：** 在现有前端基础上，将 Landing / Lab Dashboard / ReportPage /
AdminPage / 全局导航适配到移动端与平板。核心难点：三栏布局→单栏堆叠、
2×2 报告网格→单列、鼠标 hover 交互→触摸（tap）交互。

**基础前提：** 不修改后端 API 契约，纯前端 CSS + 交互改造。

**断点规格：**
- 桌面 >1024px（现状，保持不变）
- 平板 768-1024px（三栏→两栏/抽屉）
- 移动 <768px（单栏 + 底部导航/抽屉）

**关键路径：** 24.0 → A/B/C 三 track 并行（每 track 2 story）
**并行约束：** 各 track 仅依赖 24.0 产出的契约；track 之间禁止相互依赖
  （按域划分：Lab 域 / Report 域 / 内容页域，共享组件全部下沉到 24.0）

### Story 24.0（Hub，先行，不并行 — 它是并行的前提）
I want 建立移动端公共支撑层，让 A/B/C track 可按契约独立实现，
So that 三个 track 无需等待彼此即可并行开发。

- 断点 token（design-tokens.css 断点变量）+ useBreakpoint composable 单例
- TopNav 汉堡菜单改造 + SiteFooter 响应式 + LoginModal 移动适配
- UmapCanvas 触摸基础改造（tap tooltip、pinch 缩放、44px 触控目标）
  —— 因为被 Lab 域与 Report 域共用，必须在 hub 完成
- Playwright 移动视口 fixtures + touch 断言工具
- 产出契约：断点 class 命名 / useBreakpoint API / UmapCanvas tap 行为

### Track A（Lab 域）— 依赖 24.0
- 24.A1: LabDashboard 三栏 → 移动抽屉/底栏 + AssemblyLine 移动布局
- 24.A2: TaskForm/TaskDetail 移动表单重排 + Lab 域移动 E2E

### Track B（Report 域）— 依赖 24.0
- 24.B1: ReportPage report-grid → 单列 + Section* 组件移动布局
- 24.B2: EvidenceTable/WeightTable 触摸（tooltip tap、横向滚动）
  + CurtainDrawer 移动全屏模式 + 报告域移动 E2E

### Track C（内容页域）— 依赖 24.0
- 24.C1: Landing + CitePage + GeneTablePage 响应式
- 24.C2: AdminPage + 全局移动 E2E 冒烟
```

**共享组件归属（保证 track 无交叉）：**

| 组件 | 使用域 | 归属 |
|------|--------|------|
| UmapCanvas / TopNav / SiteFooter / LoginModal / 断点基建 | 全局 | **24.0** |
| AssemblyLine / TaskForm / TaskDetail / LeftSidebar / RightSidebar | 仅 Lab | Track A |
| report-grid / Section* / EvidenceTable / CurtainDrawer | 仅 Report | Track B |
| Landing / Cite / GeneTable / Admin | 仅内容页 | Track C |

**Total: 7 stories（1 hub + 2×3 track），2 轮并行，关键路径 24.0 → 1 轮 → 2 轮。**

**Rationale：** 移动适配是横切前端工作，独立 Epic 才能承载规模；hub + track 划分保证并行安全，共享组件（UMAP 被 Lab+Report 共用）集中在 24.0 一次完成，避免各 track 重复实现且互相冲突。

---

### 4.2 提案 2：更新 PRD §5 页面设计（`prd.md`）

**性质：** 修改现有 PRD 段落，将"非响应式"声明改为响应式规格。

**Section: `prd.md` §5.1 Lab Dashboard**

```
OLD:
**布局**: 三栏布局（`min-width: 1024px`，非响应式）

NEW:
**布局**: 三栏布局（`min-width: 1024px`）；移动端（<768px）自动切换为
单栏堆叠：任务列表收敛为抽屉/底栏，中央区域与表单依次纵向排列。
```

**Section: `prd.md` §5.3 结果报告页**

```
OLD:
**布局规格**: 页面最大宽度 1440px，居中，左右 padding: 24px，行内 padding: 16px

NEW:
**布局规格**: 页面最大宽度 1440px，居中，左右 padding: 24px，行内 padding: 16px；
移动端（<768px）2×2 网格切换为单列堆叠，Section 按 Row 顺序纵向排列，
CurtainDrawer 默认收起为窄条（全屏拖拽）。
```

**Rationale：** PRD 是权威需求文档，当前明确写着"非响应式"，若不动它，移动适配 Epic 与 PRD 冲突，实施时验收标准无据可依。

---

### 4.3 提案 3：新增 UX 响应式设计规则（`ux-design-specification.md`）

**性质：** 在 UX 规格中追加移动端断点与交互规则，与 PRD §5 对齐。

**追加位置：** `ux-design-specification.md` 末尾新增一节 `UX-DR24 响应式设计规范`

```
## UX-DR24 响应式设计规范

**断点：**
| 断点 | 范围 | 布局策略 |
|------|------|----------|
| 桌面 | >1024px | 现状三栏 / 2×2 网格保持不变 |
| 平板 | 768-1024px | 三栏→两栏（侧栏折叠为可切换抽屉） |
| 移动 | <768px | 单栏堆叠 + 底部导航 / 抽屉式任务列表 |

**移动端交互规则：**
- UMAP：hover tooltip → tap 显示/隐藏；图例点击保持；缩放改为双指 pinch
- 表格（EvidenceTable/WeightTable）：改为横向滚动容器，保留点击高亮
- CurtainDrawer：移动端默认收起为窄条，点击展开全屏覆盖
- TopNav：导航链接收敛为汉堡菜单
- 触控目标：最小 44×44px（Apple HIG / WCAG 2.5.5）
```

**Rationale：** UX 规格是 Epic 18 的产物，移动端交互范式（hover→tap、pinch 缩放）需要在 UX 层定义，否则 24.A4/B2 触摸改造 story 没有验收依据。

---

### 4.4 提案 4（修订版）：更新 `sprint-status.yaml` 登记 Epic 24

**性质：** 追加 Epic 24 到 sprint backlog（不动 Epic 19-23 现有条目，"只追加不动"）。

**追加位置：** `sprint-status.yaml` 的 Epic 23 段落之后

```
  # Epic 24: 移动端适配（响应式全页面）
  # v5 追加: 2026-08-04 — 纯前端，7 stories (24.0 hub + A1-A2 + B1-B2 + C1-C2)
  # 并行: 24.0 hub 先行 → A/B/C 三 track 并行，track 间禁止依赖
  epic-24: backlog
  24-0-Hub-移动端公共支撑（断点token-+-useBreakpoint-+-TopNav汉堡-+-Umap触摸-+-Playwright移动fixtures）: backlog
  24-A1-LabDashboard-响应式（三栏→移动抽屉/底栏-+-AssemblyLine移动布局）: backlog
  24-A2-TaskForm-TaskDetail-移动表单重排-+-Lab域移动E2E: backlog
  24-B1-ReportPage-响应式（report-grid→单列-+-Section*移动布局）: backlog
  24-B2-EvidenceTable-WeightTable触摸-+-CurtainDrawer移动全屏-+-报告域移动E2E: backlog
  24-C1-Landing-Cite-GeneTable-响应式: backlog
  24-C2-AdminPage-+-全局移动E2E冒烟: backlog
  epic-24-retrospective: optional
```

**Rationale：** sprint-status 是实施跟踪真相源，新增 Epic 需在此登记 backlog 状态，后续 `bmad-create-story` 才能生成 story 文件。

---

### 4.5 提案 5：追加架构约束 AD-25「前端响应式断点」（`ARCHITECTURE-SPINE.md`）

**性质：** 追加最小架构决策，不删除任何现有 AD。

```
### AD-25 — 前端响应式断点（移动端适配）

- **Binds:** 前端断点统一为三档：桌面 >1024px / 平板 768-1024px / 移动 <768px；
  共享交互组件（UmapCanvas/TopNav/CurtainDrawer 等）的触摸支持集中实现，
  各页面域（Lab/Report/内容页）仅做布局级适配
- **Prevents:** 各页面各自实现断点导致漂移；共享组件（UMAP 被 Lab+Report
  共用）的触摸逻辑在各页面重复且互相冲突
- **Rule:** 断点常量定义在 design-tokens.css；新增页面级适配必须复用
  useBreakpoint；共享组件的触摸改造在 Epic 24.0 hub 中一次性完成
```

**Rationale：** Epic 18 的 AD-5（Pinia 限定）证明"前端共享约束必须写成 AD 才能被后续 story 遵守"。移动断点若不固化为 AD，后续新页面会各自造断点值。

---

## Section 5: Implementation Handoff

### 变更范围分类：**Moderate（backlog 重组 + 文档更新）**

| 项 | 归属 | 责任 |
|----|------|------|
| `epics-v2-architecture-overhaul.md` 追加 Epic 24 | PO/Dev | 写入 Epic 24 规格 |
| `prd.md` §5.1/§5.3 响应式描述 | PO | 更新 PRD |
| `ux-design-specification.md` UX-DR24 | UX | 追加断点与交互规则 |
| `sprint-status.yaml` Epic 24 登记 | PO/Dev | 追加 backlog 条目 |
| `ARCHITECTURE-SPINE.md` AD-25 | Architect | 追加 AD |
| Epic 24 stories 实施 | Dev A/B/C | 24.0 → 三 track 并行 |

### 成功标准

1. `epics-v2-architecture-overhaul.md` 含 Epic 24 完整规格（7 stories + 断点 + track 划分）。
2. `prd.md` / `ux-design-specification.md` / `ARCHITECTURE-SPINE.md` 完成对应更新。
3. `sprint-status.yaml` 登记 Epic 24（backlog）。
4. Epic 24 开始后：24.0 先完成，A/B/C track 并行，track 间无代码依赖冲突。

### 下一步动作

- 更新上述 5 个文档。
- 运行 `bmad-sprint-planning` 纳入 Epic 24。
- 创建 Story 24.0 → 24.A1/B1/C1 → 24.A2/B2/C2。
