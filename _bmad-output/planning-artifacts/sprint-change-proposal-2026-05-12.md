---
date: 2026-05-12
project_name: web4xener
author: Kip
change_trigger: design.md 新增「用户系统设计」章节
scope: Moderate
---

# Sprint Change Proposal - 用户系统

---

## 1. 问题概述

### 1.1 触发原因

用户在 `design.md` 中新增了「用户系统设计」章节，要求为 Xener Web 应用增加用户注册、登录和任务归属功能。现有 PRD 6.4 节明确写有"不设置用户系统，不进行鉴权，所有任务公开访问"，与新增需求直接冲突。

### 1.2 问题陈述

当前系统完全无用户概念——所有访问者共享同一个任务列表，无身份区分，无数据隔离。需要在不破坏现有业务逻辑的前提下，引入：

- 三种用户类型（公共账户 / 个人账户 / 管理员账户）
- 邮箱注册与验证
- JWT 认证
- 任务归属与可见性控制
- 用户级任务配额
- 任务过期自动清理 + 邮件通知

### 1.3 发现时机

所有 11 个 Epic 已全部实施完成（sprint-status.yaml 确认）。此变更为 MVP 后的功能增强。

---

## 2. 影响分析

### 2.1 Epic 影响

| Epic | 影响类型 | 说明 |
|------|---------|------|
| Epic 1-11 | 无核心变更 | 业务流程不变 |
| Epic 2 (任务提交) | 微调 | 任务需关联用户 ID；未登录时弹提示 |
| Epic 3 (队列管理) | 微调 | 队列容量从全局→每用户；公共账户超限自动删除最旧 |
| Epic 6 (结果展示) | 微调 | 任务列表按用户过滤；public/private 标签 |
| Epic 7 (队列重建) | 微调 | 扫描时考虑用户维度的任务归属 |
| **Epic 12 (新增)** | **新增** | 用户系统全部功能 |

### 2.2 文档冲突

| 文档 | 冲突点 | 处理 |
|------|--------|------|
| PRD §6.4 | "不设置用户系统，不进行鉴权" | 改写为完整的用户系统安全需求 |
| PRD §3.4 | 全局队列上限 10 | 改为每用户 10 个任务上限 |
| PRD §2.2 | 用户场景无登录/注册 | 新增注册、登录、任务归属场景 |
| PRD §4.1 | 架构图无用户层 | 增加认证中间件和 SQLite 数据库 |
| Architecture §4 | API 设计无认证端点 | 新增 auth 路由和认证中间件 |
| Architecture §5 | 数据模型无 User | 新增 User 模型（SQLite） |
| Architecture §6 | 部署缺少数据库 | 增加 SQLite 文件持久化 |
| UX Design §2.2 | 页面流无登录环节 | 新增登录/注册弹窗 + 邮箱验证页面 |
| UX Design §5.1 | 主页面无用户状态 | 增加用户状态指示器和任务分区 |
| UX Design §5.2 | 任务提交无身份提示 | 增加未登录提交提示 |
| `.env` | 无认证/数据库配置 | 新增 DATABASE_URL, JWT_SECRET, SMTP_*, ADMIN_EMAILS |

### 2.3 技术影响

| 层级 | 新增 | 修改 |
|------|------|------|
| 数据库 | SQLite (user 表、token 表) | - |
| 后端 API | `backend/api/routes/auth.py` | `main.py`（注册路由）、`core/config.py`（配置字段） |
| 后端 Middleware | `backend/middleware/auth.py` | - |
| 后端 Models | `backend/models/user.py` | `backend/models/task.py`（增加 user_id） |
| 后端 Services | `user_service.py`, `email_service.py`, `cleanup_service.py` | `task_service.py`（用户关联、配额检查） |
| 前端组件 | `LoginModal.vue`, `VerifyEmail.vue` | `App.vue`（用户状态、任务列表分区） |
| 前端 API | `auth.js` | `tasks.js`（携带 token） |
| 部署 | - | `Dockerfile`, `docker-compose.yml`, `nginx.conf` |

---

## 3. 推荐方案

### 3.1 选择路径：直接增量调整

在现有 Epic 1-11 基础上新增 **Epic 12: 用户系统**，对 Epic 2/3/6/7 追加适配 Story。

### 3.2 理由

- 现有 11 个 Epic 的业务逻辑完全不变
- 用户系统以认证中间件 + 数据归属的方式叠加，不侵入现有工作流
- 认证是可选的（未登录=公共账户），不影响向后兼容
- 工作量可控，约 12 个 Story

### 3.3 工作量估计

| 指标 | 估计 |
|------|------|
| 新增 Story | 12 个 |
| 适配 Story | 2-3 个 |
| 总工作量 | 中等 |
| 风险等级 | 低 |

---

## 4. 详细变更建议

### 4.1 PRD 变更

**需要修改的章节：**

1. **§1.3 核心价值主张** — 新增："个人任务隔离：注册用户拥有独立的私有任务空间，与公共任务区分管理"

2. **§2.1 目标用户** — 新增用户类型描述：未登录的访客用户、注册的个人用户、管理员

3. **§2.2 用户场景** — 新增以下场景：
   - 场景五：用户注册与邮箱验证
   - 场景六：用户登录后提交私有任务
   - 场景七：管理员登录进入后台

4. **§3.4 数据约束** — 将"最大队列长度：10个任务（全局）"改为"每用户任务上限：10个"；新增"未激活账户保留期：1天"；"任务保留期：7天"

5. **§4.1 系统架构** — 增加认证中间件层和 SQLite 数据库层

