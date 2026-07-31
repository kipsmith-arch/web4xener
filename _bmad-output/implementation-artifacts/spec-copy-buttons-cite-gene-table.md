---
title: 'Cite / Gene Table 复制按钮'
type: 'feature'
created: '2026-07-31'
status: 'done'
route: 'one-shot'
---

# Cite / Gene Table 复制按钮

## Intent

**Problem:** Cite 页与 Gene Table 页只能查看、无法快速复制内容；用户需手动选中引用文本或表格行，体验割裂。

**Approach:** 在两页各加一个 `el-button`（`CopyDocument` 图标 + 文案）：Cite 复制 `.bib` 块原文（每个子 div 一行、换行连接）；Gene Table 用 d3 `csvFormat` 把当前过滤后的 `filteredRows` 按 16 列 prop 顺序序列化为 RFC-4180 CSV 后复制。新增纯函数 `clipboard.js`（async Clipboard API + execCommand 兜底），全 i18n，配单测。

## Suggested Review Order

**复制工具（基础设施）**

- 纯函数 copyText：secure context 走 navigator.clipboard，否则 textarea + execCommand 兜底，失败兜底不抛
  [`clipboard.js:16`](../../frontend/src/utils/clipboard.js#L16)

- 兜底实现：隐藏 textarea、try/catch 包 execCommand、成功失败都清理 DOM
  [`clipboard.js:34`](../../frontend/src/utils/clipboard.js#L34)

**Cite 页 — 复制引用块**

- 按钮：sec-head 改 flex，h1 与按钮同行，desc 换行到下；testid `cite-copy`
  [`CitePage.vue:7`](../../frontend/src/views/CitePage.vue#L7)

- 处理器：读 `.bib` 子元素 textContent 按 \n 连接，HTML 实体已被渲染解析为真实字符
  [`CitePage.vue:90`](../../frontend/src/views/CitePage.vue#L90)

**Gene Table 页 — 复制为 CSV**

- 按钮：page-head 改 flex，testid `gene-table-copy`
  [`GeneTablePage.vue:7`](../../frontend/src/views/GeneTablePage.vue#L7)

- 处理器：空行先 warning；否则 csvFormat(filteredRows, 16 prop) 正确转义含逗号的基因名列
  [`GeneTablePage.vue:150`](../../frontend/src/views/GeneTablePage.vue#L150)

**i18n（en-US + zh-CN 同构）**

- 新增 citePage.copy/copySuccess/copyFailed 与 geneTable.copy/copySuccess/copyFailed/copyEmpty
  [`en-US.js:332`](../../frontend/src/i18n/locales/en-US.js#L332)

- 中文镜像，结构与键名一一对应
  [`zh-CN.js:324`](../../frontend/src/i18n/locales/zh-CN.js#L324)

**测试（peripheral）**

- 工具单测：secure-context、API 拒绝降级、execCommand 全失败且断言清理
  [`clipboard.test.js:35`](../../frontend/tests/unit/clipboard.test.js#L35)

- CitePage：4 行结构 + 实体已解析 + 成功/失败分支
  [`CitePage.test.js:50`](../../frontend/tests/unit/CitePage.test.js#L50)

- GeneTablePage：csvFormat 收 2 行+16 列名、空行 warning、失败分支
  [`GeneTablePage.test.js:90`](../../frontend/tests/unit/GeneTablePage.test.js#L90)
