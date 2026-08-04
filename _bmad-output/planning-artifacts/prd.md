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
  - date: '2026-07-01'
    changes: '对齐分布式架构：三Agent→通用Skill-Agent(skill注入)；QG纯代码→分层(script硬地板+agent弹性评估)；Retry硬编码→SKILL.md定义+agent自管理+30min全局超时；架构图→Master-Worker-Agent分布式；新增uploading状态机状态；新增step_executions(JSONB)/Qdrant/RabbitMQ/gRPC/取消传播链/优雅关停/admin端点/Worker PG只读/队列状态API；技术选型更新为分布式栈'
  - date: '2026-07-01-v2'
    changes: '三文档对齐：§4.1 Master改为Go/Gin；§4.3 移除get_markers独立状态；§5.1 AssemblyLine 7站→6站；§5.3 结果页重构为ReportPage长页面+右侧CurtainDrawer+Pinia store+矢量导出；§8.2 技术选型对齐Go Master栈；补充矢量导出/CurtainDrawer/会话恢复/命令芯片功能'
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

打造一款简洁易用的Web应用平台，让用户能够通过可视化界面上传数据、配置参数、提交任务并查看分析结果，从而降低Xener算法的使用门槛，扩大其应用范围。AI Agent 以 Autopilot 值守模式运行——系统永不阻塞等待用户决策，自主监控并优化注释流程，用户事后审阅完整报告即可。通用 Skill-Agent（单 agent + skill 知识注入）将确定性守卫（script 硬地板）与 LLM 弹性评估结合，实现无人值守自主优化。

### 1.3 核心价值主张

- **简化操作流程**: 用户无需编写代码，通过Web界面即可完成复杂的生物信息学分析
- **Autopilot 值守优化**: Agent 自主监控注释流程，script 硬地板检测致命质量问题时 agent 自主调参重试（重试上限由 SKILL.md 定义），系统永不阻塞等待用户决策
- **事后叙事与审阅**: 注释完成后 Agent 生成可读叙事报告，用户事后查看完整决策链与优化轨迹，无需全程看守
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
2. 每个步骤完成后 script 硬地板自动检测致命质量问题：通过则推进，不达标则 Agent 自主调参重试（重试上限由 SKILL.md 定义）
3. Agent 调参产出因果对（参数变更→指标变化），写入审计日志和 RAG 记忆
4. 注释完成后 Agent 生成叙事报告，通过结果页左侧对话栏呈现：整体概览、各 cluster 注释结果、优化轨迹（哪些参数被调整、指标如何变化）、疑点标注
5. 用户回来查看叙事报告，可点击提及对象联动可视化高亮；满意则确认，有疑问则进入协作讨论（场景九）

**场景九：Agent 协作讨论与调整**
1. 用户在对话栏中与 Agent 讨论某 cluster 的注释结果（如"cluster 3 的注释理由是什么？"）
2. Agent 解释证据链：哪些标记基因→哪些同源→哪些细胞类型，对话提及对象时可视化联动高亮
3. 用户可要求调整（如"换个参考物种重跑"或"调整 cluster 5 的注释"）
4. **局部调整**（步骤6细胞注释，仅影响当前 cluster）：Agent 在 candidate_annotation 闭世界约束下（仅从首次运行候选中选取）调参重试，生成更新叙事
5. **全局调整**（步骤1-5，影响所有 cluster）：Agent 提示影响范围并确认，从受影响步骤起重跑，自动 diff 标记变化 cluster 对话为旧版
6. 调整完成后再叙事→审阅循环，直至用户确认

**场景十：Agent 细分建议**
1. Agent 在叙事中主动标注权重接近的 cluster（top-2 celltype 的 init_weight 比值 > 0.5），建议执行细分
2. 用户可选择采纳 Agent 建议或手动选择细分参数
3. 细分完成后 Agent 展示细分结果缩略 UMAP，并建议是否保存到全局注释
4. 细分操作的手动入口始终可用（浮动面板 Subcluster 区域），Agent 建议不替代手动操作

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

**Agent Autopilot 值守模型**：Agent 以 Autopilot 模式自主运行全流程，系统永不阻塞等待用户决策。每步完成后 script 硬地板自动检测致命质量问题（script 内确定性判定），不达标时 Agent 自主调参重跑（重试上限由各 skill SKILL.md 定义，agent 自行遵守，30min 全局超时为唯一硬性安全天花板）。调整时利用步骤幂等性从受影响步骤起重跑，前序中间结果复用——步骤1-5为全局断点（影响所有 cluster），步骤6-7为局部断点（仅影响当前 cluster）。详见 §3.1.10。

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

结果以独立全屏长页面展示（/result/:taskId），实验报告风格：

**四行网格布局**（50:50 列宽比，所有 Section 同屏可见）：

| 行 | 左栏 | 右栏 |
|----|------|------|
| Row1 | 全量 UMAP (正方形 UmapCanvas, filter-cluster=null) | 元信息 (MetaInfo) |
| Row2 | 当前 cluster UMAP (正方形 UmapCanvas, filter-cluster=selected) | 权重表 + Best Homolo (50:50) |
| Row3 | Evidence Table (min-height 400px) | GeneCelltypeGraph (min-height 400px) |
| Row4 | 两列 CandidateList | SubclusterPanel |

**GeneCelltypeGraph 三态模型**: State1 仅 celltype 节点 → State2 展开上游 gene+homolo → State3 高亮 gene→homolo→celltype 路径

