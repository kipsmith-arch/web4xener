# UX Design Specification - Xener生信算法Web应用

**Author:** Kip
**Date:** 2026-04-13
**Updated:** 2026-06-25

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
│  │ - label  │  │ (el-empty 闲置态)  │  │ TaskDetail│  │  │
│  │ - 日期   │  │                    │  │          │  │  │
│  │ - 状态   │  │                    │  │          │  │  │
│  └──────────┘  └────────────────────┘  └──────────┘  │  │
│  └──────────────────────────────────────────────────────┘  │
│              │                                              │
│              ├── 点击"Browse Results" → /result/:taskId     │
│              │                                              │
│              ▼ (管理员)                                     │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  管理员后台 (/admin — AdminPage)                     │  │
│  │  Vue Router 守卫: requiresAdmin                      │  │
│  │  占位功能区域 (系统状态/用户管理/任务管理)             │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─── 结果展示页 (/result/:taskId — ResultPage) ───────┐  │
│  │  Cluster选择器 + ViewSwitcher (UMAP/Graph/Table)    │  │
│  │  UmapCanvas / GeneCelltypeGraph / EvidenceTable     │  │
│  │  FloatingPanel (图例/参数/权重/BestHomolo/细分)      │  │
│  │  三态图模型: State1(celltype-only) → State2(expand) │  │
│  │              → State3(path-highlight)               │  │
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
│  └──────┴──────────────────────┴──────────────────┘ │
└──────────────────────────────────────────────────────┘
       │               ▲              │
       │ 点击"登录"    │ 登录成功     │ 点击"Browse Results"
       ▼               │              ▼
┌──────────────┐       │      ┌──────────────────────────┐
│  LoginModal  │───────┘      │ 结果展示页                │
│  (两步弹窗)  │              │ /result/:taskId          │
└──────┬───────┘              │                           │
       │ 管理员登录成功       │  ViewSwitcher切换:         │
       ▼                      │  [UMAP] [Graph] [Table]   │
┌──────────────┐              │  FloatingPanel:           │
│  AdminPage   │              │  [图例][参数][权重]       │
│  (/admin)    │              │  [BestHomolo][细分]       │
│  Vue Router  │              │                           │
└──────────────┘              │  三态图交互模型            │
                              │  跨组件联动 (单源真相)     │
                              └──────────────────────────┘
                                         │
                                         │ 点击 "← 返回"
                                         ▼
                               ┌─────────────────────┐
                               │ 回到主页面，保持选中  │
                               │ (query.selectTask)  │
                               └─────────────────────┘
