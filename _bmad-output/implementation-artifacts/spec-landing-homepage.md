---
title: '合入 Landing 主页并将 Dashboard 迁至 /try'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: '8668a8d7f807270349f98a97f1d2d8a17495ed6e'
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-web4xener-2026-06-08-landing/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-web4xener-2026-06-08-landing/EXPERIENCE.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-web4xener-2026-06-08-landing/mockups/landing.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 刚设计完成的 marketing landing（schematic-only、纯静态）尚未进入代码。项目根路由 `/` 目前是 Lab Dashboard 工作台，缺少对外的主页入口。

**Approach:** 把 mock（`mockups/landing.html`）移植为自包含的 `frontend/src/views/Landing.vue`（`<script setup>` + `<style scoped>`，系统字体，不用 Element Plus，**纯亮色、去掉暗色与主题切换**）。路由 `/` 指向 Landing、Dashboard 迁到 `/try`，并修正所有原本指向 `/`（= 工作台）的内部跳转。

## Boundaries & Constraints

**Always:**
- Landing 是自包含 SFC：`<script setup>` + `<style scoped>`，系统 mono/sans 字体栈，零 webfont，不引入任何 Element Plus 组件。
- 设计 token（`--bg/--text/--accent/--accent-2/--warn/--err/--border*` 等）定义在组件根 `.landing-page` 上（**不是 `:root`**），避免泄漏到 Element Plus。
- Landing 路由设 `meta: { hideNavHeader: true }`，避免与 Landing 自带 nav 形成双导航。
- 保留 mock 的全部 a11y 基建：skip link（首个可聚焦）、`:focus-visible`、`prefers-reduced-motion`、landmark（`<main>`/`role="contentinfo"`）、KG `<title>`、`aria-label`、单 `<h1>`。
- 保留 schematic-only 内容（无 `PRJNA662627`、无物种名/基因名/细胞类型名、无具体文件大小/耗时/簇数）。
- Landing nav 的 `Try` 用 `<router-link to="/try">`；段内锚点保持 `<a href="#...">`。
- 所有原 `push('/')`（语义=回工作台）改为 `/try`；catch-all（未知路由）保持 redirect `/`（主页）。

**Ask First:**
- 若 E2E 测试除入口 `goto('/')` 外还断言了 `/` 的 dashboard 结构（即不止改路径），需确认改测试还是改实现。
- 若移植中 mock 某段交互需要超出"静态页 + 一个 ↑top 按钮"的 JS。

