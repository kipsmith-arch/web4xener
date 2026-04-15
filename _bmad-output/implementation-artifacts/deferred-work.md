# Deferred Work

## Deferred from: code review of 4-4-同源映射 (2026-04-15)

- **Path Traversal via `non_model_fasta`** — 原始代码就不验证 `non_model_fasta` 输入路径，这是架构决策。需要验证时应由调用方保证。
- **非原子操作导致孤儿文件** — `gene_homolo_weight.zip` 写入后 config 保存前 crash 会产生孤儿文件。需要事务性写入或清理机制。
- **`_setup_logging` 竞态条件** — `self._configured_tasks` 字典在并发场景下可能导致日志配置错误。需要线程安全的设计。
- **缺少路径遍历测试** — 测试未覆盖 `outdir` 包含路径遍历字符的场景。建议添加专门的路径安全测试。
- **测试覆盖缺口** — `test_mapping_skip_if_exists` 的 mock 设置可进一步改进，更真实地验证跳过逻辑。
