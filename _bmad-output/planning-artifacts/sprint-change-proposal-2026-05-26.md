# Sprint Change Proposal — UI v2 全面重构

**日期:** 2026-05-26
**提出者:** Kip
**状态:** 待审批

---

## Section 1: Issue Summary

### 问题描述

当前 Xener Web 应用使用弹窗式 UI（TaskSubmitModal + ResultDisplayModal），所有交互在单一页面通过弹窗完成。这种模式在功能验证期可行，但作为面向用户的完整产品存在以下问题：

1. **信息密度低** — 弹窗空间有限，UMAP、Graph、Table 等可视化内容需在有限区域内展示
2. **交互路径深** — 查看结果必须经过"点击浏览→弹窗→切换标签页"的多步操作
3. **缺乏产品感** — 单页面+弹窗的设计不符合用户对专业产品的预期
4. **可视化局限** — Plotly UMAP 性能不足，Graph 和 Table 视图缺乏统一布局

### 触发场景

用户在完成 Epic 12（用户系统）后，希望将产品从"可用原型"提升为"面向用户的完整产品"，提出对整个 UI 和交互逻辑进行全面重构。

---

## Section 2: Impact Analysis

### Epic 影响

| Epic | 影响 | 说明 |
|------|------|------|
| Epic 2: 任务提交 | 迁移 | 提交逻辑从 Modal 迁出，保留所有字段和验证规则 |
| Epic 6: 结果展示 | 迁移 | 展示逻辑从 Modal 迁出，增加 Table 模式的 Evidence 视图 |
| Epic 8: 可视化组件 | 替换 | Plotly UMAP → D3.js Canvas，保留 GeneCelltypeGraph (D3.js) |
| Epic 12: 用户系统 | 适配 | 登录弹窗保持不变，可见性 toggle 迁移到右侧边栏 |
| **Epic 14 (新建)** | **核心** | **UI v2 全面重构，10 个 Story** |

**不受影响的 Epic:** Epic 1, 3, 4, 5, 7, 9, 10, 11, 13（均为后端/算法/配置相关）

### 需求影响

- **PRD:** 无变更（功能需求不变，仅 UI 交互方式改变）
- **架构文档:** 已更新（技术栈、路由、组件目录）
- **UX 设计规范:** 已全面重写（信息架构、页面流程、组件规格）

### 技术影响

- **新增依赖:** `vue-router`（页面路由）
- **移除依赖:** `plotly.js`（UMAP 改用 D3.js）
- **保留依赖:** `d3.js`, `element-plus`, `axios`, `pinia`
- **后端:** 无任何 API 变更

---

## Section 3: Recommended Approach

### 方案: Direct Adjustment（直接调整）

**推荐理由:**

1. UI 重构不影响现有后端逻辑和 API
2. 所有功能需求保持不变，仅交互方式改变
3. 前端组件可逐个迁移，支持增量实施
4. 无需回滚现有功能

### 实施策略

按 Story 14.1 → 14.10 的顺序逐步实施，每个 Story 独立可验证：

| Phase | Stories | 说明 |
|-------|---------|------|
| Phase 1: 框架 | 14.1-14.2 | vue-router + 三栏布局骨架 |
| Phase 2: 交互 | 14.3-14.4 | 右侧边栏 + 中间区域 |
| Phase 3: 结果页 | 14.5-14.6 | 独立结果页 + D3.js UMAP |
| Phase 4: 增强 | 14.7-14.8 | Evidence Table + 悬浮窗 |
| Phase 5: 收尾 | 14.9-14.10 | 清理旧组件 + E2E 测试 |

### 风险评估

| 风险 | 等级 | 缓解措施 |
|------|------|----------|
| D3.js UMAP 性能不如 Plotly | 低 | D3 Canvas 渲染大量点（<10万）性能优异 |
| 三栏布局在小屏显示问题 | 低 | 设置最小宽度，侧边栏固定宽度 |
| 旧组件删除后回退困难 | 中 | 每个 Story 独立测试，阶段性保留旧组件直到 14.9 |

---

## Section 4: Detailed Change Proposals

### 4.1 UX 设计规范变更（已完成）

- **§2.1 信息架构:** 弹窗式 IA → 三栏布局 + 结果页独立路由
- **§2.2 页面流程:** 弹窗流程 → 路由页面流程
- **§5.1 主页面组件:** TaskSubmitModal → LeftSidebar + CenterArea + RightSidebar
- **§5.3 结果展示页:** ResultDisplayModal → 独立页面 + UMAP/Graph/Table 同级视图切换

### 4.2 架构文档变更（已完成）

- **技术栈:** 添加 vue-router，移除 Plotly，D3.js 覆盖全部可视化
- **路由设计:** 新增路由表（`/`, `/result/:taskId`, `/admin`）
- **组件目录:** 扁平结构 → 按 views/layout/task/result/common 组织

### 4.3 Epic/Story 变更（已完成，新增 Epic 14）

**Epic 14: UI v2 全面重构** — 10 个 Story：

| Story | 标题 | 前置依赖 |
|-------|------|---------|
| 14.1 | 引入 vue-router 与页面框架 | 无 |
| 14.2 | 主页面三栏布局 | 14.1 |
| 14.3 | 右侧边栏 — 任务提交 & 任务详情 | 14.2 |
| 14.4 | 中间区域 — Lab 装配线 & 整体 UMAP | 14.2 |
| 14.5 | 结果展示页 — 独立页面 + 视图切换 | 14.1 |
| 14.6 | D3.js UMAP 迁移 (替换 Plotly) | 14.5 |
| 14.7 | Evidence Table 模式 | 14.5 |
| 14.8 | 可隐藏侧边悬浮窗 | 14.5 |
| 14.9 | 迁移并清理旧组件 | 14.1-14.8 |
| 14.10 | E2E 测试适配 | 14.9 |

---

## Section 5: Implementation Handoff

### 变更范围分类: Major（主要变更）

**分类理由:**
- 涉及前端全面重构（组件组织、路由、可视化方案均改变）
- 影响 14 个已有前置 Epic 中的 4 个前端相关 Epic
- 需要新建 Epic 14（10 个 Story）

### 交接方案

| 角色 | 职责 | 交付物 |
|------|------|--------|
| **Developer（实施）** | 按 Story 14.1→14.10 逐步实现 | 代码、测试通过 |
| **Developer（验证）** | E2E 测试适配，回归验证 | E2E 测试通过 |

### 成功标准

- [ ] 所有 10 个 Story 验收标准满足
- [ ] 旧组件（TaskSubmitModal、ResultDisplayModal、UmapViewer）全部清理
- [ ] E2E 测试全部通过
- [ ] 后端 API 无任何变更
- [ ] 登录弹窗功能正常

---

*Sprint Change Proposal 生成日期: 2026-05-26*
*关联 Epic: Epic 14 (UI v2 全面重构)*
