---
title: '细分 cluster_id 改为字符串类型'
type: 'refactor'
created: '2026-05-13'
status: 'done'
baseline_commit: 'b21c592f82d1253940a57e7c465b4934fb5336f6'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 细分（refine）流程中 `cluster_id` 在后端 Pydantic model、service 参数、API Query param、前端 API 层均声明为 `int`/`number`，但 xener 库的 `refine_single_cluster` 签名已声明 `cluster_id: str`，且内部显式执行 `astype(str)` 和 `str(cluster_id)` 比较。同时 `/api/tasks/{task_id}/result/clusters` 端点已返回 `List[str]`。类型不一致可能导致 DataFrame 列比较失败或未来语义歧义。

**Approach:** 将全链路 `cluster_id` 类型统一为 `str`：后端 Pydantic model、service 方法签名、API Query param、`RefineUmapResponse.cluster` 字段，前端 API 层 JSDoc 与参数校验，以及所有测试用例中的值。DataFrame 列比较处同步使用字符串比较。

## Boundaries & Constraints

**Always:**
- `cluster_id` 全链路使用 `str` 类型
- DataFrame 中 cluster_key 列与 `cluster_id` 比较时统一为字符串（匹配 xener 行为）
- 文件名格式 `refine_{cluster_id}4{type_str}.zip` 保持不变

**Ask First:**
- 无

**Never:**
- 不改变 xener 库调用签名
- 不改变文件名解析的 split("4") 逻辑（预存问题，非本次范围）
- 不改变 API 端点路径或路由

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 正常细分请求 | `POST /api/tasks/{id}/refine` body `{"cluster_id": "0", ...}` | 200，执行细分，文件名 `refine_04celltype_a__celltype_b.zip` | N/A |
| 非字符串 cluster_id | `POST ... {"cluster_id": 123, ...}` | 422 Validation Error（Pydantic str 校验） | FastAPI 自动返回 422 |
| 空字符串 cluster_id | `POST ... {"cluster_id": "", ...}` | 可能查不到数据 | 返回 "指定的簇ID 在xener结果中不存在或为空" |
| DataFrame 簇列含 int 值 | CSV 中 cluster_key 列为 int64 | `astype(str)` 后与 str cluster_id 正确匹配 | N/A |
| 获取细分结果列表 | `GET .../refine-list` | 返回 `cluster_id` 为字符串 | N/A |
| 获取细分 UMAP | `GET .../refine-umap?cluster_id=0&type_str=...` | FastAPI 将 "0" 解析为 str，正常返回 | N/A |

</frozen-after-approval>

## Code Map

- `backend/api/routes/refine.py` -- RefineRequest、RefineResultItem Pydantic model，cluster_id 字段类型
- `backend/api/routes/results.py` -- RefineUmapResponse.cluster、refine-umap 端点 Query param
- `backend/services/refine_service.py` -- refine_single_cluster 参数、DataFrame 比较、文件名生成、get_refine_results 解析
- `frontend/src/api/results.js` -- 前端 API 层 JSDoc 类型标注、downloadRefineResult 参数校验
- `backend/tests/test_refine_api.py` -- 细分 API 测试
- `backend/tests/test_results_api.py` -- 结果 API 测试（refine-umap 部分）
- `frontend/tests/unit/ResultDisplayModal.test.js` -- 前端测试

## Tasks & Acceptance

**Execution:**
- [x] `backend/api/routes/refine.py` -- `RefineRequest.cluster_id` 和 `RefineResultItem.cluster_id` 类型 `int` → `str` -- 对齐 API 契约与 xener 库签名
- [x] `backend/api/routes/results.py` -- `RefineUmapResponse.cluster: int` → `str`，`refine-umap` Query param `cluster_id: int` → `str` -- 对齐类型
- [x] `backend/services/refine_service.py` -- `refine_single_cluster` 参数类型 `int` → `str`；DataFrame 比较改为 `umap_df[cluster_key].astype(str) == str(cluster_id)`；`get_refine_results` 文件名解析移除 `int()` 转换，统一返回字符串 -- 与 xener 库行为对齐
- [x] `frontend/src/api/results.js` -- JSDoc `{number}` → `{string}`；`downloadRefineResult` 参数校验从 `typeof !== 'number'` 改为 `typeof !== 'string'`，移除整数范围检查 -- 对齐后端类型
- [x] `backend/tests/test_refine_api.py` -- 测试用例 cluster_id 值 `int` → `str`；更新 `test_refine_invalid_cluster_id_type` -- 验证新类型行为
- [x] `backend/tests/test_results_api.py` -- 测试用例 cluster_id 参数值 `int` → `str` -- 对齐新类型
- [x] `frontend/tests/unit/ResultDisplayModal.test.js` -- 测试用例 cluster_id 值 `int` → `str` -- 对齐新类型

