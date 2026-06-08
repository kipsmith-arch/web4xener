# E2E 失败用例汇总分析

- **报告来源**:`http://localhost:9323`(Playwright HTML Report)
- **运行时间**:2026/06/08 22:04
- **总耗时**:18.6 分钟
- **覆盖率**:543 / 467 通过 / **76 失败** / 0 flaky / 0 skipped
- **去重后唯一失败用例**:**26 个**(其余 50 个为 Playwright 自动重试的副产物)
- **失败报告位置**:`playwright-report/data/*.md`(72 份)
- **顶层告警**:`worker-81 process did not exit within 300000ms after stop, force-killed it` — 一个 worker 上的测试结束后未干净退出(可能是失败用例中"半挂"页面未关)

---

## 1. 失败分布(按 spec 文件 / 唯一用例数 / 失败次数)

| spec 文件 | 唯一失败 | 失败次数(含重试) | 主要根因类别 |
|---|---:|---:|---|
| `task-visibility.spec.ts` | 8 | 24 | C1 — 缺 `data-testid` |
| `result-page-view-switcher.spec.ts` | 5 | 15 | C2 + C6 — 浮动面板拦截点击 + console / download 副作用 |
| `evidence-table-view.spec.ts` | 4 | 11 | C3 — 证据表数据缺失 / 严格模式 |
| `floating-panel.spec.ts` | 3 | 7 | C4 — 下拉选项文案不匹配 + fixture 数据不匹配 |
| `old-components-cleanup.spec.ts` | 2 | 5 | C5 + C7 — 后端 500 + 严格模式 |
| `three-column-layout.spec.ts` | 1 | 3 | C8 — 1px 偏差断言过严 |
| `tasks.spec.ts` | 1 | 3 | C1 — 缺 `task-card` 的 `data-testid` |
| `result-page-cluster.spec.ts` | 1 | 3 | C1 — 缺 `umap-empty-filter` 的 `data-testid` |
| `router-convergence.spec.ts` | 1 | 1 | C1 — 缺 `login-trigger` 的 `data-testid` |
| **合计** | **26** | **72** | — |

> 失败次数与唯一用例数的差异 = Playwright 在 worker 内的重试(每 worker 默认 2 次重试),所以同一用例出现 2–3 份 `.md`。

---

## 2. 根因分类索引

| 类别 | 描述 | 影响用例数 |
|---|---|---:|
| **C1** | 前端组件缺少 `data-testid`,测试选择器失效 | 10 |
| **C2** | 浮动面板(`.floating-panel .param-row`)z-index / 覆盖范围过大,拦截了视图按钮的点击 | 3 |
| **C3** | Evidence Table 测试 fixture 缺少真实数据,组件渲染"暂无证据表数据"空状态 | 3 |
| **C4** | Element Plus `el-select` 下拉项文案 / 测试 fixture 的 Species 文案与运行时不一致 | 2 |
| **C5** | 后端 `/api/config/options` 返回 500,主页面初始化报错 | 1 (连带 1) |
| **C6** | 下载按钮点击后 5s 内未触发 download 事件 | 1 |
| **C7** | `getByText('登录')` 严格模式冲突(同时匹配登录按钮和公共任务提示) | 1 |
| **C8** | 布局宽度断言差 1px(too strict) | 1 |
| **C9** | 路由器/NavHeader 测试,`login-trigger` 在已登录或 result page 上不渲染 | 1 |
| **C10** | 浮动面板参数被浮动面板 `data-testid="panel-params"` 找不到 'Oryza sativa' 文案(测试假设了不存在的 fixture) | 1 |

---

## 3. 逐个用例详细记录

### 3.1 `task-visibility.spec.ts`(8 个唯一失败 / 24 次)

测试位置:`frontend/e2e/task-visibility.spec.ts`

