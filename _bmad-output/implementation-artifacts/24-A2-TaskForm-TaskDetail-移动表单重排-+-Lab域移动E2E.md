---
baseline_commit: 92e0833
---

# Story 24.A2: TaskForm/TaskDetail 移动表单重排 + Lab 域移动 E2E

Status: done

> **Epic 24 — Track A（Lab 域）**：本 story 是 Track A 的第二个 story，**仅依赖 24.0 hub 契约 + 24.A1 已 done 的 Lab 容器适配**，与 Track B/C **禁止互相依赖**（AD-36 / mobile-contract.md §6）。
> **前置：** Story 24.0（Hub）与 24.A1 均已 done。24.A1 已将 LabDashboard 容器、LeftSidebar 抽屉、RightSidebar 全宽堆叠、AssemblyLine 换行适配完成——**本 story 只做 TaskForm/TaskDetail/FileUpload 三个表单域组件的移动重排 + Lab 域移动 E2E 补全**，不得回退或重写 24.A1 产物。

## Story

As a 前端工程师,
I want TaskForm/TaskDetail 在移动端重新排列表单与文件上传区,
So that 用户可在手机上完成任务提交与详情操作。

## Acceptance Criteria

**Given** 移动视口（<768px）

**When** 使用任务提交表单 / 任务详情

**Then**

1. **移动表单纵向重排（AC1）**
   - 文件上传区（H5AD/FASTA，`.file-upload-row` 已 flex-column 堆叠）、参数区、可见性区在移动端**纵向重排、不横向溢出**
   - `TaskForm.vue` 的 `el-row :gutter="16"` 下两个 `el-col :span="12"`（Cluster Key / Task Label）在 `<768px` **强制单列全宽**（不能并排 50%/50% 挤压到 ~170px）
   - `TaskDetail.vue` 的 `.detail-row`（label + value 横向 space-between）在 `<768px` 可**改为 label 上、value 下纵向堆叠**，避免长物种列表挤压（现已有 `word-break: break-all`，不溢出即可）
   - 页面/表单无横向滚动（`document.documentElement.scrollWidth <= clientWidth`）
2. **触控目标 ≥44×44px（AC2，UX-DR24 / mobile-contract.md §6.4）**
   - el-input / el-select（当前 `:deep(.el-input__inner){height:32px}`）在 `<768px` 高度提至 **44px**
   - el-button（Cancel / Submit / Browse / Download，当前默认 ~32px）在 `<768px` `min-height: 44px`
   - FileUpload 的 Remove 小按钮（`el-button link`，~32px 触发区）在 `<768px` 保证 ≥44px 触控目标（加 padding / min-width 或换成可点击图标块）
   - 可见性 el-switch 切换行（含整行点击区）在 `<768px` 触控高度 ≥44px
3. **Lab 域移动 E2E（AC3）**
   - Playwright 移动视口（mobile-iphone / mobile-pixel）E2E：**提交任务全流程通过**（填 organ/物种/label → 上传 H5AD+FASTA → tap 提交 → 成功 ElMessage）
   - Playwright 移动视口 E2E：**查看任务详情通过**（选中任务 → 详情信息区/状态区/操作区/可见性区可见，Browse/Download 按钮可达）
   - 全部 `page.route` mock，无后端依赖；桌面回归通过

**约束：** 纯前端 CSS + Vue 交互改造，不修改任何后端 API 契约。**不得重写** 24.0 已完成的共享组件移动行为（TopNav 汉堡、UmapCanvas tap/pinch）与 24.A1 的布局产物（`.right-sidebar` 全宽堆叠、`.drawer-*`）。本 story 文件域限 TaskForm / TaskDetail / FileUpload。

---

## Tasks / Subtasks

**执行顺序：Task 1 先于 Task 2（TaskForm 先排完，再排 TaskDetail）；Task 3 贯穿全程（组件级移动 E2E 与重排同时推进）；Task 4 收尾（回归）。**

