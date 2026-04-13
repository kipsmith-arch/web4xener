# Story 1.2: Xener算法环境初始化

Status: ready-for-dev

## Story

As a 系统,
I want 在Web应用启动时初始化Xener算法环境，使算法对象常驻内存,
So that 用户提交任务时可以快速调用算法进行分析。

## Acceptance Criteria

1. [Given] 后端服务启动
   [When] 应用初始化时(lifespan startup)
   [Then] 加载 xener-ann 库
   [And] 初始化知识图谱(KG)
   [And] 加载BLAST数据库
   [And] 将算法对象存储在应用状态中

2. [Given] Xener算法初始化完成
   [When] 初始化过程中
   [Then] 记录初始化日志
   [And] 暴露可用组织类型列表: xener_ann.KG.available_organ_set
   [And] 暴露可用物种列表: list(xener_ann.blastdb.keys())

3. [Given] 应用关闭
   [When] lifespan shutdown
   [Then] 清理算法资源
   [And] 记录关闭日志

## Tasks / Subtasks

- [ ] Task 1: 创建 Xener 算法初始化模块 (AC: 1)
  - [ ] Subtask 1.1: 创建 backend/core/ 目录
  - [ ] Subtask 1.2: 创建 xener_engine.py 模块
  - [ ] Subtask 1.3: 实现单例模式的算法引擎类
- [ ] Task 2: 集成到 FastAPI 应用 (AC: 1, 2)
  - [ ] Subtask 2.1: 在 main.py 中导入算法引擎
  - [ ] Subtask 2.2: 在 lifespan 中调用初始化
  - [ ] Subtask 2.3: 添加初始化状态 API 端点
- [ ] Task 3: 添加资源清理 (AC: 3)
  - [ ] Subtask 3.1: 实现引擎关闭方法
  - [ ] Subtask 3.2: 在 lifespan shutdown 中调用清理

## Dev Notes

### 技术实现要点
- 使用单例模式确保算法对象常驻内存
- xener-ann 库初始化需要加载知识图谱和BLAST数据库
- 应用状态 (app.state) 用于存储算法实例

### Project Structure Notes

- backend/core/xener_engine.py - Xener算法引擎
- backend/main.py - 集成算法初始化

### References

- Source: _bmad-output/planning-artifacts/epics.md#FR1
- Source: _bmad-output/planning-artifacts/prd.md
