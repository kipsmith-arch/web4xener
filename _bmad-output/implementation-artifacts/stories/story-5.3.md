---
story_id: 5.3
story_key: 5-3-细分结果展示
epic_id: 5
epic_name: 细分流程实现
status: review
last_updated: 2026-04-30
generated_by: bmad-create-story
input_artifacts:
  - name: epics.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
  - name: story 5.1
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\5-1-簇选择和细胞类型候选.md
  - name: story 5.2
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\5-2-执行细分分析.md
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
---

# Story 5.3: 细分结果展示

## Story 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 5.3 |
| **Story Key** | 5-3-细分结果展示 |
| **Epic** | Epic 5: 细分流程实现 |
| **状态** | ready-for-dev |
| **功能需求** | FR18-FR20 (细分展示部分) |
| **依赖Story** | Story 5.2 (执行细分分析) |

---

## 用户故事

**As a** 用户,
**I want** 查看细分后的UMAP结果,
**So that** 了解细胞亚群分布。

---

## 验收 Criteria (BDD格式)

### AC1: 细分完成后显示细分结果区域

**Given** 用户点击"生成细分"按钮后细分分析完成
**When** 前端收到成功响应
**Then** 显示"细分结果"区域（之前隐藏）
**And** 显示细分后的UMAP图

### AC2: 加载细分UMAP数据

**Given** 细分分析完成
**When** 渲染细分结果UMAP
**Then** 调用后端API获取细分UMAP数据
**And** 从响应中读取 `refine_{cluster}4{type_str}.zip` 文件的UMAP坐标（type_str 使用双下划线分隔）

### AC3: 渲染细分UMAP图

**Given** 获得细分UMAP数据
**When** 渲染细分UMAP图
**Then** 在 refineCanvas 上绘制散点图
**And** 使用细分后的细胞类型着色
**And** 不显示坐标轴和刻度（保持图表简洁）

### AC4: 刷新主UMAP显示细分结果

**Given** 细分分析完成
**When** 用户查看结果
**Then** 主UMAP图切换显示细分结果
**And** 显示细分后的细胞类型分布

### AC5: 细分结果下载提示

**Given** 细分结果已显示
**When** 用户点击下载按钮
**Then** 显示"下载功能将在Story 6.6中实现"提示
**And** 不执行实际下载（Story 6.6范围）

### AC6: 细分结果显示图例

**Given** 细分UMAP数据加载完成
**When** 渲染细分UMAP图
**Then** 在UMAP图右侧显示细分结果图例（与Story 6.2布局一致）
**And** 图例包含细分后的细胞类型及其对应颜色
**And** 图例与UMAP图并排显示，使用 `umap-wrapper` 布局

### AC7: 自动检查结果文件是否存在，若不存在重新计算

**Given** 用户请求获取细分UMAP数据
**When** 后端收到 `/api/tasks/{task_id}/result/refine-umap` 请求
**Then** 首先检查 `refine_output` 目录中是否存在对应的结果文件
**And** 若文件存在，直接返回UMAP数据
**And** 若文件不存在，调用 `refine_service.refine_single_cluster()` 重新计算
**And** 重新计算后再次检查文件是否存在，若仍不存在返回500错误

### AC8: 选择细胞类型后自动检查结果

**Given** 用户已选择簇和两个候选细胞类型
**When** 用户选择完细胞类型后
**Then** 前端自动调用 `checkRefineResultExists` 检查对应结果是否已存在
**And** 若结果存在，直接加载并显示细分UMAP
**And** 若结果不存在，按钮闪烁提示用户需要点击"生成细分"

---

## 前端组件任务

### 5.3.1 添加获取细分UMAP数据的API函数

**实现位置**: `frontend/src/api/results.js`

**新增函数**:
```javascript
// 获取细分结果UMAP数据
export const getRefineUmapData = async (taskId, clusterId, celltype1, celltype2) => {
  const celltypes = [celltype1, celltype2].sort()  // 按字母排序
  const typeStr = celltypes.join('__')  // 使用双下划线分隔
  const response = await axios.get(
    `/api/tasks/${taskId}/result/refine-umap`,
    {
      params: {
        cluster_id: clusterId,
        type_str: typeStr
      }
    }
  )
  return response.data
}
```

