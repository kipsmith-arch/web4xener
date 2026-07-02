---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04c-aggregate
  - step-05-validate-and-complete
lastStep: step-05-validate-and-complete
lastSaved: 2026-07-02T21:15:00+08:00
storyId: 18.B2
storyKey: 18-B2-矢量导出-utils-+-ReportHeader-导出下拉
storyFile: _bmad-output/implementation-artifacts/18-B2-矢量导出-utils-+-ReportHeader-导出下拉.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-18-B2-矢量导出-utils-+-ReportHeader-导出下拉.md
generatedTestFiles:
  - frontend/tests/unit/export-svg.test.js
  - frontend/tests/unit/ReportHeader.test.js
inputDocuments:
  - story: implementation-artifacts/18-B2-矢量导出-utils-+-ReportHeader-导出下拉.md
  - knowledge: component-tdd.md
  - knowledge: test-quality.md
  - knowledge: test-healing-patterns.md
  - knowledge: test-levels-framework.md
  - knowledge: selector-resilience.md
  - config: _bmad/tea/config.yaml
---

# ATDD 检查表：Story 18.B2 — 矢量导出 utils + ReportHeader 导出下拉

## 🔴 TDD 红阶段（当前）

✅ 红阶段测试脚手架已生成

| 测试文件 | 测试数量 | 状态 |
|---------|---------|------|
| `frontend/tests/unit/export-svg.test.js` | 6 | ✅ 全部 `test.skip()` |
| `frontend/tests/unit/ReportHeader.test.js` | 5 | ✅ 全部 `test.skip()` |
| **合计** | **11** | **🔴 红阶段** |

---

## 验收标准覆盖

| AC | 测试 | 文件 | 优先级 |
|----|------|------|--------|
| AC1 (export-svg.js) | `exportUmapSvg()` — canvasRef → Blob → 下载 | export-svg.test.js | P0 |
| AC1 | `exportSvgFromDOM()` — 克隆 SVG + CSS 内联 → 下载 | export-svg.test.js | P0 |
| AC1 | `exportFullPDF()` — window.print() | export-svg.test.js | P0 |
| AC1 | `exportSvgFromDOM()` — 跨域 CSS 静默跳过 | export-svg.test.js | P1 |
| AC1 | `exportSvgFromDOM()` — CSS 内联 `<style>` 注入 | export-svg.test.js | P1 |
| AC1 | `exportUmapSvg()` — 参数校验（无 exportSVG 时静默 return） | export-svg.test.js | P1 |
| AC2 (ReportHeader) | 渲染标题含 task label | ReportHeader.test.js | P0 |
| AC2 | 渲染 Cluster 选择器 | ReportHeader.test.js | P0 |
| AC2 | 渲染导出下拉按钮 + Download 图标 | ReportHeader.test.js | P0 |
| AC2 | 导出下拉菜单项数量 = 6（含分割线） | ReportHeader.test.js | P0 |
| AC2 | 点击导出 UMAP SVG → 调用 exportUmapSvg | ReportHeader.test.js | P0 |
| AC4 (文件名) | 文件名格式 `{taskId}_umap_full.svg` 等 | (在 export-svg.test.js 中验证) | P1 |
| AC6 (回归) | `npm run lint` + `npm run build` + 旧测试通过 | — | P0 |

---

## 按 Task 的激活顺序

### Task 1: export-svg.js 实现
1. ✅ 创建 `frontend/src/utils/export-svg.js`
2. 移除 `export-svg.test.js` 中第 18-23 行的 TEMP STUBS
3. 取消注释 import
4. 逐个移除 `test.skip()` 运行验证

### Task 2: ReportHeader.vue 实现
1. ✅ 创建 `frontend/src/components/report/ReportHeader.vue`
2. 逐条移除 `ReportHeader.test.js` 中的 `test.skip()`
3. 验证组件渲染和导出交互

### Task 3: print.css
- 手动验证：Chrome 打印预览确认 @media print 样式生效

---

## 实现指导

**需创建的模块文件：**
- `frontend/src/utils/export-svg.js` — 3 个导出函数
- `frontend/src/components/report/ReportHeader.vue` — ReportHeader 组件
- `frontend/src/assets/print.css` — @media print 样式

**测试激活命令：**
```bash
cd frontend
npx vitest run tests/unit/export-svg.test.js
npx vitest run tests/unit/ReportHeader.test.js
```

**回归检查：**
```bash
cd frontend
npm run lint
npm run build
npm test
```

---

## TDD 红阶段合规记录

- ✅ 所有测试使用 `test.skip()`
- ✅ 所有测试断言期望行为（非占位断言）
- ✅ 测试在实现前将失败
- ✅ 测试框架: Vitest + happy-dom
- ✅ 生成模式: AI Generation
- ✅ 知识片段加载: component-tdd, test-quality, test-healing-patterns
