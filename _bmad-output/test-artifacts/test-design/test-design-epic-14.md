# Epic 14 测试设计文档 — UI v2 全面重构

**生成日期**: 2026-05-27
**模式**: Epic-Level
**史诗**: Epic 14 — UI v2 全面重构（10 Stories, 3 completed, 7 backlog）
**检测栈**: fullstack（Vue 3 + Element Plus / FastAPI / Vue Router / Playwright + Vitest）

---

## 1. 风险评估矩阵

### 1.1 风险登记表

| ID | 类别 | 风险描述 | P | I | 分数 | 等级 | 缓解措施 | 责任人 |
|----|------|---------|---|---|------|------|---------|-------|
| UI-REG-001 | TECH | 三栏布局重构破坏现有任务列表、排序、WebSocket 状态同步等核心功能 | 2 | 3 | **6** | 🟠 MITIGATE | 每个 Story 完成后运行全量 E2E 回归套件；保留关键选择器不变 | 开发团队 |
| UI-REG-002 | TECH | 路由引入后 LabDashboard unmount 导致 WebSocket 断连，状态更新丢失 | 2 | 2 | **4** | 🟡 MONITOR | WebSocket 在 App.vue 层级管理而非 LabDashboard；确认 14.4 前完成迁移 | 开发团队 |
| UI-REG-003 | TECH | vue-router createWebHistory 生产部署需 Nginx SPA 回退，缺失则非 `/` 路由刷新 404 | 2 | 3 | **6** | 🟠 MITIGATE | nginx.conf 已配置 `try_files $uri $uri/ /index.html`；CI 部署前验证 | DevOps |
| UI-REG-004 | TECH | 14.2→14.3 过渡期 RightSidebar 占位期间可见性切换空缺 | 1 | 2 | **2** | 🟢 DOCUMENT | 已知设计取舍，14.3 TaskDetail 已填补缺口 | 开发团队 |
| UI-PERF-001 | PERF | D3.js Canvas UMAP 渲染大细胞群（>10万点）性能下降，缩放平移卡顿 | 2 | 2 | **4** | 🟡 MONITOR | 使用 Canvas 渲染 + 视口裁剪；大数据集测试后决定是否需要 WebGL | 前端团队 |
| UI-SEC-001 | SEC | /result/{taskId} 无后端可见性校验，用户可遍历 taskId 查看他人私有任务 | 3 | 3 | **9** | 🔴 BLOCK | 后端 GET /api/tasks/{id} 必须过滤 visibility；ResultPage 加载时验证 | 开发团队 |
| UI-OPS-001 | OPS | 旧 Modal 组件（TaskSubmitModal, ResultDisplayModal）在 14.9 前与三栏并存，双代码路径维护 | 2 | 1 | **2** | 🟢 DOCUMENT | 14.9 统一清理；过渡期确保 Modal 仍正常工作 | 开发团队 |
| UI-TEST-001 | TECH | E2E 测试在 Story 14.2+ 中选择器变更（task-cards → left-sidebar），旧测试失败 | 3 | 2 | **6** | 🟠 MITIGATE | 每个 Story 更新对应 E2E 测试选择器；使用 data-testid 而非 CSS 类名 | QA |
| UI-DATA-001 | DATA | EvidenceTable 同源数据路径在高扇入/高扇出 Gene 节点下渲染异常 | 2 | 2 | **4** | 🟡 MONITOR | 限制每列最大节点数；大数据加载添加骨架过渡 | 前端团队 |
| UI-BUS-001 | BUS | AssemblyLine 7 工位状态与后端实际步骤不同步（新增/删除步骤） | 1 | 2 | **2** | 🟢 DOCUMENT | AssemblyLine 工位硬编码为 7 步；后端步骤变更需同步更新 | 开发团队 |
| UI-REG-005 | TECH | 任务提交从 TaskSubmitModal 迁移到 RightSidebar 后，公共账户提示、验证规则、文件上传等功能完整性 | 2 | 3 | **6** | 🟠 MITIGATE | TaskForm 单元测试 + E2E 提交全流程；与 TaskSubmitModal 行为对等验证 | 开发团队 |

### 1.2 风险分布

| 等级 | 数量 | 行动 |
|------|------|------|
| 🔴 BLOCK (9) | 1 | 必须修复后才能发布（UI-SEC-001） |
| 🟠 MITIGATE (6-8) | 4 | 应在发布前缓解 |
| 🟡 MONITOR (4-5) | 3 | 持续观察 |
| 🟢 DOCUMENT (1-3) | 3 | 文档化已知问题 |

### 1.3 关键风险详情

#### 🔴 UI-SEC-001: /result/{taskId} 无后端可见性校验

**风险描述**: 14.5 实现独立结果展示页 `/result/{taskId}` 后，若后端 `GET /api/tasks/{id}` 不验证当前用户的可见性权限，则任意用户可通过遍历 taskId 查看他人 private 任务。