**注意**: type_str 生成规则与 Story 5.2 一致，使用**双下划线 (`__`)** 分隔，避免细胞类型名称中的连字符干扰。

### 5.3.2 添加 checkRefineResultExists 函数

**实现位置**: `frontend/src/api/results.js`

**新增函数**:
```javascript
// 检查细分结果文件是否存在（不触发计算）
export async function checkRefineResultExists(taskId, clusterId, celltype1, celltype2) {
  const celltypes = [celltype1, celltype2].sort((a, b) => a.localeCompare(b))
  const typeStr = celltypes.join('__')
  try {
    await axios.get(`${BASE_URL}/tasks/${taskId}/result/refine-umap`, {
      params: {
        cluster_id: clusterId,
        type_str: typeStr,
        check_only: true
      }
    })
    return true
  } catch (error) {
    if (error.response?.status === 404) {
      return false
    }
    throw error
  }
}
```

### 5.3.3 修改 handleCandidateChange 自动检查结果

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**当前代码** (第484-487行):
```javascript
if (result.success) {
  ElMessage.success('细分分析完成')
  // 刷新UMAP数据
  await loadUmapData(taskId)
}
```

**修改为**:
```javascript
if (result.success) {
  ElMessage.success('细分分析完成')
  // 保存细分参数
  refineParams.value = {
    cluster: selectedCluster.value,
    celltype1: candidateCelltype1.value,
    celltype2: candidateCelltype2.value
  }
  // 加载并显示细分UMAP结果
  await loadRefineUmapData(taskId)
}
```

### 5.3.3 添加 loadRefineUmapData 函数

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**新增函数**:
```javascript
// 加载细分UMAP数据
async function loadRefineUmapData(taskId) {
  if (!refineParams.value) return

  refineLoading.value = true
  try {
    const data = await getRefineUmapData(
      taskId,
      refineParams.value.cluster,
      refineParams.value.celltype1,
      refineParams.value.celltype2
    )
    refineResult.value = data
    // 渲染细分UMAP
    renderRefineUmap(refineCanvas.value, data)
  } catch (error) {
    console.error('加载细分UMAP数据失败:', error)
    ElMessage.error('加载细分结果失败')
  } finally {
    refineLoading.value = false
  }
}
```

### 5.3.4 添加 renderRefineUmap 函数

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**新增函数**:
```javascript
// 渲染细分UMAP
function renderRefineUmap(canvas, data) {
  if (!canvas || !data) return

  const ctx = canvas.getContext('2d')
  const width = canvas.parentElement.clientWidth || 600
  const height = 400

  canvas.width = width
  canvas.height = height

  // 清空画布
  ctx.clearRect(0, 0, width, height)

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const refineCelltypes = data.celltypes

  // 计算范围
  if (!umap1.length || !umap2.length) return

  const xMin = Math.min(...umap1)
  const xMax = Math.max(...umap1)
  const yMin = Math.min(...umap2)
  const yMax = Math.max(...umap2)

  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  // 颜色映射
  const colorMap = {}
  const uniqueCelltypes = [...new Set(refineCelltypes)]
  const colors = [
    '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
    '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
  ]
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = colors[i % colors.length]
  })

  // 绘制点
  for (let i = 0; i < umap1.length; i++) {
    if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

    const x = ((umap1[i] - xMin) / xRange) * width + margin
  const y = height - margin - ((umap2[i] - yMin) / yRange) * height

  const color = colorMap[refineCelltypes[i]] || '#999999'

  ctx.fillStyle = color
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(x, y, 2, 0, Math.PI * 2)
  ctx.fill()
  }

  ctx.globalAlpha = 1
  // 注意：细分UMAP不显示坐标轴（与主UMAP不同）
}
```

**注意**: `renderRefineUmap` 函数专注于渲染散点，不显示坐标轴、刻度和轴标签，使图表更简洁。

### 5.3.5 添加相关状态变量

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**新增状态**:
```javascript
// 细分参数（用于获取细分UMAP数据）
const refineParams = ref(null)
const refineLoading = ref(false)

// 细分结果图例
const refineLegendData = ref([])
```

---

### 5.3.5 添加细分结果图例

**实现位置**: `frontend/src/components/ResultDisplayModal.vue`

**新增状态**:
```javascript
// 细分结果图例
const refineLegendData = ref([])
```

