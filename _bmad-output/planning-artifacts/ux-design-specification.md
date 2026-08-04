# UX Design Specification - Xener生信算法Web应用

**Author:** Kip
**Date:** 2026-04-13
**Updated:** 2026-07-01

---

# 1. UX Discovery - 用户体验发现

## 1.1 项目背景理解

Xener生物信息学算法Web应用平台，用于植物单细胞转录组数据分析的细胞类型注释和细分。

## 1.2 核心用户需求分析

| 场景 | 用户目标 | 痛点 |
|------|---------|------|
| 提交注释任务 | 便捷上传数据并启动分析 | 需要编写代码操作 |
| 查看任务状态 | 了解任务执行进度 | 缺乏可视化界面 |
| 查看结果 | 分析UMAP可视化结果 | 结果分散在文件中 |
| 细分分析 | 对特定细胞簇深入分析 | 需要手动执行脚本 |
| 登录与验证 | 邮箱验证码登录（首次自动注册） | 无需密码，快速完成身份验证 |
| 提交私有任务 | 登录后提交仅自己可见的任务 | 需要任务隐私保护 |
| 管理员登录 | 管理员密码登录进入后台 | 后台管理入口 |
| Agent 简报与验收 | 审阅 Agent 自动生成的注释简报并确认 | 自动化流程中缺乏掌控感和信任 |
| Agent 协作调整 | 与 Agent 对话讨论并调整注释结果 | 不确定 Agent 注释依据，需要解释和干预 |
| Agent 细分建议 | 发现权重接近的 cluster 并执行细分 | 难以识别哪些 cluster 需要进一步细分 |

## 1.3 用户画像

**主要用户**: 生物信息学研究人员、植物学家、农业科研人员

**账户类型**:

| 类型 | 标识 | 权限 |
|------|------|------|
| 公共账户 | 未登录 | 查看/提交 public 任务，无可见性控制 |
| 个人账户 | 邮箱验证码登录 | 提交 public/private 任务，可见性 toggle，任务配额 |
| 管理员 | ADMIN_EMAILS + 密码 | 同个人账户 + 访问管理后台 `/admin` |

**特征**:
- 熟悉生物学概念和数据分析
- 可能不熟悉Python编程
- 需要处理大量单细胞数据
- 关注结果准确性和可解释性
- 部分用户有任务隐私需求（未发表数据保护）

---

# 2. Core Experience Design - 核心体验设计

## 2.1 信息架构

```
┌─────────────────────────────────────────────────────────────┐
│                      Xener Web应用                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─── 落地页 (/ — Landing) ─────────────────────────────┐  │
│  │  全屏营销首页 (hideNavHeader=true)                     │  │
│  │  区块: Hero → Schematic → Graph → Box → How → Cite   │  │
│  │  "Try" 导航链接 → /try                                │  │
│  └───────────────────────────────────────────────────────┘  │
│              │                                              │
│              ▼ 点击 "Try"                                   │
│  ┌─── 主页面 (/try — LabDashboard) ─────────────────────┐  │
│  ┌──────────┐  ┌────────────────────┐  ┌──────────┐  │  │
│  │ 左侧边栏 │  │ 中间区域           │  │ 右侧边栏 │  │  │
│  │ (240px)  │  │ (flex-1)           │  │ (400px)  │  │  │
│  │          │  │                    │  │          │  │  │
│  │ [+提交]  │  │ AssemblyLine       │  │ TaskForm │  │  │
│  │ 任务列表 │  │ UmapCanvas         │  │ 或       │  │  │
│  │ - label  │  │   +💡badges        │  │ TaskDetail│  │  │
│  │ - 日期   │  │ (el-empty 闲置态)  │  │          │  │  │
│  │ - 状态   │  │                    │  │          │  │  │
│  └──────────┘  └────────────────────┘  └──────────┘  │  │
│  └──────────────────────────────────────────────────────┘  │
│              │                                              │
│              ├── 点击"Browse Results" → /result/:taskId (ReportPage)     │
│              ├── 点击💡badge → /result/:taskId?cluster=X   │
│              │                                              │
│              ▼ (管理员)                                     │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  管理员后台 (/admin — AdminPage)                     │  │
│  │  Vue Router 守卫: requiresAdmin                      │  │
│  │  占位功能区域 (系统状态/用户管理/任务管理)             │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─── 结果报告页 (/result/:taskId — ReportPage) ──────┐  │
│  │  ┌────────────────────────────────────────────────┐  │  │
│  │  │ Header: "Results - {label}" + Cluster选择器    │  │  │
│  │  │ + 导出下拉                                      │  │  │
│  │  ├────────────────────────────────────────────────┤  │  │
│  │  │ Row1: 全量UMAP(正方形) │ 元信息                │  │  │
│  │  ├────────────────────────────────────────────────┤  │  │
│  │  │ Row2: Cluster UMAP    │ 权重表 | Best Homolo   │  │  │
│  │  ├────────────────────────────────────────────────┤  │  │
│  │  │ Row3: Evidence Table  │ 关系图                │  │  │
│  │  ├────────────────────────────────────────────────┤  │  │
│  │  │ Row4: 候选列表(ct1|ct2)│ 细分结果             │  │  │
│  │  └────────────────────────────────────────────────┘  │  │
│  │                               ← CurtainDrawer →     │  │
│  │  静默联动: Pinia store        (右侧毛玻璃窗帘)       │  │
│  │  委托-验收: 简报卡片 → 确认/调整                      │  │
│  │  两层调整: 局部(步骤6-7) / 全局(步骤1-5)              │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 2.2 页面流程

```
用户访问
    │
    ▼
┌──────────────────────────────────────────────────────┐
│          落地页 (/ — Landing)                        │
│  Hero + Schematic + Graph + Box + How + Cite        │
│  顶部固定导航栏 (blur背景)                            │
└──────────────────────────────────────────────────────┘
        │ 点击 "Try"
        ▼
┌──────────────────────────────────────────────────────┐
│          主页面 (/try — LabDashboard)               │
│  ┌──────┬──────────────────────┬──────────────────┐ │
│  │左栏  │ 中间区域             │ 右栏             │ │
│  │任务列│ AssemblyLine         │ TaskForm(无选中) │ │
│  │表    │ UmapCanvas(完成后)   │ TaskDetail(选中) │ │
│  │      │  +💡badges(细分建议) │                  │ │
│  └──────┴──────────────────────┴──────────────────┘ │
└──────────────────────────────────────────────────────┘
       │               ▲              │
       │ 点击"登录"    │ 登录成功     │ 点击"Browse Results"
       ▼               │              │
┌──────────────┐       │              │
│  LoginModal  │───────┘              │
│  (两步弹窗)  │                      │
└──────┬───────┘                      │
       │ 管理员登录成功               │
       ▼                              ▼
┌──────────────┐      ┌──────────────────────────────────────────────────┐
│  AdminPage   │      │ 结果报告页 /result/:taskId (ReportPage)           │
│  (/admin)    │      │ ┌──────────────────────────────────────────────┐ │
└──────────────┘      │ │ Header: "Results - {label}" + Cluster + 导出│ │
                       │ ├──────────────────────┬───────────────────────┤ │
                       │ │ 全量UMAP(正方形)      │ 元信息                │ │
                       │ ├──────────────────────┼───────────────────────┤ │
                       │ │ Cluster UMAP(正方形)  │ 权重表│Best Homolo   │ │
                       │ ├──────────────────────┼───────────────────────┤ │
                       │ │ Evidence Table        │ 关系图                │ │
                       │ ├──────────────────────┼───────────────────────┤ │
                       │ │ ct1候选│ct2候选       │ 细分结果              │ │
                       │ └──────────────────────┴───────────────────────┘ │
                       │                            ← CurtainDrawer →    │
                       │ 静默联动 (Pinia store)     (右侧毛玻璃窗帘)      │
                       │ 委托-验收: 简报→确认/调整循环                      │
                       │ 两层调整: 局部(6-7)/全局(1-5)                      │
                       └──────────────────────────────────────────────────┘
                                 │
                          💡badge 点击
                                 │ (LabDashboard)
                                 ▼
                      ┌──────────────────────────────────────┐
                       │ 跳转至报告页                           │
                       │ 自动选中对应 cluster                   │
                       │ 窗帘抽屉展开细分建议                   │
                      └──────────────────────────────────────┘
                                 │
                                 │ 点击 "← 返回"
                                 ▼
                      ┌──────────────────────────────────────┐
                      │ 回到主页面，保持选中                    │
                      │ (query.selectTask)                    │
                      └──────────────────────────────────────┘