**缓解方案**:
1. 后端 `GET /api/tasks/{id}` 增加可见性过滤：若 task.visibility='private' 且当前用户不是所有者且非管理员 → 返回 404（不暴露任务存在）
2. ResultPage.vue onMounted 加载失败时 `router.push('/')` 已在 14.1 骨架代码中实现
3. E2E 测试必须覆盖：未登录用户直接访问 private 任务 URL 被重定向

---

## 2. 覆盖矩阵

### 2.1 现有测试覆盖概览

| Story | 状态 | 现有 E2E 测试 | 现有 Unit 测试 | 后端 API 测试 | 覆盖状态 |
|-------|------|--------------|---------------|-------------|---------|
| 14.1 vue-router | done | router-convergence.spec.ts (9 tests) | router-convergence.test.js (29 tests) | — | ✅ 已覆盖 |
| 14.2 三栏布局 | done | three-column-layout.spec.ts (9 tests) | LeftSidebar.test.js (24 tests), RightSidebar.test.js, LabDashboard.test.js | — | ✅ 已覆盖 |
| 14.3 右侧边栏 | done | form-detail.spec.ts (29 tests) | format.test.js (60 tests) | — | ✅ 已覆盖 |
| 14.4 中间区域 | backlog | — | — | — | ❌ 无测试 |
| 14.5 结果展示页 | backlog | — | — | — | ❌ 无测试 |
| 14.6 D3.js UMAP | backlog | — | — | — | ❌ 无测试 |
| 14.7 Evidence Table | backlog | — | — | — | ❌ 无测试 |
| 14.8 可隐藏悬浮窗 | backlog | — | — | — | ❌ 无测试 |
| 14.9 清理旧组件 | backlog | — | — | — | ❌ 无测试（依赖前序 Story） |
| 14.10 E2E 适配 | backlog | — | — | — | ❌ 无测试（覆盖全部选择器更新） |

### 2.2 测试覆盖汇总

| 层级 | 现有测试数 | 建议新增数 | 目标总覆盖 |
|------|-----------|-----------|-----------|
| Unit (Vitest) | 113 | ~40 | ~150+ |
| E2E (Playwright) | 77（42 passed + 35 pre-existing fails） | ~50 | ~120+ |
| API (pytest) | ~45（后端） | ~5 | ~50 |
| **总计** | ~235 | ~95 | ~320+ |

### 2.3 Story 覆盖缺口与补充测试设计

#### Story 14.1 — 引入 vue-router 与页面框架（DONE — 验证现有覆盖）

| 现有测试 | 覆盖情况 | 验证结果 |
|---------|---------|---------|
| router-convergence.test.js (29 vitest) | 路由配置、导航守卫、参数传递 | PASS |
| router-convergence.spec.ts (9 e2e) | 路由切换、AdminPage 守卫、刷新保持 | PASS |

**补充建议**: 暂无（已充分覆盖）

---

#### Story 14.2 — 主页面三栏布局（DONE — 验证现有覆盖）

| 现有测试 | 覆盖情况 | 验证结果 |
|---------|---------|---------|
| LeftSidebar.test.js (24 unit) | 任务列表渲染、选中态、状态点、排序 | PASS |
| three-column-layout.spec.ts (9 e2e) | 三栏宽度、任务项展示、选中交互 | PASS |
| LabDashboard.test.js | dashboard 逻辑 | PASS |

**补充建议**: 暂无（已充分覆盖）

---

#### Story 14.3 — 右侧边栏 TaskForm & TaskDetail（DONE — 验证现有覆盖）

| 现有测试 | 覆盖情况 | 验证结果 |
|---------|---------|---------|
| format.test.js (60 unit) | 8 个格式化工具函数全覆盖 | PASS |
| form-detail.spec.ts (29 e2e) | TaskForm/TaskDetail/可见性切换/浏览按钮 | PASS |

**补充建议**: 暂无（已充分覆盖）

---

#### Story 14.4 — 中间区域 AssemblyLine & UMAP 预览（BACKLOG — 需要新增测试）