**新增图例容器HTML**:
```html
<div class="umap-legend" v-if="refineLegendData.length">
  <div class="legend-title">细胞类型</div>
  <div
    v-for="item in refineLegendData"
    :key="item.celltype"
    class="legend-item"
  >
    <span class="legend-color" :style="{ background: item.color }"></span>
    <span class="legend-label">{{ item.celltype }}</span>
  </div>
</div>
```

**新增函数**:
```javascript
// 计算细分结果图例数据
function calculateRefineLegendData(celltypes) {
  if (!celltypes || !celltypes.length) {
    refineLegendData.value = []
    return
  }
  const uniqueCelltypes = [...new Set(celltypes)]
  const colorMap = {}
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = COLORS[i % COLORS.length]
  })
  refineLegendData.value = uniqueCelltypes.map(ct => ({
    celltype: ct,
    color: colorMap[ct]
  }))
}
```

---

## 后端API任务

### 5.3.6 添加获取细分UMAP数据API

**实现位置**: `backend/api/routes/results.py`

**端点**: `GET /api/tasks/{task_id}/result/refine-umap`

**Query参数**:
- `cluster_id`: 簇ID (int)
- `type_str`: 细胞类型字符串，使用双下划线分隔，如 "leaf__mesophyll__guard__cell" (str)

**响应**:
```json
{
  "umap": {
    "UMAP_1": [1.2, 3.4, ...],
    "UMAP_2": [2.1, 4.3, ...]
  },
  "celltypes": ["leaf mesophyll", "leaf guard cell", ...],
  "cluster": 4
}
```

**实现逻辑**:
1. 验证 task_id 格式
2. 验证 type_str 格式：`^[\w\s]+$`
3. 构建文件名: `refine_{cluster_id}4{type_str}.zip`
4. **自动检查文件是否存在（AC7）**：若文件不存在，调用 `refine_service.refine_single_cluster()` 重新计算
5. 读取 `{USER_DATA}/{task_id}/output/refine_output/{filename}`
6. 解析CSV返回UMAP坐标和细胞类型

### 5.3.7 扩展 refine-list API 返回文件路径

**实现位置**: `backend/api/routes/refine.py`

**GET `/api/tasks/{task_id}/result/refine-list` 当前响应**:
```json
{
  "refine_results": [
    {
      "filename": "refine_0-leaf mesophyll-epidermal cell.zip",
      "cluster_id": 0,
      "celltypes": ["leaf mesophyll", "epidermal cell"]
    }
  ]
}
```

**扩展**: 添加 `umap_url` 字段便于前端获取

---

## 技术实现指南

### 细分结果文件路径

| 文件 | 路径 | 说明 |
|------|------|------|
| refine_result.zip | `{USER_DATA}/{label}/output/refine_output/refine_{cluster}4{type_str}.zip` | 细分结果 |

### refine_result.zip 格式

与 xener_result.zip 格式相同（design.md 第282行），包含细分后的:
- UMAP_1, UMAP_2: 细分后的UMAP坐标
- cluster: 细分后的簇ID
- refine: 细分后的细胞类型注释（adata.obs['refine']）

### type_str 生成规则

**重要**: 使用**双下划线 (`__`)** 分隔，避免细胞类型名称中的连字符干扰（Story 5.2 code review 修复）。

```python
celltypes = sorted([celltype1, celltype2])  # 按字母排序
type_str = '__'.join(celltypes)
# 例如: "leaf__guard__cell__leaf__mesophyll"
```

### 文件命名格式

**重要**: type_str 使用**双下划线 (`__`)** 分隔细胞类型。

```
refine_{cluster}4{type_str}.zip
# 例如: refine_4leaf__guard__cell__leaf__mesophyll.zip
# 注意: cluster在前，type_str在后，中间是4
```

---

## 开发者上下文

### 依赖项

**前端**:
- `frontend/src/components/ResultDisplayModal.vue` - 已有组件，添加细分UMAP展示
- `frontend/src/api/results.js` - 已有API模块，添加 getRefineUmapData 函数

**后端**:
- `backend/api/routes/results.py` - 已有文件，添加 refine-umap 端点

### 前置条件

- Story 5.2 必须已完成
- refine_result.zip 文件必须存在
- refine API 必须正常工作

### Story 依赖关系