```

## 2.3 交互设计原则

1. **渐进式披露**: 先展示核心信息，需要时再展开详情
2. **即时反馈**: 每个操作都有明确的loading或成功/失败提示
3. **容错设计**: 错误信息友好，提供解决建议
4. **一致性**: 相同操作在不同场景下行为一致
5. **单源真相**: 跨组件交互状态由 Pinia store 统一管理，所有 Section 组件直接读写 store，静默联动不自动滚动
6. **委托-验收**: Agent 自主执行后呈现简报供验收，用户始终拥有最终决策权
7. **锁定聚焦+可打断**: Agent 提及对象时自动聚焦可视化，用户可手动打断，打断后提供恢复路径；长页面中联动为静默高亮，不自动滚动
8. **对话-可视化双向联动**: 对话与可视化互为上下文，提及→高亮、点击→展开，降低认知切换成本；窗帘抽屉覆盖报告，半透明保证内容可见

---

# 3. Emotional Response Design - 情感响应设计

## 3.1 情绪触点设计

| 触点 | 用户情绪 | 设计响应 |
|------|---------|---------|
| 首次访问 | 好奇 | 落地页四步流水线演示 + 知识图谱示意 + 功能卡片 |
| 任务提交 | 期待 | 提交成功后列表自动刷新，任务出现在左侧 |
| 等待执行 | 焦虑 | AssemblyLine 六步进度可视化 + 状态点脉冲动画 + WebSocket实时推送 |
| 执行成功 | 满足 | UMAP自动淡入显示 + "Browse Results"按钮出现 |
| 执行失败 | 沮丧 | 错误信息内联显示在TaskDetail中 |
| 结果查看 | 成就 | 三种可视化视图切换 + 悬浮面板完整信息 + 下载支持 |
| Agent 简报呈现 | 信任/掌控 | 简报卡片清晰展示注释依据和置信度，用户验收后定稿 |
| Agent 协作调整 | 参与 | 对话中追问和调整，Agent 解释证据链，调整后自动更新简报 |
| Agent 细分建议 | 洞察 | 💡浮动徽标直观标注权重接近的 cluster，采纳后展示细分缩略图 |
| Agent LLM 降级 | 安心 | 降级横幅提示 Agent 不可用，结果可视化仍完整可用 |
| 全局调整后旧版对话 | 警觉 | 旧版警告横幅 + diff 高亮变更 cluster，避免用户参考过期信息 |

---

# 4. Visual Foundation - 视觉基础

## 4.1 整体风格

**设计方向**: Direction A (Deep Teal + Warm Amber) — 科学、可信赖

**设计令牌系统**: `design-tokens.css` 为唯一视觉令牌来源，所有组件通过 `var(--token-name)` 引用，零硬编码值。

**UI框架**: Element Plus (全量注册) + 全局CSS变量覆盖

**核心原则**:
- 清晰的数据展示优先于装饰性元素
- Deep Teal主色传达科学可信度
- Warm Amber强调色提供视觉焦点
- 高对比度文字确保可读性
- 充足的空白区域减少视觉负担

## 4.2 色彩方案

### 主色板 (Direction A)

| 用途 | 色值 | CSS变量 |
|------|------|---------|
| 主色 (Deep Teal) | #0D7377 | `--color-primary` |
| 主色悬停 | #0A5C5F | `--color-primary-hover` |
| 主色激活 | #084A4D | `--color-primary-active` |
| 主色浅色 | #E8F4F4 | `--color-primary-light` |
| 主色极浅 | #F0F8F8 | `--color-primary-lighter` |
| 强调色 (Warm Amber) | #F59E0B | `--color-accent` |
| 强调色悬停 | #D4890A | `--color-accent-hover` |
| 强调色浅色 | #FEF3CD | `--color-accent-light` |
| 次级强调 (Cyan) | #0891B2 | `--color-accent-secondary` |
| 成功色 | #10B981 | `--color-success` |
| 成功浅色 | #D1FAE5 | `--color-success-light` |
| 危险色 | #EF4444 | `--color-danger` |
| 危险浅色 | #FEE2E2 | `--color-danger-light` |
| 信息色 | #64748B | `--color-info` |

### 中性色板

| 用途 | 色值 | CSS变量 |
|------|------|---------|
| 页面背景 | #F8FAFC | `--color-bg` |
| 卡片/侧栏背景 | #FFFFFF | `--color-surface` |
| 边框 | #E2E8F0 | `--color-border` |
| 浅边框 | #F1F5F9 | `--color-border-light` |
| 强边框 | #CBD5E1 | `--color-border-strong` |
| 主文本 | #0F172A | `--color-text` |
| 次级文本 | #475569 | `--color-text-secondary` |
| 弱化文本 | #94A3B8 | `--color-text-muted` |
| 反色文本 | #FFFFFF | `--color-text-inverse` |

### 状态点颜色

| 状态 | 色值 | CSS变量 |
|------|------|---------|
| 完成 (finished) | #10B981 | `--color-status-finished` |
| 失败 (failed) | #EF4444 | `--color-status-failed` |
| 运行中 (running) | #F59E0B (脉冲动画) | `--color-status-running` |
| 上传中 (uploading) | #F59E0B (静态) | `--color-status-uploading` |
| 排队 (queued/init) | #94A3B8 | `--color-status-queued` |
| 超时 (timeout) | #D97706 | `--color-status-timeout` |

### 可见性色彩

| 用途 | 色值 | 说明 |
|------|------|------|
| 公开任务边框 | #CBD5E0 | Public 任务卡片左边框 |
| 公开标签文字 | #94A3B8 | "Public" 标签文字色 |
| 私有任务边框 | #0D7377 | Private 任务卡片左边框 |
| 私有任务背景 | #E8F4F4 | Private 任务卡片背景色 |
| 私有标签文字 | #0D7377 | "Private" 标签文字色 |
| Toggle激活 | #0D7377 | Toggle 开关 active 状态 |
| Toggle未激活 | #CBD5E1 | Toggle 开关 inactive 状态 |

### 登录弹窗色彩

| 用途 | 色值 | 说明 |
|------|------|------|
| 验证码输入格边框 | #CBD5E1 | 默认状态 |
| 验证码输入格聚焦 | #0D7377 | 聚焦状态 |
| 倒计时文字 | #94A3B8 | 禁用状态 |
| 倒计时链接 | #0D7377 | 可点击状态 |
| 成功提示 | #10B981 | "验证码已发送" |
| 错误提示 | #EF4444 | "验证码错误或已过期" |
| 提示文字 | #94A3B8 | "首次使用将自动创建账户" |

### 节点类型色彩 (共享模块 node-display.js)

| 节点类型 | 色值 | 说明 |
|---------|------|------|
| Gene | #7FC8C9 | 浅青色 |
| Homolo | #F59E0B | 琥珀色 (同accent) |
| Celltype | #E63946 | 红色 |

### Agent 对话栏色彩

| 用途 | 色值 | CSS变量 | 说明 |
|------|------|---------|------|
| Agent 面板背景 | #F0F8F8 | `--color-agent-bg` | 同primary-lighter |
| Agent 消息气泡背景 | #FFFFFF | `--color-agent-bubble` | 白底 |
| Agent 消息气泡边框 | #E2E8F0 | `--color-agent-bubble-border` | 同border |
| 用户消息气泡背景 | #E8F4F4 | `--color-user-bubble` | 同primary-light |
| 简报卡片左边框 | #F59E0B | `--color-briefing-accent` | 琥珀强调 |
| 简报卡片背景 | #FFFBF0 | `--color-briefing-bg` | 暖白 |
| 命令芯片背景 | #E8F4F4 | `--color-chip-bg` | 同primary-light |
| 命令芯片边框 | #0D7377 | `--color-chip-border` | 同primary |
| 命令芯片文字 | #0D7377 | `--color-chip-text` | 同primary |
| 降级横幅背景 | #FEF3CD | `--color-degradation-bg` | 同accent-light |
| 降级横幅边框 | #F59E0B | `--color-degradation-border` | 同accent |
| 降级横幅文字 | #92400E | `--color-degradation-text` | 深棕 |
| 旧版警告背景 | #FEF3CD | `--color-stale-bg` | 同accent-light |
| 旧版警告文字 | #92400E | `--color-stale-text` | 深棕 |
| 浮动徽标背景 | #F59E0B | `--color-badge-bg` | 同accent |
| 浮动徽标文字 | #FFFFFF | `--color-badge-text` | 白 |
| 恢复聚焦按钮 | #0D7377 | `--color-focus-restore` | 同primary |
| 流式光标 | #0D7377 | `--color-streaming-cursor` | 同primary |

### 细胞类型色彩 (UMAP)

使用 `d3.scaleOrdinal(d3.schemeCategory10)` 动态分配，单源真相由 Pinia store (`useReportStore`) 管理，传递给 UmapCanvas 和各 Section 组件。

### 窗帘抽屉色彩 (CurtainDrawer)

| 用途 | 色值 | CSS变量 | 说明 |
|------|------|---------|------|
| 窗帘背景 | rgba(255,255,255,0.15) | `--color-curtain-bg` | 半透明白底 |
| 窗帘毛玻璃模糊 | blur(20px) | `--curtain-blur` | backdrop-filter |
| 窗帘左边框 | rgba(255,255,255,0.25) | `--color-curtain-border` | 细线分隔 |
| 窗帘阴影 | -4px 0 24px rgba(15,23,42,0.08) | `--shadow-curtain` | 左侧投影 |
| 拖拽手柄 | rgba(13,115,119,0.3) | `--color-curtain-handle` | 半透明主色 |
| 拖拽手柄悬停 | rgba(13,115,119,0.6) | `--color-curtain-handle-hover` | 主色加深 |
| 边缘触发区 | transparent | — | 右边缘 20px 宽不可见区域 |

## 4.3 字体方案

| 用途 | 字体 | CSS变量 |
|------|------|---------|
| 无衬线 | Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif | `--font-sans` |
| 等宽 | ui-monospace, JetBrains Mono, Fira Code, Menlo, Consolas, monospace | `--font-mono` |

### 字号系统

| Token | 大小 | 适用场景 |
|-------|------|---------|
| `--font-size-xs` | 11px | 极小标注 |
| `--font-size-sm` | 12px | 辅助文本 |
| `--font-size-base` | 14px | 正文文本 |
| `--font-size-lg` | 16px | 小标题 |
| `--font-size-xl` | 18px | 卡片标题 |
| `--font-size-2xl` | 24px | 页面标题 |
| `--font-size-3xl` | 32px | 大标题 |
| `--font-size-4xl` | 40px | 落地页Hero |

### 字重

| Token | 字重 | 适用场景 |
|-------|------|---------|
| `--font-weight-normal` | 400 | 正文 |
| `--font-weight-medium` | 500 | 按钮、强调 |
| `--font-weight-semibold` | 600 | 标题 |
| `--font-weight-bold` | 700 | 落地页 |

## 4.4 间距系统

```
基础间距单位: 4px
所有间距通过 CSS 变量引用:

--space-1:   4px   (紧凑元素间距)
--space-2:   8px   (组件内部间距)
--space-3:  12px
--space-4:  16px   (组件之间间距)
--space-5:  20px
--space-6:  24px   (卡片内部边距)
--space-8:  32px   (页面区块间距)
--space-10: 40px
--space-12: 48px   (页面整体间距)
```

### 圆角

| Token | 值 | 适用场景 |
|-------|-----|---------|
| `--radius-sm` | 4px | 输入框 |
| `--radius-md` | 6px | 按钮 |
| `--radius-lg` | 8px | 卡片 |
| `--radius-xl` | 12px | 弹窗 |
| `--radius-full` | 9999px | 圆形元素 |

## 4.5 阴影系统

| Token | 值 | 适用场景 |
|-------|-----|---------|
| `--shadow-sm` | 0 1px 2px rgba(15,23,42,0.05) | 微弱浮起 |
| `--shadow-md` | 0 4px 12px rgba(15,23,42,0.08) | 卡片悬停 |
| `--shadow-lg` | 0 8px 24px rgba(15,23,42,0.12) | 弹窗 |
| `--shadow-xl` | 0 12px 36px rgba(15,23,42,0.16) | Dialog |

## 4.6 过渡动画

| Token | 值 | 适用场景 |
|-------|-----|---------|
| `--transition-fast` | 150ms ease | 悬停、按钮 |
| `--transition-normal` | 200ms ease | 状态变化、页面切换 |
| `--transition-slow` | 300ms ease | 面板展开 |

---

# 5. Component Design - 组件设计

## 5.0 落地页 (Landing.vue — 路由 `/`)

### 5.0.1 整体布局

全屏营销首页，`hideNavHeader=true`，顶部固定半透明导航栏 (`backdrop-filter: blur(8px)`)，含锚点导航和 "Try" 链接。

### 5.0.2 区块结构

| 区块 | 内容 |
|------|------|
| **Hero** | 四步流水线卡片 (init/markers/weights+homolo/annotation)，展示 done/running/queued 状态 + terminal风格命令输出 |
| **Schematic** | 手工SVG UMAP散点图 (~110点/6聚类) + cluster图例 + CSV预览 + 低置信度半透明点 |
| **Graph** | 知识子图SVG (物种根→gene→homolo聚合→celltype) + 边权重标签 + 节点类型图例 |
| **Box** | 三列网格 (Input/Pipeline/Output) |
| **How** | 四段描述各流水线步骤 |
| **Cite** | 占位引用块 (论文审稿中) |
| **Footer** | 品牌标识 + 区块链接 + 回到顶部按钮 + 版权 |

### 5.0.3 特殊设计

- 跳转链接 (skip-link) 用于无障碍
- running状态点脉冲动画；终端光标闪烁动画
- `prefers-reduced-motion` 禁用所有动画
- 注释为中文

## 5.1 主页面 (LabDashboard.vue — 路由 `/try`)

### 5.1.1 整体布局

```
┌──────────────────────────────────────────────────────────────┐
│  NavHeader (品牌标识 + 返回按钮 + 用户状态区)                │
├──────────┬────────────────────────────┬──────────────────────┤
│ 左栏     │ 中间区域                   │ 右栏                 │
│ (240px)  │ (flex-1)                   │ (400px)              │
│          │                            │                      │
│ [+ 提交] │  无选中: el-empty           │ 无选中: TaskForm     │
│ LeftSide │  选中运行中: AssemblyLine   │ 选中:   TaskDetail  │
│ bar      │  选中完成: AssemblyLine     │                      │
│          │            + UmapCanvas     │                      │
│          │                            │                      │
└──────────┴────────────────────────────┴──────────────────────┘
```

### 5.1.2 导航头部 (NavHeader.vue)

- 左侧: 品牌SVG标识 (可点击 → `/`)，标题 "Xenologous Evidence-based Network Resolver"
- 条件显示: 返回按钮 (仅 ResultPage)
- 右侧: 用户状态区 (已登录: 邮箱+登出按钮; 未登录: 登录按钮)
- **LanguageSwitcher 组件存在但故意不渲染** — 产品决策: 当前仅英文界面
- Emits: `login-click`, `logout`

### 5.1.3 左侧边栏 (LeftSidebar.vue)

```
┌──────────────────┐
│ [+ Submit New]   │  ← 主色按钮，固定顶部
├──────────────────┤
│                  │
│ 任务列表          │
│ ┌──────────────┐ │
│ │ PRJNA662627  │ │  ← 选中态: 浅青背景 #E8F4F4
│ │ 2026-05-26   │ │     左边框 #0D7377
│ │ ● Running    │ │
│ └──────────────┘ │
│ ┌──────────────┐ │
│ │ Leaf_Analysis│ │
│ │ 2026-05-25   │ │
│ │ ● Success    │ │
│ └──────────────┘ │
└──────────────────┘
```

**设计规格:**
- 宽度: 240px，高度100%
- 顶部固定 "Submit New Task" 按钮，宽度100%
- 任务项展示: `label` + `提交日期(降序)` + `状态点` + `可见性标签`
- 选中任务: 左边框高亮 + 浅青背景
- 任务排序: public在前，private在后，同可见性按submitTime降序
- 排队中任务：显示预估等待时间（来自 `GET /api/queue/status` 的 `estimated_wait_s` 字段），格式为 "≈ X min"
- 点击任务 → 右栏切换到TaskDetail，中栏加载进度/UMAP
- 点击"+"按钮 → 中栏显示el-empty，右栏显示TaskForm
- Props: `tasks`, `selectedTaskId`, `loading`
- Events: `task-select`, `submit-click`

### 5.1.4 中间区域 — AssemblyLine + UmapCanvas

**AssemblyLine.vue** — 流水线进度可视化:

```
┌──────────────────────────────────────────────────────┐
│  🔬 ──→ ⚖️ ──→ 🔄 ──→ 🎯 ──→ ✏️ ──→ 💾    │
│  Init   Weight Mapping TopK  Annot.  Saving   │
│         ↑NPC (当前位置)                               │
│                                                      │
│  闲置状态: "Submit a task to begin analysis"          │
└──────────────────────────────────────────────────────┘
```

- 六工位 (Emoji图标): Init → Weight → Mapping → TopK → Annotation → Saving + Done旗帜
- 工位状态: `finished` (绿色背景+勾), `running` (主色背景+缩放+脉冲箭头+阴影), `pending` (灰色)
- `compact` 模式: 完成任务时收缩，减小padding和图标
- Props: `taskStatus`, `stepName`, `compact`

**UmapCanvas.vue** — Canvas渲染UMAP散点图:

- **渲染**: 原生Canvas (非SVG/D3)，性能适合大数据集
- **交互**: `d3.zoom()` 缩放/平移 (scale extent 0.2-10)，双击重置
- **悬停**: D3四叉树最近点查找 (30ms节流)，显示Cluster ID + Cell Type
- **图例**: 可拖拽图例框 (mousedown/touchstart开始)，点击切换单celltype高亮 (非高亮点0.15透明度)
- **小地图**: 140×90px，灰色全局点 + 彩色选中cluster点
- **模式**: 受控模式 (ResultPage驱动highlight prop) / 非受控模式 (LabDashboard自管理)
- **💡浮动徽标 (LabDashboard + ResultPage)**: Agent 检测到权重接近 cluster (top-2 celltype init_weight 比值 > 0.5) 时，UMAP 上对应 cluster 质心旁显示💡徽标
  - 徽标样式: 20×20px 琥珀色圆形，白色💡图标，微弱脉冲动画
  - 悬停: tooltip "Cluster X: Close annotation weights — Click to view suggestion"
  - 点击 (LabDashboard): 导航至 `/result/:taskId?cluster=X`，自动选中对应 cluster 并展开 Agent 细分建议
  - 点击 (ResultPage): 选中对应 cluster + Agent 对话栏展开细分建议
  - 用户采纳/拒绝建议后徽标消失
- **响应式**: ResizeObserver + 150ms防抖重绘
- **居中**: 均值中心 + 20%边距
- **DPR感知**: Canvas像素比适配
- Props: `taskId`, `umapData`, `filterCluster`, `highlight`, `colorMap`, `showLegend`

### 5.1.5 右侧边栏 (RightSidebar.vue)

容器组件，宽度400px:
- 无选中任务 → 渲染 `TaskForm`
- 有选中任务 → 渲染 `TaskDetail`
- Props: `selectedTask`, `isLoggedIn`, `toggleLoading`, `isTaskOwner`

## 5.2 任务提交表单 (TaskForm.vue — 右侧边栏内联)

### 5.2.1 整体布局

表单直接嵌入右侧边栏，非弹窗模式:

```
┌──────────────────────────────┐
│  Submit New Task              │
├──────────────────────────────┤
│  ┌─────────┐ ┌─────────┐    │
│  │ H5AD    │ │ FASTA   │    │
│  │FileUpload│ │FileUpload│   │
│  └─────────┘ └─────────┘    │
│                              │
│  Organ Type:  [▼ Select]    │
│  Ref Species: [▼ Multi]     │
│  Cluster Key: [leiden     ] │
│  Task Label:  [Input      ] │
│                              │
│  Visibility: [===●=====]    │  ← 仅登录用户
│                              │
│     [Cancel]    [Submit]     │
└──────────────────────────────┘
```

### 5.2.2 组件规格

**FileUpload.vue** — 拖拽上传组件:
- `el-upload` drag模式，单文件限制
- 格式验证 (h5ad: .h5ad, fasta: .fa/.fasta)
- 大小验证 (默认1024MB上限)
- 文件信息显示 (文件名+大小) + 移除按钮
- 拖拽状态高亮
- Exposes: `getFile()`, `clearFile()`

**下拉菜单 (Organ Type)**:
- 数据来源: `GET /api/config/options`
- 单选 el-select

**多选下拉菜单 (Reference Species)**:
- 数据来源: `GET /api/config/options`
- el-select multiple，已选计数显示

**文本输入框**:
- Cluster Key: 默认 "leiden"
- Task Label: 500ms防抖异步唯一性校验 (`POST /api/config/validate-label`)

**可见性 Toggle (仅登录用户)**:
- 登录用户: 显示 el-switch，默认位置 "Private"
- 公共账户: 不显示 toggle + 提示 "未登录状态下提交的任务为公共任务"
- 切换至 public 时弹出 `ElMessageBox.confirm` 确认

**提交流程**:
1. 表单验证
2. `uploadFiles()` — 支持>100MB分块上传 (5MB chunks, 可恢复, 3次重试)
3. `createTask()` — `POST /api/tasks`
4. 成功 → 重置表单 + emit `submit-success`
- 配额错误 "任务数量已达上限" 特殊处理

### 5.2.3 验证规则

| 字段 | 验证规则 | 错误提示 |
|------|---------|---------|
| h5ad文件 | 必填，.h5ad格式 | "请上传h5ad文件" |
| fasta文件 | 必填，.fa/.fasta格式 | "请上传fasta文件" |
| 组织类型 | 必选 | "请选择组织类型" |
| 参考物种 | 至少选择1个 | "请至少选择一个参考物种" |
| Cluster Key | 默认值leiden | - |
| 任务标签 | 必填，唯一性检查 | "标签不能为空" / "标签已存在" |
| 可见性 | (登录用户) private↔public | 切换public时确认提示 |

## 5.3 任务详情 (TaskDetail.vue — 右侧边栏内联)

```
┌──────────────────────────────┐
│  Task Detail                  │
├──────────────────────────────┤
│  Label: PRJNA662627          │
│  Submitted: 2026-05-26 14:30│
│  Organ: Leaf                │
│  Species: Oryza sativa, ... │
│                              │
│  Status: ● Running  [3/6]   │
│  ████████░░░░░░ 60%         │
│  Current: Computing weights  │
│  (错误时: 红色错误信息)       │
│                              │
│  ┌─────────────────────────┐ │
│  │    Browse Results       │ │  ← 主色按钮 → /result/:taskId
│  └─────────────────────────┘ │
│                              │
│  [Download xener_result]    │  ← 新标签页打开下载
│                              │
│  Visibility: Public [●===]  │  ← 仅任务所有者可见
└──────────────────────────────┘
```

**设计规格:**
- 信息区: label, submit time, organ, species
- 状态区: 状态点+文字+进度条+步骤名+错误信息
- 操作区: Browse Results按钮 (主色，跳转 `/result/:taskId`) + Download按钮
- 可见性区: el-switch (仅任务所有者 `task.user_id === currentUser.id`)
- 错误状态: 进度条显示 exception/warning 样式

## 5.4 结果报告页 (ReportPage.vue — 路由 `/result/:taskId`)

### 5.4.1 整体布局

独立全屏长页面（非弹窗），`hideNavHeader: true`。实验报告风格的垂直长页面 + 右侧窗帘抽屉。

```
┌─ ReportHeader ─────────────────────────────────────────────────┐
│  Results - {taskDetail.label}            [Cluster 选择器] [导出▼]│
├────────────────────────────┬───────────────────────────────────┤
│                            │                                   │
│  全量 UMAP (正方形)         │  元信息 (MetaInfo)                │
│  UmapCanvas                │  organ / species / cluster_key    │
│  :filter-cluster=null      │  submitTime / ...                 │
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│                            │ ┌─────────────┬─────────────────┐│
│  当前 cluster UMAP         │ │ 权重表       │ Best Homolo     ││
│  (正方形)                  │ │ WeightTable  │ BestHomoloTable ││
│  UmapCanvas                │ │             │                 ││
│  :filter-cluster=selected  │ └─────────────┴─────────────────┘│
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│                            │                                   │
│  Evidence Table            │  关系图                           │
│  EvidenceTable             │  GeneCelltypeGraph                │
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│ ┌────────────┬────────────┐│                                   │
│ │ celltype1  │ celltype2  ││  细分结果                         │
│ │ Candidate  │ Candidate  ││  SubclusterPanel                 │
│ │ List       │ List       ││  (subcluster UMAP + 保存按钮)     │
│ └────────────┴────────────┘│                                   │
└────────────────────────────┴───────────────────────────────────┘

                    ← CurtainDrawer (覆盖层) →
