---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8, 9]
lastStep: 9
status: 'updated'
updatedAt: '2026-06-01'
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
  - name: prd.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\prd.md
  - name: architecture.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\architecture.md
  - name: ux-design-specification.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\ux-design-specification.md
  - name: implementation-readiness-report.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\implementation-readiness-report-2026-04-13.md
  - name: sprint-change-proposal-2026-05-12.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\planning-artifacts\sprint-change-proposal-2026-05-12.md
  - name: deferred-work.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\deferred-work.md
  - name: epic-12-retro-2026-05-18.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\epic-12-retro-2026-05-18.md
---

# Xener生信算法Web应用 - Epic Breakdown

## Overview

本文档将PRD、UX设计和架构文档中的需求分解为可实现的Epic和Story。

## Requirements Inventory

### Functional Requirements

FR1: Web应用启动时初始化Xener算法环境，算法对象常驻内存
FR2: 用户通过Web界面上传h5ad和fasta文件
FR3: 用户选择组织类型(下拉菜单，范围: list(xener_ann.KG.available_organ_set))
FR4: 用户选择参考物种列表(多选下拉菜单，范围: list(xener_ann.blastdb.keys()))
FR5: 用户输入Cluster Key(文本输入，默认值leiden)
FR6: 用户输入任务标签(唯一标识，作为工作区文件夹名)
FR7: 系统根据标签在USER_DATA中创建工作区文件夹
FR8: 系统自动生成data_info.yaml配置文件
FR9: 系统管理任务队列(FIFO)，队列容量为MAX_QUEUE_LEN
FR10: 队列满时拒绝新任务并返回提示
FR11: 注释流程-初始化任务：创建输出目录，计算PCA/neighbors，执行leiden聚类和UMAP
FR12: 注释流程-获取标记基因：调用xener_ann.get_markers()
FR13: 注释流程-计算基因权重：根据marker_weight_method计算
FR14: 注释流程-同源映射：使用BLAST进行跨物种同源基因映射
FR15: 注释流程-获取top基因：筛选排名靠前的标记基因
FR16: 注释流程-细胞注释：执行细胞类型注释
FR17: 注释流程-保存结果：输出注释结果和UMAP可视化
FR18: 细分流程-簇选择：用户选择要细分的簇ID
FR19: 细分流程-细胞类型选择：用户选择两个候选细胞类型(不能相同)
FR20: 细分流程-执行细分：调用refine_single_cluster()
FR21: 结果展示-任务参数：显示任务的所有配置参数
FR22: 结果展示-UMAP可视化：展示细胞注释结果的UMAP图
FR23: 结果展示-簇选择器：下拉菜单选择不同簇
FR24: 结果展示-细胞类型权重：按init_weight降序展示权重表格
FR25: 结果展示-基因细胞类型关系图：展示XML格式的注释关系图
FR26: 结果展示-文件下载：支持下载xener_result.zip、celltype_weight.zip等
FR27: 系统启动时扫描USER_DATA重建任务队列
FR28: 任务超时处理：超过MAX_TIME_LIMITS强行停止任务
FR29: 错误处理：任何系统报错以message形式返回
FR30: 选中簇后UMAP高亮显示(其他簇显示为灰色)
FR31: 工作区目录结构规范：USER_DATA/{label}/下包含原始文件和output/子目录
FR32: 系统使用集中配置模块统一管理所有环境变量
FR33: 各模块通过 `from backend.core.config import settings` 访问配置
FR34: 禁止在 services/routes 模块中直接调用 `load_dotenv()`
FR35: 图谱API对外暴露，支持无鉴权访问
FR36: 封装 `get_genecount_kg` 和 `get_celltypecount_kg` 为 REST API
FR37: 封装 `get_gene2celltype_kg` 为 REST API
FR38: 封装 `get_celltype2celltype_kg` 为 REST API
FR39: 封装 `get_species_organ_cell` 为 REST API
FR40: 限流配置集中管理，通过环境变量配置无需代码修改
FR41: 实现IP并发控制，防止过度调用

### NonFunctional Requirements

NFR1: 页面加载时间 < 3秒
NFR2: 文件上传支持最大1024MB
NFR3: 最大运行时间30分钟(MAX_TIME_LIMITS)
NFR4: 最大队列长度10个任务(MAX_QUEUE_LEN)
NFR5: 同时只能运行一个注释任务
NFR6: 任务提交窗口所有元素无需滚动即可查看
NFR7: 错误信息以友好message形式返回
NFR8: 用户上传文件存储在独立工作区，不暴露敏感路径信息

### Additional Requirements

- 技术栈: FastAPI(后端) + Vue.js(前端) + Element Plus(UI组件库)
- 部署环境: Linux服务器(Ubuntu/CentOS)
- 使用ThreadPoolExecutor实现自定义任务队列
- Xener算法使用单例/全局模式常驻内存

**工作区目录结构 (基于design.md):**
```
USER_DATA/{label}/
├── {label}.h5ad          # 用户上传的h5ad文件
├── {xxx}.fasta           # 用户上传的fasta文件
├── data_info.yaml        # 任务配置文件
└── output/
    ├── xener_result.zip          # UMAP结果
    ├── celltype_weight.zip       # 细胞类型权重
    ├── homolo2celltype.zip      # 同源到细胞类型
    ├── markers.zip               # 标记基因
    ├── marker_weight.zip         # 基因权重
    ├── gene_homolo_weight.zip   # 同源基因权重
    ├── topk_markers.zip         # Top基因
    ├── task_config.yaml         # 最终配置
    ├── annotation/
    │   ├── cluster_0_gene2celltype.xml
    │   ├── cluster_1_gene2celltype.xml
    │   └── ...
    └── refine_output/
        ├── refine_04leaf guard cell-leaf mesophyll.zip
        └── ...
```

**新增前端可视化库 (基于implementation-readiness-report):**
- `umap-js` 或 `plotly.js` - UMAP可视化渲染
- `D3.js` 或 `Cytoscape.js` - 细胞类型关系图可视化

**新增实时通信 (基于implementation-readiness-report):**
- WebSocket (`/api/ws/status`) - 任务状态实时推送

**新增大文件支持 (基于implementation-readiness-report):**
- 分片上传支持 - 处理最大1024MB文件

### UX Design Requirements

UX-DR1: 主页面包含历史任务列表，每条任务显示提交时间、标签、组织、参考物种、状态
UX-DR2: 任务状态显示：成功/失败/进行中(含子步骤)/排队/超时
UX-DR3: 成功任务显示"浏览"按钮，点击弹出结果展示窗口
UX-DR4: 页面包含"提交任务"按钮，点击弹出任务提交窗口
UX-DR5: 任务提交窗口第一行：h5ad文件上传 + fasta文件上传(拖拽支持)
UX-DR6: 任务提交窗口第二行：组织类型下拉菜单 + 参考物种多选下拉菜单
UX-DR7: 任务提交窗口第三行：Cluster Key文本输入 + 任务标签文本输入
UX-DR8: 所有必填字段验证生效，错误提示友好
UX-DR9: 结果展示窗口分上下两部分：上半部分展示参数+UMAP，下半部分展示细分功能
UX-DR10: 簇选择器下拉菜单范围为xener_result[cluster_key].unique()
UX-DR11: 细胞类型权重表格按init_weight列递减排序
UX-DR12: 细分候选为两个纵向下拉菜单，范围为celltype_weight['celltype'].unique()
UX-DR13: 弹窗支持点击X按钮、点击遮罩、按Escape键关闭
UX-DR14: 弹窗打开时有淡入动画
UX-DR15: 按钮loading状态显示

### Technical Debt Requirements (Epic 13)

TD-FR1: 修复 Pre-existing Test Failures（~90 项）
   - 修复 fixture `client_with_temp_workspace` 在 test_results_api.py / test_refine_api.py 中的 `USER_DATA_PATH` → `settings.get_user_data_dir()`
   - 修复 test_task_service.py 中 patch USER_DATA_DIR 的测试
   - 修复 test_queue_reconstruction.py / test_task_resume.py 中的旧配置路径依赖
   - 修复 test_kg_api.py — `NameError: name 'kg_module' is not defined`
   - 修复 test_task_queue.py — 传字符串而非 TaskItem 对象
   - 修复 test_results_api.py — 错误消息中文改英文后未同步
   - 修复 test_websocket_manager.py — accept() 调用位置变化

TD-FR2: 清理 Code Review Deferred Items 中的中高优先级项
   - 修复 TOCTOU 竞态（配额检查 — create_task_record 先查后插非原子）
   - 修复非字符串 submit_time 迁移时静默丢数据
   - 修复 YAML 超时与子进程状态竞态

TD-FR3: 修复异步模式不一致
   - `_sync_task_status_to_db()` 在守护线程用 `asyncio.run()` 阻塞 worker 循环
   - `_broadcast_final_status()` 在锁外访问共享状态
   - `get_task_status` 同步/异步版本代码重复

TD-FR4: 补充集成测试
   - 添加端到端认证流程集成测试
   - 添加任务配额与过期清理的集成测试
   - 添加 Redis 降级场景测试
   - 添加可见性切换与角色过滤的端到端测试

### FR Coverage Map

| FR | Epic | Story |
|----|------|-------|
| FR1 | Epic 1: 项目基础设施 | Story 1.1 |
| FR2-FR8, FR31 | Epic 2: 任务提交与工作区管理 | Story 2.1-2.4 |
| FR9-FR10, FR29 | Epic 3: 任务队列管理 | Story 3.1-3.3 |
| FR11-FR17 | Epic 4: 注释流程实现 | Story 4.1-4.7 |
| FR18-FR20 | Epic 5: 细分流程实现 | Story 5.1-5.3 |
| FR21-FR26, FR30 | Epic 6: 结果展示与下载 | Story 6.1-6.6 |
| FR27-FR28 | Epic 7: 系统启动与队列重建 | Story 7.1-7.2 |
| FR22, FR25, FR30 | Epic 8: 前端可视化组件库 | Story 8.1-8.3 |
| UX-DR2 | Epic 9: 实时状态推送 | Story 9.1 |
| FR32-FR34 | Epic 10: 配置管理集中化 | Story 10.1-10.5 |
| FR35-FR41 | Epic 11: 图谱API封装模块 | Story 11.1-11.5 |
| TD-FR1~TD-FR4 | Epic 13: 技术债修复 | Story 13.1-13.4 |
| UX-DR-PROJECT | Epic 14: UI v2 全面重构 | Story 14.1-14.10 |
| TECH-DEBT | Epic 15: 技术债整理与代码质量加固 | Story 15.1-15.8 |

## Epic List