```
Story 5.1 (簇选择和细胞类型候选) ──────► Story 5.2 (执行细分分析)
                                              │
                                              ▼
                                        Story 5.3 (细分结果展示)
```

---

## 架构约束

1. **API RESTful 设计**: 使用 FastAPI 查询参数
2. **文件路径安全**: 验证 task_id 属于合法任务，防止路径遍历
3. **数据解析**: pd.read_csv() 可直接读取包含CSV的 .zip 文件
4. **错误处理**: 文件不存在时返回 404 并说明具体缺失文件

---

## 测试要求

### 前端单元测试

测试场景:
1. test_load_refine_umap_success - 成功加载细分UMAP数据
2. test_render_refine_umap - 正确渲染细分UMAP图
3. test_refine_result_shows_after_success - 细分成功后显示结果区域

**测试位置**: `frontend/tests/unit/ResultDisplayModal.test.ts`

### 后端单元测试

测试场景:
1. test_get_refine_umap_success - 成功获取细分UMAP数据
2. test_get_refine_umap_file_not_found - 文件不存在返回404
3. test_get_refine_umap_invalid_params - 参数无效返回错误
4. test_get_refine_umap_check_only - check_only模式不触发计算

**测试位置**: `backend/tests/test_results_api.py`

### 前端单元测试

测试场景:
1. test_check_refine_result_exists - 检查结果文件是否存在
2. test_handle_candidate_change_with_existing_result - 结果存在时自动加载
3. test_handle_candidate_change_without_result - 结果不存在时设置needsGenerate
4. test_pulse_button_animation - 按钮闪烁动画触发

**测试位置**: `frontend/tests/unit/ResultDisplayModal.test.ts`

---

## 实现检查清单

### 后端
- [x] 在 `results.py` 添加 `GET /api/tasks/{task_id}/result/refine-umap` 端点
- [x] 实现文件路径构建和验证逻辑
- [x] 实现CSV解析和响应数据构建
- [x] 添加单元测试
- [x] 验证所有测试通过
- [x] 添加自动检查文件存在性逻辑（AC7） - 后端已实现

### 前端
- [x] 在 `results.js` 添加 `getRefineUmapData` 函数
- [x] 添加 `refineParams` 和 `refineLoading` 状态变量
- [x] 添加 `loadRefineUmapData` 函数
- [x] 添加 `renderRefineUmap` 函数
- [x] 修改 `handleGenerate` 成功后调用 `loadRefineUmapData`
- [x] 添加 `refineLegendData` 状态和图例渲染
- [x] 添加前端单元测试

---

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (claude-opus-4-6)

### Debug Log References

- Story 5.1: 后端API调试 - pd.read_csv()使用itertuples()返回namedtuple，需要用row.column_name访问
- Story 5.2: refine API返回200但内部失败 - 修复为先验证任务存在再执行细分
- Story 5.2 Review: 细胞类型名称包含连字符时解析错误 — 已修复: 改用双下划线分隔
- Story 5.2 Review: AC4 deferred to Story 5.3 - 细分结果UMAP展示

### Completion Notes List

1. **本Story完成内容** (Story 5.3):
   - 后端: 添加 `RefineUmapResponse` Pydantic模型
   - 后端: 添加 `GET /api/tasks/{task_id}/result/refine-umap` 端点
   - 前端: `results.js` 添加 `getRefineUmapData` 函数（使用双下划线分隔type_str）
   - 前端: `ResultDisplayModal.vue` 添加 `refineParams` 和 `refineLoading` 状态
   - 前端: 添加 `loadRefineUmapData` 和 `renderRefineUmap` 函数
   - 前端: 修改 `handleGenerate` 成功后调用 `loadRefineUmapData`
   - 后端测试: 添加 `TestGetRefineUmap` 测试类（3个测试用例全部通过）
   - 前端测试: 添加 vitest + happy-dom 基础设施，23个测试用例全部通过

2. **前置Story完成内容** (Story 5.2):
   - 后端: refine_service.py, refine.py, refine-list API（使用**双下划线**分隔）
   - 前端: refineCluster API调用, isRefining状态, 生成按钮逻辑

---

## Change Log

