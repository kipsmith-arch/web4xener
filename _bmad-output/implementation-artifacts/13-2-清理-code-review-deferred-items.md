# Story 13.2: 清理 Code Review Deferred Items

Status: done

## Story

As a 开发人员,
I want 处理 code review 中高优先级 deferred 遗留项（TOCTOU 竞态、submit_time 类型丢失、YAML 写入竞态）,
So that 代码正确性和数据完整性达到生产标准，消除潜在的并发和数据丢失风险。

## Acceptance Criteria

1. **Given** `create_task_record` 存在 TOCTOU 竞态（check-then-insert 非原子）
   **When** 两个并发请求同时创建同一 label 的任务
   **Then** 利用 PostgreSQL `tasks.label` UNIQUE 约束兜底，第二个写入捕获 `IntegrityError` 或使用 `on_conflict_do_nothing` 静默跳过
   **And** 不抛出未处理异常，不产生重复记录

2. **Given** YAML 迁移脚本中 `submit_time` 被 `yaml.safe_load` 解析为 `datetime` 对象（非 str）
   **When** `migrate_yaml_tasks_to_db()` 执行 `isinstance(submit_time_raw, str)` 检查失败
   **Then** 检查 `isinstance(submit_time_raw, datetime)` 并直接赋值 `submit_time = submit_time_raw`
   **And** 不丢失原始提交时间，不走 `server_default=func.now()`

3. **Given** 超时处理器写 `timeout` 到 YAML 时子进程可能同时写覆盖
   **When** `_check_timeouts()` 调用 `_update_task_status()` 的同时子进程也在写入 YAML
   **Then** 所有 YAML 写入使用原子写入模式（tmp 文件 + `os.rename`/`Path.replace` 原子替换）
   **And** 消除 YAML 文件半写或数据覆盖导致的竞态

4. **Given** 修复完成后运行全量测试套件
   **When** `pytest backend/tests/ -v --no-header -q`
   **Then** 0 failed, 0 errors（排除已知不相关的失败）

5. **Given** `create_task_record` IntegrityError 兜底修复后
   **When** 调用方在 route handler 中调用 `await task_service.create_task_record(...)`
   **Then** IntegrityError 在函数内部被捕获和处理，不影响调用方的正常流程
   **And** 调用方无需感知内部错误处理细节（返回行为不变）

## Tasks / Subtasks

- [x] Task 1: 修复 `create_task_record` TOCTOU 竞态（AC: #1）
  - [x] 1.1 `backend/services/task_service.py:200-204` — 将 SELECT-check → INSERT 模式改为 INSERT with IntegrityError 兜底。移除 `result = await db.execute(select(Task).where(Task.label == label)); if result.scalar_one_or_none(): return` 预检查
  - [x] 1.2 改用 try/except `sqlalchemy.exc.IntegrityError`：先 `db.add(task); await db.commit()`，若抛出 `IntegrityError` 则 `await db.rollback()` 并 `logger.info("...skipping")`
  - [x] 1.3 在文件头增加 `from sqlalchemy.exc import IntegrityError`（或交叉引用已导入路径）

- [x] Task 2: 修复迁移脚本 submit_time 类型丢失（AC: #2）
  - [x] 2.1 `backend/core/database.py:214-218` — 在 `if isinstance(submit_time_raw, str):` 分支后增加 `elif isinstance(submit_time_raw, datetime): submit_time = submit_time_raw`
  - [x] 2.2 确保文件头已有 `from datetime import datetime`（第 9 行已有）

- [x] Task 3: 修复 YAML 写入竞态（AC: #3）
  - [x] 3.1 `backend/services/scheduler/task_runner.py` — 新增 `_atomic_yaml_write(config_path, config: dict)` 模块级辅助函数：写 .tmp 文件 → `Path.replace()` 原子替换
  - [x] 3.2 `_subprocess_entry()` 中所有 `open(config_path, 'w') + yaml.dump` 替换为 `_atomic_yaml_write(config_path, config)`（共 5 处：第 78-79「cancel 退出」、85-86「queued→init」、110-111「未知→finished」、118-119「步骤失败→failed」、137-138「异常兜底→failed」行）
  - [x] 3.3 `_update_task_status()` 中第 521-523 行替换为 `_atomic_yaml_write(config_path, config)`
  - [x] 3.4 `_terminate_task_process()` 中第 273-274 行替换为 `_atomic_yaml_write(Path(self._task_config_path), config)`

