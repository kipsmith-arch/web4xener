---
stepsCompleted:
  - step-01-init
  - step-e-01-discovery
  - step-e-02-review
  - step-e-03-edit
inputDocuments:
  - name: design.md
    path: d:\data\university\BGI\researchgroup\mission\web4xener\design.md
  - name: brainstorm-agent-platform-deepening-2026-06-27
    path: _bmad-output/brainstorming/brainstorm-agent-platform-deepening-2026-06-27/brainstorm-intent.md
workflowType: 'prd'
documentCounts:
  briefCount: 0
  researchCount: 0
  brainstormingCount: 2
  projectDocsCount: 1
lastEdited: '2026-06-27'
editHistory:
  - date: '2026-05-12'
    changes: '新增用户系统模块(§3.1.8)、用户类型(§2.1)、用户场景(§2.2)、可见性控制、配额规则、过期清理；重写安全性需求(§6.4)；更新数据约束(§3.4)、系统架构(§4.1)、.env配置(§4.2)、验收标准(§7)'
  - date: '2026-05-12-v2'
    changes: '移除密码，改为邮箱验证码鉴权；合并注册与登录为统一验证码流程（首次自动创建账户）；移除未激活账户概念和相关约束'
  - date: '2026-05-12-v3'
    changes: '管理员登陆前后端完全统一（用户看不出区别）：前端统一展示验证码发送→输入验证码，后端检测管理员邮箱后不发送邮件，管理员在验证码输入框中输入密码，后端按bcrypt校验'
  - date: '2026-06-25'
    changes: '全面对齐实际实现：重写页面设计(§5)反映三栏布局/全页结果/三种视图；更新功能模块(§3)反映子进程执行/双存储/分块上传/细化保存全局等；更新系统架构(§4)反映YAML+PG双写/子进程隔离/Redis验证码；更新验收标准(§7)；删除所有与实现不符的过期描述'
  - date: '2026-06-26'
    changes: '引入AI Agent模块：更新产品愿景(§1)和价值主张；新增Agent用户场景(§2.2场景八/九/十)；新增§3.1.10 AI Agent协作模块（委托-验收/对话栏/双向联动/分层上下文/两层调整/细分建议/会话管理）；更新注释流程(§3.1.4)描述委托-验收模型；更新系统架构(§4.1)添加Agent Loop层；更新结果页布局(§5.3)添加Agent对话栏；新增§6.6 Agent性能与可靠性需求；新增§7.3 Agent验收标准和§7.4 Agent错误处理'
  - date: '2026-06-27-v1'
    changes: '注入分布式架构需求：§3.1.10 Agent执行架构移除架构决策（ASSUMPTION标签、Harness选型、组件表），改为业务能力表；§3.1.10 Agent会话管理移除ASSUMPTION标签和Harness选型行；§4.1 系统架构图移除技术实现细节（JWT/Redis/multiprocessing等），改为纯逻辑分层；§6.6 新增分布式扩展需求（多Worker并行消费/跨实例状态广播/全链路追踪/中间件降级）'
  - date: '2026-06-27-v2'
    changes: 'Agent平台深化设计：核心范式从委托-验收改为Autopilot值守（系统永不阻塞等用户决策）；单Agent拆为三Agent混合编排（Quality Gate/Optimizer/Counselor）；新增Autopilot参数表和局部重试模型；新增candidate_annotation闭世界约束；新增RAG记忆体系和审计日志；新增事后叙事；新增MoSCoW优先级；更新产品愿景(§1.2)、价值主张(§1.3)、用户场景(§2.2)、注释流程(§3.1.4)、Agent模块(§3.1.10)、系统架构(§4.1)、非功能需求(§6.6)、验收标准(§7.3/7.4)'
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

打造一款简洁易用的Web应用平台，让用户能够通过可视化界面上传数据、配置参数、提交任务并查看分析结果，从而降低Xener算法的使用门槛，扩大其应用范围。AI Agent 以 Autopilot 值守模式运行——系统永不阻塞等待用户决策，自主监控并优化注释流程，用户事后审阅完整报告即可。三Agent混合编排（Quality Gate / Optimizer / Counselor）将确定性逻辑与LLM判断力结合，实现无人值守自主优化。

### 1.3 核心价值主张

- **简化操作流程**: 用户无需编写代码，通过Web界面即可完成复杂的生物信息学分析
- **Autopilot 值守优化**: Agent 自主监控注释流程，Quality Gate 检测质量不达标时 Optimizer 自动调参重试（单向推进、局部重试上限3次），系统永不阻塞等待用户决策
- **事后叙事与审阅**: 注释完成后 Counselor 生成可读叙事报告，用户事后查看完整决策链与优化轨迹，无需全程看守
- **任务管理**: 支持多任务队列管理，用户可随时查看任务状态和历史记录
- **多维度可视化**: 提供UMAP散点图、基因-细胞类型关系力导向图、三列证据表三种视图
- **双向联动**: Agent 对话栏与可视化区域双向联动——对话提及对象时可视化高亮，可视化点击对象时对话展开
- **细分分析支持**: 支持对特定细胞簇进行进一步细分，Agent 在权重接近时主动建议细分
- **个人任务隔离**: 注册用户拥有独立的私有任务空间，与公共任务区分管理，可随时切换任务可见性

---

## 2. 用户需求

### 2.1 目标用户

**专业背景：**
- 生物信息学研究人员
- 植物学家
- 农业科研人员
- 单细胞数据分析初学者

**账户类型：**
- 公共账户（访客）：未登录状态，可查看公共任务、提交 public 任务
- 个人账户（注册用户）：邮箱验证码登录（首次即自动注册），拥有独立的私有任务空间
- 管理员账户：`ADMIN_EMAILS` 环境变量配置 + 密码验证，登录后进入后台管理页面（当前为占位页面）

### 2.2 用户场景

**场景一：提交注释任务**
1. 用户打开Web应用，进入落地页；点击"Try →"进入Lab Dashboard（/try）
2. 右侧栏展示任务提交表单，用户上传h5ad和fasta文件，选择组织类型和参考物种
3. 用户填写任务标签（实时异步校验唯一性）和Cluster Key
4. 登录用户可选择可见性（默认private），公共账户固定public
5. 用户点击提交，系统创建工作区并开始处理；任务出现在左侧任务列表

**场景二：查看任务状态**
1. Lab Dashboard左侧栏展示任务列表，public任务排前、private排后
2. 每个任务卡片显示状态指示灯（运行中带脉冲动画）、标签、提交时间、可见性标识
3. 选中运行中任务时，中央区域展示AssemblyLine进度条（7个步骤站）
4. 运行中任务通过WebSocket实时推送状态变化，连接失败后降级为HTTP轮询（5秒间隔）

**场景三：查看结果**
1. 选中已完成任务后，中央区域展示UMAP散点图
2. 点击"Browse Result"按钮跳转至独立的结果页面（/result/:taskId）
3. 结果页提供三种视图切换：UMAP散点图、基因-细胞类型力导向图、三列证据表
4. 浮动面板可拖拽，提供图例、参数、权重表、最佳同源、细分功能

