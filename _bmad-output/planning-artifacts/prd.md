---
stepsCompleted:
  - step-01-init
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
workflowType: 'prd'
documentCounts:
  briefCount: 0
  researchCount: 0
  brainstormingCount: 0
  projectDocsCount: 1
---

# 产品需求文档 - Xener生信算法Web应用

**作者:** Kip
**日期:** 2026-04-13
**项目名称:** Xener生信算法Web应用

---

## 1. 产品概述

### 1.1 产品背景

Xener是一个用于单细胞转录组数据分析的生物信息学算法工具，主要用于植物细胞类型注释。当前该算法以Python包的形式运行，缺乏友好的用户界面。本产品旨在为Xener算法创建一个Web应用平台，使生物信息学研究人员能够通过Web界面便捷地使用该算法进行细胞注释和细分分析。

### 1.2 产品愿景

打造一款简洁易用的单页面Web应用，让用户能够通过可视化界面上传数据、配置参数、提交任务并查看分析结果，从而降低Xener算法的使用门槛，扩大其应用范围。

### 1.3 核心价值主张

- **简化操作流程**: 用户无需编写代码，通过Web界面即可完成复杂的生物信息学分析
- **任务管理**: 支持多任务队列管理，用户可随时查看任务状态和历史记录
- **可视化结果展示**: 提供直观的UMAP可视化及细胞类型注释结果
- **细分分析支持**: 支持对特定细胞簇进行进一步细分

---

## 2. 用户需求

### 2.1 目标用户

- 生物信息学研究人员
- 植物学家
- 农业科研人员
- 单细胞数据分析初学者

### 2.2 用户场景

**场景一：提交注释任务**
1. 用户打开Web应用，进入主页面
2. 用户点击"提交任务"按钮，弹出任务提交窗口
3. 用户上传h5ad和fasta文件，选择组织类型和参考物种
4. 用户填写任务标签和Cluster Key
5. 用户点击提交，系统创建工作区并开始处理

**场景二：查看任务状态**
1. 用户打开Web应用，主页面展示历史任务列表
2. 用户可以看到每个任务的提交时间、标签、参考物种和状态
3. 状态包括：成功、失败、正在进行、运行超时、正在排队
4. 正在进行的任务显示具体的子步骤进度

**场景三：查看结果**
1. 用户点击已完成任务对应的"浏览"按钮
2. 弹出结果展示窗口
3. 窗口上半部分展示任务参数和UMAP结果图
4. 用户可以选择不同簇查看注释详情
5. 用户可以查看细胞类型权重表格和细胞类型关系图

**场景四：细分分析**
1. 在结果展示窗口下半部分
2. 用户选择要细分的簇ID
3. 用户选择两个候选细胞类型
4. 点击"生成"按钮，系统执行细分分析
5. 展示细分后的UMAP图并提供下载

---

## 3. 功能需求

### 3.1 核心功能模块

- Epic 1-10: (见项目已有功能)
- Epic 11: 图谱API封装模块 (新增)

#### 3.1.1 环境初始化模块

| 功能描述 | 技术要求 |
|---------|---------|
| Web应用启动时初始化Xener算法环境 | 加载xener包和依赖项 |
| 算法对象常驻内存 | 使用全局变量或单例模式 |
| 读取系统配置 | 从.env文件加载配置参数 |

#### 3.1.2 任务提交模块

| 功能描述 | 技术要求 |
|---------|---------|
| 用户文件上传 | 支持h5ad和fasta文件上传 |
| 参数收集 | 组织类型、参考物种、Cluster Key、任务标签 |
| 参数验证 | 验证文件格式和组织类型有效性 |
| 工作区创建 | 在USER_DATA目录下创建任务文件夹 |
| 配置文件生成 | 自动生成data_info.yaml |

#### 3.1.3 任务队列管理模块

| 功能描述 | 技术要求 |
|---------|---------|
| 任务队列管理 | 支持FIFO队列机制 |
| 队列容量限制 | MAX_QUEUE_LEN控制最大队列长度 |
| 任务状态跟踪 | 记录各步骤执行状态 |
| 超时处理 | 超过MAX_TIME_LIMITS则停止任务 |
| 队列重建 | 系统启动时扫描历史任务恢复队列状态 |