**验收标准**: 7 工位装配线 + 运行中 NPC 高亮 + 完工 Done + 闲置状态提示 + Lab/UMAP 模式切换 + D3.js Canvas UMAP

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.4-01 | P0 | **AssemblyLine 7 工位正确渲染** | Unit | 组件渲染 7 个工位（Init→Markers→Weight→Mapping→TopK→Annotation→Saving），每个工位有正确图标和标签 |
| TC-14.4-02 | P0 | **运行中任务当前工位高亮** | Unit | 传入 `currentStep=3` → 第 3 个工位（Weight）有 running 状态（琥珀色 + 脉冲动画），前置工位为 finished，后置为 pending |
| TC-14.4-03 | P0 | **完工任务 NPC 在 Done 工位** | Unit | 传入 `status='finished'` → 全部 7 工位为 finished 状态，Done 旗帜显示 |
| TC-14.4-04 | P0 | **无选中任务显示闲置状态** | Unit | 不传 task → 显示「提交任务开始分析」空状态 + 闲置 NPC 动画 |
| TC-14.4-05 | P0 | **Lab/UMAP 模式切换按钮存在** | Unit | 悬浮按钮组包含 Lab/UMAP 切换按钮，默认选中 Lab 模式 |
| TC-14.4-06 | P0 | **整体 UMAP Canvas 渲染** | E2E | mock 任务数据含 UMAP 坐标 → 切换到 UMAP 模式 → Canvas 元素可见且有点渲染 |
| TC-14.4-07 | P1 | **UMAP 缩放平移功能** | E2E | 在 Canvas 上滚轮缩放 → 视图矩阵变化；拖拽平移 → 视口偏移 |
| TC-14.4-08 | P1 | **UMAP 悬停显示细胞信息** | E2E | 鼠标悬停在细胞点上 → tooltip 显示 cluster_id + cell_type |
| TC-14.4-09 | P1 | **切换任务时 AssemblyLine 正确更新** | E2E | 选中任务 A（运行中）→ AssemblyLine 显示进度 → 切换到任务 B（完工）→ 显示 Done |
| TC-14.4-10 | P2 | **AssemblyLine NPC 动画性能** | Unit | 确认 CSS animation 使用 GPU 加速属性（transform/opacity）而非 layout-triggering 属性 |
| TC-14.4-11 | P2 | **大 UMAP 数据集渲染性能** | E2E | mock 5 万个数据点 → Canvas 渲染 < 500ms，缩放无卡顿 |

**测试文件建议**:
- `frontend/tests/unit/AssemblyLine.test.js` — 工位渲染、状态映射（Unit）
- `frontend/e2e/assembly-umap.spec.ts` — 整体 UMAP + 模式切换（E2E）

---

#### Story 14.5 — 结果展示页 /result/{taskId}（BACKLOG — 需要新增测试）

**验收标准**: 独立结果页路由 + 导航栏 + Cluster 选择器 + 下载按钮 + UMAP/Graph/Table 视图切换 + Cluster 联动

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.5-01 | **P0** | **路由导航到 /result/{taskId} 正确加载** | E2E | 点击已完成任务的「浏览结果」按钮 → 路由跳转到 `/result/{taskId}` → 页面正确加载任务数据 |
| TC-14.5-02 | **P0** | **/result/{taskId} 对 private 任务做可见性校验** | E2E | 未登录用户直接访问他人 private 任务的 URL → 被重定向回首页（依赖后端过滤）|
| TC-14.5-03 | **P0** | **返回按钮回到首页** | E2E | 点击顶部 `← 返回` → `router.push('/')` 回到 LabDashboard |
| TC-14.5-04 | **P0** | **Cluster 选择器联动三个视图** | E2E | 选择 cluster_1 → UMAP 仅展示 cluster_1 的点 + Graph 刷新 + Table 权重更新 |
| TC-14.5-05 | **P0** | **视图切换按钮组正常切换** | E2E | 点击 UMAP → 显示 Canvas；点击 Graph → 显示关系图；点击 Table → 显示权重表格 |
| TC-14.5-06 | **P0** | **默认选中第一个 cluster** | Unit | 页面加载后 cluster 选择器的 modelValue 为 `cluster_0`（或数据中第一个唯一值） |
| TC-14.5-07 | **P1** | **下载按钮下载正确文件** | E2E | 点击下载 `xener_result.zip` → 触发 `/api/tasks/{id}/result/download/xener_result.zip` 请求 |
| TC-14.5-08 | **P1** | **任务不存在时的错误处理** | E2E | 访问 `/result/nonexistent` → API 返回 404 → 重定向到首页 |
| TC-14.5-09 | **P1** | **任务参数展示完整** | Unit | ResultPage 展示 submitTime、label、organ、species、cluster_key 等参数 |
| TC-14.5-10 | **P2** | **导航栏显示当前任务名** | E2E | 顶部导航栏显示当前查看的任务 label |

**额外测试**: 后端 `GET /api/tasks/{id}` 可见性过滤

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.5-B01 | **P0** | **未登录用户访问他人 private 任务返回 404** | API | 无 auth 调用 GET /api/tasks/{private_id} → 404 |
| TC-14.5-B02 | **P0** | **任务所有者访问自己 private 任务返回 200** | API | 任务所有者 token 调用 GET /api/tasks/{id} → 200 |
| TC-14.5-B03 | **P1** | **admin 访问任意任务返回 200** | API | admin token 调用 GET /api/tasks/{any_id} → 200 |

**测试文件建议**:
- `frontend/tests/unit/ResultPage.test.js` — 增强现有骨架测试（Unit）
- `frontend/e2e/result-page.spec.ts` — 新增（E2E）
- `backend/tests/test_results_api.py` — 补充可见性过滤测试

---

#### Story 14.6 — D3.js UMAP 迁移（BACKLOG — 需要新增测试）