- [x] Task 4: 验证测试通过（AC: #4, #5）
  - [x] 4.1 单文件验证：
    - `pytest backend/tests/test_task_service.py -v --no-header -q`（TOCTOU 修复）→ 63 passed
    - `pytest backend/tests/test_task_queue.py -v --no-header -q`（YAML 写入修复——队列操作）→ 9 passed
    - `pytest backend/tests/test_queue_reconstruction.py -v --no-header -q`（YAML 写入修复——队列重建）→ 5 passed
    - `pytest backend/tests/test_task_resume.py -v --no-header -q`（YAML 写入修复——断点恢复）→ 12 passed
  - [x] 4.2 全量验证：`pytest backend/tests/ -v --no-header -q` 确认 0 failed, 0 errors → 403 passed

## Dev Notes

### 问题根因分析

**1. TOCTOU 竞态 — `create_task_record`（task_service.py:192-232）**

```python
# 当前代码（非原子）
result = await db.execute(select(Task).where(Task.label == label))
if result.scalar_one_or_none() is not None:
    return  # 两个并发请求可同时通过此检查
db.add(task)
await db.commit()  # 第二个请求在此抛 IntegrityError
```

PostgreSQL `tasks.label` 列已有 `UNIQUE NOT NULL` 约束（`backend/models/task.py` 中 `label = Column(String(255), unique=True, nullable=False)`）。修复方式为：移除 SELECT 预检查，直接 INSERT，捕获 `IntegrityError` 作幂等处理。

**2. submit_time 类型丢失（database.py:212-218）**

```python
# 当前：仅检查 str 类型；datetime 对象静默丢失
submit_time_raw = config.get("submit_time")
submit_time = None
if isinstance(submit_time_raw, str):
    try:
        submit_time = datetime.fromisoformat(submit_time_raw)
    except (ValueError, TypeError):
        pass
# 缺少: elif isinstance(submit_time_raw, datetime):
#         submit_time = submit_time_raw
```

`yaml.safe_load` 解析 ISO 8601 格式字符串（如 `"2026-05-12T10:30:00"`）时，若无引号包裹可能解析为 `datetime` 对象。此时 `isinstance(..., str)` 为 False，`submit_time` 保留为 None，丢失原始提交时间。

**3. YAML 写入竞态（task_runner.py 多处）**

超时检测线程在 `_check_timeouts()` 中写入 `timeout` 到 YAML 文件，同时子进程可能正在写入该文件（步骤完成后的状态更新）。两个写入无协调，导致：
- A 写入 → B 覆盖 → A 的状态丢失（超时标记被覆盖为 finished）
- 两个写入交错 → YAML 文件损坏（解析异常）

修复方式：所有 YAML 写入使用原子模式（write to temp → rename），消除交错写入的可能性。

### 修复模式

**模式 A — 原子 YAML 写入：**

```python
def _atomic_yaml_write(config_path: Path, config: dict):
    """原子写入 YAML：写 tmp 文件 → replace 原子替换。"""
    config_path = Path(config_path)  # 兼容 str 入参（_subprocess_entry 传 str）
    tmp_path = config_path.parent / (config_path.name + '.tmp')
    with open(tmp_path, 'w', encoding='utf-8') as f:
        yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
    tmp_path.replace(config_path)  # POSIX 原子 rename；Windows 上足够
```

**模式 B — IntegrityError 兜底：**

```python
from sqlalchemy.exc import IntegrityError

async def create_task_record(self, label, user_id, visibility, request=None):
    async with db_module.AsyncSessionLocal() as db:
        if request is not None:
            task = Task(...)
        else:
            task = Task(...)
        db.add(task)
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
            logger.info(f"Task record for {label} already exists, skipping")
```

### 受影响文件及修改范围