#### 3.1.4 注释流程模块

注释流程包含以下步骤：

1. **初始化任务**: 创建输出目录，计算PCA和neighbors，执行leiden聚类和UMAP降维
2. **获取标记基因**: 调用xener_ann.get_markers()获取各聚类的标记基因
3. **计算基因权重**: 根据marker_weight_method计算基因权重
4. **同源映射**: 使用BLAST进行跨物种同源基因映射
5. **获取top基因**: 筛选排名靠前的标记基因
6. **细胞注释**: 执行细胞类型注释
7. **保存结果**: 输出注释结果和UMAP可视化

#### 3.1.5 细分流程模块

| 功能描述 | 技术要求 |
|---------|---------|
| 簇选择 | 用户选择要细分的簇ID |
| 细胞类型选择 | 用户选择两个候选细胞类型 |
| 执行细分 | 调用refine_single_cluster()进行细分 |
| 结果展示 | 展示细分后的UMAP图 |

#### 3.1.6 结果展示模块

| 功能描述 | 技术要求 |
|---------|---------|
| 参数展示 | 显示任务的所有配置参数 |
| UMAP可视化 | 展示细胞注释结果的UMAP图 |
| 簇选择器 | 单选框选择不同簇 |
| 细胞类型权重 | 按init_weight降序展示权重表格 |
| 细胞类型关系图 | 展示细胞类型之间的关系图 |
| 文件下载 | 支持下载xener_result.zip、celltype_weight.zip等 |

#### 3.1.7 图谱API封装模块

将知识图谱的查询方法封装为REST API，供前端及外部系统调用。

##### 需要封装的方法列表

| 方法名 | 返回类型 | 描述 |
|--------|---------|------|
| `get_genecount_kg(celltype: str)` | `int` | 获取某细胞类型的基因计数 |
| `get_celltypecount_kg(gene: str)` | `int` | 获取某基因的细胞类型计数 |
| `get_gene2celltype_kg(...)` | `tuple[list, list, sp.csr_matrix]` | 基因→细胞类型图谱查询 |
| `get_celltype2celltype_kg(...)` | `tuple[sp.csr_matrix, list]` | 细胞类型→细胞类型关系查询 |
| `get_species_organ_cell()` | `pd.DataFrame` | 获取物种-器官-细胞层级数据 |

##### API端点设计

| 端点 | 方法 | 描述 |
|------|------|------|
| `/api/kg/genecount/{celltype}` | GET | 获取指定细胞类型的基因计数 |
| `/api/kg/celltypecount/{gene}` | GET | 获取指定基因的细胞类型计数 |
| `/api/kg/gene2celltype` | POST | 基因→细胞类型图谱查询 |
| `/api/kg/celltype2celltype` | POST | 细胞类型→细胞类型关系查询 |
| `/api/kg/species-organ-cell` | GET | 获取物种-器官-细胞层级数据 |

##### 请求/响应格式

**通用说明**：
- 稀疏矩阵使用压缩的 CSR/CSC 格式 JSON 序列化
- DataFrame 使用列式 JSON 格式

**get_genecount_kg / get_celltypecount_kg**
- Path Parameter: `celltype` 或 `gene` 字符串
- Response: `{ "count": <int> }`

**get_gene2celltype_kg**
- Request Body (JSON):
  - `homolo_nodes`: `list[str]` (必填)
  - `organ`: `str` (可选)
  - `resolution`: `"Cell" | "Tissue"` (默认 "Cell")
  - `candidate_type`: `list[str]` (可选)
- Response:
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

**get_celltype2celltype_kg**
- Request Body (JSON):
  - `nodes`: `list[str]` (必填)
  - `symmetric`: `bool` (默认 false)
  - `max_step`: `int` (默认 1)
- Response:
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

**get_species_organ_cell**
- Response:
```json
{
  "data": {
    "species": ["Oryza_sativa", "Triticum_aestivum", ...],
    "organ": ["Leaf", "Root", ...],
    "cell": ["mesophyll", "guard cell", ...]
  }
}
```

##### 并发控制策略

- 使用 FastAPI 中间件实现 IP 限流
- 基于 `slowapi` 或自定义中间件实现
- 限制粒度：单IP请求频率 + 并发连接数
- 全局 API 超时时间：30秒
- 超出限制返回 `429 Too Many Requests`