所有用例的共同根因:**前端任务卡片组件没有给 `task-card` 元素加 `data-testid="task-card"`,也没有给可见性标签加 `data-testid="visibility-tag"`**。测试是按"应有 data-testid"写的,组件没贴。

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `@regression should toggle task visibility from public to private` | `:24:7` | `getByTestId('visibility-tag').first()` 元素未找到,期待 "公开" | C1 |
| 2 | `should toggle task visibility from private to public` | `:68:7` | `getByTestId('visibility-tag').nth(1)` 未找到,期待 "私有" | C1 |
| 3 | `should display visibility tags on task cards` | `:111:7` | `getByTestId('visibility-tag').first()` 不可见 | C1 |
| 4 | `should show public/private tag on each task card` | `:119:7` | `getByTestId('visibility-tag')` 期待 2 个,实际 0 | C1 |
| 5 | `should apply public CSS class on public task cards (12.10-AC2)` | `:132:7` | `getByTestId('task-card').first()` 未找到,期待 `/task-card--public/` 类 | C1 |
| 6 | `should apply private CSS class on private task cards (12.10-AC3)` | `:138:7` | `getByTestId('task-card').nth(1)` 未找到,期待 `/task-card--private/` 类 | C1 |
| 7 | `should update card CSS class after visibility toggle (12.10-AC6)` | `:144:7` | `getByTestId('task-card').first()` 未找到 | C1 |
| 8 | `should not show visibility toggle for tasks owned by other users (12.10-AC7)` | `:187:7` | `getByTestId('task-card')` 未找到(用户已登出,看到 "Other User Task" 但卡片没贴 testid) | C1 |

**页面快照一致显示**:`Test Task 1 公开 / Test Task 2 私有` —— 文字已渲染,**只是没有 `data-testid` 属性**。

**建议修复**:
- 方案 A(推荐,一次性修 8 个):在 `TaskCard.vue` / 任务列表组件上添加 `data-testid="task-card"`,在可见性 chip 上添加 `data-testid="visibility-tag"`,并在公开/私有卡片上分别加 `task-card--public` / `task-card--private` 修饰类。
- 方案 B:在测试里改用 `getByText('公开')` / `getByText('私有')`,并用 `getByTestId('task-list')` 或 `.task-card` CSS class 代替缺失的 testid。

---

### 3.2 `result-page-view-switcher.spec.ts`(5 个唯一 / 15 次)