```

**布局规格**:
- 行间间距: 0px
- 行间分隔: 1px solid var(--color-border)
- 列间距: 16px
- 左右列宽比: 50% : 50%
- UMAP 容器: aspect-ratio: 1/1 (正方形)
- 页面最大宽度: 1440px, 居中
- 页面左右 padding: 24px
- 行内 padding: 16px

**核心设计变化** (vs 旧 ResultPage):
- 视图从互斥切换 (UMAP/Graph/Table 三选一) → 长页面同时可见
- FloatingPanel 拆散，内容分发到各 Section 内部
- ViewSwitcher 删除
- Agent 对话栏从左侧固定 320px → 右侧窗帘抽屉 (半透明毛玻璃)
- 状态管理从 ResultPage props/emit → Pinia store

### 5.4.2 跨组件交互架构 (Pinia Store)

所有跨组件状态由 Pinia store (`useReportStore`, `frontend/src/stores/report.js`) 统一管理:

| 状态 | 类型 | 驱动组件 | 消费组件 |
|------|------|---------|---------|
| `activeHighlight` | celltype高亮 | UmapCanvas图例 / WeightTable行 / Agent对话提及 | 全量UMAP + Cluster UMAP + EvidenceTable |
| `graphUpstreamCelltype` | 图展开哪个celltype | WeightTable行点击 / EvidenceTable celltype点击 / Graph节点点击 / Agent对话提及 | GeneCelltypeGraph (State2) + EvidenceTable (聚拢) |
| `highlightPath` | {gene, homolo, celltype} | BestHomoloTable行点击 / Agent对话提及 | GeneCelltypeGraph (State3) + EvidenceTable |
| `celltypeColorMap` | d3.scaleOrdinal(schemeCategory10) | store computed | UmapCanvas + WeightTable + CandidateList + CurtainDrawer |
| `selectedCluster` | 当前选中cluster | ReportHeader cluster选择器 / 💡badge点击 / Agent对话 | UmapCanvas (cluster UMAP) + WeightTable + GeneCelltypeGraph + EvidenceTable |
| `bestHomoloList` | 最佳同源列表 | store computed | BestHomoloTable |
| `agentFocusTarget` | Agent 建议的聚焦对象 | CurtainDrawer (对话提及) | UmapCanvas (锁定聚焦) |
| `userBrokeFocus` | boolean | UmapCanvas (用户手动操作) | CurtainDrawer (显示恢复按钮+命令芯片) |

**静默联动**: 操作某 Section 只改变共享状态，所有 Section 同步高亮/聚焦，不自动滚动。

**Toggle行为**: 点击同一celltype/行 → 折叠; 点击不同 → 切换。

**双向联动协议**:
- **对话→报告**: Agent 消息中提及 cluster/gene/celltype → `store.setHighlight()` / `store.expandCelltype()` / `store.selectCluster()` → 报告中对应 Section 静默高亮
- **报告→对话**: 用户点击报告中的对象 → `store.setHighlight()` → CurtainDrawer 命令芯片更新 + 恢复聚焦按钮显示
- **恢复聚焦**: 用户点击 "Restore Agent Focus" → `userBrokeFocus = false` → UMAP 恢复至 `agentFocusTarget`

### 5.4.3 数据获取

| 调用 | 端点 | 触发时机 |
|------|------|---------|
| `fetchTaskDetail()` | GET `/api/tasks/:taskId` | 页面加载 |
| `fetchClusters()` | GET `/api/tasks/:taskId/result/clusters` | 页面加载 (数值排序) |
| `fetchViewData()` | GET umap + gene-graph (并行) | cluster切换 (静默，无loading闪) |
| `fetchWeights()` | GET `/api/tasks/:taskId/result/celltype-weight` | WeightTable 展开且 selectedCluster 有值 |

**Watch架构**: taskId变化 → 完整 `loadPageData()` (含loading); selectedCluster变化 → 仅静默 `fetchViewData()` (不重新fetchClusters)。

### 5.4.4 ReportHeader

- 高度: 48px, 背景: var(--color-surface), 底边框: 1px solid var(--color-border)
- 左侧: 标题 "Results - {taskDetail.label}"
- 右侧: Cluster 选择器 (el-select) + 导出下拉按钮
- 导出下拉菜单项:
  - 导出 UMAP (SVG)
  - 导出 Graph (SVG)
  - 导出 Table (SVG)
  - ────────────
  - 导出整页 (PDF)

### 5.4.5 Section 组件

**SectionOverview (Row 1)**:
- 左栏: UmapCanvas (`:filter-cluster=null`, `:show-legend`, `:highlight`, 正方形容器)
- 右栏: MetaInfo — key-value 纵向列表 (organ, species, cluster_key, submitTime, clusters数, celltypes数, 下载ZIP按钮)

**SectionCluster (Row 2)**:
- 左栏: UmapCanvas (`:filter-cluster=selectedCluster`, 正方形容器)
- 右栏: 权重表 + Best Homolo 并排 (50:50, gap: 12px)
  - WeightTable: celltype + init_weight (weight bar 可视化), 行点击 → `store.expandCelltype(celltype)`
  - BestHomoloTable: gene + best homolo, 行点击 → `store.setHighlightPath({gene, homolo})`

**SectionEvidence (Row 3)**:
- 左栏: EvidenceTable (min-height 400px, 自适应高度)
- 右栏: GeneCelltypeGraph (min-height 400px, 自适应高度)

**SectionSubcluster (Row 4)**:
- 左栏: 两列 CandidateList (celltype1 / celltype2), 点击 → 设置 `store.subclusterCelltype1/2`
- 右栏: SubclusterPanel — 生成细分按钮 + 保存到全局按钮 + 细分 UMAP Canvas (正方形)

### 5.4.6 GeneCelltypeGraph.vue — 三态显示模型

| 状态 | 触发 | 显示内容 |
|------|------|---------|
| State 1 (默认) | 初始加载 | 仅celltype节点可见 |
| State 2 (展开) | `showAllUpstream` 设置 | 展开celltype的所有上游gene+homolo路径 + 全部celltype节点 |
| State 3 (高亮路径) | `highlightPath` 设置 | 特定gene→homolo→celltype路径高亮，其余暗淡 |

**技术规格:**
- D3 force simulation (charge/link/center/collision/weak centering)
- 解析GEXF和简单XML格式
- 展开/折叠保持节点位置 (低alpha柔和落定)
- 缩放/平移: `d3.zoom()` (0.1-4)
- 有向边箭头标记，边颜色按权重梯度
- 节点颜色/半径: 共享 `node-display.js` 模块
- SVG导出方法 (原生 SVG, 直接序列化 DOM)
- ResizeObserver响应式
- Props: `data`(XML), `width`/`height`, `baseColor`(#0D7377), `showAllUpstream`, `highlightPath`

### 5.4.7 EvidenceTable.vue — 三列证据表

- **始终展开模式**: 所有三列节点始终显示，选择仅将高亮节点聚拢到列中心并暗淡其余
- **列顺序优化**: 重心法 (barycenter) 交叉减少
- **聚焦系统**: `computeTableHighlight` 根据共享状态+本地 `selectedNode` 决定高亮集，动画过渡重定位节点，非高亮0.18透明度
- **垂直拖拽**: 列内节点可拖拽重排序
- **交互**:
  - celltype节点点击 → `store.expandCelltype(celltype)` (驱动共享 graphUpstreamCelltype)
  - gene/homolo点击 → 本地 `selectedNode` (仅table内部)
- **箭头标记**: gene→homolo (teal), homolo→celltype (amber)
- **粘性头部**: 列标签固定
- Props: `taskId`, `filterCluster`, `evidenceData`, `graphUpstream`, `highlightPath`

### 5.4.8 矢量导出机制

**逐 Section 导出**:

| Section | 导出方法 | 格式 | 文件名 |
|---------|---------|------|--------|
| UMAP (全量/cluster) | `UmapCanvas.exportSVG()` — Canvas 重绘为 SVG | SVG | `{taskId}_umap_full.svg` / `{taskId}_umap_cluster{N}.svg` |
| Graph | 序列化 SVG DOM + 内联 CSS | SVG | `{taskId}_gene_graph.svg` |
| Table | 序列化 SVG DOM + 内联 CSS | SVG | `{taskId}_evidence_table.svg` |

**整页 PDF 导出**: 使用浏览器打印 API (`window.print()`) + 打印专用 CSS (`@media print`)。零依赖，全矢量，排版与页面一致。

```css
@media print {
  .curtain-drawer, .drag-handle, .export-dropdown { display: none !important; }
  .report-grid { max-width: none; padding: 0; }
  .report-row { break-inside: avoid; page-break-inside: avoid; }
  body { background: white; }
}
```

### 5.4.9 UmapCanvas 改造

- **正方形约束**: 父容器 CSS `aspect-ratio: 1/1; width: 100%`，UmapCanvas 的 ResizeObserver 自动适配
- **Minimap**: 新增 `showMinimap` prop (default: false)，报告模式不显示
- **exportSVG() 方法** (路线 B): 正常用 Canvas 渲染保证性能，导出时用 SVG 重绘一版矢量输出。使用与 Canvas render 相同的 scales 和 data，逐点创建 SVG `<circle>` 元素 + legend
- **defineExpose**: `{ exportPNG, exportSVG }`

## 5.5 登录弹窗 (LoginModal.vue)

### 5.5.1 整体布局

两步弹窗，Teleport到 `<body>`:

**步骤一：输入邮箱**
- 邮箱输入框
- "Send Code" 按钮 (主色背景)
- 提示: "首次使用将自动创建账户"

**步骤二：输入验证码**
- 邮箱显示 + "Modify" 按钮 (回到步骤一)
- "验证码已发送至您的邮箱" 成功提示
- 6格独立输入框 (48×56px, 24px等宽字体)
  - 自动跳转: 输入一位后聚焦下一格
  - 支持粘贴: 6位数字自动填入 (pastingLock防竞态)
  - Backspace回退
- "Login" 按钮
- "Resend" 链接 + 60秒倒计时

### 5.5.2 组件规格

- 弹窗: transition (scale + opacity)，`aria-modal`
- 遮罩: `--el-overlay-color` (rgba(15,23,42,0.5))
- 关闭方式: X按钮 / 遮罩点击 / Escape键
- 焦点管理: 打开时overlay聚焦，发送验证码后首格聚焦
- Props: `visible` (v-model boolean)
- API: `authApi.sendCode()` → `authApi.login()`

## 5.6 管理员后台 (AdminPage.vue — 路由 `/admin`)

- Vue Router路由，`meta.requiresAdmin` 守卫
- `beforeEach` 检查 `is_admin`，非管理员重定向 `/try`
- 三个虚线边框占位卡片: System Status / User Management / Task Management
- 所有卡片: "Specific admin features will be implemented in upcoming iterations."
- 返回主页链接

## 5.7 AI 窗帘抽屉 (CurtainDrawer.vue — 报告页面右侧覆盖层)

### 5.7.1 整体布局

AI 窗帘为报告页面的覆盖层组件，从右侧滑出，半透明毛玻璃效果，覆盖在报告内容上方。

```
┌─────────────────────────────┐  ← 页面右边缘
│         │                   │
│  报告    │  ║  AI 对话窗栏   │
│  内容    │  ║  (毛玻璃)      │
│  (可见)  │  ║               │
│         │  ║  [对话内容]    │
│         │  ║               │
│         │  ║               │
│         │  ║               │
└─────────│──╨───────────────┘
           ↑
        拖拽手柄
