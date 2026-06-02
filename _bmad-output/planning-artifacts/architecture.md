---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
lastStep: 8
status: 'complete'
completedAt: '2026-05-12'
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
  - name: prd.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\prd.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
workflowType: 'architecture'
project_name: web4xener
user_name: Kip
date: '2026-04-13'
---

# Architecture Decision Document - Xener生信算法Web应用

_本文档通过逐步发现过程协作构建。当我们一起完成每个架构决策时，各部分将被追加到本文档中。_

---

## 1. 项目概述

基于PRD和UX设计规范，本项目是为Xener生物信息学算法创建一个Web应用平台。Xener是用于植物单细胞转录组数据分析的工具，主要功能是细胞类型注释和细分。

**核心功能**:
- 环境启动：Web应用启动时初始化Xener算法环境
- 注释流程：完整的多步骤细胞注释流程
- 细分流程：对特定细胞簇进行进一步细分分析

**部署环境**: Linux服务器 (非Windows)

---

## 2. 项目上下文分析

### 2.1 需求概述

**功能需求 (FRs):**

| 类别 | 核心功能 | 架构影响 |
|------|---------|---------|
| 环境初始化 | Xener算法启动时加载，常驻内存 | 需要全局状态管理/单例模式 |
| 任务提交 | 文件上传、参数配置、工作区创建 | 文件处理服务、配置生成器 |
| 队列管理 | FIFO队列、容量限制、状态跟踪 | 任务调度器、状态机管理 |
| 注释流程 | 7个步骤的多阶段处理 | 工作流引擎、步骤状态持久化 |
| 细分流程 | 簇选择、细胞类型细分 | 条件触发的工作流 |
| 结果展示 | UMAP可视化、权重表格、关系图 | 数据可视化服务、文件服务 |

**非功能需求 (NFRs):**

- **性能**: 页面加载<3秒，单任务并发限制，任务超时30分钟
- **可靠性**: 错误友好提示、h5ad文件校验、内存管理
- **可用性**: 弹窗无需滚动、操作反馈即时
- **安全**: 工作区隔离、路径不暴露

### 2.2 规模与复杂度

| 指标 | 评估 |
|------|------|
| 项目复杂度 | 中等 (Medium) |
| 主要技术领域 | Web后端 + 生物信息学算法集成 |
| 预估架构组件数 | 8-12个核心模块 |
| 实时性要求 | 中等 (任务状态轮询) |
| 数据复杂度 | 高 (大文件处理 + 科学计算) |

### 2.3 技术约束与依赖

1. **Xener算法依赖**: 需要Python环境，算法对象常驻内存
2. **文件处理**: 支持h5ad/fasta格式，最大1024MB
3. **计算密集**: 单细胞数据分析涉及PCA、UMAP、BLAST等计算
4. **部署环境**: Linux服务器 (Ubuntu/CentOS)

### 2.4 跨领域关注点

- **任务调度**: 需要可靠的队列管理，支持任务中断/恢复
- **状态持久化**: 使用YAML文件记录任务状态，需支持崩溃恢复
- **内存管理**: 大文件处理后需及时释放内存
- **错误处理**: 需要区分业务错误(文件格式)和系统错误(算法异常)

---

## 3. 架构决策记录 (ADR)

### 3.1 技术选型决策

**选型依据**: 基于项目特点(长任务执行、算法集成、Linux部署)和用户技术偏好

| 技术领域 | 选择方案 | 理由 |
|---------|---------|------|
| 后端框架 | **FastAPI** | 异步优先、高性能、自动API文档、与Python原生集成良好 |
| 前端框架 | **Vue.js** | 轻量、高性能、与FastAPI配合良好 |
| 任务队列 | **自定义线程池** | 轻量实现、FIFO队列、满足单任务并发限制需求 |
| 服务器 | **Uvicorn** | ASGI服务器，FastAPI官方推荐 |
| 构建工具 | **Vite** | 现代前端构建工具，快速HMR |

### 3.2 技术栈汇总

```
┌─────────────────────────────────────────────┐
│              前端 (Vue.js + Vite)           │
├─────────────────────────────────────────────┤
│  - Vue 3 Composition API                   │
│  - Element Plus (UI组件库)                  │
│  - Axios (HTTP客户端)                       │
│  - Pinia (状态管理)                         │
│  - vue-router (页面路由)                    │
│  - D3.js (UMAP/Graph/Evidence可视化)        │
└────────────────────┬────────────────────────┘
                     │ REST API + WebSocket
┌────────────────────▼────────────────────────┐
│           后端 (FastAPI + Uvicorn)          │
├─────────────────────────────────────────────┤
│  - FastAPI (Web框架)                        │
│  - Pydantic (数据验证)                      │
│  - Python ThreadPoolExecutor (任务队列)     │
│  - PyYAML (配置文件)                         │
│  - FastAPI WebSocket (实时状态推送)          │
└────────────────────┬────────────────────────┘
                     │
┌────────────────────▼────────────────────────┐
│           算法引擎层                          │
├─────────────────────────────────────────────┤
│  - Xener (常驻内存单例)                      │
│  - Scanpy (单细胞分析)                       │
│  - BLAST+ (同源映射)                         │
└─────────────────────────────────────────────┘
```

---

## 4. 系统架构设计

### 4.1 整体架构

```
┌──────────────────────────────────────────────────────────────┐
│                        前端层 (Vue.js)                       │
│  ┌─────────────┐  ┌─────────────────────┐  ┌─────────────┐  │
│  │  主页面     │  │  结果展示页          │  │  管理员后台  │  │
│  │  /          │  │  /result/{taskId}   │  │  /admin     │  │
│  │ 三栏布局    │  │  D3可视化+悬浮窗    │  │  (预留)     │  │
│  └──────┬──────┘  └──────────┬──────────┘  └─────────────┘  │
└─────────┼────────────────┼────────────────────┼──────────────┘
          │                │                    │
          └────────────────┼────────────────────┘
                           │ HTTP/WebSocket
┌──────────────────────────▼───────────────────────────────────┐
│                      后端服务层 (FastAPI)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐   │
│  │ API路由     │  │ 文件服务    │  │  任务调度器         │   │
│  │ (/api/*)   │  │ (/upload)  │  │  (ThreadPoolExecutor)│  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘   │
└─────────┼────────────────┼────────────────────┼───────────────┘
          │                │                    │
┌─────────▼────────────────▼────────────────────▼───────────────┐
│                      算法引擎层                                │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │              Xener Algorithm (单例/全局)                 │ │
│  │  - init: 环境初始化                                      │ │
│  │  - annotate: 注释流程 (7步骤)                            │ │
│  │  - refine: 细分流程                                       │ │
│  └──────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
          │
┌─────────▼───────────────────────────────────────────────────┐
│                      存储层                                   │
│  ┌─────────────────┐  ┌─────────────────────────────────┐  │
│  │ USER_DATA/     │  │ .env (系统配置)                   │  │
│  │ [任务工作区]   │  │ XENER_CONFIG, MAX_QUEUE_LEN等    │  │
│  └─────────────────┘  └─────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────┘
```

### 4.2 核心模块设计

