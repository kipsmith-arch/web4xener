---
title: '修复注释/细分任务完成后的内存泄漏'
type: 'bugfix'
created: '2026-05-13'
status: 'done'
baseline_commit: 'aec7d02'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 本地 Windows 运行时，任务（注释/细分）完成后服务进程内存不下降。调查发现主进程存在 3 处内存泄漏/滞留：`_task_start_times` 字典无限增长、细分服务加载 h5ad 后无显式释放、`_cleanup_finished_task` 清理不完整。

**Approach:** 在主进程 TaskRunner 的任务清理路径中补全遗漏的字典清理；在 RefineService 中显式释放大型 AnnData 对象并触发 GC；确认为只在 Windows spawn 模式下才显著的问题（Linux fork 子进程退出时 OS 回收更激进）。

## Boundaries & Constraints

**Always:**
- 所有修复仅限于主进程（backend 目录），不改变子进程行为
- 不改变 XenerEngine 单例的生命周期（KG/Refine API 依赖它）
- 修复代码必须是幂等的，多次调用不产生副作用
- 不引入新的第三方依赖

**Ask First:**
- 是否需要在结果 API 端点（results.py）对大 DataFrame 读取引入显式 gc 调用
- 是否接受在 refine_service 中每次细分后触发 gc.collect()（有微小性能代价）

**Never:**
- 不在子进程（annotation_workflow）中添加 gc.collect() —— 子进程退出时 OS 会回收
- 不修改 XenerEngine.cleanup() —— 仅在 shutdown 时调用，非本次问题根源
- 不引入内存分析工具（tracemalloc 等）到生产代码

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 单个注释任务完成 | task_id 在 _task_start_times 中有记录，子进程已退出 | _cleanup_finished_task 执行后，_task_start_times 中该 task_id 被移除 | 若 pop 失败仅 warn，不中断流程 |
| 任务完成后同名 task_id 再次提交 | _task_start_times 中已清除旧条目 | 新条目正常创建，不受旧数据影响 | N/A |
| RefineService 细分完成后 | adata (AnnData) 仍被局部变量引用 | 函数返回前显式 del adata 并调用 gc.collect() | Exception 仅 log，不向上抛出 |
| 任务超时被强制终止 | _terminate_task_process 被调用 | _cleanup_finished_task 随后检测到进程退出，清理 _task_start_times | 同正常完成流程 |
| 服务重启 | _task_start_times 为新空字典 | 队列重建后仅当前活跃任务会重新填充 | N/A |
| 多个 refine 请求并发 | 多个 adata 同时存在于主进程内存 | 每个请求结束后独立释放自己的 adata | N/A |

</frozen-after-approval>

## Code Map

- `backend/services/scheduler/task_runner.py` -- 主进程任务调度器，`_task_start_times` 字典在此泄漏（line 162 定义，line 454 写入，line 403-430 清理时遗漏）
- `backend/services/refine_service.py` -- 细分服务，`refine_single_cluster` 加载完整 h5ad 到主进程内存且不显式释放（line 109）
- `backend/core/xener_engine.py` -- Xener 引擎单例，仅在 shutdown 时清理（非本次修复目标）

## Tasks & Acceptance

**Execution:**
- [x] `backend/services/scheduler/task_runner.py` -- 在 `_cleanup_finished_task()` 中添加 `self._task_start_times.pop(task_id, None)` -- 消除字典无限增长
- [x] `backend/services/scheduler/task_runner.py` -- 在 `_execute_task_async()` 的进程启动失败路径中添加 `self._task_start_times.pop(task_id, None)` -- 失败时也清理
- [x] `backend/services/refine_service.py` -- 在 `refine_single_cluster()` 返回前显式 `del adata` 并调用 `gc.collect()` -- 释放主进程中加载的大对象
- [x] `backend/services/refine_service.py` -- 在文件顶部添加 `import gc` -- gc 模块导入

**Acceptance Criteria:**
- Given 一个任务完成（status=finished），when `_cleanup_finished_task()` 被执行，then `_task_start_times` 字典中不再包含该 task_id
- Given 一次细分完成，when `refine_single_cluster()` 返回，then adata 引用被删除且触发 Python GC
- Given 服务运行多轮任务，when 使用任务前后内存采样对比，then 主进程内存增长趋势明显改善（无单调递增）

## Design Notes

**为什么是这三个点而不是其他？**

1. **`_task_start_times`** — 最明确的泄漏：`_last_known_status` 在同一函数中被清理（line 429），但 `_task_start_times` 被遗漏，典型的"加了一半"的清理逻辑。

2. **`refine_service` 的 adata** — 这是唯一在主进程（非子进程）中加载完整 h5ad 的位置。注释工作流在子进程中运行，进程退出后 OS 回收一切；但 refine 在 API 请求线程中同步执行，AnnData 可能持有数 GB 内存。

3. **不修复 annotation_workflow** — 该模块在子进程中运行，进程退出后操作系统回收所有内存，显式清理无意义。

**Windows vs Linux 差异：**
Windows 上 `multiprocessing` 使用 `spawn` 模式，子进程是完全独立的新进程。父进程内存不受子进程退出影响。Linux 使用 `fork`，子进程继承父进程内存的 CoW 映射，但子进程退出时不会影响父进程的内存计数。因此本修复对两个平台均有效。

## Suggested Review Order

**任务清理路径补全 — 入口**

- 任务完成后清理 `_task_start_times`，与已有的 `_last_known_status` 清理对称
  [`task_runner.py:429`](../../backend/services/scheduler/task_runner.py#L429)

- 子进程启动失败路径也需清理，防止失败任务的残留条目
  [`task_runner.py:476`](../../backend/services/scheduler/task_runner.py#L476)

**细分服务内存释放**

- 细分成功后显式释放 h5ad AnnData 并触发 GC，这是主进程中唯一加载完整 h5ad 的路径
  [`refine_service.py:142`](../../backend/services/refine_service.py#L142)

- 细分异常路径同样释放已加载对象，防止异常导致的内存滞留
  [`refine_service.py:155`](../../backend/services/refine_service.py#L155)

**Commands:**
- `cd backend && python -c "from services.scheduler.task_runner import TaskRunner; tr = TaskRunner(); print('Import OK')"` -- expected: 无 import 错误
- `cd backend && python -c "from services.refine_service import RefineService; print('Import OK')"` -- expected: 无 import 错误

**Manual checks (if no CLI):**
- 启动服务后提交一个注释任务，任务完成后观察主进程内存：应在 GC 周期内逐步回落
- 连续提交多个任务后，主进程 RSS 不应呈单调递增趋势