- Epic 1: 项目基础设施
- Epic 2: 任务提交与工作区管理
- Epic 3: 任务队列管理
- Epic 4: 注释流程实现
- Epic 5: 细分流程实现
- Epic 6: 结果展示与下载
- Epic 7: 系统启动与队列重建
- Epic 8: 前端可视化组件库
- Epic 9: 实时状态推送
- Epic 10: 配置管理集中化
- Epic 11: 图谱API封装模块 (新增)
- Epic 12: 用户系统
- Epic 13: 技术债修复
- Epic 14: UI v2 全面重构
- Epic 15: 技术债整理与代码质量加固

---

## Epic 1: 项目基础设施

建立项目开发环境，包括技术栈搭建、目录结构设计和基础配置。

### Story 1.1: 初始化项目结构和配置

As a 开发人员,
I want 创建项目目录结构和基础配置文件,
So that 团队成员可以在统一的环境中进行开发。

**Acceptance Criteria:**

**Given** 项目根目录为空
**When** 执行项目初始化脚本
**Then** 创建以下目录结构:
- backend/ (FastAPI后端)
- frontend/ (Vue.js前端)
- user_data/ (用户数据存储)
- 创建.env配置文件模板
**And** 创建package.json和requirements.txt依赖文件

**Given** 配置文件已创建
**When** 安装依赖并启动服务
**Then** 后端服务在8000端口启动成功
**And** 前端开发服务器可以访问

---

## Epic 2: 任务提交与工作区管理

实现用户文件上传、参数配置和工作区创建功能。

### Story 2.1: 用户文件上传功能

As a 用户,
I want 通过Web界面上传h5ad和fasta文件,
So that 系统可以获取分析所需的原始数据。

**Acceptance Criteria:**

**Given** 用户在任务提交窗口
**When** 拖拽文件到上传区域或点击选择文件
**Then** 显示文件名和文件大小
**And** 验证文件格式(.h5ad, .fa/.fasta)
**And** 验证文件大小不超过1024MB

**Given** 文件格式或大小不符合要求
**When** 用户尝试上传
**Then** 显示错误提示: "[格式错误] h5ad文件格式不正确" 或 "[文件过大] 上传文件超过1024MB限制"

### Story 2.2: 参数配置界面

As a 用户,
I want 填写组织类型、参考物种、Cluster Key和任务标签,
So that 系统可以正确执行注释分析。

**Acceptance Criteria:**

**Given** 任务提交窗口打开
**When** 页面加载完成
**Then** 组织类型下拉菜单显示所有可用选项(list(xener_ann.KG.available_organ_set))
**And** 参考物种多选下拉菜单显示所有可用选项(list(xener_ann.blastdb.keys()))
**And** 支持多选并显示已选计数
**And** Cluster Key输入框显示默认值"leiden"

**Given** 用户未选择组织类型
**When** 点击提交按钮
**Then** 显示错误提示: "请选择组织类型"

**Given** 用户未选择任何参考物种
**When** 点击提交按钮
**Then** 显示错误提示: "请至少选择一个参考物种"

**Given** 用户输入的任务标签已存在
**When** 点击提交按钮
**Then** 显示错误提示: "标签已存在"

### Story 2.3: 工作区创建和配置文件生成

As a 系统,
I want 根据用户提交的信息创建工作区并生成配置文件,
So that 任务可以被正确执行。

**Acceptance Criteria:**

**Given** 用户提交任务参数通过验证
**When** 后端接收到提交请求
**Then** 在USER_DATA目录下创建以标签命名的文件夹
**And** 将用户上传的h5ad文件保存为 {label}/{label}.h5ad
**And** 备份原始h5ad文件为 {label}/{label}_raw.h5ad
**And** 将用户上传的fasta文件保存为 {label}/{xxx}.fasta
**And** 创建output子目录 {label}/output/
**And** 生成data_info.yaml配置文件，包含:
- non_model_fasta: {label}/{xxx}.fasta (用户上传的fasta文件)
- non_model_h5ad: {label}/{label}.h5ad (用户上传的h5ad文件)
- outdir: {label}/output
- status: "queued"
- error_msg: ""
- organ: 用户选择的组织
- model_species: 用户选择的参考物种列表
- cluster_key: 用户输入的cluster key (默认为"leiden")

### Story 2.4: 大文件分片上传

As a 用户,
I want 上传大于100MB的大型h5ad和fasta文件,
So that 系统能够稳定接收大文件数据。

**Acceptance Criteria:**

**Given** 用户选择了大于100MB的文件
**When** 开始上传
**Then** 前端将文件分片(每片5MB)
**And** 逐片上传到后端
**And** 显示上传进度百分比

**Given** 上传过程中网络中断
**When** 用户重新选择相同文件
**Then** 前端检测已上传的分片
**And** 断点续传，从中断处分片继续

**Given** 文件上传完成
**When** 后端接收所有分片
**Then** 合并分片文件
**And** 验证文件完整性
**And** 继续正常的工作区创建流程

---

## Epic 3: 任务队列管理

实现任务队列管理、超时处理和容量限制。

### Story 3.1: 任务队列FIFO管理

As a 系统,
I want 管理任务队列按照FIFO顺序执行,
So that 任务按提交顺序依次处理。

**Acceptance Criteria:**

**Given** 系统运行中
**When** 新任务提交成功
**Then** 任务添加到队列末尾
**And** 系统按队列顺序依次执行任务
**And** 同一时刻只有一个注释任务在运行

**Given** 任务队列已满(10个任务)
**When** 用户提交新任务
**Then** 返回错误: "任务队列已满，请稍后重试"
**And** 不创建工作区

### Story 3.2: 任务状态跟踪和更新

As a 用户,
I want 实时查看任务执行状态和进度,
So that 了解分析进行到什么阶段。

**Acceptance Criteria:**

**Given** 任务在执行中
**When** 前端轮询获取任务状态
**Then** 返回当前步骤: init/get_markers/get_gene_weight/mapping/get_topk_gene/cell_annotation/saving
**And** 显示进度如 "[3/7] 计算基因权重"

**Given** 任务执行失败
**When** 算法抛出异常
**Then** 更新status为"failed"
**And** 将错误信息保存到error_msg字段

### Story 3.3: 任务超时处理

As a 系统,
I want 在任务超过最大运行时间后强行停止,
So that 防止任务无限期运行。

**Acceptance Criteria:**

**Given** 任务正在执行
**When** 执行时间超过30分钟(MAX_TIME_LIMITS)
**Then** 强制停止任务
**And** 更新status为"timeout"
**And** 记录错误信息到error_msg

---

## Epic 4: 注释流程实现

实现完整的7步注释流程。

### Story 4.1: 初始化任务步骤

As a 算法引擎,
I want 执行数据预处理步骤,
So that 为后续分析做好准备。

**Acceptance Criteria:**

**Given** 任务状态为"init"
**When** 开始执行初始化
**Then** 创建输出目录 {label}/output/
**And** 读取h5ad文件 (non_model_h5ad路径)
**And** 如果obsm没有X_pca，则执行sc.pp.pca()
**And** 如果obsp没有connectivities，则执行sc.pp.neighbors()
**And** 如果没有cluster_key，执行sc.tl.leiden()
**And** 如果obsm没有X_umap或维度不对，执行sc.tl.umap()
**And** 更新status为"get_markers"

### Story 4.2: 获取标记基因

As a 算法引擎,
I want 获取各聚类的标记基因,
So that 识别每个细胞类型的特征基因。

**Acceptance Criteria:**

**Given** 任务状态为"get_markers"
**When** 开始获取标记基因
**Then** 调用xener_ann.get_markers(adata, cluster_key)
**And** 保存结果到 {label}/output/markers.zip
**And** 更新config的marker_gene字段
**And** 更新status为"get_gene_weight"

### Story 4.3: 计算基因权重

As a 算法引擎,
I want 根据marker_weight_method计算基因权重,
So that 评估每个标记基因的重要性。

**Acceptance Criteria:**

**Given** 任务状态为"get_gene_weight"
**When** 开始计算基因权重
**Then** 读取marker_gene文件
**And** 调用xener_ann.get_gene_weight(marker_gene, method)
**And** 保存结果到 {label}/output/marker_weight.zip
**And** 更新config的marker_weight字段
**And** 更新status为"mapping"

### Story 4.4: 同源映射

As a 算法引擎,
I want 进行跨物种同源基因映射,
So that 将非模型物种的基因映射到模型物种。

**Acceptance Criteria:**

**Given** 任务状态为"mapping"
**When** 开始同源映射
**Then** 读取marker_weight和non_model_fasta
**And** 调用xener_ann.mapping(marker_weight, non_model_fasta, model_species, outdir)
**And** 保存结果到 {label}/output/gene_homolo_weight.zip
**And** 更新config的gene_homolo_weight字段
**And** 更新status为"get_topk_gene"

### Story 4.5: 获取Top基因

As a 算法引擎,
I want 筛选排名靠前的标记基因,
So that 筛选出最有价值的候选基因。

**Acceptance Criteria:**

**Given** 任务状态为"get_topk_gene"
**When** 开始获取Top基因
**Then** 读取gene_homolo_weight
**And** 调用xener_ann.get_topk_gene(gene_homolo_weight, k, multihomolo)
**And** 保存结果到 {label}/output/topk_markers.zip
**And** 更新config的topk_markers字段
**And** 更新status为"cell_annotation"

### Story 4.6: 细胞注释

As a 算法引擎,
I want 执行细胞类型注释,
So that 为每个细胞分配类型标签。

**Acceptance Criteria:**

**Given** 任务状态为"cell_annotation"
**When** 开始细胞注释
**Then** 读取topk_markers
**And** 调用xener_ann.cell_annotation()
**And** 创建 {label}/output/annotation/ 目录
**And** 保存celltype_weight.zip到 {label}/output/
**And** 保存homolo2celltype.zip到 {label}/output/
**And** 生成各簇的cluster_X_gene2celltype.xml到annotation目录
**And** 更新config的celltype_weight和homolo2celltype字段
**And** 更新status为"saving"

### Story 4.7: 保存结果

As a 算法引擎,
I want 保存最终的注释结果,
So that 用户可以查看和下载。

**Acceptance Criteria:**

**Given** 任务状态为"saving"
**When** 开始保存结果
**Then** 将cluster_key列和xener列写入adata.obs
**And** 生成UMAP坐标数据(UMAP_1, UMAP_2)
**And** 读取cluster_key和xener列
**And** 保存 {label}/output/xener_result.zip (包含UMAP坐标、cluster、xener列)
**And** 保存配置到 {label}/output/task_config.yaml
**And** 更新status为"finished"

---

## Epic 5: 细分流程实现

实现对特定细胞簇的细分分析功能。

### Story 5.1: 簇选择和细胞类型候选

As a 用户,
I want 选择要细分的簇和候选细胞类型,
So that 指定细分分析的目标。

**Acceptance Criteria:**