| 模块 | 职责 | 主要类/函数 |
|------|------|------------|
| `api/routes` | HTTP路由管理 | `tasks`, `files`, `config` |
| `services/scheduler` | 任务队列管理 | `TaskQueue`, `TaskRunner` |
| `services/workflow` | 工作流引擎 | `AnnotationWorkflow`, `RefineWorkflow` |
| `services/file_handler` | 文件上传/处理 | `upload_file`, `validate_file` |
| `services/websocket` | WebSocket实时推送 | `StatusPublisher` |
| `core/algorithm` | 算法封装 | `XenerWrapper` (单例) |
| `core/config` | 配置管理 | `load_config`, `save_task_config` |
| `frontend/components/result/UmapCanvas` | D3.js UMAP画布 | 2D散点图渲染 (取代Plotly) |
| `frontend/components/result/GeneCelltypeGraph` | 细胞类型关系图 | D3.js力导向图 |
| `frontend/components/result/EvidenceTable` | Evidence三列表格 | D3.js分层布局 |
| `frontend/components/common/AssemblyLine` | Lab装配线 | NPC+工位进度指示 |
| `frontend/components/common/ViewSwitcher` | 视图切换按钮 | 悬浮按钮组 |

### 4.3 任务状态机

```
┌──────────┐    提交     ┌──────────┐
│  queued  │ ─────────► │ running  │
└──────────┘            └────┬─────┘
      ▲                      │
      │              ┌───────┴───────┐
      │              │               │
      │     ┌────────▼────┐  ┌───────▼──────┐
      │     │   步骤执行   │  │  步骤执行    │
      │     │   成功       │  │   失败       │
      │     └──────┬──────┘  └───────┬──────┘
      │            │                 │
      │     ┌──────▼──────�    ┌──────▼──────┐
      │     │  running    │    │   failed    │
      │     │ (下一步骤)   │    └─────────────┘
      │     └──────┬──────┘
      │            │ 完成
      │     ┌──────▼──────┐
      └──── │  finished   │
             └─────────────┘
```

### 4.4 API设计

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/tasks` | GET | 获取任务列表 |
| `/api/tasks` | POST | 提交新任务 |
| `/api/tasks/{id}` | GET | 获取任务详情 |
| `/api/tasks/{id}` | DELETE | 删除任务 |
| `/api/tasks/{id}/status` | GET | 获取任务状态 |
| `/api/upload` | POST | 文件上传 |
| `/api/config/options` | GET | 获取配置选项(organ/species) |
| `/api/refine` | POST | 执行细分分析 |
| `/api/tasks/{id}/result` | GET | 获取UMAP结果数据 |
| `/api/ws/status` | WebSocket | 任务状态实时推送 |

---

## 5. 数据模型设计

### 5.1 任务配置模型 (data_info.yaml)

```python
class TaskConfig(BaseModel):
    # 用户输入
    label: str                    # 任务标签 (唯一)
    organ: str                   # 组织类型
    model_species: List[str]     # 参考物种列表
    cluster_key: str = "leiden"  # 聚类键名
    
    # 自动生成
    non_model_fasta: Optional[str] = None    # fasta文件路径
    non_model_h5ad: Optional[str] = None     # h5ad文件路径
    outdir: Optional[str] = None              # 输出目录
    
    # 状态追踪
    status: str = "queued"         # 任务状态
    error_msg: str = ""            # 错误信息
    debug_params: Optional[dict] = None  # 调试参数 (持久化至 debug_params.yaml)
    
    # 中间结果 (用于断点恢复)
    marker_gene: Optional[str] = None
    marker_weight: Optional[str] = None
    gene_homolo_weight: Optional[str] = None
    topk_markers: Optional[str] = None
    celltype_weight: Optional[str] = None
    
    # 算法参数
    multihomolo: bool = True
    is_protein_fasta: bool = True
```

### 5.2 系统配置模型 (.env)

```python
class SystemConfig(BaseModel):
    XENER_CONFIG: str = "xener/init.yaml"  # 算法配置路径
    MAX_TIME_LIMITS: int = 30              # 最大运行时间(分钟)
    MAX_FILE_SIZE: int = 1024               # 最大文件大小(MB)
    MAX_QUEUE_LEN: int = 10                 # 最大队列长度
    USER_DATA: str = "user_data"            # 用户数据目录
```

---

## 6. 部署架构

### 6.1 部署拓扑

```
                    ┌─────────────────┐
                    │   Nginx (反向代理) │
                    │   端口: 80/443    │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Uvicorn Server  │
                    │  (FastAPI应用)   │
                    │  端口: 8000     │
                    └────────┬────────┘
                             │
          ┌──────────────────┼──────────────────┐
          │                  │                  │
┌─────────▼─────────┐ ┌───────▼───────┐ ┌───────▼─────────┐
│  前端静态文件    │ │  API服务      │ │  用户数据       │
│  (/static)      │ │  (/api)       │ │  (user_data/)  │
└─────────────────┘ └────────────────┘ └─────────────────┘
```

### 6.2 环境要求

| 组件 | 最低版本 | 说明 |
|------|---------|------|
| Python | 3.9+ | 必需 |
| Node.js | 18+ | 前端构建 |
| Nginx | 1.18+ | 反向代理 |
| Ubuntu/CentOS | 20.04/8 | 部署系统 |

### 6.3 启动命令

```bash
# 后端启动
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 前端开发
npm run dev

# 前端构建
npm run build
```

---

## 7. 实现优先级

### Phase 1: 核心功能
1. 环境初始化模块
2. 任务提交与文件上传
3. 任务队列管理
4. 注释流程实现

### Phase 2: 结果展示
5. 主页面(任务列表)
6. 结果展示窗口
7. UMAP可视化

### Phase 3: 高级功能
8. 细分流程
9. 队列重建(系统启动恢复)
10. 错误处理增强

---

## 8. 配置管理集中化 ADR (2026-04-22)

### 8.1 问题背景

现有架构中，各模块独立调用 `load_dotenv()`，导致：
- 重复加载，资源浪费
- 配置值分散，无统一校验
- 难以测试和模拟
- 无类型安全

### 8.2 决策

**采用方案：创建集中配置模块**

创建 `backend/core/config.py` 作为配置的唯一入口。

### 8.3 实现方案

```python
# backend/core/config.py
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

load_dotenv()  # 仅在此处调用一次

class Settings(BaseSettings):
    """系统配置 - 统一入口"""
    
    # 后端服务
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    allowed_origins: str = "*"
    
    # 路径配置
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

### 8.4 迁移计划

| 阶段 | 模块 | 变更 |
|------|------|------|
| 1 | `backend/core/config.py` | 新建配置模块 |
| 2 | `backend/main.py` | 移除 `load_dotenv()`，导入 `settings` |
| 3 | `backend/services/*.py` | 移除 `load_dotenv()`，统一使用 `settings` |
| 4 | `backend/api/routes/*.py` | 同上 |

### 8.5 影响范围

- 所有 `load_dotenv()` 调用移至 `backend/core/config.py`
- 各模块通过 `from backend.core.config import settings` 访问配置
- Pydantic 提供类型验证和默认值

---

## 9. 实现模式与一致性规则

### 9.1 配置管理模式

