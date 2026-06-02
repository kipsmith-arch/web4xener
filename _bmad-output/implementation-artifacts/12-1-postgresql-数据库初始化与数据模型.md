# Story 12.1: PostgreSQL 数据库初始化与数据模型

Status: done

## Story

As a 系统管理员,
I want 系统启动时自动初始化 PostgreSQL 数据库并创建 users/tasks/verification_codes 表,
So that 用户系统和任务元数据有持久化的关系型存储。

## Acceptance Criteria

1. **Given** 系统启动且 `.env` 中 DATABASE_URL 配置正确
   **When** 应用启动事件触发
   **Then** SQLAlchemy `create_all` 创建 users、verification_codes、tasks 表（如不存在）
   **And** 数据库连接池初始化（pool_size=10, max_overflow=20）

2. **Given** Redis URL 配置正确
   **When** 系统启动
   **Then** Redis 异步客户端初始化（socket_timeout=1s, socket_connect_timeout=1s）

3. **Given** `user_data/` 目录中存在现有任务的 `data_info.yaml` 文件
   **When** 系统启动
   **Then** 迁移脚本扫描所有现有任务，将其插入 PostgreSQL `tasks` 表（user_id=NULL, visibility='public'）
   **And** 迁移脚本为幂等操作——重复执行不产生重复数据

4. **Given** 数据库连接失败
   **When** 系统启动
   **Then** 记录错误日志并退出（`sys.exit(1)`）

## Tasks / Subtasks