**Given** 结果展示窗口打开
**When** 页面加载
**Then** 簇选择下拉菜单显示所有可用簇ID(xener_result[cluster_key].unique())

**Given** 用户选择了一个簇
**When** 簇选择变化
**Then** 刷新细胞类型权重表格
**And** 刷新细胞类型关系图

**Given** 用户在两个下拉菜单中选择了候选细胞类型
**When** 两个选择不同时
**Then** 启用"生成细分"按钮

### Story 5.2: 执行细分分析

As a 用户,
I want 点击生成按钮后执行细分分析,
So that 获得细分的细胞类型结果。

**Acceptance Criteria:**

**Given** 用户选择了簇ID和两个候选细胞类型
**When** 点击"生成细分"按钮
**Then** 显示loading状态
**And** 调用后端API执行refine_single_cluster()
**And** 创建 {label}/output/refine_output/ 目录
**And** type_str = '-'.join(sorted(celltypes))，按字母排序
**And** 保存细分结果到 {label}/output/refine_output/refine_{cluster}4{type_str}.zip
**And** 展示细分后的UMAP图
**And** 提供下载链接

### Story 5.3: 细分结果展示

As a 用户,
I want 查看细分后的UMAP结果,
So that 了解细胞亚群分布。

**Acceptance Criteria:**

**Given** 细分分析完成
**When** 加载细分结果
**Then** 读取 {label}/output/refine_output/refine_{cluster}4{type_str}.zip
**And** 渲染细分后的UMAP图
**And** 展示细分后的细胞类型分布

---

## Epic 6: 结果展示与下载

实现任务结果的可视化展示和文件下载。

### Story 6.1: 任务参数展示

As a 用户,
I want 查看任务的完整配置参数,
So that 了解分析使用的参数设置。

**Acceptance Criteria:**

**Given** 结果展示窗口打开
**When** 页面加载
**Then** 显示以下参数:
- 提交时间
- 任务标签
- 组织类型
- 参考物种列表
- Cluster Key

### Story 6.2: UMAP可视化展示

As a 用户,
I want 查看细胞注释结果的UMAP图,
So that 直观了解细胞类型分布。

**Acceptance Criteria:**

**Given** 任务已完成
**When** 加载结果展示窗口
**Then** 读取 {label}/output/xener_result.zip 中的UMAP坐标
**And** 使用细胞类型(xener列)着色渲染UMAP散点图
**And** 显示图例说明颜色对应的细胞类型
**And** 支持鼠标悬停显示细胞信息

### Story 6.3: 簇高亮显示

As a 用户,
I want 选择特定簇后高亮显示,
So that 聚焦查看特定细胞群体。

**Acceptance Criteria:**

**Given** 用户在结果展示窗口
**When** 选择某个簇ID
**Then** UMAP图中选中簇的细胞显示对应颜色
**And** 其他簇的细胞显示为灰色

### Story 6.4: 细胞类型权重表格

As a 用户,
I want 查看每个簇的细胞类型权重,
So that 了解注释的置信度。

**Acceptance Criteria:**

**Given** 用户选择了某个簇
**When** 页面刷新
**Then** 显示 {label}/output/celltype_weight.zip 中的表格
**And** 按init_weight列降序排列
**And** 显示列: celltype, init_weight, cluster_count

### Story 6.5: 细胞类型关系图展示

As a 用户,
I want 查看选中簇的细胞类型关系图,
So that 了解注释的详细信息。

**Acceptance Criteria:**

**Given** 用户选择了某个簇
**When** 页面刷新
**Then** 读取 {label}/output/annotation/cluster_{id}_gene2celltype.xml
**And** 渲染细胞类型关系图
**And** 展示节点和边的关系

### Story 6.6: 文件下载功能

As a 用户,
I want 下载分析结果文件,
So that 可以在其他工具中进一步分析。

**Acceptance Criteria:**

**Given** 结果展示窗口打开
**When** 用户点击下载按钮
**Then** 提供以下文件下载:
- {label}/output/xener_result.zip (主结果)
- {label}/output/celltype_weight.zip (细胞类型权重)
- {label}/output/annotation/cluster_{id}_gene2celltype.xml (关系图)
- {label}/output/refine_output/refine_*.zip (细分结果)

---

## Epic 7: 系统启动与队列重建

实现系统启动时的队列恢复和状态管理。

### Story 7.1: 任务队列重建

As a 系统,
I want 在启动时扫描历史任务恢复队列状态,
So that 可以继续执行未完成的任务。

**Acceptance Criteria:**

**Given** 系统启动
**When** 扫描USER_DATA目录下所有任务文件夹
**Then** 读取每个任务的data_info.yaml
**And** 根据status字段判断任务状态:
- status="finished" → 状态="成功"
- error_msg不为空 → 状态="失败"
- status≠"finished"且error_msg为空 → 状态="正在运行"
- status="timeout" → 状态="运行超时"
- 无status字段 → 状态="正在排队"
**And** 将正在运行和排队的任务加入执行队列

### Story 7.2: 启动时恢复任务执行

As a 系统,
I want 在队列重建后自动执行未完成的任务,
So that 用户无需手动重启任务。

**Acceptance Criteria:**

**Given** 队列重建完成
**When** 有状态为"正在运行"或"正在排队"的任务
**Then** 按队列顺序自动执行这些任务
**And** 正在运行的任务从断点继续
**And** 正在排队的任务开始执行

---

## Epic 8: 前端可视化组件库

实现UMAP可视化和细胞类型关系的可视化组件。

### Story 8.1: UMAP可视化组件

As a 前端开发人员,
I want 实现UMAP可视化渲染组件,
So that 用户可以直观查看细胞类型分布。

**Acceptance Criteria:**

**Given** 后端返回UMAP坐标数据
**When** UmapViewer组件加载数据
**Then** 使用umap-js或plotly.js渲染2D散点图
**And** 根据细胞类型着色显示不同颜色
**And** 右侧显示颜色与细胞类型的映射图例
**And** 支持鼠标悬停显示细胞详细信息

**Given** UMAP图已渲染
**When** 用户进行交互操作
**Then** 支持缩放(鼠标滚轮)
**And** 支持平移(拖拽)
**And** 支持框选放大

**Given** 用户点击下载按钮
**When** 触发下载
**Then** 将当前视图导出为PNG格式图片

### Story 8.2: 细胞类型关系图组件

As a 前端开发人员,
I want 实现细胞类型关系图可视化组件,
So that 用户可以查看注释关系网络。

**Acceptance Criteria:**

**Given** 后端返回XML格式的注释关系图数据
**When** CelltypeCelltypeGraph组件加载数据
**Then** 使用D3.js或Cytoscape.js解析并渲染图结构
**And** 节点表示细胞类型（仅展示type="celltype"的节点），边表示细胞类型之间的关系
**And** 节点大小表示权重
**And** 节点悬停显示详细信息(基因名、关联细胞类型、权重值)

**Given** 关系图已渲染
**When** 用户进行交互操作
**Then** 支持鼠标滚轮缩放
**And** 支持拖拽平移
**And** 支持拖拽调整节点位置

### Story 8.3: 簇高亮显示功能

As a 用户,
I want 在UMAP图中高亮显示选中的簇,
So that 聚焦查看特定细胞群体。

**Given** UMAP图已渲染
**When** 用户选择某个簇ID
**Then** 选中簇的细胞保持原有颜色
**And** 未选中簇的细胞显示为灰色(降低透明度)
**And** 高亮效果平滑过渡(200ms)

**Given** 多个簇需要对比
**When** 用户取消选择
**Then** 恢复所有簇正常颜色显示

---

## Epic 9: 实时状态推送

实现任务状态的实时推送，让用户无需刷新页面即可获取最新进度。

### Story 9.1: WebSocket实时状态推送

As a 用户,
I want 实时查看任务执行进度,
So that 无需手动刷新页面即可获取最新状态。

**Acceptance Criteria:**

**Given** 用户提交任务后
**When** 任务开始执行
**Then** 前端建立WebSocket连接到 `/api/ws/status`
**And** 后端在每个步骤完成时主动推送状态更新

**Given** 后端推送状态更新
**When** 前端收到WebSocket消息
**Then** 解析消息内容(当前步骤、总步骤数、进度百分比)
**And** 更新任务卡片显示: "[3/7] 计算基因权重"
**And** 显示进度条

**Given** WebSocket连接断开
**When** 网络异常或服务器重启
**Then** 前端自动尝试重连(最多3次)
**And** 重连失败后降级为轮询模式(每5秒请求/api/tasks/{id}/status)

**Given** 任务执行完成或失败
**When** 后端推送最终状态
**Then** 前端显示最终状态(成功/失败/超时)
**And** 关闭WebSocket连接

---

## Epic 10: 配置管理集中化

将分散在各模块的环境变量加载统一到集中配置模块，消除重复 `load_dotenv()` 调用，实现配置的单点管理。

### Story 10.1: 创建集中配置模块

As a 开发人员,
I want 创建 `backend/core/config.py` 配置模块,
So that 所有环境变量有统一的入口。

**Acceptance Criteria:**

**Given** 项目后端目录 `backend/`
**When** 创建 `backend/core/config.py`
**Then** 使用 Pydantic Settings 管理配置
**And** 在模块顶部调用 `load_dotenv()` 一次
**And** 定义 `Settings` 类包含所有环境变量
**And** 导出全局 `settings` 实例

**配置字段映射:**
```python
class Settings(BaseSettings):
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
```

### Story 10.2: 迁移 main.py 使用集中配置

As a 开发人员,
I want 迁移 `backend/main.py` 使用集中配置,
So that 消除该文件的独立 `load_dotenv()` 调用。

**Acceptance Criteria:**

**Given** `backend/main.py` 存在 `load_dotenv()` 调用
**When** 迁移到集中配置
**Then** 移除 `from dotenv import load_dotenv`
**And** 移除 `load_dotenv()` 调用
**And** 添加 `from backend.core.config import settings`
**And** 所有 `os.getenv()` 替换为 `settings.对应字段`

### Story 10.3: 迁移 services 模块使用集中配置

As a 开发人员,
I want 迁移 `backend/services/` 下所有模块使用集中配置,
So that 消除 services 层的重复配置加载。

**Acceptance Criteria:**

**Given** 以下文件存在 `load_dotenv()` 调用:
- `backend/services/config_service.py`
- `backend/services/file_handler.py`
- `backend/services/task_service.py`
- `backend/services/scheduler/task_runner.py`
- `backend/services/annotation_workflow.py`
- `backend/services/refine_service.py`

**When** 迁移每个文件到集中配置
**Then** 移除各文件中的 `from dotenv import load_dotenv`
**And** 移除各文件中的 `load_dotenv()` 调用
**And** 添加 `from backend.core.config import settings`
**And** 所有 `os.getenv()` 替换为 `settings.对应字段`