- [x] Task 1: TaskForm 移动表单重排（AC: 1, 2）
  - [x] `<768px` 下 `.el-col`（Cluster Key / Task Label 所在 `el-row` 子列）强制全宽单列（`@media (max-width:767px)` + `:deep(.el-col){ width:100% }` 或等价手段），不横向溢出
  - [x] `<768px` 下 el-input / el-select 触控高度 44px（`@media` 覆盖现有 `:deep(.el-input__inner){height:32px}`）
  - [x] `<768px` 下 Cancel / Submit 按钮 `min-height: 44px`；`.form-actions` 保持 flex-end 不换行溢出
  - [x] `<768px` 下可见性 toggle 行触控高度 ≥44px；`.visibility-toggle` 不横向溢出
  - [x] 桌面 ≥1024px 现有表单布局（32px 控件、双列 el-row）完全不变
- [x] Task 2: TaskDetail 移动重排 + FileUpload 触控（AC: 1, 2）
  - [x] `<768px` 下 `.detail-row` 纵向堆叠（label 上 / value 下），长文本不溢出
  - [x] `<768px` 下 Browse / Download 按钮（已 width:100%）补 `min-height: 44px`
  - [x] FileUpload Remove 按钮在 `<768px` 触控目标 ≥44px（FileUpload.vue 增加移动端规则）
  - [x] 桌面 ≥1024px 现有 detail 布局不变
- [x] Task 3: 测试（AC: 1, 2, 3）
  - [x] 单元测试：静态源码断言（`@media (max-width: 767px)` 存在 + 必需声明：`.el-col` 全宽、el-input 44px、按钮 min-height:44px、`.detail-row` 纵向）+ 挂载断言（`task-form`/`task-detail`/`submit-visibility-switch`/`browse-result-btn`/`visibility-switch` testid 保留）——参照 `LabDashboard-mobile.test.js` / `mobile-adaptation.test.js` 双重守卫模式
  - [x] E2E：**扩展** `frontend/e2e/mobile-lab.spec.ts`（已是 `mobile-` 前缀，仅移动项目运行），新增：提交任务全流程（organ/物种/label + setInputFiles H5AD/FASTA + tap 提交 + 成功 ElMessage）+ 任务详情查看（选中任务 → 信息区/状态区/操作区可见 + 无横向滚动）。全部 `page.route` mock 无后端
  - [x] 桌面回归：现有 `form-detail.spec.ts` / `three-column-layout.spec.ts` / `tasks.spec.ts`（注意：这些桌面 spec 有既有失败，见风险 5，不因本 story 引入新失败）
- [x] Task 4: 验证收尾（AC: 1, 2, 3）
  - [x] `npm run lint`、`npm run build` 通过
  - [x] 全量单测通过（基线 ~1091 passed / ~11 个平台性失败与本次无关，stash 对照确认）
  - [x] mobile E2E（mobile-iphone/mobile-pixel）本 story 新增用例 + 24.A1 mobile-lab 既有用例 + 24.0 mobile-hub 回归全部通过

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36, L606-610）**：页面级适配复用 `useBreakpoint`（如需要 JS 感知档位）；断点常量在 `design-tokens.css`；共享组件触摸改造已在 24.0 完成，不得重写。
- **mobile-contract.md（24.0 产出，本 story 唯一依赖契约）**：
  - §1.2：CSS media query 与 token 同值；移动端专用用 `@media (max-width: 767px)`（**不要** `max-width: 768px`）
  - §1.3：`.bp-*` class 存在但**布局容器优先用 `@media`**（`.bp-*` 是 `display:block` 语义，对 flex 子项会破坏布局——24.A1 已踩过此坑）
  - §6.4：触控目标一律 ≥44×44px（WCAG 2.5.5）
