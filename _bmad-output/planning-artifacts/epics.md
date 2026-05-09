---
stepsCompleted: [1, 2, 3, 4]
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