| 文件 | 修改类型 | 修改内容 |
|------|---------|---------|
| `backend/services/task_service.py` | 生产代码修改 | `create_task_record()` IntegrityError 兜底（非 test-only） |
| `backend/core/database.py` | 生产代码修改 | `migrate_yaml_tasks_to_db()` 增加 datetime 类型检查（1 行） |
| `backend/services/scheduler/task_runner.py` | 生产代码修改 | 新增 `_atomic_yaml_write()` + 替换所有 YAML 写入点（6 处） |

### 注意事项

- **Story 13.2 与 Story 13.1 的区别**：Story 13.1 仅修改测试文件（test-only），Story 13.2 修改生产代码
- **TOCTOU 修复调用方约束**：`create_task_record` 每次调用开独立 `AsyncSession`，IntegrityError 捕获后的 `rollback()` 不影响其他操作。若未来重构为在共享 session 中调用此方法，需确保 `rollback()` 不破坏 session 中其他待提交变更
- `Path.replace()` 在 Python 3.8+ 可用，当前项目 Python 3.9+ 无兼容问题
- `os.replace()` 是 `Path.replace()` 的底层实现，两者行为一致（跨平台原子性视文件系统而定）
- tmp 文件后缀使用 `{name}.yaml.tmp` 而非 `with_suffix`，避免 suffix 替换语义混淆
- **启动时清理**：若进程在 `_atomic_yaml_write` 的 write 后、rename 前 crash，会残留 `*.yaml.tmp` 文件。无害但建议在 `main.py lifespan` 启动时添加 `for p in user_data.glob('**/*.yaml.tmp'): p.unlink(missing_ok=True)` 清理（低优先级）
- `create_task_record` 当前是幂等的（SELECT 预检查），修改后仍保持幂等性（IntegrityError 兜底）

### YAML 竞态修复时序说明

超时处理与子进程 YAML 写入的完整时序：

```
_check_timeouts():
  1. cancel_event.set()                    # 通知子进程优雅退出
  2. _atomic_yaml_write("timeout")         # 原子写入超时状态（解决文件损坏）
  3. _terminate_task_process()             # 强制终止子进程（解决逻辑竞态）

子进程（检测到 cancel_event 后）:
  → 在下一个步骤边界退出
  → 若在 terminate 前写入 YAML，原子写入保证文件不损坏
  → terminate 后子进程停止，不再产生写入

_cleanup_finished_task():
  → 检测子进程已退出
  → 读取 YAML 最终状态 → PG UPDATE → 失效 Redis 缓存
  → 最终状态为 "timeout"（原子写入确保不被子进程覆盖）
```

原子写入解决 **文件损坏风险**（交错写入导致 YAML 解析异常），`terminate` 解决 **逻辑竞态**（子进程写入覆盖超时标记）。两者配合确保最终 PG 状态为 `timeout`。

### References

- [Source: epics.md §Epic 13 — Story 13.2 清理 Code Review Deferred Items]
- [Source: deferred-work.md §TOCTOU 竞态 — create_task_record 先查后插非原子]
  - 位置: `backend/services/task_service.py:192-232`
  - 行号: task_service.py:200-204 (SELECT 预检查)
  - 行号: task_service.py:231 (db.commit)
- [Source: deferred-work.md §非字符串 submit_time 类型导致迁移静默丢数据]
  - 位置: `backend/core/database.py:212-218`
  - 行号: database.py:214 (isinstance 检查)
- [Source: deferred-work.md §YAML 超时与子进程状态竞态]
  - 位置: `backend/services/scheduler/task_runner.py`
  - 行号: task_runner.py:78-79/85-86/110-111/118-119/137-138 (子进程 YAML 写入)
  - 行号: task_runner.py:521-523 (_update_task_status YAML 写入)
  - 行号: task_runner.py:273-274 (_terminate_task_process YAML 写入)
- [Source: deferred-work.md §code review of 12-5-任务-用户关联与可见性切换 — TOCTOU 竞态]
- [Source: deferred-work.md §code review of 12-14 — 非字符串 submit_time 类型]
- [Source: deferred-work.md §code review of 12-12 — YAML 超时与子进程状态竞态]
- [Source: epic-12-retro-2026-05-18.md §遗留技术债务 — TOCTOU 竞态、submit_time 丢失]
- [Source: architecture.md §12.2 数据层决策 — tasks 表 UNIQUE label 约束]
- [Source: architecture.md §13.7 数据库 + YAML 共存 — 数据写入规范]