**EvidenceTable 三列布局**: Gene | Homolo | Celltype，barycenter 交叉减少，点击 celltype→驱动 graph 展开并聚拢

**跨组件交互**: Pinia store (`useReportStore`) 统一管理高亮/聚焦/选中状态，操作某 Section 只改变共享状态，其他 Section 静默联动不自动滚动

**窗帘抽屉 (CurtainDrawer)**: 右侧覆盖层，半透明毛玻璃，拖拽手柄调宽，含 Agent 对话功能

**矢量导出**: 逐 Section 导出 SVG；整页 PDF 通过 `window.print()` + `@media print` CSS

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

Agent 是产品的固有组成部分，不是可选模式。不存在"自动模式"与"Agent模式"的区分——用户提交任务后 pipeline 自动执行，Agent 对话栏始终在结果页面可用。Agent 为注释流程提供认知层：Autopilot 值守优化、分层质量评估、事后叙事、协作调整。

##### 核心范式：Autopilot 值守

| 原则 | 描述 |
|------|------|
| 永不阻塞 | 系统永远不阻塞等待用户决策，Agent 全程监控并自主调整参数，用户事后查看完整报告即可 |
| 单向推进 | Agent 只能调整当前步骤参数提升质量，不能回滚到更早步骤，保证流程单向推进 |
| SKILL.md 定义重试 | 每个步骤的可调参数、质量指标、重试上限均由各 skill 的 SKILL.md 定义，Agent 自行遵守。30min 全局超时（Master 通过 PG `tasks.submit_time` + 定时扫描检测）为唯一硬性安全天花板 |
| 疑点推进 | 深层问题记录疑点继续推进，而非阻塞等待；Agent 在叙事中标注疑点供用户审阅 |
| Step3 暂不优化 | marker_weight_method 作用有限且缺乏明确质量指标，暂不自主优化，留待 xener 策略扩展 |

##### 通用 Skill-Agent 架构

Agent 平台不等于全 LLM——确定性守卫用 script 硬地板，LLM 仅用于需要判断力的环节：

```
通用 Skill-Agent（单 agent + skill 知识注入）
  ├─ Skill Registry → Agent 启动时注入 skill 列表
  ├─ Skill Core → Agent 按需加载 SKILL.md（领域知识、步骤定义、参数、重试上限）
  ├─ Skill Reference → Agent 推理中按需 RAG 检索详细文档
  └─ Tool-calling loop → Agent 自主决定何时调用哪个 MCP 工具
```

| 层面 | 类型 | 职责 | LLM 使用 |
|------|------|------|----------|
| Script 硬地板 | 纯代码 | 确定性指标计算 + 硬性下限判定 + 疑点标记（每个 step 的 script 自行检查，不依赖 LLM） | 无 |
| Agent 弹性评估 | LLM | 硬地板通过后，agent 结合 SKILL.md 知识 + 上下文评估质量，自主决定推进或调参 | 仅"判断"环节 |
| Agent 对话交互 | LLM | 疑点解释、事后叙事生成、用户交互对话 | 全程 |

Agent Service 使用 LangGraph 构建通用 agent（tool-calling loop），不包含任何领域特定逻辑——所有领域知识来自 skill。Worker 暴露通用 MCP 工具集（run_script/read_file/write_file/list_files/query_data），是 skill scripts 的执行环境，同样不含领域特定逻辑。新增 skill 只需在 `skills/` 下加目录，零代码改动。

##### 分层质量评估

| 层级 | 位置 | 确定性 | 描述 |
|------|------|--------|------|
| 代码硬地板 | script 内部 | 确定性 | 每个 step 的 script 自行检查硬性下限（如 silhouette 系数、同源命中率），不达标返回 `success:false` |
| LLM 弹性评估 | agent 层 | LLM 判断 | 硬地板通过后，agent 结合 SKILL.md 知识 + 步骤上下文评估质量，自主决定推进或调参。无硬编码阈值 |

**降级策略**：LLM 全不可用时——script 硬地板仍生效挡致命错误，弹性评估跳过（默认 passed 推进），对话功能提示不可用。

##### Autopilot 参数表

参数和重试上限由各 skill SKILL.md 定义（以下为 xener skill 的初始配置，后续 skill 可不同）：

| 步骤 | 可调参数 | 硬地板指标 | Agent 弹性评估维度 | 重试上限（SKILL.md） |
|------|----------|------------|---------------------|---------------------|
| Step1 分群 | resolution, 簇数 | silhouette 系数下限 | 簇大小分布合理性 | 3 |
| Step4 同源映射 | model_species | 同源命中率下限 | 亲缘远近判断 | 3 |
| Step5 topk 基因 | topk | KG 一致性得分下限 | 增量策略合理性 | 3 |
| Step6 细胞注释 | candidate_annotation | 置信度下限 | 生物学合理性 | 3 |
| Step3 基因权重 | （暂无可调参数） | （暂无硬地板） | 暂不优化 | 0 |

##### candidate_annotation 闭世界约束

Step6 细胞注释首次运行时 candidate_annotation 必须为空（由 xener 自行推断），后续优化只能从首次运行返回的候选类型中选取，防止 LLM 幻觉引入不存在于知识图谱的细胞类型。闭世界约束在 xener skill 的 step6_annotate.py script 内部实现（script 检查 candidate 列表，超出范围返回 error），不是 Worker 层级的守卫。

##### Agent 对话栏

