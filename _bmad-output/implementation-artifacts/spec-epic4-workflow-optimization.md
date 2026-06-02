---
title: 'Epic 4 注释流程优化 — 消除重复h5ad读取与后台保存'
type: 'refactor'
created: '2026-05-11'
status: 'complete'
baseline_commit: 82286c6442a7e0e78d8fcc91324dde94f7819e58
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** h5ad 文件在整个后端中存在 7 次磁盘 I/O：任务提交时 2 次文件拷贝（task_service L98/L103），注释流水线中 4 次 scanpy 级操作——init_task 读(L126)+写(L90)、get_markers 读(L180)、save_results 读(L594)，细分分析中 refine_service 再读 1 次(L109)。其中每次 scanpy read_h5ad/write_h5ad 需反序列化/序列化 GB 级 HDF5，耗时 10-60 秒。核心冗余在注释流水线内：init_task 写完后 get_markers 立即重新读取同一份数据——write-read 往返完全可消除。

**Approach:** 合并 init 与 markers 的 h5ad 操作——一次读取后流水线执行 PCA→neighbors→leiden→UMAP→get_markers，全程使用内存中的 adata 对象。h5ad 保存移入后台线程。init_task 中提前生成 xener_result.zip（含 UMAP 坐标和 cluster 列），save_results 仅需读取该小文件追加 xener 列，不再读取 h5ad。

## Boundaries & Constraints

**Always:**
- data_info.yaml 保持为断点恢复的唯一事实来源，每个步骤完成后立即写入
- 状态机顺序不变（queued → init → get_markers → get_gene_weight → mapping → get_topk_gene → cell_annotation → saving → finished），确保队列重建兼容
- 子进程架构不变（multiprocessing.Process），继续支持 Windows spawn
- init_task 返回前确保 markers.zip 和 xener_result.zip 已写入磁盘

**Ask First:**
- 无 —— 所有状态值保持向后兼容

**Never:**
- 不改变任务队列/TaskRunner 架构
- 不引入进程间 adata 共享（避免 pickle 序列化 adata 的开销和兼容性问题）
- 不删除 get_markers 步骤的状态值（断点恢复依赖它）
- 不在 AnnotationWorkflow 实例上缓存 adata 对象跨方法调用

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 正常流水线 | status=init, h5ad 无 PCA/neighbors | 读 h5ad 一次 → 计算全部 → 后台写 h5ad → 流水线计算 markers → 保存 markers.zip + xener_result.zip（UMAP+cluster_key）→ 状态直达 get_gene_weight | h5ad 后台写失败记录日志不中断 |
| 断点恢复：从 get_markers 恢复 | status=get_markers, markers.zip 不存在 | 重新读 h5ad，调用 get_markers，保存 markers.zip | 正常错误处理 |
| 断点恢复：从 get_markers 恢复 | status=get_markers, markers.zip 已存在 | 跳过计算，推进到 get_gene_weight | N/A |
| 后台 h5ad 保存失败 | 磁盘满或权限错误 | 记录日志；save_results 回退路径检测并自动修复 | 重新计算缺失的 obsm 字段 |
| 进程在 init→get_gene_weight 间崩溃 | status=get_gene_weight, markers.zip 已保存, h5ad 可能未写完 | 从 get_gene_weight 恢复，后续步骤不依赖 h5ad | 无影响 |
| save_results：xener_result.zip 已存在 | status=saving, xener_result.zip 含有 UMAP+cluster_key | 直接读取小 CSV，追加 xener 列，重新保存 | N/A |
| save_results：xener_result.zip 不存在 | 旧任务或 init 未完成 | 回退到读 h5ad 提取 UMAP+cluster，再追加 xener | 正常错误处理 |

</frozen-after-approval>

## Code Map

- `backend/services/annotation_workflow.py` -- 主要修改：合并 init+markers、后台保存 h5ad、init 中预生成 xener_result.zip、save_results 去 h5ad（消除流水线内 3 read + 1 write）
- `backend/services/scheduler/task_runner.py` -- `_subprocess_entry` 状态跳转（get_markers 变为 resume-only）
- `backend/services/refine_service.py` -- 同样读取 h5ad(L109)，但属独立流程，本轮不修改（后续可复用 xener_result.zip 的 UMAP 数据）
- `backend/tests/test_annotation_workflow.py` -- 更新/新增测试

## Tasks & Acceptance

**Execution:**
- [x] `backend/services/annotation_workflow.py` -- 修改 `init_task`：读 h5ad 一次，流水线执行 PCA→neighbors→leiden→UMAP，后台线程保存 h5ad，内存中调用 get_markers 后保存 markers.zip，用内存 adata 生成 xener_result.zip（UMAP_1, UMAP_2, cluster_key），状态直达 get_gene_weight
- [x] `backend/services/annotation_workflow.py` -- 修改 `get_markers`：仅作断点恢复步骤，markers.zip 已存在则跳过，否则读 h5ad 重新计算
- [x] `backend/services/annotation_workflow.py` -- 修改 `save_results`：读取 xener_result.zip（小 CSV）+ cluster2celltype.yaml，计算 xener 列追加写入 xener_result.zip，不再读 h5ad；xener_result.zip 不存在时回退读 h5ad
- [x] `backend/services/scheduler/task_runner.py` -- get_markers 分发逻辑保持不变（断点恢复路径正常进入，正常流水线已跳过）
- [x] `backend/tests/test_annotation_workflow.py` -- 新增：后台保存成功/失败、xener_result.zip 缓存命中/回退；更新：init_task 直达 get_gene_weight

**Acceptance Criteria:**
- Given 正常新任务提交，when init_task 执行完成，then status 为 get_gene_weight，markers.zip 和 xener_result.zip 已存在，h5ad 在后台线程中保存
- Given 任务在 init→get_gene_weight 间崩溃，when 从 get_markers 恢复，then 读已有 markers.zip 直接推进到 get_gene_weight
- Given 任务在 init 阶段崩溃（markers.zip 未保存），when 从 get_markers 恢复，then 重新读 h5ad 计算 markers
- Given save_results 执行时 xener_result.zip 存在，when 保存结果，then 不读取 h5ad，读取小 CSV 追加 xener 列后写入最终 xener_result.zip
- Given save_results 执行时 xener_result.zip 不存在（旧任务兼容），when 保存结果，then 回退到读 h5ad 提取 UMAP+cluster，再追加 xener 列

## Design Notes

**xener_result.zip 的双重角色：** init_task 中保存初始版本（UMAP_1, UMAP_2, cluster_key），save_results 读取它追加 xener 列后重新保存（UMAP_1, UMAP_2, cluster_key, xener）。文件大小 = 细胞数 × 3~4 列，远小于 h5ad。无需引入额外缓存文件。

**后台保存的线程安全：** h5ad 保存线程仅持有 adata 引用（不修改），主线程后续调用 get_markers 只读 adata，无竞态条件。保存线程为 daemon，进程退出时自动终止。

**断点恢复兼容：** 旧任务 data_info.yaml 中 status=get_markers 不会出现在正常流水线中，但队列重建时仍会进入该状态，get_markers 方法保留完整的回退逻辑。

## Verification

**Commands:**
- `cd backend && python -m pytest tests/test_annotation_workflow.py -v` -- 预期：所有测试通过
- `cd backend && python -m pytest tests/ -v -k "workflow"` -- 预期：工作流相关测试全部通过