### Previous Story Intelligence (Story 13.1)

- **测试修复范围**：Story 13.1 修复了 92 项 pre-existing test failures，全部为测试代码修改，不涉及生产代码
- **直接未修 item**：4 项 deferred from Story 13.1 review，其中 `cluster_count=int(row.cluster)` 生产 bug 为 `backend/api/routes/results.py:165` 的 production code bug，当前不在 Story 13.2 范围
- **测试模式**：`monkeypatch.setattr(settings, ...)` 替代 `setenv` 是测试中正确的 config patch 模式
- **导入路径**：`settings.get_user_data_dir()` 是方法（需 lambda 包装），`settings.user_data_dir` 是 str 属性
- **学习点**：修改生产代码后务必验证对应的测试文件是否通过，因 13.1 已修复所有测试基础设施，13.2 修改生产代码后的 CI 结果可信

## Dev Agent Record

### Implementation Plan

参照 Dev Notes 中的修复模式（3 项独立修复，无相互依赖关系，但为安全起见依次实施）：

1. **Task 1 — TOCTOU 竞态修复**：移除 `create_task_record` 的 SELECT 预检查，直接 INSERT 后捕获 `sqlalchemy.exc.IntegrityError`，在 except 中 `rollback()` + `logger.info` 静默跳过。PostgreSQL `tasks.label` UNIQUE 约束兜底。
2. **Task 2 — submit_time 类型丢失修复**：在 `migrate_yaml_tasks_to_db()` 的 `isinstance(submit_time_raw, str)` 分支后增加 `elif isinstance(submit_time_raw, datetime): submit_time = submit_time_raw`
3. **Task 3 — YAML 写入竞态修复**：
   - 新增模块级 `_atomic_yaml_write()` 辅助函数（写 `.yaml.tmp` 文件 → `Path.replace()` 原子替换）
   - 替换 `_subprocess_entry()` 中 5 处写入（cancel 退出、queued→init、未知→finished、步骤失败→failed、异常兜底→failed）
   - 替换 `_update_task_status()` 中 1 处写入
   - 替换 `_terminate_task_process()` 中 1 处写入

### Completion Notes

- `backend/services/task_service.py`: 新增 `from sqlalchemy.exc import IntegrityError`；移除 `result = await db.execute(...); if result.scalar_one_or_none(): return` SELECT 预检查；`db.add(task); await db.commit()` 改为 try/except IntegrityError + rollback 兜底
- `backend/core/database.py`: `migrate_yaml_tasks_to_db()` 增加 `elif isinstance(submit_time_raw, datetime): submit_time = submit_time_raw`
- `backend/services/scheduler/task_runner.py`: 新增 `from pathlib import Path`；新增 `_atomic_yaml_write()` 模块级辅助函数；替换全部 7 处 YAML 写入点为 `_atomic_yaml_write()`；移除所有 `open(config_path, 'w') + yaml.dump` 直接写入
- `backend/tests/test_task_service.py`: 更新 `test_create_task_record_idempotent` 适配新的 IntegrityError 兜底模式 — mock commit 抛出 `IntegrityError`，验证 `add()` 被调用一次 + `rollback()` 被调用一次

全量测试结果：`python -m pytest backend/tests/ -v --no-header -q` → **403 passed, 0 failed, 0 errors**

## File List

- `backend/services/task_service.py` (modified)
- `backend/core/database.py` (modified)
- `backend/services/scheduler/task_runner.py` (modified)
- `backend/tests/test_task_service.py` (modified)

## Change Log

- 2026-05-19: 实现 Story 13.2 — 三个生产代码修复（TOCTOU、submit_time 类型、YAML 写入竞态）+ 适配测试 + 全量测试验证（403 passed）

## Review Findings

### Patch (2)