```

**窗栏交互**:
- **展开**: 鼠标移入右边缘 20px 触发区 → 显示拖拽手柄 → 向左拖拽拉出窗栏
- **收回**: 拖拽手柄向右推回 / 点击窗栏外区域 → 窗栏关闭
- **保持**: 拖拽手柄拉出后窗栏停在任意位置，不自动收回
- **吸合**: 宽度拖到 < minWidth (320px) → 自动吸合到 0 (关闭)

**窗栏样式**:
- position: fixed, top: 0, right: 0, height: 100vh
- background: var(--color-curtain-bg) (半透明白)
- backdrop-filter: var(--curtain-blur) (blur 20px)
- border-left: 1px solid var(--color-curtain-border)
- box-shadow: var(--shadow-curtain)
- z-index: 200

**拖拽手柄**:
- position: absolute, left: -4px, top: 0, width: 8px, height: 100%
- cursor: col-resize
- 默认: rgba(13,115,119,0.3)
- 悬停: rgba(13,115,119,0.6), width 展至 12px

**尺寸约束**:
- minWidth: 320px
- maxWidth: window.innerWidth * 0.6

### 5.7.2 对话内容

窗栏内部布局与原 AgentChatPanel 一致，混合式布局：讨论用气泡，简报/调整结果用独立可展开卡片。

```
┌────────────────────────────────┐
│ Cluster: 3              [收起] │  ← Header: 当前 cluster ID + 收起按钮
├────────────────────────────────┤
│ ⚠️ Results updated              │  ← 旧版警告横幅 (条件性)
│ since last discussion           │
│ [View Changes]                  │
├────────────────────────────────┤
│                                │
│ ┌─ Briefing Card ────────────┐│  ← 简报卡片 (全宽，可展开/折叠)
│ │ Overview                    ││    琥珀左边框 + 暖白背景
│ │ Cluster 0: X ✓             ││
│ │ Cluster 3: Y ⚠️            ││    ← 置信度 + quality gate
│ │ Cluster 5: Z 💡            ││    ← 💡表示细分建议
│ │ [Confirm] [Adjust]         ││
│ └─────────────────────────────┘│
│                                │
│ 🤖 Agent message               │  ← Agent 气泡 (左对齐, 白底+边框)
│                                │
│        User msg ◀────         │  ← 用户气泡 (右对齐, primary-light背景)
│                                │
│ 🤖 Agent reply...█            │  ← 流式渲染中 (光标闪烁)
│                                │
├────────────────────────────────┤
│ [Refine cluster 5]             │  ← 命令芯片组 (条件性)
│ [Adjust cluster 5]             │
│ [Why cluster 5 as X?]          │
├────────────────────────────────┤
│ ┌────────────────────┐        │
│ │ Ask Agent...       │        │  ← 输入框
│ └────────────────────┘        │
│ [Send]                         │
├────────────────────────────────┤
│ [⟲ Restore Focus]             │  ← 恢复聚焦按钮 (条件性)
└────────────────────────────────┘
```

### 5.7.3 消息类型

| 类型 | 对齐 | 背景 | 边框 | 特征 |
|------|------|------|------|------|
| 用户气泡 | 右 | `--color-user-bubble` (#E8F4F4) | 无 | 圆角，用户头像首字母 |
| Agent 气泡 | 左 | `--color-agent-bubble` (#FFFFFF) | `--color-agent-bubble-border` (#E2E8F0) | 圆角，🤖 图标 |
| 简报卡片 | 全宽 | `--color-briefing-bg` (#FFFBF0) | 左边框 `--color-briefing-accent` (#F59E0B) | 可展开/折叠，结构化内容 |
| 调整结果卡片 | 全宽 | #FFFFFF | 左边框 success/danger | 局部调整=绿色, 全局调整=琥珀色 |
| 系统消息 | 居中 | 无 | 无 | `--color-text-muted` 弱化文字，如 "Session restored" |

### 5.7.4 简报卡片 (BriefingCard)

Agent 注释完成后自动生成的结构化简报，作为特殊消息嵌入对话流。

**结构**:
```
┌────────────────────────────────┐
│ 📋 Annotation Briefing    [▼] │  ← 可折叠 header
├────────────────────────────────┤
│                                │
│ Overall: 8 clusters annotated │  ← 整体概览
│ Quality Gate: 2 warnings      │
│                                │
│ ┌────────────────────────────┐ │
│ │ Cluster 0: mesophyll  ✓   │ │  ← 各 cluster 注释结果
│ │ Confidence: 0.89           │ │    ✓=high, ⚠️=medium, 💡=suggest refine
│ │                            │ │
│ │ Cluster 3: guard cell  ⚠️ │ │  ← medium confidence
│ │ Confidence: 0.62           │ │
│ │ Top-2 ratio: 0.71          │ │
│ │                            │ │
│ │ Cluster 5: epidermis   💡  │ │  ← 细分建议
│ │ Confidence: 0.55           │ │
│ │ Top-2 ratio: 0.82 (>0.5)  │ │  ← 触发💡浮动徽标
│ └────────────────────────────┘ │
│                                │
│ [✓ Confirm Results]            │  ← 验收按钮
│ [✏ Request Adjustments]        │  ← 调整按钮
└────────────────────────────────┘
```

**交互**:
- 点击 cluster 行 → `store.selectCluster(cluster)` + `store.setHighlight(celltype)` → 报告静默高亮
- 点击 💡 标记 → 选中该 cluster + 窗栏展开细分建议对话
- "Confirm Results" → 注释定稿，Agent 发送确认消息
- "Request Adjustments" → 输入框聚焦，显示命令芯片引导用户描述调整需求

**quality gate 信号**:
- ✓ High confidence (init_weight > 0.7)
- ⚠️ Medium confidence (0.5 < init_weight ≤ 0.7)
- 💡 Suggest refine (top-2 ratio > 0.5)

### 5.7.5 流式渲染

- Agent 回复通过 WebSocket 逐 token 推送
- 渲染流程: 打字指示器 (三点脉冲) → 首 token 到达 → 逐字追加渲染 → 流式光标 (闪烁竖线 `█`) → 完成时光标消失
- 流式渲染期间自动滚动至底部
- 流式渲染期间用户可向上滚动查看历史（暂停自动滚动），新消息到达后显示"New messages ↓"跳转提示
- Props: `streamingMessage`, `isStreaming`

### 5.7.6 与报告联动 (静默联动)

**窗栏 → 报告 (静默高亮)**:
1. Agent 消息中提及对象 (cluster/gene/celltype) → `store.setHighlight()` / `store.expandCelltype()` / `store.selectCluster()`
2. 报告中对应 Section 静默高亮，不自动滚动
3. 用户可手动打断聚焦 → `userBrokeFocus = true`
4. 打断后:
   - 窗栏显示 "Restore Agent Focus" 按钮
   - 输入框上方显示命令芯片组 (基于用户手动选择的对象推断意图)
5. 用户点击 "Restore Agent Focus" → 恢复聚焦

**报告 → 窗栏**:
1. 用户点击报告中的对象 → `store.setHighlight()` → 窗栏命令芯片更新 + 恢复聚焦按钮显示
2. 命令芯片示例:
   - 点击 cluster → "Refine cluster X", "Adjust cluster X annotation", "Why is cluster X annotated as Y?"
   - 点击 gene → "Explain gene X role", "Which celltypes express gene X?"

### 5.7.7 两层调整模型

**局部调整** (步骤6-7，仅影响当前 cluster):
1. 用户在对话中要求调整某 cluster 的注释
2. Agent 直接执行，无需确认影响范围
3. 执行完成 → 调整结果卡片嵌入对话（绿色左边框）
4. 卡片内容: 变更前后对比 + 更新后的置信度
5. 用户可接受或继续调整

**全局调整** (步骤1-5，影响所有 cluster):
1. 用户要求全局调整 (如"换个参考物种重跑")
2. Agent 先展示影响范围确认:
   ```
   ┌────────────────────────────────┐
   │ ⚠️ Global Adjustment Impact    │
   │                                │
   │ Action: Change model_species   │
   │ Affected steps: 1-5            │
   │ All clusters will be re-run    │
   │                                │
   │ [Confirm] [Cancel]            │
   └────────────────────────────────┘
   ```
3. 用户确认 → Agent 从受影响步骤起重跑
4. 重跑完成 → 生成更新简报，自动 diff 标记变化 cluster
5. 受影响 cluster 的旧版对话标记为旧版 (见 §5.7.8)

### 5.7.8 旧版对话警告

全局调整后，受影响 cluster 的对话区顶部显示警告横幅:

```
┌────────────────────────────────────┐
│ ⚠️ Annotation results for this     │
│ cluster have been updated.         │
│ Previous discussion may be outdated │
│ [View Changes] [Dismiss]           │
└────────────────────────────────────┘
```

- 横幅样式: `--color-stale-bg` 背景 + `--color-stale-text` 文字
- "View Changes" → 报告中变更 cluster 静默高亮
- "Dismiss" → 关闭横幅，标记该 cluster 对话已读
- 横幅为 per-cluster: 每个 cluster 独立显示/隐藏

### 5.7.9 Agent 细分建议

Agent 在简报中主动标注权重接近的 cluster，同时在 UMAP 上显示💡浮动徽标 (见 §5.1.4)。

**对话中的建议流程**:
1. 简报卡片中 💡 标记的 cluster → Agent 生成建议消息:
   ```
   🤖 Cluster 5 has close annotation weights
   (top-2 ratio: 0.82). Subclustering may
   improve accuracy.

   [Refine Cluster 5]  ← 可点击芯片
   ```
2. 用户点击芯片 → Agent 调用 xener 执行细分
3. 细分完成 → Agent 展示细分结果缩略 UMAP (内嵌在对话中)
4. Agent 建议是否保存到全局注释:
   ```
   🤖 Subclustering complete for cluster 5.
   Results show improved separation.

   [Save to Global] [Skip]
   ```
5. 手动细分入口 (SectionSubcluster 的 CandidateList + SubclusterPanel) 始终可用，Agent 建议不替代手动操作

### 5.7.10 Cluster 上下文切换

- 切换 cluster 时:
  - 对话历史按 cluster 分组保留 (每个 cluster 独立会话)
  - Header 更新为新 cluster ID
  - 输入焦点刷新到新 cluster
  - 若新 cluster 有未读消息，自动滚动至最新
- Agent 同时拥有全局视角 (所有 cluster 总结) + 当前 cluster 上下文
- Cluster 切出时生成对话摘要汇入全局状态 (分层上下文)

### 5.7.11 会话恢复 (三阶段模型)

**阶段 A — 摘要式恢复 (默认)**:

用户关闭浏览器后重新打开报告页，默认显示摘要视图:

```
┌────────────────────────────────┐
│ Cluster: 3             [收起] │
├────────────────────────────────┤
│                                │
│ ┌─ Briefing Card ────────────┐│
│ │ (最新简报，折叠或展开)       ││
│ └─────────────────────────────┘│
│                                │
│ Key conclusions:               │
│ • Cluster 3 annotated as guard │
│   cell (confidence: 0.62)      │
│ • Refine suggested for cluster │
│   5 (top-2 ratio: 0.82)       │
│                                │
│ ┌─ Conversation Summary ─────┐│
│ │ Discussed cluster 3        ││
│ │ annotation basis and       ││
│ │ explored 3 adjustment      ││
│ │ options...                  ││
│ │ [Expand Full History]       ││
│ └─────────────────────────────┘│
│                                │
│ [Continue Conversation]        │  ← 转入阶段 B
└────────────────────────────────┘
```

**阶段 B — 完整历史恢复**:

用户点击 "Continue Conversation" 后切换:

```
┌────────────────────────────────┐
│ Cluster: 3             [收起] │
├────────────────────────────────┤
│ ℹ️ Last conversation 35 min ago│  ← 时间提示横幅
│ [View Summary]                 │  ← 可返回摘要
├────────────────────────────────┤
│                                │
│ (完整对话历史)                  │
│ ...                            │
│                                │
│ [Chip] [Chip]                  │
│ ┌────────────────────┐        │
│ │ Ask Agent...       │        │
│ └────────────────────┘        │
└────────────────────────────────┘
```

**摘要↔历史双向切换**: 阶段 B 中 "View Summary" 按钮 → 打开摘要叠加层 (不丢失历史滚动位置)，关闭叠加层回到历史视图。

**摘要叠加层详细交互**:

```
┌────────────────────────────────────┐
│ [✕ Close]           Summary        │  ← 叠加层 header
├────────────────────────────────────┤
│                                    │
│ ┌─ Briefing Card ────────────────┐│
│ │ (最新简报)                      ││
│ └─────────────────────────────────┘│
│                                    │
│ Key conclusions:                   │
│ • Cluster 3: guard cell (0.62)    │
│ • Suggest refine cluster 5        │
│                                    │
│ ┌─ Conversation Summary ─────────┐│
│ │ Discussed cluster 3 annotation ││
│ │ basis and explored 3           ││
│ │ adjustment options...           ││
│ └────────────────────────────────┘│
│                                    │
│ ── Jump to in conversation ────── │  ← 快捷锚点
│ [→ Cluster 3 discussion]          │    点击跳转到历史中
│ [→ Adjustment request]            │    对应位置
│ [→ Refine suggestion]             │
└────────────────────────────────────┘
```

### 5.7.12 LLM 降级状态

LLM 服务不可用时:

```
┌────────────────────────────────┐
│ Cluster: 3             [收起] │
├────────────────────────────────┤
│ ⚠️ Agent is temporarily        │  ← 降级横幅
│ unavailable. Results           │    --color-degradation-bg/border/text
│ visualization remains          │
│ fully functional.              │
├────────────────────────────────┤
│                                │
│ (历史对话仍可浏览和滚动)        │  ← 只读模式
│ ...                            │
│                                │
├────────────────────────────────┤
│ ┌────────────────────┐        │
│ │ Agent unavailable   │        │  ← 输入框禁用
│ └────────────────────┘        │    灰色遮罩
└────────────────────────────────┘
```

- 降级横幅: `--color-degradation-bg` 背景 + `--color-degradation-border` 上边框
- 历史对话完全可读 (滚动、搜索、点击联动仍可用)
- 输入框 disabled + 灰色遮罩
- LLM 恢复后横幅自动消失，输入框重新启用

### 5.7.13 组件 Props 与 Events

**Props**:
- `taskId`: 当前任务 ID
- `selectedCluster`: 当前选中 cluster
- `sessionData`: 从 API 恢复的会话数据 (JSONB)
- `agentFocusTarget`: Agent 建议的聚焦对象
- `userBrokeFocus`: 用户是否已打断聚焦
- `isLlmAvailable`: LLM 服务是否可用
- `celltypeColorMap`: d3.scaleOrdinal 色彩映射
- `streamingMessage`: 当前流式渲染消息
- `isStreaming`: 是否正在流式渲染

**Events**:
- `mention-object({type, id})`: Agent 提及对象 → 驱动报告静默高亮
- `visual-click({type, id})`: 报告对象被点击 (从 store 传入)
- `confirm-briefing`: 用户确认简报 → 注释定稿
- `request-adjustment({type, scope})`: 用户请求调整 (局部/全局)
- `restore-focus`: 用户请求恢复 Agent 聚焦
- `send-message(text)`: 用户发送消息
- `chip-click(chipText)`: 用户点击命令芯片

---

# 6. UX Patterns - UX模式

## 6.1 弹窗模式

### 打开方式
- Teleport到 `<body>`
- `--el-overlay-color` 半透明遮罩
- scale + opacity 过渡动画
- 背景页面禁止滚动

### 关闭方式
- 点击右上角X按钮
- 点击遮罩区域
- 按Escape键
- `aria-modal` 无障碍支持

## 6.2 加载状态模式

| 场景 | 实现 |
|------|------|
| 任务列表加载 | `loading` prop → LeftSidebar展示loading状态 |
| 中间区域闲置 | `el-empty` 组件 + 提示文字 |
| 按钮提交 | 按钮loading + disabled |
| 任务进度 | AssemblyLine六步可视化 + TaskDetail进度条 |
| 结果页加载 | 局部loading spinner (仅taskId变化时，cluster切换静默) |
| 骨架屏 | Element Plus el-skeleton (CSS变量已配置) |

## 6.3 错误处理模式

| 场景 | 实现 |
|------|------|
| 表单验证 | 输入框下方红色错误提示，边框变红 |
| 任务失败 | TaskDetail内联显示错误信息 (红色) |
| API错误 | Element Plus `ElMessage` 通知 |
| 可见性切换 | 按HTTP状态码差异化处理 (403/404/500等) |
| 文件上传 | 格式/大小验证 + 分块上传重试 (3次) |
| 配额超限 | 专门错误提示 "任务数量已达上限" |
| Token过期 | 静默清除状态，下次API调用退化为公共账户 |

## 6.4 成功反馈模式

| 场景 | 实现 |
|------|------|
| 任务提交 | 表单重置 + 列表自动刷新 + 新任务出现 |
| 文件上传 | FileUpload显示文件名+大小 |
| 任务完成 | WebSocket推送 → 状态点更新 → UMAP淡入显示 |
| 登录成功 | 弹窗关闭 + 头部更新 + 管理员跳转/admin |
| 可见性切换 | 即时色调更新 + 列表重排序 |

## 6.5 认证状态模式

### useAuth composable

模块作用域响应式单例 (非Pinia):

```
useAuth()
├── currentUser: Ref<User|null>    — {id, email, is_admin}
├── isLoggedIn: Computed<boolean>
├── isAdmin: Computed<boolean>
├── authLoading: Ref<boolean>
├── sendCode(email) → Promise
├── login(email, code) → Promise   — 存JWT到localStorage
├── logout() → Promise             — 清token + 调API(容错)
├── checkAuth() → Promise          — 页面加载恢复登录态
└── clearCachedTasks()             — 清除所有task_list:*缓存
```

### Token存储

- JWT: `localStorage('xener_token')`，Payload: `{user_id, email, exp}` HS256
- Axios请求拦截器自动注入 Bearer token
- 401响应 → 自动清除token
- 网络错误 → 保留token (静默降级)

### 状态变化UI响应

| 事件 | UI响应 |
|------|--------|
| 登录成功 | 头部更新; 管理员→`/admin`; 普通用户→刷新router-view; 清除任务缓存 |
| 登出成功 | 头部恢复登录按钮; 清除任务缓存; 跳转`/try` |
| Token过期 | 静默清除状态; API调用退化为公共账户 |
| currentUser变化 | 清除所有`task_list:*`缓存 |

## 6.6 WebSocket实时更新模式

- 端点: `ws(s)://<host>/ws/status`
- 协议: `subscribe` / `unsubscribe` action + task_id
- 状态更新: 就地修改taskList中的对应任务 (非全量刷新)
- 重连: 3次递增退避 (1s/2s/3s)
- 降级: 3次失败后自动切换HTTP轮询 (5s间隔)
- 自动断开: 终态 (finished/failed/timeout/cancelled) 时disconnect

