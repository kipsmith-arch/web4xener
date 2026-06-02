# Story 7.1 Code Review Findings

**Review Date:** 2026-04-16
**Review Mode:** full
**Story:** 7.1-任务队列重建
**Commit:** a0b15b6 (story7.1_dev)

---

## Summary

| Category | Count |
|----------|-------|
| **Patch (需修复)** | 7 |
| **Defer (暂缓)** | 4 |
| **Dismiss (忽略)** | 1 |

---

## Patch Findings (需修复)

### P1. [Review][Patch] status为failed/cancelled且error_msg为空时会被错误入队 [task_runner.py:206]

**问题**: 条件 `status != 'finished' and not error_msg` 只排除了 finished 状态，其他任何非空 error_msg 状态（如 failed、cancelled）都会被重新入队。

**修复建议**: 增加状态白名单检查，只允许特定状态（queued及中间执行状态）的任务入队：
```python
if status != 'finished' and not error_msg and status in ['queued', 'init', 'get_markers', 'get_gene_weight', 'mapping', 'get_topk_gene', 'cell_annotation', 'saving']:
```

---

### P2. [Review][Patch] status="timeout"但error_msg被清空后会被错误入队 [task_runner.py:206]

**问题**: AC3要求 status="timeout" 应映射为"运行超时"，但代码将 timeout 当作普通状态处理，可能被重新入队。

**修复建议**: timeout 需要单独处理分支，先检查是否是 timeout 再决定是否入队。

---

### P3. [Review][Patch] 队列满时任务静默丢失 [task_runner.py:216-221]

**问题**: enqueue() 返回 False 时只记录警告，任务被丢弃，无重试或持久化机制。

**修复建议**: 队列满时需要持久化任务到备份文件或重试队列，供下次重建时恢复。

---

### P4. [Review][Patch] reconstructed_count与实际入队数统计不一致 [task_runner.py:217]

**问题**: enqueue() 失败时 reconstructed_count 不增加，但日志已报告该任务已入队。

**修复建议**: 只有 enqueue 成功时才增加 reconstructed_count，或在日志中使用 queued_count 代替 reconstructed_count。

---

### P5. [Review][Patch] 日志输出不完整违反AC5 [task_runner.py:229-230]

**问题**: AC5要求"包含各任务状态"，但日志只记录 running_count 和 queued_count，缺少成功/失败任务数量。

**修复建议**: 日志应包含完整统计，包括失败任务数量。

---

### P6. [Review][Patch] 状态映射不完整违反AC3 [task_runner.py:188-228]

**问题**: AC3要求区分5种状态（成功、失败、正在运行、运行超时、正在排队），但实现只区分"finished"和其他。

**修复建议**: 实现5种状态映射逻辑，在日志中体现各状态数量。

---

### P7. [Review][Patch] 硬编码跳过目录列表可能不完整 [task_runner.py:189]

**问题**: 只跳过 ['output', 'refine_output', 'temp_uploads']，其他非任务目录可能被误处理。

**修复建议**: 考虑使用配置文件或从 data_info.yaml 存在性判断是否是任务目录。

---

## Defer Findings (暂缓 - 非本次改动引入)

- [x] [Review][Defer] _executing_task残留导致死锁风险 — 属于系统级设计问题
- [x] [Review][Defer] start()方法非线程安全 — 属于系统级设计问题
- [x] [Review][Defer] task_id合法性未校验 — 属于系统级设计问题
- [x] [Review][Defer] 硬编码跳过目录列表不完整 — 属于系统级设计问题

---

## Dismiss Findings (忽略)

- [Review][Dismiss] 测试使用非标准方法TaskRunner.__unfiltered__ — 测试代码问题，不影响生产

---

## Review Layers

| Layer | Status | Findings |
|-------|--------|----------|
| Blind Hunter | ✅ | 5 |
| Edge Case Hunter | ✅ | 10 |
| Acceptance Auditor | ✅ | 5 |

---

## Priority Recommendation

**P1** 为最高优先级，影响所有非正常结束状态的任务被错误入队，可能导致数据损坏或重复执行。建议优先修复。