- [x] [Review][Patch] `await db.rollback()` inside `except IntegrityError` 无自身异常保护 [`backend/services/task_service.py:230`] — 若 `rollback()` 因连接断开等原因自身抛出异常（如 `OperationalError`），异常会透传至调用方，绕过幂等跳过逻辑。修复：在 `except IntegrityError` 内嵌套 `try/except` 保护 `rollback()`。**已修复**
- [x] [Review][Patch] `_terminate_task_process` 中 `_atomic_yaml_write(Path(...))` 多余 `Path()` 包裹 + 嵌套 rollback 缺日志 [`backend/services/scheduler/task_runner.py:283`, `backend/services/task_service.py:233`] — 函数内部已做 `Path()` 转换，调用方 `Path()` 冗余；嵌套 `except Exception` 应记录警告而非静默。**已修复**

### Deferred (7)

- [x] [Review][Defer] `IntegrityError` 捕获范围过宽，非 label 唯一约束冲突时日志信息有误导性 [`backend/services/task_service.py:228-232`] — 当前 `except IntegrityError` 捕获所有约束违反（包括未来可能的 NOT NULL、外键等），日志固定输出 "already exists"。当前 `tasks` 表仅有 `label` UNIQUE 约束，设计决策与 Spec 一致。如未来添加新约束需重新评估。**deferred, matches spec design**
- [x] [Review][Defer] `_atomic_yaml_write` 缺少 `fsync` — crash 恢复安全无保障 [`backend/services/scheduler/task_runner.py:36-42`] — 写入 .tmp 后无 `flush()` + `os.fsync()`，OS crash 时 rename 后的文件可能含不完整数据。原代码也从未 fsync，非本次变更引入。**deferred, pre-existing**
- [x] [Review][Defer] 孤儿 `.yaml.tmp` 文件在 crash/失败时堆积 [`backend/services/scheduler/task_runner.py:36-42`] — 进程在 write 后、rename 前 crash 时残留 tmp 文件。Spec Dev Notes 已明确识别此问题并建议在启动时清理（低优先级）。**deferred, spec-known**
- [x] [Review][Defer] `Path.replace()` 后缺少父目录 `fsync` [`backend/services/scheduler/task_runner.py:42`] — rename 后目录元数据未 fsync，journaling 文件系统下实际风险极低。原代码也从未处理，非本次引入。**deferred, pre-existing**
- [x] [Review][Defer] 原子写入无法消除主线程与子进程间的逻辑竞态 [`backend/services/scheduler/task_runner.py`] — `_check_timeouts()` 写 timeout 时子进程可能刚完成步骤写入不同状态。原子写入仅解决文件损坏，`cancel_event.set() + _terminate_task_process()` 时序设计已处理逻辑竞态。预存架构特征，非本次变更引入。**deferred, pre-existing architectural concern**
- [x] [Review][Defer] `_subprocess_entry` 内部 `except Exception: pass` 静默吞噬写入失败 [`backend/services/scheduler/task_runner.py:148-150`] — 异常处理中如果 `_atomic_yaml_write` 同样失败（如磁盘满、目录被删），两个异常均被静默忽略。此模式在原始代码中已存在，非本次变更引入。**deferred, pre-existing**
- [x] [Review][Defer] Windows 上 `Path.replace()` 可能因文件被打开而失败 [`backend/services/scheduler/task_runner.py:42`] — `Path.replace()` 要求目标文件所有打开句柄具备 `FILE_SHARE_DELETE`，Python `open()` 默认不请求。部署环境为 Linux，实际风险极低。**deferred, cross-platform, pre-existing**

### Dismissed (3)

- 性能回退（盲猎手）：每次重复调用都构建完整 Task ORM 对象 + INSERT 尝试。属于 TOCTOU 修复的必然取舍，重复创建在正常流程中极少发生。**dismissed, intentional tradeoff**
- `submit_time` 非预期类型（int/float）时静默为 None。当前变更新增了 datetime 支持，是改进而非退化。原始代码已有同样静默行为。**dismissed, improvement not regression**
- 测试未覆盖 session `__aexit__` 在 rollback 后的行为。SQLAlchemy 标准 session 能正确处理。**dismissed, test coverage gap, not a code defect**