**验收标准**: 移除 Plotly + D3.js Canvas 渲染 UMAP + 缩放平移 + 悬停 + 图例 + PNG 导出

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.6-01 | **P0** | **D3.js Canvas 渲染 UMAP 散点图** | Unit | 传入 UMAP 坐标数据 → Canvas 元素存在且有点绘制 |
| TC-14.6-02 | **P0** | **细胞类型着色正确** | Unit | 不同 cell_type 映射到不同颜色（chorma scale），无重复色 |
| TC-14.6-03 | **P0** | **图例显示颜色-类型映射** | E2E | 图例区域显示各 cell_type 及其对应颜色方块 |
| TC-14.6-04 | **P0** | **鼠标悬停显示信息** | E2E | 悬停在某个点上 → tooltip 显示 cluster_id + cell_type（节流 16ms） |
| TC-14.6-05 | **P1** | **d3-zoom 缩放功能** | E2E | 滚轮缩放 → Canvas 内容放大/缩小，坐标系数变化 |
| TC-14.6-06 | **P1** | **鼠标拖拽平移** | E2E | 拖拽 Canvas → 视口平移，显示新的点区域 |
| TC-14.6-07 | **P1** | **图例点击高亮** | E2E | 点击图例中的某个 cell_type → Canvas 中该类型点高亮（不透明度增加），其他变淡 |
| TC-14.6-08 | **P1** | **PNG 导出** | E2E | 点击导出按钮 → 触发 Canvas.toDataURL() → 生成可下载的 PNG |
| TC-14.6-09 | **P1** | **节点悬停无抖动** | E2E | 快速连续悬停多个点 → tooltip 平滑跟随，无闪烁 |
| TC-14.6-10 | **P2** | **10 万点性能** | Unit | 传入 100K 数据点 → 首次渲染 < 1000ms，缩放帧率 > 30fps |
| TC-14.6-11 | **P2** | **空数据保护** | Unit | 传入空数组 [] → 显示「无数据」提示，不崩溃 |
| TC-14.6-12 | **P3** | **移除 Plotly 依赖确认** | 构建 | `package.json` 中无 `plotly.js` 依赖 |npm ls plotly.js → 空 |

**测试文件建议**:
- `frontend/tests/unit/UmapCanvas.test.js` — D3.js 渲染逻辑（Unit，使用 jsdom + canvas mock）
- `frontend/e2e/umap-canvas.spec.ts` — 交互功能（E2E）

---

#### Story 14.7 — Evidence Table 模式（BACKLOG — 需要新增测试）

**验收标准**: D3.js 三列分层布局（Gene | Homolo | Celltype）+ 悬停高亮路径 + Celltype 点击悬浮窗 + 数据源 getGeneGraph API

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.7-01 | **P0** | **三列布局正确渲染** | Unit | 渲染 Gene → Homolo → Celltype 三列，同列节点垂直排列，边从左到右箭头 |
| TC-14.7-02 | **P0** | **悬停 Gene 高亮完整路径** | E2E | 悬停在某个 Gene 节点 → 该 Gene→Homolo→Celltype 的完整路径高亮，其他元素变淡 |
| TC-14.7-03 | **P0** | **点击 Celltype 展开悬浮窗** | E2E | 点击 Celltype 节点 → 右侧弹出侧边悬浮窗，显示该 celltype 的权重信息 |
| TC-14.7-04 | **P0** | **不显示 celltype↔celltype 的边** | Unit | 验证渲染的边中无 celltype→celltype 的箭头 |
| TC-14.7-05 | **P1** | **纵向滚动正常** | E2E | 当节点数超过可视区域 → 可纵向滚动查看所有节点 |
| TC-14.7-06 | **P1** | **点击 Celltype 悬浮窗关闭** | E2E | 点击悬浮窗关闭按钮 → 悬浮窗消失 |
| TC-14.7-07 | **P1** | **切换 cluster 后 EvidenceTable 数据更新** | E2E | 选择不同 cluster → EvidenceTable 重新渲染，显示新数据 |
| TC-14.7-08 | **P1** | **数据源来自 getGeneGraph API** | Unit | 验证组件调用 `${BASE_URL}/api/kg/gene2celltype` 端点 |
| TC-14.7-09 | **P2** | **高扇出 Gene（连接到多个 Homolo）渲染正确** | Unit | 一个 Gene 映射到 10+ Homolo → 边不重叠错乱 |
| TC-14.7-10 | **P2** | **API 错误处理** | Unit | getGeneGraph 返回 500 → 显示「数据加载失败」错误提示 |

**测试文件建议**:
- `frontend/tests/unit/EvidenceTable.test.js` — 布局和节点渲染（Unit）
- `frontend/e2e/evidence-table.spec.ts` — 交互功能（E2E）

---

#### Story 14.8 — 可隐藏侧边悬浮窗（BACKLOG — 需要新增测试）

