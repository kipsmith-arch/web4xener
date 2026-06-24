# Sprint Change Proposal — 文档对齐实际实现

**日期:** 2026-06-24
**触发人:** Kip
**变更范围:** Minor — 仅文档更新，无代码变更

---

## 1. Issue Summary

开发阶段完成后，PRD、架构文档、UX 设计规范、epics 和 project-context.md 中的描述已与实际系统实现产生系统性偏离。主要表现为：

- 前端从"单页面弹窗模式"演化为"多路由 SPA"（4 个页面），文档未跟进
- Landing Page（`/`）作为全新页面添加，4 份文档均未记录
- i18n 国际化、公共文件下载、Dev Mode 等功能已实现但文档未收录
- 技术选型仍列备选方案（Flask/React/Celery），实际早已确定
- Plotly.js 仍被引用，实际已完全迁移至 D3.js
- Pinia 被描述为状态管理方案，实际 `createPinia()` 从未调用
- WebSocket 端点路径、API 端点表、路由表与实际不一致

**偏离性质:** 代码是 source of truth，文档是滞后的派生物。不需要改代码。

---

## 2. Impact Analysis

### 2.1 文件影响

| 文档 | 偏离严重度 | 已修正变更数 |
|------|-----------|------------|
| `project-context.md` | 高 | 7 处 |
| `architecture.md` | 高 | 6 处 |
| `prd.md` | 中 | 4 处 |
| `ux-design-specification.md` | 高 | 4 处 |
| `epics.md` | 中 | 3 处 |

### 2.2 关键偏离项

| # | 偏离项 | 涉及文档 | 修正方式 |
|---|--------|---------|---------|
| 1 | 前端路由：`/` 不再是 LabDashboard | 全部 5 份 | 修正路由表，新增 Landing Page |
| 2 | Landing Page 未记录 | 全部 5 份 | 新增 §5.0/§2.1/§5.0.1 等 |
| 3 | 技术选型仍列备选 | PRD §8 | 确定已选方案，移除备选 |
| 4 | Plotly.js 仍被引用 | project-context, architecture | 移除引用，明确 D3.js |
| 5 | Pinia 描述不准确 | project-context, architecture, epics | 修正为 ref() 单例 |
| 6 | WebSocket 路径不一致 | project-context, architecture | 修正为 `/ws/status` |
| 7 | i18n 未记录 | 全部 5 份 | 新增 vue-i18n 章节 |
| 8 | 公共文件下载未记录 | architecture, project-context, epics | 新增端点和配置 |
| 9 | Config 字段不完整（10/29） | architecture §8.3 | 补全至 29 个 |
| 10 | Dev Mode 未记录 | project-context, epics | 新增说明 |

---

## 3. Recommended Approach

**选择: 直接调整（Option 1）**

- 代码是正确的，文档是滞后的
- 仅需更新文档文字，不需要改代码
- 风险：低
- 工作量：中等（已完成）

---

## 4. Detailed Change Proposals

### 4.1 project-context.md (7 处)

1. **路由表**: `/` (LabDashboard) → `/` (Landing), `/try` (LabDashboard), `/result/:taskId`, `/admin`; 补充 `hideNavHeader` / `requiresAdmin` meta 说明
2. **WebSocket 端点**: `/ws` → `/ws/status`
3. **Plotly.js → D3.js**: 移除 Plotly.js 行，D3.js 描述更新
4. **Pinia**: "Pinia stores" → "Composable Singletons (ref())"
5. **i18n**: 新增 Internationalization 章节
6. **API 端点表**: 修正 auth 端点，新增 `PATCH /tasks/{id}/visibility`、`GET /api/public/download`
7. **Known Issues**: 移除 Plotly 迁移和异步不一致，新增 Pinia 未初始化提醒

### 4.2 architecture.md (6 处)

1. **§4.1 前端层架构图**: 新增 Landing Page 节点，Lab Dashboard 移至 `/try`
2. **§4.4 API 端点表**: 新增 `/api/public/download`
3. **§3.2 技术栈汇总**: 移除 Plotly，新增 vue-i18n，更新 D3.js 描述
4. **§12.8 前端路由表**: 4 条路由对齐实际实现
5. **§14.2 项目目录**: 新增 `Landing.vue`、`LanguageSwitcher.vue`、`public_file.py`、i18n 目录
6. **§8.3 Config 字段**: 补全至 29 个（+19 个缺失字段）

### 4.3 prd.md (4 处)

1. **§1.2 产品愿景**: "单页面Web应用" → "Web应用平台"
2. **§2.2 场景一**: 新增 Landing → Lab Dashboard 流程
3. **§5 页面设计**: 新增 §5.0 Landing Page，§5.1 路由修正为 `/try`
4. **§8 技术选型**: 确定方案，移除备选

### 4.4 ux-design-specification.md (4 处)

1. **§2.1 信息架构图**: 新增 Landing Page 层级
2. **§2.2 页面流程图**: 新增 Landing 入口节点
3. **§5.0 落地页组件**: 新增完整组件规格
4. **§5.1 标题**: 修正路由为 `/try`

### 4.5 epics.md (3 处)

1. **updatedAt**: 更新日期
2. **Additional Requirements**: 替换 Plotly/Cytoscape 备选为已实现的 D3.js；补充 Landing Page、i18n、公共文件下载、Dev Mode
3. **WebSocket 路径**: `/api/ws/status` → `/ws/status`

---

## 5. Implementation Handoff

**变更范围:** Minor — 纯文档更新

**执行者:** 已完成（本次会话中全部实施）

**验证方式:**
- 文档中不再提及 Plotly.js 作为活跃依赖
- 所有路由表一致：`/` (Landing), `/try` (Lab), `/result/:taskId`, `/admin`
- Pinia 描述准确：已安装但未初始化
- WebSocket 端点一致为 `/ws/status`
- i18n 和 Landing Page 在所有文档中有记录

---

## 6. Completion

- **问题:** 文档与实现系统性偏离
- **范围:** Minor — 仅文档
- **修改工件:** project-context.md, architecture.md, prd.md, ux-design-specification.md, epics.md
- **执行状态:** ✅ 已完成

Correct Course workflow complete, Kip!
