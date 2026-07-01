# web4xener 面试决策复盘手册

> 每个决策按以下结构整理：背景 → 候选方案 → 评估过程 → 最终选择 → 面试话术

---

## 1. 整体架构范式：为什么是分布式而非单体？

### 背景
现有系统是 Python FastAPI 单体，单进程串行执行任务，无法水平扩展。

### 候选方案
| 方案 | 描述 |
|------|------|
| A. 继续单体 | 加机器垂直扩展，优化单进程并发 |
| B. 微服务 | 按功能拆成 10+ 独立服务 |
| C. 模块化单体 | 3 个服务按职责划分，各自水平扩展 |

### 评估
- A 被排除：xener 是 CPU 密集型，单机跑不了 10 个实例
- B 被排除：单人项目，10+ 服务运维成本不可接受
- C 胜出：按职责（网关/计算/决策）三分，每部分独立扩容

### 选择
**Go Master + Python Worker + Agent Service 三层架构**

### 面试话术
> "不是所有场景都适合微服务。我按三个核心约束划分：网关层需要高并发无 GIL（Go）、计算层必须用 Python（xener/scanpy/BLAST 只有 Python）、Agent 层需要独立扩 LLM 资源。三个服务三个扩容维度，而非按功能拆 10 个服务。"

---

## 2. 语言选型：为什么 Go + Python 双栈？

### 背景
网关层需要处理数千并发连接，计算层依赖 Python 生信生态。

### 候选方案
| 方案 | 描述 |
|------|------|
| A. 全 Python | FastAPI + gunicorn 多 worker |
| B. 全 Go | Go 重写计算逻辑，CGO binding 调 xener |
| C. Go 网关 + Python 计算 | 各取所长 |

### 评估
- A：GIL 限制网关并发；xener 跑子进程绕过了 GIL，但网关层仍受影响
- B：xener/scanpy/BLAST 没有 Go binding，CGO 维护成本极高，一行代码出 bug 跨两种语言调试
- C：gRPC 是两者的标准桥梁，proto 即契约

### 选择
**方案 C**

### 面试话术
> "Go 解决网关层的并发和类型安全，Python 复用生信生态。强行用 Go 写计算层要维护 CGO binding，ROI 负的。gRPC 是天然桥梁。"

---

## 3. 消息中间件：为什么 RabbitMQ 而不是 Kafka？

### 背景
需要任务可靠投递 + 状态广播。

### 候选方案
| 方案 | 描述 |
|------|------|
| A. Kafka | 百万级 TPS，流式日志 |
| B. RabbitMQ | 万级 TPS，消息级确认 |
| C. Redis Stream | 轻量，消费者组 |

### 评估
- A：量级差 4-5 个数量级，运维成本不值得。用 Kafka 会被追问"为什么需要百万 TPS"，答不出来减分
- C：消费者组偏轻量，缺乏死信队列和成熟运维工具链
- B：消息确认 + 死信队列 + 管理界面，量级匹配

### 选择
**RabbitMQ**

### 面试话术
> "10 并发任务，Kafka 面向百万级 TPS。按场景选中间件而非一刀切上 Kafka 体现判断力。RabbitMQ 的消息确认和死信队列保证任务不丢。"

---

## 4. 核心转折：为什么从自研异步消息循环转向 MCP？

### 背景
最初设计了三层消息拓扑驱动 Autopilot 循环。

### 自研方案详细设计（已评估但未采用）

```
Worker 执行 step → QG 评估 → 发布 qg.events (RabbitMQ topic exchange)
  → Optimizer 消费 (competing consumers 负载均衡)
    → 达标: 发布 worker.commands (direct exchange, routing_key=worker_id 精确路由)
    → 不达标: LLM 调参 → 发布 worker.commands (重跑指令)
  → Worker 消费 commands → 执行 → reply_to agent.{instance_id} 回传结果
```

### 自研方案发现的问题

