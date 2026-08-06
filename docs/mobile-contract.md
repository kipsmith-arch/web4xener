# Xener 移动端公共契约（Story 24.0 hub）

> **状态：** 生效（与实现逐项核对，2026-08-04）
> **消费方：** Epic 24 全部 track（24.A1/A2 · 24.B1/B2 · 24.C1/C2）——本契约是各 track **唯一**允许依赖的 24.0 产出；track 之间禁止互相依赖。
> **对齐依据：** AD-36（ARCHITECTURE-SPINE.md）、UX-DR24（ux-design-specification.md §7.3）、PRD §5.1/§5.3。
> **说明：** AD-36/UX-DR24 原文措辞为桌面严格 `>1024px`、平板 `768-1024px`。本契约与实现统一采用 CSS `min-width` 惯例（桌面 `≥1024px`、平板 `768px–1023px`），语义等价（仅 1024px 单点归属差异），以本契约为准。

## 1. 断点（Breakpoints）

### 1.1 三档定义（UX-DR24 / AD-36）

| 档位 | 宽度范围 | 说明 |
|------|---------|------|
| `mobile`  | `< 768px`            | 移动端（iPhone/Pixel 等触屏） |
| `tablet`  | `768px – 1023px`     | 平板 |
| `desktop` | `≥ 1024px`           | 桌面（现状基线） |

### 1.2 断点 Token（单一事实来源）

`frontend/src/assets/design-tokens.css` 的 `:root`：

```css
--bp-tablet:  768px;
--bp-desktop: 1024px;
```

- **CSS media query 必须使用与 token 相同的字面量**（`768px` / `1024px`）：CSS 自定义属性无法在 media-query 条件中解析，故 token 供 JS（`useBreakpoint`）与文档消费，media query 内写死同值并保持同步。
- 新增响应式样式优先用 **min-width 移动优先** 写法；确有需要时用 `@media (max-width: 767px)` 表示"移动端专用"（= `< 768px`），**不要**用 `max-width: 768px`（会把 768px 档误归为移动）。

### 1.3 断点工具 Class（供各 track 复用的 CSS 可见性帮助类）

定义于 `design-tokens.css` 文件末尾，命名契约：

| Class | 可见范围 |
|-------|---------|
| `.bp-mobile-only`  | 仅 `< 768px`（移动） |
| `.bp-tablet-only`  | 仅 `768px – 1023px`（平板） |
| `.bp-desktop-only` | 仅 `≥ 1024px`（桌面） |
| `.bp-mobile-up`    | `≥ 768px`（平板 + 桌面） |
| `.bp-tablet-up`    | `≥ 1024px`（桌面） |
| `.bp-desktop-down` | `< 1024px`（移动 + 平板） |

用法示例：桌面显示、移动隐藏的徽标 → `class="badge bp-desktop-only"`。

## 2. useBreakpoint composable

### 2.1 API

文件：`frontend/src/composables/useBreakpoint.js`（模块级 `ref()` 单例，**非 Pinia**——AGENTS.md 硬约束，Pinia 仅限 ReportPage `useReportStore`）。

```js
import { useBreakpoint } from '@/composables/useBreakpoint'

const { isMobile, isTablet, isDesktop, current, isReady } = useBreakpoint()
```

| 返回项 | 类型 | 说明 |
|--------|------|------|
| `isMobile`  | `ref<boolean>` | 宽度 `< 768px` |
| `isTablet`  | `ref<boolean>` | 宽度 `[768, 1024)` |
| `isDesktop` | `ref<boolean>` | 宽度 `≥ 1024px` |
| `current`   | `ref<'mobile' \| 'tablet' \| 'desktop'>` | 当前档位字符串 |
| `isReady`   | `ref<boolean>` | 是否已初始化 |

### 2.2 行为契约

- 通过两条 `matchMedia` 查询组合出三态：`(min-width: 768px)` 与 `(min-width: 1024px)`，并在 `change` 事件上重算（兼容旧 `addListener` API）。
- **降级**：`matchMedia` 缺失（SSR / 测试环境）时降级为 `isDesktop = true`，不抛错。
- **单例**：所有消费方共享同一组 `ref`；同一视口只有一个监听器对。
- **新页面级适配必须复用 `useBreakpoint`**（AD-36），不要各自造轮子。

## 3. TopNav 汉堡菜单（AC2 相关）

- 汉堡按钮 `data-testid="nav-hamburger"`，**仅 `< 768px` 显示**（CSS `@media (max-width: 767px)`）。
- 触控目标 **≥ 44×44px**；带 `aria-expanded`（`true/false`）与 `aria-label`（i18n key：`nav.menu` / `nav.closeMenu`）。
- 点击汉堡展开/收起；点击下拉内任一导航链接自动收起。
- 桌面（`≥ 1024px`）表现与现状完全一致（`data-testid="nav-home"` 等不变）。
- 平板（`768px – 1023px`）沿用桌面内联导航（不出现汉堡）。