**配置访问规则：**

| 规则 | 说明 |
|------|------|
| 单一入口 | 所有配置必须从 `backend/core/config.py` 获取 |
| 禁止独立加载 | 子模块禁止调用 `load_dotenv()` |
| 只读配置 | 配置对象 `settings` 为只读，禁止在运行时修改 |

**导入模式：**

```python
# ✅ 正确方式
from backend.core.config import settings
user_data = settings.user_data_dir

# ❌ 错误方式
from dotenv import load_dotenv
load_dotenv()
user_data = os.getenv('USER_DATA_DIR')
```

**命名规范：**

```python
# .env 文件使用大写蛇形命名
USER_DATA_DIR=./user_data
MAX_QUEUE_LEN=10

# Pydantic Settings 自动映射为
settings.user_data_dir    # Path 对象
settings.max_queue_len    # int 对象
```

### 9.2 配置迁移检查清单

- [ ] `backend/core/config.py` 存在且调用 `load_dotenv()`
- [ ] 其他 `.py` 文件无 `load_dotenv()` 调用
- [ ] 所有环境变量通过 `settings` 访问

---

## 10. 项目结构与边界

### 10.1 配置集中化后的目录结构

```
backend/
├── main.py                    # ✅ from core.config import settings
├── api/
│   └── routes/
│       ├── config.py         # ✅ from core.config import settings
│       ├── tasks.py         # ✅ from core.config import settings
│       ├── results.py       # ✅ from core.config import settings
│       └── refine.py        # ✅ from core.config import settings
├── services/
│   ├── config_service.py     # ✅ 移除 load_dotenv()
│   ├── file_handler.py       # ✅ 移除 load_dotenv()
│   ├── task_service.py       # ✅ 移除 load_dotenv()
│   ├── scheduler/
│   │   └── task_runner.py    # ✅ 移除 load_dotenv()
│   ├── annotation_workflow.py # ✅ 移除 load_dotenv()
│   └── refine_service.py     # ✅ 移除 load_dotenv()
└── core/
    ├── config.py             # 🆕 集中配置模块 (load_dotenv() only here)
    └── xener_engine.py       # ✅ from core.config import settings
```

### 10.2 新增文件

| 文件 | 职责 |
|------|------|
| `backend/core/config.py` | 配置唯一入口，Pydantic Settings 管理 |

### 10.3 配置边界规则

- `load_dotenv()` 只允许在 `backend/core/config.py` 中调用
- 所有模块通过 `from backend.core.config import settings` 访问配置
- 禁止在 services 或 routes 中直接使用 `os.getenv()`

---

## 11. 架构验证结果

### 11.1 一致性验证 ✅

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 技术兼容性 | ✅ | Pydantic Settings 与 FastAPI 完全兼容 |
| 决策协调性 | ✅ | 单一 load_dotenv() 符合 Python 最佳实践 |
| 结构对齐 | ✅ | backend/core/config.py 作为配置入口合理 |

### 11.2 需求覆盖验证 ✅

| 需求 | 支持状态 |
|------|---------|
| 消除重复 load_dotenv() | ✅ 通过单一入口实现 |
| 配置类型安全 | ✅ Pydantic BaseSettings 提供验证 |
| 统一配置访问 | ✅ settings 全局单例 |

### 11.3 实现就绪度 ✅

| 维度 | 评估 |
|------|------|
| 决策完整性 | ✅ 提供具体代码示例和迁移计划 |
| 结构完整性 | ✅ 明确定义了新增文件和修改范围 |
| 模式完整性 | ✅ 清晰的导入/访问模式规范 |

### 11.4 差距分析

| 级别 | 差距 | 建议 |
|------|------|------|
| 重要 | 需要实际创建 `backend/core/config.py` | 进入实现阶段 |
| 次要 | 可添加配置变更事件机制 | 后续迭代 |

### 11.5 架构就绪检查清单

- [x] 配置问题已识别并有解决方案
- [x] 技术方案与现有架构兼容
- [x] 迁移步骤明确可行
- [x] 实现模式一致

**总体状态：可以开始实施**

---

## 12. 用户系统架构 ADR (2026-05-12)

### 12.1 问题背景

基于 PRD v2（2026-05-12），系统需从"无用户概念"转变为支持三种账户类型（公共/个人/管理员），引入邮箱验证码鉴权、任务归属与可见性控制、用户级配额管理、任务过期清理。

### 12.2 数据层决策

| 存储 | 内容 | 驱动 |
|------|------|------|
| PostgreSQL（已有） | 用户表、任务元信息表 | 持久化、按用户查询 |
| Redis（已有） | 验证码（TTL 10min）、JWT 黑名单（TTL=剩余有效期）、任务列表缓存 | TTL 原生支持、高性能读写 |
| YAML 文件 | data_info.yaml（算法执行时需要读取的配置） | 算法依赖，保持不变 |
| 文件系统 | USER_DATA 目录（h5ad/fasta/output 二进制文件） | 大文件，不适合数据库 |

#### 读写策略

```
读: 前端 → API → Redis 缓存 → 命中返回 / 未命中 → PostgreSQL → 回填 Redis
写: 前端 → API → PostgreSQL(源) → 更新/失效 Redis 缓存
```

#### PostgreSQL 数据模型

**users 表:**

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    last_login_at TIMESTAMP
);
```

**tasks 表（任务元信息，替代 YAML 扫描）:**

```sql
CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    label VARCHAR(255) UNIQUE NOT NULL,
    user_id INTEGER REFERENCES users(id),
    visibility VARCHAR(10) DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    organ VARCHAR(255),
    model_species TEXT,  -- JSON array
    cluster_key VARCHAR(255) DEFAULT 'leiden',
    status VARCHAR(50) DEFAULT 'queued',
    error_msg TEXT DEFAULT '',
    submit_time TIMESTAMP DEFAULT NOW(),
    outdir VARCHAR(500),
    non_model_fasta VARCHAR(500),
    non_model_h5ad VARCHAR(500)
);
CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_submit_time ON tasks(submit_time);
```

**data_info.yaml 保留** — 算法引擎读取配置依赖 YAML 格式，不受任务元信息迁移影响。

#### Redis 数据结构

| Key | Value | TTL |
|-----|-------|-----|
| `verify:{email}` | 6位验证码 | 600s (10min) |
| `blacklist:{jwt_token_hash}` | "1" | JWT 剩余有效期 |
| `task_list:public` | JSON 序列化的公共任务列表 | 60s |
| `task_list:user:{user_id}` | JSON 序列化的用户任务列表 | 60s |

### 12.3 认证与安全决策

| 决策项 | 决定 | 理由 |
|--------|------|------|
| JWT 库 | PyJWT | 轻量，仅需签发+验证 |
| Token 策略 | 无 Refresh Token，7 天过期 | 验证码登录摩擦低，过期后 30 秒重登 |
| 登出机制 | JWT 加入 Redis 黑名单（TTL=剩余有效期） | 无状态 JWT 无法服务端删除 |
| 密码策略 | 普通用户无密码（验证码鉴权），管理员 bcrypt 哈希 | 减少攻击面，管理员密码通过 `ADMIN_PASSWORD_HASH` 环境变量注入 |
| 中间件方式 | FastAPI Depends | 路由级精确控制，部分 API（如 kg）无需认证 |
| 限流策略 | IP + 邮箱双重限制 | slowapi 扩展；验证码 60 秒内同一邮箱不可重发 |
| 凭证管理 | `.env` 明文 | 内部工具，与现有模式一致 |

#### 认证流程

```
普通用户:
  send-code → Redis SET verify:{email} {code} EX 600 → 发送邮件
  login     → Redis GET verify:{email} → 校验 → 用户不存在则 INSERT → 签发 JWT
  logout    → Redis SET blacklist:{hash} "1" EX {jwt_remaining_ttl}