**场景四：细分分析**
1. 在结果页浮动面板的"Subcluster"区域
2. 用户选择要细分的簇ID和两个候选细胞类型
3. 点击"Generate"按钮，系统执行细分分析
4. 细分结果展示在浮动面板内的UMAP缩略图中
5. 用户可点击"Save to Global"将细分结果回写到全局注释

**场景五：用户登录（首次即自动注册）**
1. 用户点击页面头部"Login"按钮，弹出登录弹窗
2. 用户输入邮箱，系统发送 6 位数字验证码到该邮箱
3. 用户在6个独立输入框中输入验证码（支持粘贴），系统校验通过后：若邮箱首次使用则自动创建账户，否则直接登录
4. 登录成功后关闭弹窗，页面刷新显示个人+公共任务列表

**场景六：登录用户提交私有任务**
1. 已登录用户在任务提交表单中可见性开关默认为private
2. 用户可切换为public（切换时弹窗提示"该任务将向所有人展示"）
3. 提交后任务标记为private，仅自己可见

**场景七：管理员登录进入后台**
1. 管理员在登录弹窗输入管理员邮箱并点击发送验证码（界面与普通用户完全一致）
2. 管理员在验证码输入框中输入管理员密码，后端校验通过后签发的JWT含`is_admin`标识
3. 登录后可访问/admin页面（当前为占位页面，含Status/Users/Tasks三张占位卡片）

**场景八：Autopilot 值守与事后审阅**
1. 用户提交任务后，Agent 以 Autopilot 模式自主运行全流程，系统不阻塞等待用户决策
2. 每个步骤完成后 Quality Gate 自动检测质量：达标则推进，不达标则 Optimizer 调参重试（局部重试上限3次）
3. Optimizer 调参产出因果对（参数变更→指标变化），写入审计日志和 RAG 记忆
4. 注释完成后 Counselor 生成叙事报告，通过结果页左侧对话栏呈现：整体概览、各 cluster 注释结果、优化轨迹（哪些参数被调整、指标如何变化）、疑点标注
5. 用户回来查看叙事报告，可点击提及对象联动可视化高亮；满意则确认，有疑问则进入协作讨论（场景九）

**场景九：Agent 协作讨论与调整**
1. 用户在对话栏中与 Counselor 讨论某 cluster 的注释结果（如"cluster 3 的注释理由是什么？"）
2. Counselor 解释证据链：哪些标记基因→哪些同源→哪些细胞类型，对话提及对象时可视化联动高亮
3. 用户可要求调整（如"换个参考物种重跑"或"调整 cluster 5 的注释"）
4. **局部调整**（步骤6细胞注释，仅影响当前 cluster）：Optimizer 在 candidate_annotation 闭世界约束下（仅从首次运行候选中选取）调参重试，Counselor 生成更新叙事
5. **全局调整**（步骤1-5，影响所有 cluster）：Counselor 提示影响范围并确认，Optimizer 从受影响步骤起重跑，自动 diff 标记变化 cluster 对话为旧版
6. 调整完成后再叙事→审阅循环，直至用户确认

**场景十：Agent 细分建议**
1. Counselor 在叙事中主动标注权重接近的 cluster（top-2 celltype 的 init_weight 比值 > 0.5），建议执行细分
2. 用户可选择采纳 Counselor 建议或手动选择细分参数
3. 细分完成后 Counselor 展示细分结果缩略 UMAP，并建议是否保存到全局注释
4. 细分操作的手动入口始终可用（浮动面板 Subcluster 区域），Counselor 建议不替代手动操作

---

## 3. 功能需求

### 3.1 核心功能模块

#### 3.1.1 环境初始化模块

| 功能描述 | 技术要求 |
|---------|---------|
| Web应用启动时初始化Xener算法环境 | 加载xener包和依赖项 |
| 算法对象常驻内存 | XenerEngine单例包装器 |
| 读取系统配置 | 从.env文件加载配置参数（pydantic-settings） |
| 提供初始化状态查询 | `/api/init/status` 返回引擎就绪状态 |

#### 3.1.2 任务提交模块

| 功能描述 | 技术要求 |
|---------|---------|
| 用户文件上传 | 支持h5ad和fasta文件上传（≤100MB单次上传，>100MB分块上传，5MB/块） |
| 分块上传 | 支持断点续查（查询已上传块状态、重传缺失块）、MD5校验、合并 |
| 参数收集 | 组织类型、参考物种、Cluster Key、任务标签、可见性 |
| 参数验证 | 文件扩展名校验、标签唯一性异步校验（字母数字+下划线+连字符，≤255字符） |
| 工作区创建 | 在USER_DATA目录下创建任务文件夹，复制上传文件，备份原始h5ad |
| 配置文件生成 | 自动生成data_info.yaml |

#### 3.1.3 任务队列管理模块

| 功能描述 | 技术要求 |
|---------|---------|
| 任务队列管理 | 线程安全有界FIFO队列 |
| 队列容量限制 | MAX_QUEUE_LEN控制最大队列长度 |
| 任务状态跟踪 | 记录各步骤执行状态，WebSocket实时推送变化 |
| 超时处理 | 超过MAX_TIME_LIMITS（秒）则终止子进程并更新状态 |
| 队列重建 | 系统启动时PG优先+YAML兜底恢复队列状态 |
| 队列状态查询 | `/api/queue/status` 返回队列大小、执行中任务、排队任务列表 |

#### 3.1.4 注释流程模块

任务以子进程（`multiprocessing.Process`）方式执行，与主进程隔离，支持强制终止。

注释流程包含以下步骤：

1. **初始化任务**: 创建输出目录，计算PCA和neighbors，执行leiden聚类和UMAP降维，预生成xener_result.zip
2. **获取标记基因**: 正常流程中由init步骤内联完成并跳过；仅用于断点恢复
3. **计算基因权重**: 根据marker_weight_method计算基因权重
4. **同源映射**: 使用BLAST进行跨物种同源基因映射
5. **获取top基因**: 筛选排名靠前的标记基因
6. **细胞注释**: 执行细胞类型注释
7. **保存结果**: 输出注释结果和UMAP可视化

每个步骤具有幂等性：若中间结果已存在则跳过，支持断点恢复。

**Agent Autopilot 值守模型**：Agent 以 Autopilot 模式自主运行全流程，系统永不阻塞等待用户决策。每步完成后 Quality Gate 自动检测质量，不达标时 Optimizer 在局部重试上限内调参重跑（Step5 topk 重试上限3次，Step6 candidate_annotation 重试上限3次）。调整时利用步骤幂等性从受影响步骤起重跑，前序中间结果复用——步骤1-5为全局断点（影响所有 cluster），步骤6-7为局部断点（仅影响当前 cluster）。详见 §3.1.10。

#### 3.1.5 细分流程模块

| 功能描述 | 技术要求 |
|---------|---------|
| 簇选择 | 用户选择要细分的簇ID |
| 细胞类型选择 | 用户选择两个候选细胞类型 |
| 执行细分 | 调用refine_single_cluster()进行细分 |
| 结果展示 | 展示细分后的UMAP图 |
| 保存到全局 | 将细分结果通过UMAP坐标匹配回写到xener_result.zip（原子写入） |
| 细分列表 | 查询任务的所有已有细分结果 |
| 结果缓存 | 已生成的细分结果自动缓存，再次访问直接返回 |