## 6.7 分块上传模式

- 触发: 文件 >100MB
- 分块大小: 5MB
- 可恢复: 查询已上传分块状态
- 重试: 3次递增延迟 (1s/2s/3s)
- 端点: POST `/api/upload/chunk` → POST `/api/upload/merge`

## 6.8 细分/Refine模式

- 选择两个candidate celltype → POST `/api/tasks/:id/refine`
- 获取细分UMAP: GET `/api/tasks/:id/result/refine-umap`
- 可保存到全局注释: POST `/api/tasks/:id/refine/save` → 触发父组件刷新UMAP数据
- Save session计数器防止cluster切换后的过期结果 (P6竞态修复)

## 6.9 Agent 委托-验收模式

| 阶段 | 用户操作 | Agent 行为 | UI 表现 |
|------|---------|-----------|---------|
| 委托 | 提交任务 | 自主跑完全流程 | AssemblyLine 进度可视化 |
| 简报 | 无 (自动) | 生成简报卡片 | BriefingCard 嵌入对话栏 |
| 验收 | 点击 Confirm 或 Adjust | 等待用户决策 | Confirm/Adjust 按钮在简报卡片内 |
| 协作调整 | 在对话栏描述调整 | 从受影响步骤起重跑 | 调整结果卡片 + 更新简报 |
| 再验收 | 确认更新简报 | 定稿注释 | Agent 发送确认消息 |