**验收标准**: 四个面板（图例/参数/权重/细分）+ 默认折叠 + 点击展开/收缩 + 权重 el-table + 细分功能 + 可拖拽

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.8-01 | **P0** | **四个面板标题正确显示** | Unit | 渲染 Legend、Parameters、Weight、Refine 四个可折叠面板 |
| TC-14.8-02 | **P0** | **面板默认折叠** | Unit | 所有面板初始状态为 collapsed，内容区域不可见 |
| TC-14.8-03 | **P0** | **点击标题展开/收缩** | E2E | 点击「权重」面板标题 → 内容展开显示 el-table；再次点击 → 收缩 |
| TC-14.8-04 | **P0** | **权重表格正确展示** | Unit | 权重面板展开后 show el-table 含 Celltype、Init_weight、Cluster_count 三列，按 init_weight 降序 |
| TC-14.8-05 | **P0** | **细分面板功能正常** | E2E | 选择两个候选细胞类型 → 点击「生成细分」→ 调用 refine API → 显示细分 UMAP |
| TC-14.8-06 | **P1** | **拖拽移动位置** | E2E | 拖拽悬浮窗标题栏 → 悬浮窗跟随鼠标移动，位置更新 |
| TC-14.8-07 | **P1** | **三个视图下均正常工作** | E2E | 在 UMAP/Graph/Table 三个视图下切换 → 悬浮窗内容不丢失，切换 cluster 后数据刷新 |
| TC-14.8-08 | **P1** | **多个面板可同时展开** | Unit | 展开 2+ 面板 → 所有展开的面板内容同时可见 |
| TC-14.8-09 | **P2** | **细分候选下拉不包含相同选择** | Unit | 两个下拉菜单选择相同 celltype → 第二个菜单自动清空并提示「不能与第一候选相同」 |
| TC-14.8-10 | **P2** | **细分结果 UMAP 展示** | E2E | 细分完成后 → 细分 UMAP 正确渲染，包含下载链接 |

**测试文件建议**:
- `frontend/tests/unit/FloatingPanel.test.js` — 面板展开/收缩状态、拖拽（Unit）
- `frontend/e2e/floating-panel.spec.ts` — 交互功能（E2E）

---

#### Story 14.9 — 迁移并清理旧组件（BACKLOG — 需要回归验证）

**验收标准**: TaskSubmitModal / ResultDisplayModal / UmapViewer 删除 + App.vue 简化为路由容器 + E2E 选择器更新

**新增测试设计**:

| ID | 优先级 | 场景 | 级别 | 测试描述 |
|----|--------|------|------|---------|
| TC-14.9-01 | **P0** | **旧 Modal 组件文件已删除** | 构建 | `TaskSubmitModal.vue`、`ResultDisplayModal.vue`、`UmapViewer.vue` 不再存在于 `frontend/src/components/` |
| TC-14.9-02 | **P0** | **路由视图功能正常** | E2E | 完整回归：任务列表、提交流程、结果查看、登录/登出、可见性切换均正常 |
| TC-14.9-03 | **P0** | **构建无报错** | 构建 | `npm run build` 成功，无 webpack/vite 警告 |
| TC-14.9-04 | **P1** | **App.vue 简化为路由容器** | Unit | App.vue 无内联任务列表逻辑，仅为 NavHeader + router-view + LoginModal |
| TC-14.9-05 | **P1** | **全量 E2E 回归通过** | E2E | 所有 Playwright 测试通过，无 Old selector 导致的失败 |

**测试文件建议**:
- 无新增测试文件；更新所有现有 E2E 测试的选择器
- 执行全量回归：`npx playwright test`

---

#### Story 14.10 — E2E 测试适配（BACKLOG — 更新现有测试）

**验收标准**: 所有 Playwright 测试选择器更新 + 所有 E2E 流程通过

**更新清单**:

| 现有测试文件 | 需更新内容 |
|-------------|-----------|
| `tasks.spec.ts` | 卡片选择器 `.task-card` → `[data-testid="task-item-{id}"]`；提交按钮选择器 |
| `login.spec.ts` | 登录按钮路径确认（NavHeader 中未变） |
| `auth.spec.ts` | 状态持久化验证确认 |
| `task-visibility.spec.ts` | toggle 选择器确认（TaskDetail 中的 el-switch） |
| `admin.spec.ts` | 路由跳转确认（/admin） |
| `router-convergence.spec.ts` | 已有 + 新增 ResultPage 路由测试 |
| `three-column-layout.spec.ts` | 已有，确认选择器对齐 |
| `form-detail.spec.ts` | 已有，确认选择器对齐 |

---

## 3. 详细测试设计

### 3.1 单元测试 (Unit / Vitest)

#### AssemblyLine.vue (Story 14.4)

```
frontend/tests/unit/AssemblyLine.test.js
```

