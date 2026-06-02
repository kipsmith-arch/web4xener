# Story 1.2: Xener算法环境初始化

Status: done

## Story

As a 系统,
I want 在Web应用启动时初始化Xener算法环境，使算法对象常驻内存,
so that 用户提交任务时可以快速调用算法进行分析。

## Acceptance Criteria

1. [Given] 后端服务启动
   [When] 应用初始化时(lifespan startup)
   [Then] 加载 .env 环境变量
   [And] 将 XENER_PATH 添加到 sys.path
   [And] 从环境变量获取 XENER_CONFIG 配置文件路径
   [And] 导入 xener 模块和 logger
   [And] 调用 Xener.init_from_yaml(xener_config) 初始化
   [And] 将 xener_ann 对象存储在应用状态中

2. [Given] Xener算法初始化完成
   [When] 初始化过程中
   [Then] 记录初始化日志 (使用 xener.utils.logger.logger)
   [And] 暴露可用组织类型列表: xener_ann.KG.available_organ_set
   [And] 暴露可用物种列表: list(xener_ann.blastdb.keys())
   [And] 确保算法对象在整个应用生命周期内保持可用

3. [Given] 应用关闭
   [When] lifespan shutdown
   [Then] 清理算法资源
   [And] 记录关闭日志

## Tasks / Subtasks

- [x] Task 1: 创建 Xener 算法初始化模块 (AC: 1)
  - [x] Subtask 1.1: 创建 backend/core/ 目录
  - [x] Subtask 1.2: 创建 xener_engine.py 模块
  - [x] Subtask 1.3: 实现单例模式的算法引擎类
- [x] Task 2: 集成到 FastAPI 应用 (AC: 1, 2)
  - [x] Subtask 2.1: 在 main.py 中导入算法引擎
  - [x] Subtask 2.2: 在 lifespan startup 中调用初始化
  - [x] Subtask 2.3: 添加初始化状态 API 端点
- [x] Task 3: 添加资源清理 (AC: 3)
  - [x] Subtask 3.1: 实现引擎关闭方法
  - [x] Subtask 3.2: 在 lifespan shutdown 中调用清理

## Dev Notes

### 技术实现要点 (基于 design.md 初始化代码)

```python
import os
import sys
from dotenv import load_dotenv
import scanpy as sc

# 1. 加载环境变量
load_dotenv()

# 2. 设置 XENER_PATH 到 sys.path
sys.path.append(os.getenv('XENER_PATH'))

# 3. 获取配置文件路径
xener_config = os.getenv('XENER_CONFIG')

# 4. 导入模块
from xener import Xener
from xener.utils.logger import add_file_handler, logger

# 5. 初始化算法引擎
xener_ann = Xener.init_from_yaml(xener_config)
```

**关键实现点：**

- **环境变量加载**: 使用 `load_dotenv()` 加载 .env 文件
- **XENER_PATH**: 需要将算法路径添加到 sys.path 以便导入 xener 模块
- **XENER_CONFIG**: 从环境变量获取算法配置文件路径 (yaml格式)
- **初始化方法**: 使用 `Xener.init_from_yaml(config_path)` 而非直接构造函数
- **日志记录**: 通过 `xener.utils.logger.logger` 记录初始化日志
- **应用状态存储**: 使用 FastAPI 的 app.state 存储 xener_ann 实例
- **单例模式**: 确保整个应用生命周期内只有一个 xener_ann 实例

### 可用数据来源 (从初始化后的对象获取)

- **组织类型列表**: `xener_ann.KG.available_organ_set` - 返回可用组织类型集合
- **物种列表**: `list(xener_ann.blastdb.keys())` - 返回BLAST数据库支持的物种列表

### 环境变量要求

根据 design.md 的 `.env` 配置示例：

```env
XENER_CONFIG=xener/init.yaml  # 算法配置文件路径
MAX_TIME_LIMITS=30             # 最大运行时间限制(分钟)
MAX_FILE_SIZE=1024             # 最大文件上传大小(MB)
MAX_QUEUE_LEN=10               # 最大任务队列长度
USER_DATA=user_data            # 用户数据目录
XENER_PATH=/path/to/xener      # xener算法库路径
```

### Project Structure Notes

- `backend/core/xener_engine.py` - Xener算法引擎模块，包含单例类和初始化逻辑
- `backend/main.py` - 集成算法初始化，使用lifespan管理启动和关闭
- `backend/api/routes/init.py` - 初始化状态API端点
- `.env` - 环境变量配置文件

### 文件创建规范

```
backend/
├── core/
│   └── xener_engine.py    # 算法引擎单例类
├── main.py                 # FastAPI应用入口
├── api/
│   └── routes/
│       └── init.py         # 初始化状态API端点
├── .env                    # 环境变量配置(参考 design.md)
```

### References

- Source: design.md#初始化环境
- Source: _bmad-output/planning-artifacts/epics.md#FR1
- Source: _bmad-output/planning-artifacts/prd.md
- Source: _bmad-output/planning-artifacts/architecture.md

## Dev Agent Record

### Agent Model Used

MiniMax-M2.5

### Debug Log References

### Completion Notes List

- ✅ Task 1.1: 创建 backend/core/ 目录和 __init__.py
- ✅ Task 1.2: 创建 xener_engine.py 模块，实现单例模式的 XenerEngine 类
- ✅ Task 1.3: 实现 initialize(), get_xener_ann(), get_available_organs(), get_available_species(), cleanup() 等方法
- ✅ Task 2.1: 在 main.py 中导入 get_xener_engine
- ✅ Task 2.2: 在 lifespan startup 中调用 xener_engine.initialize()，在 app.state 中存储引擎实例
- ✅ Task 2.3: 创建 backend/api/routes/init.py，添加 /api/init/status, /api/init/organs, /api/init/species 端点
- ✅ Task 3.1: XenerEngine.cleanup() 方法实现资源清理
- ✅ Task 3.2: 在 lifespan shutdown 中调用 cleanup()
- ✅ 更新 .env.example 添加 XENER_CONFIG 环境变量
- ✅ 更新 Settings 类添加 XENER_CONFIG 配置项

### File List

- backend/core/__init__.py
- backend/core/xener_engine.py
- backend/main.py
- backend/api/routes/init.py
- .env.example