- [x] Task 1: 扩展配置模块 (AC: #1, #2)
  - [x] 1.1 在 `backend/core/config.py` Settings 类中新增数据库/Redis/认证/邮件配置字段（13个新字段）
  - [x] 1.2 在 `.env` 和 `.env.example` 中追加对应的环境变量模板

- [x] Task 2: 创建数据库核心模块 (AC: #1, #2, #4)
  - [x] 2.1 创建 `backend/core/database.py`：AsyncEngine + AsyncSessionLocal + redis_client + get_db
  - [x] 2.2 实现数据库连接失败时的 `sys.exit(1)` 逻辑

- [x] Task 3: 创建 SQLAlchemy ORM 模型 (AC: #1)
  - [x] 3.1 创建 `backend/models/user.py` — User 模型（id, email, is_admin, created_at, last_login_at）
  - [x] 3.2 创建 `backend/models/verification_code.py` — VerificationCode 模型（id, email, code, created_at, expires_at, used）
  - [x] 3.3 将现有 `backend/models/task.py` 中的 Pydantic schemas 迁移到新建的 `backend/models/task_schemas.py`
  - [x] 3.4 在 `backend/models/task.py` 中创建 SQLAlchemy Task ORM 模型（id, label, user_id, visibility, organ, model_species, cluster_key, status, error_msg, submit_time, outdir, non_model_fasta, non_model_h5ad）
  - [x] 3.5 更新所有导入引用：`task_service.py`, `tasks.py` route, `test_task_service.py` 中将 `from backend.models.task import TaskSubmitRequest, TaskInfo` 改为 `from backend.models.task_schemas import ...`

- [x] Task 4: YAML 迁移脚本 (AC: #3)
  - [x] 4.1 在 `backend/core/database.py` 或独立迁移模块中实现 `migrate_yaml_tasks_to_db()` 函数
  - [x] 4.2 扫描 `user_data/` 下所有 `data_info.yaml`，提取字段并 INSERT 到 tasks 表（user_id=NULL, visibility='public'）
  - [x] 4.3 以 label 作为唯一键实现幂等（ON CONFLICT DO NOTHING 或 SELECT 检查）
  - [x] 4.4 记录迁移日志（成功/跳过/失败数量）

- [x] Task 5: 集成启动事件 (AC: #1, #2, #3, #4)
  - [x] 5.1 在 `backend/main.py` lifespan 中：初始化 DB 连接池 → create_all → Redis 连接 → 执行 YAML 迁移
  - [x] 5.2 确保初始化顺序：Config → Database → Redis → Migration
  - [x] 5.3 在 shutdown 阶段关闭 DB 连接池和 Redis 连接

- [x] Task 6: 添加 Python 依赖 (AC: #1, #2)
  - [x] 6.1 在 `backend/requirements.txt` 中添加：sqlalchemy[asyncio], asyncpg, redis[hiredis], pyjwt, bcrypt, aiosmtplib

## Dev Notes

### Architecture Compliance

**必须严格遵循 `architecture.md` 第 13 章的所有实施模式。关键约束：**

1. **Python 导入**：使用完整项目相对导入 `from backend.models.user import User`，禁止 `..` 相对导入
2. **模型分离**：`*_schemas.py` = Pydantic，`*.py` = SQLAlchemy ORM
3. **数据库命名**：表名复数 snake_case（users, verification_codes, tasks），列名 snake_case，主键 id，外键 {table}_id
4. **配置单一入口**：所有配置通过 `from backend.core.config import settings` 访问，禁止独立 `load_dotenv()`
5. **后台任务**：数据库会话直接从 `AsyncSessionLocal()` 获取，不使用 FastAPI Depends
6. **服务单例模式**：顶层 `class XService`，底层 `x_service = XService()`

### Existing Codebase Context（关键——避免破坏现有功能）

**现有文件状态（story 开始前）：**

| 文件 | 当前内容 | story 后 |
|------|---------|----------|
| `backend/models/task.py` | Pydantic schemas（TaskSubmitRequest, TaskSubmitResponse, TaskInfo） | SQLAlchemy ORM Task 模型 |
| `backend/models/task_schemas.py` | 不存在 | Pydantic schemas（从 task.py 迁移） |
| `backend/core/config.py` | Settings 类含 14 个字段 | 新增 13 个字段（database/redis/auth/email） |
| `backend/core/database.py` | 不存在 | AsyncEngine + Redis 客户端 + get_db |
| `backend/models/user.py` | 不存在 | SQLAlchemy User 模型 |
| `backend/models/verification_code.py` | 不存在 | SQLAlchemy VerificationCode 模型 |
| `backend/main.py` | lifespan 含 Xener 初始化 + task_runner | 新增 DB/Redis 初始化 + 迁移 |
| `backend/requirements.txt` | 9 个依赖 | 新增 6 个依赖 |

**导入引用需更新（Task 3.5）：**
- `backend/services/task_service.py:8` → `from backend.models.task_schemas import TaskSubmitRequest, TaskInfo`
- `backend/api/routes/tasks.py:8` → `from backend.models.task_schemas import TaskSubmitRequest, TaskSubmitResponse`
- `backend/tests/test_task_service.py:12` → `from backend.models.task_schemas import TaskSubmitRequest, TaskInfo`

### Technical Specifications

#### 1. Config 扩展 (`backend/core/config.py`)

在现有 `Settings` 类中新增以下字段：

```python
# 数据库
database_url: str = ""           # postgresql+asyncpg://user:pass@host:5432/xener
redis_url: str = ""              # redis://host:6379/0

# 认证
jwt_secret: str = ""
jwt_expiration_days: int = 7

# 管理员
admin_emails: str = ""           # 逗号分隔
admin_password_hash: str = ""    # bcrypt hash

# 邮件
smtp_host: str = ""
smtp_port: int = 587
smtp_user: str = ""
smtp_password: str = ""
email_from: str = ""

# Redis 配置
redis_socket_timeout: int = 1
redis_socket_connect_timeout: int = 1
```

#### 2. Database 模块 (`backend/core/database.py`)

```python
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
import redis.asyncio as redis

class Base(DeclarativeBase):
    pass

engine = create_async_engine(
    settings.database_url,
    pool_size=10,
    max_overflow=20,
)

AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

redis_client = redis.Redis.from_url(
    settings.redis_url,
    socket_timeout=settings.redis_socket_timeout,
    socket_connect_timeout=settings.redis_socket_connect_timeout,
    retry_on_timeout=False,
)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
```

**连接失败处理：** create_async_engine 在首次查询时才真正连接。在 lifespan 中执行一个简单查询（如 `SELECT 1`）来验证连接，失败则 `sys.exit(1)`。

#### 3. SQLAlchemy ORM 模型

**User (`backend/models/user.py`)：**
```python
from sqlalchemy import Column, Integer, String, Boolean, DateTime, func

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
    last_login_at = Column(DateTime, nullable=True)
```

**VerificationCode (`backend/models/verification_code.py`)：**
```python
from sqlalchemy import Column, Integer, String, Boolean, DateTime, func

class VerificationCode(Base):
    __tablename__ = "verification_codes"
    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String(255), nullable=False, index=True)
    code = Column(String(6), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False)
```

**Task — SQLAlchemy ORM (`backend/models/task.py`，覆盖现有文件）：**
```python
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, func

class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, autoincrement=True)
    label = Column(String(255), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    visibility = Column(String(10), default="public")  # CHECK constraint via DB
    organ = Column(String(255), nullable=True)
    model_species = Column(Text, nullable=True)  # JSON array string
    cluster_key = Column(String(255), default="leiden")
    status = Column(String(50), default="queued", index=True)
    error_msg = Column(Text, default="")
    submit_time = Column(DateTime, server_default=func.now(), index=True)
    outdir = Column(String(500), nullable=True)
    non_model_fasta = Column(String(500), nullable=True)
    non_model_h5ad = Column(String(500), nullable=True)
```

**重要：model_species 存储为 JSON 字符串**（`json.dumps(list)` 写入，`json.loads(str)` 读取）。在 Task 模型上提供 property 方法做转换。

**重要：所有 ORM 模型必须 import Base from `backend.core.database`**，确保 `create_all` 能发现它们。在 `backend/core/database.py` 中（或在 `backend/models/__init__.py` 中）import 所有模型，使 Base.metadata 包含所有表。

#### 4. YAML 迁移脚本

```python
async def migrate_yaml_tasks_to_db():
    """幂等：扫描 user_data/ 下所有 data_info.yaml，插入 PostgreSQL"""
    user_data = settings.get_user_data_dir()
    scanned = 0
    inserted = 0
    skipped = 0

    for yaml_path in user_data.glob("*/data_info.yaml"):
        scanned += 1
        with open(yaml_path) as f:
            config = yaml.safe_load(f)

        label = yaml_path.parent.name
        # 幂等检查
        async with AsyncSessionLocal() as db:
            existing = await db.execute(select(Task).where(Task.label == label))
            if existing.scalar_one_or_none():
                skipped += 1
                continue

            task = Task(
                label=label,
                user_id=None,
                visibility="public",
                organ=config.get("organ"),
                model_species=json.dumps(config.get("model_species", [])),
                cluster_key=config.get("cluster_key", "leiden"),
                status=config.get("status", "queued"),
                error_msg=config.get("error_msg", ""),
                outdir=config.get("outdir"),
                non_model_fasta=config.get("non_model_fasta"),
                non_model_h5ad=config.get("non_model_h5ad"),
            )
            db.add(task)
            await db.commit()
            inserted += 1

    logger.info(f"YAML migration: scanned={scanned}, inserted={inserted}, skipped={skipped}")
```

#### 5. main.py Lifespan 集成

在现有 lifespan 中，Xener 引擎初始化之前插入数据库初始化：

```python
# 1. 初始化数据库
if not settings.database_url:
    logger.error("DATABASE_URL not configured, exiting")
    sys.exit(1)

# 验证数据库连接
try:
    async with engine.begin() as conn:
        await conn.execute(text("SELECT 1"))
except Exception as e:
    logger.error(f"Database connection failed: {e}")
    sys.exit(1)

# 创建表
from backend.core.database import Base
from backend.models.user import User
from backend.models.verification_code import VerificationCode
from backend.models.task import Task
async with engine.begin() as conn:
    await conn.run_sync(Base.metadata.create_all)

# 2. 初始化 Redis
try:
    await redis_client.ping()
except Exception as e:
    logger.error(f"Redis connection failed: {e}")
    sys.exit(1)

# 3. 执行 YAML 迁移
await migrate_yaml_tasks_to_db()
```

Shutdown 阶段：
```python
await engine.dispose()
await redis_client.close()
```

### File Structure Requirements

```
backend/
  core/
    config.py              # [改] 新增 13 个配置字段
    database.py            # ★ 新增 — AsyncEngine, AsyncSessionLocal, redis_client, get_db, Base, migrate_yaml_tasks_to_db
  models/
    __init__.py            # [改] 可选 — import 所有模型以确保 create_all 发现
    task.py                # [改] 从 Pydantic schemas 变为 SQLAlchemy Task ORM
    task_schemas.py        # ★ 新增 — 从 task.py 迁移的 Pydantic schemas（TaskSubmitRequest, TaskSubmitResponse, TaskInfo）
    user.py                # ★ 新增 — SQLAlchemy User
    verification_code.py   # ★ 新增 — SQLAlchemy VerificationCode
  main.py                  # [改] lifespan 新增 DB/Redis 初始化 + 迁移脚本调用
  services/
    task_service.py        # [改] 更新 import 路径
  api/routes/
    tasks.py               # [改] 更新 import 路径
  tests/
    test_task_service.py   # [改] 更新 import 路径
requirements.txt           # [改] 新增 6 个依赖

.env                       # [改] 追加 database/redis/auth/email 配置
.env.example               # [改] 同步更新
```

### Testing Requirements

- **数据库初始化测试**：验证 create_all 正确创建三张表，索引存在
- **配置测试**：验证新增配置字段默认值和环境变量加载
- **迁移脚本测试**：使用临时目录模拟 YAML 文件，验证幂等性（重复执行不产生重复数据）
- **连接失败测试**：验证 DATABASE_URL 无效时 sys.exit(1)
- **Import 测试**：验证所有模块导入路径更新后无 ImportError

测试文件：`backend/tests/test_database.py`（新增）

### .env 新增配置

```bash
# --- 用户系统：数据库 ---
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/xener
REDIS_URL=redis://localhost:6379/0

# --- 用户系统：认证 ---
JWT_SECRET=
JWT_EXPIRATION_DAYS=7
ADMIN_EMAILS=
ADMIN_PASSWORD_HASH=

# --- 用户系统：邮件 ---
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=
```

### Python 依赖新增

```
sqlalchemy[asyncio]>=2.0
asyncpg>=0.29
redis[hiredis]>=5.0
pyjwt>=2.8
bcrypt>=4.1
aiosmtplib>=3.0
```

### References

- [Source: _bmad-output/planning-artifacts/architecture.md §12.2] — PostgreSQL 数据模型 DDL
- [Source: _bmad-output/planning-artifacts/architecture.md §12.7] — 配置扩展字段定义
- [Source: _bmad-output/planning-artifacts/architecture.md §13.3] — 项目结构组织规范
- [Source: _bmad-output/planning-artifacts/architecture.md §13.7] — 数据库 + YAML 共存策略
- [Source: _bmad-output/planning-artifacts/architecture.md §14.1] — 文件映射（12.1 行）
- [Source: _bmad-output/planning-artifacts/epics.md §Story 12.1] — 验收标准和技术要求
- [Source: _bmad-output/planning-artifacts/prd.md §3.1.8] — 用户系统模块功能需求

## Dev Agent Record

### Agent Model Used

Claude Opus 4.7

### Completion Notes List

- Task 1: `config.py` 新增 13 个配置字段（database/redis/auth/email），`.env` 和 `.env.example` 同步更新
- Task 2: `database.py` 创建完成 — AsyncEngine(pool_size=10, max_overflow=20) + AsyncSessionLocal + redis_client(socket_timeout=1s) + get_db + Base
- Task 3: 3 个 SQLAlchemy ORM 模型创建完成（User, VerificationCode, Task）；Pydantic schemas 从 task.py 迁移到 task_schemas.py；3 处 import 更新（task_service.py, tasks.py route, test_task_service.py）
- Task 4: `migrate_yaml_tasks_to_db()` 幂等迁移函数实现 — 扫描 user_data/ → 按 label 去重 → INSERT 到 PostgreSQL
- Task 5: main.py lifespan 集成 — 启动时 Config → DB → Redis → Migration（在 Xener 引擎初始化之前）；shutdown 时关闭 Redis + DB
- Task 6: 6 个新依赖安装（sqlalchemy[asyncio], asyncpg, redis[hiredis], pyjwt, bcrypt, aiosmtplib）+ pyyaml；25 个新测试全部通过；无回归

### File List

**新增:**
- `backend/core/database.py` — AsyncEngine + Redis 客户端 + Base + get_db + init/close + migrate_yaml_tasks_to_db
- `backend/models/user.py` — SQLAlchemy User ORM
- `backend/models/verification_code.py` — SQLAlchemy VerificationCode ORM
- `backend/models/task_schemas.py` — Pydantic schemas（TaskSubmitRequest, TaskSubmitResponse, TaskInfo）
- `backend/tests/test_database.py` — 25 tests: model validation, config extension, DB module imports, YAML migration

**修改:**
- `backend/core/config.py` — 新增 13 个配置字段
- `backend/models/task.py` — 从 Pydantic schemas 重写为 SQLAlchemy Task ORM（含 model_species JSON property）
- `backend/main.py` — lifespan 新增 DB/Redis 初始化和关闭
- `backend/api/routes/tasks.py` — import 路径更新
- `backend/services/task_service.py` — import 路径更新
- `backend/tests/test_task_service.py` — import 路径更新
- `backend/requirements.txt` — 新增 7 个依赖
- `.env` — 新增 database/redis/auth/email 配置
- `.env.example` — 新增 database/redis/auth/email 配置模板

### Review Findings (2026-05-12)

- [x] [Review][Decision] Redis连接失败是否应杀死服务器 — 已决策：改为降级运行。JWT为无状态验证，Redis非认证链路必要组件，仅用于后续验证码存储。
- [x] [Review][Patch] 模块级engine/Redis创建在空URL时崩溃，init_db()验证成为死代码 [backend/core/database.py:24,41]
- [x] [Review][Patch] 迁移脚本每任务独立session + 同步I/O阻塞事件循环 [backend/core/database.py:150-177]
- [x] [Review][Patch] model_species setter将空列表`[]`存为NULL [backend/models/task.py:38]
- [x] [Review][Patch] close_db() docstring错误声称关闭Redis [backend/core/database.py:115]
- [x] [Review][Patch] JWT secret默认空字符串 [backend/core/config.py:68]
- [x] [Review][Patch] init_redis()在ping失败时sys.exit(1)，应降级运行 [backend/core/database.py:109-111]
- [x] [Review][Defer] admin_emails存为原始字符串 — deferred, Phase 2+
- [x] [Review][Defer] admin_password_hash在配置中明文 — deferred, Phase 2+
- [x] [Review][Defer] 新任务只写YAML不同步PostgreSQL — deferred, Story 12-adapt-taskinfo
- [x] [Review][Defer] User模型无password_hash字段 — deferred, 按spec设计Phase 1仅管理员
- [x] [Review][Defer] .env.example缺少尾部换行 — deferred, pre-existing