| # | 测试名称 | 输入 | 预期输出 |
|---|---------|------|---------|
| 1 | renders all 7 workstations in correct order | default props | 7 个工位依次显示 Init→Markers→Weight→Mapping→TopK→Annotation→Saving |
| 2 | highlights current step for running task | currentStep=3, status='running' | 第 3 步 Weight 有 running 类名 + 琥珀色 |
| 3 | marks completed steps as finished | currentStep=4 | 步骤 1-3 有 finished 类名 |
| 4 | marks future steps as pending | currentStep=4 | 步骤 5-7 有 pending 类名 |
| 5 | shows Done for finished tasks | status='finished' | 全部 7 步 finished，Done 旗帜可见 |
| 6 | shows idle state when no task | selectedTask=null | 显示空状态提示「提交任务开始分析」|
| 7 | NPC animation CSS properties | status='running', currentStep=2 | 第 2 步的 NPC 使用 transform/opacity 动画 |
| 8 | Lab/UMAP mode toggle exists | — | 悬浮按钮显示 Lab/UMAP 切换 |
| 9 | default mode is 'lab' | — | viewMode ref 初始值为 'lab' |
| 10 | transitions between modes | toggleMode() | viewMode 在 'lab' ↔ 'umap' 间切换 |

#### UmapCanvas.vue (Story 14.6)

```
frontend/tests/unit/UmapCanvas.test.js
```

| # | 测试名称 | 输入 | 预期输出 |
|---|---------|------|---------|
| 1 | renders Canvas element | umapData=[{x,y,cellType,clusterId}] | document.querySelector('canvas') 存在 |
| 2 | colors cells by cell type | 3 cell types | 每种类型对应不同颜色（chroma 比例尺） |
| 3 | empty data shows no-data message | umapData=[] | 显示「无数据」提示，Canvas 无绘制 |
| 4 | handles single cell | umapData=[{x:0,y:0,cellType:'A',clusterId:0}] | Canvas 绘制一个点，无报错 |
| 5 | handles large dataset (100K points) | umapData=100K points | 首次渲染 < 1000ms |
| 6 | toggles cluster highlighting | highlightCluster='1' | cluster 1 的点 opacity=1，其余 opacity=0.3 |
| 7 | resets highlighting | highlightCluster=null | 所有点恢复正常不透明度 |
| 8 | PNG export returns data URL | triggerExport() | 返回 data:image/png 格式字符串 |
| 9 | zoom transform applies correctly | simulateZoom(scale=2) | 内部 transform scale = 2 |
| 10 | hover throttling at 16ms | rapidHoverEvents() | tooltip 更新频率 < 60fps |

#### EvidenceTable.vue (Story 14.7)

```
frontend/tests/unit/EvidenceTable.test.js
```

| # | 测试名称 | 输入 | 预期输出 |
|---|---------|------|---------|
| 1 | renders three columns | evidenceData | Gene 列 | Homolo 列 | Celltype 列 |
| 2 | nodes arranged vertically within column | — | 节点在列内纵向排列，不重叠 |
| 3 | edges draw left-to-right arrows | — | 边从 Gene → Homolo → Celltype 有箭头 |
| 4 | no celltype↔celltype edges | evidenceData | 无 Celltype→Celltype 的边 |
| 5 | hover gene highlights path | hoverGene('gene1') | gene1 → homolo → celltype 路径高亮 |
| 6 | click celltype emits event | clickCelltype('typeA') | emit('celltype-click', 'typeA') |
| 7 | vertical scroll for overflown nodes | 20 nodes | 容器可滚动，显示滚动条 |
| 8 | empty data renders empty state | evidenceData=null | 显示「无数据」提示 |
| 9 | API error shows error state | mockApiError | 显示「数据加载失败」|
| 10 | high-fanout gene (10+ edges) | gene→[h1..h12] | 边不重叠，布局算法处理扇出 |

#### FloatingPanel.vue (Story 14.8)

```
frontend/tests/unit/FloatingPanel.test.js
```

| # | 测试名称 | 输入 | 预期输出 |
|---|---------|------|---------|
| 1 | renders four panel titles | — | Legend | Parameters | Weight | Refine 标题可见 |
| 2 | all panels collapsed by default | — | 所有面板 isCollapsed=true |
| 3 | clicking title toggles panel | clickTitle('Weight') | Weight 面板 isCollapsed=false |
| 4 | weight table shows sorted data | weightData | el-table 行按 init_weight 降序排列 |
| 5 | refine candidate dropdowns | cellTypes=[A,B,C] | 两个下拉含 A,B,C，值不可相同 |
| 6 | drag updates position | dragBy(dx=100, dy=50) | 位置偏移 (100, 50) |
| 7 | multiple panels can be open | open('Parameters'), open('Weight') | 两个面板同时展开 |
| 8 | panel closes on second click | toggle('Weight'), toggle('Weight') | 最终状态为 collapsed |

### 3.2 E2E 测试 (Playwright)

#### 新增 E2E 测试文件总览

