# Story 10.2: 迁移 main.py 使用集中配置

Status: done

## Story

As a 开发人员,
I want 迁移 `backend/main.py` 使用集中配置,
so that 消除该文件的独立 `load_dotenv()` 调用。

## Background Context

**前置条件:**
- Story 10.1 已完成
- `backend/core/config.py` 已创建并包含 `Settings` 类和 `settings` 实例

**目标:**
`backend/main.py` 当前有:
- `load_dotenv()` 调用 (第22行)
- 本地 `Settings` 类 (第25-43行)
- 本地 `settings` 实例 (第46行)

需要移除这些，改为从 `backend.core.config` 导入 `settings`。

## Acceptance Criteria

1. [AC1] `backend/main.py` 移除 `from dotenv import load_dotenv`
2. [AC2] `backend/main.py` 移除 `load_dotenv()` 调用
3. [AC3] `backend/main.py` 移除本地 `Settings` 类定义
4. [AC4] `backend/main.py` 添加 `from backend.core.config import settings`
5. [AC5] 所有 `settings.字段名` 能正确访问配置 (HOST, PORT, 等)
6. [AC6] `ALLOWED_ORIGINS` 列表解析保持正常工作

## Tasks / Subtasks

- [ ] Task 1: 修改导入语句 (AC: 1, 2, 3, 4)
  - [ ] Subtask 1.1: 移除 `from dotenv import load_dotenv`
  - [ ] Subtask 1.2: 移除本地 `Settings` 类
  - [ ] Subtask 1.3: 添加 `from backend.core.config import settings`
  - [ ] Subtask 1.4: 移除本地 `settings = Settings()` 实例化
- [ ] Task 2: 更新配置访问方式 (AC: 5, 6)
  - [ ] Subtask 2.1: 替换 `settings.HOST` → `settings.backend_host`
  - [ ] Subtask 2.2: 替换 `settings.PORT` → `settings.backend_port`
  - [ ] Subtask 2.3: 替换 `settings.FRONTEND_DIST_DIR` → `settings.frontend_dist_dir`
  - [ ] Subtask 2.4: 替换 `settings.USER_DATA_DIR` → `settings.user_data_dir`
  - [ ] Subtask 2.5: 替换 `settings.TEMP_UPLOAD_PATH` → `settings.temp_upload_path`
  - [ ] Subtask 2.6: 替换 `settings.MAX_FILE_SIZE` → `settings.max_file_size`
  - [ ] Subtask 2.7: 替换 `settings.MAX_QUEUE_LEN` → `settings.max_queue_len`
  - [ ] Subtask 2.8: 替换 `settings.MAX_TIME_LIMITS` → `settings.max_time_limits`
  - [ ] Subtask 2.9: 替换 `settings.DEFAULT_CLUSTER_KEY` → `settings.default_cluster_key`
  - [ ] Subtask 2.10: 替换 `settings.ALLOWED_ORIGINS` → `settings.allowed_origins`
- [ ] Task 3: 验证功能正常 (AC: 5, 6)
  - [ ] Subtask 3.1: 启动应用验证无导入错误
  - [ ] Subtask 3.2: 验证 CORS 配置正确

## Current main.py Configuration Usage

当前 `backend/main.py` 中配置使用方式:

```python
# 第8-9行: 导入
from dotenv import load_dotenv
from pydantic_settings import BaseSettings
from pydantic import Field

# 第22行: load_dotenv()
load_dotenv()

# 第25-43行: 本地 Settings 类
class Settings(BaseSettings):
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    FRONTEND_DIST_DIR: str = ""
    USER_DATA_DIR: str = ""
    TEMP_UPLOAD_PATH: str = ""
    MAX_FILE_SIZE: int = 1073741824
    MAX_QUEUE_LEN: int = 10
    MAX_TIME_LIMITS: int = 1800
    DEFAULT_CLUSTER_KEY: str = "leiden"
    XENER_CONFIG: str = ""
    class Config:
        env_file = ".env"
        extra = "allow"

# 第46行: 实例化
settings = Settings()

# 第54-61行: 局部变量赋值
USER_DATA_DIR = Path(settings.USER_DATA_DIR)
FRONTEND_DIST_DIR = Path(settings.FRONTEND_DIST_DIR)
BACKEND_HOST = settings.BACKEND_HOST
BACKEND_PORT = settings.BACKEND_PORT
MAX_QUEUE_LEN = settings.MAX_QUEUE_LEN
MAX_TIME_LIMITS = settings.MAX_TIME_LIMITS
DEFAULT_CLUSTER_KEY = settings.DEFAULT_CLUSTER_KEY
MAX_FILE_SIZE = settings.MAX_FILE_SIZE

# 第94行: ALLOWED_ORIGINS 解析
ALLOWED_ORIGINS = [origin.strip() for origin in settings.ALLOWED_ORIGINS.split(",") if origin.strip()]
```

## Implementation Notes

**迁移后的导入:**
```python
from backend.core.config import settings
```

**迁移后的 ALLOWED_ORIGINS:**
```python
ALLOWED_ORIGINS = [origin.strip() for origin in settings.allowed_origins.split(",") if origin.strip()]
```

**重要:** 由于 `settings` 是 `backend.core.config` 中定义的实例，访问字段时使用蛇形命名 (Python 风格)，而不是 `.env` 文件中的大写命名。

## Dev Notes

### 依赖

- Story 10.1 必须先完成
- `backend/core/config.py` 必须已创建

### 测试方法

```python
# 验证导入成功
from backend.main import app, settings
print(settings.backend_host)  # 应输出 "0.0.0.0"
print(settings.max_queue_len)  # 应输出 10
```

### Project Structure Notes

```
backend/
├── core/
│   ├── __init__.py      # from backend.core.config import settings
│   └── config.py        # Settings 类和 settings 实例 (Story 10.1)
├── main.py              # ← 本 Story: 迁移使用 settings
└── ...
```

### References

- Story 10.1: `_bmad-output/implementation-artifacts/stories/story-10.1.md`
- Architecture ADR: `_bmad-output/planning-artifacts/architecture.md` 第8.4节
- 当前 main.py: `backend/main.py`

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

### File List

- `backend/main.py` (修改)