- **UX-DR24（ux-design-specification.md §7.3, L1468-1486）**：断点表 + 44px 触控目标。
- **PRD §5.2/§5.4（L822-838, L953-960）**：TaskForm 上传区/参数区/可见性区、TaskDetail 信息区/状态区/操作区/可见性区结构——本 story 只做移动断点下的纵向重排，不改字段与流程。
- **Pinia 约束（AGENTS.md + project-context.md）**：禁止新增 Pinia store；本 story 无需任何共享状态。
- **纯前端**：不改后端 API 契约。
- **i18n**：TaskForm/TaskDetail 现有文案已基本 i18n 化（`task.form.*`/`task.detail.*`）；但**当前模板的 section-title 是硬编码英文**（"Upload Files"/"Task Parameters"/"Visibility"）而 i18n key（`task.form.sectionUpload` 等）已存在但未接线。本 story **不要求**接线（避免视觉/scope 变更），只做布局；若顺带接线必须同时更新 en/zh 且不改变可见文案。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `TaskForm.vue` | 三 section（Upload Files / Task Parameters / Visibility）+ form-actions；`.file-upload-row` 已 flex-column（L439-443）；`el-row :gutter="16"` + 2×`el-col :span="12"`（L87-111）；`:deep(.el-input__inner){height:32px}`（L465-468）；el-button 默认高度 | `<768px` 移动重排：el-col 单列、控件 44px、按钮 min-height:44px、visibility 行 44px | 全部字段/验证逻辑（`handleSubmit`/`validateLabelUnique`/`handleVisibilityChange`）、`data-testid`（`task-form`/`submit-visibility-section`/`submit-visibility-switch`/`public-task-hint`）、el-form label-position="top"、桌面布局 |
| `TaskDetail.vue` | info-section（`.detail-row` 横向 space-between + `word-break:break-all`）+ status-section + actions-section（Browse/Download 已 width:100%）+ visibility-section；无任何 media query | `<768px`：`.detail-row` 纵向堆叠、按钮 min-height:44px | `data-testid`（`task-detail`/`browse-result-btn`/`visibility-switch`/`visibility-tag`）、`handleBrowse`（router.push）/`downloadFile`（window.open）/`handleVisibilityChange` emit、状态点颜色、el-progress |
| `FileUpload.vue` | `el-upload` drag + `.file-info`（文件名+大小+Remove link 按钮，L47-54）；`.el-upload-dragger` 高 120px；无 media query | `<768px`：Remove 按钮触控目标 ≥44px | 上传校验逻辑、`getFile`/`clearFile` expose、`data-testid`（`file-upload-wrapper`）、drag 状态高亮 |
| `RightSidebar.vue` | **24.A1 已 done**：移动端 `width:100%; height:auto; overflow-y:visible`（L59-67） | **不改**（只消费，TaskForm/TaskDetail 在它内部渲染） | 移动全宽堆叠 + 桌面 400px |
| `LabDashboard.vue` / `LeftSidebar.vue` / `AssemblyLine.vue` | 24.A1 已 done | **不改** | 全部 |
| `design-tokens.css` | 24.0 断点 token + `.bp-*` class（L402-436） | **不改**（只消费） | 全部 |

### 移动端重排建议（设计方向，非强制实现）

