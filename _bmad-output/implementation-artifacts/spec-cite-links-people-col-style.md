---
title: 'Cite 页 links 换 people-col 风格 + 占位禁止态修复'
type: 'feature'
created: '2026-08-03'
status: 'done'
route: 'one-shot'
---

# Cite 页 links 换 people-col 风格 + 占位禁止态修复

## Intent

**Problem:** Cite 页 links 段所有链接都是 `href:'#'` 占位，CSS 给占位加 `cursor:not-allowed` 且点击被 `preventDefault`，用户悬停看到禁止光标、无法选中复制，视觉上"像坏掉了"；该段样式也与页面其余 people-col 卡片（等宽字体大写标题 + 上下分隔行）不统一。

**Approach:** 将 links 段改为 people-col 风格卡片（新增 `citePage.linksTitle` 标题），链接渲染为 `<a target="_blank" rel="noopener noreferrer">`；占位链接（`href:'#'`）保持可选中复制、去掉禁止光标、移出 tab 序并禁止跳转（避免开无意义新标签页），真实链接点击在新标签页打开，note 为空时省略右侧单元格。

## Suggested Review Order

**people-col 卡片化**

- links 段改用 `.people-col` 卡片 + `Links` 标题 + label/note 行布局
  [`CitePage.vue:68`](../../frontend/src/views/CitePage.vue#L68)

- 占位守卫：`href:'#'` 时阻止跳转并移出 tab 序，真实链接放行
  [`CitePage.vue:115`](../../frontend/src/views/CitePage.vue#L115)

- 链接用文本安全的 accent 色（对比度 ≥4.5:1），hover 下划线
  [`CitePage.vue:199`](../../frontend/src/views/CitePage.vue#L199)

**模板配置**

- 移除已无用的 `placeholder` 字段，`href` 为未来真实地址留位
  [`citeTemplate.js:41`](../../frontend/src/config/citeTemplate.js#L41)

**i18n 标题**

- 新增 citePage.linksTitle（英文 Links / 中文 链接）
  [`en-US.js:340`](../../frontend/src/i18n/locales/en-US.js#L340)
  [`zh-CN.js:332`](../../frontend/src/i18n/locales/zh-CN.js#L332)

**测试**

- links 渲染、占位守卫、真实链接放行、空 note 省略
  [`CitePage.test.js:84`](../../frontend/tests/unit/CitePage.test.js#L84)

## Verification

**Commands:**
- `npx eslint src/views/CitePage.vue src/config/citeTemplate.js src/i18n/locales/en-US.js src/i18n/locales/zh-CN.js tests/unit/CitePage.test.js` -- expected: 无告警
- `npm test -- tests/unit/CitePage.test.js` -- expected: 7 passed
- `npm run build` -- expected: 构建成功