#### 3.1.6 结果展示模块

结果以独立全屏页面展示（/result/:taskId），提供三种视图和浮动面板：

**视图一：UMAP散点图**
- Canvas渲染，D3缩放/平移
- 悬停提示（最近点查询，quadtree加速）
- 图例可点击高亮、可拖拽
- 小地图覆盖层
- 双击重置视图
- 支持按簇过滤显示

**视图二：基因-细胞类型关系图**
- D3力导向布局，渲染GEXF格式XML
- 三态交互：State1仅细胞类型节点 → State2展开上游基因/同源 → State3高亮特定路径
- 节点类型：基因（青色圆形）、同源（琥珀色矩形）、细胞类型（红色矩形）
- 支持缩放/平移/拖拽

**视图三：证据表**
- D3 SVG三列布局（基因 | 同源 | 细胞类型），有向边连接
- Barycenter交叉减少排序
- 点击交互：细胞类型→共享状态驱动图展开；基因/同源→局部聚焦
- 支持行内拖拽重排（临时，数据变更后重置）

**浮动面板**（可拖拽，可折叠各区域）：
- 图例：细胞类型色块，点击可高亮UMAP
- 参数：组织、物种、Cluster Key、提交时间
- 权重表：按init_weight降序，含权重条可视化，可点击驱动图展开
- 最佳同源：每基因最佳同源表（由GEXF XML relation_confidence计算），可点击驱动State3
- 细分：两个细胞类型选择器 + "Generate"按钮 + 缩略UMAP + "Save to Global"按钮

**文件下载**：xener_result.zip、refine结果文件

#### 3.1.7 图谱API封装模块

将知识图谱的查询方法封装为REST API，供前端及外部系统调用。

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
- 稀疏矩阵使用压缩的 CSR 格式 JSON 序列化
- DataFrame 使用列式 JSON 格式

**get_genecount_kg / get_celltypecount_kg**
- Path Parameter: `celltype` 或 `gene` 字符串
- Response: `{ "count": <int> }`

**get_gene2celltype_kg**
- Request Body (JSON):
  - `homolo_nodes`: `list[str]` (必填)
  - `organ`: `str` (可选)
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

- 使用 slowapi 实现 IP 限流（默认 100/分钟，`API_RATE_LIMIT` 配置）
- 基于 asyncio.Semaphore 实现 Per-IP 并发控制（默认 10，`API_CONCURRENCY` 配置）
- 全局 API 超时中间件：`API_TIMEOUT` 秒（默认 30），超时返回 504
- 超出限制返回 `429 Too Many Requests`
- `DEV_MODE` 开启时跳过限流

#### 3.1.8 用户系统模块

##### 用户类型

| 类型 | 标识方式 | 特征 |
|------|---------|------|
| 公共账户 | 未登录状态 | 无需注册；仅可提交 public 任务；查看公共任务列表 |
| 个人账户 | 邮箱验证码登录（首次即自动注册） | 可提交 public/private 任务；查看公共+个人任务列表；任务配额限制 |
| 管理员账户 | `ADMIN_EMAILS` 环境变量配置 + 密码验证 | 登录后进入后台管理页面（当前为占位页面） |

##### 登录与鉴权

**普通用户（非管理员邮箱）：**
- 不设置密码，使用邮箱验证码鉴权
- 用户输入邮箱后系统发送 6 位数字验证码到该邮箱（有效期 10 分钟，Redis `verify:{email}` 600s TTL）
- 验证码单次使用（Redis `GETDEL` 原子操作）
- 用户输入验证码，系统校验通过后：
  - 若邮箱对应的账户不存在，自动创建个人账户（处理并发创建竞态）
  - 若账户已存在，直接登录，更新 `last_login_at`
- 首次使用即为自动注册，无需额外注册步骤
- 发送验证码限流：同一邮箱 60 秒内仅允许一次
- 登录限流：同一邮箱 60 秒内最多 5 次尝试

**管理员（配置于 `ADMIN_EMAILS` 的邮箱）：**
- 前端界面与普通用户完全一致
- 输入管理员邮箱后，前端同样显示"验证码已发送"并展示验证码输入框
- 后端检测到管理员邮箱后不实际发送邮件，sleep 1.5s（抗时序攻击），管理员在验证码输入框中输入管理员密码
- 后端校验：若邮箱属于管理员 → 按密码校验（bcrypt，`asyncio.to_thread`）；否则 → 按验证码校验

**通用规则：**
- 登录后签发 JWT token，载荷：`{user_id, email, is_admin, exp, iat}`，HS256 签名
- JWT 过期时间：`JWT_EXPIRATION_DAYS`（默认 7 天）
- 登出时将 token 加入 Redis 黑名单（`blacklist:{sha256(token)}`，剩余 TTL 过期自动清除）
- 不强制登录，未登录状态以公共账户身份使用系统
- 认证中间件静默降级：无效/过期/黑名单 token → 视为匿名用户；Redis 不可用时跳过黑名单检查

##### 任务可见性控制

- 公共账户提交任务：仅 public，无可见性选择
- 个人账户提交任务：默认 private，可通过 toggle 开关切换为 public；切换至 public 时提示"该任务将向所有人展示"
- 任务完成后：任务所有者可在任务卡片上通过 toggle 开关随时切换 public/private
- 后端提供 `PATCH /api/tasks/{id}/visibility` 接口支持切换

##### 任务配额规则

| 账户类型 | 上限 | 超限行为 |
|---------|------|---------|
| 公共账户 | 10 个任务 | 自动删除最早的任务 |
| 个人账户 | 10 个任务 | 提示用户手动删除已有任务后方可提交新任务 |

##### 任务过期清理

- 仅 private 任务保留期为 7 天，到期自动软删除（设置 `purged_at`）并清理工作区文件
- public 任务不按时间过期，仅通过配额淘汰机制管理
- private 任务过期前 3 天和最后 1 天通过邮件通知任务所有者（Redis 去重键防止重复发送）
- 清理范围：status 为 `finished`/`failed`/`queued` 的任务
- 系统定时扫描（每小时，1000 条/批）执行清理任务

#### 3.1.9 其他功能模块

**配置查询模块**

| 端点 | 方法 | 描述 |
|------|------|------|
| `/api/config/options` | GET | 获取可用器官和物种列表 |
| `/api/config/validate-label` | POST | 异步校验标签唯一性 |
| `/api/init/status` | GET | 引擎初始化状态 + 器官/物种 |
| `/api/init/organs` | GET | 可用器官列表 |
| `/api/init/species` | GET | 可用物种列表 |

**公共文件下载模块**

| 端点 | 方法 | 描述 |
|------|------|------|
| `/api/public/download` | GET | 从 `PUBLIC_FILE_DIR` 下载文件（query: `file`） |

#### 3.1.10 AI Agent Autopilot 模块

Agent 是产品的固有组成部分，不是可选模式。不存在"自动模式"与"Agent模式"的区分——用户提交任务后 pipeline 自动执行，Agent 对话栏始终在结果页面可用。Agent 为注释流程提供认知层：Autopilot 值守优化、质量门控、事后叙事、协作调整。