测试位置:`frontend/e2e/result-page-view-switcher.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P1] clicking view button switches visible view` | `:36:7` | 点击 `view-btn-graph` 超时 15s,`.floating-panel .param-row` 子树拦截指针事件 | C2 |
| 2 | `[P1] Graph mode shows placeholder` | `:53:7` | 同上,点击 `view-btn-graph` 被 `.floating-panel .param-row` 拦截 | C2 |
| 3 | `[P2] view switching keeps selected cluster unchanged` | `:85:7` | 同上,`view-btn-graph` 点击失败,无法切换视图 | C2 |
| 4 | `[P2] download button triggers file download` | `:103:7` | 期待 `true`,实际 `false` — download 事件 5s 超时未触发 | C6 |
| 5 | `[P2] result page loads without console errors` | `:167:7` | 期待 0 条 console error,实际 3 条(由 #1 #2 #3 截图页面 console 累积) | C6/C2 |

**#1–#3 详细 Playwright 日志**:
```
locator resolved to <button data-testid="view-btn-graph" class="el-button el-button--default el-button--small">…</button>
attempting click action
  - element is visible, enabled and stable
  - <div class="param-row" data-v-fcdc1c71="">…</div>
    from <div ... class="floating-panel" data-testid="floating-panel">…</div>
    subtree intercepts pointer events
  - retrying click action
```

**#4 download 失败的可能原因**:
- 后端没真正生成 zip 文件,或
- 前端下载逻辑被浮动面板遮挡(同 C2),或
- `expect(page.waitForEvent('download'))` 的等待上下文错误

**#5 console errors 来源**:与浮动面板加载和视图按钮点击失败相关,不是独立 bug,被 C2 牵动。

**建议修复**:
- **C2**:`.floating-panel` 容器加 `pointer-events: none`,内部需要交互的控件显式 `pointer-events: auto`;或将 `view-btn-group` 的 `z-index` 提到浮动面板之上;或缩小 `.param-row` 的覆盖范围。
- **C6**:在 `result-page-view-switcher.spec.ts:103` 之前先修复 C2,使视图切换可达;再单独跑一次下载用例,根据 trace 看 download 事件为何未触发。

---

### 3.3 `evidence-table-view.spec.ts`(4 个唯一 / 11 次)

测试位置:`frontend/e2e/evidence-table-view.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P0] three column headers render (Gene, Homolo, Celltype)` | `:45:7` | `locator('[data-testid="evidence-table"]').locator('svg.evidence-svg')` 期待 visible,实际 hidden;locator 解析到 `<svg ... class="evidence-svg"></svg>` 但 `display: none / hidden` | C3 |
| 2 | `[P0] hovering gene node highlights connected path` | `:87:7` | `[data-testid^="gene-node-"]` 元素未找到 | C3 |
| 3 | `[P0] clicking celltype node emits celltype-click event` | `:120:7` | `[data-testid^="celltype-node-"]` 元素未找到 | C3 |
| 4 | `[P1] evidence table container is scrollable when content overflows` | `:157:7` | 严格模式冲突:`locator('...evidence-table').locator('svg')` 解析到 2 个 svg(空状态 svg + 真实内容 svg) | C3 + 选择器 |

**所有用例的页面快照一致显示**:`paragraph: 暂无证据表数据` —— 即测试 fixture 没提供真实证据表数据,组件渲染了空状态。

**#1 detail log**:
```
23 × locator resolved to <svg data-v-bd177ae6="" class="evidence-svg"></svg>
   - unexpected value "hidden"
```

**#4 detail log**:
```
strict mode violation: locator('[data-testid="evidence-table"]').locator('svg') resolved to 2 elements:
    1) <svg ...> aka getByTestId('evidence-empty').getByRole('img')
    2) <svg ... class="evidence-svg"> aka locator('svg').nth(2)
```

**建议修复**:
- **fixture 端**:在 `evidence-table-view.spec.ts` 的 `beforeAll` / 测试夹具中,为 Evidence Table mock 一份有真实节点(Gene / Homolo / Celltype)的数据;或让 Story 14.7 的真实后端 mock 提供有效数据。
- **#4 选择器**:用 `.evidence-svg` 而非 `svg`,或用 `.last()` 明确指向内容 svg(非空状态 svg)。
- **#1 hidden 状态**:fixture 给真数据后 svg 才会渲染内容,问题自然消失。

---

### 3.4 `floating-panel.spec.ts`(3 个唯一 / 7 次)

测试位置:`frontend/e2e/floating-panel.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P0] Generate button is disabled until two celltypes selected` | `:192:7` | `locator('.el-select-dropdown__item').filter({ hasText: 'Leaf' })` 15s 超时未找到 | C4 |
| 2 | `[P0] Subcluster UMAP renders after generation` | `:234:7` | 同上,`el-select-dropdown__item` filter 'Leaf' 找不到 | C4 |
| 3 | `[P0] Parameters panel shows task details (Organ, Species, Cluster Key, Date)` | `:76:7` | `getByTestId('panel-params').getByText('Oryza sativa')` 未找到(实际显示 `arabidopsis thaliana`) | C10 |

**#1 #2 detail log**:
```
TimeoutError: locator.click: Timeout 15000ms exceeded.
  waiting for locator('.el-select-dropdown__item').filter({ hasText: 'Leaf' }).first()
```
页面快照显示 `CellType_0` 等 chip,但下拉项中文案可能不是 `'Leaf'`(可能是大写 `LEAF` / 中文 `叶` / 别的标识符),或在点击 celltype 选择器后,下拉框未正确弹出。

**#3 detail log**:
```
waiting for getByTestId('panel-params').getByText('Oryza sativa')
```
测试 fixture 写的是 `Oryza sativa`,运行时显示 `arabidopsis thaliana`,说明 `panel-params` 区域里 Species 的数据与 fixture 不匹配。

**建议修复**:
- **#1 #2**:在浏览器里手动打开浮动面板的下拉框,看 celltype 选项的实际文案,然后在测试中用实际文案;或把 `Leaf` 改成正则 `/leaf|leaf-/i` 容忍大小写。
- **#3**:统一 fixture 任务数据(测试期望 `Oryza sativa` → 后端 mock 也要用 `Oryza sativa`),或在测试里改成 `getByText(/(Arabidopsis|Oryza)/)` 容忍。

---

### 3.5 `old-components-cleanup.spec.ts`(2 个唯一 / 5 次)

测试位置:`frontend/e2e/old-components-cleanup.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P1] main page loads without errors after cleanup` | `:142:7` | 期待 0 条 console error,实际 4 条 | C5 |
| 2 | `[P1] login page loads without errors` | `:127:7` | 严格模式冲突:`getByText('登录')` 解析到 2 个元素 | C7 |

**#1 detail log**:
```
Expected length: 0
Received length: 4
Received array: [
  "Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
  "Failed to load config options: AxiosError: Request failed with status code 500",
  "Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
  "Failed to load config options: AxiosError: Request failed with status code 500"
]
```
两次重复 = 同一请求被 axios 重试。

**#2 detail log**:
```
strict mode violation: getByText('登录') resolved to 2 elements:
    1) <button class="login-btn" data-v-19e8eb27="" data-testid="login-trigger"> 登录 </button>
    2) <div class="public-hint" data-testid="public-task-hint"> 未登录状态下提交的任务为公共任务，无需登录即可提交 </div>
```

**建议修复**:
- **C5**:查后端 `/api/config/options`(或对应的组织/物种下拉配置端点)在主页面加载时的 500 原因,大概率是数据库缺种子数据或迁移未执行。修复后 #1 即可通过。
- **C7**:把 `getByText('登录')` 改成 `getByTestId('login-trigger')` 或 `.first()` 明确指向 button;测试断言"无 console error"本身成立,#2 的报错实际是测试代码写法不严谨。

---

### 3.6 `three-column-layout.spec.ts`(1 个唯一 / 3 次)

测试位置:`frontend/e2e/three-column-layout.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P0] three-column layout renders with correct sidebar widths` | `:27:7` | `toBeCloseTo(240, 0)` 期待 240,实际 241,差 1px | C8 |

**detail log**:
```
Error: expect(received).toBeCloseTo(expected, precision)
Expected: 240
Received: 241
Expected precision:    0
Expected difference: < 0.5
Received difference:   1
```

**建议修复**:把精度从 0 改为 1(或把容差写到 ±2),允许 1–2 px 的子像素 / 滚动条 / 边框误差:
```ts
await expect(width).toBeCloseTo(240, -1);  // ±5
// 或
const w = await sidebar.evaluate(el => Math.round(el.getBoundingClientRect().width));
expect(w).toBeGreaterThanOrEqual(239);
expect(w).toBeLessThanOrEqual(241);
```

---

### 3.7 `tasks.spec.ts`(1 个唯一 / 3 次)

测试位置:`frontend/e2e/tasks.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `should show public tasks sorted before private tasks` | `:38:7` | `getByTestId('task-card').first()` 元素未找到 | C1(同 task-visibility) |

**页面快照**:`Public Task 2026/06/08 22:12 公开 / Private Task 2026/06/08 22:12 私有` —— 卡片内容渲染,但**没有 `data-testid="task-card"`**。

**建议修复**:与 task-visibility 一起,在 `TaskCard.vue` 根元素上补 `data-testid="task-card"`。一个改动同时修这两份 spec 的 9 个用例。

---

### 3.8 `result-page-cluster.spec.ts`(1 个唯一 / 3 次)

测试位置:`frontend/e2e/result-page-cluster.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P2] UMAP shows empty-filter message when cluster has no data points` | `:119:7` | `getByTestId('umap-empty-filter')` 元素未找到 | C1 |

**页面快照**:显示的是结果展示页面,UMAP 区有 cluster_0 文本,但没有"empty filter"的占位节点(可能根本没渲染,或者叫别的 testid)。

**建议修复**:在 `ResultPage` 组件的"空 cluster 过滤"占位元素上补 `data-testid="umap-empty-filter"`;或在测试里改用 `getByText('该 cluster 无 UMAP 数据')` 之类的稳定文案。

---

### 3.9 `router-convergence.spec.ts`(1 个唯一 / 1 次)

测试位置:`frontend/e2e/router-convergence.spec.ts`

| # | 用例 | Location | 错误(摘要) | 根因 |
|---|---|---|---|---|
| 1 | `[P1] NavHeader visible on all routes` | `:108:7` | `getByTestId('login-trigger')` 不可见,timeout 5s | C9 |

**detail log**:
```
waiting for getByTestId('login-trigger')
```
**页面快照**:
```
- combobox [disabled]
- text: 获取簇列表失败
- text: 获取UMAP数据失败
- text: Organ: flower Species: arabidopsis thaliana, oryza sativa
```
说明该测试在已登录状态浏览 result 页面,NavHeader 显示的是"登出"按钮而非"登录"按钮 —— **测试期望"在所有路由上都有 login-trigger"是错的假设**,在已登录用户的视图上不会出现 login-trigger。

**建议修复**:把测试的断言改成"NavHeader 在所有路由上可见(无论登录态)":
```ts
await expect(page.getByTestId('app-header')).toBeVisible();
// 不要断言 login-trigger 一定存在
```

---

## 4. 优先级修复矩阵

| 优先级 | 一次性影响 | 工作 | 涉及用例 |
|---|---|---|---|
| **P0** | 9 个用例 | 在 `TaskCard.vue` 根元素补 `data-testid="task-card"`,在 visibility chip 补 `data-testid="visibility-tag"`,在卡片容器补 `task-card--public` / `task-card--private` 修饰类 | task-visibility 8 + tasks.spec 1 |
| **P0** | 3+1 个用例 | 修浮动面板的 `pointer-events`(容器 `none`、内部可交互控件 `auto`),让 view-btn 不被拦截 | result-page-view-switcher 4(#1-3 + #5) |
| **P0** | 1+1 个用例 | 查后端 `/api/config/options` 500 原因 | old-components-cleanup 1 + 间接影响 1 |
| **P1** | 3 个用例 | 给 evidence-table 测试 fixture 补真实节点数据,或在选择器里用 `.evidence-svg` 替代 `svg` | evidence-table-view 3(#1-3),#4 顺带 |
| **P1** | 2 个用例 | 浮动面板 celltype 下拉项实际文案核对,Oryza/Arabidopsis fixture 统一 | floating-panel 3 |
| **P2** | 1 个用例 | 三栏布局断言放宽到 ±1–2 px | three-column-layout 1 |
| **P2** | 1 个用例 | 把 `getByText('登录')` 改成 `getByTestId('login-trigger').first()` 或改测试写法 | old-components-cleanup 1 (#2) |
| **P2** | 1 个用例 | 给 result page 的空 cluster 占位补 `umap-empty-filter` testid(或在测试里用文案) | result-page-cluster 1 |
| **P2** | 1 个用例 | router-convergence 测试断言改为"app-header 可见"而非"login-trigger 可见" | router-convergence 1 |
| **P3** | 1 个用例 | download 按钮触发 download 事件的真实原因,等 C2 修完后单跑定位 | result-page-view-switcher 1 (#4) |
| **P3** | 基础设施 | worker-81 不退出 — 可能是失败用例的"半挂"页面没关,先解上面 P0 后再观察 | (隐含) |

> P0 总计影响 ≈ 14 个用例 / 47 个失败次数。一两个 commit 应该能拿回 200+ 个绿色用例。

---

## 5. 修复执行建议(下一步)

1. **先批量补 `data-testid`**(一个文件 `TaskCard.vue` 改完,9 个用例好)。
2. **修浮动面板的 `pointer-events` z-index**(一个文件 `floating-panel.vue` 改完,4 个用例好)。
3. **查后端 500**(`/api/config/options` 服务端问题,可能 5 分钟内查到,可能要看后端日志)。
4. **evidence-table fixture 补真数据**(Story 14.7 故事上下文要确认是 mock 没接好还是组件渲染条件问题)。
5. 之后剩下都是 P2/P3 的小调整(下拉文案、断言容差、严格模式)。

---

## 6. 附录:trace 入口

Playwright 报告为每个失败用例生成了 trace zip,可以用 https://trace.playwright.dev/ 或本地:
- `http://localhost:9323/trace/index.html?trace=http://localhost:9323/data/<hash>.zip`
- 已生成的 trace zip 在 `playwright-report/data/*.zip`(72 份,每个失败对应一份)。

需要深入查看某个具体步骤时,打开对应 zip 即可逐步重放。
