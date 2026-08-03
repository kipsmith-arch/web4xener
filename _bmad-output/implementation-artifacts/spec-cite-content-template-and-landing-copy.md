---
title: 'Cite 页内容模板化 + Landing 路径文案修正'
type: 'feature'
created: '2026-08-03'
status: 'done'
route: 'one-shot'
---

# Cite 页内容模板化 + Landing 路径文案修正

## Intent

**Problem:** Cite 页的引用内容（bib 块、链接）硬编码在 Vue 组件内，非开发人员无法通过编辑一个独立模板再重新编译来更新页面；同时 Landing 的 "How it works" 示意图把路径起点标为 species，与实际流程（cluster → marker genes → homolog → celltype）不符。

**Approach:** 将 Cite 页全部内容抽取到 `frontend/src/config/citeTemplate.js` 独立模板（含作者、机构、bib、链接），组件改为渲染模板数据并新增"作者 / 机构"展示区，板块标题走 i18n；Landing 的 "How it works" 路径文案与 SVG 节点（aria、edge title、图例、起始节点）由 species 改为 cluster。

## Suggested Review Order

**Cite 内容模板化**

- 独立内容模板：作者 / 机构 / bib / 链接的唯一编辑源，手动改后重编译即可生效
  [`citeTemplate.js:7`](../../frontend/src/config/citeTemplate.js#L7)

- 组件改为渲染模板数据并新增作者 / 机构展示区
  [`CitePage.vue:21`](../../frontend/src/views/CitePage.vue#L21)

- 占位链接守卫：仅 placeholder 阻止跳转，真实链接可通行
  [`CitePage.vue:100`](../../frontend/src/views/CitePage.vue#L100)

**i18n 板块标题**

- 新增 citePage.authorsTitle / institutionsTitle（英文）
  [`en-US.js:338`](../../frontend/src/i18n/locales/en-US.js#L338)

- 新增 citePage.authorsTitle / institutionsTitle（中文）
  [`zh-CN.js:330`](../../frontend/src/i18n/locales/zh-CN.js#L330)

**Landing 路径文案修正**

- "How it works" 路径句由 species 改为 cluster
  [`Landing.vue:1140`](../../frontend/src/views/Landing.vue#L1140)

## Verification

**Commands:**
- `npm run lint` -- expected: 无告警
- `npx vitest run tests/unit/CitePage.test.js` -- expected: 3 passed
- `npx vitest run tests/unit/cross-section-linkage.test.js tests/unit/AssemblyLine.test.js` -- expected: i18n key 完整性通过
- `npm run build` -- expected: 构建成功