##### 核心范式：Autopilot 值守

| 原则 | 描述 |
|------|------|
| 永不阻塞 | 系统永远不阻塞等待用户决策，Agent 全程监控并自主调整参数，用户事后查看完整报告即可 |
| 单向推进 | Agent 只能调整当前步骤参数提升质量，不能回滚到更早步骤，保证流程单向推进 |
| 局部重试 | Step5 可调 topk 重跑（上限3次），Step6 可调 candidate_annotation 重跑（上限3次），不循环不回滚 |
| 疑点推进 | 深层问题记录疑点继续推进，而非阻塞等待；Counselor 在叙事中标注疑点供用户审阅 |
| Step3 暂不优化 | marker_weight_method 作用有限且缺乏明确质量指标，暂不自主优化，留待 xener 策略扩展 |

##### 三 Agent 混合编排

Agent 平台不等于全 LLM——确定性逻辑用代码，LLM 仅用于需要判断力的环节：

```
Quality Gate（规则代码）
  ↓ 不达标
Optimizer（LLM 混合：规则判定 + LLM 调参策略）
  ↓ 执行调参重跑
Counselor（LLM：疑点解释 + 事后叙事 + 用户交互）
```

| Agent | 类型 | 职责 | LLM 使用 |
|-------|------|------|----------|
| Quality Gate | 纯代码 | 确定性指标计算 + 阈值判定 + 疑点标记 | 无 |
| Optimizer | 混合 | Quality Gate 判定是否达标 → 不达标时 LLM 决定调参策略 → 规则代码执行调参并重跑 → 循环 | 仅"判断"环节 |
| Counselor | 纯 LLM | 疑点解释、事后叙事生成、用户交互对话 | 全程 |

##### Autopilot 参数表

| 步骤 | 可调参数 | 质量指标 | LLM 策略 | 重试上限 |
|------|----------|----------|----------|----------|
| Step1 分群 | resolution, 簇数 | silhouette 系数, 簇大小分布 | LLM 调参量级 | 3 |
| Step4 同源映射 | model_species | 同源命中率 | LLM 亲缘判断 | 3 |
| Step5 topk 基因 | topk | KG 一致性得分 | LLM 增量策略 | 3 |
| Step6 细胞注释 | candidate_annotation | 置信度 + KG 一致性 | LLM 生物学合理性 | 3 |
| Step3 基因权重 | （暂无可调参数） | （暂无明确指标） | 暂不优化 | 0 |

##### candidate_annotation 闭世界约束

Step6 细胞注释首次运行时 candidate_annotation 必须为空（由 xener 自行推断），后续优化只能从首次运行返回的候选类型中选取，防止 LLM 幻觉引入不存在于知识图谱的细胞类型。闭世界约束 + KG 一致性检查 = 双重防幻觉。

##### Agent 对话栏

| 功能描述 | 技术要求 |
|---------|---------|
| 对话栏为结果页面固有组件 | 默认展开，用户可收起；非条件性组件 |
| 对话上下文绑定当前选中 cluster | 切换 cluster 时保留对话历史、刷新输入焦点；Counselor 同时拥有全局视角 |
| 流式消息渲染 | WebSocket 流式推送 Counselor 回复，逐 token 渲染 |
| 双向联动 | 对话提及对象 → 可视化高亮；可视化点击对象 → 对话展开相关讨论 |

##### 分层上下文

| 层级 | 内容 | 注入方式 |
|------|------|---------|
| 全局状态 | 任务参数、整体注释概览、各 cluster 总结、Autopilot 优化轨迹 | 结构化为 LLM system prompt 注入每个 cluster 会话 |
| cluster 上下文 | 当前 cluster 的标记基因、同源映射、权重、注释结果、Quality Gate 疑点 | 作为对话上下文前缀 |
| 对话历史 | 当前 cluster 的用户-Counselor 交互记录 | 会话内累积；cluster 切出时生成总结汇入全局状态 |

##### 审计日志

审计日志贯穿全流程，是 Autopilot 运行的基础数据源：

| 功能描述 | 要求 |
|---------|------|
| 全程记录 | 每个步骤的输入参数、输出指标、Quality Gate 判定、Optimizer 调参决策均记入审计日志 |
| 因果对 | Optimizer 每次调参产出因果对：参数 A 调为 B → 指标从 X 变 Y |
| 不可篡改 | 审计日志追加写入，不支持修改或删除 |
| 同源写入 | 审计日志、RAG 记忆、事后叙事共享同一数据流——一次写入，三种读取模式：审计看原始事件流，RAG 做因果对检索，叙事做时序聚合 |

##### RAG 记忆体系（Should 级）

| 环节 | 描述 |
|------|------|
| 写入 | Optimizer 循环产出的因果对（参数变更→指标变化）+ 审计日志事件流，结构化摘要后做 embedding |
| 检索 | Embedding 语义检索（模糊匹配历史相似场景）+ KG 路径检索（精确因果链），混合排序 |
| 消费 | Optimizer 读取相似历史调参效果反馈策略；Counselor 读取因果链生成叙事 |
| 隔离 | 按用户隔离，不跨用户共享记忆 |

##### 事后叙事（Should 级）

注释完成后 Counselor 基于审计日志和 RAG 因果链自动生成可读叙事报告，包含：
- 整体注释概览
- 各 cluster 注释结果及置信度
- Autopilot 优化轨迹（哪些参数被调整、指标如何变化、重试了几次）
- 疑点标注（Quality Gate 标记但无法自主解决的深层问题）
- 细分建议（权重接近的 cluster）

叙事报告以结构化卡片形式嵌入对话栏，用户可点击提及对象联动可视化。

##### 两层调整模型

xener 的 step-by-step 断点入口直接映射为局部/全局调整的边界：

| 调整类型 | 影响步骤 | 影响范围 | 执行方式 |
|---------|---------|---------|---------|
| 局部调整 | 步骤6（细胞注释） | 仅当前 cluster | Optimizer 在闭世界约束下调参重试，Counselor 生成更新叙事 |
| 全局调整 | 步骤1-5（init→get_topk_gene） | 所有 cluster | Counselor 提示影响范围→用户确认→Optimizer 从受影响步骤起重跑→自动 diff→标记变化 cluster 对话为旧版 |

##### Agent 细分建议

| 功能描述 | 技术要求 |
|---------|---------|
| 主动建议 | 当某 cluster 的 top-2 celltype init_weight 比值 > 0.5 时，Counselor 在叙事中主动建议执行细分 |
| 非强制性 | Counselor 建议不替代手动操作；浮动面板 Subcluster 手动入口始终可用 |
| 细分执行 | 用户采纳建议后，Agent 调用 xener skill 执行细分，展示细分结果缩略 UMAP |
| 保存建议 | Counselor 根据细分质量建议是否保存到全局注释 |

##### Agent 执行架构

Agent 不修改现有 pipeline 执行逻辑，通过 tool-use 调用同一 xener 引擎。最终产物均为相同的 xener_result.zip。

Agent 需具备以下业务能力：