### Story 10.4: 迁移 api/routes 模块使用集中配置

As a 开发人员,
I want 迁移 `backend/api/routes/` 下所有模块使用集中配置,
So that 消除 API 路由层的重复配置加载。

**Acceptance Criteria:**

**Given** 以下文件可能存在 `os.getenv()` 调用:
- `backend/api/routes/tasks.py`
- `backend/api/routes/results.py`
- `backend/api/routes/refine.py`

**When** 迁移每个文件到集中配置
**Then** 检查并移除任何 `from dotenv import load_dotenv`
**And** 移除任何 `load_dotenv()` 调用
**And** 添加 `from backend.core.config import settings`
**And** 所有 `os.getenv()` 替换为 `settings.对应字段`

### Story 10.5: 验证配置迁移完成

As a 开发人员,
I want 验证所有 `load_dotenv()` 调用已被移除,
So that 确保配置管理符合架构规范。

**Acceptance Criteria:**

**Given** 配置迁移完成后
**When** 执行代码扫描
**Then** `backend/core/config.py` 包含唯一的 `load_dotenv()` 调用
**And** 所有其他 `.py` 文件不包含 `load_dotenv()` 调用
**And** 所有模块通过 `from backend.core.config import settings` 访问配置

**扫描命令验证:**
```bash
grep -r "load_dotenv" backend/ --include="*.py"
# 应仅返回 backend/core/config.py
```

---

## Epic 11: 图谱API封装模块

将知识图谱 KG 的查询方法封装为 REST API，对外暴露供前端及外部系统调用，同时实现 IP 并发控制。

### Story 11.1: 计数类接口封装

As an API调用者,
I want 通过 REST API 获取细胞类型的基因计数和基因的细胞类型计数,
So that 可以在前端展示和外部调用中获取图谱的统计信息。

**Acceptance Criteria:**

**Given** API服务运行中
**When** 调用 `GET /api/kg/genecount/{celltype}`
**Then** 返回该细胞类型的基因计数，格式 `{ "count": <int> }`

**Given** API服务运行中
**When** 调用 `GET /api/kg/celltypecount/{gene}`
**Then** 返回该基因的细胞类型计数，格式 `{ "count": <int> }`

**Given** 请求的 celltype 或 gene 不存在
**When** 调用对应接口
**Then** 返回 `404 Not Found`，错误信息提示资源不存在

### Story 11.2: 基因-细胞类型图谱查询接口

As an API调用者,
I want 查询基因与细胞类型之间的关联关系,
So that 获取图谱中基因与细胞类型的关联矩阵。

**Acceptance Criteria:**

**Given** API服务运行中
**When** 调用 `GET /api/kg/gene2celltype`
**Then** 支持以下查询参数:
- `homolo_nodes`: `list[str]` (可选)
- `organ`: `str` (可选)
- `resolution`: `"Cell" | "Tissue"` (默认 "Cell")
- `condidate_type`: `list[str]` (可选)
**And** 返回格式（稀疏矩阵使用 CSR JSON 序列化）:
```json
{
  "genes": ["gene1", "gene2", ...],
  "celltypes": ["celltype1", "celltype2", ...],
  "matrix": {
    "format": "csr",
    "data": [1.5, 2.3, ...],
    "indices": [0, 2, 5, ...],
    "indptr": [0, 2, 3, ...],
    "shape": [100, 200]
  }
}
```

**Given** resolution 参数为非法值
**When** 调用接口
**Then** 返回 `400 Bad Request`

### Story 11.3: 细胞类型-细胞类型关系查询接口

As an API调用者,
I want 查询细胞类型之间的关系,
So that 获取细胞类型之间的关联图谱。

**Acceptance Criteria:**

**Given** API服务运行中
**When** 调用 `GET /api/kg/celltype2celltype`
**Then** 支持以下查询参数:
- `nodes`: `list[str]` (必填)
- `symmetric`: `bool` (默认 false)
- `max_step`: `int` (默认 1)
**And** 返回格式（稀疏矩阵使用 CSR JSON 序列化）:
```json
{
  "matrix": {
    "format": "csr",
    "data": [1.5, 2.3, ...],
    "indices": [0, 2, 5, ...],
    "indptr": [0, 2, 3, ...],
    "shape": [50, 50]
  },
  "nodes": ["celltype1", "celltype2", ...]
}
```

**Given** 未提供 nodes 参数
**When** 调用接口
**Then** 返回 `400 Bad Request`

### Story 11.4: 物种-器官-细胞层级数据接口

As an API调用者,
I want 获取物种-器官-细胞的层级结构数据,
So that 了解图谱中支持的物种、器官和细胞类型组织层次。

**Acceptance Criteria:**

**Given** API服务运行中
**When** 调用 `GET /api/kg/species-organ-cell`
**Then** 返回格式（DataFrame 使用列式 JSON）:
```json
{
  "data": {
    "species": ["Oryza_sativa", "Triticum_aestivum", ...],
    "organ": ["Leaf", "Root", ...],
    "cell": ["mesophyll", "guard cell", ...]
  }
}
```
**And** 包含所有可用的物种、器官和细胞类型列表

### Story 11.5: IP并发控制中间件

As an 系统管理员,
I want 实现API的IP并发控制,
So that 防止外部过度调用影响服务质量。

**Acceptance Criteria:**

**Given** 图谱API对外暴露
**When** 实现并发控制中间件
**Then** 使用 `slowapi` 或自定义中间件实现 IP 限流
**And** 支持配置单IP请求频率阈值
**And** 支持配置单IP并发连接数阈值
**And** 全局 API 超时时间设置为 30 秒

**限流配置字段（新增到 Settings）:**
```python
# backend/core/config.py
class Settings(BaseSettings):
    # ... 现有配置 ...
    # 限流配置
    api_rate_limit: str = "100/minute"   # 请求频率
    api_concurrency: int = 10            # 并发连接数
    api_timeout: int = 30               # 超时秒数
```

**Given** 请求超出 IP 限制
**When** 调用 API
**Then** 返回 `429 Too Many Requests`
**And** 响应头包含 `Retry-After` 字段提示重试时间

**Given** 请求处理超时
**When** API 处理时间超过 30 秒
**Then** 返回 `504 Gateway Timeout`

**Given** 修改限流阈值
**When** 运维人员更新环境变量
**Then** 无需修改代码，重启服务即可生效（通过 `settings.api_rate_limit` 等字段）

---

## Epic 12: 用户系统

### 需求清单（2026-05-12 提取）

**功能需求：**

FR-USER-1: 三种身份模式——公共账户（未登录）、个人账户（验证码登录，首次即注册）、管理员（ADMIN_EMAILS + bcrypt）

FR-USER-2: 邮箱验证码鉴权：发送6位数字 → 10分钟有效 → 校验签发JWT；首次使用自动创建账户

FR-USER-3: 管理员登录前端UI完全一致，后端不发送邮件，code按bcrypt校验ADMIN_PASSWORD_HASH

FR-USER-4: JWT（7天过期）通过 Authorization: Bearer 携带；登出将JWT加入Redis黑名单

FR-USER-5: 认证可选，未登录=公共账户，无token不返回401

FR-USER-6: 公共账户仅public；登录用户默认private，toggle切换public时提示

FR-USER-7: 任务所有者可在卡片上随时切换可见性（PATCH /api/tasks/{id}/visibility）

FR-USER-8: 单一列表，public排前private排后，标签+卡片色调区分

FR-USER-9: 每用户10任务上限：公共超限删最旧，个人超限提示手动删

FR-USER-10: 任务7天过期清理（finished/failed/queued，不含running）

FR-USER-11: private任务过期前3天和1天邮件通知

FR-USER-12: 每小时定时扫描过期任务

FR-USER-13: 认证失败统一提示"验证码错误或已过期"

FR-USER-14: 管理员登录跳转后台示例页

FR-USER-15: send-code限流：每email 60秒内1次

**非功能需求：**

NFR-USER-1: JWT HMAC-SHA256签名，密钥通过JWT_SECRET配置

NFR-USER-2: 管理员密码bcrypt哈希，通过ADMIN_PASSWORD_HASH配置

NFR-USER-3: SMTP凭据通过环境变量配置

NFR-USER-4: Redis不可用时认证中间件降级（跳过黑名单检查）

NFR-USER-5: 任务列表Redis缓存（TTL 60s），读取穿透模式

NFR-USER-6: PostgreSQL连接池：pool_size=10, max_overflow=20

NFR-USER-7: Redis socket_timeout=1s，异常降级不阻塞

NFR-USER-8: 未登录用户无需任何操作即可使用基本功能

**架构约束：**

AR-01: 中间件顺序 timeout → rate_limit → auth → slowapi(仅auth路由) → handler

AR-02: 认证架构路径C：Depends注入数据，require_auth/require_owner在handler内调用

AR-03: PostgreSQL覆盖所有任务数据，YAML降级为引擎瞬态输入

AR-04: 现有YAML任务需迁移脚本导入PostgreSQL（user_id=NULL, visibility=public）

AR-05: 前端认证状态模块作用域响应式单例（useAuth composable）

AR-06: 后台任务直接从AsyncSessionLocal()获取会话，不使用FastAPI Depends

AR-07: 所有修改端点后端强制验证所有权

**UX设计需求：**

UX-DR-01: 头部增加用户状态区——未登录"登录"按钮，已登录邮箱+登出

UX-DR-02: 登录弹窗：邮箱输入 + 发送验证码（60s倒计时）+ 验证码输入 + 登录

UX-DR-03: 任务提交窗口增加可见性toggle——公共账户隐藏，登录默认private

UX-DR-04: toggle切换public时弹出确认提示

UX-DR-05: 任务卡片public/private标签 + 色调区分（public灰色，private蓝色）

UX-DR-06: 任务卡片可见性开关（仅所有者可见）

UX-DR-07: 管理员登录后跳转后台示例页

UX-DR-08: 公共账户提交任务时显示提示（非拦截）

UX-DR-09: 登录/登出保留当前页面状态

### FR 覆盖映射