## 4. UmapCanvas 触摸行为（AC3）

### 4.1 tap 显示/隐藏 tooltip

- **单指 tap 数据点** → 显示 tooltip（复用 `quadtree.find` + `createNodeTooltip`；内容与 hover 相同：`Cluster: X, Cell Type: Y`，`escapeHtml` 转义）。
- **tap 空白区域** → 隐藏 tooltip。
- **双指 pinch** → 不触发 tap tooltip，交由 d3 zoom 处理。
- **桌面 hover 行为保留**（`mousemove` 逻辑不变）。
- tap tooltip 用触摸点坐标定位（`touches[0].pageX/pageY`），挂载 `<body>` 不被裁剪。

### 4.2 与图例/缩放的关系（防回归）

- 图例 touch 拖拽（`onLegendDragStart`）**优先**：命中图例矩形时走拖拽分支；未命中且为单指触摸时才走 tap tooltip 分支。
- **单指滚动 / 双指缩放分流**（24.0 review deferred 决策）：canvas 声明 `touch-action: pan-y`——浏览器认领单指纵向拖动做**原生页面滚动**（占满视口的 UMAP 不再挡住页面滚动）；pinch 不在 `pan-y` 允许集内，故 touch 事件仍交给 d3 zoom，且 d3 zoom 的 filter 只接受 `touches.length >= 2` 的 touchstart（单指不再 pan 画布）。桌面滚轮缩放 / 鼠标拖拽不受影响。
- canvas 被浏览器认领滚动触发 `touchcancel` 时取消 pending tap tooltip，避免 tooltip 残留到已滚走的数据点。
- 手势实际平移/缩放（zoom `zoom` 事件）时隐藏 tap tooltip。
- 保留：图例 click 高亮 toggle、拖拽/平移后 `suppressClick` 吞掉尾随 click、dblclick 重置视图、tooltip 挂 `<body>`。
- tap 触发的尾随 click 通过 `lastTouchTime`（`Date.now() - lastTouchTime < 1000`）识别为"触摸来源"，据此对图例行使用**扩展命中区**。

### 4.3 触控目标 ≥ 44px

- 图例行绘制高度 20px，触摸命中区向上下各扩展 12px（共 **44px**，WCAG 2.5.5）；视觉绘制不变。
- 桌面鼠标命中保持原样（不扩展），保证桌面点击精度不受影响。
- 其他可点元素（TopNav 汉堡、LoginModal 输入/按钮、SiteFooter `top-btn`）在移动断点下均保证 ≥ 44px。

## 5. Playwright 移动 fixtures（AC4）

- `playwright.config.ts` 新增两个项目：`mobile-iphone`（`devices['iPhone 13']`）、`mobile-pixel`（`devices['Pixel 7']`），均 `hasTouch: true`。
- **桌面项目 `testIgnore: /mobile-.*\.spec\.ts/`**，移动项目 `testMatch: /mobile-.*\.spec\.ts/`——新移动 spec 以 `mobile-` 前缀命名即自动归入移动项目，不会在桌面项目误跑。
- 工具：`frontend/e2e/support/helpers/mobile.ts` 导出 `isMobile`、`assertViewportIsMobile`、`navigateViaRouter`。断点阈值与 §1.1 一致（`MOBILE_BP = 768`）。`isTablet`/`isDesktop`/`tapByTestId`/`tapLocator`/`assertViewportSize` 曾为 24.A/B/C 预留，三 track 完成后确认无消费，已在 24.0 review deferred 收尾中移除。
- 现有移动 spec：`frontend/e2e/mobile-hub.spec.ts`（汉堡展开/收起、UmapCanvas tap tooltip、断点冒烟），全部走 `page.route` mock，无需后端。

## 6. 消费约定（给 24.A1/A2 · 24.B1/B2 · 24.C1/C2）

1. **禁止 track 间互相依赖**——只能依赖本契约与 24.0 实现。
2. 页面级响应式：优先用 `.bp-*` 工具 class 或 `@media (min-width: 768px)` / `(max-width: 767px)`；需要 JS 感知档位时用 `useBreakpoint()`。
3. 共享组件触摸改造（TopNav 汉堡、SiteFooter 堆叠、LoginModal 触控目标、UmapCanvas tap/pinch/图例触控）已在 24.0 完成——track 只做**页面级**布局，不得重写这些组件的移动行为。
4. 触控目标一律 ≥ 44×44px（WCAG 2.5.5）。
5. 纯前端：不修改任何后端 API 契约。