- **TaskForm**：核心改动点是 `el-row :gutter="16"` 下的双 `el-col :span="12"`。移动端用 `@media (max-width:767px)` + `:deep(.el-col){ width:100%; max-width:100% }` 强制单列（Element Plus 的 el-col 是 `width: span/24%` 内联样式，CSS 覆盖需 `:deep` + 或 `!important` 视 scoped 编译结果而定；更稳妥也可给两个 el-form-item 分别加 class 用 flex-direction:column 容器替代 el-row——二选一，AC 只要求单列全宽不溢出）。`.file-upload-row` 已是 column，无需改。`.form-actions` 保持 `flex-end`，两个按钮加 `min-height:44px`。
- **触控目标**：el-input/el-select 的 `:deep(.el-input__inner)` 移动端 `height:44px; line-height:44px`（el-select 的 `.el-select__wrapper` 同步处理，若 Element Plus 版本用 wrapper 结构）；el-button `min-height:44px`。注意 `:deep` 在 scoped 下的作用域与媒体块嵌套正确。
- **TaskDetail**：`.detail-row` 移动端 `flex-direction: column; align-items: flex-start; gap:2px`，label 在上、value 在下（value 现有 `text-align:right` 需改 `text-align:left`），长物种/长标签自然换行不溢出。Browse/Download 已全宽，补 `min-height:44px`。
- **FileUpload Remove**：`el-button link` 的触发区很小。移动端加 `@media` 规则给 `.file-info` 内的删除按钮 `min-height:44px; min-width:44px; display:inline-flex; align-items:center`（或整行点击区扩展）。`.file-name span` 已有 ellipsis，无溢出风险。
- **触控目标优先级**（AC2 覆盖面）：el-input、el-select、Cancel/Submit/Browse/Download 按钮、FileUpload Remove、visibility switch 行。el-switch 本体 ~40px，靠 toggle 行 padding/min-height 补到 44px。

### 测试要求

- **单元（Vitest + happy-dom）**：happy-dom 不应用 CSS media query，沿用 24.0/24.A1 双重守卫模式（`LabDashboard-mobile.test.js` 的索引化多块捕获函数 `mobileBlock(src, index)` 可直接照搬）：
  1. 静态源码断言：`readFileSync` 读 TaskForm.vue / TaskDetail.vue / FileUpload.vue 源码，断言存在 `@media (max-width: 767px)` 且含必需声明（`.el-col` 全宽 / `height: 44px` / `min-height: 44px` / `.detail-row` flex-direction:column）
  2. 挂载断言：`mountWithI18n` 挂载组件（mock `@/api/*`、`vue-router`、`useAuth`），断言 `data-testid` 保留、桌面结构不回归
- **E2E（Playwright）**：**扩展 `frontend/e2e/mobile-lab.spec.ts`**（24.A1 已建，`mobile-` 前缀自动只跑 mobile-iphone/mobile-pixel；track A 内部可共享此文件）。**必须阅读 `docs/e2e-test-pitfalls.md`**：
  - 全部网络 `page.route` mock 无后端（提交流程需 mock：`/api/config/options`、`/api/config/validate-label`、`/api/upload`（POST）、`/api/tasks`（GET+POST）、`/api/tasks/:id/result/umap`（若选中 finished 任务挂 UmapCanvas））
  - 用 `Promise.all([waitForResponse, action])` 避免竞态；表单交互用 `.tap()`（hasTouch 项目）
  - el-select 选项渲染在 body teleport 的 popper，需 `page.getByText('Leaf')` 全局定位（参照 `form-detail.spec.ts` L137-145）
  - 文件上传用 `setInputFiles`（`form-detail.spec.ts` L151-154 模式：`.el-upload__input` first/nth(1)）
  - 断言提交成功 `ElMessage`（`task.status.submitted` → "Task submitted successfully"）；详情断言信息区 label/状态区/操作区/可见性区元素可见
- **回归**：桌面 `form-detail.spec.ts`（29 tests）是 TaskForm/TaskDetail 主 spec；`three-column-layout.spec.ts`/`tasks.spec.ts` 也覆盖。基线：全量单测 1091 passed / ~11 平台性失败（find/rg Windows + 既有 axios mock，stash 对照与本次无关）。

### 已知风险