管理员:
  send-code → 检测 ADMIN_EMAILS → 不发送邮件，不存 Redis
  login     → bcrypt 比对 ADMIN_PASSWORD_HASH → 签发含 admin 角色的 JWT
  logout    → 同普通用户
```

#### 认证中间件

```python
# backend/middleware/auth.py
from fastapi import Depends, Request
import jwt

async def get_current_user(request: Request):
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    if not token:
        return None  # 公共账户
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
        # 检查 Redis 黑名单
        if await redis.exists(f"blacklist:{hash_token(token)}"):
            return None
        user = await db.fetch_one("SELECT * FROM users WHERE id = $1", payload["sub"])
        return user
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None
```

关键：**任何失败都降级为公共账户，不返回 401**。认证为可选。

### 12.4 API 端点新增

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/auth/send-code` | POST | 发送验证码（管理员邮箱不实际发送） |
| `/api/auth/login` | POST | 验证码/密码校验 → JWT |
| `/api/auth/logout` | POST | JWT 加入 Redis 黑名单 |
| `/api/auth/me` | GET | 获取当前用户信息 |
| `/api/tasks/{id}/visibility` | PATCH | 切换任务可见性（仅任务所有者） |

### 12.5 核心模块新增

| 模块 | 职责 |
|------|------|
| `backend/api/routes/auth.py` | 认证路由 |
| `backend/middleware/auth.py` | 认证中间件（Depends） |
| `backend/models/user.py` | User Pydantic 模型 |
| `backend/services/user_service.py` | 用户 CRUD、验证码生成/校验、密码校验 |
| `backend/services/email_service.py` | SMTP 邮件发送 |
| `backend/services/cleanup_service.py` | 后台线程：每小时扫描过期任务并清理 |

### 12.6 任务过期清理

- 使用 `threading.Timer` 或 APScheduler，每小时执行
- 扫描 `tasks` 表中 `submit_time < NOW() - 7 days` 的任务
- 删除工作区文件夹 + tasks 表记录 + 关联文件
- private 任务：过期前 3 天和最后 1 天通过邮件通知 `users.email`

### 12.7 配置扩展

在 `backend/core/config.py` Settings 类中新增：

```python
# 数据库
database_url: str = ""           # postgresql://user:pass@host:5432/xener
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
```

### 12.8 部署架构更新

```
                    ┌─────────────────┐
                    │   Nginx (反向代理) │
                    │   端口: 80/443    │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Uvicorn Server  │
                    │  (FastAPI应用)   │
                    │  端口: 8000     │
                    └─┬──────┬──────┬─┘
                      │      │      │
           ┌──────────▼┐ ┌──▼────┐ ┌▼──────────┐
           │ PostgreSQL │ │ Redis │ │ 外部 SMTP  │
           │ (已有服务)  │ │(已有) │ │ (已有服务)  │
           └────────────┘ └───────┘ └───────────┘
```

- PostgreSQL 和 Redis 由系统拥有者自行维护
- 连接信息通过 `.env` 注入，不新增 Docker 容器
- SMTP 依赖外部邮件服务

#### 前端路由

UI v2 重构后引入 **vue-router** 支持多页面导航：

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | 主页面 (Lab Dashboard) | 三栏布局 |
| `/result/:taskId` | 结果展示页 | D3.js 可视化 |
| `/admin` | 管理员后台 | 条件渲染 |

管理员后台（UX §5.5 `/admin`）继续采用 **SPA 条件渲染**：
- `is_admin === true` 的用户登录后跳转 `/admin`
- 点击"返回主页" → 回到 `/`
- 非管理员无法访问（前端守卫 + 后端验证）

### 12.9 架构影响范围

| 现有模块 | 影响 |
|---------|------|
| `backend/main.py` | 注册 auth 路由；lifespan 中初始化 DB 连接池和 Redis 连接 |
| `backend/core/config.py` | 新增 12 个配置字段 |
| `backend/models/task.py` | TaskInfo 增加 user_id, visibility |
| `backend/services/task_service.py` | 创建任务时关联 user_id；查询时按用户过滤 + 缓存策略 |
| `backend/services/scheduler/task_runner.py` | 队列容量从全局改为每用户计算 |
| `backend/api/routes/tasks.py` | 任务列表接口适配用户过滤 |
| `frontend/src/App.vue` | 增加用户状态、登录弹窗、任务列表区分 |

---

---

## 13. 实施模式与一致性规则

_本章定义了所有 AI 智能体在实现 Epic 12 用户系统时必须遵循的模式。目标：多个智能体独立编写的代码能够无缝集成。_

### 13.1 核心架构决策

**认证与授权架构（路径 C — 分层 Depends + 轻量辅导函数）：**

```
router → Depends(get_db) → Depends(get_current_user) → handler
                                                          ↑
                                                    require_auth / require_owner
```

- `Depends` 仅负责数据注入（数据库会话、用户对象）
- 业务约束（必须登录、必须拥有任务）通过 handler 内的辅导函数检查
- 认证始终是可选的：`get_current_user` 从不返回 401，未认证用户 = None（公共账户）

**中间件执行顺序（架构合同）：**

```
请求 → timeout → rate_limit(IP) → auth → slowapi(仅 auth 路由) → 路由处理器
```

- `timeout` 在最外层——为所有后续处理设置总上限
- `rate_limit(IP)` 在 `auth` 之前——在查数据库之前先限制未认证请求
- `slowapi` 仅作用于 `/api/auth/send-code` 和 `/api/auth/login`，作为路由级 Depends 注入，非全局中间件
- `auth` 在路由前——解析用户上下文，填充 `request.user`

**数据库会话管理：**

- HTTP 请求：通过 FastAPI `Depends(get_db)` 注入 `AsyncSession`（`asyncpg`）
- 后台协程（CleanupService）：直接从 `AsyncSessionLocal()` 获取会话
- 多进程组件（TaskRunner）：使用同步 SQLAlchemy 会话（`psycopg2`），因为 multiprocessing 进程没有事件循环
- 后台任务不使用 FastAPI Depends 获取会话

### 13.2 命名模式

**数据库命名：**
- 表名：`snake_case`，复数（`users`、`verification_codes`、`tasks`）
- 列名：`snake_case`（`user_id`、`created_at`、`last_login_at`）
- 主键：`id`（SERIAL / autoincrement）
- 外键：`{table}_id`（例如 `user_id REFERENCES users(id)`）
- 索引：`ix_{table}_{column}`（SQLAlchemy 自动生成）

