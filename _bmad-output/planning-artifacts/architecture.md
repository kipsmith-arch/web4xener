---
stepsCompleted: [1, 2, 3]
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\xener\web_new\design.md
  - name: prd.md
    path: d:\data\university\BGI\researchgroup\mission\xener\web_new\_bmad-output\planning-artifacts\prd.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\xener\web_new\_bmad-output\planning-artifacts\ux-design-specification.md
workflowType: 'architecture'
project_name: web_new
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
│  - umap-js (UMAP可视化)                     │
│  - D3.js (细胞类型关系图)               │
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
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   主页面    │  │ 任务提交窗口│  │   结果展示窗口      │  │
│  │ (任务列表)  │  │  (Modal)   │  │    (Modal)          │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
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
| `frontend/components/UmapViewer` | UMAP可视化组件 | UMAP 2D投影渲染 |
| `frontend/components/CelltypeCelltypeGraph` | 细胞类型关系图 | D3.js网络图 |
| `frontend/components/TaskProgress` | 任务进度组件 | 实时状态显示 |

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
    
    # 中间结果 (用于断点恢复)
    marker_gene: Optional[str] = None
    marker_weight: Optional[str] = None
    gene_homolo_weight: Optional[str] = None
    topk_markers: Optional[str] = None
    celltype_weight: Optional[str] = None
    homolo2celltype: Optional[str] = None
    
    # 算法参数
    candidate_annotation: Optional[str] = None
    decay_factor: float = 0.7
    marker_weight_method: str = "prod"
    mode: str = "path"
    multihomolo: bool = True
    top_num: int = 30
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

_文档版本: 1.3_
_创建日期: 2026-04-13_
_更新日期: 2026-04-22_