| FR | Story | 说明 |
|----|-------|------|
| FR-USER-1 (三种身份) | 12.1, 12.2, 12.8 | User模型 + 认证 + 管理员 |
| FR-USER-2 (验证码鉴权) | 12.2, 12.3 | send-code + login |
| FR-USER-3 (管理员登录) | 12.2, 12.8 | 后端不发送邮件 + 后台页面 |
| FR-USER-4 (JWT + 黑名单) | 12.3, 12.4 | login 签发 + middleware 校验 |
| FR-USER-5 (认证可选) | 12.4 | get_current_user 返回 None |
| FR-USER-6 (提交可见性) | 12.5, 12.11 | visibility 字段 + 前端 toggle |
| FR-USER-7 (切换可见性) | 12.5, 12.10 | PATCH API + 卡片 toggle |
| FR-USER-8 (列表区分) | 12.10, 12.14 | 排序 + 标签 + 色调 |
| FR-USER-9 (任务配额) | 12.6 | 10上限规则 |
| FR-USER-10 (过期清理) | 12.7 | 7天 + status 过滤 |
| FR-USER-11 (邮件通知) | 12.7 | 3天前 + 1天前 |
| FR-USER-12 (定时扫描) | 12.7 | 每小时 |
| FR-USER-13 (统一错误) | 12.2, 12.3 | "验证码错误或已过期" |
| FR-USER-14 (管理员后台) | 12.8 | 管理后台示例页 |
| FR-USER-15 (send-code限流) | 12.2 | email 60s/次 |
| UX-DR-01 (用户状态区) | 12.9 | useAuth + App.vue |
| UX-DR-02 (登录弹窗) | 12.9 | LoginModal.vue |
| UX-DR-03 (提交toggle) | 12.11 | TaskSubmitModal 适配 |
| UX-DR-04 (切换提示) | 12.11 | 确认弹窗 |
| UX-DR-05 (卡片标签+色调) | 12.10 | App.vue 任务卡片 |
| UX-DR-06 (卡片开关) | 12.10 | 可见性 toggle |
| UX-DR-07 (后台页面) | 12.8 | 管理后台路由 |
| UX-DR-08 (公共提示) | 12.11 | 非登录提交提示 |
| UX-DR-09 (状态保留) | 12.9 | useAuth 不刷新页面 |

---

## Epic 12: 用户系统

**目标：** 为用户提供注册、登录、任务归属与可见性控制的完整身份系统。不强制登录，未登录用户以公共账户使用。

**FR覆盖：** FR-USER-1 ~ FR-USER-15
**Story总数：** 12 个新增 + 2 个适配

### 实施阶段

**Phase 1 (基础设施)：** 12.1 → 12.2 → 12.3 → 12.4（后端认证基础）
**Phase 2 (业务适配)：** 12.5 → 12.6 → 12.7 → 12.13 → 12.14（任务关联+配额+清理）
**Phase 3 (前端+管理)：** 12.8 → 12.9 → 12.10 → 12.11 → 12.12（UI + 迁移）

---

### Story 12.1: PostgreSQL 数据库初始化与数据模型

As a 系统管理员,
I want 系统启动时自动初始化 PostgreSQL 数据库并创建 users/tasks/verification_codes 表,
So that 用户系统和任务元数据有持久化的关系型存储。

**Acceptance Criteria:**

**Given** 系统启动且 `.env` 中 DATABASE_URL 配置正确
**When** 应用启动事件触发
**Then** SQLAlchemy `create_all` 创建 users、verification_codes、tasks 表（如不存在）
**And** 数据库连接池初始化（pool_size=10, max_overflow=20）

**Given** Redis URL 配置正确
**When** 系统启动
**Then** Redis 异步客户端初始化（socket_timeout=1s, socket_connect_timeout=1s）

**Given** `user_data/` 目录中存在现有任务的 `data_info.yaml` 文件
**When** 系统启动
**Then** 迁移脚本扫描所有现有任务，将其插入 PostgreSQL `tasks` 表（user_id=NULL, visibility='public'）
**And** 迁移脚本为幂等操作——重复执行不产生重复数据

**Given** 数据库连接失败
**When** 系统启动
**Then** 记录错误日志并退出（`sys.exit(1)`）

**Implemented by:** `backend/core/database.py`, `backend/models/user.py`, `backend/models/verification_code.py`, `backend/models/task.py`, `backend/core/config.py`

---

### Story 12.2: 发送验证码接口

As a 访客用户,
I want 输入邮箱后收到 6 位数字验证码邮件,
So that 我可以用来登录系统。

**Acceptance Criteria:**

**Given** 用户输入邮箱 `user@example.com`（非管理员邮箱）
**When** 调用 `POST /api/auth/send-code` 且该邮箱 60 秒内未发送过验证码
**Then** 生成 6 位随机数字验证码，存入 Redis `verify:{email}`（TTL 600秒）
**And** 通过 SMTP 发送包含验证码的邮件
**And** 在 Redis 中设置 `rate:send_code:{email}`（TTL 60秒）限制频率
**And** 返回 `{success: true, message: "验证码已发送"}`

**Given** 用户输入邮箱属于 `ADMIN_EMAILS` 配置
**When** 调用 `POST /api/auth/send-code`
**Then** 不实际发送邮件，但仍设置 Redis 频率限制
**And** 返回与普通用户完全相同的成功响应

**Given** 用户 60 秒内重复调用 send-code
**When** 调用 `POST /api/auth/send-code`
**Then** 返回 400 "请稍后再试"

**Given** 邮箱格式无效
**When** 调用 `POST /api/auth/send-code`
**Then** 返回 400 "邮箱格式无效"

**Given** SMTP 服务不可用（非管理员邮箱）
**When** 发送验证码
**Then** 返回 500 "邮件发送失败，请稍后重试"

**Implemented by:** `backend/api/routes/auth.py`, `backend/models/auth_schemas.py`, `backend/services/user_service.py`, `backend/services/email_service.py`

---

### Story 12.3: 登录/登出接口

As a 用户,
I want 输入邮箱和验证码（或管理员密码）后登录系统获得 JWT token,
So that 系统可以识别我的身份。

**Acceptance Criteria:**

**Given** 普通用户已获取验证码（Redis 中存在 `verify:{email}`）
**When** 调用 `POST /api/auth/login` 并输入正确的验证码
**Then** 校验通过，删除 Redis 中的验证码（一次性使用）
**And** 若用户不存在则自动创建 User 记录（email, is_admin=False）
**And** 签发 JWT token（含 user_id, email, is_admin，7天过期）
**And** 返回 `{success: true, data: {token, user}}`

**Given** 管理员邮箱调用 login，code 字段为正确的管理员密码
**When** 后端检测到邮箱属于 ADMIN_EMAILS
**Then** 将 code 与 ADMIN_PASSWORD_HASH 作 bcrypt 比对
**And** 签发含 `is_admin: true` 的 JWT
**And** 前端交互与普通用户完全一致

**Given** 验证码错误或已过期，或管理员密码错误
**When** 调用 `POST /api/auth/login`
**Then** 返回 401，detail 统一为 "验证码错误或已过期"
**And** 不区分失败原因，不暴露账户是否存在

**Given** 用户已登录（持有有效 JWT）
**When** 调用 `POST /api/auth/logout`
**Then** 将 JWT 的 SHA256 哈希加入 Redis 黑名单 `blacklist:{hash}`，TTL = token 剩余有效时间
**And** 返回 `{success: true, message: "已登出"}`

**Given** login 端点被同一 email 连续调用超过 5 次/分钟
**When** 第 6 次调用
**Then** 返回 429 Too Many Requests

**Implemented by:** `backend/api/routes/auth.py`, `backend/models/auth_schemas.py`, `backend/services/user_service.py`

---

### Story 12.4: 认证中间件

As a 系统,
I want 每个 HTTP 请求可选地解析 JWT 以识别用户身份,
So that 后端端点可以区分公共账户和个人账户，且未登录用户不被拒绝。

**Acceptance Criteria:**

**Given** 请求携带 `Authorization: Bearer <valid_jwt>`
**When** 中间件 `get_current_user` 执行
**Then** 解码 JWT，检查 Redis 黑名单（如 Redis 不可用则跳过黑名单检查）
**And** 从 PostgreSQL 查询 User 对象，注入为 `request.user`
**And** 黑名单中的 token 视为未认证（返回 None）

**Given** 请求不带 Authorization 头
**When** 中间件执行
**Then** `request.user` = None（公共账户），不返回 401

**Given** 请求携带过期或无效的 JWT
**When** 中间件执行
**Then** `request.user` = None，不返回 401，不抛出异常

**Given** Redis 不可用（连接超时）
**When** 中间件检查黑名单
**Then** 跳过黑名单检查（信任 JWT），不阻塞请求
**And** 记录警告日志

**Given** 端点不需要认证
**When** 路由处理器声明 `user: Optional[User] = Depends(get_current_user)`
**Then** user 为 None 时端点正常执行（如 `GET /api/tasks` 返回公共任务）

**Implemented by:** `backend/middleware/auth.py`

---

### Story 12.5: 任务-用户关联与可见性切换

As a 登录用户,
I want 我的任务关联我的用户 ID，并能随时切换任务的 public/private 可见性,
So that 我可以控制哪些任务对他人可见。

**Acceptance Criteria:**

**Given** 登录用户提交任务
**When** TaskService 创建任务记录
**Then** PostgreSQL `tasks` 表中 `user_id` = 当前用户 ID，`visibility` = 提交时指定的值
**And** 引擎执行前从 PostgreSQL 生成临时 `data_info.yaml`

**Given** 公共账户提交任务
**When** TaskService 创建任务记录
**Then** `user_id` = NULL，`visibility` = 'public'

**Given** 任务所有者调用 `PATCH /api/tasks/{id}/visibility` 并传入 `{visibility: "private"}`
**When** 后端处理请求
**Then** `require_auth(user)` 验证登录
**And** `require_owner(task, user)` 验证 `task.user_id == user.id or user.is_admin`
**And** 更新 tasks 表中 visibility 字段
**And** 返回更新后的任务信息

**Given** 非所有者调用 `PATCH /api/tasks/{id}/visibility`
**When** 后端处理请求
**Then** 返回 403 "无权操作此任务"

**Given** 未登录用户调用 `PATCH /api/tasks/{id}/visibility`
**When** 后端处理请求
**Then** 返回 401 "请先登录"

**Implemented by:** `backend/services/task_service.py`, `backend/models/task_schemas.py`, `backend/api/routes/tasks.py`

---

### Story 12.6: 任务配额管理

As a 系统,
I want 强制每用户最多 10 个任务的配额限制,
So that 系统资源被公平分配。

**Acceptance Criteria:**

**Given** 公共账户已有 10 个 public 任务（user_id=NULL）
**When** 公共账户提交第 11 个任务
**Then** 系统自动删除最早提交（submit_time 最小）的公共任务及其工作区文件
**And** 新任务成功创建

**Given** 个人账户已有 10 个任务（任意 visibility）
**When** 个人账户尝试提交第 11 个任务
**Then** 返回 400 "任务数量已达上限（10个），请删除部分任务后再提交"
**And** 不自动删除个人账户的任务

**Given** 个人账户有 9 个任务
**When** 提交新任务
**Then** 任务成功创建，不触发任何限制

**Given** 管理员账户
**When** 提交任务
**Then** 同样受 10 个任务配额限制

**Implemented by:** `backend/services/task_service.py`