```

## 2.3 交互设计原则

1. **渐进式披露**: 先展示核心信息，需要时再展开详情
2. **即时反馈**: 每个操作都有明确的loading或成功/失败提示
3. **容错设计**: 错误信息友好，提供解决建议
4. **一致性**: 相同操作在不同场景下行为一致
5. **单源真相**: 跨组件交互状态由父组件统一管理，子组件通过props/emits通信

---

# 3. Emotional Response Design - 情感响应设计

## 3.1 情绪触点设计

| 触点 | 用户情绪 | 设计响应 |
|------|---------|---------|
| 首次访问 | 好奇 | 落地页四步流水线演示 + 知识图谱示意 + 功能卡片 |
| 任务提交 | 期待 | 提交成功后列表自动刷新，任务出现在左侧 |
| 等待执行 | 焦虑 | AssemblyLine 七步进度可视化 + 状态点脉冲动画 + WebSocket实时推送 |
| 执行成功 | 满足 | UMAP自动淡入显示 + "Browse Results"按钮出现 |
| 执行失败 | 沮丧 | 错误信息内联显示在TaskDetail中 |
| 结果查看 | 成就 | 三种可视化视图切换 + 悬浮面板完整信息 + 下载支持 |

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

### 细胞类型色彩 (UMAP)

使用 `d3.scaleOrdinal(d3.schemeCategory10)` 动态分配，单源真相由 ResultPage 管理，传递给 UmapCanvas 和 FloatingPanel。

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
- 点击任务 → 右栏切换到TaskDetail，中栏加载进度/UMAP
- 点击"+"按钮 → 中栏显示el-empty，右栏显示TaskForm
- Props: `tasks`, `selectedTaskId`, `loading`
- Events: `task-select`, `submit-click`

### 5.1.4 中间区域 — AssemblyLine + UmapCanvas

**AssemblyLine.vue** — 流水线进度可视化:

```
┌──────────────────────────────────────────────────────┐
│  🔬 ──→ 🧬 ──→ ⚖️ ──→ 🔄 ──→ 🎯 ──→ ✏️ ──→ 💾    │
│  Init  Markers Weight Mapping TopK  Annot.  Saving   │
│         ↑NPC (当前位置)                               │
│                                                      │
│  闲置状态: "Submit a task to begin analysis"          │
└──────────────────────────────────────────────────────┘
```

- 七个工位 (Emoji图标): Init → Markers → Weight → Mapping → TopK → Annotation → Saving + Done旗帜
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
│  Status: ● Running  [3/7]   │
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

## 5.4 结果展示页 (ResultPage.vue — 路由 `/result/:taskId`)

### 5.4.1 整体布局

```
+--------------------------------------------------------------------+
|  [← Back]  结果展示 - PRJNA662627     [Cluster ▼]  [Download .zip]  |
+--------------------------------------------------------------------+
|                                                                      |
|  +-- 主展示区 -----------------------------------------------------+ |
|  |  ViewSwitcher (右侧浮动，纵向):                                 | |
|  |  +------+                                                       | |
|  |  | UMAP |  ← 切换视图                                           | |
|  |  +------+                                                       | |
|  |  | Graph|                                                       | |
|  |  +------+                                                       | |
|  |  | Table|                                                       | |
|  |  +------+                                                       | |
|  |                                                                  | |
|  |  [UMAP]: UmapCanvas (受控模式)                                  | |
|  |  [Graph]: GeneCelltypeGraph (三态模型)                          | |
|  |  [Table]: EvidenceTable (始终展开，高亮聚焦)                    | |
|  +------------------------------------------------------------------+ |
|                                                                      |
|  FloatingPanel (可拖拽悬浮面板):                                      |
|  [Legend] [Parameters] [Weights] [Best Homolo] [Subcluster]         |
+--------------------------------------------------------------------+
```

### 5.4.2 跨组件交互架构 (单源真相)

所有跨组件状态由 ResultPage 统一管理:

| 状态 | 类型 | 驱动组件 | 消费组件 |
|------|------|---------|---------|
| `activeHighlight` | celltype高亮 | UmapCanvas图例 / FloatingPanel图例 | UmapCanvas + FloatingPanel |
| `graphUpstreamCelltype` | 图展开哪个celltype | Graph节点点击 / 权重表行点击 / Table celltype点击 | GeneCelltypeGraph (State2) |
| `highlightPath` | {gene, homolo, celltype} | BestHomolo行点击 | GeneCelltypeGraph (State3) + EvidenceTable |
| `celltypeColorMap` | d3.scaleOrdinal(schemeCategory10) | ResultPage computed | UmapCanvas + FloatingPanel |
| `bestHomoloList` | 最佳同源列表 | ResultPage computed | FloatingPanel |

**Toggle行为**: 点击同一celltype/行 → 折叠; 点击不同 → 切换。

### 5.4.3 数据获取

| 调用 | 端点 | 触发时机 |
|------|------|---------|
| `fetchTaskDetail()` | GET `/api/tasks/:taskId` | 页面加载 |
| `fetchClusters()` | GET `/api/tasks/:taskId/result/clusters` | 页面加载 (数值排序) |
| `fetchViewData()` | GET umap + gene-graph (并行) | cluster切换 (静默，无loading闪) |

**Watch架构**: taskId变化 → 完整 `loadPageData()` (含loading); selectedCluster变化 → 仅静默 `fetchViewData()` (不重新fetchClusters)。

### 5.4.4 ViewSwitcher.vue

- 绝对定位在画布右侧中央
- 半透明背景 + backdrop blur
- 纵向按钮组: UMAP / Graph / Table
- Props: `activeView`, `views` (默认: `['umap', 'graph', 'table']`)

### 5.4.5 GeneCelltypeGraph.vue — 三态显示模型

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
- SVG导出方法
- ResizeObserver响应式
- Props: `data`(XML), `width`/`height`, `baseColor`(#0D7377), `showAllUpstream`, `highlightPath`

### 5.4.6 EvidenceTable.vue — 三列证据表

- **始终展开模式**: 所有三列节点始终显示，选择仅将高亮节点聚拢到列中心并暗淡其余
- **列顺序优化**: 重心法 (barycenter) 交叉减少
- **聚焦系统**: `computeTableHighlight` 根据共享状态+本地 `selectedNode` 决定高亮集，动画过渡重定位节点，非高亮0.18透明度
- **垂直拖拽**: 列内节点可拖拽重排序
- **交互**:
  - celltype节点点击 → emit `celltype-click` (驱动共享 `graphUpstreamCelltype`)
  - gene/homolo点击 → 本地 `selectedNode` (仅table内部)
- **箭头标记**: gene→homolo (teal), homolo→celltype (amber)
- **粘性头部**: 列标签固定
- Props: `taskId`, `filterCluster`, `evidenceData`, `graphUpstream`, `highlightPath`

### 5.4.7 FloatingPanel.vue — 可拖拽悬浮面板

**可折叠区段**:

| 区段 | 内容 | 交互 |
|------|------|------|
| **Legend** | Celltype色彩项 | 点击切换高亮 (与UmapCanvas双向同步); 非当前cluster的celltype暗淡且不可点击 |
| **Parameters** | Organ, Species, Cluster Key, Submit Time | 只读 |
| **Weights** | el-table: Celltype / Init_weight | 可排序; 内联权重条可视化 (`--bar-pct`); 行点击驱动图展开 |
| **Best Homolo** | el-table: Gene → Best Homolo | 行点击驱动图State3路径高亮 |
| **Subcluster** | 两个celltype选择器 + "Generate"按钮 | 调用refine API → 渲染mini UMAP; "Save to Global" 保存到全局注释 |

**拖拽**: 鼠标/触摸拖拽header (document级move/end监听)，右偏移定位
**下拉方向**: 根据面板相对视口中心位置翻转
**权重条**: CSS `--bar-pct` 自定义属性实现百分比背景填充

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
| 任务进度 | AssemblyLine七步可视化 + TaskDetail进度条 |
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

---

# 7. Accessibility & Responsiveness

## 7.1 无障碍

| 项目 | 实现 |
|------|------|
| 跳转链接 | Landing页 `<a class="skip" href="#hero">` |
| ARIA | `aria-label`, `aria-modal`, `role` 全局使用 |
| 焦点环 | `focus-visible` 仅键盘 (2px primary, 2px offset) |
| 减弱动画 | `prefers-reduced-motion` 禁用Landing页所有动画 |
| 语义HTML | 正确的heading层级、landmark区域 |
| 表单关联 | Element Plus内置 `aria-describedby` |
| 测试标识 | 所有交互元素 `data-testid` 属性 |

## 7.2 国际化

- 框架: vue-i18n (composition mode, `legacy: false`)
- 支持语言: `en-US`, `zh-CN` (回退: `en-US`)
- Element Plus locale: `el-config-provider` 绑定
- **当前产品决策: 仅英文界面**，LanguageSwitcher组件存在但不渲染
- 可通过 `localStorage.setItem('locale', 'zh-CN')` + 刷新手动切换

---

*文档版本: 2.0*
*创建日期: 2026-04-13*
*最后更新: 2026-06-25 (全量重写，对齐实际实现)*