**Never:**
- 不保留暗色主题 / 主题切换按钮 / `html[data-theme]` / `localStorage["xener-landing-theme"]`。
- 不引入 `/login` 路由（登录仍是 dashboard 的 `LoginModal`）。
- 不改 Dashboard/ResultPage/Admin 的内部 UX，只改其路由位置与跳转目标。
- 不引入 webfont、图标库、Element Plus 到 Landing。
- 不提交 `frontend/nul` 垃圾文件，也不改其它无关的未跟踪基建文件。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 访客进主页 | GET `/` | 渲染 Landing（亮色、固定顶栏），不渲染 App 级 NavHeader | N/A |
| 点 Try | Landing 顶栏点 `Try` | SPA 跳转 `/try`，渲染 Lab Dashboard（含 NavHeader） | N/A |
| 结果页返回 | `/result/:id` 点返回 | 回到 `/try`（不是 Landing） | N/A |
| 登出 | `/try` 已登录用户登出 | 跳到 `/try`（公共态） | 登出请求失败也跳 `/try` |
| 未知路由 | GET `/nonexistent` | redirect 到 `/`（主页） | N/A |
| 非管理员访问 | GET `/admin` 非 admin | 跳到 `/try` | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/Landing.vue` -- **新建**；`<script setup>`+`<style scoped>` 自包含主页，移植自 `mockups/landing.html`（light-only）；token 挂 `.landing-page` 根，nav fixed + page padding-top:56px，仅保留 `scrollToTop` 脚本
- `frontend/src/router/index.js` -- `/`→Landing（`meta.hideNavHeader`）；新增 `/try`→LabDashboard（name `LabDashboard`）；admin guard fallback `'/'`→`'/try'`；catch-all 仍 `redirect:'/'`
- `frontend/src/App.vue` -- `handleLogout` 成功/失败两处 `push('/')`→`'/try'`
- `frontend/src/views/ResultPage.vue` -- error 空状态按钮 `push('/')`→`'/try'`（~L21）+ `goBack` `replace({path:'/'})`→`'/try'`（~L225）
- `frontend/src/components/AdminPage.vue` -- onMounted 非 admin、`watch(isAdmin)`、返回按钮共 3 处 `push('/')`→`'/try'`
- `frontend/src/components/layout/NavHeader.vue` -- `goBack` `push('/')`→`'/try'`
- `frontend/e2e/support/helpers/auth.ts` -- `loginViaEmail` 入口 `goto('/')`→`'/try'`（共享登录助手）
- `frontend/e2e/{login,auth,form-detail,center-area,tasks,old-components-cleanup,task-visibility}.spec.ts` -- 入口 `goto('/')`→`'/try'`（语义=打开工作台）
- `frontend/e2e/landing.spec.ts` -- **新建**；@smoke：访问 `/` 见 Try 链接（href `/try`）且无 `.el-header`
- `frontend/e2e/router-convergence.spec.ts` -- 已更新到新契约：登出/结果页返回/admin guard 收敛断言 `'/'`→`'/try'`；NavHeader-on-routes 的 `/` 入口改 `/try`；未知路由→`/`（Landing）改断言 Try 链接(aria-label)且无 `.el-header`
- `mockups/landing.html` -- 移植源（只读参考）

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/views/Landing.vue` -- 新建：移植 mock 的 nav + 6 section（hero/schematic/graph/box/how/cite）+ footer；删主题切换 button、`html[data-theme]`/`@media prefers-color-scheme` CSS、localStorage 主题 JS；palette 提为亮色默认并挂 `.landing-page` 根；`Try`→`<router-link to="/try">`；保留 ↑top 按钮与全部 a11y -- 主页落地
- [x] `frontend/src/router/index.js` -- `/`→Landing（`meta:{hideNavHeader:true}`）；新增 `/try`→`LabDashboard`；admin guard 的 `return '/'`→`'/try'`；catch-all 保持 `redirect:'/'` -- 路由重组
- [x] `frontend/src/App.vue` -- `handleLogout` 成功/失败两处 `router.push('/')`→`'/try'` -- 登出回工作台
- [x] `frontend/src/views/ResultPage.vue` -- 返回按钮 `push('/')`→`'/try'` -- 结果页返回工作台
- [x] `frontend/src/components/AdminPage.vue` -- 3 处 `push('/')`→`'/try'` -- admin 跳转回工作台
- [x] `frontend/src/components/layout/NavHeader.vue` -- 返回按钮 `push('/')`→`'/try'` -- 头部返回工作台
- [x] `frontend/tests/e2e/*.spec.ts` -- 审计：将假定 `/` = dashboard 的入口 `goto('/')` 改为 `'/try'`；按需补一条 landing 冒烟（访问 `/` 见 Try 链接）-- 保持测试通过

**Acceptance Criteria:**
- Given 访客打开 `/`，when 页面加载，then 显示 Landing（亮色、固定顶栏、4 张 pipeline 卡、schematic UMAP/KG），且不渲染 App 级 NavHeader。
- Given 在 Landing，when 点顶栏 `Try`，then SPA 跳 `/try` 并显示 Lab Dashboard（含 NavHeader）。
- Given Landing DOM，when 检查，then 无 `html[data-theme]`、无主题切换按钮、无 `localStorage` 主题键；token 定义在 `.landing-page` 而非 `:root`。
- Given 已登录用户在 `/try`，when 登出，then 跳 `/try`（公共态），不被踢到 Landing。
- Given 键盘用户在 Landing，when Tab，then skip link 第一、`Try` 可达、`:focus-visible` 可见。
- Given `npm run build`，when 执行，then 构建成功且无 Landing 相关报错。