**Acceptance Criteria:**
- Given 前端发起细分请求 `cluster_id: "0"`，when 后端接收，then Pydantic 校验通过且 xener 库正确执行
- Given DataFrame 中 cluster_key 列为 int64，when 用 str cluster_id 过滤，then 正确匹配到子簇数据
- Given 细分结果文件存在，when 获取 refine-list，then 返回的 `cluster_id` 字段为字符串类型
- Given 后端测试套件运行，when 执行 `test_refine_api.py` 和 `test_results_api.py`，then 全部通过

## Spec Change Log

### Review loop 1 (2026-05-13)
- **patch:** `ResultDisplayModal.vue:1457` 仍有 `typeof cluster !== 'number'` 校验，会拒绝所有字符串 cluster_id 导致下载功能不可用。已修复为 `typeof cluster !== 'string'`。
- **patch:** `results.py:141` (celltype-weight 端点) `cluster: int` Query param 未更新。字符串 cluster_id 会导致 Pydantic 校验失败。已改为 `str`。
- **patch:** `results.py:156` DataFrame 列比较 `df['cluster'] == cluster` 未同步使用字符串比较。已改为 `df['cluster'].astype(str) == str(cluster)`。
- **defer:** 文件名 `split("4")` 解析在 cluster_id 含 "4" 时可能错误分割。预存问题，spec 已声明不在此次变更范围。
- **reject:** 前端校验从拒绝负数/浮点数减弱为仅拒绝空字符串 — 设计意图，cluster_id 现为通用字符串标识符。

## Design Notes

xener 库 `refine_single_cluster` 签名和实现的关键行为：
```python
# xener/core.py:762
def refine_single_cluster(self, adata, group_gene_homolo_weight,
        cluster_key: str, cluster_id: str, ...):
    ...
    adata.obs[cluster_key] = adata.obs[cluster_key].astype(str)  # L822
    adata_sub = adata[adata.obs[cluster_key] == str(cluster_id), ...]  # L823
```

我们的 `refine_service.py` 中 DataFrame 比较应与此对齐：`umap_df[cluster_key].astype(str) == str(cluster_id)`。

## Verification

**Commands:**
- `cd backend && python -m pytest tests/test_refine_api.py -v` -- expected: 全部通过
- `cd backend && python -m pytest tests/test_results_api.py -v` -- expected: 全部通过
- `cd frontend && npx vitest run tests/unit/ResultDisplayModal.test.js` -- expected: 全部通过

## Suggested Review Order

**Type contract — API entry points**

- Pydantic model 类型变更：`RefineRequest`、`RefineResultItem` 的 `cluster_id` 从 `int` 改为 `str`
  [`refine.py:33`](../../backend/api/routes/refine.py#L33)

- 响应模型 `RefineUmapResponse.cluster` 和 refine-umap Query param 类型变更
  [`results.py:76`](../../backend/api/routes/results.py#L76)

- celltype-weight 端点 Query param 类型变更（审查发现遗漏后补充修复）
  [`results.py:141`](../../backend/api/routes/results.py#L141)

**Data flow — service layer**

- 方法签名 `cluster_id: int` → `str`，DataFrame 列比较对齐 xener 库行为
  [`refine_service.py:38`](../../backend/services/refine_service.py#L38)

- `get_refine_results` 文件名解析：移除 `int()` 转换，统一返回字符串
  [`refine_service.py:170`](../../backend/services/refine_service.py#L170)

**Data flow — comparison safety**

- DataFrame 过滤加 `astype(str)` 对齐 xener 内部实现
  [`refine_service.py:87`](../../backend/services/refine_service.py#L87)

- celltype-weight 端点 DataFrame 过滤同步加 `astype(str)`
  [`results.py:156`](../../backend/api/routes/results.py#L156)

**Frontend — API 层与校验**

- JSDoc 类型标注全部从 `{number}` 改为 `{string}`
  [`results.js:5`](../../frontend/src/api/results.js#L5)

- `downloadRefineResult` 参数校验从数字检查改为字符串检查
  [`results.js:178`](../../frontend/src/api/results.js#L178)

**Frontend — 组件层校验**

- 下载按钮的防御性校验：`typeof cluster !== 'number'` → `string`
  [`ResultDisplayModal.vue:1457`](../../frontend/src/components/ResultDisplayModal.vue#L1457)

**Tests**

- 后端测试：cluster_id 值从 int 改为 str，非法类型测试改为数字输入
  [`test_refine_api.py:88`](../../backend/tests/test_refine_api.py#L88)

- 后端测试：refine-umap 参数和断言更新为字符串
  [`test_results_api.py:232`](../../backend/tests/test_results_api.py#L232)

- 前端测试：mock 数据和函数调用参数全部从数字改为字符串
  [`ResultDisplayModal.test.js:176`](../../frontend/tests/unit/ResultDisplayModal.test.js#L176)