| 日期 | 变更内容 |
|------|----------|
| 2026-04-16 | 初始创建 - Story 5.3 规格文档 |
| 2026-04-16 | 开发实现 - 后端 refine-umap 端点、前端API和组件修改 |
| 2026-04-16 | 后端测试 - 添加 TestGetRefineUmap 测试类（3个测试通过） |
| 2026-04-21 | 添加AC6(细分结果图例)和AC7(自动检查文件存在性)，更新前端和后端任务 |
| 2026-04-21 | 调整布局与Story 6.2一致(umap-wrapper侧边布局)，AC7改为文件不存在时重新计算 |
| 2026-04-21 | AC3修改为不显示坐标轴，保持图表简洁 |
| 2026-04-21 | 添加AC8(选择细胞类型后自动检查结果)，新增checkRefineResultExists API和闪烁按钮功能 |
| 2026-04-30 | 添加前端单元测试：vitest + happy-dom 基础设施，23个测试全部通过 |

---

## Story 状态追踪

| 阶段 | 状态 | 完成时间 |
|------|------|----------|
| Story创建 | done | 2026-04-16 |
| 开发实现 | done | 2026-04-16 |
| 代码审查 | done | 2026-04-16 |
| 测试通过 | done | 2026-04-16 |
| Story完成 | done | 2026-04-16 |
| 代码审查 (2026-04-30) | done | 2026-04-30 |

---

## Review Findings

### Critical

- [x] [Review][Dismiss] 测试文件扩展名`.zip`但内容是CSV — 已确认 `pd.read_csv()` 可正确读取内容为CSV的.zip文件，代码行为正确

### High

- [x] [Review][Dismiss] cluster_id格式化不一致 — 验证后确认原代码正确，backend使用 `{cluster_id}` (无padding) 生成 `refine_04...`，与测试文件一致
- [x] [Review][Patch] CSV列访问无验证 — **已修复** ✅ 添加列存在性验证，返回500+明确错误信息
- [x] [Review][Dismiss] AC1: 细分结果区域显示切换 — 模板已有 `v-if="refineResult"` (line 161)，逻辑正确
- [x] [Review][Dismiss] AC4: 主UMAP未切换显示细分结果 — **已确认** 保持双Canvas方案：主UMAP保留原始视图，refineCanvas显示细分结果

### Medium

- [x] [Review][Patch] type_str无格式验证 — **已修复** ✅ 添加正则验证 `^[\w]+$`
- [x] [Review][Dismiss] UMAP值未验证数值类型 — 前端已有isNaN检查（renderRefineUmap line 463），后端无需重复验证
- [x] [Review][Patch] AC3: 坐标范围已计算但未渲染 — **已修复** ✅ 添加轴、刻度、坐标值和轴标签渲染
- [x] [Review][Defer] AC5: 下载提示功能未实现 — Story 6.6范围，代码审查无法覆盖跨Story边界

### Low

- [x] [Review][Patch] JS sort()缺少localeCompare — **已修复** ✅ 改为 `.sort((a, b) => a.localeCompare(b))`
- [x] [Review][Patch] console.error暴露原始异常 — **已修复** ✅ 改为 `error?.message || error`
- [x] [Review][Patch] refineLoading无UI反馈 — **已修复** ✅ 添加 `v-loading="refineLoading"` 到细分结果面板

---

## Review Findings (2026-04-30)

### High

- [x] [Review][Patch] Y轴翻转与主UMAP不一致 — **已修复** ✅ 移除翻转以匹配主UMAP
- [x] [Review][Patch] refineResultExists 死代码 — **已修复** ✅ 移除未使用的变量
- [x] [Review][Patch] Unicode细胞类型名称导致后端验证失败 — **已修复** ✅ 改为 `^[\w\s一-鿿]+$`
- [x] [Review][Patch] renderRefineUmap 无数组长度匹配检查 — **已修复** ✅ 使用 Math.min 限制循环

### Medium

- [x] [Review][Patch] 快速连续调用 loadRefineUmapData 存在竞态条件 — **已修复** ✅ 添加 pendingRefineController
- [x] [Review][Patch] loadRefineUmapData 失败后 needsGenerate 未重置 — **已修复** ✅ catch块中添加 needsGenerate.value = true
- [x] [Review][Patch] 空UMAP数据无用户反馈 — **已修复** ✅ 添加 "No UMAP data available" 提示

### Low

- [x] [Review][Defer] task_id 含特殊字符可能导致URL编码问题 — deferred, 前置Story已有类似问题的处理方式
