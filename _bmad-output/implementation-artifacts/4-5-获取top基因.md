---
story_id: 4.5
story_key: 4-5-获取top基因
epic_id: 4
epic_name: 注释流程实现
status: done
last_updated: 2026-04-15
generated_by: bmad-create-story
input_artifacts:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
  - name: epics.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\epics.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
---

# Story 4.5: 获取Top基因

## Story 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 4.5 |
| **Story Key** | 4-5-获取top基因 |
| **Epic** | Epic 4: 注释流程实现 |
| **状态** | review |
| **功能需求** | FR15 |
| **UX需求** | - |

## 用户故事

**As a** 算法引擎,
**I want** 筛选排名靠前的标记基因,
**So that** 筛选出最有价值的候选基因。

---

## 验收 Criteria (BDD格式)

### AC1: 获取Top基因

**Given** 任务状态为"get_topk_gene"
**When** 开始获取Top基因
**Then** 读取gene_homolo_weight文件
**And** 调用 `xener_ann.get_topk_gene(gene_homolo_weight, k, multihomolo)`
**And** 保存结果到 `{label}/output/topk_markers.zip`
**And** 更新config的`topk_markers`字段为文件路径
**And** 更新config的`status`为"cell_annotation"

### AC2: 跳过已计算的Top基因

**Given** config中`topk_markers`字段已存在
**When** 开始获取Top基因
**Then** 读取已有的topk_markers文件
**And** 跳过计算直接使用

### AC3: 错误处理

**Given** 获取Top基因过程中发生异常
**When** 捕获异常
**Then** 更新config['status'] = 'get_topk_gene'
**And** 更新config['error_msg'] = str(e)
**And** 保存配置文件

---

## 技术实现指南

### 算法代码参考

根据 [design.md](file:///d:\data\university\BGI\researchgroup\mission\web4xener\design.md#L174-L193) 中的代码示例：

```python
config['status'] = 'get_topk_gene'
topk_markers = config.get('topk_markers', None)
if topk_markers is not None:
    topk_markers = pd.read_csv(topk_markers)
else:
    try:
        k = config.get('top_num', 40)
        multihomolo = config.get('multihomolo', True)
        topk_markers = xener_ann.get_topk_gene(gene_homolo_weight, k, multihomolo)
        topk_markers.to_csv(outdir / 'topk_markers.zip', index=False)
        config['topk_markers'] = str(outdir / 'topk_markers.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()
```

### 核心模块

| 模块 | 职责 | 实现位置 |
|------|------|----------|
| `services/workflow` | 工作流引擎 | `backend/services/annotation_workflow.py` |
| `core/algorithm` | Xener算法封装 | `backend/core/xener_engine.py` |

### 实现位置

修改现有文件: `backend/services/annotation_workflow.py`
- 添加 `get_topk_gene(label: str)` 方法

---

## 开发者上下文

### 依赖项

- `backend/core/xener_engine.py` - Xener算法引擎单例
- `backend/models/task.py` - 任务数据模型
- `backend/services/config_service.py` - 配置管理服务
- `backend/services/annotation_workflow.py` - 已实现init_task、get_markers、get_gene_weight和mapping方法

### 前置条件

- Story 4.4 (同源映射) 必须已完成
- gene_homolo_weight文件必须存在

### 配置参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| top_num | 40 | Top基因数量 |
| multihomolo | True | 是否多同源 |

### 状态机

获取Top基因步骤状态转换：
```
get_topk_gene → cell_annotation (成功)
get_topk_gene → get_topk_gene + error_msg (失败)
```

### 日志要求

- 日志文件: `{USER_DATA}/{label}/output/xener.log`
- 使用 `add_file_handler` 配置日志
- 打印日志: "获取Top基因"

---

## 架构约束

1. **单任务并发**: 同时只能运行一个注释任务 (NFR5)
2. **超时限制**: 任务执行时间超过MAX_TIME_LIMITS(30分钟)需停止 (NFR3)
3. **断点恢复**: 使用data_info.yaml保存中间状态，支持崩溃恢复

---

## 测试要求

### 单元测试

测试场景：
1. test_get_topk_gene_success - 成功获取Top基因并保存
2. test_get_topk_gene_skip_if_exists - 已有topk_markers时跳过计算
3. test_get_topk_gene_error_handling - 异常处理和错误信息保存

### 测试位置

`backend/tests/test_annotation_workflow.py`

---

## 实现检查清单

- [x] 在 `annotation_workflow.py` 中添加 `get_topk_gene(label: str)` 方法
- [x] 实现topk_markers已存在的跳过逻辑
- [x] 实现错误处理
- [x] 添加日志输出
- [x] 添加单元测试
- [x] 验证代码通过测试

---

## Story 状态追踪

| 阶段 | 状态 | 完成时间 |
|------|------|----------|
| Story创建 | ready-for-dev | 2026-04-14 |
| 开发实现 | done | 2026-04-15 |
| 代码审查 | done | 2026-04-15 |
| 测试通过 | done | 2026-04-15 |
| Story完成 | done | 2026-04-15 |

---

## Dev Agent Record

### Agent Model Used

BMad Dev Story Agent (Claude Code)

### Debug Log References

### Completion Notes List

- 已在 `annotation_workflow.py` 中实现 `get_topk_gene(label: str)` 方法
- 已实现跳过已有topk_markers文件的逻辑
- 已实现错误处理和config状态更新
- 已添加日志输出("获取Top基因", "读取同源映射结果文件", "Top基因已保存到")
- 已添加3个单元测试: test_get_topk_gene_success, test_get_topk_gene_skip_if_exists, test_get_topk_gene_error_handling
- 所有26个测试通过

### File List

- backend/services/annotation_workflow.py (修改: 添加get_topk_gene方法)
- backend/services/scheduler/task_runner.py (修改: 更新状态路由以支持get_topk_gene步骤)
- backend/tests/test_annotation_workflow.py (修改: 添加TestGetTopkGene测试类)

### Change Log

- 2026-04-15: 实现story 4.5 - 获取Top基因功能，添加get_topk_gene方法、测试和task_runner路由
- 2026-04-15: 二次审查修复 Issue 2（添加 top_num/multihomolo 类型验证），添加2个参数验证测试，28个测试全部通过

---

## Review Findings

- [x] [Review][Patch] `top_num` 类型验证 [annotation_workflow.py:411-412] — 已修复，添加正整数检查
- [x] [Review][Patch] `multihomolo` 类型验证 [annotation_workflow.py:414-415] — 已修复，添加布尔值检查
- [x] [Review][Defer] 非原子操作（孤儿文件风险）[annotation_workflow.py:422-425] — 延期，架构级改造
- [x] [Review][Defer] 跳过分支中 `pd.read_csv` 结果未使用 [annotation_workflow.py:395] — 延期，LOW级别
- [x] [Review][Defer] 测试 mock 覆盖质量 [test_annotation_workflow.py] — 延期，LOW级别

**Story审查完成** - 可以合并。