1. **el-col 内联宽度覆盖**：Element Plus `el-col` 用内联 `width: 50%` 样式，scoped CSS `:deep` 无法直接覆盖内联样式。方案：a) `@media (max-width:767px)` + `:deep(.el-col){ width:100% !important; flex: 0 0 100% }`；b) 移动端把 `el-row` 换容器。推荐 a，但必须验证 el-row 的 flex-basis 也被覆盖。
2. **el-select 结构版本差异**：`:deep(.el-input__inner)` 对单选 el-select 生效（input 型）；multiple 的 el-select 用 `.el-select__wrapper`。44px 需覆盖两种结构，否则 multiple 物种框在移动端仍 32px。
3. **`--space-6` padding**：`.task-form`/`.task-detail` `padding: var(--space-6)`（=24px）。390px 视口下内容区 ~342px，单列全宽后无溢出风险；但需确认 FileUpload `.file-info` 在窄宽下 Remove 按钮与文件名 ellipsis 不挤压。
4. **移动端页面滚动**：24.A1 已让 `.right-sidebar` 高度 auto（页面滚动），本 story 只改内部组件，不得再引入 `overflow-y:auto` 把表单锁死。
5. **桌面 E2E 既有失败**：`form-detail.spec.ts`/`tasks.spec.ts`/`three-column-layout.spec.ts` 登录后 `waitForURL('/')` 断言过期 + 配额 mock 基线失败（deferred-work.md L1360-1361）。这些失败**预存在**，本 story 的桌面回归以"不新增失败"为准（stash 对照），不要顺手修它们。
6. **i18n 接线诱惑**：section-title 硬编码 vs i18n key 存在但不接线。若顺手接线，必须 en/zh 同步且文案不变，否则会触发 18.C3 式的 i18n 键漂移检查；建议本 story 不动文案。

### Project Structure Notes