---

### Story 12.7: 任务过期清理调度

As a 系统,
I want 定时扫描并清理超过 7 天的过期任务,
So that 存储空间不被无限占用，用户收到及时的过期提醒。

**Acceptance Criteria:**

**Given** 任务状态为 `finished`、`failed` 或 `queued`，且 submit_time 超过 7 天
**When** CleanupService 每小时扫描执行
**Then** 删除该任务的 PostgreSQL 记录和工作区文件夹
**And** 记录清理日志

**Given** 任务状态为 `running` 且 submit_time 超过 7 天
**When** 清理扫描执行
**Then** 不删除该任务（可能在执行长时间细分分析）

**Given** private 任务距离过期还有 3 天
**When** 清理扫描执行
**Then** 发送邮件通知任务所有者："您的任务 '{label}' 将于 3 天后过期"

**Given** private 任务距离过期还有 1 天
**When** 清理扫描执行
**Then** 发送邮件通知任务所有者："您的任务 '{label}' 将于明天过期"

**Given** public 任务即将过期
**When** 清理扫描执行
**Then** 不发送邮件通知（无所有者）

**Given** CleanupService 启动
**When** 应用启动事件触发
**Then** 后台 asyncio 任务启动，每 3600 秒执行一次清理扫描

**Implemented by:** `backend/services/cleanup_service.py`

---

### Story 12.8: 管理员配置与后台页面

As a 管理员,
I want 使用管理员邮箱和密码登录后进入后台管理页面,
So that 我可以查看系统状态和执行管理操作（后续迭代扩展）。

**Acceptance Criteria:**

**Given** 用户使用 `ADMIN_EMAILS` 中配置的邮箱登录成功
**When** JWT 中 `is_admin` = true
**Then** 前端检测到 admin 角色，跳转到后台管理示例页面而非主页

**Given** 管理员访问后台页面
**When** 页面加载
**Then** 显示 "管理后台" 标题和预留的功能区域（具体管理功能后续迭代实现）
**And** 页面包含返回主页的导航

**Given** `.env` 中 `ADMIN_EMAILS` 包含多个邮箱（逗号分隔）
**When** 任一管理员邮箱登录
**Then** 均识别为管理员

**Given** 管理员登录后访问 `GET /api/auth/me`
**When** 携带有效 JWT
**Then** 返回 `{success: true, data: {email, is_admin: true, created_at, last_login_at}}`

**Implemented by:** `backend/api/routes/auth.py`, `frontend/src/App.vue`

---

### Story 12.9: 前端登录/注册弹窗组件

As a 用户,
I want 通过弹窗输入邮箱和验证码完成登录,
So that 我无需离开当前页面即可登录。

**Acceptance Criteria:**

**Given** 用户点击页面头部"登录"按钮
**When** LoginModal 弹窗打开
**Then** 显示邮箱输入框 + "发送验证码"按钮
**And** 弹窗有淡入动画（fade in + scale from 0.95）

**Given** 用户输入邮箱并点击"发送验证码"
**When** API 调用成功
**Then** 显示验证码输入框（6位数字），"发送验证码"按钮变为 60 秒倒计时禁用状态
**And** 显示"验证码已发送至您的邮箱"提示

**Given** 用户输入验证码并点击"登录"
**When** API 调用成功
**Then** `useAuth` composable 的 `currentUser` ref 更新为登录用户
**And** localStorage 存储 JWT token
**And** 弹窗关闭，页面头部显示用户邮箱和"登出"按钮
**And** 任务列表刷新（显示个人+公共任务）
**And** 管理员用户跳转到后台页面

**Given** 登录 API 返回 401
**When** 前端处理错误
**Then** 在验证码输入框下方显示红色错误提示"验证码错误或已过期"

**Given** 用户已登录状态点击"登出"
**When** 调用 logout API
**Then** 清除 localStorage 中的 token
**And** `currentUser` 重置为 null
**And** 页面头部恢复显示"登录"按钮
**And** 任务列表刷新为仅公共任务
**And** 保留当前页面状态（不丢失滚动位置或展开的弹窗）

**Given** send-code API 返回 400
**When** 前端处理错误
**Then** 在邮箱输入框下方显示错误提示

**Implemented by:** `frontend/src/components/LoginModal.vue`, `frontend/src/composables/useAuth.js`, `frontend/src/api/auth.js`

---

### Story 12.10: 前端任务列表区分

As a 用户,
I want 任务列表中 public 和 private 任务通过标签和卡片色调区分且 public 排前,
So that 我可以一目了然地识别任务的可见性。

**Acceptance Criteria:**

**Given** 用户（任意状态）查看任务列表
**When** 页面加载
**Then** public 任务排列在 private 任务前面
**And** public 任务卡片为灰色调（左边框 #CBD5E0，无特殊背景色）
**And** private 任务卡片为蓝色调（左边框 #1E3A5F，背景 #EBF4FF）
**And** 每张卡片左上角显示 "公开"/"私有" 标签

**Given** 登录用户查看自己的 private 任务卡片
**When** 卡片渲染
**Then** 卡片上显示可见性 toggle 开关，当前状态与任务 visibility 一致
**And** 用户可点击开关切换 public ↔ private

**Given** 登录用户点击任务卡片上的可见性 toggle
**When** 调用 `PATCH /api/tasks/{id}/visibility`
**Then** 成功后卡片色调和标签即时更新
**And** 若切换为 public，卡片移至列表前部

**Given** 公共账户查看任务列表
**When** 页面加载
**Then** 所有任务卡片不显示可见性 toggle 开关
**And** 所有任务为 public 色调（灰色）

**Given** 登录用户查看他人的 private 任务
**When** 页面加载
**Then** 他人的 private 任务不出现在列表中（后端过滤）

**Given** 任务列表为空
**When** 页面加载
**Then** 显示 "暂无任务" 空状态提示

**Implemented by:** `frontend/src/App.vue`

---

### Story 12.11: 前端任务提交增强

As a 登录用户,
I want 在提交任务时通过 toggle 开关控制任务可见性,
So that 我可以决定任务是公开还是私有。

**Acceptance Criteria:**

**Given** 公共账户打开任务提交窗口
**When** 窗口渲染
**Then** 不显示可见性 toggle 开关
**And** 所有提交的任务自动为 public
**And** 在提交按钮上方显示提示信息："未登录状态下提交的任务为公共任务，无需登录即可提交"

**Given** 登录用户打开任务提交窗口
**When** 窗口渲染
**Then** 显示可见性 toggle 开关，默认位置为 "私有"
**And** 开关标签显示当前选择（私有/公开）

**Given** 登录用户将可见性 toggle 从 private 切换为 public
**When** 开关状态变更
**Then** 弹出确认提示："该任务将向所有人展示，确定切换为公开？"
**And** 用户确认后开关切换为 public
**And** 用户取消后开关恢复为 private

**Given** 登录用户提交任务时配额已满（10个）
**When** 点击提交
**Then** 返回错误提示 "任务数量已达上限（10个），请删除部分任务后再提交"

**Given** 公共账户提交任务时公共配额已满（10个）
**When** 点击提交
**Then** 提交成功（后端自动删除最旧公共任务），前端无额外提示

**Given** 所有用户提交任务
**When** API 请求携带 `Authorization` 头（登录用户）或不携带（公共账户）
**Then** 后端根据认证状态和可见性设置创建任务

**Implemented by:** `frontend/src/components/TaskSubmitModal.vue`

---

### Story 12.12: YAML 迁移脚本与队列重建适配

As a 系统,
I want 将现有 YAML 任务数据迁移至 PostgreSQL 并在启动时从 PostgreSQL 重建队列,
So that 现有任务不丢失，队列重建使用新的数据源。

**Acceptance Criteria:**

**Given** `user_data/` 目录中存在现有任务工作区（含 `data_info.yaml`）
**When** 迁移脚本首次执行
**Then** 扫描所有 `data_info.yaml` 文件，提取 label、status、submit_time、error_msg、organ、model_species、cluster_key、outdir 等字段
**And** 插入 PostgreSQL `tasks` 表（user_id=NULL, visibility='public'），以 label 作为唯一键去重
**And** 记录迁移日志（成功/跳过/失败数量）

**Given** 迁移脚本重复执行
**When** 部分任务已存在于 PostgreSQL
**Then** 幂等操作——已存在的 label 跳过，不产生重复

**Given** 队列重建逻辑变更
**When** 系统启动时扫描队列
**Then** 从 PostgreSQL `tasks` 表查询 status IN ('queued', 'running') 的任务
**And** 验证对应的工作区目录存在
**And** PostgreSQL 中存在但文件系统不存在的任务标记为 `orphaned`（status='failed', error_msg='工作区丢失'）

**Given** 文件上传和任务提交
**When** 新任务创建
**Then** 仅写入 PostgreSQL（不再写入持久化 YAML），引擎执行前生成临时 `data_info.yaml`

**Implemented by:** `backend/services/task_service.py`, `backend/core/database.py`, `backend/services/scheduler/task_queue.py`

---

### Story 12.13: TaskInfo 增加用户和可见性字段

As a 开发者,
I want Pydantic TaskInfo 模型包含 user_id 和 visibility 字段,
So that 前端可以获取和展示任务的用户归属与可见性信息。

**Acceptance Criteria:**

**Given** `TaskInfo` Pydantic 模型（`backend/models/task_schemas.py`）
**When** 序列化任务数据
**Then** 包含 `user_id: Optional[int]` 字段（None = 公共任务）
**And** 包含 `visibility: str` 字段（'public' 或 'private'，默认 'public'）

**Given** `TaskSubmitRequest` Pydantic 模型
**When** 接收提交请求
**Then** 包含 `visibility: Optional[str]` 字段（'public' 或 'private'）
**And** 不包含 `user_id`（由后端根据认证状态自动设置）

**Given** 前端任务列表 API 响应
**When** 返回任务数据
**Then** 每个任务对象包含 `user_id` 和 `visibility` 字段

**Implemented by:** `backend/models/task_schemas.py`

---

### Story 12.14: GET /api/tasks 按用户角色过滤

As a 系统,
I want `GET /api/tasks` 根据用户认证状态返回不同的任务列表,
So that 公共账户只看 public 任务，登录用户看 public + 自己的 private 任务。

**Acceptance Criteria:**

**Given** 未登录用户（user=None）调用 `GET /api/tasks`
**When** 查询任务列表
**Then** 仅返回 `visibility='public'` 的任务
**And** 按 submit_time 降序排列

**Given** 登录用户（user 非空）调用 `GET /api/tasks`
**When** 查询任务列表
**Then** 返回 `visibility='public'` 的所有任务 + `user_id=当前用户ID` 的所有任务
**And** public 任务排在 private 任务前面
**And** 仅对用户自己的任务返回 `user_id` 和 `visibility` 字段的完整信息