**API 命名：**
- 资源：复数名词（`/api/tasks`、`/api/auth/`）
- 操作：`/api/auth/send-code`、`/api/auth/login`、`/api/auth/logout`
- 查询参数：`snake_case`（`?user_id=1`、`?visibility=private`）
- 路径参数：`snake_case`（`{task_id}`、`{email}`）

**代码命名：**
- Python：类和模型使用 `PascalCase`；函数/方法/变量使用 `snake_case`；私有方法使用 `_` 前缀
- JavaScript/Vue：组件名称使用 `PascalCase`；变量和函数使用 `camelCase`；API 模块文件使用 `kebab-case`
- 组件文件：`PascalCase.vue`
- 测试文件：`test_{module_name}.py`，函数命名为 `test_{scenario}`

### 13.3 结构模式

**项目组织：**

```
backend/
  api/routes/
    auth.py                   # 认证端点 (send-code/login/logout/me)
  middleware/
    auth.py                   # get_current_user, require_auth, require_owner
  models/
    __init__.py
    task_schemas.py           # Pydantic: TaskSubmitRequest, TaskSubmitResponse, TaskInfo, VisibilityRequest
    auth_schemas.py           # Pydantic: SendCodeRequest, LoginRequest, UserResponse
    user.py                   # SQLAlchemy: User
    verification_code.py      # SQLAlchemy: VerificationCode
    task.py                   # SQLAlchemy: Task（新增 PostgreSQL 表）
  core/
    database.py               # AsyncEngine, AsyncSessionLocal, redis_client, get_db
  services/
    user_service.py           # UserService（验证码生成/校验、用户创建/查询）
    email_service.py          # EmailService（SMTP 发送）
    cleanup_service.py        # CleanupService（过期任务清理调度器）
frontend/
  src/
    api/
      auth.js                 # 认证 API 客户端 (sendCode/login/logout/me)
    components/
      LoginModal.vue          # 登录弹窗（双步骤：邮箱输入→验证码输入）
    composables/
      useAuth.js              # 认证状态组合式函数（响应式单例）

backend/tests/
  test_auth_api.py            # 认证端点测试
  test_user_service.py        # 用户服务测试
  test_cleanup_service.py     # 清理调度器测试
```

**模型分离规则：**
- `backend/models/` 扁平结构，不分子目录
- 文件名明确区分：`*_schemas.py`（Pydantic），`*.py`（SQLAlchemy ORM）
- 导入路径：`from backend.models.auth_schemas import LoginRequest`、`from backend.models.user import User`

**前端组件组织：**
- 所有 `.vue` 组件放在 `frontend/src/components/`（扁平）
- 当组件数量超过 12 个时，按功能拆分子目录（`auth/`、`task/`、`result/`）

### 13.4 格式模式

**API 响应格式：**

新端点使用 Pydantic 直接返回（与 FastAPI 默认模式一致）：

```python
@router.post("/send-code")
async def send_code(request: SendCodeRequest) -> SendCodeResponse:
    ...
    return SendCodeResponse(success=True, message="验证码已发送")
```

仅在需要返回复合数据（多个不相关实体）时使用 `{success, message, data}` 包装：

```python
@router.post("/login")
async def login(request: LoginRequest) -> LoginResponse:
    ...
    return LoginResponse(success=True, data={"token": token, "user": user})
```

**错误响应：**

全部使用 FastAPI `HTTPException(detail=...)`。前端处理：

```javascript
try {
  const res = await authApi.login(email, code)
  // res = { success: true, data: { token, user } }
} catch (err) {
  // err.response.data = { detail: "..." }
  errorMsg.value = err.response.data.detail
}
```

**错误消息约定：**
- 认证失败（验证码错误/过期/管理员密码错误）→ 统一："验证码错误或已过期"
- 未登录 → "请先登录"
- 权限不足 → "无权操作此任务"
- 参数验证 → 具体描述（如"邮箱格式无效"）

**数据交换：**
- JSON 字段：保持 `snake_case`（不转换为 camelCase）
- 理由：限制 Epic 12 的影响范围，与现有代码库约定一致。标记为未来重构项
- 日期/时间：ISO 8601 字符串（`2026-05-12T10:30:00Z`）
- 布尔值：`true`/`false`（JSON），`True`/`False`（Python）

**前端 API BASE_URL：**

新模块统一使用 `BASE_URL = '/api'`：

```javascript
// auth.js
const BASE_URL = '/api'
await apiClient.post(`${BASE_URL}/auth/send-code`, { email })
```

`tasks.js` 和 `upload.js` 中现有的 `API_BASE_URL = ''` 为已知技术债务，在重构前保留但不复制。

### 13.5 通信模式

**前端认证状态管理：**

模块作用域响应式单例（所有组件共享同一状态）：

```javascript
// frontend/src/composables/useAuth.js
import { ref, computed } from 'vue'

const currentUser = ref(null)       // null = 公共账户
const authLoading = ref(false)

export function useAuth() {
  const isLoggedIn = computed(() => currentUser.value !== null)
  const isAdmin = computed(() => currentUser.value?.is_admin ?? false)

  async function login(email, code) {
    authLoading.value = true
    try {
      const res = await authApi.login(email, code)
      currentUser.value = res.data.user
      localStorage.setItem('token', res.data.token)
    } finally {
      authLoading.value = false
    }
  }

  async function logout() {
    await authApi.logout()
    currentUser.value = null
    localStorage.removeItem('token')
  }

  return { currentUser, isLoggedIn, isAdmin, authLoading, login, logout }
}
```

**缓存边界（关键规则）：**
- 前端本地缓存的 key 必须包含 `user_id` 或 `public` 前缀
- `currentUser` 变更时（登录/登出），清空所有缓存查询
- 示例：`cachedTasks.value = {}; key = user.value?.id ?? 'public'; cachedTasks.value[key] = tasks`

### 13.6 流程模式

**错误处理（后端路由）：**

```python
try:
    # 业务逻辑
except HTTPException:
    raise
except ValueError as e:
    raise HTTPException(status_code=400, detail=str(e))
except Exception as e:
    logger.error(f"Unexpected error: {e}")
    raise HTTPException(status_code=500, detail="Internal server error")
```

**认证中间件（FastAPI Depends）：**

```python
# backend/middleware/auth.py
async def get_current_user(
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db)
) -> Optional[User]:
    """可选认证 — 从不返回 401。None = 公共账户。"""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization[7:]
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None

    # 检查 JWT 黑名单（Redis，带降级）
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    try:
        if await asyncio.wait_for(
            redis_client.exists(f"blacklist:{token_hash}"),
            timeout=1.0
        ):
            return None
    except (asyncio.TimeoutError, redis.RedisError):
        pass  # Redis 不可用 → 跳过黑名单检查，信任 JWT

    return await user_service.get_by_id(db, payload["user_id"])

def require_auth(user: Optional[User]) -> User:
    """要求登录 — 在 handler 内调用。"""
    if user is None:
        raise HTTPException(status_code=401, detail="请先登录")
    return user

def require_owner(task, user: User) -> None:
    """要求所有权 — 在 handler 内调用（PATCH/DELETE）。"""
    if task.user_id != user.id and not user.is_admin:
        raise HTTPException(status_code=403, detail="无权操作此任务")
```

