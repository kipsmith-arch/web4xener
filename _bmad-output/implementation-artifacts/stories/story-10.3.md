# Story 10.3: 迁移 services 模块使用集中配置

Status: done

## Story

As a 开发人员,
I want 迁移 `backend/services/` 下所有模块使用集中配置,
so that 消除 services 层的重复配置加载。

## Background Context

**前置条件:**
- Story 10.1 已完成
- `backend/core/config.py` 已创建

**目标文件:**
以下文件需要迁移，每个文件都单独调用了 `load_dotenv()`:

| 文件 | 当前配置使用 |
|------|-------------|
| `backend/services/config_service.py` | `load_dotenv()`, `os.getenv('USER_DATA_PATH')` |
| `backend/services/file_handler.py` | `load_dotenv()`, `os.getenv('TEMP_UPLOAD_PATH')` |
| `backend/services/task_service.py` | `load_dotenv()`, `os.getenv('USER_DATA_PATH')`, `os.getenv('TEMP_UPLOAD_PATH')` |
| `backend/services/scheduler/task_runner.py` | `load_dotenv()`, `os.getenv(...)` 多个 |
| `backend/services/annotation_workflow.py` | `load_dotenv()`, `os.getenv('USER_DATA_PATH')` |
| `backend/services/refine_service.py` | `load_dotenv()`, `os.getenv('USER_DATA_PATH')` |

## Acceptance Criteria

1. [AC1] `config_service.py` 移除 `load_dotenv()`，使用 `settings.user_data_dir`
2. [AC2] `file_handler.py` 移除 `load_dotenv()`，使用 `settings.temp_upload_path`
3. [AC3] `task_service.py` 移除 `load_dotenv()`，使用 `settings.user_data_dir` 和 `settings.temp_upload_path`
4. [AC4] `task_runner.py` 移除 `load_dotenv()`，使用对应的 `settings` 字段
5. [AC5] `annotation_workflow.py` 移除 `load_dotenv()`，使用 `settings.user_data_dir`
6. [AC6] `refine_service.py` 移除 `load_dotenv()`，使用 `settings.user_data_dir`
7. [AC7] 所有迁移后的模块导入路径统一为 `from backend.core.config import settings`

## Tasks / Subtasks

- [ ] Task 1: 迁移 `backend/services/config_service.py` (AC: 1)
  - [ ] Subtask 1.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 1.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 1.3: 替换 `os.getenv('USER_DATA_PATH')` → `settings.user_data_dir`
- [ ] Task 2: 迁移 `backend/services/file_handler.py` (AC: 2)
  - [ ] Subtask 2.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 2.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 2.3: 替换 `os.getenv('TEMP_UPLOAD_PATH')` → `settings.temp_upload_path`
- [ ] Task 3: 迁移 `backend/services/task_service.py` (AC: 3)
  - [ ] Subtask 3.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 3.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 3.3: 替换相关 `os.getenv()` → `settings` 对应字段
- [ ] Task 4: 迁移 `backend/services/scheduler/task_runner.py` (AC: 4)
  - [ ] Subtask 4.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 4.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 4.3: 替换所有 `os.getenv()` → `settings` 对应字段
- [ ] Task 5: 迁移 `backend/services/annotation_workflow.py` (AC: 5)
  - [ ] Subtask 5.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 5.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 5.3: 替换 `os.getenv('USER_DATA_PATH')` → `settings.user_data_dir`
- [ ] Task 6: 迁移 `backend/services/refine_service.py` (AC: 6)
  - [ ] Subtask 6.1: 移除 `load_dotenv()` 导入和调用
  - [ ] Subtask 6.2: 添加 `from backend.core.config import settings`
  - [ ] Subtask 6.3: 替换 `os.getenv('USER_DATA_PATH')` → `settings.user_data_dir`
- [ ] Task 7: 验证所有模块正常工作 (AC: 7)
  - [ ] Subtask 7.1: 启动应用验证无导入错误

## Current Configuration Usage Per File

### config_service.py
```python
# 第5行
from dotenv import load_dotenv
# 第8行
load_dotenv()
# 第11行
USER_DATA_PATH = os.getenv('USER_DATA_PATH', 'user_data')
```

### file_handler.py
```python
# 第8行
from dotenv import load_dotenv
# 第10行
load_dotenv()
# 第21行
TEMP_DIR = Path(os.getenv('TEMP_UPLOAD_PATH', 'temp_uploads'))
```

### task_service.py
```python
# 第8行
from dotenv import load_dotenv
# 第13行
load_dotenv()
# 第15行
USER_DATA_DIR = Path(os.getenv('USER_DATA_PATH', 'user_data'))
# 第16行
TEMP_DIR = Path(os.getenv('TEMP_UPLOAD_PATH', 'temp_uploads'))
```

### task_runner.py
```python
# 第9行
from dotenv import load_dotenv
# 第11行
load_dotenv()
# 第16行
value = os.getenv(key)  # 遍历环境变量
```

### annotation_workflow.py
```python
# 第6行
from dotenv import load_dotenv
# 第9行
load_dotenv()
# 第12行
_USER_DATA_PATH = os.getenv('USER_DATA_PATH', '')
```

### refine_service.py
```python
# 第5行
from dotenv import load_dotenv
# 第8行
load_dotenv()
# 第11行
_USER_DATA_PATH = os.getenv('USER_DATA_PATH', '')
```

## Implementation Notes

**统一迁移模式:**
```python
# 移除
from dotenv import load_dotenv
load_dotenv()

# 添加
from backend.core.config import settings

# 替换
# os.getenv('USER_DATA_PATH', 'user_data') → settings.user_data_dir
# os.getenv('TEMP_UPLOAD_PATH', 'temp_uploads') → settings.temp_upload_path
```

**注意:** `task_runner.py` 中使用 `os.getenv(key)` 遍历环境变量的模式，需要替换为直接访问 `settings` 属性。

## Dev Notes

### 依赖

- Story 10.1 必须先完成
- Story 10.2 可并行进行

### 测试方法

```python
# 验证所有模块导入成功
from backend.services.config_service import config_service
from backend.services.file_handler import upload_file
from backend.services.task_service import task_service
from backend.services.scheduler.task_runner import TaskRunner
from backend.services.annotation_workflow import AnnotationWorkflow
from backend.services.refine_service import RefineService
print("All services imported successfully")
```

### Project Structure Notes

```
backend/
├── core/
│   ├── __init__.py
│   └── config.py        # 统一配置 (Story 10.1)
├── services/
│   ├── config_service.py       # ← 本 Story: 迁移
│   ├── file_handler.py         # ← 本 Story: 迁移
│   ├── task_service.py         # ← 本 Story: 迁移
│   ├── scheduler/
│   │   └── task_runner.py      # ← 本 Story: 迁移
│   ├── annotation_workflow.py  # ← 本 Story: 迁移
│   └── refine_service.py       # ← 本 Story: 迁移
└── main.py                     # Story 10.2
```

### References

- Story 10.1: `_bmad-output/implementation-artifacts/stories/story-10.1.md`
- Story 10.2: `_bmad-output/implementation-artifacts/stories/story-10.2.md`
- Architecture ADR: `_bmad-output/planning-artifacts/architecture.md` 第8.4节

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

### File List

- `backend/services/config_service.py` (修改)
- `backend/services/file_handler.py` (修改)
- `backend/services/task_service.py` (修改)
- `backend/services/scheduler/task_runner.py` (修改)
- `backend/services/annotation_workflow.py` (修改)
- `backend/services/refine_service.py` (修改)