| 文件路径 | 覆盖 Story | 估算测试数 |
|---------|-----------|-----------|
| `frontend/e2e/assembly-umap.spec.ts` | 14.4 | ~10 |
| `frontend/e2e/result-page.spec.ts` | 14.5 | ~12 |
| `frontend/e2e/umap-canvas.spec.ts` | 14.6 | ~10 |
| `frontend/e2e/evidence-table.spec.ts` | 14.7 | ~8 |
| `frontend/e2e/floating-panel.spec.ts` | 14.8 | ~10 |
| **新增总计** | 14.4-14.8 | ~50 |

#### E2E 测试开发规范

```typescript
// 模板示例 — assembly-umap.spec.ts
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('AssemblyLine & UMAP Preview (Story 14.4)', () => {

  test('[P0] AssemblyLine renders 7 workstations for running task', async ({ page, auth }) => {
    const mockTask = createTask({
      task_id: 1, label: 'Running Task', status: 'running',
      currentStep: 3, totalSteps: 7, stepName: 'Calculating gene weight',
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [mockTask] } });
    });
    await auth.loginViaEmail('e2e-14-4-assembly@xener.dev');
    await page.waitForURL('/');

    // Click task to select
    await page.getByTestId('task-item-1').click();

    // Verify 7 stations
    const assemblyLine = page.getByTestId('assembly-line');
    await expect(assemblyLine).toBeVisible();
    const workstations = ['init', 'get_markers', 'get_gene_weight', 'mapping', 'get_topk_gene', 'cell_annotation', 'saving'];
    // Check NPC on current workstation (index 2 = Weight)
    await expect(assemblyLine.getByTestId('npc-workstation')).toHaveText('Calculating gene weight');
  });

  test('[P1] UMAP mode renders Canvas with data points', async ({ page }) => {
    // ... mock 任务含 UMAP 坐标 ...
    // ... assembly-umap 模式切换 → Canvas 存在 ...
  });
});
```

### 3.3 API 测试 (pytest)

#### GET /api/tasks/{id} 可见性过滤 (Story 14.5)

```python
# backend/tests/api/test_task_visibility_result.py （新增）

def test_anonymous_user_cannot_access_private_task(client, db_session):
    """TC-14.5-B01: 未登录用户访问他人 private 任务返回 404"""
    # 创建 private 任务
    task = create_task_in_db(db_session, visibility='private', user_id=999)
    response = client.get(f'/api/tasks/{task.id}')
    assert response.status_code == 404  # 不暴露存在

def test_owner_can_access_own_private_task(client, db_session, user_token):
    """TC-14.5-B02: 任务所有者访问自己 private 任务返回 200"""
    user_id = decode_user_id(user_token)
    task = create_task_in_db(db_session, visibility='private', user_id=user_id)
    response = client.get(f'/api/tasks/{task.id}', headers={'Authorization': f'Bearer {user_token}'})
    assert response.status_code == 200
    assert response.json()['visibility'] == 'private'

def test_admin_can_access_any_task(client, db_session, admin_token):
    """TC-14.5-B03: admin 访问任意任务返回 200"""
    task = create_task_in_db(db_session, visibility='private', user_id=999)
    response = client.get(f'/api/tasks/{task.id}', headers={'Authorization': f'Bearer {admin_token}'})
    assert response.status_code == 200
```

---

## 4. 执行策略

### 4.1 CI/CD 集成

| 触发 | 范围 | 时间预算 | 命令 |
|------|------|---------|------|
| **PR** | P0 单元测试 + P0 E2E（@smoke） | < 5 min | `vitest --reporter=verbose tests/unit/` + `npx playwright test --grep @smoke` |
| **Nightly** | P0 + P1 全部测试 | < 15 min | `vitest` + `npx playwright test --grep "@p0|@p1"` |
| **Weekly** | 全量回归 (P0-P3) | < 30 min | `vitest` + `npx playwright test --project=chromium` |
| **Story 完成时** | 当前 Story 全部 E2E | < 10 min | `npx playwright test --grep "Story 14.x"` |

### 4.2 测试优先级分配

| 优先级 | 条件 | 测试数 | 覆盖要求 |
|--------|------|-------|---------|
| **P0** | 核心功能：路由导航、可见性安全、AssemblyLine、三栏布局 | ~25 | 100% 通过，失败阻断合并 |
| **P1** | 重要功能：UMAP 交互、EvidenceTable、悬浮窗、Cluster 联动 | ~15 | ≥ 95% 通过 |
| **P2** | 辅助功能：拖拽、大数据性能、空状态 | ~8 | ≥ 80% 通过 |
| **P3** | 边缘场景：极限数据、构建确认 | ~5 | 可选 |

### 4.3 执行顺序（按 Story）

```
Story 14.4 → 14.5 → 14.6 → 14.7 → 14.8 → 14.9 → 14.10
   │          │        │        │        │        │        │
   ▼          ▼        ▼        ▼        ▼        ▼        ▼
 Assembly   Result   D3.js    Evidence Floating  Modal     E2E
 Line +     Page     UMAP     Table    Panel     Cleanup   Update
 UMAP       + API    Canvas   └E2E     └E2E      ├E2E      └ 全量
 └Unit      └E2E     └Unit    └Unit    └Unit     └Build    回归
 └E2E       └API     └E2E                        └E2E
```