**Given** 管理员用户调用 `GET /api/tasks`
**When** 查询任务列表
**Then** 返回所有任务（public + 全部 private）
**And** 每条任务显示 owner 邮箱（便于管理）

**Given** 任务列表 Redis 缓存键
**When** 查询请求
**Then** 公共账户使用缓存键 `task_list:public`
**And** 登录用户使用缓存键 `task_list:user:{user_id}`
**And** 缓存 TTL 60 秒

**Implemented by:** `backend/api/routes/tasks.py`, `backend/services/task_service.py`

---

## Epic 13: 技术债修复

**目标：** 系统性地清理从 Epics 1-12 积累的技术债务——修复 pre-existing test failures、处理 code review 遗留项、修复异步模式不一致、补充集成测试。

**需求来源：** Epic 12 回顾 (epic-12-retro-2026-05-18.md)、deferred-work.md

**故事总数：** 4

---

### Story 13.1: 修复 Pre-existing Test Failures

As a 开发人员,
I want 修复所有因 Epic 10 重构导致的测试 fixture 过期问题,
So that 测试套件可以真实反映生产代码的健康状况。

**Acceptance Criteria:**

**Given** Epic 10 重构后将路径解析从 `USER_DATA_PATH` 改为 `settings.get_user_data_dir()`
**When** 运行测试套件
**Then** fixture `client_with_temp_workspace` 使用 `settings.get_user_data_dir()` 而非 `setenv('USER_DATA_PATH', ...)`
**And** `test_task_service.py` 中所有测试 patch 正确的配置路径

**Given** `test_kg_api.py` 存在 `NameError: name 'kg_module' is not defined`
**When** 修复后运行测试
**Then** `kg_module` 变量正确定义，测试通过

**Given** `test_task_queue.py` 直接传字符串给 `enqueue()`
**When** 修复后运行测试
**Then** 测试使用 `TaskItem` 对象而非字符串

**Given** `test_results_api.py` 错误消息从中文改为英文
**When** 运行测试
**Then** 断言匹配英文错误消息

**Given** `test_websocket_manager.py` 中 `accept()` 调用位置变化
**When** 运行测试
**Then** 测试适配新的 `accept()` 调用位置

**Given** Xener 环境文件依赖导致测试失败
**When** 运行测试
**Then** mock 或 fixture 提供必要的测试文件

**Given** 修复完成后运行完整测试套件
**When** `pytest backend/tests/ -v`
**Then** 0 failed, 0 errors（排除已知不相关的失败）

**Implemented by:** `backend/tests/test_results_api.py`, `backend/tests/test_refine_api.py`, `backend/tests/test_task_service.py`, `backend/tests/test_queue_reconstruction.py`, `backend/tests/test_task_resume.py`, `backend/tests/test_kg_api.py`, `backend/tests/test_task_queue.py`, `backend/tests/test_websocket_manager.py`

---

### Story 13.2: 清理 Code Review Deferred Items

As a 开发人员,
I want 处理中高优先级的 deferred code review 遗留项,
So that 代码质量和正确性达到生产标准。

**Acceptance Criteria:**

**Given** `create_task_record` 存在 TOCTOU 竞态（先查后插非原子）
**When** 修复后
**Then** 使用数据库级的 INSERT ... ON CONFLICT 或唯一约束兜底，消除并发写入竞态

**Given** YAML 中 `submit_time` 被 `yaml.safe_load` 解析为 `datetime` 对象而非 str
**When** 迁移脚本执行
**Then** `isinstance(submit_time_raw, str)` 检查失败时尝试 `submit_time_raw.isoformat()` 转换
**And** 不丢失原始提交时间

**Given** 超时处理器写 timeout 到 YAML 时子进程可能同时写覆盖
**When** 修复后
**Then** 通过文件锁或原子写入消除 YAML 状态竞态

**Given** 修复完成后运行相关测试
**When** `pytest backend/tests/ -v -k "test_task_service"` 等
**Then** 测试通过

**Implemented by:** `backend/services/task_service.py`, `backend/core/database.py`, `backend/services/scheduler/task_runner.py`

---

### Story 13.3: 修复异步模式不一致

As a 开发人员,
I want 修复 task_runner.py 中异步模式不一致的问题,
So that worker 循环不被阻塞，系统运行更稳定。

**Acceptance Criteria:**

**Given** `_sync_task_status_to_db()` 在守护线程中使用 `asyncio.run()`
**When** 修复后
**Then** 使用 `asyncio.run_coroutine_threadsafe()` 将异步调用投递到主事件循环
**And** 或改为纯同步的 PG 写入（使用同步 psycopg2 或 run_sync）
**And** 不阻塞 worker 循环中下一个任务的启动

**Given** `_broadcast_final_status()` 在 `_executing_lock` 外访问共享状态
**When** 修复后
**Then** 在锁保护的临界区内完成 `_executing_task` 的读取和使用
**And** 消除锁外访问共享状态的潜在竞态

**Given** `get_task_status` 同步/异步版本前 15-20 行代码重复
**When** 修复后
**Then** 提取共享逻辑为私有方法，同步和异步版本复用
**And** 消除代码重复

**Given** 修复完成后运行任务执行相关测试
**When** 验证
**Then** 任务队列正常工作，无回归

**Implemented by:** `backend/services/scheduler/task_runner.py`

---

### Story 13.4: 补充集成测试

As a 开发人员,
I want 为现有功能补充集成测试,
So that 核心业务逻辑有端到端的测试覆盖。

**Acceptance Criteria:**

**Given** 认证流程已实现
**When** 编写集成测试
**Then** 覆盖完整的登录流程：send-code → login → JWT 校验 → logout → token 黑名单
**And** 覆盖管理员密码登录流程
**And** 覆盖验证码错误/过期场景
**And** 覆盖 Redis 不可用时认证降级路径

**Given** 任务配额与过期清理已实现
**When** 编写集成测试
**Then** 覆盖公共账户超限自动删除最旧任务
**And** 覆盖个人账户超限返回错误提示
**And** 覆盖 CleanupService 定时扫描和删除过期任务

**Given** 可见性切换与角色过滤已实现
**When** 编写集成测试
**Then** 覆盖公共账户仅见 public 任务
**And** 覆盖登录用户见 public + 自己的 private 任务
**And** 覆盖管理员见全部任务（含 owner_email）
**And** 覆盖可见性切换后列表刷新

**Given** 集成测试完成后
**When** 运行测试套件
**Then** 所有集成测试通过

**Implemented by:** `backend/tests/test_auth_integration.py`, `backend/tests/test_quota_integration.py`, `backend/tests/test_visibility_integration.py`


## Epic 14: UI v2 全面重构

**状态:** 待开始
**目标:** 将弹窗式UI重构为三栏专业布局，打造面向用户的完整产品体验

### Story 14.1: 引入 vue-router 与页面框架

**验收标准:**
- [ ] 安装 vue-router 依赖
- [ ] 配置路由: `/` → LabDashboard, `/result/:taskId` → ResultPage, `/admin` → AdminPage
- [ ] App.vue 拆分为路由视图 + NavHeader
- [ ] 所有现有功能在新路由下正常工作

**Implemented by:** `frontend/src/router/index.js`, `frontend/src/App.vue`, `frontend/src/views/LabDashboard.vue`, `frontend/src/views/ResultPage.vue`

### Story 14.2: 主页面三栏布局

**验收标准:**
- [ ] LeftSidebar: 240px 宽，顶部 [+提交任务] 按钮
- [ ] 任务列表仅展示 label + 提交日期 + 状态点
- [ ] 点击任务 → 右栏展示任务详情，中栏加载进度
- [ ] 刷新页面 / 点击 [+提交] → 中栏空状态，右栏提交表单
- [ ] 登录弹窗保持不变

**Implemented by:** `frontend/src/components/layout/LeftSidebar.vue`, `frontend/src/components/layout/RightSidebar.vue`

### Story 14.3: 右侧边栏 — 任务提交 & 任务详情

**验收标准:**
- [ ] 提交表单从 TaskSubmitModal 迁移到 RightSidebar（无选中任务时展示）
- [ ] 所有字段、验证规则、可见性 toggle 保持原逻辑
- [ ] 任务详情面板展示参数、进度、状态（选中任务时展示）
- [ ] 详情面板含 [+浏览] 按钮 → 跳转 /result/{taskId}
- [ ] 下载按钮、可见性切换功能正常
- [ ] 公共账户提示文字正常显示

**Implemented by:** `frontend/src/components/task/TaskForm.vue`, `frontend/src/components/task/TaskDetail.vue`

### Story 14.4: 中间区域 — Lab 装配线 & 整体 UMAP

**验收标准:**
- [ ] AssemblyLine.vue 展示 7 个工位（Init → Markers → Weight → Mapping → TopK → Annotation → Saving）
- [ ] 运行中任务: NPC 在当前工位高亮
- [ ] 已完工任务: NPC 在 Done 工位
- [ ] 无选中任务: 显示闲置状态提示
- [ ] 悬浮按钮切换 Lab/UMAP 模式
- [ ] UMAP 模式: D3.js 渲染该任务的所有细胞点（Canvas）
- [ ] 整体UMAP 交互: 缩放、平移、悬停显示信息

**Implemented by:** `frontend/src/components/common/AssemblyLine.vue`, `frontend/src/components/result/UmapCanvas.vue`

### Story 14.5: 结果展示页 — 独立页面 + 视图切换

**验收标准:**
- [ ] /result/{taskId} 路由加载结果展示页
- [ ] 顶部导航栏: [← 返回] + 任务名 + Cluster 选择器 + 下载按钮
- [ ] 悬浮按钮组: UMAP / Graph / Table 同级切换
- [ ] Cluster 选择联动所有三个视图的数据更新
- [ ] 默认选中第一个 cluster，UMAP 仅展示该 cluster 的点
- [ ] 交互逻辑与原有 ResultDisplayModal 一致

**Implemented by:** `frontend/src/views/ResultPage.vue`, `frontend/src/components/common/ViewSwitcher.vue`

### Story 14.6: D3.js UMAP 迁移 (替换 Plotly)

**验收标准:**
- [ ] 移除 Plotly 依赖（UmapViewer.vue → UmapCanvas.vue）
- [ ] 全部用 D3.js Canvas 渲染 UMAP 散点图
- [ ] 支持缩放、平移（d3-zoom）
- [ ] 悬停显示 Cluster ID + Cell Type（节流处理）
- [ ] 图例点击高亮细胞类型
- [ ] PNG 导出功能

**Implemented by:** `frontend/src/components/result/UmapCanvas.vue`

### Story 14.7: Evidence Table 模式 (EvidenceTable.vue)