| 功能描述 | 技术要求 |
|---------|---------|
| 对话栏为结果页面固有组件 | 默认展开，用户可收起；非条件性组件 |
| 对话上下文绑定当前选中 cluster | 切换 cluster 时保留对话历史、刷新输入焦点；Agent 同时拥有全局视角 |
| 流式消息渲染 | Agent 回复逐 token 流式推送，WebSocket `cluster_highlight` 事件驱动可视化联动 |
| 双向联动 | 对话提及对象 → 可视化高亮（Agent 输出含 `<<cluster:N>>` 标记 → Master 解析 → WS 推送）；可视化点击对象 → POST /api/sessions/{id}/focus → Agent 注入上下文 → 对话展开 |

##### 分层上下文

| 层级 | 内容 | 注入方式 |
|------|------|---------|
| 全局状态 | 任务参数、整体注释概览、各 cluster 总结、Autopilot 优化轨迹 | 结构化为 LLM system prompt 注入每个 cluster 会话 |
| cluster 上下文 | 当前 cluster 的标记基因、同源映射、权重、注释结果、script 硬地板疑点 | 作为对话上下文前缀 |
| Skill 知识 | SKILL.md 定义（步骤、参数、质量指标、重试上限）+ skill reference 文档 | Skill Registry/Core/Reference 三层按需注入 |
| 对话历史 | 当前 cluster 的用户-Agent 交互记录 | 会话内累积；cluster 切出时生成总结汇入全局状态 |

##### 审计日志

审计日志贯穿全流程，是 Autopilot 运行的基础数据源，写入 PG `step_executions` 表（JSONB columns: metrics/output_files/errors/debug_info）：

| 功能描述 | 要求 |
|---------|------|
| 全程记录 | 每个步骤的输入参数、输出指标、script 硬地板判定、Agent 弹性评估决策均记入 `step_executions` |
| 因果对 | Agent 每次调参产出因果对：参数 A 调为 B → 指标从 X 变 Y，写入 JSONB `debug_info` |
| 不可篡改 | `step_executions` 追加写入，不支持修改或删除 |
| 同源写入 | 审计日志、RAG 记忆、事后叙事共享同一数据流——一次写入 `step_executions`，三种读取模式：审计看原始事件流，RAG 做因果对检索（Qdrant embedding），叙事做时序聚合 |

##### RAG 记忆体系（Should 级）

| 环节 | 描述 |
|------|------|
| 写入 | Agent 循环产出的因果对（参数变更→指标变化）+ `step_executions` 事件流，结构化摘要后做 embedding 写入 Qdrant |
| 检索 | Embedding 语义检索（模糊匹配历史相似场景）+ KG 路径检索（精确因果链），混合排序 |
| 消费 | Agent 读取相似历史调参效果反馈策略；叙事生成读取因果链 |
| 隔离 | Qdrant 按 `user_id` 做 payload filter——用户只检索自己的因果对 embedding。Skill reference 文档为全局共享（无 user_id 过滤）。任务清除时级联删除该用户该任务的 embedding |

##### 事后叙事（Should 级）

注释完成后 Agent 基于审计日志（`step_executions`）和 RAG 因果链自动生成可读叙事报告，包含：
- 整体注释概览
- 各 cluster 注释结果及置信度
- Autopilot 优化轨迹（哪些参数被调整、指标如何变化、重试了几次）
- 疑点标注（script 硬地板标记但 agent 弹性评估无法自主解决的深层问题）
- 细分建议（权重接近的 cluster）

叙事报告以结构化卡片形式嵌入对话栏，用户可点击提及对象联动可视化。

##### 两层调整模型

xener 的 step-by-step 断点入口直接映射为局部/全局调整的边界：

| 调整类型 | 影响步骤 | 影响范围 | 执行方式 |
|---------|---------|---------|---------|
| 局部调整 | 步骤6（细胞注释） | 仅当前 cluster | Agent 在闭世界约束下通过 MCP `run_script` 调用 step6_annotate.py 调参重试，生成更新叙事 |
| 全局调整 | 步骤1-5（init→get_topk_gene） | 所有 cluster | Agent 提示影响范围→用户确认→Agent 从受影响步骤起通过 MCP `run_script` 重跑→自动 diff→标记变化 cluster 对话为旧版 |

##### Agent 细分建议

| 功能描述 | 技术要求 |
|---------|---------|
| 主动建议 | 当某 cluster 的 top-2 celltype init_weight 比值 > 0.5 时，Agent 在叙事中主动建议执行细分 |
| 非强制性 | Agent 建议不替代手动操作；浮动面板 Subcluster 手动入口始终可用 |
| 细分执行 | 用户采纳建议后，Agent 通过 MCP `run_script` 调用 xener skill 执行细分，展示细分结果缩略 UMAP |
| 保存建议 | Agent 根据细分质量建议是否保存到全局注释 |

##### Agent 执行架构

Agent 不修改现有 pipeline 执行逻辑，通过 MCP 工具调用 Worker 执行同一 xener skill scripts。最终产物均为相同的 xener_result.zip。

Agent 架构为通用 Skill-Agent + 通用 Worker 执行器，支持多 skill 注册和按需加载：