## Design Notes

- **Token 隔离**：mock 用全局 `:root { --bg... }`；移植时改挂组件根 `.landing-page`，配 `<style scoped>`，Element Plus（亮色）不受影响。`var(--bg)` 等在组件内从 `.landing-page` 祖先解析。
- **跳转语义**：原代码所有 `push('/')` 都意为"回工作台"，迁移后保持该语义 → `/try`。仅 catch-all（未知路由兜底）保持 `/`（主页）。
- 示例（Try 链接 + token 根）：
  ```vue
  <router-link to="/try" class="try-link" aria-label="Open the lab dashboard, start a task">Try</router-link>
  ```
  ```css
  .landing-page { --bg:#FAFBFC; --text:#1F2328; --accent:#1A7F37; --accent-2:#0969DA; /* ...亮色默认 */ }
  ```

## Verification

**Commands:**
- `cd frontend && npm run build` -- expected: 构建成功，无报错
- `cd frontend && npm run lint` -- expected: 通过或仅自动可修复项
- `cd frontend && npx playwright test --grep "@smoke" --project=chromium` -- expected: 冒烟通过（入口已适配 `/try`）

**Manual checks:**
- 浏览器开 `/`：亮色 Landing、顶栏 `position: fixed`、无主题切换按钮；Network 面板无 webfont 请求。
- 点 `Try` → `/try` 显示 Dashboard；进 `/result/:id` 点返回 → 回到 `/try`。

## Suggested Review Order

**路由重组（入口）**

- 根路由现在是 Landing，工作台迁到 `/try`——先看这里抓整体意图
  [`router/index.js:6`](../../frontend/src/router/index.js#L6)
- `/try` → LabDashboard（组件不变，仅换路径）
  [`router/index.js:12`](../../frontend/src/router/index.js#L12)
- admin guard 非管理员回落到 `/try`；catch-all 仍 `/`（404→主页，故意）
  [`router/index.js:48`](../../frontend/src/router/index.js#L48)

**Landing 视图**

- 自包含 SFC：`<style scoped>` + 仅 `scrollToTop`，无 Element Plus
  [`Landing.vue:1`](../../frontend/src/views/Landing.vue#L1)
- token 挂 `.landing-page` 根（非 `:root`），亮色默认，防泄漏到 Element Plus
  [`Landing.vue:900`](../../frontend/src/views/Landing.vue#L900)
- nav `position: fixed`（顶栏钉住）；`Try` 用 `data-testid` 解耦测试
  [`Landing.vue:1014`](../../frontend/src/views/Landing.vue#L1014)

**内部跳转收敛到 /try**

- 登出成功/失败都回工作台 `/try`，不被踢到主页
  [`App.vue:43`](../../frontend/src/App.vue#L43)
- 结果页返回用 `replace` 回 `/try`（带 selectTask）
  [`ResultPage.vue:225`](../../frontend/src/views/ResultPage.vue#L225)
- 头部返回按钮 → `/try`
  [`NavHeader.vue:57`](../../frontend/src/components/layout/NavHeader.vue#L57)
- admin 三处跳转（登出/守卫/返回）→ `/try`
  [`AdminPage.vue:21`](../../frontend/src/components/AdminPage.vue#L21)

**测试（外围）**

- 新增 landing 冒烟：`/` 见 Try 链接、无 `.el-header`
  [`landing.spec.ts:5`](../../frontend/e2e/landing.spec.ts#L5)
- convergence 测试更新到新契约（收敛 `/try`、未知路由→Landing）
  [`router-convergence.spec.ts:9`](../../frontend/e2e/router-convergence.spec.ts#L9)
- 登录助手入口 `goto('/')`→`/try`（NavHeader 仅在工作台有登录入口）
  [`auth.ts:17`](../../frontend/e2e/support/helpers/auth.ts#L17)