### 3.2 用户输入参数

| 参数名称 | 类型 | 来源 | 必填 | 说明 |
|---------|------|------|------|------|
| h5ad文件 | 文件 | 用户上传 | 是 | 单细胞表达矩阵 |
| fasta文件 | 文件 | 用户上传 | 是 | 蛋白序列文件 |
| organ | 单选框 | 用户输入 | 否 | 待测数据所属组织 |
| model_species | 复选框 | 用户输入 | 是 | 参考物种列表 |
| cluster_key | 文本输入 | 用户输入 | 是 | 聚类键名 |
| 任务标签 | 文本输入 | 是 | 任务的唯一标识 | |

### 3.3 系统自动生成参数

| 参数名称 | 说明 |
|---------|------|
| non_model_fasta | 用户上传fasta文件保存后的路径 |
| non_model_h5ad | 用户上传h5ad文件保存后的路径 |
| outdir | 工作区输出目录 |

### 3.4 数据约束

| 约束项 | 限制值 |
|-------|-------|
| 最大文件上传大小 | 1024MB |
| 最大运行时间 | 30分钟 |
| 最大队列长度 | 10个任务 |

---

## 4. 系统设计

### 4.1 系统架构

```
┌─────────────────────────────────────────┐
│           Web前端 (单页面应用)           │
├─────────────────────────────────────────┤
│  主页面 │ 任务提交窗口 │ 结果展示窗口     │
└────────────────┬────────────────────────┘
                 │
┌────────────────▼────────────────────────┐
│              后端服务层                    │
├─────────────────────────────────────────┤
│  任务队列管理 │ 文件处理 │ 配置管理       │
└────────────────┬────────────────────────┘
                 │
┌────────────────▼────────────────────────┐
│              算法引擎层                    │
├─────────────────────────────────────────┤
│  Xener算法对象 (常驻内存)                  │
└────────────────┬────────────────────────┘
                 │
┌────────────────▼────────────────────────┐
│              存储层                       │
├─────────────────────────────────────────┤
│  USER_DATA │ 配置文件(.env)              │
└─────────────────────────────────────────┘
```

### 4.2 配置文件格式

#### .env配置文件

```env
XENER_CONFIG=xener/init.yaml
MAX_TIME_LIMITS=30
MAX_FILE_SIZE=1024
MAX_QUEUE_LEN=10
USER_DATA=user_data
```

#### data_info.yaml (任务配置)

```yaml
candidate_annotation: null
cluster_key: leiden
decay_factor: 0.7
gene_name_prefix: null
is_protein_fasta: true
marker_weight_method: prod
mode: path
model_species:
  - Oryza_sativa
  - Triticum_aestivum
  - Zea_mays
multihomolo: true
non_model_fasta: PRJNA662627/Zea_mays.fasta
non_model_h5ad: PRJNA662627/PRJNA662627.h5ad
organ: Leaf
outdir: PRJNA662627/output
status: init
error_msg: ''
marker_gene: null
marker_weight: null
gene_homolo_weight: null
topk_markers: null
celltype_weight: null
homolo2celltype: null
```

### 4.3 任务状态机

| 状态 | 说明 |
|-----|------|
| queued | 正在排队 |
| init | 初始化任务 |
| get_markers | 获取标记基因 |
| get_gene_weight | 计算基因权重 |
| mapping | 同源映射 |
| get_topk_gene | 获取Top基因 |
| cell_annotation | 细胞注释 |
| saving | 保存结果 |
| finished | 成功完成 |
| failed | 执行失败 |
| timeout | 运行超时 |

### 4.4 任务队列重建逻辑

系统启动时扫描USER_DATA所有任务工作区的data_info.yaml：

- `status` = `finished` → 状态为"成功"
- `error_msg`内容不为空 → 状态为"失败"
- `status` ≠ `finished` 且 `error_msg`为空 → 状态为"正在运行"
- `status` = `timeout` → 状态为"运行超时"
- 未发现`status`字段 → 状态为"正在排队"

---

## 5. 页面设计

### 5.1 主页面

**布局**: 单页面应用，包含历史任务列表和任务提交入口

