---
title: 'CleanupService 限制为仅管理 private 任务'
type: 'refactor'
created: '2026-06-24'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** CleanupService 对所有任务（public + private）执行 7 天过期清理，与配额驱逐机制职责重叠，导致 public 任务被两个机制同时管理。

**Approach:** 在 CleanupService 的清理查询中添加 `Task.visibility == 'private'` 过滤，使 public 任务仅由配额驱逐机制管理。

## Suggested Review Order

**清理范围限制**

- SQL 查询新增 visibility 过滤，核心变更点
  [`cleanup_service.py:58`](../../backend/services/cleanup_service.py#L58)

- 防御性 visibility 检查，防止数据异常
  [`cleanup_service.py:72`](../../backend/services/cleanup_service.py#L72)

- 日志标记 "private"，便于审计
  [`cleanup_service.py:76`](../../backend/services/cleanup_service.py#L76)

- 工作区删除日志标记 "private"
  [`cleanup_service.py:121`](../../backend/services/cleanup_service.py#L121)