| 问题 | 细节 |
|------|------|
| 消息幂等性 | RabbitMQ at-least-once 投递 → 重复消息。设计了三层保障：(1) UUID v7 message_id + 布隆过滤器去重（假阳性风险，只增不减，TTL 与停机恢复矛盾）(2) PG UNIQUE 约束（但 step 执行在 PG 写入之前，xener 子进程已被重复调用）(3) 条件 UPDATE（竞态窗口） |
| 状态写入竞态 | Agent Service 独占 tasks.status 写入，但 Worker dead 时 Master 也需要写 failed → 违反独占原则，需区分"业务决策写入"和"运维强制写入" |
| reply_to vs 命名队列 | AMQP reply_to 是临时排他队列（连接断开消息丢失），命名队列是持久化的 → 两者语义不同，文档混用导致实现歧义 |
| consumer group 术语 | RabbitMQ 是 competing consumers（round-robin，无分区），不是 Kafka consumer group → 开发者可能错误预期每个 Optimizer 收到全量事件 |
| Optimizer 无状态悖论 | 设计要求 Optimizer 无状态，但又要它"等 qg.events 回复超时"判断 Worker 是否出问题 → 状态监控和业务逻辑耦合 |
| 先执行后靠 UNIQUE 拒绝 | step 执行（xener 子进程调用）发生在 PG 写入之前，PG UNIQUE 只能防记录重复，不能防执行重复 |
| task_id 级并发控制 | Worker 同时跑 gRPC server（读）和 RabbitMQ consumer（写），需 task_id 级读写锁 |

### 转折点

在审计到消息幂等性时，发现核心问题：**Autopilot 循环本质是串行的**——Agent 调完一步拿到结果再调下一步。这个场景不需要异步解耦，同步调用直接消除了：
- 重复投递问题（同步调用天然 at-most-once）
- 状态写入竞态（调用方在同一个调用栈内管理状态）
- 消息拓扑复杂度（不需要三层 exchange/queue/binding）
- reply_to 歧义（不需要回传，直接拿返回值）

### MCP 方案

```
Agent 读 SKILL.md → 调 run_script(script_path="user_data/{task}/skills/xener/step3_mapping.py", params={pident: 40}, task_id=...) → Worker 执行 → 返回 JSON → Agent 判断 → 调下一个 script
```

### 对比

| 维度 | 自研消息循环 | MCP |
|------|------------|-----|
| 消息幂等 | 三层保障，每层有边界问题 | 不需要，同步调用 |
| 状态竞态 | 需要独占写入 + 运维写入例外 | Agent 在调用栈内管理 |
| 胶水代码 | 三层 exchange/queue/binding 配置 | LangGraph MCP adapter 现成 |
| 工具注册 | 不涉及 | Worker 动态注册，Agent 自动发现 |
| 生态兼容 | 自用 | 任何 MCP 客户端（Claude Code 等）可接入 |
| 代码量 | 大（Optimizer/Counselor/QG/消息处理全自写） | 小（LangGraph 管理 agent 循环） |

### 选择
**MCP + LangGraph**

### 面试话术
> "我最初设计了异步消息循环——qg.events 走 competing consumers 到 Optimizer，worker.commands 走 direct exchange 精确路由，reply_to 回传结果。但设计到幂等性时发现 at-least-once 投递要三层保障，每层都有边界问题：布隆过滤器假阳性可能丢弃合法消息，PG UNIQUE 约束在 step 执行之后无法防止 xener 子进程被重复调用。评估下来，Autopilot 循环本质是串行的——Agent 调完一步再调下一步，不需要异步解耦。换成 MCP 同步调用后，整个消息拓扑、幂等机制、状态写入竞态全部消失，代码量降了一个数量级。"

**追问准备**：

Q: "那你的 RabbitMQ 还有用吗？"
> 有。任务分发仍需要队列缓冲——当所有 Worker 满载时，新任务排队等待。MCP 解决的是 Agent↔Worker 的实时交互，不解决任务排队的持久化需求。

Q: "MCP 的性能够吗？JSON 序列化比 gRPC 二进制慢。"
> 当前量级 10 并发，MCP 的 JSON 开销完全可忽略。如果未来量级到了 MCP 瓶颈，MCP 协议本身支持 SSE streaming，且我们可以只在 Agent↔Worker 这条路径用 MCP，高频的数据读取路径走 gRPC（已经是这样设计的——AD-20 读取操作不经 Agent Service）。

---

## 5. MCP vs gRPC 代理：为什么选 MCP 做工具调用？

### 背景
Agent 需要远程调用 Worker 的工具，有两种方式实现"Agent 以为在本地调函数"。

### 候选方案
| 方案 | 中间层 |
|------|--------|
| A. MCP | Agent → LangGraph MCP Adapter(现成) → JSON-RPC over HTTP → Worker MCP Server |
| B. gRPC 动态代理 | Agent → 自写 @tool 包装函数 → gRPC Client → protobuf → Worker gRPC Server |

### 评估
- A：加工具只需 Worker 端注册，Agent 自动发现，零胶水代码
- B：加工具改三处（proto 定义 + 生成代码 + @tool 包装函数）
- A：Claude Code / 任何 MCP 客户端可直接接入 Worker
- B：只能自己用
- 面试风险：选 B 会被问"为什么不用 MCP？"，难以回答