**历史任务列表字段**:
- 提交时间
- 任务标签
- 待测数据组织
- 参考物种
- 任务状态

**交互元素**:
- 任务提交按钮 → 弹出任务提交窗口
- 成功任务的浏览按钮 → 弹出结果展示窗口

### 5.2 任务提交窗口

**第一行**: 用户上传h5ad和fasta文件

**第二行**:
- 组织类型(单选框) - 范围: list(xener_ann.KG.available_organ_set)
- 参考物种列表(复选框) - 范围: list(xener_ann.blastdb.keys())

**第三行**:
- Cluster Key(文本输入)
- 任务标签(文本输入)

**交互要求**: 所有元素在一个窗口范围内可见，无需滚动

### 5.3 结果展示窗口

**上半部分**:
- 任务参数展示
- UMAP结果图(xener_result.zip)
- 提供下载按钮

**下半部分 - 第一行**:
- 簇ID选择器(单选框) - 范围: xener_result[cluster_key].unique()
- 选中簇的UMAP高亮显示(其他簇显示为灰色)
- 细胞类型权重表格(celltype_weight.zip，按init_weight降序)
- 细胞类型关系图(annotation/cluster_X_gene2celltype.xml，仅展示type="celltype"的节点)

**下半部分 - 第二行**:
- 细分候选选择(两个纵向单选框，不能相同)
- 候选范围: celltype_weight['celltype'].unique()
- "生成"按钮
- 细分结果UMAP图(refine_{current_cluster}4{type_str}.zip)
- 提供下载按钮

---

## 6. 非功能需求

### 6.1 性能需求

- 页面加载时间 < 3秒
- 文件上传支持断点续传
- 同时只能运行一个注释任务

### 6.2 可靠性需求

- 任何系统错误返回友好提示信息
- 常见错误处理：h5ad文件太大、var_name与fasta基因名不匹配
- 任务超时自动停止并更新状态
- 及时清理内存占用

### 6.3 可用性需求

- 任务提交窗口所有元素无需滚动即可查看
- 错误信息以message形式返回
- 操作流程简单直观

### 6.4 安全性需求

- 用户上传文件存储在独立工作区
- 不暴露敏感路径信息
- 图谱API对外暴露，需实现IP并发控制

### 6.5 图谱API并发控制需求

| 约束项 | 限制值 |
|-------|-------|
| 单IP请求频率限制 | 待定（根据实际负载确认） |
| 单IP并发连接数限制 | 待定 |
| 全局API超时时间 | 30秒 |

---

## 7. 验收标准

### 7.1 功能验收

| 功能 | 验收条件 |
|-----|---------|
| 环境初始化 | Web应用启动时正确加载Xener算法环境 |
| 文件上传 | 支持h5ad和fasta文件上传，文件大小符合限制 |
| 任务提交 | 用户可填写所有必填参数并成功提交任务 |
| 任务队列 | 队列满时拒绝新任务并返回提示 |
| 注释流程 | 各步骤正确执行，状态正确更新 |
| 细分流程 | 可选择簇和细胞类型进行细分分析 |
| 结果展示 | 正确展示UMAP图、权重表格和关系图 |
| 文件下载 | 可下载各结果文件 |
| 队列重建 | 系统重启后正确恢复任务状态 |
| 图谱API | 各端点正确响应，返回数据格式正确 |
| IP并发控制 | 超出限制正确返回429状态码 |

### 7.2 错误处理验收

| 场景 | 预期行为 |
|-----|---------|
| 上传文件过大 | 提示"文件超过大小限制" |
| 任务超时 | 状态更新为timeout |
| 算法执行错误 | 状态更新为failed，error_msg记录错误信息 |
| 队列已满 | 返回"任务队列已满，请稍后重试" |

---

## 8. 技术选型建议

### 8.1 前端技术

- React或Vue.js单页面应用
- UI组件库：Element Plus或Ant Design

### 8.2 后端技术

- Python Web框架：Flask或FastAPI
- 任务队列：Celery或自定义线程池
- 文件处理：Pandas、Scanpy

### 8.3 数据存储

- 用户数据：文件系统(USER_DATA目录)
- 配置存储：YAML文件

---

*文档版本: 1.0*
*创建日期: 2026-04-13*
