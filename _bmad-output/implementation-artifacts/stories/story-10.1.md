# Story 10.1: 创建集中配置模块

Status: done

## Story

As a 开发人员,
I want 创建 `backend/core/config.py` 配置模块,
so that 所有环境变量有统一的入口。

## Background Context

**问题背景:**
现有架构中，各模块独立调用 `load_dotenv()`:
- `backend/main.py` - 有 `load_dotenv()` 和 `Settings` 类
- `backend/services/config_service.py` - 有 `load_dotenv()`
- `backend/services/file_handler.py` - 有 `load_dotenv()`
- `backend/services/task_service.py` - 有 `load_dotenv()`
- `backend/services/scheduler/task_runner.py` - 有 `load_dotenv()`
- `backend/services/annotation_workflow.py` - 有 `load_dotenv()`
- `backend/services/refine_service.py` - 有 `load_dotenv()`

这导致: 重复加载、无统一校验、难以测试、无类型安全。

**解决方案:**
创建 `backend/core/config.py` 作为配置唯一入口，将 `Settings` 类和全局 `settings` 实例从 `main.py` 迁移到此模块。

## Acceptance Criteria

1. [AC1] `backend/core/config.py` 文件存在
2. [AC2] 模块顶部调用 `load_dotenv()` 一次
3. [AC3] `Settings` 类使用 `pydantic_settings.BaseSettings`
4. [AC4] 包含所有环境变量字段 (见下方配置字段)
5. [AC5] 导出全局 `settings` 实例
6. [AC6] `.env` 文件中的变量能正确映射到 `Settings` 字段

## Tasks / Subtasks

- [ ] Task 1: 创建 `backend/core/config.py` (AC: 1, 2, 3, 4, 5)
  - [ ] Subtask 1.1: 创建 `backend/core/` 目录
  - [ ] Subtask 1.2: 实现 `Settings` 类，包含所有配置字段
  - [ ] Subtask 1.3: 创建 `__init__.py` 导出 `settings`
- [ ] Task 2: 验证配置加载正确 (AC: 6)
  - [ ] Subtask 2.1: 测试 `from backend.core.config import settings` 能否成功导入
  - [ ] Subtask 2.2: 验证 `.env` 中的值能正确映射

## Configuration Fields

`Settings` 类必须包含以下字段，字段名使用 Pydantic 蛇形命名惯例:

```python
class Settings(BaseSettings):
    # 后端服务配置
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    allowed_origins: str = "*"

    # 路径配置 (Path 对象)
    user_data_dir: Path = Path("user_data")
    temp_upload_path: Path = Path("temp_uploads")
    frontend_dist_dir: Path = Path("./frontend/dist")

    # 任务配置
    max_queue_len: int = 10
    max_time_limits: int = 1800
    max_file_size: int = 1073741824

    # Xener 配置
    default_cluster_key: str = "leiden"
    xener_config: Optional[Path] = None

    class Config:
        env_file = ".env"
        case_sensitive = False  # 重要: .env 大小写不敏感
```

**重要:** `case_sensitive = False` 因为 `.env` 文件通常使用大写 (如 `USER_DATA_DIR`)，而 Pydantic 蛇形字段名为 `user_data_dir`。

## Implementation Notes

**创建文件:** `backend/core/config.py`

```python
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

load_dotenv()  # 仅在此处调用一次

class Settings(BaseSettings):
    """系统配置 - 统一入口"""

    # 后端服务配置
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    allowed_origins: str = "*"

    # 路径配置 (Path 对象)
    user_data_dir: Path = Path("user_data")
    temp_upload_path: Path = Path("temp_uploads")
    frontend_dist_dir: Path = Path("./frontend/dist")

    # 任务配置
    max_queue_len: int = 10
    max_time_limits: int = 1800
    max_file_size: int = 1073741824

    # Xener 配置
    default_cluster_key: str = "leiden"
    xener_config: Optional[Path] = None

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
```

**创建文件:** `backend/core/__init__.py`

```python
from backend.core.config import settings

__all__ = ["settings"]
```

## Dev Notes

### 迁移自 main.py 的配置

当前 `backend/main.py` 中已有类似 `Settings` 类，需要:
1. 将其迁移到 `backend/core/config.py`
2. 保持字段名兼容 `.env` 文件 (大写)
3. Pydantic 自动将 `USER_DATA_DIR` 映射到 `user_data_dir` (需要 `case_sensitive = False`)

### .env 文件字段名参考

```bash
# 当前 .env 文件中的字段:
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
ALLOWED_ORIGINS=http://localhost:8000,http://localhost:5173
FRONTEND_DIST_DIR=./frontend/frontend_dist
USER_DATA_DIR=./user_data
TEMP_UPLOAD_PATH=./temp_uploads
MAX_FILE_SIZE=1073741824
MAX_QUEUE_LEN=10
MAX_TIME_LIMITS=1800
DEFAULT_CLUSTER_KEY=leiden
XENER_CONFIG=
```

### 依赖

- `pydantic>=2.0` (已有)
- `pydantic-settings>=2.0` (已有 `pydantic_settings` 导入)

### 测试方法

```python
# 验证配置导入成功
from backend.core.config import settings
print(settings.user_data_dir)  # 应输出 Path 对象
print(settings.max_queue_len)  # 应输出 int
```

### Project Structure Notes

新文件位置: `backend/core/config.py`

```
backend/
├── core/
│   ├── __init__.py      # 导出 settings
│   └── config.py        # 🆕 Settings 类和 settings 实例
├── main.py              # 将迁移使用 backend.core.config.settings
└── ...
```

### References

- Architecture ADR: `_bmad-output/planning-artifacts/architecture.md` 第8章
- Epic 10: `_bmad-output/planning-artifacts/epics.md` Epic 10 Story 10.1
- 现有 Settings 类: `backend/main.py` 第25-46行

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

### File List

- `backend/core/config.py` (新建)
- `backend/core/__init__.py` (新建)