- 本 story 只改 Track A 表单域文件：`TaskForm.vue`、`TaskDetail.vue`、`FileUpload.vue`（共享组件归属见 epics §Epic 24 表格；FileUpload 仅被 TaskForm 使用，属 Lab 域）。
- 新增测试：`frontend/tests/unit/TaskForm-TaskDetail-mobile.test.js`（或并入现有命名惯例 `*-mobile.test.js`）+ 扩展 `frontend/e2e/mobile-lab.spec.ts`。
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`、不修改 24.0 产物（TopNav/UmapCanvas/SiteFooter/LoginModal/useBreakpoint/design-tokens.css）与 24.A1 产物（LabDashboard/LeftSidebar/RightSidebar/AssemblyLine）。

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.A2（L2771-2789） | 用户故事 + 完整 AC（上传区/参数区/可见性区纵向重排 / 44px / 移动 E2E 提交+详情）+ Track A 归属 |
| [Source: docs/mobile-contract.md] | §1.2-§6（L27-117） | 断点 media query 写法 / `.bp-*` display:block 坑 / 触控目标 44px / Playwright fixtures / 消费约定 |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + 页面级适配复用 useBreakpoint + 共享组件触摸集中实现 |
| [Source: ux-design-specification.md] | §5.2/5.3（L553-656）+ §7.3 UX-DR24 | TaskForm/TaskDetail 组件规格 + 44px 触控目标 |
| [Source: prd.md] | §5.2/5.4（L822-838, L953-960） | TaskForm 上传/参数/可见性区 + TaskDetail 信息/状态/操作/可见性区 |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 提案 1（L117-119） | Track A = Lab 域：TaskForm/TaskDetail + Lab 域移动 E2E |
| [Source: 24-A1 story] | 全文（L1-214） | 24.A1 实现/Review 学习：`.bp-*` display:block 坑、el-col 双列问题（本次核心）、E2E mock 模式、既有桌面 E2E 失败清单、deferred-work 项 |
| [Source: frontend/src/components/task/TaskForm.vue] | L1-510 | 现有表单三 section + el-row/el-col 双列（本 story 主要修改文件） |
| [Source: frontend/src/components/task/TaskDetail.vue] | L1-317 | 现有详情四 section（detail-row 横向 space-between） |
| [Source: frontend/src/components/FileUpload.vue] | L1-316 | 拖拽上传 + Remove link 按钮（移动端 44px 目标） |
| [Source: frontend/tests/unit/LabDashboard-mobile.test.js] | L1-272 | 索引化多块 media 捕获 + 双重守卫测试模式（本次照搬） |
| [Source: frontend/e2e/mobile-lab.spec.ts] | L1-136 | 24.A1 移动 E2E（本次扩展提交+详情用例） |
| [Source: frontend/e2e/form-detail.spec.ts] | L110-161 | el-select/el-upload 交互 + 提交成功断言模式 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit CI 排除） |
| [Source: _bmad-output/implementation-artifacts/deferred-work.md] | L1357-1361 | 24.A1 遗留：TopNav 移动溢出（24.C2 修）、桌面 E2E 既有失败清单（本 story 不新增失败） |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story)

### Debug Log References

- 分支 `workerA`，工作树干净（`git status` 无变更）
- 基线 commit `92e0833`（24.A1 完成于 `09ad947`）；24.0 完成于 `0fdaabb`（epic-24 已 in-progress）
- 24.A1 review 已确认 `.right-sidebar` 移动全宽堆叠生效（本 story 的 TaskForm/TaskDetail 在其中渲染，直接消费）
- 24.A1 已建立 `mobile-lab.spec.ts`（`mobile-` 前缀，mobile-iphone/mobile-pixel 项目）——本 story 扩展它而非新建 spec 文件（同属 Track A）
- `TaskForm.vue` 的 `el-row`+`el-col :span="12"`（L87-111）是移动端唯一横向挤压源——Cluster Key/Task Label 并排 50% 在 ~342px 内容区各 ~171px，需单列全宽

### Completion Notes List

（留待实现后填写）

- **2026-08-06（Story 24.A2 创建）**：状态 → ready-for-dev。从 `epics-v2-architecture-overhaul.md §Epic 24` 提取 AC；基于 mobile-contract.md §1.2/§6.4、UX-DR24、PRD §5.2/§5.4 编写开发指南；逐行读取 TaskForm/TaskDetail/FileUpload 现状（识别 el-row 双列挤压源、el-input 32px、Remove 按钮小触发区）；研读 24.A1 实现与 review（`.bp-*` display:block 坑、el-col 覆盖、E2E mock 模式）；识别 el-col 内联宽度、el-select 双结构、桌面 E2E 既有失败等 6 项风险。
- **2026-08-06（Story 24.A2 实现）**：状态 → review。AC1-3 全部达成：
  - TaskForm.vue：`@media (max-width:767px)` 块 — `:deep(.el-col)` 全宽单列（`width:100%!important; flex:0 0 100%!important; max-width:100%!important`，覆盖 EP el-col 内联宽度）；el-input `height:44px`；el-select `.el-select__wrapper` `min-height:44px`；`.form-actions` 按钮 `min-height:44px`；`.visibility-toggle` `min-height:44px`。桌面基样式（32px/双列）未动。
  - TaskDetail.vue：`.detail-row` 纵向堆叠（`flex-direction:column; align-items:flex-start; gap:2px`）+ value `text-align:left`；`.browse-btn`/`.download-buttons` 按钮 `min-height:44px`；`.visibility-toggle` `min-height:44px`。桌面不变。
  - FileUpload.vue：`data-testid="file-upload-wrapper"` 补上（story 要求保留但原文件缺失）；移动端 `.file-info` Remove 按钮 `min-height:44px; min-width:44px` 触控目标。
  - 新增 `tests/unit/TaskForm-TaskDetail-mobile.test.js`（17 tests）：静态源码断言（`extractBlock` 均衡括号解析 media 块，断言 `.el-col` 全宽 / el-input 44px / el-select wrapper 44px / 按钮 min-height 44px / `.detail-row` 纵向 / FileUpload Remove 44px）+ 挂载断言（task-form/task-detail/browse-result-btn/visibility-switch/file-upload-wrapper testid 保留）。
  - 扩展 `e2e/mobile-lab.spec.ts` +2 用例：移动提交任务全流程（organ/species/label + setInputFiles H5AD/FASTA + tap 提交 → ElMessage "Task submitted successfully"，全 mock 无后端）+ 移动查看详情（mock auth/me 登录态 + 选中 finished 任务 → info/status/actions/visibility 四区可见 + Browse/Download 可达 + 无横向滚动）。
  - 验证：`npm run lint` 通过；`npm run build` 通过；全量单测 1149 passed / 10 失败 / 17 skipped —— 10 个失败经 stash 对照确认全部是预存在平台性失败（`find`/`rg` Windows 缺失 + SubclusterPanel canvas 相关），与本次无关；mobile E2E 全量 20/20 通过（mobile-iphone + mobile-pixel：mobile-hub 8 + mobile-lab 12）；桌面 form-detail 回归 9 passed / 20 failed 与基线完全一致（20 个失败为预存在登录/配额 mock 失败，deferred-work.md L1360-1361，未新增）。

### File List

```
UPDATE: frontend/src/components/task/TaskForm.vue          — 移动端表单重排（el-col 单列 + 控件/按钮 44px）
UPDATE: frontend/src/components/task/TaskDetail.vue        — 移动端 detail-row 纵向 + 按钮 44px
UPDATE: frontend/src/components/FileUpload.vue             — 移动端 Remove 按钮触控目标 ≥44px + file-upload-wrapper testid
NEW:   frontend/tests/unit/TaskForm-TaskDetail-mobile.test.js — 静态源码 + 挂载双重守卫（17 tests）
UPDATE: frontend/e2e/mobile-lab.spec.ts                    — 新增移动提交任务 + 查看详情 E2E 用例（+2 tests）
```

## Change Log

- **2026-08-06（Story 24.A2 创建）**：从 `epics-v2-architecture-overhaul.md §Epic 24` 提取 AC；基于 mobile-contract.md / AD-36 / UX-DR24 / PRD §5.2/§5.4 编写开发指南；扫描 TaskForm/TaskDetail/FileUpload 现状与测试模式；继承 24.A1 全部学习（`.bp-*` 坑、E2E mock、桌面回归基线）；识别 el-col 内联宽度覆盖、el-select 结构差异等 6 项风险；明确扩展 `mobile-lab.spec.ts` 而非新建。
- **2026-08-06（Story 24.A2 实现）**：TaskForm/TaskDetail/FileUpload 三个文件域移动重排完成（AC1 纵向 + AC2 44px 触控）；新增 17 个单元测试 + 2 个移动 E2E；lint/build 通过；全量单测 1149 passed（10 个预存在平台性失败不变）；mobile E2E 20/20 通过；桌面 form-detail 回归 9/29 与基线一致（未新增失败）；FileUpload 补齐 `data-testid="file-upload-wrapper"`；状态 → review。

---

## Review Findings

（2026-08-06 code review；审查层：Blind Hunter ✅ / Edge Case Hunter ✅ / Acceptance Auditor ❌（任务取消，由主审查者手工完成 AC 审计——AC1/AC2/AC3 代码层面均达成，未发现 AC 违反））

### decision-needed

- [x] [Review][Decision→patch] 平板 768–1023px 重新引入表单挤压 + 触控目标回退 [frontend/src/components/task/TaskForm.vue:515 vs frontend/src/components/layout/RightSidebar.vue:50] — 决议（2026-08-06）：**方案 1 — 扩展到平板**。把 TaskForm/TaskDetail 的单列 + 44px 触控规则从 `max-width:767px` 延至 `max-width:1023px`（表单在平板窄侧栏内单列更合理），且不触碰 24.A1 的 RightSidebar 产物。
- [x] [Review][Decision→patch] 可见性 el-switch 本体 ~40×32px，切换行 min-height 不扩大实际开关 [frontend/src/components/task/TaskForm.vue:535, TaskDetail.vue:338] — 决议（2026-08-06）：**方案 1 — 整行可点击**。给 `.visibility-toggle` 加行级点击切换处理器（贴 AC 措辞「含整行点击区」），移动端整行 44px 可触控。

### patch

- [x] [Review][Patch] el-select 下拉选项 34px 低于 44px 触控目标 [frontend/src/components/task/TaskForm.vue] — 已应用：两个 el-select 加 `popper-class="task-form-select-popper"`，新增非 scoped `<style>` 块在 `@media (max-width:1023px)` 下抬高 `.task-form-select-popper .el-select-dropdown__item` 至 `height:44px;line-height:44px`（EP `.el-select-dropdown__item` 默认 `height:34px`，特异性 0,2,0 覆盖）。
- [x] [Review][Patch] AC1 el-col 单列 + AC2 44px 从未在运行时测量（仅静态源码正则）[frontend/e2e/mobile-lab.spec.ts] — 已应用：移动提交 E2E 增加几何断言（两个 `.el-col` 纵向堆叠 `secondCol.y >= firstCol.y+height`、`.el-input__inner` 与 `.el-select__wrapper` `boundingBox().height >= 44`）+ 表单页无横向滚动断言。
- [x] [Review][Patch] 新 E2E 隐式耦合 24.A1 describe 的 beforeEach [frontend/e2e/mobile-lab.spec.ts] — 已应用：两个新用例各自注册 `**/api/config/options` mock，不再依赖共享 beforeEach。
- [x] [Review][Patch] `/api/upload` mock 非 POST 请求挂起 + h5ad/fasta 相同 payload + 子路径未守卫 [frontend/e2e/mobile-lab.spec.ts] — 已应用：非 POST 分支 `route.continue()`；按 `postData()` 中 `filename="test.fasta"` 区分 payload（返回不同 filepath/filename）。
- [x] [Review][Patch] 提交 E2E 在 config options 加载完成前 tap organ select [frontend/e2e/mobile-lab.spec.ts] — 已应用：`goto` 前注册 `page.waitForResponse('/api/config/options')` 并 `await optionsLoaded` 后再交互（Promise 等待式）。
- [x] [Review][Patch] Escape 关闭多选依赖 input 焦点保持 [frontend/e2e/mobile-lab.spec.ts] — 已应用：改为 `page.locator('.el-select__popper').last().press('Escape')`（在 popper 上按 Esc，与桌面 form-detail.spec.ts 一致）。
- [x] [Review][Patch] 新挂载单测发起真实 axios XHR（TaskForm onMounted→loadConfigOptions）+ TaskDetail useRouter 无 router [frontend/tests/unit/TaskForm-TaskDetail-mobile.test.js] — 已应用：顶部 `vi.mock('@/api/config.js')`/`@/api/upload.js`/`@/api/tasks.js`/`vue-router`，`vi` 现在被使用。
- [x] [Review][Patch] 静态正则断言结构盲点 [frontend/tests/unit/TaskForm-TaskDetail-mobile.test.js] — 已应用：桌面 32px 守卫改为 `src.split('@media (max-width: 1023px)')[0]` 断言 base 块含 32px（32px 若移入 media 块会报红）；断点断言统一更新为 1023px（D1 决议）。
- [x] [Review][Patch] 44px `.el-input__inner` 下后缀图标行高仍为 32px [frontend/src/components/task/TaskForm.vue] — 已应用：media 块内补 `:deep(.el-input__suffix){line-height:44px}`。

### defer

- [x] [Review][Defer] E2E 分支覆盖有限（仅 finished/owner/private 详情 + 匿名提交）[frontend/e2e/mobile-lab.spec.ts:137-244] — running/queued 详情（progress+step_text）、非 owner/匿名详情（visibility 区隐藏）、登录态提交（visibility 区 + ElMessageBox confirm）无移动覆盖。AC3 只要求提交+详情两条主路径，已满足；扩展属后续故事/补测。deferred, pre-existing beyond-AC