| 能力 | 描述 |
|------|------|
| Quality Gate | 确定性指标计算 + 阈值判定 + 疑点标记（纯代码，无需 LLM） |
| Optimizer 编排 | Quality Gate 判定 → 不达标时 LLM 决定调参策略 → 规则代码执行调参并重跑 → 循环（混合架构） |
| Counselor 交互 | 事后叙事生成、疑点解释、用户对话、细分建议（纯 LLM） |
| 流式推送 | Counselor 回复逐 token 流式推送至用户 |
| 双向联动 | Counselor 回复中提及对象时驱动可视化高亮；可视化点击时驱动对话展开 |
| 审计日志 | 全程追加写入，产出因果对供 RAG 和叙事消费 |
| RAG 记忆 | 因果对结构化摘要 → Embedding + KG 混合检索 → Optimizer 策略反馈 |

##### Agent 会话管理

| 功能描述 | 要求 |
|---------|------|
| 会话创建 | 任务完成后自动创建 Counselor 会话，绑定任务 ID |
| 会话持久化 | 会话历史需持久化存储，支持跨会话恢复 |
| 会话恢复 | 用户关闭浏览器后重新打开，可恢复上次对话上下文 |
| 旧版对话标记 | 全局调整后，受影响 cluster 的对话标记为旧版，Counselor 提示用户结果已变更 |

##### MoSCoW 优先级

| 级别 | 内容 |
|------|------|
| **Must** | Autopilot 值守优化（单向推进+局部重试）、三 Agent 混合编排（Quality Gate 代码+Optimizer LLM 混合）、审计日志全程记录、candidate_annotation 闭世界约束 |
| **Should** | RAG 记忆体系（结构化摘要 embedding+语义检索）、事后叙事（运行结束后 Counselor 生成可读叙事报告） |
| **Could** | Embedding 语义检索增强、Optimizer 学习反馈（历史调参效果反馈到策略） |
| **Won't** | 全 LLM 架构、回滚机制、跨用户记忆共享 |

### 3.2 用户输入参数

| 参数名称 | 类型 | 来源 | 必填 | 说明 |
|---------|------|------|------|------|
| h5ad文件 | 文件 | 用户上传 | 是 | 单细胞表达矩阵 |
| fasta文件 | 文件 | 用户上传 | 是 | 蛋白序列文件 |
| organ | 下拉选择 | 用户输入 | 否 | 待测数据所属组织 |
| model_species | 多选框 | 用户输入 | 是 | 参考物种列表 |
| cluster_key | 文本输入 | 用户输入 | 否 | 聚类键名，默认"leiden" |
| 任务标签 | 文本输入 | 是 | 任务的唯一标识，字母数字+下划线+连字符，≤255字符 |
| 可见性 | 开关(toggle) | 否 | public/private，公共账户固定public，登录用户默认private |

### 3.3 系统自动生成参数

| 参数名称 | 说明 |
|---------|------|
| non_model_fasta | 用户上传fasta文件保存后的路径 |
| non_model_h5ad | 用户上传h5ad文件保存后的路径 |
| outdir | 工作区输出目录 |

### 3.4 数据约束

| 约束项 | 限制值 |
|-------|-------|
| 最大文件上传大小 | 1073741824字节（1GB） |
| 最大运行时间 | 1800秒（30分钟） |
| 每用户任务上限 | 10个 |
| private任务保留期 | 7天（到期自动清理） |

---

## 4. 系统设计

### 4.1 系统架构

```
┌─────────────────────────────────────────────────────────┐
│                  前端展示层 (Vue 3 SPA)                   │
├─────────────────────────────────────────────────────────┤
│  页面路由 │ 全局组件 │ Agent对话栏                        │
└──────────────────────┬──────────────────────────────────┘
                       │  /api  /ws
┌──────────────────────▼──────────────────────────────────┐
│               认证中间件层                                 │
├─────────────────────────────────────────────────────────┤
│  身份解析 → 权限判定                                      │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│                  业务服务层 (FastAPI)                      │
├─────────────────────────────────────────────────────────┤
│  任务管理 │ 文件处理 │ 用户服务 │ 限流/超时 │ WebSocket   │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│               Agent Autopilot 层                          │
├─────────────────────────────────────────────────────────┤
│  Quality Gate │ Optimizer │ Counselor │ 审计日志 │ RAG    │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│               任务执行层                                  │
├─────────────────────────────────────────────────────────┤
│  队列调度 │ 算法流程执行 │ 状态追踪                        │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│               算法引擎层                                  │
├─────────────────────────────────────────────────────────┤
│  XenerEngine (核心算法)                                   │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│                  存储层                                   │
├─────────────────────────────────────────────────────────┤
│  文件系统 │ 关系数据库 │ 缓存/消息                        │
└─────────────────────────────────────────────────────────┘
```

**双写策略说明**：任务数据同时写入文件和数据库，文件为执行真源，数据库为查询源。队列重建时数据库优先、文件兜底。

### 4.2 配置文件格式

#### .env配置文件

