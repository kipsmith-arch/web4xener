---
title: '收敛剩余硬编码 px 字号到设计 token 体系'
type: 'refactor'
created: '2026-08-03'
status: 'done'
route: 'one-shot'
---

# 收敛剩余硬编码 px 字号到设计 token 体系

## Intent

**Problem:** 全站仍有约 20 处硬编码 `font-size: Npx`（14/15/16/20/22/24/32/40/44/72/104px 等），绕过 design-tokens.css 字号体系，导致全局提号只能部分生效、后续维护需逐文件改。

**Approach:** 在 design-tokens.css 补齐缺失字号 token（`--font-size-md` 14px、`--font-size-20` 20px、`--font-size-22` 22px、`--font-size-hero`/`hero-md`/`hero-sm` 104/72/44px），并把所有剩余硬编码 `font-size: Npx` 收敛为 `var(--font-size-*)` 引用（值保持不变，零视觉变化）。SVG 数据可视化内部文本（9-11px font-size 属性）按 frozen spec 明确排除。

## Suggested Review Order

**Token 体系（设计入口）**

- 补齐字号 scale 缺失档位，保证收敛值恒等
  [`design-tokens.css:69`](../../frontend/src/assets/design-tokens.css#L69)

- Landing hero 三档响应式字号 token 化
  [`Landing.vue:1346`](../../frontend/src/views/Landing.vue#L1346)

**收敛点（值恒等替换）**

- 弹窗/表单/图标字号 token 化
  [`LoginModal.vue:428`](../../frontend/src/components/LoginModal.vue#L428)

- 窗帘抽屉聊天文本/输入/按钮 14px → md
  [`CurtainDrawer.vue:534`](../../frontend/src/components/report/CurtainDrawer.vue#L534)

- 组装线站图标 22px / 紧凑 16px
  [`AssemblyLine.vue:189`](../../frontend/src/components/common/AssemblyLine.vue#L189)

- 页面标题（Cite 32px / GeneTable 24px / TopNav 品牌 16px / LanguageSwitcher 12px）
  [`CitePage.vue:132`](../../frontend/src/views/CitePage.vue#L132)

**运行时组合样式（含回退）**

- 工具提示 var() 引用 + 回退值，防 token 缺失时静默继承
  [`UmapCanvas.vue:936`](../../frontend/src/components/result/UmapCanvas.vue#L936)

- node-display 工具提示同步收敛
  [`node-display.js:113`](../../frontend/src/utils/node-display.js#L113)