**JWT 黑名单细节：**
- Redis 键格式：`blacklist:{sha256(token)}`
- 登出时：`SETEX blacklist:{hash} {remaining_ttl} 1`
- 中间件每次认证请求执行 `EXISTS` 检查
- 自动过期：TTL 到期时键自动消失，无需清理

**速率限制（仅限 auth 端点）：**

slowapi 作为路由级 Depends 注入，不使用全局中间件：

| 端点 | 限制维度 | 限制 |
|------|---------|------|
| `/api/auth/send-code` | email | 1 req/min |
| `/api/auth/send-code` | IP | 3 req/min |
| `/api/auth/login` | email | 5 req/min |
| 其他端点 | IP | 60 req/min（现有 rate_limit 中间件） |

```python
# backend/api/routes/auth.py
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

@router.post("/send-code")
@limiter.limit("3/minute")  # IP 限流
async def send_code(request: SendCodeRequest, ...):
    ...
```

**所有权验证（关键规则）：**

所有修改端点（PATCH/DELETE）必须**在后端**验证所有权——不信任前端：

```python
@router.patch("/{task_id}/visibility")
async def update_visibility(task_id: int, ...):
    require_auth(user)
    task = await task_service.get_by_id(db, task_id)
    require_owner(task, user)
    # 继续业务逻辑...
```

### 13.7 数据库 + YAML 共存

**阶段 1（Epic 12）：PostgreSQL 覆盖所有任务数据。**

- TaskInfo 全部字段迁移到 PostgreSQL `tasks` 表（label, user_id, visibility, organ, model_species, cluster_key, status, error_msg, submit_time, outdir, 文件路径）
- 提交任务时仅写入 PostgreSQL
- 引擎执行前：从 PostgreSQL 生成临时 `data_info.yaml` 文件，传入算法引擎
- 引擎完成后：结果文件路径回写 PostgreSQL，YAML 文件不再保留
- YAML 文件是引擎的瞬态输入，PostgreSQL 是唯一的持久数据源

**阶段 2（未来重构）：引擎支持非 YAML 输入时，去掉 YAML 生成环节。**

**读取路径（Epic 12 阶段 1）：**
1. 先查 Redis 缓存（`task_list:public` 或 `task_list:user:{user_id}`）
2. Redis 未命中 → 查询 PostgreSQL
3. 回写 Redis 缓存（TTL 60s）
4. 仅在需要引擎特定输出字段（marker_weight, topk_markers 等）时读取文件系统

**队列重建：**
- 从 PostgreSQL 扫描状态为 `queued` 或 `running` 的任务
- 验证对应的文件目录存在
- PostgreSQL 中存在但文件系统不存在的任务标记为 `orphaned`

### 13.8 任务过期清理规则

**清理查询（CleanupService）：**

```python
async def purge_expired_tasks(self):
    async with AsyncSessionLocal() as db:
        cutoff = datetime.utcnow() - timedelta(days=7)
        result = await db.execute(
            select(Task).where(
                Task.status.in_(['finished', 'failed', 'queued']),
                Task.submit_time < cutoff
            )
        )
```

关键约束：
- 必须同时检查 `status` 和 `submit_time`
- 只清理状态为 `finished`、`failed`、`queued`（超时）的任务
- **绝不清理 `running` 状态的任务**——即使超过了 7 天
- private 任务过期前 3 天和最后 1 天发送邮件通知

### 13.9 配置组织

`.env` 新增部分（追加到现有文件）：

```bash
# --- 用户系统：数据库 ---
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/xener
REDIS_URL=redis://host:6379/0

# --- 用户系统：认证 ---
JWT_SECRET=<random-64-char-hex>
JWT_EXPIRATION_DAYS=7
ADMIN_EMAILS=admin@example.com
ADMIN_PASSWORD_HASH=<bcrypt-hash>

# --- 用户系统：邮件 ---
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=<smtp-password>
EMAIL_FROM=noreply@example.com
```

Redis 客户端配置（弹性）：

```python
# backend/core/database.py
redis_client = redis.asyncio.Redis.from_url(
    settings.REDIS_URL,
    socket_timeout=1,
    socket_connect_timeout=1,
    retry_on_timeout=False
)
```

### 13.10 测试模式

- 认证端点：使用 `httpx.AsyncClient` + 测试数据库进行完整请求-响应测试
- 邮件：模拟 `smtplib`（在 `EmailService.send()` 上 mock）
- 清理：使用 `freezegun` 冻结时间进行单元测试；验证边界任务不被删除
- 数据库：在测试夹具中使用事务回滚（每次测试后自动清理）

### 13.11 所有 AI 智能体必须遵守的规则

1. 认证中间件（`get_current_user`）永远不对未认证请求返回 401 — 返回 `None` = 公共账户
2. 业务约束（require_auth / require_owner）在 handler 内调用，不在 Depends 层
3. Python 文件使用完整项目相对导入（`from backend.models.user import User`）— 永不使用 `..` 相对导入
4. 新 `.vue` 组件放在 `frontend/src/components/` 中，命名为 `PascalCase.vue`
5. 服务遵循单例模式：顶层 `class XService`，底层 `x_service = XService()`
6. 新前端 API 模块使用 `BASE_URL = '/api'`（不复制 `tasks.js` 的 `API_BASE_URL = ''` 模式）
7. 测试放在 `backend/tests/`，文件命名为 `test_{module}.py`，函数命名为 `test_{scenario}`
8. 所有修改端点（PATCH/DELETE）必须在后端验证 `resource.user_id == current_user.id or current_user.is_admin`
9. 清理查询必须同时检查 `status` 和 `submit_time`；绝不清理 `running` 任务
10. Redis 操作必须有超时和降级策略（socket_timeout=1s，异常时跳过黑名单检查）
11. 后台任务直接从 `AsyncSessionLocal()` 获取会话，不使用 FastAPI Depends
12. 前端本地缓存的 key 必须包含用户标识；`currentUser` 变更时清空所有缓存查询
13. 速率限制区分端点：`send-code` 按 email+IP 限制，`login` 按 email 限制
14. 发送验证码前检查 email 频率限制（60 秒内不得重复发送）

---

---

## 14. 项目结构与边界

### 14.1 Epic 12 需求到文件映射

| Story | 新增文件 | 修改文件 |
|-------|---------|---------|
| 12.1 DB初始化 + User模型 | `backend/core/database.py`, `backend/models/user.py`, `backend/models/verification_code.py`, `backend/models/task.py` | `backend/core/config.py` |
| 12.2 发送验证码 | `backend/api/routes/auth.py`, `backend/models/auth_schemas.py` | `backend/main.py` |
| 12.3 登录/登出 | — | — |
| 12.4 认证中间件 | `backend/middleware/auth.py` | — |
| 12.5 任务-用户关联与可见性切换 | — | `backend/models/task_schemas.py`, `backend/services/task_service.py` |
| 12.6 任务配额管理 | — | `backend/services/task_service.py` |
| 12.7 任务过期清理 | `backend/services/cleanup_service.py` | — |
| 12.8 管理员配置与后台页面 | — | `backend/api/routes/auth.py`, `frontend/src/App.vue` |
| 12.9 前端登录弹窗 | `frontend/src/components/LoginModal.vue`, `frontend/src/composables/useAuth.js`, `frontend/src/api/auth.js` | — |
| 12.10 前端任务列表区分 | — | `frontend/src/App.vue` |
| 12.11 前端任务提交增强 | — | `frontend/src/components/TaskSubmitModal.vue` |
| 12.12 YAML 迁移脚本 | — | `backend/services/task_service.py`, `backend/services/scheduler/task_queue.py` |
| 12.13 (原 2.3-adapt) | — | `backend/models/task_schemas.py`, `backend/services/task_service.py` |
| 12.14 (原 6.1-adapt) | — | `backend/api/routes/tasks.py`, `frontend/src/api/tasks.js` |