## 6.10 Agent 双向联动模式

| 方向 | 触发 | 视觉响应 | 用户打断 | 恢复路径 |
|------|------|---------|---------|---------|
| 对话→报告 | Agent 提及对象 | 报告静默高亮 (不滚动) | 用户手动操作 → `userBrokeFocus=true` | "Restore Agent Focus" 按钮 |
| 报告→窗栏 | 用户点击报告中的对象 | 窗栏命令芯片更新 + 恢复聚焦按钮显示 | N/A (用户主动触发) | N/A |

**命令芯片上下文推断**:
- 用户点击 cluster → 芯片: "Refine cluster X", "Adjust cluster X annotation", "Why is cluster X annotated as Y?"
- 用户点击 gene → 芯片: "Explain gene X role", "Which celltypes express gene X?"
- 用户调整视图 (缩放/平移) → 芯片: 基于当前视图中心 cluster 推断

## 6.11 Agent 两层调整模式

| 调整类型 | 影响范围 | 确认方式 | 对话标记 |
|---------|---------|---------|---------|
| 局部 (步骤6-7) | 仅当前 cluster | 无需确认，Agent 直接执行 | 调整结果卡片 (绿色左边框) |
| 全局 (步骤1-5) | 所有 cluster | 影响范围确认弹窗 → 用户确认 | 旧版警告横幅 + diff 高亮变更 cluster |