### 选择
**MCP**

### 面试话术
> "Agent 和执行环境需要标准接口解耦。自研 gRPC 代理能工作但每次加工具改三处代码。MCP 是 Anthropic 主导的开放标准，动态工具注册零胶水，任何 MCP 客户端都能驱动 Worker。选标准而非造轮子。"

---

## 6. 文件存储：为什么 Worker 同位而非共享存储？

### 背景
h5ad 文件 GB 级，xener 全量读写。

### 候选方案
| 方案 | 文件处理 | 架构复杂度 |
|------|---------|-----------|
| A. JuiceFS/NFS 共享存储 | 透明访问但 FUSE 开销 | 多维护 JuiceFS + MinIO |
| B. MinIO 显式下载上传 | 可控但每次搬运 GB | 多维护 MinIO |
| C. Worker 同位 | 零搬运 | 仅需路由表 |

### 评估
- A：FUSE 首次读大文件等同下载，且 h5ad 不存在"只读一部分"的优化空间
- B：每次执行搬运 GB 级文件，延迟不可接受
- C：代价是 Worker 故障数据丢失

### 选择
**方案 C（同位），接受数据丢失**

### 面试话术
> "h5ad 文件 GB 级且全量读写，不存在局部读优化空间。共享存储本质是把网络延迟从'启动时一次'变成'每次读写都付'。同位 = 零搬运 + xener 零改造，代价是 Worker 故障数据丢失。这是有意识的 trade-off：用数据可靠性换架构简洁性。如果未来需要更高可靠性，可以加异步复制到对象存储。"

---

## 7. 状态真相：为什么 PG 而非 YAML？

### 背景
现有系统 YAML 是运行时真相，PG 是事后镜像，双源可不一致。

### 问题举例
- Worker 重启从 YAML 恢复可能读到过期数据
- PG 和 YAML 不一致时排查困难
- YAML 无法支持并发读写保护
- 重试计数器只存内存，Worker 重启后重置

### 选择
**PG 为唯一运行时真相，YAML 降级为 xener 子进程配置文件**

### 面试话术
> "双源真相是分布式系统经典的坑——你永远不知道哪个是对的。PG 为唯一真相后，Worker 重启从 PG 读断点，Agent 统一写状态，所有组件读同一数据源。YAML 保留但降级为 xener 配置文件传入。"

---

## 8. Agent 降级：LLM 不可用时怎么办？

### 背景
Agent 依赖 LLM 做决策和对话，LLM 服务可能不可用。

### 候选方案
| 方案 | 行为 |
|------|------|
| A. 保守默认值 | QG failed 时直接标记 failed 不重试 |
| B. 全部推进 | 所有步骤默认 passed 直接推进 |
| C. 阻塞等待 | 等 LLM 恢复 |

### 评估
- A：太保守，可能把本可完成的任务标记失败
- C：用户等待体验差
- B：保证流程不卡住，最差结果和当前无 Agent 系统一致

### 选择
**方案 B：所有步骤默认 passed 直接推进**

### 面试话术
> "LLM 全不可用时所有步骤默认 passed 直接推进。这和没有 Agent 的原始系统行为一致——流程不卡住，可视化仍可用。Counselor 返回不可用提示。降级到'和旧系统一样'是最安全的底线。"

---

## 9. Worker 故障处理：谁写 failed？

### 背景
AD-14 规定 Agent Service 独占 tasks.status 写入，但 Worker dead 时发不出事件，Agent 不知道 step 失败了。

### 候选方案
| 方案 | 行为 |
|------|------|
| A. Master 直接写 PG | 心跳超时 30s → UPDATE tasks SET status='failed' |
| B. Master 发合成 qg.event → Optimizer 决策写 failed | 不违反独占原则，但依赖 MQ + Agent 在线 |

### 评估
- B：如果 Agent Service 也挂了，任务永远卡在中间状态
- A：简单、确定、不依赖其他组件，但需区分写入类型

### 选择
**方案 A：Master 直接写，审计日志标注运维强制写入**

### 面试话术
> "独占写入是业务规则，但故障处理是运维动作。Master 心跳超时直接写 failed，审计日志标注 'Worker dead, forced fail by Master (timeout 30s)'，和业务决策写入区分开。不能因为教条地遵守'独占写入'就让任务永远卡住。"

---

## 10. 优雅关停：SIGTERM 时序

### 背景
`docker compose down` 同时 SIGTERM 所有容器，可能导致消息丢失。