6. **§6.4 安全性需求** — 整节改写为用户系统安全性（密码哈希、JWT、邮箱验证、SQLite 访问控制）

7. **§4.2 配置文件格式** — `.env` 增加 `DATABASE_URL`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `ADMIN_EMAILS`

**需要新增的章节：**

8. **§3.1.8 用户系统模块** — 用户类型、注册/登录/验证流程、任务配额规则、过期清理规则、任务可见性控制（提交时设置开关、完成后可切换 public/private）

### 4.2 Architecture 变更

1. **系统架构图** — 在前端和后端之间插入"认证中间件"层；存储层增加 SQLite
2. **核心模块表** — 新增 `api/routes/auth.py`, `middleware/auth.py`, `models/user.py`, `services/user_service.py`, `services/email_service.py`, `services/cleanup_service.py`
3. **API 表** — 新增 `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/verify-email`, `GET /api/auth/me`
4. **数据模型** — 新增 User 表设计；TaskInfo 增加 `user_id` 和 `visibility` 字段（public/private，任务完成后可切换）
5. **API** — 新增 `PATCH /api/tasks/{id}/visibility` 切换任务可见性
6. **.env 配置** — 新增认证、数据库、邮件配置项

### 4.3 UX Design 变更

1. **§2.2 页面流程** — 增加注册/登录弹窗分支、管理员后台跳转、邮箱验证页面
2. **§5.1 主页面** — 任务列表为单一列表（不分区），public 任务排列在 private 任务前面；头部增加用户状态区域
3. **§5.2 任务提交窗口** — 公共账户只能提交 public（无 toggle）；登录用户默认 private，含 public/private 开关，切换至 public 时提示"该任务将向所有人展示"
4. **§5.1 任务卡片** — 增加 public/private 标签 + 不同卡片色调区分（public 灰色调，private 蓝色调）+ 可见性切换开关（仅任务所有者可操作，任务完成后可切换）
5. **新增组件** — 登录/注册弹窗（Tab 切换）、邮箱验证页面、可见性切换开关（toggle）

### 4.4 Epic & Story 变更

**新增 Epic 12: 用户系统**

| Story | 标题 | 层 |
|-------|------|-----|
| 12.1 | SQLite 数据库初始化与 User 模型 | Backend |
| 12.2 | 用户注册接口（邮箱校验 + 密码哈希 + 发送验证邮件） | Backend |
| 12.3 | 登录/登出接口（JWT 签发 + 身份识别） | Backend |
| 12.4 | 邮箱验证流程（token 生成、验证、激活、1天过期清理） | Backend |
| 12.5 | 认证中间件（可选认证：解析 token→用户 或 标记为公共账户） | Backend |
| 12.6 | 任务-用户关联（Task 增加 user_id/visibility + PATCH 切换可见性 API） | Backend |
| 12.7 | 任务配额管理（每用户10上限、公共超限删除最旧、个人超限提示） | Backend |
| 12.8 | 任务过期清理（7天 + 未激活1天、private提前3天/最后1天邮件通知） | Backend |
| 12.9 | 管理员配置（ADMIN_EMAILS 标识 + 后台示例页面） | Backend + Frontend |
| 12.10 | 前端：登录/注册弹窗组件 | Frontend |
| 12.11 | 前端：任务列表区分（public/private 标签 + 卡片色调 + public 排序优先 + 任务卡片可见性开关） | Frontend |
| 12.12 | 前端：任务提交增强（公共账户仅 public + 登录默认 private + 可见性开关 + 切换 public 提示） | Frontend |

**适配 Story：**

| Story | 标题 | 说明 |
|-------|------|------|
| 12.13 | 工作区创建增加用户标识 | TaskInfo 增加 user_id 和 visibility 字段 |
| 12.14 | 任务列表按用户过滤 | GET /api/tasks 区分用户角色返回不同数据 |

---

## 5. 实施交接

### 5.1 变更范围：中等

需要多文档更新和多 Story 实现，但业务核心不变。

### 5.2 实施顺序

```
Phase 1: 基础设施
  12.1 → 12.2 → 12.3 → 12.4 → 12.5

Phase 2: 业务适配
  12.6 → 12.7 → 12.8 → 12.13 → 12.14

Phase 3: 前端 + 管理员
  12.9 → 12.10 → 12.11 → 12.12
```

### 5.3 交接对象

- **Architect agent** (`bmad-create-architecture`): 更新 Architecture 文档
- **PM agent** (`bmad-edit-prd`): 更新 PRD 文档
- **UX agent** (`bmad-create-ux-design`): 更新 UX Design
- **PM agent** (`bmad-create-epics-and-stories`): 创建 Epic 12 和适配 Story
- **Developer agent** (`bmad-dev-story`): 逐个实施 Story

### 5.4 成功标准

- [ ] 公共账户只能提交 public 任务（无可见性选择）
- [ ] 登录用户提交任务时默认 private，可通过开关切换为 public（切换时提示"该任务将向所有人展示"）
- [ ] 登录用户可查看单一任务列表：public 任务排前，private 任务排后，通过标签+卡片色调区分
- [ ] 任务所有者可在任务卡片上通过开关切换该任务的可见性（任务完成后也可操作）
- [ ] 公共账户超过 10 个任务自动删除最旧
- [ ] 个人账户超过 10 个任务时提示手动删除
- [ ] 任务 7 天自动过期清理，private 任务过期前邮件通知
- [ ] 未激活账户 1 天自动清理
- [ ] 管理员登录进入后台示例页面
- [ ] 现有所有功能不受影响

---

*提案版本: 1.0*
*创建日期: 2026-05-12*