**验收标准:**
- [ ] D3.js 三列分层布局: Gene | Homolo | Celltype
- [ ] 同列节点垂直排列，边用箭头从左到右
- [ ] 不显示 celltype↔celltype 的边
- [ ] 悬停 Gene → 高亮路径到 Homolo → Celltype
- [ ] 点击 Celltype → 展开侧边悬浮窗显示权重
- [ ] 支持纵向滚动
- [ ] 数据源复用 getGeneGraph API

**Implemented by:** `frontend/src/components/result/EvidenceTable.vue`

### Story 14.8: 可隐藏侧边悬浮窗

**验收标准:**
- [ ] 四个面板: 图例、参数、权重、细分
- [ ] 默认折叠，点击标题展开/收缩
- [ ] 权重面板展示 el-table（Celltype / Init_weight / Cluster_count）
- [ ] 细分面板: 候选细胞类型选择 + 生成 + 细分结果UMAP
- [ ] 可拖拽移动位置
- [ ] 在所有三个视图下正常工作

**Implemented by:** `frontend/src/components/common/FloatingPanel.vue`

### Story 14.9: 迁移并清理旧组件

**验收标准:**
- [ ] TaskSubmitModal.vue → 迁移逻辑到 TaskForm.vue，删除原文件
- [ ] ResultDisplayModal.vue → 逻辑分散到 ResultPage + 子组件，删除原文件
- [ ] UmapViewer.vue → 替换为 UmapCanvas.vue，删除原文件
- [ ] App.vue → 简化为路由容器，删除内联任务列表逻辑
- [ ] E2E 测试更新为新选择器
- [ ] 无后端 API 变更

### Story 14.10: E2E 测试适配

**验收标准:**
- [ ] 更新所有 Playwright 测试的选择器
- [ ] 任务提交流程 E2E 通过
- [ ] 结果查看流程 E2E 通过
- [ ] 登录/登出流程 E2E 通过
- [ ] 可见性切换 E2E 通过
- [ ] 管理员页面 E2E 通过

---

## Epic 15: 技术债整理与代码质量加固

**目标:** 系统性清理从 Epic 1-14 积累的代码异味、死代码、重复定义，以及完善测试/文档流程。

**需求来源:** Epic 14 回顾 (epic-14-retro-2026-06-01.md)、Epic 13 回顾遗留项

**故事总数:** 9

**Epic 15 创建日期:** 2026-06-01

**Epic 15 创建来源:** Epic 14 回顾遗留技术债 + Epic 13 回顾未完成行动项

---

### Story 15.1: 整理格式化函数重复

**Status:** in-progress

**范围:** 删除 LabDashboard.vue 和 LeftSidebar.vue 中重复的格式化函数，统一使用 `frontend/src/utils/format.js`

**已完成：**
- LabDashboard.vue (297行)：无重复本地函数，已有正确导入

**剩余工作：**
- LeftSidebar.vue (226行)：删除 L92-106 本地 `formatTime` 函数，添加 `import { formatTime } from '@/utils/format.js'`

**额外发现 (Story 15.7)：**
- FloatingPanel.vue 也有 `ALLOWED_SPECIES` (L232) 和 `formatSpecies` (L241) 重复定义

**Acceptance Criteria:**

**Given** LeftSidebar.vue 包含 `formatTime` 本地实现 (L92-106)
**When** 整理 LeftSidebar.vue
**Then** 删除本地 `formatTime` 函数，添加 `import { formatTime } from '@/utils/format.js'`
**And** 验证组件正常渲染，功能不变

---

### Story 15.2: API 模块 Lint 检查

**Status:** pending

**范围:** 确保所有前端 API 模块使用统一的 apiClient（带 Authorization 拦截器）而非裸 axios

**问题文件：**
| 文件 | 问题 |
|------|------|
| `frontend/src/api/auth.js` | getMe()、logout() 使用裸 axios，无 Authorization 头 |
| `frontend/src/api/config.js` | getConfigOptions()、validateLabel() 使用裸 axios |
| `frontend/src/api/results.js` | 使用裸 axios |
| `frontend/src/api/upload.js` | 使用裸 axios |
| `frontend/src/api/tasks.js` | 定义了 apiClient（带 Authorization 拦截器），但未导出供其他模块使用 |

**待办：**
1. 将 apiClient 从 tasks.js 提取到 `frontend/src/api/client.js`
2. 更新 auth.js、config.js、results.js、upload.js 使用 apiClient
3. 添加 ESLint 规则防止裸 axios 引入

**Acceptance Criteria:**

**Given** 前端 API 调用规范：所有 API 模块应使用统一的 apiClient（自动处理 Authorization 头）
**When** 扫描前端代码库
**Then** 识别所有使用裸 `axios` 的文件
**And** 替换为 apiClient

---

### Story 15.3: Playwright 坑点文档化

**Status:** pending

**范围:** 将 Playwright 使用中的已知坑点记录到团队共享文档

**待记录内容：**
1. `page.route()` 在 `page.reload()` 后对非 GET 请求失效 — 解决：unroute() + re-register + Promise.all 模式
2. `Promise.all([waitForResponse, click])` 模式的使用场景和注意事项
3. WebKit 偶发 localhost 响应丢失的缓解策略

**文档位置:** 团队共享目录（如 docs/ 或 _bmad/ 目录）

**Acceptance Criteria:**

**Given** Playwright 在项目中的使用经验
**When** 整理坑点文档
**Then** 记录问题描述、重现场景、解决方案、代码示例
**And** 文档放在团队共享位置

---

### Story 15.4: WebKit 隔离讨论

**Status:** pending

**背景:** Epic 13 回顾遗留项；当前 E2E 测试在 Chromium/Firefox/WebKit 三浏览器运行

**待解决:** WebKit 偶发 localhost 响应丢失对测试稳定性影响

**待办:** 评估后给出建议（CI 中仅跑 Chromium + Firefox，或为 WebKit 增加单独超时容忍配置），文档化最终浏览器策略

**Acceptance Criteria:**

**Given** 当前 E2E 测试在 Chromium/Firefox/WebKit 三浏览器运行
**When** 评估 WebKit 的价值
**Then** 给出建议并文档化最终浏览器策略

---

### Story 15.5: CI/CD Pipeline 验证

**Status:** pending

**范围:** 验证 GitHub Actions workflow 能实际跑通

**待办:** 触发 CI run，验证 lint、test、build stages 全部通过，修复任何失败问题

**Acceptance Criteria:**

**Given** GitHub Actions workflow 文件存在于项目中
**When** 验证 CI pipeline
**Then** 所有 stages 正常通过
**And** 记录 CI 状态和已知间歇性问题

---

### Story 15.6: UMAP 过滤闪烁优化

**Status:** pending

**范围:** 优化 UmapCanvas.vue 在 cluster 过滤时的渲染时机，避免"全部渲染再过滤"的视觉闪烁

**相关文件:**
- `frontend/src/components/result/UmapCanvas.vue`
- `frontend/src/views/LabDashboard.vue` (UmapCanvas 使用方)

**待办:** 检查当前渲染逻辑，优化为先清空再渲染的时序

**Acceptance Criteria:**

**Given** UmapCanvas.vue 的 filterCluster prop 变化
**When** 触发重新渲染
**Then** 先清空 canvas 再请求/过滤数据，数据到位后才渲染
**And** 验证过滤切换时无视觉闪烁

---

### Story 15.7: 死代码清理验证

**Status:** pending

**范围:** 确认 Epic 14 遗留的死代码已清理

**待清理项：**

| 文件 | 代码 | 说明 |
|------|------|------|
| LeftSidebar.vue | L92-106 `formatTime` 函数 | 重复，Story 15.1 |
| FloatingPanel.vue | L232 `ALLOWED_SPECIES` 常量 | 重复，format.js 已内联 |
| FloatingPanel.vue | L241 `formatSpecies` 函数 | 重复，format.js 已导出 |
| FloatingPanel.vue | L243 `allowedLower` 变量 | 依赖 ALLOWED_SPECIES |

**已完成：**
- LabDashboard.vue：viewResult 函数已删除，ALLOWED_SPECIES 已删除，所有重复格式化函数已删除

**Acceptance Criteria:**

**Given** Epic 14 完成后可能存在的死代码
**When** 检查并清理
**Then** 确认不存在重复的 ALLOWED_SPECIES、formatSpecies、formatTime、viewResult
**And** 验证功能不受影响

---

### Story 15.8: Epic 13 行动项收尾

**Status:** pending

**范围:** 确认 Epic 13 回顾遗留的 4 个行动项有明确结论

**Epic 13 遗留项与 Epic 15 对应：**

| Epic 13 遗留项 | Epic 15 Story |
|----------------|---------------|
| API 模块 lint 检查 | Story 15.2 |
| Playwright 坑点文档化 | Story 15.3 |
| WebKit 隔离讨论 | Story 15.4 |
| CI/CD pipeline 验证 | Story 15.5 |

**Acceptance Criteria:**

**When** Story 15.2–15.5 全部完成
**Then** 更新 epic-13-retro-2026-05-19.md 中的行动项状态为已完成

---

### Story 15.9: Results API 权限检查

**Status:** pending

**范围:** 后端 `results.py` 各端点（`/tasks/{task_id}/result/*`）缺少身份验证和 private 任务权限检查，任何人知道 task_id 即可访问结果。

**问题分析：**

| 端点 | 当前状态 | 期望状态 |
|------|---------|---------|
| `GET /api/tasks/{task_id}/result/clusters` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/celltypes` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/celltype-weight` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/gene-graph` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/umap` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `POST /api/tasks/{task_id}/refine` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/refine-list` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/result/refine-umap` | 无认证 | 需要认证，private 任务仅所有者可访问 |
| `GET /api/tasks/{task_id}/download/*` | 无认证 | 需要认证，private 任务仅所有者可访问 |

**待实现：**

1. 在 `results.py` 各端点添加身份验证（`Depends(get_current_user)`）
2. 获取任务信息检查 visibility 字段
3. 仅当 `visibility='public'` 或 `task.user_id == current_user.id` 时返回结果
4. 否则返回 403 Forbidden

**相关文件：**

- `backend/api/routes/results.py` — 需修改
- `backend/services/task_service.py` — 已有 `get_task_by_label` 方法可获取 visibility
- `backend/middleware/auth.py` — `get_current_user`, `require_owner`


**Acceptance Criteria:**

**Given** 用户尝试访问某任务的 `/tasks/{task_id}/result/clusters` 端点
**When** 该任务的 visibility='private' 且用户不是任务所有者
**Then** 返回 403 Forbidden，提示「无权查看此任务结果」

**Given** 用户尝试访问某任务的 `/tasks/{task_id}/result/clusters` 端点
**When** 该任务的 visibility='public' 或用户是任务所有者
**Then** 返回正常结果