| 能力 | 描述 |
|------|------|
| Skill-Agent 推理 | 通用 agent（LangGraph tool-calling loop），不包含领域逻辑；所有领域知识来自 skill（SKILL.md + reference） |
| 分层质量评估 | script 硬地板（确定性）+ agent 弹性评估（LLM 判断） |
| 流式推送 | Agent 回复通过 gRPC `StreamTokens` RPC 逐 token 流式推送至 Master → WebSocket → 前端 |
| 双向联动 | Agent 输出含 `<<cluster:N>>` 标记 → Master 解析 → WS `cluster_highlight`；前端点击 → POST `/api/sessions/{id}/focus` → Master → Agent gRPC `FocusCluster` |
| 审计日志 | 写入 PG `step_executions`（JSONB），追加不可篡改，产出因果对供 RAG 和叙事消费 |
| RAG 记忆 | 因果对 embedding → Qdrant（按 `user_id` payload filter 隔离）→ Agent 策略反馈 |
| 多 Skill 支持 | Skill Registry（启动注入）→ Skill Core（按需加载）→ Skill Reference（RAG 检索），新增 skill 零代码改动 |
| 取消传播 | 用户取消 → Master gRPC `CancelTask` → Agent 标记 cancelled → Worker script_runner terminate PID |

##### Agent 会话管理

| 功能描述 | 要求 |
|---------|------|
| 会话创建 | 任务完成后自动创建 Agent 会话，绑定任务 ID，持久化至 PG `agent_sessions`（JSONB） |
| 会话持久化 | 会话历史持久化至 PG（JSONB），支持跨会话恢复 |
| 会话恢复 | 用户关闭浏览器后重新打开，可恢复上次对话上下文（< 2秒） |
| 旧版对话标记 | 全局调整后，受影响 cluster 的对话标记为旧版，Agent 提示用户结果已变更 |

##### MoSCoW 优先级

| 级别 | 内容 |
|------|------|
| **Must** | Autopilot 值守优化（单向推进+script硬地板+agent弹性评估）、通用 Skill-Agent 架构（单 agent + skill 注入）、审计日志全程记录（`step_executions`）、candidate_annotation 闭世界约束（script 内实现） |
| **Should** | RAG 记忆体系（Qdrant `user_id` payload filter 隔离）、事后叙事（运行结束后 Agent 生成可读叙事报告） |
| **Could** | Embedding 语义检索增强、Agent 学习反馈（历史调参效果反馈到策略） |
| **Won't** | 三 Agent 拆分架构、回滚机制、跨用户记忆共享 |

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
│             Master 服务层 (Go/Gin)                        │
├─────────────────────────────────────────────────────────┤
│  API网关+鉴权 │ 任务调度 │ 文件上传(边收边转) │ KG代理    │
│  RabbitMQ 消息 │ Agent会话路由 │ WebSocket │ 管理端点    │
└──────────────────────┬──────────────────────────────────┘
                       │  gRPC  │  RabbitMQ commands/results
┌──────────────────────▼──────────────────────────────────┐
│             Agent Service (通用 Skill-Agent)              │
├─────────────────────────────────────────────────────────┤
│  LangGraph agent │ Skill Registry/Core/Reference │ RAG   │
│  分层质量评估 │ 审计日志 │ 会话管理 │ MCP client          │
└──────────────────────┬──────────────────────────────────┘
                       │  MCP (HTTP+SSE)
┌──────────────────────▼──────────────────────────────────┐
│             Worker Service (通用 script 执行器)            │
├─────────────────────────────────────────────────────────┤
│  MCP Server │ gRPC Server │ script_runner │ PG 只读      │
│  Skill scripts 执行环境 │ 通用工具集                       │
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
│  文件系统 │ PostgreSQL │ Redis │ RabbitMQ │ Qdrant       │
└─────────────────────────────────────────────────────────┘
```

**Master-Worker-Agent 分布式架构**：Go Master（Gin）为唯一入口与认证边界，负责 API 网关+鉴权、任务调度、文件上传边收边转、KG 只读代理、WebSocket 状态广播、Agent 会话路由。Agent Service 运行通用 Skill-Agent（LangGraph tool-calling loop），通过 MCP 协议同步调用 Worker 工具。Worker 是通用 script 执行器（MCP Server + gRPC Server 同进程），文件与执行同位。任务通过 RabbitMQ 分发，状态通过 RabbitMQ task.status topic 广播。Worker 不监听公网可达端口。

**step_executions 为状态真源**：每个步骤执行写入 PG `step_executions` 表（JSONB columns: metrics/output_files/errors/debug_info），YAML 仅用于算法引擎执行时的临时配置文件。任务数据文件为执行真源，PG 为查询源和审计源。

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
| uploading | 文件上传进行中（仅对任务所有者可见，不出现在公共列表） |
| queued | 正在排队 |
| init | 初始化任务（内联计算markers，预生成UMAP） |
| get_gene_weight | 计算基因权重 |
| mapping | 同源映射 |
| get_topk_gene | 获取Top基因 |
| cell_annotation | 细胞注释 |
| saving | 保存结果 |
| finished | 成功完成 |
| failed | 执行失败 |
| timeout | 运行超时（超过全局超时30min） |
| cancelled | 已取消（用户→Master→Agent→Worker传播取消） |

**状态转换关键路径**：
- `(新) → uploading`：用户提交 → Master 创建任务(PG status=uploading) + 分配 Worker + 创建上传目标路径
- `uploading → queued`：Master（上传完成）——所有块已接收 + MD5 校验通过
- `uploading → failed`：Master（上传超时 1h）
- `uploading → cancelled`：用户取消上传
- `queued → init → ... → finished`：Worker 执行各步骤
- `any → timeout`：Master（超过全局超时 30min）
- `any → cancelled`：用户 → Master gRPC CancelTask → Agent 标记 cancelled → Worker script_runner terminate PID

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

**布局**: 三栏布局（`min-width: 1024px`）；移动端（<768px）自动切换为单栏堆叠：任务列表收敛为抽屉/底栏，中央区域与表单依次纵向排列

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
- 选中运行中任务 → 展示 AssemblyLine 进度条（6站：Init→Weight→Mapping→TopK→Annotation→Saving，完成站显示绿色勾，运行站高亮放大）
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

### 5.3 结果报告页 (/result/:taskId)

独立全屏长页面（非弹窗），`hideNavHeader: true`。实验报告风格的垂直长页面 + 右侧窗帘抽屉。

```
┌─ ReportHeader ─────────────────────────────────────────────────┐
│  Results - {taskDetail.label}            [Cluster 选择器] [导出▼]│
├────────────────────────────┬───────────────────────────────────┤
│                            │                                   │
│  全量 UMAP (正方形)         │  元信息 (MetaInfo)                │
│  UmapCanvas                │  organ / species / cluster_key    │
│  :filter-cluster=null      │  submitTime / clusters数 / ...    │
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│                            │ ┌─────────────┬─────────────────┐│
│  当前 cluster UMAP         │ │ 权重表       │ Best Homolo     ││
│  (正方形)                  │ │ WeightTable  │ BestHomoloTable ││
│  UmapCanvas                │ │             │                 ││
│  :filter-cluster=selected  │ └─────────────┴─────────────────┘│
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│                            │                                   │
│  Evidence Table            │  关系图                           │
│  EvidenceTable             │  GeneCelltypeGraph                │
│                            │                                   │
├────────────────────────────┼───────────────────────────────────┤
│ ┌────────────┬────────────┐│                                   │
│ │ celltype1  │ celltype2  ││  细分结果                         │
│ │ Candidate  │ Candidate  ││  SubclusterPanel                 │
│ │ List       │ List       ││  (subcluster UMAP + 保存按钮)     │
│ └────────────┴────────────┘│                                   │
└────────────────────────────┴───────────────────────────────────┘

                    ← CurtainDrawer (覆盖层) →
