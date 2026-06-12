---
title: '首页页眉/页脚样式打磨 + copyright 占位'
type: 'fix'
created: '2026-06-12'
status: 'done'
route: 'one-shot'
baseline_commit: 'a56f395'
---

# 首页页眉/页脚样式打磨 + copyright 占位

## Intent

**Problem:** 首页(`Landing.vue`)的页眉(`nav.top`)与页脚(`footer`)风格太单调、字号偏小(nav 12.5px / footer 12px);页眉右侧的 "Try" 仅是与导航锚点同款的纯文本链接,缺乏 CTA 存在感;页脚是单行 `xener · bgi-research · /landing is for visitors · built …`,**没有 copyright 占位**。

**Approach:** 纯 `Landing.vue` 单文件改动(template + scoped CSS,零爆炸半径,沿用既有 light/mono/sharp 设计语言与 CSS 变量)。
- **页眉:** nav 高度 56→60px(同步 `.landing-page` padding-top 56→60px,唯一耦合点);logo 13→15px、品牌名加粗 600;导航锚点 12.5→13.5px;"Try" 升级为填充式 CTA(`--accent` 绿底白字、3px 圆角、hover 加深 + 箭头位移),对比度白字/绿底 ≈5.08:1 过 WCAG AA。
- **页脚:** 加 `--bg-elev` 背景与更大 padding;重构为两段——`foot-main`(品牌 logo+名 / 快捷锚点导航 / 回到顶部按钮)+ 分隔线 + `foot-meta`(`© 2026 BGI Research Group. All rights reserved.` copyright 占位 / build 元信息);字号 12→13px。
- **评审采纳(2 patch):** 顶部 `<nav class="top">` 补 `aria-label="Primary"`(因新增了带 label 的页脚 `<nav>`,两个 landmark 需各自命名);页脚快捷导航补回 `#schematic` 与页眉 6 锚点对齐。
- 保留 `data-testid="nav-try"` 与 `to="/try"`,e2e(`landing.spec.ts`/`router-convergence.spec.ts`)断言不受影响。

## Suggested Review Order

- 页眉:Try CTA 与 nav 排版(60px 高度 + 两处耦合的 padding-top)
  [`Landing.vue:8`](../../frontend/src/views/Landing.vue#L8)
- 页脚:两段结构 + copyright 占位 + 快捷导航
  [`Landing.vue:1335`](../../frontend/src/views/Landing.vue#L1335)
- scoped CSS:try-link CTA 样式 + 对比度相关的 `--accent` 填充
  [`Landing.vue:1567`](../../frontend/src/views/Landing.vue#L1567)
- scoped CSS:footer 区块(背景/分段/copyright/build)
  [`Landing.vue:2099`](../../frontend/src/views/Landing.vue#L2099)