**全局调整 diff 流程**:
1. 确认重跑 → Agent 从受影响步骤起重跑
2. 重跑完成 → 生成更新简报
3. 自动 diff: 标记注释结果变化的 cluster
4. 受影响 cluster 对话 → 旧版警告横幅
5. UMAP 中变更 cluster 短暂闪烁高亮

## 6.12 Agent 会话恢复模式

三阶段模型 (见 §5.7.11 详细规格):

| 阶段 | 触发 | 显示内容 | 用户操作 |
|------|------|---------|---------|
| A (摘要) | 浏览器重开后默认 | 最新简报 + 关键结论 + 对话摘要 | 点击 "Continue Conversation" → 阶段 B |
| B (完整历史) | 用户主动切换 | 完整对话历史 + 时间提示 + "View Summary" 链接 | "View Summary" → 叠加摘要层; 正常对话 |
| 摘要叠加 | 阶段 B 中点击 "View Summary" | 摘要叠加层 (不丢失历史滚动位置) | 关闭叠加 → 回到阶段 B |

## 6.13 Agent LLM 降级模式

| 状态 | 触发 | 对话栏表现 | 可视化表现 |
|------|------|-----------|-----------|
| 正常 | LLM 可用 | 完整功能 | 完整功能 + 双向联动 |
| 降级 | LLM 不可用 | 降级横幅 + 历史只读 + 输入禁用 | 完整功能，无 Agent 联动 |
| 恢复 | LLM 恢复 | 横幅消失 + 输入启用 | 联动恢复 |

## 6.14 Agent 流式渲染模式

| 阶段 | 持续时间 | UI 表现 |
|------|---------|---------|
| 等待 | 首 token 到达前 | 打字指示器 (三点脉冲动画) |
| 流式 | token 持续到达 | 逐字追加渲染 + 光标闪烁 `█` |
| 完成 | 流结束 | 光标消失 + 自动滚动至底部 |

**滚动行为**: 流式渲染期间自动滚动; 用户向上滚动暂停自动滚动 + "New messages ↓" 跳转提示

## 6.15 Agent 💡浮动徽标模式

| 位置 | 显示条件 | 悬停 | 点击 | 消失 |
|------|---------|------|------|------|
| LabDashboard UMAP | top-2 ratio > 0.5 | tooltip: "Cluster X: Close weights — Click to view" | 导航至 /result/:taskId?cluster=X | 用户采纳/拒绝建议 |
| ResultPage UMAP | top-2 ratio > 0.5 | tooltip 同上 | 选中 cluster + Agent 展开细分建议 | 用户采纳/拒绝建议 |

**徽标样式**: 20×20px `--color-badge-bg` 圆形 + 白色💡图标 + 微弱脉冲动画

---

# 7. Accessibility & Responsiveness

## 7.1 无障碍

| 项目 | 实现 |
|------|------|
| 跳转链接 | Landing页 `<a class="skip" href="#hero">` |
| ARIA | `aria-label`, `aria-modal`, `role` 全局使用 |
| 焦点环 | `focus-visible` 仅键盘 (2px primary, 2px offset) |
| 减弱动画 | `prefers-reduced-motion` 禁用Landing页所有动画 + Agent 💡徽标脉冲动画 + 流式光标闪烁 |
| 语义HTML | 正确的heading层级、landmark区域 |
| 表单关联 | Element Plus内置 `aria-describedby` |
| 测试标识 | 所有交互元素 `data-testid` 属性 |
| Agent 对话栏 | `role="log"` + `aria-live="polite"` 用于消息流; `aria-label` 用于命令芯片; 简报卡片 `role="region"` |
| Agent 流式渲染 | 屏幕阅读器延迟播报 (流式完成后再更新 `aria-live` 区域) |
| 💡浮动徽标 | `aria-label="Subclustering suggestion for cluster X"` + `role="button"` |
| 恢复聚焦按钮 | `aria-label="Restore Agent focus"` + 焦点管理 |
| 降级横幅 | `role="alert"` + `aria-live="assertive"` |

## 7.2 国际化

- 框架: vue-i18n (composition mode, `legacy: false`)
- 支持语言: `en-US`, `zh-CN` (回退: `en-US`)
- Element Plus locale: `el-config-provider` 绑定
- **当前产品决策: 仅英文界面**，LanguageSwitcher组件存在但不渲染
- 可通过 `localStorage.setItem('locale', 'zh-CN')` + 刷新手动切换

## 7.3 响应式设计规范 (UX-DR24)

移动端适配（Epic 24）的断点与交互规则，与 PRD §5 对齐。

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

---

*文档版本: 4.1*
*创建日期: 2026-04-13*
*最后更新: 2026-07-01 (v4.1: AssemblyLine 6站对齐ARCH-SPINE + 补充uploading状态/队列预估时间UI)*