---

## 5. 质量门禁

| 门禁 | 阈值 | 验证方式 |
|------|------|---------|
| P0 E2E 通过率 | 100% | CI 门禁，失败阻断合并 |
| P0 Unit 通过率 | 100% | vitest --reporter=verbose |
| UI-SEC-001 修复确认 | 未登录不能访问 private 任务 URL | E2E TC-14.5-02 + API TC-14.5-B01 |
| 全量 E2E 回归（Story 完成后） | 100% | `npx playwright test --project=chromium` |
| 无硬等待 | 0 硬等待 | lint: `page.waitFor(timeout)` 不允许 |
| Vite 构建 | 无报错 | `npm run build` |
| 所有文件使用 data-testid | 100% | 代码审查确认 |

---

## 6. 测试数据需求

| 数据需求 | 用途 | 方案 |
|---------|------|------|
| UMAP 坐标 mock | UmapCanvas 渲染测试 | factories.ts `createUmapData(count, clusters)` 生成随机坐标 |
| AssemblyLine 状态 mock | 工位状态测试 | `createTask({ currentStep: n, status: 'running' })` |
| EvidenceTable mock | 三列布局测试 | `createEvidenceData({ genes, homolos, celltypes })` |
| getGeneGraph API mock | EvidenceTable API 测试 | `page.route('**/api/kg/gene2celltype', ...)` |
| refine API mock | FloatingPanel 细分测试 | `page.route('**/api/tasks/*/refine', ...)` |
| 大 UMAP 数据集（10 万点） | 性能测试 | `createUmapData(100000, 10)` |
| 高扇出 Gene 数据 | EvidenceTable 边渲染 | `createEvidenceData({ fanout: 12 })` |
| private 任务 API mock | 可见性过滤 E2E | `createTask({ visibility: 'private' })` |

### factories.ts 增强建议

```typescript
// frontend/e2e/support/fixtures/factories.ts — 新增
export function createUmapData(count: number, clusterCount: number): UmapPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random() * 1000,
    y: Math.random() * 1000,
    clusterId: i % clusterCount,
    cellType: `CellType_${i % clusterCount}`,
  }));
}

export function createEvidenceData(overrides?: {
  genes?: number;
  homolos?: number;
  celltypes?: number;
  fanout?: number;
}): EvidenceData {
  // ... 生成 Gene → Homolo → Celltype 三层数据
}
```

---

## 7. 现有问题汇总

| # | 严重度 | 问题 | 涉及文件 | 建议 |
|---|--------|------|---------|------|
| 1 | **HIGH** | `/result/{taskId}` 无后端可见性校验（UI-SEC-001） | backend/api/routes/results.py | 在 Story 14.5 实现前修复 |
| 2 | MEDIUM | WebSocket 仅跟踪一个运行中任务 | websocketService.js | 预存问题，非 Epic 14 引入 |
| 3 | MEDIUM | routerViewKey 递增强制所有路由组件重挂 | App.vue | 在 /result/:taskId 页面提交任务时卸载 ResultPage；已知取舍 |
| 4 | MEDIUM | 现有 15 个 E2E 测试因 task-cards 选择器失败 | 多个 spec 文件 | Story 14.10 统一修复 |
| 5 | LOW | 三栏布局最小宽度 1024px，小屏异常 | LabDashboard.vue | Story 14.2 已添加 min-width 限制 |
| 6 | LOW | formatTime / getStatusText 跨组件重复 | 多个组件 | 已提取 format.js 但 LabDashboard 内仍有副本 |
| 7 | LOW | isRunningStatus 缺少 'running' 状态 | LabDashboard.vue | 14.3 修复了 TaskDetail 版本但 LabDashboard 中仍有副本 |

---

## 8. 补充建议

1. **Playwright aria-snapshot 测试**: 对三栏布局、ResultPage 等稳定 UI 使用 `expect(page).toMatchAriaSnapshot()` 快速捕获结构变化
2. **性能基准**: UmapCanvas 在 CI 中添加 `performance.mark()` / `performance.measure()` 断言，防止回归导致渲染 > 1000ms
3. **组件级 Playwright 测试**: 对 AssemblyLine 等复杂交互组件，考虑 `@playwright/experimental-ct-vue` 组件测试模式
4. **Mock WebSocket**: E2E 测试中通过 `page.route()` mock WebSocket 连接，确保 AssemblyLine 状态更新可预测
5. **动态邮箱生成**: 在 `playwright.config.ts` 中添加 project 级别的唯一邮箱后缀，避免并行测试碰撞
6. **UI-SEC-001 修复优先级**: 建议在 Story 14.5 开始前完成后端可见性过滤，否则该 Story 存在安全漏洞