### 设计
```
1. Master 收 SIGTERM → 标记 draining，停止新任务，通知 Worker/Agent prepare_shutdown
2. Worker → basic_cancel 停止消费 → 当前 step 执行完 → ack → 断开
3. Agent → 完成当前推理轮次 + PG 写入 → 断开
4. Master 等待所有注销（超时 60s）→ 关闭自身
5. Docker Compose: stop_grace_period: 120s
```

### 面试话术
> "优雅关停的核心是顺序——不能让 Worker 在 Agent 还在等回复时先断开。Master 作为协调者控制全局节奏：先停止接收新请求，等 Worker 完成当前 step，等 Agent 完成当前决策，最后关闭自身。"

---

## 11. 上传方案：为什么边收边转而非暂存？

### 背景
GB 级 h5ad 上传，Master 需要转发到 Worker。

### 候选方案
| 方案 | 行为 |
|------|------|
| A. Master 暂存后转发 | 先存到 Master 磁盘，再转发 Worker |
| B. Master 边收边转 | 5MB 块收到即转发，内存只过一块 |
| C. Worker 直传 | 前端直连 Worker（需暴露端口） |

### 评估
- A：2GB 文件在 Master 暂存占磁盘，多用户并发时磁盘压力大，还需清理逻辑
- C：Worker 暴露端口违反 AD-1（Master 唯一入口）
- B：Master 内存只过 5MB 块，零暂存，零清理

### 选择
**方案 B：边收边转**

### 面试话术
> "Master 做网关不该碰文件——2GB 文件暂存占磁盘、需清理逻辑、多用户并发时磁盘是瓶颈。边收边转：前端分块上传，Master 收到 5MB 块立即 gRPC streaming 转发 Worker，内存只过一块，零暂存零清理。"

---

## 12. Qdrant vs pgvector：为什么向量存储独立？

### 选择
**Qdrant**

### 面试话术
> "向量检索和关系存储是两种不同的工作负载——一个是高维相似度搜索，一个是事务性读写。pgvector 把两者绑在同一个 PG 实例上，一损俱损。Qdrant 独立扩容不影响主库，PG 挂了向量检索仍可用。先单进程 Docker ~80MB，到百万向量再考虑集群。"

---

## 13. 状态广播：为什么 RabbitMQ 而非 Redis Pub/Sub？

### 背景
Agent Service 状态变更需要推送到前端。

### 候选方案
| 方案 | 消息丢失 | 复杂度 |
|------|---------|--------|
| A. Redis Pub/Sub | fire-and-forget，订阅者不在线消息丢失 | 零 |
| B. RabbitMQ fanout | 持久化队列 + ack，不丢 | 多一张队列 |

### 评估
- 状态变更丢了用户不知道任务推进到哪，体验差
- RabbitMQ 已在架构里，多一个队列零成本
- Redis Pub/Sub 唯一优势（亚毫秒延迟）在当前场景感知不到

### 选择
**RabbitMQ fanout**

### 面试话术
> "状态广播不能丢——丢了用户就不知道任务推进到哪。Redis Pub/Sub 是 fire-and-forget，订阅者断线期间消息全丢。RabbitMQ 已在架构里，多一个 fanout 队列零成本，消息不丢。"

---

## 面试高频追问速答

| 追问 | 速答 |
|------|------|
| "过度工程了吧？" | "三个约束排除了单体：Worker 要水平扩展、Agent 要独立扩 L、文件必须同位。不是为分布式而分布式。" |
| "MCP 生产可用吗？" | "MCP 是开放标准协议，Anthropic/Claude Code 都在用。我们的量级 10 并发，JSON 序列化不是瓶颈。" |
| "Worker 故障数据丢了怎么办？" | "有意识接受。标记 failed，用户重新上传。h5ad 全量读写决定了共享存储不划算。" |
| "Agent 死循环怎么办？" | "同一 step 硬性安全上限 10 次。LLM 可能连续判断不达标，但 10 次后强制 failed。" |
| "布隆过滤器假阳性怎么办？" | "最初设计三层幂等保障时这是核心痛点，也是转向 MCP 的原因之一。MCP 同步调用天然不存在重复投递问题。" |
| "为什么不用 Kafka？" | "10 并发任务差 4-5 个数量级。按场景选中间件。" |
| "前端变了吗？" | "框架不变（Vue 3），但 API 层必须适配——baseURL、WebSocket 格式、JWT 兼容、新增 Agent 推送通道。说不变是指不换框架，不是说零改动。" |
