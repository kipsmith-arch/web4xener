# Story 10.4: 迁移 api/routes 模块使用集中配置

Status: done

## Story

As a 开发人员,
I want 迁移 `backend/api/routes/` 下所有模块使用集中配置,
so that 消除 API 路由层的重复配置加载。

## Background Context

**前置条件:**
- Story 10.1 已完成
- `backend/core/config.py` 已创建

**目标文件:**
检查以下文件是否存在 `os.getenv()` 调用:

| 文件 | 预期配置使用 |
|------|-------------|
| `backend/api/routes/tasks.py` | `os.getenv('USER_DATA_PATH')` |
| `backend/api/routes/results.py` | `os.getenv('USER_DATA_PATH')` |
| `backend/api/routes/refine.py` | `os.getenv('USER_DATA_PATH')` |

## Acceptance Criteria

1. [AC1] 检查 `tasks.py` 中的 `os.getenv()` 调用
2. [AC2] 检查 `results.py` 中的 `os.getenv()` 调用
3. [AC3] 检查 `refine.py` 中的 `os.getenv()` 调用
4. [AC4] 所有找到的 `os.getenv()` 替换为 `settings` 对应字段
5. [AC5] 移除任何不必要的 `load_dotenv()` 调用
6. [AC6] 添加 `from backend.core.config import settings` 导入

## Tasks / Subtasks

- [ ] Task 1: 检查并迁移 `backend/api/routes/tasks.py` (AC: 1, 4, 5, 6)
  - [ ] Subtask 1.1: 检查文件中的 `os.getenv('USER_DATA_PATH')` 调用
  - [ ] Subtask 1.2: 移除不必要的 `load_dotenv()`
  - [ ] Subtask 1.3: 添加 `from backend.core.config import settings`
  - [ ] Subtask 1.4: 替换 `os.getenv(...)` → `settings.user_data_dir`
- [ ] Task 2: 检查并迁移 `backend/api/routes/results.py` (AC: 2, 4, 5, 6)
  - [ ] Subtask 2.1: 检查文件中的 `os.getenv('USER_DATA_PATH')` 调用
  - [ ] Subtask 2.2: 移除不必要的 `load_dotenv()`
  - [ ] Subtask 2.3: 添加 `from backend.core.config import settings`
  - [ ] Subtask 2.4: 替换 `os.getenv(...)` → `settings.user_data_dir`
- [ ] Task 3: 检查并迁移 `backend/api/routes/refine.py` (AC: 3, 4, 5, 6)
  - [ ] Subtask 3.1: 检查文件中的 `os.getenv('USER_DATA_PATH')` 调用
  - [ ] Subtask 3.2: 移除不必要的 `load_dotenv()`
  - [ ] Subtask 3.3: 添加 `from backend.core.config import settings`
  - [ ] Subtask 3.4: 替换 `os.getenv(...)` → `settings.user_data_dir`
- [ ] Task 4: 验证路由正常工作 (AC: 6)
  - [ ] Subtask 4.1: 启动应用验证无导入错误
  - [ ] Subtask 4.2: 测试 API 端点响应正常

## Current Configuration Usage Per File

根据 grep 搜索结果:

### tasks.py (第119, 177行)
```python
user_data_path = os.getenv('USER_DATA_PATH', '')
```

### results.py (第28行)
```python
user_data_path = os.getenv('USER_DATA_PATH', '')
```

### refine.py (第24行)
```python
user_data_path = os.getenv('USER_DATA_PATH', '')
```

## Implementation Notes

**统一迁移模式:**
```python
# 移除 (如果存在)
from dotenv import load_dotenv
load_dotenv()

# 添加
from backend.core.config import settings

# 替换
# os.getenv('USER_DATA_PATH', '') → str(settings.user_data_dir)
# 注意: os.getenv 返回字符串，需要转换为 str(settings.user_data_dir)
```

**重要:** 由于 `settings.user_data_dir` 是 `Path` 对象，而原始 `os.getenv()` 返回字符串，需要用 `str()` 转换以保持接口兼容。

## Dev Notes

### 依赖

- Story 10.1 必须先完成
- Story 10.2, 10.3 可并行进行

### 测试方法

```python
# 验证所有路由导入成功
from backend.api.routes import tasks, results, refine, config, files, init, websocket
print("All routes imported successfully")
```

### Project Structure Notes

```
backend/
├── core/
│   ├── __init__.py
│   └── config.py        # 统一配置 (Story 10.1)
├── api/
│   └── routes/
│       ├── tasks.py      # ← 本 Story: 迁移
│       ├── results.py    # ← 本 Story: 迁移
│       ├── refine.py     # ← 本 Story: 迁移
│       ├── config.py
│       ├── files.py
│       ├── init.py
│       └── websocket.py
├── services/            # Story 10.3
└── main.py              # Story 10.2
```

### References

- Story 10.1: `_bmad-output/implementation-artifacts/stories/story-10.1.md`
- Architecture ADR: `_bmad-output/planning-artifacts/architecture.md` 第8.4节
- Grep 结果: `backend/api/routes/*.py` 中的 `os.getenv` 调用

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

### File List

- `backend/api/routes/tasks.py` (修改)
- `backend/api/routes/results.py` (修改)
- `backend/api/routes/refine.py` (修改)
