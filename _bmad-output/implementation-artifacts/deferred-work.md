# Deferred Work

## Deferred from: code review of 5-2-执行细分分析 (2026-04-16)

- **AC4: 细分结果UMAP展示未实现** — Spec要求刷新UMAP数据以展示细分结果，但当前只刷新原始UMAP。Story 5.3 (细分结果展示) 将实现此功能。
- **AC5: 细分结果下载功能未实现** — Spec要求提供下载功能，但只有TODO提示。Story 6.6 将实现此功能。

## Deferred from: code review of 5-3-细分结果展示 (2026-04-16)

- **AC5: 下载提示功能未实现** — Spec要求在用户点击下载按钮时显示"下载功能将在Story 6.6中实现"提示，但当前代码未实现此功能。这是Story 6.6的验收标准。

## Deferred from: code review of 6-1-任务参数展示 (2026-04-16)

- **organ 默认为空字符串** — TaskDetailResponse 的 organ 字段默认为空字符串而非 None。这是 API 设计的权衡，不影响功能。

## Deferred from: code review of 4-4-同源映射 (2026-04-15)

- **Path Traversal via `non_model_fasta`** — 原始代码就不验证 `non_model_fasta` 输入路径，这是架构决策。需要验证时应由调用方保证。
- **非原子操作导致孤儿文件** — `gene_homolo_weight.zip` 写入后 config 保存前 crash 会产生孤儿文件。需要事务性写入或清理机制。
- **`_setup_logging` 竞态条件** — `self._configured_tasks` 字典在并发场景下可能导致日志配置错误。需要线程安全的设计。
- **缺少路径遍历测试** — 测试未覆盖 `outdir` 包含路径遍历字符的场景。建议添加专门的路径安全测试。
- **测试覆盖缺口** — `test_mapping_skip_if_exists` 的 mock 设置可进一步改进，更真实地验证跳过逻辑。