```env
# 服务配置
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
ALLOWED_ORIGINS=http://localhost:8000,http://localhost:5173
FRONTEND_DIST_DIR=                         # 空则不提供静态文件服务；非空必须为绝对路径

# 算法配置
XENER_CONFIG=xener/init.yaml

# 任务限制
MAX_TIME_LIMITS=1800                       # 秒
MAX_FILE_SIZE=1073741824                   # 字节
MAX_QUEUE_LEN=10
DEFAULT_CLUSTER_KEY=leiden

# 数据存储（非空必须为绝对路径）
USER_DATA_DIR=                             # 空则使用CWD/user_data
TEMP_UPLOAD_PATH=                          # 空则使用系统临时目录

# API限制
API_RATE_LIMIT=100/minute
API_CONCURRENCY=10
API_TIMEOUT=30                             # 秒

# 公共文件
PUBLIC_FILE_DIR=                           # 空则禁用；非空必须为绝对路径

# 数据库
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/xener
REDIS_URL=redis://localhost:6379/0

# 认证
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRATION_DAYS=7

# 管理员
ADMIN_EMAILS=admin@example.com
ADMIN_PASSWORD_HASH=bcrypt-hashed-password

# 邮件服务
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=your-smtp-password
EMAIL_FROM=noreply@example.com
SMTP_USE_TLS=false
SMTP_START_TLS=true
SMTP_TIMEOUT=10

# 开发模式（跳过限流，验证码固定"000000"）
DEV_MODE=false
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
| init | 初始化任务（内联计算markers，预生成UMAP） |
| get_markers | 获取标记基因（仅断点恢复用，正常流程跳过） |
| get_gene_weight | 计算基因权重 |
| mapping | 同源映射 |
| get_topk_gene | 获取Top基因 |
| cell_annotation | 细胞注释 |
| saving | 保存结果 |
| finished | 成功完成 |
| failed | 执行失败 |
| timeout | 运行超时 |
| cancelled | 已取消（内部可达，暂无用户API） |

### 4.4 任务队列重建逻辑

系统启动时按优先级重建队列：

1. **PG优先**：查询PG中状态为活跃（非 finished/failed/timeout/cancelled 且 purged_at 为空）的任务
2. **孤儿检测**：PG有记录但工作区目录缺失 → 标记为 failed
3. **YAML兜底**：扫描 USER_DATA 所有工作区的 data_info.yaml，找到 PG 中不存在的活跃任务
4. **合并入队**：将所有活跃任务标签提交给 TaskRunner 重建

---

## 5. 页面设计

### 5.0 落地页 (/)

**布局**: 全屏营销首页，固定顶部导航栏

**内容区块**:
- **Hero**: 标题"Xener"、副标题、4个流水线步骤卡片（带状态标签示意）
- **Schematic**: 手绘SVG UMAP散点图示意 + cluster图例 + CSV预览
- **Graph**: SVG知识子图示意（物种→基因→同源→细胞类型）
- **What's in the box**: 三列——Input(.h5ad/.fasta/model_species/organ)、Pipeline(5步+refine)、Output(zips/XML/log)
- **How it works**: 四段流程说明
- **Cite**: 引用块（论文待发表）

**交互元素**:
- "Try →"链接 → 跳转至 /try
- 导航栏区段锚点链接
- 回到顶部按钮
- `hideNavHeader: true`（不显示全局NavHeader）

**样式**: 1500+行CSS，支持 `prefers-reduced-motion`

### 5.1 Lab Dashboard (/try)

**布局**: 三栏布局（`min-width: 1024px`，非响应式）

```
┌──────────┬──────────────────────────┬──────────────┐
│ LeftBar  │       Center Area        │  RightBar    │
│  240px   │                          │   400px      │
│          │                          │              │
│ TaskList │  UmapCanvas / AssemblyLine│ TaskForm /   │
│ +Submit  │  / Empty                 │ TaskDetail   │
└──────────┴──────────────────────────┴──────────────┘
```

**左侧栏 (LeftSidebar)**:
- "Submit New Task"按钮
- 可滚动任务列表：每项含状态指示灯（运行中脉冲动画）、标签、时间、可见性标识（public/private）
- 选中任务高亮（左边框+背景色）
- 任务排序：public在前，按提交时间降序

**中央区域**:
- 选中已完成任务 → 展示 UmapCanvas（带淡入动画）
- 选中运行中任务 → 展示 AssemblyLine 进度条（7站：Init→Markers→Weight→Mapping→TopK→Annotation→Saving，完成站显示绿色勾，运行站高亮放大）
- 未选中 → 空状态提示

**右侧栏 (RightSidebar)**:
- 未选中任务 → 展示 TaskForm
- 选中任务 → 展示 TaskDetail

### 5.2 任务提交表单 (TaskForm)

嵌入右侧栏，非独立弹窗。

**文件上传区**: 两个 FileUpload 组件（H5AD + FASTA），支持拖拽上传，显示文件信息+删除按钮

**参数区**:
- 组织类型（下拉选择，选项从 `/api/config/options` 获取）
- 参考物种（多选框，选项从 `/api/config/options` 获取）
- Cluster Key（文本输入，默认"leiden"）
- 任务标签（文本输入，失焦时异步校验唯一性）

**可见性区**:
- 已登录：el-switch 开关（默认private），切换至public时弹窗确认
- 未登录：提示"匿名任务为公开"

**提交流程**: 校验 → 上传文件（大文件自动分块，支持重试） → 创建任务 → 重置表单

### 5.3 结果页面 (/result/:taskId)

独立全屏页面（非弹窗），`hideNavHeader: true`。

**布局**: 左侧 Agent 对话栏 + 右侧可视化区

```
┌────────────┬──────────────────────────────────────────┐
│  Agent     │  顶部导航栏: ← 返回 │ 标签 │ 簇选择 │ 下载  │
│  对话栏    ├──────────────────────────────────────────┤
│  (可收起)  │          可视化区                         │
│  ~320px    │  UMAP / Graph / Table (ViewSwitcher)     │
│  默认展开  │  + FloatingPanel (可拖拽)                │
│            │                                          │
└────────────┴──────────────────────────────────────────┘
```

**Agent 对话栏** (左侧，固有组件):
- 默认展开，用户可点击收起按钮折叠为窄条（仅显示图标）
- 对话上下文绑定当前选中 cluster，顶部显示当前 cluster ID
- 消息流式渲染（WebSocket 逐 token 推送）
- 双向联动：对话提及对象 → 右侧可视化高亮；可视化点击对象 → 对话展开相关讨论
- 叙事报告以结构化卡片形式嵌入对话（整体概览 + 各 cluster 注释 + 置信度 + Quality Gate 信号 + 优化轨迹 + 疑点标注）
- 旧版对话警告横幅（全局调整后受影响 cluster 的对话标记为旧版）
- 收起后仅显示最新一条消息摘要和未读指示器

**主显示区**: 三种视图通过 ViewSwitcher（右侧玻璃态按钮组）切换：
- **UMAP**: UmapCanvas 组件
- **Graph**: GeneCelltypeGraph 组件
- **Table**: EvidenceTable 组件

**浮动面板 (FloatingPanel)**:
- 可拖拽覆盖层，280px宽，各区可折叠
- **Legend**: 细胞类型色块，点击高亮UMAP
- **Parameters**: 组织、物种、Cluster Key、提交时间
- **Weights**: 权重表（按init_weight降序，含权重条），可点击驱动Graph展开
- **Best Homolo**: 基因→最佳同源表，可点击驱动Graph State3
- **Subcluster**: 两个细胞类型选择器 + "Generate"按钮 + 缩略UMAP + "Save to Global"按钮

**交互状态模型**:
- State1: 仅显示细胞类型节点
- State2: 点击某细胞类型 → 展开其上游基因/同源节点
- State3: 点击特定路径 → 高亮 gene→homolo→celltype 完整路径

### 5.4 任务详情 (TaskDetail)

嵌入右侧栏：

- 信息区：标签、提交时间、组织、物种
- 状态区：状态指示灯+文本、进度条（运行中）、步骤名、错误信息
- 操作区（已完成）："Browse Result"按钮 → 跳转 /result/:taskId、下载按钮
- 可见性区（任务所有者）：toggle开关，切换时确认弹窗

### 5.5 登录弹窗 (LoginModal)

Teleported 覆盖层弹窗，两步流程：

**Step 1**: 邮箱输入 → "Send Code"按钮 → 调用 `/api/auth/send-code`
**Step 2**: 6位验证码输入（6个独立输入框，自动进位，支持粘贴） → "Login"按钮 → 调用 `/api/auth/login`

- 60秒重发倒计时
- "修改邮箱"链接（回到Step 1）
- 缩放+透明度过渡动画

### 5.6 管理员页面 (/admin)

**路由守卫**: `requiresAdmin: true`，非管理员重定向至 /try

**内容**: 占位页面，3张卡片（Status / Users / Tasks），暂无实际管理功能

---

## 6. 非功能需求

### 6.1 性能需求

- 页面加载时间 < 3秒
- 大文件支持分块上传（>100MB自动启用，5MB/块，最多3次重试）
- 同时只能运行一个注释任务（TaskRunner单线程）
- 子进程隔离执行，支持强制终止（terminate + kill）

### 6.2 可靠性需求

- 任何系统错误返回友好提示信息
- 常见错误处理：h5ad文件太大、var_name与fasta基因名不匹配
- 任务超时自动停止并更新状态
- 子进程被杀后正确回收资源
- YAML原子写入（`_atomic_yaml_write`，写临时文件后rename）
- 双写一致性：子进程完成后YAML→PG同步，队列重建时PG+YAML交叉验证

### 6.3 可用性需求

- 任务提交表单嵌入侧边栏，无需弹窗或滚动
- 错误信息以message形式返回
- 操作流程简单直观
- WebSocket连接失败后自动降级为HTTP轮询（3次重试后切换，5秒轮询间隔）

### 6.4 安全性需求

#### 认证安全

- 普通用户使用邮箱验证码鉴权，不设置密码——无密码存储和泄漏风险
- 验证码存储于Redis（`verify:{email}`），非数据库
- 管理员账户使用 bcrypt 密码哈希验证，密码哈希通过 `ADMIN_PASSWORD_HASH` 环境变量配置
- 验证码为 6 位数字，有效期 10 分钟，单次使用后失效（GETDEL原子操作）
- JWT token 签名使用 `JWT_SECRET` 环境变量配置，载荷含 `is_admin`，默认过期时间 7 天
- 登出时token加入Redis黑名单（sha256哈希，剩余TTL过期）
- 认证为可选：未携带 token 的请求以公共账户身份处理
- 管理员邮箱检测后sleep 1.5s抗时序攻击（存在可测量时序差）
- 所有登录校验失败统一提示"验证码错误或已过期"，不暴露账户类型

#### 数据安全

- 用户上传文件存储在独立工作区，不暴露敏感路径信息
- PostgreSQL 数据库文件存储在服务端受控目录，禁止外部直接访问
- 用户邮箱地址不公开暴露在任务列表中

#### 权限控制

- 任务可见性切换仅限任务所有者操作（`require_owner` 中间件）
- 私有任务结果访问需 `require_result_access`（PG查询可见性，YAML-only任务视为public）
- 管理员账户通过 `ADMIN_EMAILS` 环境变量配置，不可通过注册获取
- `is_admin` 由运行时配置决定（登录时从 `ADMIN_EMAILS` 读取），非数据库持久化权威
- 图谱 API 对外暴露，需实现 IP 并发控制

#### 邮件安全

- 验证码单次使用，有效期 10 分钟
- SMTP 凭据通过环境变量配置，不写入代码或配置文件

### 6.5 图谱API并发控制需求

| 约束项 | 限制值 |
|-------|-------|
| 单IP请求频率限制 | 100/分钟（`API_RATE_LIMIT` 可配置） |
| 单IP并发连接数限制 | 10（`API_CONCURRENCY` 可配置） |
| 全局API超时时间 | 30秒（`API_TIMEOUT` 可配置） |

### 6.6 AI Agent 性能与可靠性需求

#### Quality Gate 可靠性

- Quality Gate 为纯代码确定性逻辑，不依赖 LLM，判定结果可重复
- 质量指标计算延迟 < 1秒（不增加 pipeline 步骤间等待）
- 疑点标记覆盖率 > 95%（已知质量问题的步骤不遗漏标记）

#### Optimizer 可靠性

- Optimizer 单步局部重试上限严格执行（Step5 topk 3次、Step6 candidate_annotation 3次），超过上限立即停止并标记疑点推进
- candidate_annotation 闭世界约束严格执行：后续优化仅从首次运行候选中选取，不得引入新类型
- Optimizer 调参决策全程记入审计日志，因果对（参数变更→指标变化）完整可追溯
- LLM 调参策略失败（格式错误/参数越界）时回退至保守默认值，不阻塞流程

#### 延迟与响应性

- Counselor 回复首 token 延迟 < 3秒（LLM 推理 + system prompt 构建）
- 流式推送：Counselor 回复逐 token 通过 WebSocket 推送，用户无需等待完整回复
- 双向联动响应延迟 < 200ms（对话提及 → 可视化高亮 / 可视化点击 → 对话展开）
- 事后叙事生成延迟 < 15秒（注释完成后 Counselor 基于审计日志和因果链生成叙事）

#### 审计日志需求

- 审计日志追加写入，不可修改、不可删除
- 每个步骤的输入参数、输出指标、Quality Gate 判定、Optimizer 调参决策均记入
- 因果对数据结构：`{step, parameter, old_value, new_value, metric_before, metric_after, timestamp}`
- 审计日志、RAG 记忆、事后叙事共享同一数据流——一次写入，三种读取模式

#### RAG 记忆需求（Should 级）

- 因果对结构化摘要后做 embedding 存储
- 检索时 Embedding 语义检索 + KG 路径检索两路并行，结果融合排序
- RAG 记忆按用户隔离，不跨用户共享
- 冷启动阶段（无历史因果对）Optimizer 仅依赖内置规则，不依赖 RAG

#### 会话可靠性

- Counselor 会话持久化至 PostgreSQL（JSONB），用户关闭浏览器后可恢复
- 会话恢复时间 < 2秒
- 全局调整后旧版对话标记准确率 100%（无遗漏）
- 对话历史不丢失：即使 WebSocket 断连，消息通过 HTTP API 补偿同步

#### LLM 可用性

- Agent Autopilot 在 LLM 服务不可用时：Quality Gate 继续运行（纯代码），Optimizer 降级为保守默认值，Counselor 不可用但结果可视化仍可正常使用
- LLM 调用超时时间可配置（`AGENT_LLM_TIMEOUT`，默认 60 秒）
- Agent 不会因 LLM 异常而阻塞 pipeline 执行——pipeline 与 Agent Loop 解耦

#### 分布式扩展需求

- **多 Worker 并行消费**：Agent 任务需支持多 Worker 实例并行消费，保证至少一次语义（At-Least-Once）——同一任务不会被多个 Worker 重复执行至结果冲突，偶发重复消费不破坏数据一致性
- **跨实例状态广播**：Agent 状态变更需支持跨实例实时广播，使任意实例上的 WebSocket 连接都能收到状态更新，WebSocket 连接可路由到任意实例
- **全链路追踪**：Agent 调用链路需支持全链路追踪，通过 trace_id 串联 Quality Gate 判定、Optimizer 调参、Counselor 生成等环节，便于问题定位和性能分析
- **中间件降级**：消息中间件不可用时 Agent 系统需降级运行（如退化为单实例内存队列），保证基本可用性；降级状态下需记录降级事件并在恢复后自动切回

---

## 7. 验收标准

### 7.1 功能验收

| 功能 | 验收条件 |
|-----|---------|
| 环境初始化 | Web应用启动时正确加载Xener算法环境；`/api/init/status` 返回就绪状态 |
| 文件上传 | 支持h5ad和fasta文件上传；大文件（>100MB）自动分块上传；支持断点续查 |
| 任务提交 | 用户可填写所有必填参数并成功提交任务；标签异步校验唯一性 |
| 任务队列 | 队列满时拒绝新任务并返回提示；`/api/queue/status` 正确返回队列状态 |
| 注释流程 | 各步骤正确执行，状态正确更新；init步骤内联markers并跳过get_markers |
| 细分流程 | 可选择簇和细胞类型进行细分分析；可将结果保存到全局注释 |
| 结果展示-UMAP | Canvas渲染UMAP散点图，支持缩放/平移/悬停提示/图例高亮/小地图 |
| 结果展示-Graph | D3力导向图，三态交互模型，节点可展开/折叠 |
| 结果展示-Table | D3三列SVG布局，barycenter排序，点击高亮/聚焦 |
| 文件下载 | 可下载xener_result.zip和refine结果文件 |
| 队列重建 | 系统重启后正确恢复任务状态（PG优先+YAML兜底） |
| 图谱API | 各端点正确响应，返回数据格式正确 |
| IP并发控制 | 超出限制正确返回429状态码 |

### 7.2 用户系统验收

| 功能 | 验收条件 |
|-----|---------|
| 用户登录（验证码） | 输入邮箱→发送6位验证码→输入验证码→校验通过签发JWT；首次使用自动创建账户 |
| 用户登出 | 清除token（Redis黑名单+localStorage），恢复公共账户状态 |
| 管理员登录 | 前端交互与普通用户完全一致，后端根据邮箱判断：管理员校验密码、普通用户校验验证码；JWT含is_admin，登录后可访问/admin |
| 任务可见性-提交 | 公共账户仅public；登录用户默认private，toggle切换public时弹出提示 |
| 任务可见性-切换 | 任务所有者可在任务详情上通过toggle随时切换public/private |
| 任务列表区分 | 单一列表，public排前private排后，可见性标识区分 |
| 任务配额-公共 | 超过10个自动删除最早任务 |
| 任务配额-个人 | 超过10个提示手动删除 |
| 任务过期清理 | private任务7天自动清理；过期前3天和1天邮件通知 |

### 7.3 AI Agent 验收

| 功能 | 验收条件 |
|-----|---------|
| Agent 对话栏 | 结果页左侧固有组件，默认展开，可收起为窄条；非条件性渲染 |
| Autopilot 值守 | 注释流程全程不阻塞等用户决策；Quality Gate 自动检测质量，不达标时 Optimizer 调参重试 |
| 局部重试 | Step5 topk 重试上限3次、Step6 candidate_annotation 重试上限3次，超过上限标记疑点推进 |
| 闭世界约束 | Step6 后续优化仅从首次运行候选中选取，不引入新类型 |
| 事后叙事 | 注释完成后 Counselor 自动生成叙事报告：整体概览 + 各 cluster 注释 + 优化轨迹 + 疑点标注 |
| 审计日志 | 全程追加写入不可篡改；因果对（参数变更→指标变化）完整可追溯 |
| 对话交互 | 用户可在对话栏中与 Counselor 讨论，Counselor 回复包含证据链解释 |
| 双向联动-对话→可视化 | Counselor 回复中提及对象时，右侧可视化联动高亮 |
| 双向联动-可视化→对话 | 用户点击可视化中的对象时，对话栏展开相关讨论 |
| 局部调整 | Optimizer 对步骤6调整在闭世界约束下执行，仅影响当前 cluster |
| 全局调整 | Counselor 提示影响范围→用户确认→Optimizer 重跑→diff→标记旧版对话 |
| 细分建议 | Counselor 在 top-2 celltype 比值 > 0.5 时主动建议细分，用户可选择采纳或手动操作 |
| 会话持久化 | 用户关闭浏览器后重新打开，可恢复上次对话上下文 |
| 旧版对话标记 | 全局调整后受影响 cluster 的对话显示旧版警告横幅 |
| LLM 降级 | LLM 不可用时 Quality Gate 继续运行，Optimizer 降级为默认值，Counselor 不可用但可视化正常 |
| 流式渲染 | Counselor 回复逐 token 流式渲染，首 token 延迟 < 3秒 |
| RAG 记忆 | 因果对结构化摘要做 embedding，检索时 Embedding+KG 混合排序返回 |

### 7.4 错误处理验收

| 场景 | 预期行为 |
|-----|---------|
| 上传文件过大 | 提示"文件超过大小限制" |
| 任务超时 | 状态更新为timeout，子进程被终止 |
| 算法执行错误 | 状态更新为failed，error_msg记录错误信息 |
| 队列已满 | 返回"任务队列已满，请稍后重试" |
| 验证码错误 | 提示"验证码错误或已过期" |
| 验证码过期 | 同上 |
| 管理员密码错误 | 同上 |
| 任何登录校验失败 | 统一提示"验证码错误或已过期"，不区分普通用户/管理员，不暴露账户是否存在 |
| 登录频率超限 | 返回429"请求过于频繁，请稍后再试" |
| 标签重复 | 异步校验时提示标签已被使用 |
| LLM 服务不可用 | Quality Gate 继续运行，Optimizer 降级为保守默认值，Counselor 提示"Agent 暂时不可用"，结果可视化仍可正常使用 |
| LLM 调用超时 | Optimizer 回退至保守默认值，Counselor 提示"Agent 响应超时，请稍后重试" |
| Optimizer 调参策略失败 | 回退至保守默认值，不阻塞流程，记入审计日志 |
| Agent tool 调用失败 | Counselor 在对话中解释失败原因，建议用户手动操作或调整参数 |
| 重试超限 | Optimizer 停止重试，标记疑点推进，Counselor 在叙事中标注疑点 |
| 闭世界约束越界 | Optimizer 拒绝引入首次运行候选之外的类型，记录越界尝试到审计日志 |

---

## 8. 技术选型

### 8.1 前端技术

- **框架**: Vue.js 3 (Composition API) + Vite 单页面应用
- **UI组件库**: Element Plus
- **可视化**: D3.js v7（UMAP Canvas渲染、力导向图、三列SVG布局）
- **国际化**: vue-i18n（基础设施保留，当前仅英文UI，LanguageSwitcher组件未渲染）
- **状态管理**: Vue composable `ref()` 单例模式（Pinia声明但未启用）
- **HTTP客户端**: Axios（统一apiClient实例，自动注入Bearer token）
- **路由**: Vue Router 4（HTML5 history模式）

### 8.2 后端技术

- **Web框架**: FastAPI (async)
- **任务执行**: 自定义单线程 TaskRunner + multiprocessing.Process 子进程隔离
- **数据存储**: PostgreSQL (asyncpg) + Redis（验证码/token黑名单/缓存/去重键）
- **双写策略**: YAML（子进程真源） + PostgreSQL（API查询源）
- **文件处理**: Pandas、Scanpy
- **限流**: slowapi + asyncio.Semaphore per-IP并发控制
- **邮件**: aiosmtplib（支持TLS/STARTTLS）

### 8.3 数据存储

- **用户数据**: 文件系统(USER_DATA目录) + PostgreSQL + Redis
- **任务配置**: YAML文件（子进程读写） + PG Task表（API查询）
- **验证码**: Redis（非PostgreSQL）
- **Token黑名单**: Redis

---

*文档版本: 4.0*
*创建日期: 2026-04-13*
*更新日期: 2026-06-27 (v4.0: Agent平台深化设计——Autopilot值守、三Agent混合编排、RAG记忆、审计日志、事后叙事)*