### 14.2 完整项目目录结构

```
web4xener/
│
├── backend/                          # Python FastAPI 后端
│   ├── main.py                       # [改] 注册 auth 路由，启动事件
│   ├── api/
│   │   └── routes/
│   │       ├── auth.py               # ★ 新增 — 认证端点
│   │       ├── tasks.py              # [改] 任务列表增加用户过滤
│   │       ├── results.py            # 结果数据接口
│   │       ├── files.py              # 文件上传
│   │       ├── config.py             # 配置选项
│   │       ├── init.py               # 引擎初始化
│   │       ├── refine.py             # 细分分析
│   │       ├── kg.py                 # 知识图谱
│   │       ├── websocket.py          # WebSocket
│   │       └── public_file.py        # 公共文件下载
│   │
│   ├── core/
│   │   ├── config.py                 # [改] 新增数据库/认证/邮件配置
│   │   ├── database.py               # ★ 新增 — AsyncEngine + Redis 连接
│   │   └── engine_init.py            # Xener 算法环境初始化
│   │
│   ├── middleware/
│   │   ├── auth.py                   # ★ 新增 — get_current_user, require_auth, require_owner
│   │   ├── rate_limit.py             # IP 并发控制（现有）
│   │   └── timeout.py                # 请求超时（现有）
│   │
│   ├── models/
│   │   ├── task_schemas.py           # [改] Pydantic — TaskInfo 增加 user_id, visibility
│   │   ├── auth_schemas.py           # ★ 新增 — SendCodeRequest, LoginRequest, UserResponse
│   │   ├── user.py                   # ★ 新增 — SQLAlchemy User
│   │   ├── verification_code.py      # ★ 新增 — SQLAlchemy VerificationCode
│   │   └── task.py                   # ★ 新增 — SQLAlchemy Task
│   │
│   ├── services/
│   │   ├── task_service.py           # [改] 任务-用户关联，配额检查
│   │   ├── config_service.py         # 配置管理
│   │   ├── file_handler.py           # 文件处理
│   │   ├── refine_service.py         # 细分分析
│   │   ├── annotation_workflow.py    # 注释流程
│   │   ├── user_service.py           # ★ 新增 — 验证码/用户逻辑
│   │   ├── email_service.py          # ★ 新增 — SMTP 邮件发送
│   │   ├── cleanup_service.py        # ★ 新增 — 过期任务清理调度器
│   │   ├── websocket_manager.py      # WebSocket 管理
│   │   └── scheduler/
│   │       ├── task_queue.py         # 任务 FIFO 队列
│   │       └── task_runner.py        # 任务执行运行器
│   │
│   └── tests/
│       ├── test_task_service.py      # [改] 增加配额/用户关联测试
│       ├── test_auth_api.py          # ★ 新增 — 认证端点测试
│       ├── test_user_service.py      # ★ 新增 — 用户服务测试
│       ├── test_cleanup_service.py   # ★ 新增 — 清理调度器测试
│       └── (现有 11 个测试文件)
│
├── frontend/                         # Vue 3 前端
│   └── src/
│       ├── App.vue                   # [改] 用户状态，任务列表区分
│       ├── router/
│       │   └── index.js              # ★ 新增 — 路由配置 (/ /result/:taskId /admin)
│       ├── views/
│       │   ├── LabDashboard.vue      # ★ 新增 — 主页面三栏布局
│       │   └── ResultPage.vue        # ★ 新增 — 结果展示独立页面
│       ├── api/
│       │   ├── auth.js               # ★ 新增 — 认证 API 客户端
│       │   └── tasks.js              # [改] 携带 token
│       ├── components/
│       │   ├── layout/
│       │   │   ├── LeftSidebar.vue   # ★ 新增 — 任务列表侧边栏
│       │   │   ├── RightSidebar.vue  # ★ 新增 — 提交/详情侧边栏
│       │   │   └── NavHeader.vue     # ★ 新增 — 导航头
│       │   ├── task/
│       │   │   ├── TaskForm.vue      # ★ 新增 — 提交表单(从TaskSubmitModal提取)
│       │   │   └── TaskDetail.vue    # ★ 新增 — 任务详情面板
│       │   ├── result/
│       │   │   ├── UmapCanvas.vue    # ★ 新增 — D3.js UMAP (替代Plotly)
│       │   │   ├── GeneCelltypeGraph.vue  # [改] 已有D3组件，迁移
│       │   │   └── EvidenceTable.vue # ★ 新增 — D3.js 三列表格
│       │   ├── common/
│       │   │   ├── FloatingPanel.vue # ★ 新增 — 可隐藏悬浮窗
│       │   │   ├── ViewSwitcher.vue  # ★ 新增 — 视图切换悬浮按钮
│       │   │   └── AssemblyLine.vue  # ★ 新增 — Lab流水线工位
│       │   ├── LoginModal.vue        # [保留] 登录弹窗
│       │   ├── AdminPage.vue         # [改] 保留，适配新布局
│       │   └── FileUpload.vue        # [保留] 文件上传
│       └── composables/
│           └── useAuth.js            # [保留] 认证状态
│
├── data/                             # PostgreSQL 数据卷挂载点
├── user_data/                        # 任务工作区（gitignored）
├── temp_uploads/                     # 分片上传暂存（gitignored）
│
├── .env                              # [改] 新增数据库/认证/邮件配置
├── .env.example                      # [改] 同步更新示例
├── requirements.txt                  # [改] 新增依赖
├── Dockerfile                        # [改] 多阶段构建
├── docker-compose.yml                # [改] 数据卷挂载
└── nginx.conf                        # 现有
```

### 14.3 架构边界

**API 边界（请求管道）：**

```
HTTP 请求
  │
  ├── timeout (30s 上限)
  ├── rate_limit (IP, 60/min)
  ├── auth (可选 JWT → request.user)
  │     └── slowapi (仅 /api/auth/* 路由级 Depends)
  │
  ├── /api/auth/*        → auth.py → user_service + email_service
  ├── /api/tasks/*       → tasks.py → task_service
  ├── /api/tasks/{id}/result/* → results.py
  ├── /api/refine/*      → refine.py
  ├── /api/kg/*          → kg.py
  └── /api/upload/*      → files.py
```

**服务间通信：**