```

**布局规格**:
- 行间间距: 0px，行间分隔: 1px solid var(--color-border)
- 列间距: 16px，左右列宽比: 50% : 50%
- UMAP 容器: aspect-ratio: 1/1 (正方形)
- 页面最大宽度: 1440px，居中，左右 padding: 24px，行内 padding: 16px
- 移动端（<768px）: 2×2 网格切换为单列堆叠，Section 按 Row 顺序纵向排列，CurtainDrawer 默认收起为窄条（展开为全屏覆盖）

**核心设计变化** (vs 旧 ResultPage):
- 视图从互斥切换 (UMAP/Graph/Table 三选一) → 长页面同时可见
- FloatingPanel 拆散，内容分发到各 Section 内部
- ViewSwitcher 删除
- Agent 对话栏从左侧固定 320px → 右侧窗帘抽屉 (半透明毛玻璃)
- 状态管理从 ResultPage props/emit → Pinia store (`useReportStore`)

**ReportHeader**:
- 高度: 48px，背景: var(--color-surface)，底边框: 1px solid var(--color-border)
- 左侧: 标题 "Results - {taskDetail.label}"
- 右侧: Cluster 选择器 (el-select) + 导出下拉按钮
- 导出下拉菜单项: 导出 UMAP (SVG) / 导出 Graph (SVG) / 导出 Table (SVG) / 分割线 / 导出整页 (PDF)

**Section 组件**:

| Section | 左栏 | 右栏 |
|---------|------|------|
| Row1: SectionOverview | UmapCanvas (filter-cluster=null, show-legend, 正方形) | MetaInfo — key-value 纵向列表 (organ, species, cluster_key, submitTime, clusters数, celltypes数, 下载ZIP按钮) |
| Row2: SectionCluster | UmapCanvas (filter-cluster=selected, 正方形) | WeightTable + BestHomoloTable (50:50, gap:12px) |
| Row3: SectionEvidence | EvidenceTable (min-height 400px) | GeneCelltypeGraph (min-height 400px) |
| Row4: SectionSubcluster | 两列 CandidateList (celltype1/celltype2) | SubclusterPanel — 细分按钮+保存按钮+细分UMAP(正方形) |

**跨组件交互架构 (Pinia Store)**：

所有跨组件状态由 `useReportStore` (`frontend/src/stores/report.js`) 统一管理：

| 状态 | 类型 | 驱动组件 | 消费组件 |
|------|------|---------|---------|
| `activeHighlight` | celltype高亮 | UmapCanvas图例 / WeightTable行 / Agent对话提及 | 全量UMAP + Cluster UMAP + EvidenceTable |
| `graphUpstreamCelltype` | 图展开哪个celltype | WeightTable行点击 / EvidenceTable celltype点击 / Graph节点点击 / Agent对话提及 | GeneCelltypeGraph (State2) + EvidenceTable (聚拢) |
| `highlightPath` | {gene, homolo, celltype} | BestHomoloTable行点击 / Agent对话提及 | GeneCelltypeGraph (State3) + EvidenceTable |
| `celltypeColorMap` | d3.scaleOrdinal(schemeCategory10) | store computed | UmapCanvas + WeightTable + CandidateList + CurtainDrawer |
| `selectedCluster` | 当前选中cluster | ReportHeader cluster选择器 / 💡badge点击 / Agent对话 | UmapCanvas (cluster UMAP) + WeightTable + GeneCelltypeGraph + EvidenceTable |
| `agentFocusTarget` | Agent建议的聚焦对象 | CurtainDrawer (对话提及) | UmapCanvas (锁定聚焦) |
| `userBrokeFocus` | boolean | UmapCanvas (用户手动操作) | CurtainDrawer (显示恢复按钮+命令芯片) |

静默联动：操作某 Section 只改变共享状态，所有 Section 同步高亮/聚焦，不自动滚动。Toggle行为：点击同一celltype/行→折叠；点击不同→切换。

**双向联动协议**:
- **对话→报告**: Agent 消息中提及 cluster/gene/celltype → `store.setHighlight()` / `store.expandCelltype()` / `store.selectCluster()` → 报告中对应 Section 静默高亮
- **报告→对话**: 用户点击报告中的对象 → `store.setHighlight()` → CurtainDrawer 命令芯片更新 + 恢复聚焦按钮显示
- **恢复聚焦**: 用户点击 "Restore Agent Focus" → `userBrokeFocus = false` → UMAP 恢复至 `agentFocusTarget`

**窗帘抽屉 (CurtainDrawer)**:
- 从右侧滑出的覆盖层，position: fixed，半透明毛玻璃效果 (backdrop-filter: blur(20px))
- 拖拽手柄调整宽度 (minWidth: 320px, maxWidth: 60vw)，支持边缘触发区展开和吸合关闭
- Agent 对话功能：默认展开，可收起为窄条；对话上下文绑定当前选中 cluster
- 消息流式渲染（WebSocket 逐 token 推送），双向联动
- 简报卡片（琥珀左边框 + 暖白背景）嵌入对话流，含 Confirm/Adjust 按钮
- 两层调整：局部（步骤6，绿色左边框卡片）和全局（步骤1-5，影响范围确认弹窗）
- 旧版对话警告横幅（全局调整后受影响 cluster）
- 三阶段会话恢复：摘要恢复→完整历史→摘要叠加
- LLM 降级横幅 + 历史只读 + 输入禁用

**UmapCanvas 改造**:
- 正方形约束：父容器 CSS `aspect-ratio: 1/1; width: 100%`
- Minimap：`showMinimap` prop (default: false)，报告模式不显示
- `exportSVG()` 方法：正常用 Canvas 渲染，导出时用 SVG 重绘矢量输出
- 💡浮动徽标：Agent 检测到 top-2 celltype init_weight 比值 > 0.5 时，UMAP 上对应 cluster 质心旁显示 20×20px 琥珀色圆形徽标

**矢量导出机制**:

| Section | 导出方法 | 格式 | 文件名 |
|---------|---------|------|--------|
| UMAP (全量/cluster) | `UmapCanvas.exportSVG()` — Canvas 重绘为 SVG | SVG | `{taskId}_umap_full.svg` / `{taskId}_umap_cluster{N}.svg` |
| Graph | 序列化 SVG DOM + 内联 CSS | SVG | `{taskId}_gene_graph.svg` |
| Table | 序列化 SVG DOM + 内联 CSS | SVG | `{taskId}_evidence_table.svg` |

整页 PDF 导出：浏览器打印 API (`window.print()`) + `@media print` 专用 CSS，零依赖全矢量。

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

#### 分层质量评估可靠性

- **Script 硬地板**：每个 step 的 script 自行检查硬性下限（确定性，不依赖 LLM），不达标返回 `success:false`。硬地板判定结果可重复
- **Agent 弹性评估**：硬地板通过后，agent 结合 SKILL.md 知识 + 上下文评估质量，自主决定推进或调参。无硬编码阈值
- 质量指标计算延迟 < 1秒（不增加 pipeline 步骤间等待）
- 疑点标记覆盖率 > 95%（已知质量问题的步骤不遗漏标记）

#### Agent 重试可靠性

- 每个步骤的重试上限由各 skill SKILL.md 定义，Agent 自行遵守。30min 全局超时（Master 通过 PG `tasks.submit_time` + 定时扫描检测）为唯一硬性安全天花板
- candidate_annotation 闭世界约束在 xener skill 的 step6_annotate.py script 内部实现，后续优化仅从首次运行候选中选取，不得引入新类型
- Agent 调参决策全程记入 `step_executions` JSONB `debug_info`，因果对（参数变更→指标变化）完整可追溯
- LLM 调参策略失败（格式错误/参数越界）时回退至保守默认值，不阻塞流程

#### 延迟与响应性

- Agent 回复首 token 延迟 < 3秒（LLM 推理 + system prompt 构建，通过 gRPC `StreamTokens` 推送至 Master → WebSocket → 前端）
- 流式推送：Agent 回复逐 token 通过 gRPC `StreamTokens` → Master → WebSocket 推送，用户无需等待完整回复
- 双向联动响应延迟 < 200ms（Agent 输出 `<<cluster:N>>` → Master 解析 → WS `cluster_highlight`；前端点击 → POST `/api/sessions/{id}/focus` → Master → Agent gRPC `FocusCluster`）
- 事后叙事生成延迟 < 15秒（注释完成后 Agent 基于审计日志和因果链生成叙事）

#### 审计日志需求

- `step_executions` 表追加写入，不可修改、不可删除
- 每个步骤的输入参数、输出指标、script 硬地板判定、Agent 弹性评估决策均记入 JSONB columns（metrics/output_files/errors/debug_info）
- 因果对数据结构写入 JSONB `debug_info`：`{step, parameter, old_value, new_value, metric_before, metric_after, timestamp}`
- `step_executions`、RAG 记忆（Qdrant）、事后叙事共享同一数据流——一次写入 `step_executions`，三种读取模式

#### RAG 记忆需求（Should 级）

- 因果对结构化摘要后做 embedding 写入 Qdrant
- 检索时 Embedding 语义检索 + KG 路径检索两路并行，结果融合排序
- RAG 数据隔离：Qdrant 按 `user_id` 做 payload filter——用户只检索自己的因果对 embedding。Skill reference 文档为全局共享（无 user_id 过滤）
- 冷启动阶段（无历史因果对）Agent 仅依赖 SKILL.md 知识和 script 硬地板，不依赖 RAG

#### 会话可靠性

- Agent 会话持久化至 PostgreSQL（`agent_sessions` JSONB），用户关闭浏览器后可恢复
- 会话恢复时间 < 2秒
- 全局调整后旧版对话标记准确率 100%（无遗漏）
- 对话历史不丢失：即使 WebSocket 断连，消息通过 HTTP API 补偿同步

#### LLM 可用性

- Agent Autopilot 在 LLM 服务不可用时：script 硬地板继续运行（确定性判定），Agent 弹性评估跳过（默认 passed 推进），对话功能提示不可用但结果可视化仍可正常使用
- LLM 调用超时时间可配置（`AGENT_LLM_TIMEOUT`，默认 60 秒）
- Agent 不会因 LLM 异常而阻塞 pipeline 执行——pipeline（Worker script_runner）与 Agent Service 解耦

#### 分布式架构需求

- **多 Worker 并行消费**：任务通过 RabbitMQ commands queue 分发到 Worker，保证至少一次语义——同一任务不会被多个 Worker 重复执行至结果冲突。Worker 容量由 `MAX_PARALLEL_TASKS` 控制，Master 选择 least-loaded Worker 分配任务
- **跨实例状态广播**：Agent 状态变更通过 RabbitMQ `task.status` topic 广播，Master 订阅后推送至任意实例上的 WebSocket 连接。WebSocket 连接可路由到任意 Master 实例
- **全链路追踪**：`step_executions` 表含 `trace_id` 字段，串联 script 硬地板判定、Agent 弹性评估、调参决策等环节，便于问题定位和性能分析
- **中间件降级**：RabbitMQ 不可用时 Master 退化为单实例内存队列（保证基本可用性）；降级状态下记录降级事件，RabbitMQ 恢复后自动切回
- **Worker PG 只读范围**：Worker 通过 PG 只读连接读取 `tasks`（断点恢复+上下文）、`step_executions`（前置步骤结果）、`upload_sessions`（文件块状态）。使用专用 `worker_readonly` 角色（GRANT SELECT ON 上述三表），不允许写
- **取消传播链**：用户取消 → POST /api/tasks/{id}/cancel → Master 写 PG cancelled + RabbitMQ task.status 广播 → Master gRPC CancelTask → Agent Service 标记 cancelled → Worker script_runner 查 task_id→PID 进程表 → terminate + kill 子进程 → 清理部分输出文件
- **优雅关停**：Master 收 SIGTERM → 标记 draining → 停止接受新任务 → gRPC 通知所有 Worker/Agent Service `PrepareShutdown` → Worker MCP Server 发 SSE shutdown 通知 → 停止接受新 MCP 调用 → 当前 step 执行完 → 断开 gRPC → Master 等待所有注销（超时 60s）→ 关闭自身。`stop_grace_period: 120s`

#### 管理端点

- `/api/admin/*`：管理员专用端点（JWT 含 `is_admin` 标识）
- `admin_actions` audit table：记录所有管理员操作（操作类型、目标、时间、结果）

#### 队列状态 API

- `GET /api/queue/status`：返回 RabbitMQ commands queue 深度 + 各 Worker 当前负载（active_slots/total_slots） + 预估等待时间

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
| Autopilot 值守 | 注释流程全程不阻塞等用户决策；script 硬地板自动检测致命质量问题，不达标时 Agent 自主调参重试 |
| 分层质量评估 | script 硬地板（确定性）判定致命问题；Agent 弹性评估（LLM）评估非致命质量问题 |
| SKILL.md 重试 | 各步骤重试上限由 SKILL.md 定义，Agent 自行遵守；30min 全局超时为硬性天花板 |
| 闭世界约束 | Step6 后续优化仅从首次运行候选中选取，不引入新类型（script 内实现） |
| 事后叙事 | 注释完成后 Agent 自动生成叙事报告：整体概览 + 各 cluster 注释 + 优化轨迹 + 疑点标注 |
| 审计日志 | `step_executions` 追加写入不可篡改；因果对（参数变更→指标变化）完整可追溯 |
| 对话交互 | 用户可在对话栏中与 Agent 讨论，Agent 回复包含证据链解释 |
| 双向联动-对话→可视化 | Agent 输出含 `<<cluster:N>>` 标记 → Master 解析 → WS `cluster_highlight` → 可视化高亮 |
| 双向联动-可视化→对话 | 用户点击可视化对象 → POST `/api/sessions/{id}/focus` → Agent 注入上下文 → 对话展开 |
| 局部调整 | Agent 对步骤6调整在闭世界约束下通过 MCP `run_script` 执行，仅影响当前 cluster |
| 全局调整 | Agent 提示影响范围→用户确认→Agent 重跑→diff→标记旧版对话 |
| 细分建议 | Agent 在 top-2 celltype 比值 > 0.5 时主动建议细分，用户可选择采纳或手动操作 |
| 会话持久化 | 用户关闭浏览器后重新打开，可恢复上次对话上下文（< 2秒） |
| 旧版对话标记 | 全局调整后受影响 cluster 的对话显示旧版警告横幅 |
| LLM 降级 | LLM 不可用时 script 硬地板继续运行，Agent 弹性评估跳过（默认 passed 推进），对话功能提示不可用，可视化正常 |
| 流式渲染 | Agent 回复逐 token 流式渲染（gRPC StreamTokens → Master → WS），首 token 延迟 < 3秒 |
| RAG 记忆 | 因果对 embedding 写入 Qdrant（`user_id` payload filter 隔离），检索时 Embedding+KG 混合排序返回 |
| Skill 多技能 | 新增 skill 只需在 `skills/` 下加目录，零代码改动；Agent 通过 Registry/Core/Reference 三层按需加载 |
| 取消传播 | 用户取消 → Master gRPC CancelTask → Agent 标记 cancelled → Worker terminate PID，完整链路 |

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
| LLM 服务不可用 | script 硬地板继续运行（确定性），Agent 弹性评估跳过（默认 passed 推进），对话功能提示"Agent 暂时不可用"，结果可视化仍可正常使用 |
| LLM 调用超时 | Agent 弹性评估回退至保守默认值，对话功能提示"Agent 响应超时，请稍后重试" |
| Agent 调参策略失败 | 回退至保守默认值，不阻塞流程，记入 `step_executions` JSONB `debug_info` |
| Agent MCP tool 调用失败 | Agent 在对话中解释失败原因，建议用户手动操作或调整参数 |
| 重试超限（SKILL.md 定义） | Agent 停止重试，标记疑点推进，在叙事中标注疑点 |
| 闭世界约束越界 | step6_annotate.py script 拒绝引入首次运行候选之外的类型，记录越界尝试到 `step_executions` JSONB `errors` |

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

- **Master 服务**: Go 1.23+ / Gin 1.10+ — API 网关+JWT 鉴权+限流+CORS + 任务调度(RabbitMQ) + 文件上传边收边转(gRPC streaming) + KG 只读代理 + WebSocket 状态广播 + Agent 会话路由 + 管理端点 + gRPC client/server
- **Agent Service**: Python 3.11+ / LangGraph (通用 Skill-Agent) — tool-calling loop + skill 按需加载(Registry/Core/Reference) + gRPC RPCs (StreamTokens/CancelTask/FocusCluster/PrepareShutdown) + MCP Client + LiteLLM 多模型 + RAG (Qdrant) + 审计日志追加写
- **Worker 服务**: Python 3.11+ — MCP Server (HTTP+SSE, 通用工具集: run_script/read_file/write_file/list_files/query_data) + gRPC Server 同进程 + script_runner (通用执行器, task_id级互斥) + PG 只读 (worker_readonly 角色) + xener 子进程隔离
- **消息中间件**: RabbitMQ 4.1+ — task.dispatch (direct, 任务分发) + task.status (fanout, 状态广播) + DLQ (死信队列, 重试3次 30s/60s/120s)
- **数据存储**: PostgreSQL 16+ (asyncpg) — `tasks` + `step_executions` (JSONB: metrics/output_files/errors/debug_info) + `agent_sessions` (JSONB) + `admin_actions` + `upload_sessions` + `processed_messages` (幂等去重, TTL 1h)
- **向量存储**: Qdrant 1.8+ — 因果对 embedding (user_id payload filter 隔离) + skill reference 文档 (全局共享)
- **缓存**: Redis 7.4+ — 验证码存储 + token 黑名单 + 速率限制计数器 + 任务列表缓存（退化为纯缓存，不再承担通信职责）
- **可观测性**: OpenTelemetry SDK (Go+Python) + Jaeger v2 + Prometheus + Grafana + Alertmanager
- **Schema 迁移**: golang-migrate — Master 启动时独占执行

### 8.3 数据存储

- **用户数据**: 文件系统(USER_DATA目录) + PostgreSQL + Redis + Qdrant
- **任务状态**: PG `tasks` 表（API查询源）+ PG `step_executions` 表（步骤审计真源，JSONB）+ 文件系统（执行真源）
- **Agent 会话**: PG `agent_sessions`（JSONB 持久化）
- **审计日志**: PG `step_executions`（追加不可篡改，JSONB columns: metrics/output_files/errors/debug_info）
- **RAG 记忆**: Qdrant（因果对 embedding, `user_id` payload filter 隔离）
- **验证码**: Redis（非PostgreSQL）
- **Token黑名单**: Redis
- **管理员审计**: PG `admin_actions`

---

*文档版本: 5.0*
*创建日期: 2026-04-13*
*更新日期: 2026-07-01 (v5.0: 对齐分布式架构——通用Skill-Agent取代三Agent、分层QG取代纯代码QG、SKILL.md定义Retry取代硬编码上限、Master-Worker-Agent分布式取代单进程、新增uploading状态、新增step_executions/Qdrant/RabbitMQ/gRPC)*