```
路由层 → 服务层 → 存储层
                      ├── PostgreSQL (users, tasks, verification_codes)
                      ├── Redis (verify:{email}, blacklist:{hash}, task_list:*)
                      ├── 文件系统 (user_data/, 临时 data_info.yaml)
                      └── SMTP (外部邮件服务)
```

**数据边界：**

| 数据类别 | 主存储 | 缓存 | 文件系统 |
|---------|--------|------|---------|
| 用户账户 | PostgreSQL `users` | — | — |
| 验证码 | Redis `verify:{email}` (TTL 600s) | — | — |
| JWT 黑名单 | Redis `blacklist:{hash}` (TTL=剩余) | — | — |
| 速率限制 | Redis `rate:*` (TTL 60s) | — | — |
| 任务元数据 | PostgreSQL `tasks` | Redis `task_list:*` (TTL 60s) | 临时 YAML（引擎 I/O） |
| 上传文件 | — | — | user_data/{label}/* |
| 算法输出 | — | — | user_data/{label}/output/*.zip |

### 14.4 新增 Python 依赖

```
sqlalchemy[asyncio]>=2.0
asyncpg>=0.29
redis[hiredis]>=5.0
pyjwt>=2.8
bcrypt>=4.1
aiosmtplib>=3.0
```

### 14.5 启动顺序

1. 验证 `.env` 配置 — `DATABASE_URL`、`REDIS_URL` 非空
2. `database.py` — 初始化 `AsyncEngine` + 连接池 + Redis 客户端
3. SQLAlchemy `create_all` — 确保 `users`、`verification_codes`、`tasks` 表存在
4. `main.py` — 注册 auth 路由 + 启动 CleanupService 后台任务
5. 队列重建 — 从 PostgreSQL 扫描替代 YAML 扫描

### 14.6 部署变化

- Docker Compose: `volumes: - ./data:/app/data` 数据卷挂载
- PostgreSQL 和 Redis 为外部服务（用户已有），不新增容器依赖
- `.env` 中 `DATABASE_URL` 和 `REDIS_URL` 指向现有服务

---

---

## 15. 架构验证结果

### 15.1 一致性验证 ✅

**决策兼容性：**

| 技术组合 | 状态 | 说明 |
|---------|------|------|
| PostgreSQL (asyncpg) + FastAPI (asyncio) | ✅ | 原生异步兼容 |
| Redis (redis.asyncio) + FastAPI | ✅ | 同事件循环 |
| JWT (PyJWT) + FastAPI Depends | ✅ | 纯 Python，无 I/O 依赖 |
| slowapi + FastAPI | ✅ | 路由级 Depends，安全隔离 |
| SQLAlchemy 2.0 AsyncSession + asyncpg | ✅ | 官方支持组合 |
| Vue 3 + Axios + Element Plus | ✅ | 已生产使用 |

**模式一致性：** 所有命名/结构/格式/通信/流程模式自洽，无内部矛盾。

**结构对齐：** 新文件完全嵌套在现有目录树下。无重组需求。

### 15.2 需求覆盖度验证 ✅

| Epic 12 Story | 覆盖状态 | 关键架构文件 |
|---------------|---------|------------|
| 12.1 DB初始化 | ✅ | database.py, user.py, verification_code.py, task.py |
| 12.2 发送验证码 | ✅ | auth.py, user_service.py, email_service.py |
| 12.3 登录/登出 | ✅ | auth.py, middleware/auth.py |
| 12.4 认证中间件 | ✅ | middleware/auth.py |
| 12.5 任务-用户关联 | ✅ | task.py, task_schemas.py, task_service.py |
| 12.6 任务配额 | ✅ | task_service.py |
| 12.7 任务过期清理 | ✅ | cleanup_service.py |
| 12.8 管理员配置与后台 | ✅ | config.py, auth.py, App.vue |
| 12.9 前端登录弹窗 | ✅ | LoginModal.vue, useAuth.js, auth.js |
| 12.10 前端任务列表 | ✅ | App.vue |
| 12.11 前端任务提交 | ✅ | TaskSubmitModal.vue |
| 12.12 YAML 迁移 | ✅ | task_service.py, task_queue.py |
| 12.13 (原 2.3-adapt) | ✅ | task_schemas.py, task_service.py |
| 12.14 (原 6.1-adapt) | ✅ | tasks.py, tasks.js |

非功能性需求全部覆盖：安全（JWT + bcrypt + 限流 + 所有权）、性能（Redis 缓存 + 连接池）、可靠性（Redis 降级）、可维护性（14 条强制规则）。

### 15.3 差距分析

| # | 差距 | 严重程度 | 处理 |
|---|------|---------|------|
| 1 | **YAML 迁移** — 现有 user_data/ 中的公共任务需迁移到 PostgreSQL | 阻塞 | Story 12.1 中包含一次性迁移脚本：扫描 user_data/ → INSERT INTO tasks (user_id=NULL, visibility=public) |
| 2 | WebSocket 用户上下文 — private 任务状态变更应仅推送给所有者 | 非阻塞 | 在 WebSocket 推送中携带 user_id；前端按用户过滤 |
| 3 | Token 存储 (localStorage vs httpOnly cookie) | 非阻塞 | 采用 localStorage（与现有代码一致）；未来安全审计中评估 cookie |

### 15.4 架构完整性检查清单

✅ 需求分析 — 项目上下文、规模、技术约束、跨领域关注点
✅ 架构决策 — 技术栈、集成模式、性能、安全
✅ 实施模式 — 命名、结构、格式、通信、流程
✅ 项目结构 — 完整目录树、组件边界、集成点、需求映射

### 15.5 实施就绪性

**总体状态：** READY FOR IMPLEMENTATION（含 1 条阻塞项）

**阻塞项：** Story 12.1 必须包含现有 YAML 任务 → PostgreSQL 的迁移脚本。

---

## 15.x 待验证决策

| # | 问题 | 状态 |
|---|------|------|
| **Q1** | `queryUploadStatus()` 用 `uploadClient` 是否正确？ | **待验证** — `/upload/status` 端点目前无认证，但未来可能需要 |

**说明：** `frontend/src/api/upload.js` L130 的 `queryUploadStatus()` 使用裸 axios。Story 15.2 规划改用 `uploadClient`，但尚未验证 `/api/upload/status` 是否需要认证。暂时保留裸 axios，等 Story 15.9（Results API 权限检查）完成后再回头验证此决策。

**AI 智能体交接指南：**
- 严格遵循第 13 章的所有实施模式
- 遵守第 14 章的项目结构和边界
- 按 Sprint Change Proposal §5.2 的 3 阶段顺序实施：
  - Phase 1: 12.1 → 12.2 → 12.3 → 12.4（后端认证基础）
  - Phase 2: 12.5 → 12.6 → 12.7 + 12.13 + 12.14（业务适配）
  - Phase 3: 12.8 → 12.9 → 12.10 → 12.11 → 12.12（前端+管理+迁移）

---

_文档版本: 1.8_
_创建日期: 2026-04-13_
_更新日期: 2026-04-22 (v1.3), 2026-05-12 (v1.4) (v1.5) (v1.6) (v1.7) (v1.8: 同步UX v1.1—移除VerifyEmail.vue、修正Story编号偏移、新增管理员SPA路由说明)_
