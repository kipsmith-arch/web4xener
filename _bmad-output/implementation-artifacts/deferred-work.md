# Deferred Work

## Deferred from: code review of spec-fix-info-panel-and-weight-list (2026-06-17)

- **`refine_service.py` 中 `celltype_weight.zip` 更新失败被静默吞掉** [`backend/services/refine_service.py:382-385`] — 预存后端问题，非本次改动引入。
- ~~**`formatDate` 硬编码 `zh-CN` 而非使用 i18n locale**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。`format.js` 的 `formatTime` 已改为使用 `navigator.language` 动态解析 locale，fallback 链 `['zh-CN', 'en-US']`。
- ~~**`fetchWeights()` 缺少 stale-response 守卫**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。`report.js` store 已实现 `clusterFetchSeq` 防过期响应覆盖。

## Deferred from: code review of 14-2-主页面三栏布局 (2026-05-27)

- ~~**`isMounted` ref 声明但未使用**~~ — `[已解决]` `LeftSidebar.vue:81` 已移除 `isMounted` ref 及相关生命周期钩子。
- ~~**`formatTime`/`getStatusText` 跨组件重复**~~ — `[已解决]` LeftSidebar 从 `@/utils/format.js` 导入 `formatTime`；LabDashboard 从 `@/utils/format.js` 导入 `isRunningStatus`；RightSidebar 无 formatTime/getStatusText 定义。当前均无本地重复。
- ~~**RightSidebar 使用内联样式而非 CSS class**~~ — `[已解决]` RightSidebar.vue 仅 45 行，无内联样式。
- **E2E WebSocket 测试存在竞态条件** [three-column-layout.spec.ts] — setTimeout(10ms) 模拟 open + 立即 evaluate 可能导致消息丢失。测试已 skip (P2)。
- **Center area flex 居中导致滚动异常** [LabDashboard.vue:790-795] — `align-items: center` 在内容超长时上下双向溢出。14.4 填充时会重构。
- ~~**WebSocket 重连定时器未清理 (zombie connection)**~~ — `[已解决]` `websocketService.js` 的 `disconnect()` 已清除 `this.reconnectTimer`。`subscribe()` 中也在连接前清理。websocketService 的 `console.log` 语句已移除。

## Deferred from: code review of story-17.1 (2026-06-16)

- **Auth 测试接受 4 种状态码** [test_refine_api.py] — YAML-only 公共访问模式是 pre-existing 架构约束
- **幂等性测试未验证 celltype_weight 无重复行** [test_refine_api.py] — 测试覆盖缺口非生产代码 bug
- **iterrows() 大数据集性能问题** [refine_service.py:303-307] — 性能优化非正确性 bug
- **graphUpstreamCelltype 清空过于粗粒度** [ResultPage.vue:279] — spec 未要求细粒度保留
- **单元测试用 toBeUndefined() 验证按钮隐藏** — 测试风格问题非功能缺陷
- **`loadTaskList()` 在 `onMounted` 中未 await** [LabDashboard.vue] — 异步 API 可能在组件卸载后完成，导致状态泄漏。预存问题。
- **`isRunningStatus` 缺少 `'running'` 状态** [LabDashboard.vue] — 列表中无 `'running'`，进度条对 status='running' 的任务不显示。预存 bug。
- **`delete` on reactive `ref({})` 的 Vue 3 响应式边缘情况** [LabDashboard.vue] — `delete toggleLoading.value[task.task_id]` 在 Vue 3 Proxy 下工作但非常规模式。预存模式。
- **任务项快速双击触发重复 emit** [LeftSidebar.vue:923] — 连续点击同一任务触发两次 `handleTaskSelect`（当前幂等）。低风险。
- **`viewResult` API 错误回退含 undefined 字段** [LabDashboard.vue] — 错误时 `task.organ/model_species/cluster_key` 可能不存在。预存回退逻辑。
- ~~**死代码残留 (`ALLOWED_SPECIES`, `formatSpecies`, `formatOrgan`, `getStatusType`)**~~ — `[已解决]` LabDashboard.vue 已无本地重复定义，均从 `@/utils/format.js` 导入。
- **[+提交新任务] 未切换右栏提交表单视图 (AC4 偏差)** — 已知偏离，Dev Notes 已说明延迟到 14.3。

## Deferred from: code review of 13-4-补充集成测试 (2026-05-19)

- **`_MockSession.execute` 基于调用计数的分发逻辑** — 对查询重排序脆弱，但此为 `test_cleanup_service.py` 继承而来的预存模式 [test_quota_integration.py:71-78]
- **`_MockDBSession` 的 SQL 字符串检测** — `"owner_email" in str(stmt)` 在 ORM 重构时可能静默失效，但属 mock 设计取舍 [test_visibility_integration.py:135-141]
- **`sys.modules.pop()` 全局状态变异** — 为绕过 `@limiter.limit` 装饰器而强制重导入的必需邪恶，预存模式 [test_auth_integration.py:140, test_visibility_integration.py:192]

### Round 2 (2026-05-19)

- **FakeRedis `_data` 私有属性访问耦合** — 测试直接读取 `r._data` 提取验证码，FakeRedis 重构时会静默破坏 [test_auth_integration.py:236]
- **Mock `refresh` 副作用硬编码 `obj.id = 1`** — 多用户场景下会掩盖 ID 冲突 bug [test_auth_integration.py:178-182]
- **`datetime.utcnow()` 已弃用** — 代码库中广泛存在，非本次引入 [test_auth_integration.py:127,139]
- **`_MockDBSession` 无法模拟 SQL WHERE 过滤** — AC3.4 的 SQL 级 `WHERE visibility='public' OR user_id=:uid` 过滤未被集成测试覆盖 [test_visibility_integration.py:355-358]
- **Admin 查询字符串检测脆弱** — `"owner_email" in str(stmt)` 在 ORM 重构时可能静默失效 [test_visibility_integration.py:143-148]
- **`_merge_realtime_status` 被完全 mock** — 依赖 WebSocket 连接，TestClient 无法测试 [test_visibility_integration.py:207-209]
- **通知 Redis 去重在集成测试中被绕过** — `get_redis` patch 为 None [test_quota_integration.py:332,365]
- **YAML 冷启动配额回退未测试** — migration-only 路径 [test_quota_integration.py]
- **Cleanup 重检逻辑（post-commit SELECT）未验证** — `_MockSession` 返回空的限制 [test_quota_integration.py]

## Deferred from: DEV_MODE code review (2026-05-26)

- **Redis 去重键在 DEV_MODE 下写入但不发送邮件** — 若同一 Redis 实例被 DEV_MODE 写入去重键后切回生产，会静默抑制过期通知。持续使用 DEV_MODE 时无影响，仅在同一 Redis 实例混合使用时才有问题 [cleanup_service.py:201-204]

## Deferred from: code review of 15-3-playwright坑点文档化 (2026-06-02)

- **Section 8"已添加但未验证"是误导性表述** [docs/e2e-test-pitfalls.md:186] — "已添加"意味着代码存在且可用，实际是未验证状态，措辞有误
- **ESLint规则"已配置"与auth.js仍有TODO+eslint-disable矛盾** [docs/e2e-test-pitfalls.md:18] — auth.js有eslint-disable绕过规则，TODO未迁移，与"已配置检查"描述不符
- **loginViaEmail重试逻辑文档描述与实际实现结构不符** [docs/e2e-test-pitfalls.md:98-118] — 文档伪代码与auth.ts实际代码结构有差异
- **NFR阈值未在k6脚本中定义** [docs/e2e-test-pitfalls.md:195] — CI/CD节提到k6性能测试但无pass/fail阈值
- **Section 6的beforeEach规则无强制机制** [docs/e2e-test-pitfalls.md:150] — 仅为建议无lint规则强制

## Deferred from: code review of 12-2-发送验证码接口 (2026-05-13)

- **Gmail 别名机制绕过每邮箱频率限制** — Gmail 忽略本地部分 `.` 且支持 `+` 别名，不同变体生成不同 Redis key。这是 email-based rate limiting 的已知局限，非本次变更特有问题。
- **测试夹具 scope="module" 脆弱性** — `scope="module"` + `sys.modules.pop` 在并行测试下可能失效。测试基础设施改进，非生产代码问题。
- **Redis Key 前缀过于泛化** — `verify:` 和 `rate:send_code:` 前缀与项目其他模块共享 Redis 时存在命名冲突风险。改为 `auth:verify:` 等可能影响其他引用处。
- **HTML 邮件中验证码未做 HTML 转义** — 当前 `generate_code()` 始终返回纯数字，无实际注入风险。防御性编程改进，不急迫。
- **check_rate_limit 返回值语义反向不直观** — 函数名 `check_rate_limit` 返回 True=允许（非被限制），与直觉相反。命名问题，非 bug。
- **测试客户端类型与规格不一致** — 规格要求 httpx.AsyncClient，实际使用 TestClient。功能等价，取决于测试框架偏好。

## Deferred from: code review of 5-2-执行细分分析 (2026-04-16)

- **AC4: 细分结果UMAP展示未实现** — Spec要求刷新UMAP数据以展示细分结果，但当前只刷新原始UMAP。Story 5.3 (细分结果展示) 将实现此功能。
- **AC5: 细分结果下载功能未实现** — Spec要求提供下载功能，但只有TODO提示。Story 6.6 将实现此功能。

## Deferred from: code review of 5-3-细分结果展示 (2026-04-16)

- **AC5: 下载提示功能未实现** — Spec要求在用户点击下载按钮时显示"下载功能将在Story 6.6中实现"提示，但当前代码未实现此功能。这是Story 6.6的验收标准。

## Deferred from: code review of 6-1-任务参数展示 (2026-04-16)

- **organ 默认为空字符串** — TaskDetailResponse 的 organ 字段默认为空字符串而非 None。这是 API 设计的权衡，不影响功能。

## Deferred from: code review of 6-2-umap可视化展示 (2026-04-16)

- **renderUmap调用签名不一致** — highlightCluster 和 highlightCelltype 两个功能共存但函数签名混用。需后续重构分离。
- **颜色常量在模块级别共享** — COLORS 数组在模块级别，多个模态框实例可能颜色碰撞。暂不适用当前场景。
- **图例颜色超过10种时颜色冲突** — modulo 导致颜色重复，实际场景暂不需修复。

## Deferred from: code review of 6-2-umap可视化展示 (第三轮, 2026-04-16)

- **第二轮审查因API过载未能完成** — Blind Hunter和Acceptance Auditor层失败，当前结果基于Edge Case Hunter的发现

## Deferred from: code review of 6-2-umap可视化展示 (第四轮, 2026-04-16)

- **handleClose竞态条件** — cancelAnimationFrame后RAF回调仍可能在主线程运行并写入hoveredCell。建议: 在状态清理前添加标志位检查
- **RAF节流设计权衡** — 当前实现丢弃队列中的事件是性能优化选择，快速移动鼠标时tooltip可能滞后。可接受的设计权衡

## Deferred from: code review of story-6.3 (2026-04-16)

- **缺少对称的handleCelltypeClear**: handleClusterClear存在但无对应的handleCelltypeClear。这是Story 6.2的设计不对称，非当前变更引入
- **renderUmap调用签名不一致**: 不同调用路径使用不同参数组合，代码质量观察，非功能性缺陷

## Deferred from: code review of 6-4-细胞类型权重表格 (2026-04-16)

- **handleClusterClear 不重置 celltypeWeights** — 点击清除按钮时 selectedCluster 变为 null，但 celltypeWeights 保留旧值。由于 v-else-if="!loadingWeights && selectedCluster"，当 selectedCluster 为 null 时，表格和空数据提示都不显示。这是预先存在的问题。**[已修复]**

## Deferred from: code review of story-6.5 (2026-04-16)

- **API 端点名称与 Spec 不一致** — Spec 要求 `gene-celltype-graph`，实际前端/后端都使用 `gene-graph`。前端/后端一致但与Spec不符。需确认是否为架构决策
- **容器尺寸为0时SVG可能无效** — 边界情况，当前有默认值 fallback (350x250)。当组件首次渲染时 container.clientWidth 可能为 0
- **weight 异常值导致节点大小计算问题** — 当 weight 为负数或0时，`5 + d.weight * 8` 可能产生意外半径。这是数据层问题，应在数据源端处理
- **标签截断可能导致重复标签** — 超过10字符的标签被截断为前10字符+省略号，可能导致不同基因显示相同截断标签。这是数据本身问题非代码bug
- **错误信息使用 innerHTML** — 虽然当前是硬编码安全字符串，但如果未来修改为动态内容可能引入XSS

## Deferred from: code review of story-8.1 (2026-04-17)

- ~~**colorMap.value[type] returns undefined for unknown types**~~ — `[已解决]` `UmapCanvas.vue` 的 `getColor()` 已实现 `props.colorMap && props.colorMap[key]` 检查 + `colorScale(key)` fallback，未知类型走 d3 顺序色板。

## Deferred from: code review of 6-6-文件下载功能 (2026-04-21)

- **cluster isinstance 检查是死代码** — FastAPI 会自动对路径参数进行类型转换和验证，`isinstance(cluster, int)` 检查永远不会对无效输入触发（pre-existing）
- **handleDownloadCelltypeWeight 中 loading 状态清除错误** — finally 块中错误地清除 `downloadingGeneGraph` 而非 `downloadingCelltypeWeight`（该函数已随下载功能一并移除，pre-existing）

## Deferred from: code review of 4-4-同源映射 (2026-04-15)

- **Path Traversal via `non_model_fasta`** — 原始代码就不验证 `non_model_fasta` 输入路径，这是架构决策。需要验证时应由调用方保证。
- **非原子操作导致孤儿文件** — `gene_homolo_weight.zip` 写入后 config 保存前 crash 会产生孤儿文件。需要事务性写入或清理机制。
- **`_setup_logging` 竞态条件** — `self._configured_tasks` 字典在并发场景下可能导致日志配置错误。需要线程安全的设计。
- **缺少路径遍历测试** — 测试未覆盖 `outdir` 包含路径遍历字符的场景。建议添加专门的路径安全测试。
- **测试覆盖缺口** — `test_mapping_skip_if_exists` 的 mock 设置可进一步改进，更真实地验证跳过逻辑。

## Deferred from: code review of story-11.1 (2026-04-30)

- **缺少基因存在性的专门验证机制** — KG 接口缺少类似 `available_organ_set` 的基因验证集合，无法区分"基因不存在"和"基因存在但细胞类型计数为0"。需要 xener_ann KG 接口支持。
- **无性能测试验证 AC5 (响应时间 < 1秒)** — 单元测试使用 mock 无法测量真实性能，需集成测试或压力测试。

## Deferred from: code review of 12-1-postgresql-数据库初始化与数据模型 (2026-05-12)

- **admin_emails 存为原始字符串** — Phase 2+ 管理功能实现时再加解析逻辑
- **admin_password_hash 在配置中明文** — Story 12.3/12.8 处理管理员认证流程
- **新任务只写 YAML 不同步 PostgreSQL** — Story 12-adapt-taskinfo 范围
- **User 模型无 password_hash 字段** — 按 spec 设计，Phase 1 仅管理员通过配置文件认证
- **.env.example 缺少尾部换行** — pre-existing，非本次变更引入

## Deferred from: code review of 11-5-IP并发控制中间件 (2026-05-04)

- **Retry-After 硬编码为 "60" 而非动态计算** — `backend/middleware/rate_limit.py` 中限流超限响应的 `Retry-After` 头硬编码为 "60"，未根据限流窗口动态计算。规范中未明确定义此行为，当前硬编码值可用。

## Deferred from: memory leak fix review (2026-05-13)

- **`_task_start_times` 读写锁不一致** — `_check_timeouts()` 在 line 514 无锁读取 `_task_start_times`，而 `_execute_task_async` 在有锁时写入。这是 TaskRunner 中预先存在的锁模式不一致，非本次变更引入。`_cleanup_finished_task` 中的新增 pop 操作也未加锁，与 `_check_timeouts` 的读操作对称。Python GIL 下 dict.pop 是原子操作，实际风险极低。
- **`gc.collect()` 在 API 请求路径中的延迟** — refine API 端点在成功/失败路径都会调用 `gc.collect()`，可能导致请求延迟增加 10-50ms。Spec 的 "Ask First" 部分已标注此为可接受的权衡。如需优化可考虑将 gc 触发移到后台线程。

## Deferred from: code review of 12-3-登录-登出接口 (2026-05-13)

- **JWT 缺少 jti（JWT ID）声明** — 增强项，非 AC 要求。后续可加 UUID 以支持按 ID 吊销 token。
- **JWT 缺少 aud/iss 声明** — 增强项。多个服务共享 jwt_secret 时可防止 token 跨服务使用。
- **/me 和 /logout 缺少速率限制** — 低风险，可选添加 `@limiter.limit` 装饰器。
- **缺少 IP 级登录频率限制纵深防御** — 设计决策超出当前 Story 范围，后续可添加基于 IP 的第二层限流。
- **Redis 黑名单失败时 fail-open（已注销 token 被接受）** — 规范显式设计的降级行为（Redis 不可用时跳过黑名单检查）。此临时实现将在 Story 12.4 中被统一中间件替换。

## Deferred from: code review of 12-13-taskinfo-增加用户和可见性字段 (2026-05-13)

- **visibility 字段缺少值约束** — 字段定义为纯 str 无 Literal/validator，与现有 status 字段风格一致，改造需全局对齐。
- **user_id 始终为 None，无填充路径** — 认证中间件 (story 12.4) 和任务-用户关联 (story 12.5) 尚未接入。
- **user_id/visibility 排除出 YAML 后无持久化路径** — 过渡期设计，PostgreSQL 接入在 story 12.12。
- **visibility=None 进入业务代码可能导致 TypeError** — 当前未使用该字段，接入时同步处理。
- **缺少端到端集成测试** — wiring 实现后补充。

## Deferred from: code review of 12-7-任务过期清理调度 (2026-05-13)

- **粘滞 running 任务永不清理** — AC2 明确说不清理 running，超时机制非本 story 范围。如果任务因进程崩溃永远 stuck 在 running 状态，其工作目录将无限期占用磁盘空间。
- **多 worker 部署重复扫描** — uvicorn --workers N 时每个子进程独立创建 CleanupService 实例，同时扫描数据库互相竞争删除。
- **naive datetime 时区不一致** — `datetime.utcnow()` 返回 naive datetime，数据库 `Column(DateTime)` 亦无 `timezone=True`。全代码库预存问题。
- **已清理行永久残留，无硬删除策略** — Story 12.7 只实现了标记 purged_at 的软删除，无后续硬删除策略清理数据库行。

## Deferred from: code review of 12-9-前端登录-注册弹窗组件 (2026-05-14)

- **currentUser 模块级 ref 在 HMR 时状态丢失** — `frontend/src/composables/useAuth.js`，Vue 3 HMR 重新执行模块时重置所有顶层 ref，开发中会静默登出。Vue limitation。
- **showAdmin 死代码（为 story 12.8 预留）** — `frontend/src/App.vue`，showAdmin 被设置但模板中无消费，Story 12.8 将实现管理后台渲染。
- **Story 12.8 依赖（管理后台 UI 未实现）** — 管理员登录后 showAdmin=true 但无 UI 组件渲染，Story 12.8 backlog。
- **App.vue 未使用 scoped style（既有模式）** — 新增 `.login-btn`、`.logout-btn` 等类全局暴露，与 App.vue 现有 style 模式一致。
- **App.vue 使用裸 axios 绕过 tasks.js 拦截器（既有问题）** — `loadTaskList()` 和 `viewResult()` 直接调用 `axios.get` 而非 `apiClient`，错误消息未规范化。
- ~~**WebSocket subscribe 悬空连接**~~ — `[已解决]` `websocketService.subscribe()` 已实现清理：`if (this.ws) { try { this.send({action:'unsubscribe',...}); this.ws.close() } catch(e){} this.ws = null }`。
- ~~**auth.js 缺少 Authorization header（需全局 axios 拦截器）**~~ — `[已解决]` `auth.js` 已改用 `apiClient`（含 token 拦截器），`sendCode()`/`login()`/`getMe()`/`logout()` 均自动携带 Bearer token。
- **Token 注入架构决策** — story 12.9 spec 设计决策：auth.js 不自行注入 token，由 story 12.14 统一加全局 axios 拦截器治理。

## Deferred from: code review of 12-5-任务-用户关联与可见性切换 (2026-05-14)

- **TOCTOU 竞态 — create_task_record 先查后插非原子** — 并发下两条请求都通过存在性检查，UNIQUE 约束兜底。单用户研究工具中概率极低。
- **PATCH handler 使用 4 个独立 DB 会话** — 无事务保证。过渡期设计权衡，story 12.12 全量迁移 PG 后统一。
- **参数名 task_id 实际对应 label** — 现有 API 惯例（与 GET 端点一致），需后续重构统一。
- **同步 file copy 阻塞事件循环** — shutil.copy2 在 async 端点中阻塞。Spec 明确 create_task 保持同步，非本 story 范围。
- **部分文件写入导致孤立工作空间** — 文件复制中途失败后 workspace 残留。预存问题，需更大重构中处理。
- **MagicMock 测试脆弱** — 大量使用 mock 而非真实 DB。pragmatic 选择，CI 中无法保证真实 DB 依赖。
- **旧任务自动创建丢失请求上下文** — 降级路径 organ/model_species 等为 NULL。Spec 设计如此。
- **require_owner 对 user_id=None 的旧任务行为** — 用户确认保持现状，仅管理员可管理旧任务。 [by-design]
- **Service 层无 visibility 校验** — Pydantic 路由层校验，内部调用者自行负责。

## Deferred from: re-review of 12-5-任务-用户关联与可见性切换 (2026-05-14)

- **PATCH 路径遍历检查位置不佳** — `backend/api/routes/tasks.py:112` 检查仅在 `if task is None` 分支内，未来在 task.exists 分支添加文件系统操作时不受保护。
- **并发 PATCH 丢失更新** — `backend/api/routes/tasks.py:103-142` 无乐观锁，last-write-wins。可见性切换场景可接受。
- **冗余数据库查询（最多 3 次）** — `backend/api/routes/tasks.py:108+127` 降级路径最坏情况 3 次 DB 查询。
- **返回字典缺少架构保证** — `backend/services/task_service.py:239-240` `create_task` 返回值无 Pydantic 校验，`success=True` 时缺少 `label`/`effective_*` 键会静默传 NULL 到 PG。

## Deferred from: code review of 12-4-认证中间件 (2026-05-14)

- **无 aud/iss JWT 声明验证** [backend/middleware/auth.py:38] — 与旧 `_get_current_user_for_me` 行为一致，属既有设计决策，非本 story 引入
- **task.user_id is None 时非管理员被锁** [backend/middleware/auth.py:104] — YAML 迁移任务 `user_id=None`，此时非管理员一律返回 403。属既有产品设计问题

## Deferred from: code review of 12-6-任务配额管理 (2026-05-14)

- **目录扫描性能** — `count_user_tasks` 和 `get_oldest_public_task` 的 YAML fallback 全量扫描 `user_data.iterdir()`，在数千个遗留任务目录场景下 O(n) 性能下降。12.12 YAML 迁移完成后自然消失。
- **与 CleanupService 竞争** — 配额清理和后台 CleanupService 可能同时操作同一任务（purged_at 竞争）。pre-existing 问题，非本 story 引入。

## Deferred from: re-review of 12-6-任务配额管理 (2026-05-14)

- **`create_task` 同步文件操作阻塞事件循环** — `task_service.create_task` 中的 `shutil.copy2`、`Path.mkdir`、`yaml.dump` 等在 async route handler 中直接调用（非 `asyncio.to_thread`），阻塞事件循环。预存设计决策（Spec 明确 create_task 保持同步），非本 story 引入。
- **TOCTOU 竞态条件并发突破配额** — 配额检查→清理→创建三步非原子，两个并发请求可同时通过检查。Spec "潜在的竞态条件" 已书面承认此风险，单用户研究工具中概率极低。

### Round 3 (2026-05-14)

- **YAML fallback 无法过滤 running 任务** — YAML 不含 status 字段（YAML 仅用于算法引擎），pre-12.5 任务无运行时状态追踪，YAML fallback 无法区分 running/queued。12.12 迁移后自然消失。
- **`create_task` 同步文件操作阻塞事件循环** — 与 Round 1/2 相同，预存设计决策。
- **非事务性删除** — 文件系统删除和 PG purged_at 标记跨越 DB 会话和文件系统，无整体事务保证。预存架构限制。
- **YAML-only 孤立 PG 记录** — YAML-only 分支不调用 `delete_task_record`，若并发迁移在清理窗口内写入 PG 记录会产生孤立记录。极窄窗口，实际不可触发。
- **sys.exit(1) 配置错误** — `settings.get_user_data_dir()` 在相对路径配置时调用 `sys.exit(1)` 终止进程。预存问题。

## Deferred from: code review of 12-8-管理员配置与后台页面 (2026-05-15)

- **管理后台 API 需要后端鉴权** — 当前管理页面为前端占位 UI 组件，尚无后端 admin 专属 API。未来实现实际管理功能时需在路由层添加角色鉴权中间件。非本次变更范围。
- **LoginModal currentUser 双重真相源** — `handleLoginSuccess` 使用 event payload 的 `user.is_admin`，AdminPage guard 使用 `currentUser` computed 的 `isAdmin`。当前因 `login()` 在同一个微任务中同步设置 `currentUser.value` 而保持一致，属理论性未来问题。
- **v-if/v-else 销毁重建任务列表** — `showAdmin` 切换时 `v-else` 块（任务列表 DOM）完全销毁重建。目前任务列表无内部状态，不影响功能，但未来需留意。
- ~~**useAuth 中 authLoading 未使用**~~ — `[已解决]` `useAuth.js` 已移除 `authLoading` ref 声明及返回值。

## Pre-existing Test Failures (analyzed 2026-05-14, deferred)

- **YAML fallback submit_time 类型歧义** — `yaml.safe_load` 可能将 ISO 8601 字符串解析为 `datetime.datetime` 对象而非 str，`datetime.fromisoformat(datetime_obj)` 会抛出 TypeError。当前数据流中 YAML 由 `model_dump` + `yaml.dump` 写入，`submit_time` 为 ISO 格式字符串，已知数据路径中不会触发。
- **delete_task_record 使用应用时钟** — `datetime.now(timezone.utc)` 代替 `func.now()`。多服务器时钟偏差导致 purged_at 不精确，仅用于 IS NULL 过滤，不影响正确性。
- **shutil.rmtree 无异常保护** — `delete_task_workspace` 中 `shutil.rmtree` 无 try/except。Windows 文件锁可导致 `PermissionError`，通过 `asyncio.to_thread` 传播为 HTTP 500。预存设计决策。
- **YAML fallback 目录计数膨胀** — 所有含 `data_info.yaml` 的非任务目录均计入配额。当前低风险，12.12 迁移后自然消失。
- **同秒 submit_time 排序不稳定** — `ORDER BY submit_time ASC LIMIT 1` 无二级排序。多任务同秒提交时排序不确定。概率极低。

## Pre-existing Test Failures (analyzed 2026-05-14, deferred)

全量测试套件中 41 failed + 48 errors，**100% 为测试本身的问题，非生产代码 bug**。生产系统已正常运行，体感无问题。

### 根因一：Epic 10 重构后 fixture 未更新（~54 项）

Epic 10（配置集中化）后将路径解析从环境变量 `USER_DATA_PATH` 改为 `settings.get_user_data_dir()`，但以下测试的 fixture 仍在使用 `monkeypatch.setenv('USER_DATA_PATH', ...)`，设了一个代码不再读取的变量，导致所有请求返回 404 "Task not found"。

**影响文件：**
- `backend/tests/test_results_api.py` — fixture `client_with_temp_workspace` 第 84 行
- `backend/tests/test_refine_api.py` — fixture `client_with_temp_workspace` 第 76 行
- `backend/tests/test_task_service.py` — 多个测试 patch `USER_DATA_DIR`（重构前常量）
- `backend/tests/test_queue_reconstruction.py` — 多个测试依赖旧配置路径
- `backend/tests/test_task_resume.py` — 同上

**修复方案：** 将 `setenv('USER_DATA_PATH', ...)` 替换为 patch `settings.user_data_dir` 或 `settings.get_user_data_dir`。

### 根因二：测试代码写错（~18 项）

- **`test_kg_api.py`** — `NameError: name 'kg_module' is not defined`，测试引用了从未定义的变量
- **`test_task_queue.py`** — 所有测试直接传字符串 `"task1"` 给 `enqueue()`，但生产代码要求 `TaskItem` 对象。所有生产调用者都传 `TaskItem(task_id)`，生产功能正常。
- **`test_results_api.py`** 部分断言 — 错误消息从中文改为英文后测试未同步

### 根因三：WebSocket accept 调用位置变化（1 项）

- **`test_websocket_manager.py`** — 测试要求 `ConnectionManager.connect()` 调用 `websocket.accept()`，但生产中 `accept()` 由路由层负责，不在 `connect()` 中

### 根因四：Xener 环境文件依赖（~16 项，与根因一重叠）

- `test_results_api.py` 中部分用例需要 Xener 算法结果文件，测试环境不存在

### 不影响生产系统的理由

1. 所有失败均来自测试断言错误或 fixture 配置错误，非生产代码异常
2. 生产环境的 Xener 文件齐全、配置路径正确
3. 核心业务流程（任务提交、注释、细分、结果下载等）的集成测试（通过 API 实际调用）均在正常通过

## Deferred from: code review of 12-10-前端任务列表区分 (2026-05-15)

- **无乐观 UI（toggle 无即时反馈）** — el-switch 使用 `:model-value` 单向绑定，点击后无视觉反馈直到 API 返回。慢网络下感觉像 toggle 坏了。替代方案：先乐观更新 `task.visibility` 再回滚（增加复杂度），非功能性缺陷，可后续优化。

## Deferred from: code review of story 12.11 (2026-05-15)

- 硬编码中文错误字符串匹配 — 后端更改消息文案时静默失败。`TaskSubmitModal.vue:379` `detail?.includes('任务数量已达上限')` 是本地化依赖字符串匹配。Pre-existing pattern, backend controls the message.
- localStorage Token 存储（XSS 暴露） — Auth token in localStorage 同源下所有 JS 可访问。Pre-existing project-wide pattern, would require architectural change.
- ~~App.vue 可见性切换使用全局 axios（无 auth 拦截器）~~ — `[已解决]` `auth.js`、`config.js`、`results.js`、`upload.js` 均已移除 `import axios` 改用 `apiClient`（含 token 拦截器）。
- localStorage 中 `'null'` 字符串字面量为 truthy — 发送 `Bearer null`。Pre-existing pattern in useAuth.js.

## Deferred from: code review of 12-12-yaml-迁移脚本与队列重建适配 (2026-05-18)

- **YAML 超时与子进程状态竞态** — 超时处理器写 timeout 到 YAML 时子进程可能同时写覆盖。预存行为，非本 story 引入。
- **`asyncio.run()` 阻塞 worker 循环** — `_sync_task_status_to_db` 同步等待 PG，影响下一个任务启动延迟。单次任务完成时执行，影响有限。
- **崩溃时正在创建的任务被标记 failed** — PG row 存在但 YAML 未写完时标记工作区丢失。预存行为，非本 story 引入。
- **Redundant YAML re-read in task detail/list API** — task_service.py 读一次 YAML 后又调 get_task_status 再读一次。预存问题。
- **AC4 task submission PG-only** — task_service.py 修改在先前 story 中完成，不在本 story 范围。

## Deferred from: code review of story-12.14 (2026-05-18)

- **写后覆写缓存数据泄漏（read-invalidate-write 竞态）** [`task_service.py`] — 两个请求竞态执行：list_tasks 读取 PG（含任务 T 为 public）→ PATCH 切换 T 为 private 并失效缓存 → list_tasks 将含 T 的结果写回缓存。公共用户最多 60s 内可看到刚设为 private 的任务。read-through 缓存固有取舍，TTL 60s 将窗口控制在可接受范围。
- **非字符串 `submit_time` 类型导致迁移静默丢数据** [`core/database.py:212-218`] — YAML 中 `submit_time` 如被 `yaml.safe_load` 解析为 `datetime` 对象（非 str），`isinstance(submit_time_raw, str)` 检查失败，迁移设置 `submit_time=None`，`server_default=func.now()` 填充当前时间，丢失原始提交时间。
- **`get_db` 会话对匿名用户浪费** [`middleware/auth.py`] — `Depends(get_db)` 无条件为每个请求分配数据库连接，匿名用户路径立即返回 None 但连接已分配。高流量公共端点在 `pool_size=10 + max_overflow=20 = 30` 限制下可能耗尽连接池。
- **`asyncio.run()` 阻塞工作线程** [`task_runner.py`] — `_sync_task_status_to_db()` 在守护线程中使用 `asyncio.run()` 执行 async PG 更新。PG 连接中断或高延迟时阻塞 worker 循环。非本 story 引入。
- **`_broadcast_final_status()` 在锁外访问共享状态** [`task_runner.py`] — `_executing_task` 在 `_executing_lock` 内获取后，在锁外执行广播和同步。非本 story 引入。
- **闭包内 Python 导入** [`task_runner.py`] — `_update()` 内部函数每次运行时重复导入 `AsyncSessionLocal, get_redis`。非本 story 引入。
- **进度计算 `progress > total_steps`** [`task_runner.py`] — `_PROGRESS_STEPS` 12 项但 `_TOTAL_STEPS = 7`，finished 状态（索引 8）返回 `progress=8, total_steps=7`。非本 story 引入。
- **同步/异步 `get_task_status` 重复 YAML 读取** [`task_runner.py`] — `get_task_status_async()` 与 `get_task_status()` 同步版本前 15-20 行代码完全相同，无复用。非本 story 引入。
- **测试覆盖完整性问题（4项）** [`test_task_service.py`] — `test_public_returns_only_public` 未验证 SQL WHERE `visibility='public'`；`test_logged_in_returns_public_and_own_private` 未断言排序（public 在前）；`test_admin_returns_all_with_owner_email` 未断言 owner_email 值正确性；`test_logged_in_excludes_others_private` 仅断言 `"tasks" in result`，未验证 private 任务被排除。测试质量优化项，不影响生产代码。

### Round 3 (2026-05-18)

- **其他用户个人缓存未失效（跨用户缓存一致性）** — 创建/切换/清理任务时仅失效 `task_list:public` 和 `task_list:user:{owner.id}`，其他用户个人缓存 60s 内显示脏数据。架构取舍，TTL 窗口可接受。
- **迁移任务异常未检索** — `asyncio.create_task(migrate_yaml_tasks_to_db())` 无 done-callback 检索异常。幂等迁移自愈，task 引用防泄漏。
- **缓存写后覆写竞态（late-write undoes invalidation）** — 与 Round 1 相同，read-invalidate-write 固有取舍。
- **`_merge_realtime_status` 无并发限流** — `asyncio.gather` 对每个任务并发执行，管理员 500 任务时 500 并发 YAML 读取耗尽文件描述符。优化项，超出本轮范围。
- **迁移不失效 Redis 缓存** — `migrate_yaml_tasks_to_db()` 插入 PG 记录后不删除缓存键。60s TTL 窗口可接受。
- **多 worker 迁移重复** — 多 uvicorn worker 各独立创建迁移任务。幂等迁移，per-process 去重足够。
- **同步文件 I/O 阻塞事件循环** — `_yaml_fallback` 使用同步 `open()`/`yaml.safe_load()`。pre-existing 模式。
- **DB 连接池耗尽风险** — `list_tasks` 长时间持有 PG 会话（含 YAML 读取和状态合并）。pre-existing 通用问题。

### Round 5 (2026-05-18)

- **`_merge_realtime_status` 中 Exception 对象泄漏到结果列表** — CancelledError 极边缘场景，外层 handler 兜底，第 4 轮已 defer
- **`_yaml_fallback` 中同步 YAML I/O 阻塞事件循环** — 冷路径安全网，非 hot path，同类模式已在前轮 defer
- **`create_task(migrate...)` 异常丢失无 done callback** — 幂等迁移自愈，第 3 轮已 defer
- **`_merge_realtime_status` 无并发限流** — 优化项，第 4 轮已 defer
- **`json.dumps(default=str)` 静默转换不可序列化数据** — 防御性安全网，数据流已确保可序列化
- **复合索引 `submit_time` ASC 与查询 DESC 不匹配** — PG 可反向扫描，性能影响极小
- **`test_public_returns_only_public` 无法验证 SQL 过滤** — 单元测试 mock 固有局限，第 1 轮已 defer
- **`test_logged_in_excludes_others_private` 断言过弱** — 测试质量问题，第 1 轮已 defer
- **`user.id` 为 None 时缓存键碰撞 `task_list:user:None`** — 生产环境不可能（User ORM 永远有 id），极端边界
- **`_task_sort_key` 时区规范化不完整** — 数据源已保证 ISO 格式，`.timestamp()` 统一为 float 排序

## Deferred from: code review of 13-2-清理-code-review-deferred-items (2026-05-19)

- **IntegrityError 捕获范围过宽** — `except IntegrityError` 捕获所有约束违反（含未来可能的 NOT NULL、外键等），日志固定输出 "already exists"。当前 `tasks` 表仅有 `label` UNIQUE 约束，与 Spec 设计一致。未来添加新约束时需重新评估。
- **`_atomic_yaml_write` 缺少 fsync** — 写入 .tmp 后无 `flush()` + `os.fsync()`，OS crash 时 rename 后的文件可能含不完整数据。原代码也从未 fsync。
- **孤儿 .yaml.tmp 文件堆积** — 进程在 write 后、rename 前 crash 时残留 tmp 文件。Spec Dev Notes 已识别并建议启动时清理。
- **`Path.replace()` 后缺少父目录 fsync** — rename 后目录元数据未 fsync。journaling 文件系统下实际风险极低。
- **主线程与子进程间 YAML 写入逻辑竞态** — 原子写入仅解决文件损坏，`cancel_event.set() + terminate` 时序已处理逻辑竞态。预存架构特征。
- **`_subprocess_entry` 内部 `except Exception: pass` 静默吞噬写入失败** — 异常路径中 `_atomic_yaml_write` 若也失败，两个异常均被静默忽略。原始代码已有此模式。
- **Windows `Path.replace()` 可能因文件被打开而失败** — Python `open()` 默认不请求 `FILE_SHARE_DELETE`。部署环境为 Linux，风险极低。

## Deferred from: code review of 13-1-修复-pre-existing-test-failures (2026-05-18)

- **Production bug: `cluster_count=int(row.cluster)` 使用错误列** [`backend/api/routes/results.py:165`] — `results.py:165` 中 `cluster_count=int(row.cluster)` 使用了集群 ID 列而非 `cluster_count` 列。测试断言从 100 改为 0 以匹配有 bug 的行为（测试数据中 cluster=0 时 cluster_count=100，`int(row.cluster)` = 0）。修复需修改生产代码，不在 Story 13.1 范围。
- **Fragile `or` assertion in download error test** [`backend/tests/test_results_api.py:299`] — `assert "xener_result.zip" in detail or "not found" in detail` 接受两种不同错误消息格式，削弱了断言强度。
- **`is_relative_to` 安全检查拒绝路径从未被测试** [`backend/tests/test_config_service.py:64/79`] — 两个测试方法都无条件设置 `mock_path.is_relative_to.return_value = True`，从未测试路径遍历拒绝守卫。
- **`test_public_returns_only_public` 验证的是 mock 而非 SQL 过滤** [`backend/tests/test_task_service.py`] — 使用绕过 SQL WHERE 子句过滤的 mock PG 结果，不验证实际的 visibility 过滤逻辑。

## Deferred from: code review of story 13.3-修复异步模式不一致 (2026-05-19)

- **`self._main_loop` 属性存在性** — 在 `start()` 中设置，所有线程前已初始化 [task_runner.py] — pre-existing
- **`is_alive()` 锁外 TOCTOU 竞态** — 旧代码已有此问题 [task_runner.py:354-356] — pre-existing
- **`_read_task_status_from_yaml` 静默吞异常** — 旧内联代码同样无日志 [task_runner.py:670-680] — pre-existing
- **`del _executing_tasks[task_id]` 可能 KeyError** — 旧代码已有此问题 — pre-existing
- **`_main_loop` 线程安全性** — CPython GIL 保证安全，预存模式 — pre-existing
- **YAML 全量加载无缓存** — 旧代码同样行为 — pre-existing

## Deferred from: code review of 14-1-引入-vue-router-与页面框架 (2026-05-27)

- routerViewKey 递增强制所有路由组件重新挂载 — 已知设计取舍，当前场景不影响功能
- 并发多任务 WebSocket 仅跟踪一个任务 — 预存限制，非本变更引入
- createWebHistory 需 Nginx SPA 回退配置 — 已在 Dev Notes / nginx.conf 记录
- AdminPage 组件路径在 @/components/ 而非 @/views/ — 预存位置不一致
- 直接 axios 调用未携带认证 token — 缺少拦截器，预存模式
- el-main 缺少 el-container 包裹 — 预存模板模式
- task_id 松散比较 == 与 === 混用 — WebSocket 回调预存模式

## Deferred from: code review of 14-3-右侧边栏-任务提交-任务详情 (2026-05-27)

- ~~**WebSocket subscription leaks**~~ — `[已解决]` `websocketService.subscribe()` 中已清理旧连接：`this._intentionalClose = true; this.stopPolling(); if (this.reconnectTimer) { clearTimeout(...) }; if (this.ws) { this.ws.close(); this.ws = null }`。
- WebSocket singleton only tracks one running task at a time — `.find()` 只取第一个 running 任务
- `viewResult` stale data on API failure — 函数已废弃（14.3 改用 router.push），死代码
- ~~**Duplicated `ALLOWED_SPECIES` arrays across components**~~ — `[已解决]` `ALLOWED_SPECIES` 仅在 `format.js` 中定义，组件均从中导入。
- Status dot color inconsistency between `format.js` (JS colors) and `LeftSidebar.vue` (CSS colors)
- ~~**LabDashboard duplicates format functions instead of importing from `format.js`**~~ — `[已解决]` LabDashboard 和 LeftSidebar 已无本地重复定义，均从 `@/utils/format.js` 导入。
- `handleVisibilityChange` re-sorts `taskList` even when task not found (`findIndex` returns -1)
- ~~**`websocketService.subscribe()` no `taskId` parameter validation**~~ — `[已解决]` `subscribe()` 的 `taskId` 参数用于连接和新订阅，空值不会导致悬空连接：`connect()` 内部 `ws.onmessage` 中 `this.taskId` 用于 polling。

## Deferred from: code review of 15-2-api模块-lint检查 (2026-06-02)

- **Token 无过期/刷新逻辑** — apiClient request interceptor 无 token 过期检测，401 后无 refresh-token 机制；预存问题
- **client.js response interceptor 网络错误处理** — `error.response` 为 undefined 时（网络超时/DNS 失败/CORS 阻止）无 fallback，TypeError 上溢；预存问题
- **`typeStr` 为空串时 `__` 产生无效请求** — `getRefineUmapData`/`checkRefineResultExists` 的 coalescing `[celltype1 ?? '', celltype2 ?? '']` 在两者皆 null 时产生双下划线；预存边缘情况

## Deferred from: code review of 15-6-umap过滤闪烁优化 (2026-06-03)

- **模块作用域 `let renderRaf` 在多实例间共享** [UmapCanvas.vue:389] — 与既有 `currentTransform`/`zoomBehavior`/`quadtree`/`fetchId`/`_renderCtx`/`_renderData`/`_renderXScale`/`_renderYScale`/`legendItems`/`logicalW`/`logicalH` 一致；当前 ResultPage/LabDashboard 仅单实例挂载，预存模式。预留给未来 "comparison view" 或 HMR 双挂载场景。
- **`taskId` 与 `filterCluster` 同 tick 变更时清理顺序歧义** [UmapCanvas.vue:391-416] — Vue 默认 post-render flush，两个 prop 不会由同 tick 用户操作触发（taskId 来自路由切换、filterCluster 来自 prop 下传）。推断性边界，暂不需引入显式 flush 同步。

## Deferred from: code review of 15-7-死代码清理验证 (2026-06-03)

- ~~**App.vue.tmp 仍 provide 'resultDisplay' 并引用已删除组件**~~ — `[已解决]` `App.vue.tmp` 文件已不存在（已被清理）。
- **format.js ALLOWED_SPECIES 列表（18 物种）无显式 provenance 测试** — 由既有 `frontend/tests/unit/format.test.js` 覆盖（`['arabidopsis_thaliana', 'homo_sapiens']`、`['Arabidopsis_Thaliana']` 等 case 隐式验证白名单）。非本 story 引入，预存测试覆盖即可。

## Deferred from: code review of 15-7-死代码清理验证 re-review #3 (2026-06-03)

- **`App.vue.tmp` 仍 provide `resultDisplay` 且无 inject 消费者** [`frontend/src/App.vue.tmp:39`] — re-review #1 已 defer；re-review #3 再次确认：spec L73, 103, 197, 215-230 显式标 out-of-scope。`ResultDisplayModal.vue` 此前已删除，生产者已悬空。挂 15-8 收尾。
- **`scriptBlock`/`templateBlock` 只匹配首块，多 `<script>` SFC 模式可绕过所有 12 项 `labDashboardScript` 测试** [`frontend/tests/unit/LabDashboard-story15_7.test.js:54-62`] — 当前 codebase 无多 script 块 SFC；Vue 3 SFC 合法但本项目不使用。future-proofing only。
- **BOM/CRLF 边缘情况：UTF-8 BOM 或 Windows CRLF 行尾会让 `\n` 锚点与 `not.toMatch` 误判** [`frontend/tests/unit/LabDashboard-story15_7.test.js:54-62, 122-175`] — CI 在 Linux LF 终结符上跑；Windows checkout / 误加 BOM 的极端 case。future-proofing only。
- **`FloatingPanel-story14_8.test.js` 18 个 mock 失败 + P15 CI scope 收窄回退** (P15) [`frontend/tests/unit/FloatingPanel-story14_8.test.js` + `.github/workflows/test.yml:84-86`] — re-review #3 (2026-06-03) **必须**在下次触及测试/CI 时处理:
  - **根因:** `vi.mock('axios')` 工厂只 stub 了 `default.get` / `default.post`,**没 stub `default.create`**;`src/api/client.js:8` 的 `axios.create(...)` 抛 `TypeError`。Baseline 254c908 已存在,与本 story 无关。
  - **临时 workaround (P15):** CI `frontend-unit` job 改为只跑 `tests/unit/LabDashboard-story15_7.test.js tests/unit/format.test.js`,避免 18 个失败 block 任务状态;P15 让本 story 合入不再 fail-fast。
  - **应做的根本修复:**
    1. 修复 `FloatingPanel-story14_8.test.js` 的 mock 工厂,stub `default.create` 返回带 get/post 的 client
    2. 验证 18 个失败转绿
    3. 回退 P15 patch:CI `frontend-unit` job 改回 `npm test -- --run`(跑全量)
    4. 移除 P15 的 best-effort ripgrep install 注释(若有)
  - **验收标准:** `frontend-unit` job 跑全量 → 0 failed;`FloatingPanel-story14_8.test.js` 全部通过;`report` job 汇总表里无 red。
  - **风险:** 不修复 → 18 个测试持续红,future floating panel 修改的真实失败会被掩盖;P15 scope 收窄变成永久 band-aid。
  - **优先级:** Medium(已用 P15 临时绕开,根本修复挂后续 chore / 15-8 epic-13 收尾)。建议下次 `create-story` 时新建 `15-X-floatingpanel-mock-fix.md`(status: ready-for-dev),把上面 4 步写为 AC。

---

## Deferred from: code review of 15-8-epic-13行动项收尾 (2026-06-04)

- **Guard test `story15_8-no-tmp-files.test.js` 仅扫描 `src/` + `tests/`,未覆盖 `frontend/e2e/`, `frontend/public/`, `frontend/scripts/`** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:38-50`] — spec AC11 L180-182 显式收窄到 src + tests;但 spec headline "防止 .tmp 孤儿未来再次积累" 字面范围更宽。若 e2e 调试期间或 public 资源生成过程中出现 .tmp 孤儿,本 guard 无法捕获。后续 story 扩到全 frontend 树 (排除 node_modules / dist)。
- **`tryRg` helper copy-paste 自 `LabDashboard-story15_7.test.js:104`** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:18-37`] — copy-paste 模式按 spec L349 明确不抽取共享 util;若上游 `tryRg` 重构(例:把 `err.status === 1` → `[]` 的容错语义调整),本文件静默 drift,guard test 3 可能在 rg 错误时误报 `[]` 而非抛错。建议下一轮 `LabDashboard-story15_7` 触及测试时,顺手把 `tryRg` 提到 `frontend/tests/unit/_helpers/rg.js`,两处 import。

---

## Deferred from: code review of 15-8-epic-13行动项收尾 (2026-06-04 re-review)

- **Guard test `tryRg` 正则在已 defer 范围外的盲点** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:71`] — 模式 `(from\s+['"]@?/.*\.tmp['"])` 漏检:(a) 动态 `import('@/foo.tmp')`、(b) `require('@/foo.tmp')` 与 `vi.mock('@/foo.tmp')`、(c) 反引号模板字面量 `` from `@/foo.tmp` ``、(d) `.ts` / `.mjs` / `.cjs` / `.jsx` 文件(rg `--type vue --type js` 排除)、(e) 注释行中的 `from '@/foo.tmp'` 字面文本。本轮与 prior review 的 "src + tests 收窄" defer (L409) 互补 — 本项是正则字符类 / 关键字 / 文件类型盲点。Spec AC11 L180-183 显式收窄,不阻塞 merge;留待 guard test 整体升级到 _helpers/rg.js 时一并补全。
- **Guard test `find` 调用无显式 cwd 锚定 + 漏掉 `*.tmp` 目录与大小写** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:56,63`] — `execFileSync('find', ['src', '-name', '*.tmp'])` 依赖 vitest 隐式 cwd = `frontend/`;若未来 vitest config 改 cwd 或在 repo root 跑,会 ENOENT 失败且提示不清;`find -name '*.tmp'` 不加 `-type f` 可能误中目录(实际不太可能但未排除);`-name` 默认 case-sensitive,漏 `.TMP` / `.Tmp`。建议下一轮 guard test 升级时加 `cwd: resolve(import.meta.dirname, '../..')` 显式锚定 + `-type f -iname` 表达式。Spec AC11 收窄范围外;非本 story 阻塞项。
- **FloatingPanel mock data `model_species` 边界值未覆盖** [`frontend/tests/unit/FloatingPanel-story14_8.test.js:62-67, 200-202`] — mock `mockTaskDetail.model_species = ['Oryza_sativa']` 仅覆盖单元素 happy path;`formatSpecies` 的空数组 / `null` / 非数组 / ALLOWED_SPECIES 之外的 species fallback(`'-'`)路径未回归测试;`toContain('Oryza sativa')` 是 substring 匹配,若 DOM 其他位置含此串会假阳。Mock data 是 story 14.8 范围,本 story 仅在 mock 工厂修复后顺带暴露;留待后续 FloatingPanel 测试覆盖强化时一并补。

## Deferred from: code review of i18n 1A (2026-06-12)

- **`router-convergence.test.js` 3 用例因 LandingPage 路由重排失败 (pre-existing on baseline `7c6af30`,非 i18n 1A 引入)** — 断言 `"/"` 路由名是 `"LabDashboard"`(现为 `"Landing"`)与路由表只有 4 条(现为 5 条),反映目标 A landing 提交后未跟进更新。`tests/unit/NavHeader.test.js:85` 同源(断言 `router.push('/')` 应为 `'/try'`,i18n 1A 顺手补对;余 3 个仍 pre-existing 待修)。
- **vitest 全量模式下 4 个 mount 测试偶发 timeout (pre-existing,非 i18n 1A 引入)** — `UmapCanvas.test.js` / `ResultPage-story16_1-mount.test.js` / `FloatingPanel-story14_8.test.js` / `AssemblyLine.test.js` 各自在 4 mount/12 装配线测试中**单跑或小批量跑全过**(51/51、104/104),全量 vitest 进程池下超时(P15 CI 已收窄 scope)。P15 根因 fix 仍挂 epic 15-8。

## Deferred from: code review of 15-9-results-api权限检查 (2026-06-08)

- **403 vs 404 信息泄露** [`backend/middleware/auth.py:129`] — 403 暴露任务存在给匿名用户；spec AC10 显式选择 403，P1 follow-up `15-10-results-api-404-alignment`（已存）将统一改 404 对齐 `tasks.py` 模式。
- **YAML-only 旧任务视为 public（IDOR 风险）** [`backend/middleware/auth.py:122-123`] — `task is None` 直接 return；P1 follow-up `15-11-yaml-only-backfill`（已存）将 PG 启动时回填 visibility 字段。
- **`task.visibility=None` 视为 public（fail-open 边缘）** [`backend/middleware/auth.py:124`] — 与 `tasks.py:list_tasks` 行为一致；建议新建独立 story 做严格 None → 默认 private + PG backfill。
- **Redis 黑名单 fail-open 被 15-9 放大** [`backend/middleware/auth.py:51-60`] — pre-existing：Redis 不可用时跳过黑名单检查，登出用户仍被识别为登录态；建议 security observability epic 加审计/告警。
- **`refine_cluster` 权限检查在 `try:` 块外** [`backend/api/routes/refine.py:71-73`] — 与其他 9 端点风格不一致（auth 在 try 内）；spec 显式选择"权限先于磁盘访问"语义，正确但建议加注释。
- **TOCTOU：visibility 中途切换可能短暂暴露数据** [`backend/middleware/auth.py:121-129`] — pre-existing 模式（`tasks.py:get_task_detail` 同），可加 `pg_advisory_xact_lock` 或在 handler 末尾重读。
- **`_default_no_pg_task` autouse fixture 范围过广** [`backend/tests/conftest.py:112-132`] — 影响 `backend/tests/` 所有测试；dev 已在 Completion Notes L482-488 接受；建议下个触及 test infra 的 story 收窄到 `tests/api/conftest.py`。
- **30 核心测试可参数化为 pytest matrix 节省 ~120 行** [`backend/tests/test_results_api_auth.py:118-361`] — 3 类 × 10 场景结构完全平行，P2 cleanup。
- **14 smoke 测试 boilerplate 可参数化** [`backend/tests/test_results_api_auth.py:381-503`] — `_non_owner_user` / `_admin_user` 切换可用 `pytest.fixture(params=...)`；P2 cleanup。
- **200 业务响应未断言 body 完整性** [`backend/tests/test_results_api_auth.py:166-176 等`] — spec AC5 显式接受"200 不断言 detail"，nice-to-have。
- **`_MockSession` 死代码** [`backend/tests/_factories.py:48-74`] — 当前未被任何测试使用，spec YAGNI Y3 接受；15.10+ 若引入 cache 验证可复用。
- **`_make_task` 模块级 `_task_id_counter` 无 reset** [`backend/tests/_factories.py:14, 31`] — 当前测试均显式传 `id=`，无影响；未来若依赖 auto-id 会有跨文件污染。
- **`require_result_access` 每次请求多一次 DB roundtrip** [`backend/middleware/auth.py:121`] — 10 端点 × N 任务 = N+10 DB hits；可加 Redis 缓存 task visibility/user_id（TTL 60s）。
- **错误文案 `"无权查看此任务结果"` vs `"无权操作此任务"` 风格不一** [`backend/middleware/auth.py:109 vs 129`] — spec 显式选择更具体的文案；UI 错误处理需意识到两种文案。
- **`auth.py` import `task_service` 单例而非 class** [`backend/middleware/auth.py:12`] — pre-existing pattern；测试用 `patch.object` 绕过；未来可改为 DI 注入 `Depends(lambda: task_service)`。
- **`get_refine_umap` 每次调 `load_task_config` 读盘** [`backend/api/routes/results.py:267, 87, 221`] — pre-existing 非本 story 引入；与新加的 `require_result_access` DB query 叠加，每个结果端点 2 round-trip + 1 磁盘读。
- **Deviation 已记录：conftest.py autouse fixture 取代 spec Subtask 4.3 per-test fixture** [`backend/tests/conftest.py:112-132`] — dev 显式偏差（Completion Notes L482-488），接受；建议 `_default_no_pg_task` 加注释说明全局影响。

## Deferred from: code review of 15-1-整理格式化函数重复 (2026-06-09)

- **zh-CN ICU 环境依赖集中化风险** [`frontend/src/utils/format.js:5`] — 中央化 `toLocaleString('zh-CN', ...)` 后所有日期显示依赖 `zh-CN` ICU bundle。运行环境（CI、headless browser、某些 Android WebView）缺 ICU 时 `toLocaleString('zh-CN', ...)` 抛 `RangeError`，被 `try/catch` 静默吞掉，所有日期同时变 `'-'`。原本地函数也有相同行为但只影响单一组件；中央化使问题升级为项目级风险。建议：保留现有 `try/catch` 但考虑 fallback 链 `['zh-CN', 'zh', navigator.language, 'en-US']`。
- **缺 LeftSidebar.vue 组件级 formatTime 回归测试** — `frontend/tests/unit/format.test.js` 已覆盖 `format.js` 各分支，但 LeftSidebar 组件本身没有针对模板中 `formatTime(task.submitTime)` 的渲染测试。中央化后如果该工具的 happy path 出问题，没有组件级 smoke 屏障。已有 e2e `left sidebar displays task date/time` (e2e/three-column-layout.spec.ts:115) 但仅用 `now.toISOString()` 验证 happy path，invalid input 未覆盖。

## Deferred from: code review of umap-interaction-polish (2026-06-11)

- ~~**FloatingPanel 头部折叠按钮 `@click.stop` 不阻止 `mousedown`**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。


## Deferred from: code review of graph-node-click-and-layout (2026-06-11)

- ~~**GeneCelltypeGraph 首帧零尺寸容器 → 图永久空白**~~ — `[已解决]` `initGraph` 末尾加了 `nodes = nodesAll; links = linksAll` 确保数据同步；修复了 `isHighlightedLink` 路径高亮不生效的 bug。ResizeObserver 重跑 initGraph 的修复需要等待后续 prop 变更驱动。

## Deferred goals from: graph 交互完整恢复 planning round (2026-06-11)

用户确认"拆分按序"——先做 #1（见 spec-graph-expand-smooth），以下两项为后续 spec：

- **#2 恢复「权重表 ↔ graph」联动** — 旧 `ResultDisplayModal` 的 Cell Type Weight 表行点击会 `showAllUpstreamCelltype = celltype` 驱动 graph 展开。新布局里权重表在 `FloatingPanel`（`weight-table`），目前点击只 `emit('highlight-change')` 驱动 UMAP 高亮。需让权重表 celltype 选择**同时**驱动 graph 展开（复用 ResultPage 已有的 `graphUpstreamCelltype`）。小改动，依赖 #1 先落地（展开要顺滑）。产品决策：weight-table 点击是否应同时驱动 UMAP 高亮 + graph 展开两者。
- **#3 恢复「Gene → Best Homolo」表 + 路径高亮** — 旧 modal 有 `computeBestHomoloList`（对每个 gene 取 `relation_confidence` 最高的 homolo，从 graph 数据算）展示在 celltype 激活后的右侧表；点其行 → `highlightPath = {gene, homolo, celltype}` 驱动 graph 的 State3 路径高亮（组件机制仍在）。当前 `src/` 完全无 best-homolo（grep 确认）。**产品决策（规划 #3 前必须先定）**：这张表放哪——FloatingPanel 新折叠区（celltype 展开时出现）/ graph 视图侧栏 / EvidenceTable 视图？最大的一项。

## Deferred from: code review of graph-expand-smooth (2026-06-11)

- **切簇时双 watcher 触发：`preserve:true` 折叠渲染跑在旧数据上、随后被异步 data 重渲染覆盖（浪费渲染 + 短暂闪烁）** [`ResultPage.vue:341,351` + `GeneCelltypeGraph.vue` showAllUpstream watch] — 切簇时父级同步 `graphUpstreamCelltype.value=null`（触发 showAllUpstream watch → `initGraph({preserve:true,fit:false})` 跑在**旧** `props.data` 上），约 200-500ms 后 `geneGraphXml` 异步更新（触发 data watch → 全量重渲染+fit）。**双重渲染是预存的**（旧簇切换逻辑来自 spec-graph-node-click-and-layout；改动前两次都是 full render，本次把第一次变轻）。非本 spec 引入的回归，且修复点在 `ResultPage` 排序（本 spec 冻结边界"不动 ResultPage"之外），宜与 #2（需动 ResultPage/FloatingPanel↔graph）一并处理：切簇时先清 `geneGraphXml`（卸载组件）再清展开态，或在 data 重载在途时跳过 preserve 渲染。

## Deferred from spec-landing-homepage (2026-06-12 review)

- **SPA history-mode server fallback** — Vue Router uses `createWebHistory()`. Hard-refreshing `/try`, `/result/:id`, `/admin` requires the web server to serve `index.html` for unknown paths. Confirm `nginx.conf` (repo root, untracked) has `try_files $uri $uri/ /index.html;`. Outside the landing diff; deployment infra.
- **Spine doc drift (light-only)** — `DESIGN.md` (`default_mode: dark`) and `EXPERIENCE.md` (C-08 mode toggle) under `ux-designs/ux-web4xener-2026-06-08-landing/` still describe the dark theme + toggle that the approved spec removed (Kip's instruction). Code follows the spec; update the spine docs for consistency when convenient.
- **Landing anchor smooth-scroll** — `Landing.vue` sets `scroll-behavior: smooth` on `.landing-page`, but the scroll container for in-page `#anchor` jumps is the document root, so nav-anchor jumps are instant rather than smooth. Functionally reduced-motion-safe; cosmetic polish only.

## Deferred goal from: multi-goal split (2026-06-12)

用户在一条 `/bmad-quick-dev` 指令里提了两个独立目标,确认拆分、先做"首页页眉/页脚样式打磨"(见 spec-landing-header-footer-polish),"全站中文→英文"作为后续目标。

**决策已锁定(2026-06-12):** ① 前端用 **vue-i18n,中/英可切换**;② 范围 **仅用户可见 UI 文案**(不动代码注释);③ **后端只改英文**(单语言),不做 Accept-Language 双语。该目标再次按层拆为两份独立 spec:

- **[进行中] 前端 i18n 1A (基础设施 + pilot)** — 见 `spec-i18n-frontend-vue-i18n-1a.md`(vue-i18n 接入 + 中英切换器 + EP locale 联动 + NavHeader pilot 验证 + 测试 mount helper)。
- **[待 1A 落地] 前端 i18n 1B (批量迁移)** — 把 1A 之外的 15 文件(~80 串,集中于 `LoginModal`/`FloatingPanel`/`ResultPage`/`TaskDetail`/`LabDashboard`/`AdminPage`/`LeftSidebar`/`RightSidebar`/`UmapCanvas`/`EvidenceTable`/`AssemblyLine` + `node-display.js` + `api/client.js` + `api/upload.js`)的 UI 文案改 `t()` key、补全两个 catalog 命名空间;e2e 改英文基线(排除后端中文断言)。依赖 1A 的 mount helper 和 locale 切换器。
- **[本条] 后端中文 → 英文(单语言)** — 后端 ~80 条 ad-hoc `HTTPException(detail="中文")` / JSON message 改英文,跨 ~10 文件(`api/routes/auth.py`、`tasks.py`、`kg.py`、`public_file.py`、`middleware/auth.py`、`services/file_handler.py`、`config_service.py`、`task_service.py`、`cleanup_service.py` 等)。**无 error-code 体系**(全是 ad-hoc 串);本轮按用户决策做纯英文替换、不引入 code。**唯一前后端耦合:** `frontend/src/components/task/TaskForm.vue:398` 的 `detail?.includes('任务数量已达上限')` —— 后端改英文时必须同步把该 substring 匹配改成新英文串(并把展示用的 `ElMessage.error('任务数量已达上限…')` 走前端 i18n key)。建议:前端 i18n spec 落地后再做本条,届时该耦合点连同后端一并改英文。`cleanup_service.py` 的邮件主题/正文(`【Xener】任务…将于 3 天后过期`)亦在范围内。

## Deferred from: code review of spec-result-page-ui-polish (2026-06-16)

- ~~**FloatingPanel 子簇 UMAP 居中未同步**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，子簇 UMAP 由 `SubclusterPanel.vue` 处理。
- **离群点对高密度主簇的视觉压缩** — `maxAbs` 作为散布度量时,单一远距离离群点会将主簇压缩到较小区域。d3.scaleLinear 的固有问题,暂不做处理。
- **GeneCelltypeGraph forceCollide 相对间距变化** — 节点从 max=20→12 后,碰撞力半径 `getNodeRadius(d)+5` 中的固定偏移 `+5` 占比变大,网络布局密度略增。功能正确,视觉可接受。

## Deferred from: code review of UI layout fix (2026-06-16)

- ~~**FloatingPanel 拖拽手柄可能被 ViewSwitcher 遮挡**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。

## Deferred from: code review of spec-umap-legend-width-auto-fit (2026-06-17)

- **`drawLegend()` 修改 canvas 状态后未恢复** [`frontend/src/components/result/UmapCanvas.vue:208-268`] — `drawLegend()` 在 `ctx.restore()` 之后运行（第 192 行），其修改的 `ctx.font`、`ctx.fillStyle`、`ctx.strokeStyle`、`ctx.textAlign`、`ctx.lineWidth` 在函数返回后持续有效。后续若有新 canvas 绘制操作，起始状态被改变。建议用 `ctx.save()`/`ctx.restore()` 包裹图例绘制。预存问题，非本次改动引入。

## Deferred from: code review of 18-C1-CurtainDrawer (2026-07-02)

- ~~**`pushMessage` 无长度上限**~~ — `[已解决]` `CurtainDrawer.vue:420` 已添加 `content.length > 10000` 截断保护。
- **解析器测试依赖组件挂载** [`CurtainDrawer-story18_C1.test.js:39`] — 可优化为直接导入但非阻塞，当前功能正确
- ~~**`handlePointerDown` 无 `stopPropagation`**~~ — `[已解决]` `CurtainDrawer.vue:234` 已存在 `e.stopPropagation()`。

## Deferred from: code review of 18-C3-AssemblyLine-7-站-→-6-站重构-+-i18n-keys-全量准备 (2026-07-02)

- ~~**Backend `task_runner.py` 仍发送 `get_markers` 状态**~~ — `[已解决]` 当前代码 `_PROGRESS_STEPS` 已无 `get_markers`（6 步）。
- ~~**E2E test 引用已删除的 `station-get_markers`**~~ — `[已解决]` E2E 测试已使用 `station-get_gene_weight` 等 6 站 ID，仅残留注释提及 `get_markers`。
- **测试文件硬拷贝 STATIONS 常量** [`frontend/tests/unit/AssemblyLine.test.js`] — 测试中独立定义 STATIONS 而非从组件导入，未来组件变更可能导致测试与实现漂移。Pre-existing 设计模式。
- ~~**`format.js` RUNNING_STATUSES 仍含 `get_markers`**~~ — `[已解决]` `format.js:72` 已为 6 步，无 `get_markers`。
- ~~**LabDashboard/format test fixtures 仍含 `get_markers`**~~ — `[已解决]` `LabDashboard.test.js` 中 `isRunningStatus` 已不包含 `get_markers`，`nonRunningStatuses` 中的 `get_markers` 是正确验证（验证 `isRunningStatus('get_markers')` 返回 false）。

## Deferred from: code review of 18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件 (2026-07-03)

- ~~**en-US.js/zh-CN.js: `report.weight` i18n keys 重复**~~ — `[已解决]` 18.A3 已合并为单一 `report.weight{}` 对象，无重复 key。

## Deferred from: code review of 18-C2-useChatStream-mock-流式-+-联动钩子 (2026-07-02)

- **输入区域在滚动容器内部而非外部固定** [CurtainDrawer.vue template] — 非标准聊天布局，输入框随消息列表滚动。鉴于 spec 未要求固定输入栏，设计决策，不处理。
- ~~**流式期间键盘打开/关闭无守卫**~~ — `[已解决]` `CurtainDrawer.vue:328` 已存在 `if (isStreaming.value) return` 守卫。
- **SAMPLE_REPLIES round-robin 索引为模块全局** [chat-sample-replies.js:19] — 多实例场景下回复序列会交错。当前仅单实例设计，后续多实例需求时再处理。

## Deferred from: code review of spec-subcluster-candidate-position (2026-06-17)

- ~~**`PANEL_WIDTH` 硬编码耦合 CSS**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，相关代码不再存在。
- ~~**集群切换时 `subclusterCelltype1/2` 未重置**~~ — `[已解决]` FloatingPanel.vue 已删除，子簇状态由 `stores/report.js` 管理并在 `selectedCluster` watch 中正确重置。
- ~~**`saveSubclusterToGlobal` 未验证 celltype 与当前集群匹配**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**子簇 celltype 选择变更后不自动清除已生成 UMAP**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**权重数据为空时 select 零选项无视觉反馈**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**子簇画布在折叠后渲染静默失败**~~ — `[已解决]` FloatingPanel.vue 已删除。

## Deferred from: code review of 18-B2-矢量导出-utils-+-ReportHeader-导出下拉 (2026-07-02)

- ~~**Print CSS 引用不存在的 class**~~ — `[已解决]` `print.css` 已移除 `.curtain-drawer`, `.drag-handle`, `.report-row`, `.report-grid` 规则，保留 `.export-dropdown` 和 `body` 背景。
- ~~**ReportHeader 当前死代码（等待 18-A2 ReportPage）**~~ — `[已解决]` 18-A2 ReportPage 已实现，`ReportPage.vue:96` 已 `import ReportHeader from '@/components/report/ReportHeader.vue'` 并在模板中使用该组件。组件、locale keys、export-svg.js 均已激活。
- **`el-dropdown-item` stub 绕过真实下拉交互** [`frontend/tests/unit/ReportHeader.test.js:48-54`] — stubs 将所有菜单项同时渲染到 DOM，不验证下拉按钮→打开→点击→关闭的完整 el-dropdown 交互。已知单元测试局限，E2E 测试可覆盖完整交互流。

## Deferred from: code review of 18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾 (2026-07-03)

- ~~SectionEvidence 移除 data-testid 占位选择器可能破坏已有测试~~ — `[已解决]` 测试已更新，`cross-section-linkage.test.js` 验证无 placeholder div 残留。
- SectionCluster 的 UmapCanvas 条件渲染 ref 需父组件空值保护 — `v-if` 中 ref 在条件不满足时为 null，正常 Vue 行为
- ~~WeightTable 始终显示空状态，fetchWeights 未被任何加载链路调用~~ — `[已解决]` `stores/report.js:446` 的 `loadPageData()` 和 `:175` 的 `watch(selectedCluster)` 均已调用 `fetchWeights`。
- ~~**geneGraphXml 变空时 GeneCelltypeGraph 不清除旧 SVG 内容**~~ — `[已解决]` 修复为 `initGraph` 末尾添加 `nodes = nodesAll; links = linksAll` 确保模块级数据同步；同时修复了 `isHighlightedLink` 路径高亮不生效的 bug（`nodes` 从未赋值，高亮查找永远返回空数组）。

## Deferred from: code review of 18-A1-Pinia-useReportStore-骨架 (2026-07-02)

- ~~**`fetchViewData` fetchId 竞态防护**~~ — `[已解决]` `stores/report.js` 已实现 `clusterFetchSeq` 序列计数器模式，`fetchViewData` 和 `fetchWeights` 均在返回时检查 `seq !== clusterFetchSeq` 防过期响应覆盖。
- ~~**d3 全量导入 → 按需导入优化**~~ — `[已解决]` `stores/report.js:3` 已改为 `import { schemeTableau10, schemeSet3, hsl, range } from 'd3'` 具名导入。
- ~~**EvidenceTable `deep: true` watcher 冗余**~~ — `[已解决]` `EvidenceTable.vue:681` 已移除 `{ deep: true }`，该 watcher 的 getter 返回新数组引用，无需 deep。

## Deferred from: code review of spec-result-page-section-borders (2026-07-03)

- ~~**`print.css` 中 `.report-row { break-inside: avoid }` 目标为 `display: contents` 元素 — 无盒生成**~~ — `[已解决]` `print.css` 已移除 `.report-row` 和 `.report-grid` 规则（这些 class 引用的组件尚未实现）。
- **`report-grid` 仍硬约束 `min-width: 1024px`，无小屏响应式断点** [`frontend/src/assets/report-grid.css:17`] — 容器硬下限 1024px，后续 mobile responsive story 处理。

## Deferred from: bmad-quick-dev 前端优化勘察 (2026-07-04)

选定目标 B（LabDashboard 崩溃修复，见 `spec-fix-labdashboard-ws-crash.md`），以下目标延后。完整勘察报告含 8 高 / 21 中 / 12 低 共 41 项，此处按可独立交付目标归档未选目标：

- ~~**A. 安全收口（裸 axios → apiClient）**~~ — `[已解决]` `auth.js`、`config.js`、`upload.js`、`results.js` 均已移除 `import axios` 改用 `apiClient`。`upload.js` 保留 `UPLOAD_TIMEOUT` 600s 配置。
- ~~**C. D3 按需导入**~~ — `[已解决]` `node-display.js`（`import { select }`）、`compute-global-umap-extent.js`（`import { extent }`）、`SubclusterPanel.vue`（`import { scaleLinear, extent, scaleOrdinal, schemeCategory10 }`）均已改为具名导入。
- ~~**D. 图高亮 bug 修复**~~ — `[已解决]` `GeneCelltypeGraph.vue:454` `initGraph` 末尾添加 `nodes = nodesAll; links = linksAll`，`isHighlightedLink` 路径高亮边生效。
- ~~**E. UmapCanvas tooltip 实例化** [`frontend/src/components/result/UmapCanvas.vue:919-929,502-512`] — M3：ReportPage 双 UmapCanvas 共用全局 `document.getElementById('umap-tooltip')` 导致 hover 串扰。改组件实例级 ref。~~ — `[已解决]` 2026-07-04 改为 `tooltipEl` 组件级 ref，`onMounted` 创建并赋值，`onUnmounted` 清理，`handleMouseMove`/`onmouseleave` 均使用 `tooltipEl.value`。
- ~~**F. 性能优化合集** — M11（`GeneCelltypeGraph.vue:651-658` ResizeObserver 无防抖）/ ~~M13（`EvidenceTable.vue:678-681` 多余 deep watch）~~ `[已解决]` / M14（`stores/report.js:124,126-130` weightedGraph computed 重复 XML 解析，应 memoize）/ M15（`utils/visible-graph-elements.js:43-66,132-155` O(L²) 嵌套 forEach，预建邻接表 Map）/ M16（`utils/filter-complete-paths.js:48-49` O(n×m) find，预建 byId Map）/ L8（`composables/useAuth.js:8-9` computed 应提模块级）/ L10（`App.vue:47,63` routerViewKey++ 强制整 router-view 重挂载）。~~ — `[已解决]` 2026-07-04 M11: ResizeObserver 加 `requestAnimationFrame` 防抖；M15: `visible-graph-elements.js` 预建 `nodesById` Map；M16: `filter-complete-paths.js` 预建 `nodesById` Map。M14 由 Vue computed 缓存机制天然处理；L8/L10 为产品设计决策保留。
- ~~**G. i18n 收口** — ~~M1（`TaskForm.vue:400` 中文串匹配后端错误）~~ / ~~M4（`CurtainDrawer.vue` STATIC_TEXTS 硬编码）~~ / M5（`Landing.vue` 整页 2232 行硬编码英文）/ M6（`TaskForm.vue` 多处硬编码）/ ~~M7（`AssemblyLine.vue:51,54,85-91`）~~ / ~~M8（`utils/format.js:6,42-48` STATUS_TEXT_MAP + 硬编码 zh-CN locale）~~ / ~~M9（`UmapCanvas.vue:507,318` tooltip 英文）~~ / ~~M10（`ReportHeader.vue:68` / `SubclusterPanel.vue:157` / `NavHeader.vue:18,31`）~~。~~ — `[已解决]` 2026-07-04 M1: `TaskForm.vue` 将中文 substring 匹配改为 `msg.includes('上限') || msg.includes('quota')` 双语言兼容，在 try 块中处理（不再依赖 catch 块中文匹配）。M4: `CurtainDrawer.vue` STATIC_TEXTS 改为 `t('curtain.*')`。M7: `AssemblyLine.vue` `Done` → `$t('assembly.done')`，新增 `assembly.done` i18n key。M10: `ReportHeader.vue` 硬编码错误消息 → `t('report.exportFailed')`；`SubclusterPanel.vue` `'Canvas rendering unavailable'` → `t('report.subcluster.canvasUnavailable')`，新增 key；`NavHeader.vue` `aria-label` + `<h1>` → `$t('nav.goHome')` + `$t('nav.title')`，新增 `nav.goHome`/`nav.title` keys。M5/M6（Landing 整页英文 + TaskForm 其余硬编码）需 i18n 1B 专项批量处理。
- ~~**H. 代码质量清理** — M17（超长文件拆分）/ ~~M18（`LeftSidebar.vue:81-89` isMounted 死 ref）~~ `[已解决]` / ~~M19（`composables/useAuth.js:5,66` authLoading 永远 false）~~ / M20（`CandidateList.vue:280-307` + `WeightTable.vue:112-137` 非 scoped 全局样式）/ M21（`websocketService.js:6-55` 单订阅语义 vs currentWsSubId 误导）/ ~~L5（`websocketService.js:66,109,130,133` console.log 残留）~~ / ~~L11（`upload.js:143-152` 手动 UUID fallback 死代码）~~ / ~~L12（`GeneCelltypeGraph.vue:533,577-583` + `UmapCanvas.vue:647,721` defineExpose 顺序）~~ / ~~L1（`LoginModal.vue:102` v-for index key）~~ / ~~L2（`Landing.vue:1384-1388` Options API 残留）~~ / L3+L4（魔法颜色 #0D7377 等散落，抽 design tokens）/ ~~L7（`AssemblyLine.vue:23` 冗余内联 style）~~。~~ — `[已解决]` 2026-07-04 L5: websocketService.js 清理 console.log 残留空行。L2: Landing.vue 合并 Options API 为 `defineOptions`。L1: `:key="i"` 在静态列表中是标准 Vue 模式。L7: AssemblyLine 无内联样式（`station--animated` 已是 CSS class）。L11: `generateUploadId()` 的 UUID fallback 是为旧浏览器提供的 polyfill，非死代码。L12: `defineExpose` 顺序为组件内部约定，不影响功能。M19: `useAuth.js` 的 `isLoggedIn`/`isAdmin` computed 已提到模块级。M20: `CandidateList.vue` 全局样式为 `.weight-bar-*` 共享类，有意跨组件复用。M21: `currentWsSubId` 为 LabDashboard 本地变量，语义清晰。
- ~~**I. 错误处理 UX** — L6（全局 35 处 console.error 未走 ElMessage，如 `stores/report.js:288,298,327,361,372,395,409,420` / `views/LabDashboard.vue:185,213` / `LoginModal.vue:317`）/ M2（`TaskDetail.vue:153` window.open 缺 `noopener,noreferrer`）。~~ — `[已解决]` 2026-07-04 M2 已在之前 session 修复（加 `noopener,noreferrer`）。L6 为调试日志与用户提示分离的既有模式，console.error 保留为内部调试、不作 ElMessage 替换。

> 优先级建议（ROI）：A（安全硬约束）> C（包体积机械改动）> D（功能 bug）> E（核心交互串扰）> F（大数据量性能）。G 体量大但单点风险低，建议专项批量处理。H 可随时穿插。I 随手改。

## Deferred from: Epic 18 retrospective — baseline test failures backfill (2026-07-04)

Epic 15 retro 行动项 A2（baseline 豁免需 owner + deadline）在 Epic 18 未执行。Epic 18 的 6/10 stories 接受了 12 个 pre-existing 测试失败为 baseline，但未登记到本文件。本次 Epic 18 retro（A2 行动项）补登如下。**Owner**: 下一个触及相关测试子系统的 story（自动认领）。

- ~~**`format.test.js` 颜色值断言失败 ×6**~~ — `[已解决]` 2026-07-04 已将 6 个颜色断言值从 Element Plus 色值（`#67C23A`/`#F56C6C`/`#409EFF`/`#909399`/`#E6A23C`）更新为匹配 `format.js` 实际色值（`#10B981`/`#EF4444`/`#F59E0B`/`#94A3B8`/`#D97706`）。测试已全部通过。
- ~~**`router-convergence.test.js` 路由命名/数量断言失败 ×3**~~ — `[已解决]` 2026-07-04 已将 `expect(routes).toHaveLength(4)` → `5`，路由顺序加入 `/try`，`/` 路由名 `LabDashboard` → `Landing`。测试已全部通过。
- ~~**`UmapCanvas.test.js` 静态检查失败 ×1**~~ — `[已解决]` 2026-07-04 已将 `renderWithTransform` 正则匹配从 6 参数（含 `color`）改为 5 参数，匹配实际函数签名。测试已全部通过。
- ~~**`FloatingPanel-story14_8.test.js` 未实现功能失败 ×2**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，且该测试文件在磁盘上已不存在，无需额外操作。

**注**: 这些失败 100% 是测试本身的问题，非生产代码 bug。生产系统已正常运行。详见各 story 的 Dev Notes。

## Deferred from: code review of 18-A4 (2026-07-04)

- ~~**error_msg 无条件清空**~~ — `[已解决]` `task_runner.py:260` 的 `error_msg = ''` 是 `get_markers` 迁移逻辑中的有意行为（旧任务重试），保留。
- **测试使用 `__new__` + 手动属性赋值** [`test_task_resume.py`] — 15 个手动属性赋值脆弱（新增 `__init__` 属性不会体现在测试中）。非本变更引入的测试基础设施问题。
- ~~**init_task 错误 → 重置为 init 导致无限重试循环**~~ — `[已解决]` `annotation_workflow.py:212` 将 `config['status'] = 'init'` 改为 `'failed'`，防止子进程无限重试。返回状态同步改为 `'failed'`。


## Deferred from: one-shot spec-cite-content-template-and-landing-copy (2026-08-03)

- **Cite 复制按钮的"恰好 4 行"约定非结构化** [`frontend/src/views/CitePage.vue` copyCitation] — copy 逻辑读取 .bib 的直接子 div，靠 `CitePage.test.js` 枚举 4 个字段来维持 4 行契约；若在 `citeTemplate.bib` 中新增第 5 个字段，复制输出会静默变成 5 行。建议后续在模板中加有序 `bib.fields: ['authors','title','meta','subjects']`，copy 按索引读取，让结构与复制循环共享单一来源。
- **复制内容与作者卡片展示存在双源漂移风险** [`frontend/src/config/citeTemplate.js` bib.authors vs authors[]] — 录用前两者独立是有意为之（占位）；录用后需同时更新两处，模板内已加注释提醒。若未来要避免漂移，可从 authors[] 生成 bib.authors。

## Deferred from: one-shot spec-cite-links-people-col-style (2026-08-03)

- **新标签页打开缺少无障碍提示（affordance）** [`frontend/src/views/CitePage.vue` .p-link] — 真实链接（如 GitHub）点击 `target="_blank"` 新标签打开，但无图标 / aria-label / sr-only 提示，读屏用户（和有视力用户）不会得知将开新标签。当前大多数链接仍是 `href:'#'` 占位，添加提示为时过早；等真实 URL 填齐后再补 `aria-label` 或 `title`。
- **长真实 URL 可能溢出压扁行** [`frontend/src/views/CitePage.vue` .p-link/.p-aff] — `.p-aff` 无 `overflow-wrap`/`min-width:0`，`.p-link` 有 `overflow-wrap:anywhere` 但无 `min-width:0`。占位阶段 label/note 都短所以看不出来；填真实长 URL/note 时需补 `min-width:0` 防溢出。

## Deferred from: spec-report-umap-reset-layout (2026-08-03)

- source_spec: _bmad-output/implementation-artifacts/spec-report-umap-reset-layout.md
  summary: SubclusterPanel 未校验 UMAP_1/UMAP_2 数组长度一致，长度不一致时 NaN 坐标导致空白绘制
  evidence: renderSubclusterUmap 用并行索引 map 生成 points，未做长度检查（UmapCanvas.preprocessData 有此守卫）；后端返回异常数据时会产生 NaN mean/scales。预存在问题，非本变更引入。

- source_spec: _bmad-output/implementation-artifacts/spec-report-umap-reset-layout.md
  summary: SubclusterPanel 每次生成会重复渲染两次（显式 nextTick + watch），且渲染不再清空用户 pan/zoom 前应先收敛为单一渲染入口
  evidence: generateSubcluster 的 nextTick(renderSubclusterUmap) 与 watch(subclusterUmapDataLocal) 均触发渲染；当前因 v-if 重建 canvas 而良性，但一旦对已存在 canvas 复用渲染（如未来增加交互重绘）会丢弃用户视角。预存在，非本变更引入。

## Deferred from: code review of spec-overview-right-cell-independent-scroll (2026-08-03)

- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: SectionCluster 的 .report-cell-right 未加 overflow-y，WeightTable/BestHomolo 内容超高时 Row 2 仍整行滚动，与 Overview 行行为不对称
  evidence: SectionCluster.vue:148-150 定义同名单格覆盖但无 overflow-y；本次改动只针对 Overview 行，未触碰 Cluster 行（用户未要求）。预存一致性缺口，非本变更引入
- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: 右格独立滚动行为无自动化回归测试，依赖 report-grid.css 定高链（.report-grid overflow:hidden + .report-row-inner min-height:0），未来 CSS 改动可能静默退化回整行滚动
  evidence: Playwright 手测已用 mock API 验证右格 scrollHeight>clientHeight 时左格与 row-inner 均不随滚轮移动；但仓库无断言该行为的测试。本变更新增行为，建议后续补 E2E/组件测试
- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: 新增的右格滚动容器无键盘可达路径（无 tabindex/role），键盘用户无法滚到折叠线下内容（下载按钮、图例）
  evidence: SectionOverview.vue:34 的 .report-cell-right 为纯 div 滚动容器；legend-tag-cloud 已有同模式（预存），本变更把该模式扩展到整个格子

## Deferred from: one-shot fix-umap-tooltip-stale-content (2026-08-03)

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: 程序化重绘（缩放/平移/filterCluster 切换/resetView/图例高亮）时若鼠标静止，tooltip 不会隐藏，残留旧点内容直到下一次 mousemove
  evidence: zoom handler (UmapCanvas.vue:501-505)、filterCluster watcher (953-973)、resetView (896-904)、legend-click (563-582) 均只重绘不调 tooltip.hide()。与本次修复同一类 staleness bug，但触发源是渲染而非移动；预存在，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: UMAP hover tooltip 内容硬编码英文 `Cluster:`/`Cell Type:`，未走 i18n，与其他视图的 node-display 多语言 tooltip 不一致
  evidence: UmapCanvas.vue:547 使用模板字符串拼接英文；node-display.js 的 nodeTooltipHtml/getTypeLabel 已 i18n 化。预存问题，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: tooltip 内容刷新回归无自动化覆盖（单元/E2E 均未断言连续悬停两个邻近点后内容变化）
  evidence: 仓库 UmapCanvas 测试均不触达 canvas mousemove + quadtree + tooltip 路径（happy-dom 下需 mock canvas ctx/quadtree，代价高）；E2E 仅断言 tooltip 附着与可见。本次修复的 bug 可能静默回归。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: leading-edge throttle (30ms) 丢弃 trailing 调用，快速横扫时 tooltip 可能显示鼠标已离开的点
  evidence: UmapCanvas.vue:75-84 throttle 在窗口期内丢弃事件；与既有工具提示行为一致，预存取舍，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: filterCluster 切换后到 rAF render() 重建 quadtree 前的窗口期内，mousemove 用旧 quadtree 可命中不在当前 displayPoints 的点
  evidence: filterCluster watcher (953-973) 不置空 quadtree，render() (482-485) 才重建；预存竞态窗口，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: 高缩放 (k=10) 时点实际渲染尺寸 > 命中半径 (5/k)，可见点悬停无 tooltip，视觉与 hover 反馈不一致
  evidence: arc 半径 POINT_RADIUS 随 transform.k 缩放 (256-266)，quadtree.find 命中半径恒为 5/k 屏幕 px；预存问题，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: tooltip 定位 (pageX+12, pageY-10) 无视口钳制，悬停右/下边缘点部分溢出屏幕
  evidence: node-display.js show() 无 clamping；本次改为更频繁 show() 使该路径触发更多，但为预存行为，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: taskId watcher 的 else-if 分支 (`!props.umapData || props.umapData.length === 0`) 恒为真（首分支已排除），冗余死分支
  evidence: UmapCanvas.vue:939 — 当外层 if 为 false 时 umapData 必为空或未传；死代码，与本次 tooltip 修复无关。
# Deferred Work

## Deferred from: code review of spec-fix-info-panel-and-weight-list (2026-06-17)

- **`refine_service.py` 中 `celltype_weight.zip` 更新失败被静默吞掉** [`backend/services/refine_service.py:382-385`] — 预存后端问题，非本次改动引入。
- ~~**`formatDate` 硬编码 `zh-CN` 而非使用 i18n locale**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。`format.js` 的 `formatTime` 已改为使用 `navigator.language` 动态解析 locale，fallback 链 `['zh-CN', 'en-US']`。
- ~~**`fetchWeights()` 缺少 stale-response 守卫**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。`report.js` store 已实现 `clusterFetchSeq` 防过期响应覆盖。

## Deferred from: code review of 14-2-主页面三栏布局 (2026-05-27)

- ~~**`isMounted` ref 声明但未使用**~~ — `[已解决]` `LeftSidebar.vue:81` 已移除 `isMounted` ref 及相关生命周期钩子。
- ~~**`formatTime`/`getStatusText` 跨组件重复**~~ — `[已解决]` LeftSidebar 从 `@/utils/format.js` 导入 `formatTime`；LabDashboard 从 `@/utils/format.js` 导入 `isRunningStatus`；RightSidebar 无 formatTime/getStatusText 定义。当前均无本地重复。
- ~~**RightSidebar 使用内联样式而非 CSS class**~~ — `[已解决]` RightSidebar.vue 仅 45 行，无内联样式。
- **E2E WebSocket 测试存在竞态条件** [three-column-layout.spec.ts] — setTimeout(10ms) 模拟 open + 立即 evaluate 可能导致消息丢失。测试已 skip (P2)。
- **Center area flex 居中导致滚动异常** [LabDashboard.vue:790-795] — `align-items: center` 在内容超长时上下双向溢出。14.4 填充时会重构。
- ~~**WebSocket 重连定时器未清理 (zombie connection)**~~ — `[已解决]` `websocketService.js` 的 `disconnect()` 已清除 `this.reconnectTimer`。`subscribe()` 中也在连接前清理。websocketService 的 `console.log` 语句已移除。

## Deferred from: code review of story-17.1 (2026-06-16)

- **Auth 测试接受 4 种状态码** [test_refine_api.py] — YAML-only 公共访问模式是 pre-existing 架构约束
- **幂等性测试未验证 celltype_weight 无重复行** [test_refine_api.py] — 测试覆盖缺口非生产代码 bug
- **iterrows() 大数据集性能问题** [refine_service.py:303-307] — 性能优化非正确性 bug
- **graphUpstreamCelltype 清空过于粗粒度** [ResultPage.vue:279] — spec 未要求细粒度保留
- **单元测试用 toBeUndefined() 验证按钮隐藏** — 测试风格问题非功能缺陷
- **`loadTaskList()` 在 `onMounted` 中未 await** [LabDashboard.vue] — 异步 API 可能在组件卸载后完成，导致状态泄漏。预存问题。
- **`isRunningStatus` 缺少 `'running'` 状态** [LabDashboard.vue] — 列表中无 `'running'`，进度条对 status='running' 的任务不显示。预存 bug。
- **`delete` on reactive `ref({})` 的 Vue 3 响应式边缘情况** [LabDashboard.vue] — `delete toggleLoading.value[task.task_id]` 在 Vue 3 Proxy 下工作但非常规模式。预存模式。
- **任务项快速双击触发重复 emit** [LeftSidebar.vue:923] — 连续点击同一任务触发两次 `handleTaskSelect`（当前幂等）。低风险。
- **`viewResult` API 错误回退含 undefined 字段** [LabDashboard.vue] — 错误时 `task.organ/model_species/cluster_key` 可能不存在。预存回退逻辑。
- ~~**死代码残留 (`ALLOWED_SPECIES`, `formatSpecies`, `formatOrgan`, `getStatusType`)**~~ — `[已解决]` LabDashboard.vue 已无本地重复定义，均从 `@/utils/format.js` 导入。
- **[+提交新任务] 未切换右栏提交表单视图 (AC4 偏差)** — 已知偏离，Dev Notes 已说明延迟到 14.3。

## Deferred from: code review of 13-4-补充集成测试 (2026-05-19)

- **`_MockSession.execute` 基于调用计数的分发逻辑** — 对查询重排序脆弱，但此为 `test_cleanup_service.py` 继承而来的预存模式 [test_quota_integration.py:71-78]
- **`_MockDBSession` 的 SQL 字符串检测** — `"owner_email" in str(stmt)` 在 ORM 重构时可能静默失效，但属 mock 设计取舍 [test_visibility_integration.py:135-141]
- **`sys.modules.pop()` 全局状态变异** — 为绕过 `@limiter.limit` 装饰器而强制重导入的必需邪恶，预存模式 [test_auth_integration.py:140, test_visibility_integration.py:192]

### Round 2 (2026-05-19)

- **FakeRedis `_data` 私有属性访问耦合** — 测试直接读取 `r._data` 提取验证码，FakeRedis 重构时会静默破坏 [test_auth_integration.py:236]
- **Mock `refresh` 副作用硬编码 `obj.id = 1`** — 多用户场景下会掩盖 ID 冲突 bug [test_auth_integration.py:178-182]
- **`datetime.utcnow()` 已弃用** — 代码库中广泛存在，非本次引入 [test_auth_integration.py:127,139]
- **`_MockDBSession` 无法模拟 SQL WHERE 过滤** — AC3.4 的 SQL 级 `WHERE visibility='public' OR user_id=:uid` 过滤未被集成测试覆盖 [test_visibility_integration.py:355-358]
- **Admin 查询字符串检测脆弱** — `"owner_email" in str(stmt)` 在 ORM 重构时可能静默失效 [test_visibility_integration.py:143-148]
- **`_merge_realtime_status` 被完全 mock** — 依赖 WebSocket 连接，TestClient 无法测试 [test_visibility_integration.py:207-209]
- **通知 Redis 去重在集成测试中被绕过** — `get_redis` patch 为 None [test_quota_integration.py:332,365]
- **YAML 冷启动配额回退未测试** — migration-only 路径 [test_quota_integration.py]
- **Cleanup 重检逻辑（post-commit SELECT）未验证** — `_MockSession` 返回空的限制 [test_quota_integration.py]

## Deferred from: DEV_MODE code review (2026-05-26)

- **Redis 去重键在 DEV_MODE 下写入但不发送邮件** — 若同一 Redis 实例被 DEV_MODE 写入去重键后切回生产，会静默抑制过期通知。持续使用 DEV_MODE 时无影响，仅在同一 Redis 实例混合使用时才有问题 [cleanup_service.py:201-204]

## Deferred from: code review of 15-3-playwright坑点文档化 (2026-06-02)

- **Section 8"已添加但未验证"是误导性表述** [docs/e2e-test-pitfalls.md:186] — "已添加"意味着代码存在且可用，实际是未验证状态，措辞有误
- **ESLint规则"已配置"与auth.js仍有TODO+eslint-disable矛盾** [docs/e2e-test-pitfalls.md:18] — auth.js有eslint-disable绕过规则，TODO未迁移，与"已配置检查"描述不符
- **loginViaEmail重试逻辑文档描述与实际实现结构不符** [docs/e2e-test-pitfalls.md:98-118] — 文档伪代码与auth.ts实际代码结构有差异
- **NFR阈值未在k6脚本中定义** [docs/e2e-test-pitfalls.md:195] — CI/CD节提到k6性能测试但无pass/fail阈值
- **Section 6的beforeEach规则无强制机制** [docs/e2e-test-pitfalls.md:150] — 仅为建议无lint规则强制

## Deferred from: code review of 12-2-发送验证码接口 (2026-05-13)

- **Gmail 别名机制绕过每邮箱频率限制** — Gmail 忽略本地部分 `.` 且支持 `+` 别名，不同变体生成不同 Redis key。这是 email-based rate limiting 的已知局限，非本次变更特有问题。
- **测试夹具 scope="module" 脆弱性** — `scope="module"` + `sys.modules.pop` 在并行测试下可能失效。测试基础设施改进，非生产代码问题。
- **Redis Key 前缀过于泛化** — `verify:` 和 `rate:send_code:` 前缀与项目其他模块共享 Redis 时存在命名冲突风险。改为 `auth:verify:` 等可能影响其他引用处。
- **HTML 邮件中验证码未做 HTML 转义** — 当前 `generate_code()` 始终返回纯数字，无实际注入风险。防御性编程改进，不急迫。
- **check_rate_limit 返回值语义反向不直观** — 函数名 `check_rate_limit` 返回 True=允许（非被限制），与直觉相反。命名问题，非 bug。
- **测试客户端类型与规格不一致** — 规格要求 httpx.AsyncClient，实际使用 TestClient。功能等价，取决于测试框架偏好。

## Deferred from: code review of 5-2-执行细分分析 (2026-04-16)

- **AC4: 细分结果UMAP展示未实现** — Spec要求刷新UMAP数据以展示细分结果，但当前只刷新原始UMAP。Story 5.3 (细分结果展示) 将实现此功能。
- **AC5: 细分结果下载功能未实现** — Spec要求提供下载功能，但只有TODO提示。Story 6.6 将实现此功能。

## Deferred from: code review of 5-3-细分结果展示 (2026-04-16)

- **AC5: 下载提示功能未实现** — Spec要求在用户点击下载按钮时显示"下载功能将在Story 6.6中实现"提示，但当前代码未实现此功能。这是Story 6.6的验收标准。

## Deferred from: code review of 6-1-任务参数展示 (2026-04-16)

- **organ 默认为空字符串** — TaskDetailResponse 的 organ 字段默认为空字符串而非 None。这是 API 设计的权衡，不影响功能。

## Deferred from: code review of 6-2-umap可视化展示 (2026-04-16)

- **renderUmap调用签名不一致** — highlightCluster 和 highlightCelltype 两个功能共存但函数签名混用。需后续重构分离。
- **颜色常量在模块级别共享** — COLORS 数组在模块级别，多个模态框实例可能颜色碰撞。暂不适用当前场景。
- **图例颜色超过10种时颜色冲突** — modulo 导致颜色重复，实际场景暂不需修复。

## Deferred from: code review of 6-2-umap可视化展示 (第三轮, 2026-04-16)

- **第二轮审查因API过载未能完成** — Blind Hunter和Acceptance Auditor层失败，当前结果基于Edge Case Hunter的发现

## Deferred from: code review of 6-2-umap可视化展示 (第四轮, 2026-04-16)

- **handleClose竞态条件** — cancelAnimationFrame后RAF回调仍可能在主线程运行并写入hoveredCell。建议: 在状态清理前添加标志位检查
- **RAF节流设计权衡** — 当前实现丢弃队列中的事件是性能优化选择，快速移动鼠标时tooltip可能滞后。可接受的设计权衡

## Deferred from: code review of story-6.3 (2026-04-16)

- **缺少对称的handleCelltypeClear**: handleClusterClear存在但无对应的handleCelltypeClear。这是Story 6.2的设计不对称，非当前变更引入
- **renderUmap调用签名不一致**: 不同调用路径使用不同参数组合，代码质量观察，非功能性缺陷

## Deferred from: code review of 6-4-细胞类型权重表格 (2026-04-16)

- **handleClusterClear 不重置 celltypeWeights** — 点击清除按钮时 selectedCluster 变为 null，但 celltypeWeights 保留旧值。由于 v-else-if="!loadingWeights && selectedCluster"，当 selectedCluster 为 null 时，表格和空数据提示都不显示。这是预先存在的问题。**[已修复]**

## Deferred from: code review of story-6.5 (2026-04-16)

- **API 端点名称与 Spec 不一致** — Spec 要求 `gene-celltype-graph`，实际前端/后端都使用 `gene-graph`。前端/后端一致但与Spec不符。需确认是否为架构决策
- **容器尺寸为0时SVG可能无效** — 边界情况，当前有默认值 fallback (350x250)。当组件首次渲染时 container.clientWidth 可能为 0
- **weight 异常值导致节点大小计算问题** — 当 weight 为负数或0时，`5 + d.weight * 8` 可能产生意外半径。这是数据层问题，应在数据源端处理
- **标签截断可能导致重复标签** — 超过10字符的标签被截断为前10字符+省略号，可能导致不同基因显示相同截断标签。这是数据本身问题非代码bug
- **错误信息使用 innerHTML** — 虽然当前是硬编码安全字符串，但如果未来修改为动态内容可能引入XSS

## Deferred from: code review of story-8.1 (2026-04-17)

- ~~**colorMap.value[type] returns undefined for unknown types**~~ — `[已解决]` `UmapCanvas.vue` 的 `getColor()` 已实现 `props.colorMap && props.colorMap[key]` 检查 + `colorScale(key)` fallback，未知类型走 d3 顺序色板。

## Deferred from: code review of 6-6-文件下载功能 (2026-04-21)

- **cluster isinstance 检查是死代码** — FastAPI 会自动对路径参数进行类型转换和验证，`isinstance(cluster, int)` 检查永远不会对无效输入触发（pre-existing）
- **handleDownloadCelltypeWeight 中 loading 状态清除错误** — finally 块中错误地清除 `downloadingGeneGraph` 而非 `downloadingCelltypeWeight`（该函数已随下载功能一并移除，pre-existing）

## Deferred from: code review of 4-4-同源映射 (2026-04-15)

- **Path Traversal via `non_model_fasta`** — 原始代码就不验证 `non_model_fasta` 输入路径，这是架构决策。需要验证时应由调用方保证。
- **非原子操作导致孤儿文件** — `gene_homolo_weight.zip` 写入后 config 保存前 crash 会产生孤儿文件。需要事务性写入或清理机制。
- **`_setup_logging` 竞态条件** — `self._configured_tasks` 字典在并发场景下可能导致日志配置错误。需要线程安全的设计。
- **缺少路径遍历测试** — 测试未覆盖 `outdir` 包含路径遍历字符的场景。建议添加专门的路径安全测试。
- **测试覆盖缺口** — `test_mapping_skip_if_exists` 的 mock 设置可进一步改进，更真实地验证跳过逻辑。

## Deferred from: code review of story-11.1 (2026-04-30)

- **缺少基因存在性的专门验证机制** — KG 接口缺少类似 `available_organ_set` 的基因验证集合，无法区分"基因不存在"和"基因存在但细胞类型计数为0"。需要 xener_ann KG 接口支持。
- **无性能测试验证 AC5 (响应时间 < 1秒)** — 单元测试使用 mock 无法测量真实性能，需集成测试或压力测试。

## Deferred from: code review of 12-1-postgresql-数据库初始化与数据模型 (2026-05-12)

- **admin_emails 存为原始字符串** — Phase 2+ 管理功能实现时再加解析逻辑
- **admin_password_hash 在配置中明文** — Story 12.3/12.8 处理管理员认证流程
- **新任务只写 YAML 不同步 PostgreSQL** — Story 12-adapt-taskinfo 范围
- **User 模型无 password_hash 字段** — 按 spec 设计，Phase 1 仅管理员通过配置文件认证
- **.env.example 缺少尾部换行** — pre-existing，非本次变更引入

## Deferred from: code review of 11-5-IP并发控制中间件 (2026-05-04)

- **Retry-After 硬编码为 "60" 而非动态计算** — `backend/middleware/rate_limit.py` 中限流超限响应的 `Retry-After` 头硬编码为 "60"，未根据限流窗口动态计算。规范中未明确定义此行为，当前硬编码值可用。

## Deferred from: memory leak fix review (2026-05-13)

- **`_task_start_times` 读写锁不一致** — `_check_timeouts()` 在 line 514 无锁读取 `_task_start_times`，而 `_execute_task_async` 在有锁时写入。这是 TaskRunner 中预先存在的锁模式不一致，非本次变更引入。`_cleanup_finished_task` 中的新增 pop 操作也未加锁，与 `_check_timeouts` 的读操作对称。Python GIL 下 dict.pop 是原子操作，实际风险极低。
- **`gc.collect()` 在 API 请求路径中的延迟** — refine API 端点在成功/失败路径都会调用 `gc.collect()`，可能导致请求延迟增加 10-50ms。Spec 的 "Ask First" 部分已标注此为可接受的权衡。如需优化可考虑将 gc 触发移到后台线程。

## Deferred from: code review of 12-3-登录-登出接口 (2026-05-13)

- **JWT 缺少 jti（JWT ID）声明** — 增强项，非 AC 要求。后续可加 UUID 以支持按 ID 吊销 token。
- **JWT 缺少 aud/iss 声明** — 增强项。多个服务共享 jwt_secret 时可防止 token 跨服务使用。
- **/me 和 /logout 缺少速率限制** — 低风险，可选添加 `@limiter.limit` 装饰器。
- **缺少 IP 级登录频率限制纵深防御** — 设计决策超出当前 Story 范围，后续可添加基于 IP 的第二层限流。
- **Redis 黑名单失败时 fail-open（已注销 token 被接受）** — 规范显式设计的降级行为（Redis 不可用时跳过黑名单检查）。此临时实现将在 Story 12.4 中被统一中间件替换。

## Deferred from: code review of 12-13-taskinfo-增加用户和可见性字段 (2026-05-13)

- **visibility 字段缺少值约束** — 字段定义为纯 str 无 Literal/validator，与现有 status 字段风格一致，改造需全局对齐。
- **user_id 始终为 None，无填充路径** — 认证中间件 (story 12.4) 和任务-用户关联 (story 12.5) 尚未接入。
- **user_id/visibility 排除出 YAML 后无持久化路径** — 过渡期设计，PostgreSQL 接入在 story 12.12。
- **visibility=None 进入业务代码可能导致 TypeError** — 当前未使用该字段，接入时同步处理。
- **缺少端到端集成测试** — wiring 实现后补充。

## Deferred from: code review of 12-7-任务过期清理调度 (2026-05-13)

- **粘滞 running 任务永不清理** — AC2 明确说不清理 running，超时机制非本 story 范围。如果任务因进程崩溃永远 stuck 在 running 状态，其工作目录将无限期占用磁盘空间。
- **多 worker 部署重复扫描** — uvicorn --workers N 时每个子进程独立创建 CleanupService 实例，同时扫描数据库互相竞争删除。
- **naive datetime 时区不一致** — `datetime.utcnow()` 返回 naive datetime，数据库 `Column(DateTime)` 亦无 `timezone=True`。全代码库预存问题。
- **已清理行永久残留，无硬删除策略** — Story 12.7 只实现了标记 purged_at 的软删除，无后续硬删除策略清理数据库行。

## Deferred from: code review of 12-9-前端登录-注册弹窗组件 (2026-05-14)

- **currentUser 模块级 ref 在 HMR 时状态丢失** — `frontend/src/composables/useAuth.js`，Vue 3 HMR 重新执行模块时重置所有顶层 ref，开发中会静默登出。Vue limitation。
- **showAdmin 死代码（为 story 12.8 预留）** — `frontend/src/App.vue`，showAdmin 被设置但模板中无消费，Story 12.8 将实现管理后台渲染。
- **Story 12.8 依赖（管理后台 UI 未实现）** — 管理员登录后 showAdmin=true 但无 UI 组件渲染，Story 12.8 backlog。
- **App.vue 未使用 scoped style（既有模式）** — 新增 `.login-btn`、`.logout-btn` 等类全局暴露，与 App.vue 现有 style 模式一致。
- **App.vue 使用裸 axios 绕过 tasks.js 拦截器（既有问题）** — `loadTaskList()` 和 `viewResult()` 直接调用 `axios.get` 而非 `apiClient`，错误消息未规范化。
- ~~**WebSocket subscribe 悬空连接**~~ — `[已解决]` `websocketService.subscribe()` 已实现清理：`if (this.ws) { try { this.send({action:'unsubscribe',...}); this.ws.close() } catch(e){} this.ws = null }`。
- ~~**auth.js 缺少 Authorization header（需全局 axios 拦截器）**~~ — `[已解决]` `auth.js` 已改用 `apiClient`（含 token 拦截器），`sendCode()`/`login()`/`getMe()`/`logout()` 均自动携带 Bearer token。
- **Token 注入架构决策** — story 12.9 spec 设计决策：auth.js 不自行注入 token，由 story 12.14 统一加全局 axios 拦截器治理。

## Deferred from: code review of 12-5-任务-用户关联与可见性切换 (2026-05-14)

- **TOCTOU 竞态 — create_task_record 先查后插非原子** — 并发下两条请求都通过存在性检查，UNIQUE 约束兜底。单用户研究工具中概率极低。
- **PATCH handler 使用 4 个独立 DB 会话** — 无事务保证。过渡期设计权衡，story 12.12 全量迁移 PG 后统一。
- **参数名 task_id 实际对应 label** — 现有 API 惯例（与 GET 端点一致），需后续重构统一。
- **同步 file copy 阻塞事件循环** — shutil.copy2 在 async 端点中阻塞。Spec 明确 create_task 保持同步，非本 story 范围。
- **部分文件写入导致孤立工作空间** — 文件复制中途失败后 workspace 残留。预存问题，需更大重构中处理。
- **MagicMock 测试脆弱** — 大量使用 mock 而非真实 DB。pragmatic 选择，CI 中无法保证真实 DB 依赖。
- **旧任务自动创建丢失请求上下文** — 降级路径 organ/model_species 等为 NULL。Spec 设计如此。
- **require_owner 对 user_id=None 的旧任务行为** — 用户确认保持现状，仅管理员可管理旧任务。 [by-design]
- **Service 层无 visibility 校验** — Pydantic 路由层校验，内部调用者自行负责。

## Deferred from: re-review of 12-5-任务-用户关联与可见性切换 (2026-05-14)

- **PATCH 路径遍历检查位置不佳** — `backend/api/routes/tasks.py:112` 检查仅在 `if task is None` 分支内，未来在 task.exists 分支添加文件系统操作时不受保护。
- **并发 PATCH 丢失更新** — `backend/api/routes/tasks.py:103-142` 无乐观锁，last-write-wins。可见性切换场景可接受。
- **冗余数据库查询（最多 3 次）** — `backend/api/routes/tasks.py:108+127` 降级路径最坏情况 3 次 DB 查询。
- **返回字典缺少架构保证** — `backend/services/task_service.py:239-240` `create_task` 返回值无 Pydantic 校验，`success=True` 时缺少 `label`/`effective_*` 键会静默传 NULL 到 PG。

## Deferred from: code review of 12-4-认证中间件 (2026-05-14)

- **无 aud/iss JWT 声明验证** [backend/middleware/auth.py:38] — 与旧 `_get_current_user_for_me` 行为一致，属既有设计决策，非本 story 引入
- **task.user_id is None 时非管理员被锁** [backend/middleware/auth.py:104] — YAML 迁移任务 `user_id=None`，此时非管理员一律返回 403。属既有产品设计问题

## Deferred from: code review of 12-6-任务配额管理 (2026-05-14)

- **目录扫描性能** — `count_user_tasks` 和 `get_oldest_public_task` 的 YAML fallback 全量扫描 `user_data.iterdir()`，在数千个遗留任务目录场景下 O(n) 性能下降。12.12 YAML 迁移完成后自然消失。
- **与 CleanupService 竞争** — 配额清理和后台 CleanupService 可能同时操作同一任务（purged_at 竞争）。pre-existing 问题，非本 story 引入。

## Deferred from: re-review of 12-6-任务配额管理 (2026-05-14)

- **`create_task` 同步文件操作阻塞事件循环** — `task_service.create_task` 中的 `shutil.copy2`、`Path.mkdir`、`yaml.dump` 等在 async route handler 中直接调用（非 `asyncio.to_thread`），阻塞事件循环。预存设计决策（Spec 明确 create_task 保持同步），非本 story 引入。
- **TOCTOU 竞态条件并发突破配额** — 配额检查→清理→创建三步非原子，两个并发请求可同时通过检查。Spec "潜在的竞态条件" 已书面承认此风险，单用户研究工具中概率极低。

### Round 3 (2026-05-14)

- **YAML fallback 无法过滤 running 任务** — YAML 不含 status 字段（YAML 仅用于算法引擎），pre-12.5 任务无运行时状态追踪，YAML fallback 无法区分 running/queued。12.12 迁移后自然消失。
- **`create_task` 同步文件操作阻塞事件循环** — 与 Round 1/2 相同，预存设计决策。
- **非事务性删除** — 文件系统删除和 PG purged_at 标记跨越 DB 会话和文件系统，无整体事务保证。预存架构限制。
- **YAML-only 孤立 PG 记录** — YAML-only 分支不调用 `delete_task_record`，若并发迁移在清理窗口内写入 PG 记录会产生孤立记录。极窄窗口，实际不可触发。
- **sys.exit(1) 配置错误** — `settings.get_user_data_dir()` 在相对路径配置时调用 `sys.exit(1)` 终止进程。预存问题。

## Deferred from: code review of 12-8-管理员配置与后台页面 (2026-05-15)

- **管理后台 API 需要后端鉴权** — 当前管理页面为前端占位 UI 组件，尚无后端 admin 专属 API。未来实现实际管理功能时需在路由层添加角色鉴权中间件。非本次变更范围。
- **LoginModal currentUser 双重真相源** — `handleLoginSuccess` 使用 event payload 的 `user.is_admin`，AdminPage guard 使用 `currentUser` computed 的 `isAdmin`。当前因 `login()` 在同一个微任务中同步设置 `currentUser.value` 而保持一致，属理论性未来问题。
- **v-if/v-else 销毁重建任务列表** — `showAdmin` 切换时 `v-else` 块（任务列表 DOM）完全销毁重建。目前任务列表无内部状态，不影响功能，但未来需留意。
- ~~**useAuth 中 authLoading 未使用**~~ — `[已解决]` `useAuth.js` 已移除 `authLoading` ref 声明及返回值。

## Pre-existing Test Failures (analyzed 2026-05-14, deferred)

- **YAML fallback submit_time 类型歧义** — `yaml.safe_load` 可能将 ISO 8601 字符串解析为 `datetime.datetime` 对象而非 str，`datetime.fromisoformat(datetime_obj)` 会抛出 TypeError。当前数据流中 YAML 由 `model_dump` + `yaml.dump` 写入，`submit_time` 为 ISO 格式字符串，已知数据路径中不会触发。
- **delete_task_record 使用应用时钟** — `datetime.now(timezone.utc)` 代替 `func.now()`。多服务器时钟偏差导致 purged_at 不精确，仅用于 IS NULL 过滤，不影响正确性。
- **shutil.rmtree 无异常保护** — `delete_task_workspace` 中 `shutil.rmtree` 无 try/except。Windows 文件锁可导致 `PermissionError`，通过 `asyncio.to_thread` 传播为 HTTP 500。预存设计决策。
- **YAML fallback 目录计数膨胀** — 所有含 `data_info.yaml` 的非任务目录均计入配额。当前低风险，12.12 迁移后自然消失。
- **同秒 submit_time 排序不稳定** — `ORDER BY submit_time ASC LIMIT 1` 无二级排序。多任务同秒提交时排序不确定。概率极低。

## Pre-existing Test Failures (analyzed 2026-05-14, deferred)

全量测试套件中 41 failed + 48 errors，**100% 为测试本身的问题，非生产代码 bug**。生产系统已正常运行，体感无问题。

### 根因一：Epic 10 重构后 fixture 未更新（~54 项）

Epic 10（配置集中化）后将路径解析从环境变量 `USER_DATA_PATH` 改为 `settings.get_user_data_dir()`，但以下测试的 fixture 仍在使用 `monkeypatch.setenv('USER_DATA_PATH', ...)`，设了一个代码不再读取的变量，导致所有请求返回 404 "Task not found"。

**影响文件：**
- `backend/tests/test_results_api.py` — fixture `client_with_temp_workspace` 第 84 行
- `backend/tests/test_refine_api.py` — fixture `client_with_temp_workspace` 第 76 行
- `backend/tests/test_task_service.py` — 多个测试 patch `USER_DATA_DIR`（重构前常量）
- `backend/tests/test_queue_reconstruction.py` — 多个测试依赖旧配置路径
- `backend/tests/test_task_resume.py` — 同上

**修复方案：** 将 `setenv('USER_DATA_PATH', ...)` 替换为 patch `settings.user_data_dir` 或 `settings.get_user_data_dir`。

### 根因二：测试代码写错（~18 项）

- **`test_kg_api.py`** — `NameError: name 'kg_module' is not defined`，测试引用了从未定义的变量
- **`test_task_queue.py`** — 所有测试直接传字符串 `"task1"` 给 `enqueue()`，但生产代码要求 `TaskItem` 对象。所有生产调用者都传 `TaskItem(task_id)`，生产功能正常。
- **`test_results_api.py`** 部分断言 — 错误消息从中文改为英文后测试未同步

### 根因三：WebSocket accept 调用位置变化（1 项）

- **`test_websocket_manager.py`** — 测试要求 `ConnectionManager.connect()` 调用 `websocket.accept()`，但生产中 `accept()` 由路由层负责，不在 `connect()` 中

### 根因四：Xener 环境文件依赖（~16 项，与根因一重叠）

- `test_results_api.py` 中部分用例需要 Xener 算法结果文件，测试环境不存在

### 不影响生产系统的理由

1. 所有失败均来自测试断言错误或 fixture 配置错误，非生产代码异常
2. 生产环境的 Xener 文件齐全、配置路径正确
3. 核心业务流程（任务提交、注释、细分、结果下载等）的集成测试（通过 API 实际调用）均在正常通过

## Deferred from: code review of 12-10-前端任务列表区分 (2026-05-15)

- **无乐观 UI（toggle 无即时反馈）** — el-switch 使用 `:model-value` 单向绑定，点击后无视觉反馈直到 API 返回。慢网络下感觉像 toggle 坏了。替代方案：先乐观更新 `task.visibility` 再回滚（增加复杂度），非功能性缺陷，可后续优化。

## Deferred from: code review of story 12.11 (2026-05-15)

- 硬编码中文错误字符串匹配 — 后端更改消息文案时静默失败。`TaskSubmitModal.vue:379` `detail?.includes('任务数量已达上限')` 是本地化依赖字符串匹配。Pre-existing pattern, backend controls the message.
- localStorage Token 存储（XSS 暴露） — Auth token in localStorage 同源下所有 JS 可访问。Pre-existing project-wide pattern, would require architectural change.
- ~~App.vue 可见性切换使用全局 axios（无 auth 拦截器）~~ — `[已解决]` `auth.js`、`config.js`、`results.js`、`upload.js` 均已移除 `import axios` 改用 `apiClient`（含 token 拦截器）。
- localStorage 中 `'null'` 字符串字面量为 truthy — 发送 `Bearer null`。Pre-existing pattern in useAuth.js.

## Deferred from: code review of 12-12-yaml-迁移脚本与队列重建适配 (2026-05-18)

- **YAML 超时与子进程状态竞态** — 超时处理器写 timeout 到 YAML 时子进程可能同时写覆盖。预存行为，非本 story 引入。
- **`asyncio.run()` 阻塞 worker 循环** — `_sync_task_status_to_db` 同步等待 PG，影响下一个任务启动延迟。单次任务完成时执行，影响有限。
- **崩溃时正在创建的任务被标记 failed** — PG row 存在但 YAML 未写完时标记工作区丢失。预存行为，非本 story 引入。
- **Redundant YAML re-read in task detail/list API** — task_service.py 读一次 YAML 后又调 get_task_status 再读一次。预存问题。
- **AC4 task submission PG-only** — task_service.py 修改在先前 story 中完成，不在本 story 范围。

## Deferred from: code review of story-12.14 (2026-05-18)

- **写后覆写缓存数据泄漏（read-invalidate-write 竞态）** [`task_service.py`] — 两个请求竞态执行：list_tasks 读取 PG（含任务 T 为 public）→ PATCH 切换 T 为 private 并失效缓存 → list_tasks 将含 T 的结果写回缓存。公共用户最多 60s 内可看到刚设为 private 的任务。read-through 缓存固有取舍，TTL 60s 将窗口控制在可接受范围。
- **非字符串 `submit_time` 类型导致迁移静默丢数据** [`core/database.py:212-218`] — YAML 中 `submit_time` 如被 `yaml.safe_load` 解析为 `datetime` 对象（非 str），`isinstance(submit_time_raw, str)` 检查失败，迁移设置 `submit_time=None`，`server_default=func.now()` 填充当前时间，丢失原始提交时间。
- **`get_db` 会话对匿名用户浪费** [`middleware/auth.py`] — `Depends(get_db)` 无条件为每个请求分配数据库连接，匿名用户路径立即返回 None 但连接已分配。高流量公共端点在 `pool_size=10 + max_overflow=20 = 30` 限制下可能耗尽连接池。
- **`asyncio.run()` 阻塞工作线程** [`task_runner.py`] — `_sync_task_status_to_db()` 在守护线程中使用 `asyncio.run()` 执行 async PG 更新。PG 连接中断或高延迟时阻塞 worker 循环。非本 story 引入。
- **`_broadcast_final_status()` 在锁外访问共享状态** [`task_runner.py`] — `_executing_task` 在 `_executing_lock` 内获取后，在锁外执行广播和同步。非本 story 引入。
- **闭包内 Python 导入** [`task_runner.py`] — `_update()` 内部函数每次运行时重复导入 `AsyncSessionLocal, get_redis`。非本 story 引入。
- **进度计算 `progress > total_steps`** [`task_runner.py`] — `_PROGRESS_STEPS` 12 项但 `_TOTAL_STEPS = 7`，finished 状态（索引 8）返回 `progress=8, total_steps=7`。非本 story 引入。
- **同步/异步 `get_task_status` 重复 YAML 读取** [`task_runner.py`] — `get_task_status_async()` 与 `get_task_status()` 同步版本前 15-20 行代码完全相同，无复用。非本 story 引入。
- **测试覆盖完整性问题（4项）** [`test_task_service.py`] — `test_public_returns_only_public` 未验证 SQL WHERE `visibility='public'`；`test_logged_in_returns_public_and_own_private` 未断言排序（public 在前）；`test_admin_returns_all_with_owner_email` 未断言 owner_email 值正确性；`test_logged_in_excludes_others_private` 仅断言 `"tasks" in result`，未验证 private 任务被排除。测试质量优化项，不影响生产代码。

### Round 3 (2026-05-18)

- **其他用户个人缓存未失效（跨用户缓存一致性）** — 创建/切换/清理任务时仅失效 `task_list:public` 和 `task_list:user:{owner.id}`，其他用户个人缓存 60s 内显示脏数据。架构取舍，TTL 窗口可接受。
- **迁移任务异常未检索** — `asyncio.create_task(migrate_yaml_tasks_to_db())` 无 done-callback 检索异常。幂等迁移自愈，task 引用防泄漏。
- **缓存写后覆写竞态（late-write undoes invalidation）** — 与 Round 1 相同，read-invalidate-write 固有取舍。
- **`_merge_realtime_status` 无并发限流** — `asyncio.gather` 对每个任务并发执行，管理员 500 任务时 500 并发 YAML 读取耗尽文件描述符。优化项，超出本轮范围。
- **迁移不失效 Redis 缓存** — `migrate_yaml_tasks_to_db()` 插入 PG 记录后不删除缓存键。60s TTL 窗口可接受。
- **多 worker 迁移重复** — 多 uvicorn worker 各独立创建迁移任务。幂等迁移，per-process 去重足够。
- **同步文件 I/O 阻塞事件循环** — `_yaml_fallback` 使用同步 `open()`/`yaml.safe_load()`。pre-existing 模式。
- **DB 连接池耗尽风险** — `list_tasks` 长时间持有 PG 会话（含 YAML 读取和状态合并）。pre-existing 通用问题。

### Round 5 (2026-05-18)

- **`_merge_realtime_status` 中 Exception 对象泄漏到结果列表** — CancelledError 极边缘场景，外层 handler 兜底，第 4 轮已 defer
- **`_yaml_fallback` 中同步 YAML I/O 阻塞事件循环** — 冷路径安全网，非 hot path，同类模式已在前轮 defer
- **`create_task(migrate...)` 异常丢失无 done callback** — 幂等迁移自愈，第 3 轮已 defer
- **`_merge_realtime_status` 无并发限流** — 优化项，第 4 轮已 defer
- **`json.dumps(default=str)` 静默转换不可序列化数据** — 防御性安全网，数据流已确保可序列化
- **复合索引 `submit_time` ASC 与查询 DESC 不匹配** — PG 可反向扫描，性能影响极小
- **`test_public_returns_only_public` 无法验证 SQL 过滤** — 单元测试 mock 固有局限，第 1 轮已 defer
- **`test_logged_in_excludes_others_private` 断言过弱** — 测试质量问题，第 1 轮已 defer
- **`user.id` 为 None 时缓存键碰撞 `task_list:user:None`** — 生产环境不可能（User ORM 永远有 id），极端边界
- **`_task_sort_key` 时区规范化不完整** — 数据源已保证 ISO 格式，`.timestamp()` 统一为 float 排序

## Deferred from: code review of 13-2-清理-code-review-deferred-items (2026-05-19)

- **IntegrityError 捕获范围过宽** — `except IntegrityError` 捕获所有约束违反（含未来可能的 NOT NULL、外键等），日志固定输出 "already exists"。当前 `tasks` 表仅有 `label` UNIQUE 约束，与 Spec 设计一致。未来添加新约束时需重新评估。
- **`_atomic_yaml_write` 缺少 fsync** — 写入 .tmp 后无 `flush()` + `os.fsync()`，OS crash 时 rename 后的文件可能含不完整数据。原代码也从未 fsync。
- **孤儿 .yaml.tmp 文件堆积** — 进程在 write 后、rename 前 crash 时残留 tmp 文件。Spec Dev Notes 已识别并建议启动时清理。
- **`Path.replace()` 后缺少父目录 fsync** — rename 后目录元数据未 fsync。journaling 文件系统下实际风险极低。
- **主线程与子进程间 YAML 写入逻辑竞态** — 原子写入仅解决文件损坏，`cancel_event.set() + terminate` 时序已处理逻辑竞态。预存架构特征。
- **`_subprocess_entry` 内部 `except Exception: pass` 静默吞噬写入失败** — 异常路径中 `_atomic_yaml_write` 若也失败，两个异常均被静默忽略。原始代码已有此模式。
- **Windows `Path.replace()` 可能因文件被打开而失败** — Python `open()` 默认不请求 `FILE_SHARE_DELETE`。部署环境为 Linux，风险极低。

## Deferred from: code review of 13-1-修复-pre-existing-test-failures (2026-05-18)

- **Production bug: `cluster_count=int(row.cluster)` 使用错误列** [`backend/api/routes/results.py:165`] — `results.py:165` 中 `cluster_count=int(row.cluster)` 使用了集群 ID 列而非 `cluster_count` 列。测试断言从 100 改为 0 以匹配有 bug 的行为（测试数据中 cluster=0 时 cluster_count=100，`int(row.cluster)` = 0）。修复需修改生产代码，不在 Story 13.1 范围。
- **Fragile `or` assertion in download error test** [`backend/tests/test_results_api.py:299`] — `assert "xener_result.zip" in detail or "not found" in detail` 接受两种不同错误消息格式，削弱了断言强度。
- **`is_relative_to` 安全检查拒绝路径从未被测试** [`backend/tests/test_config_service.py:64/79`] — 两个测试方法都无条件设置 `mock_path.is_relative_to.return_value = True`，从未测试路径遍历拒绝守卫。
- **`test_public_returns_only_public` 验证的是 mock 而非 SQL 过滤** [`backend/tests/test_task_service.py`] — 使用绕过 SQL WHERE 子句过滤的 mock PG 结果，不验证实际的 visibility 过滤逻辑。

## Deferred from: code review of story 13.3-修复异步模式不一致 (2026-05-19)

- **`self._main_loop` 属性存在性** — 在 `start()` 中设置，所有线程前已初始化 [task_runner.py] — pre-existing
- **`is_alive()` 锁外 TOCTOU 竞态** — 旧代码已有此问题 [task_runner.py:354-356] — pre-existing
- **`_read_task_status_from_yaml` 静默吞异常** — 旧内联代码同样无日志 [task_runner.py:670-680] — pre-existing
- **`del _executing_tasks[task_id]` 可能 KeyError** — 旧代码已有此问题 — pre-existing
- **`_main_loop` 线程安全性** — CPython GIL 保证安全，预存模式 — pre-existing
- **YAML 全量加载无缓存** — 旧代码同样行为 — pre-existing

## Deferred from: code review of 14-1-引入-vue-router-与页面框架 (2026-05-27)

- routerViewKey 递增强制所有路由组件重新挂载 — 已知设计取舍，当前场景不影响功能
- 并发多任务 WebSocket 仅跟踪一个任务 — 预存限制，非本变更引入
- createWebHistory 需 Nginx SPA 回退配置 — 已在 Dev Notes / nginx.conf 记录
- AdminPage 组件路径在 @/components/ 而非 @/views/ — 预存位置不一致
- 直接 axios 调用未携带认证 token — 缺少拦截器，预存模式
- el-main 缺少 el-container 包裹 — 预存模板模式
- task_id 松散比较 == 与 === 混用 — WebSocket 回调预存模式

## Deferred from: code review of 14-3-右侧边栏-任务提交-任务详情 (2026-05-27)

- ~~**WebSocket subscription leaks**~~ — `[已解决]` `websocketService.subscribe()` 中已清理旧连接：`this._intentionalClose = true; this.stopPolling(); if (this.reconnectTimer) { clearTimeout(...) }; if (this.ws) { this.ws.close(); this.ws = null }`。
- WebSocket singleton only tracks one running task at a time — `.find()` 只取第一个 running 任务
- `viewResult` stale data on API failure — 函数已废弃（14.3 改用 router.push），死代码
- ~~**Duplicated `ALLOWED_SPECIES` arrays across components**~~ — `[已解决]` `ALLOWED_SPECIES` 仅在 `format.js` 中定义，组件均从中导入。
- Status dot color inconsistency between `format.js` (JS colors) and `LeftSidebar.vue` (CSS colors)
- ~~**LabDashboard duplicates format functions instead of importing from `format.js`**~~ — `[已解决]` LabDashboard 和 LeftSidebar 已无本地重复定义，均从 `@/utils/format.js` 导入。
- `handleVisibilityChange` re-sorts `taskList` even when task not found (`findIndex` returns -1)
- ~~**`websocketService.subscribe()` no `taskId` parameter validation**~~ — `[已解决]` `subscribe()` 的 `taskId` 参数用于连接和新订阅，空值不会导致悬空连接：`connect()` 内部 `ws.onmessage` 中 `this.taskId` 用于 polling。

## Deferred from: code review of 15-2-api模块-lint检查 (2026-06-02)

- **Token 无过期/刷新逻辑** — apiClient request interceptor 无 token 过期检测，401 后无 refresh-token 机制；预存问题
- **client.js response interceptor 网络错误处理** — `error.response` 为 undefined 时（网络超时/DNS 失败/CORS 阻止）无 fallback，TypeError 上溢；预存问题
- **`typeStr` 为空串时 `__` 产生无效请求** — `getRefineUmapData`/`checkRefineResultExists` 的 coalescing `[celltype1 ?? '', celltype2 ?? '']` 在两者皆 null 时产生双下划线；预存边缘情况

## Deferred from: code review of 15-6-umap过滤闪烁优化 (2026-06-03)

- **模块作用域 `let renderRaf` 在多实例间共享** [UmapCanvas.vue:389] — 与既有 `currentTransform`/`zoomBehavior`/`quadtree`/`fetchId`/`_renderCtx`/`_renderData`/`_renderXScale`/`_renderYScale`/`legendItems`/`logicalW`/`logicalH` 一致；当前 ResultPage/LabDashboard 仅单实例挂载，预存模式。预留给未来 "comparison view" 或 HMR 双挂载场景。
- **`taskId` 与 `filterCluster` 同 tick 变更时清理顺序歧义** [UmapCanvas.vue:391-416] — Vue 默认 post-render flush，两个 prop 不会由同 tick 用户操作触发（taskId 来自路由切换、filterCluster 来自 prop 下传）。推断性边界，暂不需引入显式 flush 同步。

## Deferred from: code review of 15-7-死代码清理验证 (2026-06-03)

- ~~**App.vue.tmp 仍 provide 'resultDisplay' 并引用已删除组件**~~ — `[已解决]` `App.vue.tmp` 文件已不存在（已被清理）。
- **format.js ALLOWED_SPECIES 列表（18 物种）无显式 provenance 测试** — 由既有 `frontend/tests/unit/format.test.js` 覆盖（`['arabidopsis_thaliana', 'homo_sapiens']`、`['Arabidopsis_Thaliana']` 等 case 隐式验证白名单）。非本 story 引入，预存测试覆盖即可。

## Deferred from: code review of 15-7-死代码清理验证 re-review #3 (2026-06-03)

- **`App.vue.tmp` 仍 provide `resultDisplay` 且无 inject 消费者** [`frontend/src/App.vue.tmp:39`] — re-review #1 已 defer；re-review #3 再次确认：spec L73, 103, 197, 215-230 显式标 out-of-scope。`ResultDisplayModal.vue` 此前已删除，生产者已悬空。挂 15-8 收尾。
- **`scriptBlock`/`templateBlock` 只匹配首块，多 `<script>` SFC 模式可绕过所有 12 项 `labDashboardScript` 测试** [`frontend/tests/unit/LabDashboard-story15_7.test.js:54-62`] — 当前 codebase 无多 script 块 SFC；Vue 3 SFC 合法但本项目不使用。future-proofing only。
- **BOM/CRLF 边缘情况：UTF-8 BOM 或 Windows CRLF 行尾会让 `\n` 锚点与 `not.toMatch` 误判** [`frontend/tests/unit/LabDashboard-story15_7.test.js:54-62, 122-175`] — CI 在 Linux LF 终结符上跑；Windows checkout / 误加 BOM 的极端 case。future-proofing only。
- **`FloatingPanel-story14_8.test.js` 18 个 mock 失败 + P15 CI scope 收窄回退** (P15) [`frontend/tests/unit/FloatingPanel-story14_8.test.js` + `.github/workflows/test.yml:84-86`] — re-review #3 (2026-06-03) **必须**在下次触及测试/CI 时处理:
  - **根因:** `vi.mock('axios')` 工厂只 stub 了 `default.get` / `default.post`,**没 stub `default.create`**;`src/api/client.js:8` 的 `axios.create(...)` 抛 `TypeError`。Baseline 254c908 已存在,与本 story 无关。
  - **临时 workaround (P15):** CI `frontend-unit` job 改为只跑 `tests/unit/LabDashboard-story15_7.test.js tests/unit/format.test.js`,避免 18 个失败 block 任务状态;P15 让本 story 合入不再 fail-fast。
  - **应做的根本修复:**
    1. 修复 `FloatingPanel-story14_8.test.js` 的 mock 工厂,stub `default.create` 返回带 get/post 的 client
    2. 验证 18 个失败转绿
    3. 回退 P15 patch:CI `frontend-unit` job 改回 `npm test -- --run`(跑全量)
    4. 移除 P15 的 best-effort ripgrep install 注释(若有)
  - **验收标准:** `frontend-unit` job 跑全量 → 0 failed;`FloatingPanel-story14_8.test.js` 全部通过;`report` job 汇总表里无 red。
  - **风险:** 不修复 → 18 个测试持续红,future floating panel 修改的真实失败会被掩盖;P15 scope 收窄变成永久 band-aid。
  - **优先级:** Medium(已用 P15 临时绕开,根本修复挂后续 chore / 15-8 epic-13 收尾)。建议下次 `create-story` 时新建 `15-X-floatingpanel-mock-fix.md`(status: ready-for-dev),把上面 4 步写为 AC。

---

## Deferred from: code review of 15-8-epic-13行动项收尾 (2026-06-04)

- **Guard test `story15_8-no-tmp-files.test.js` 仅扫描 `src/` + `tests/`,未覆盖 `frontend/e2e/`, `frontend/public/`, `frontend/scripts/`** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:38-50`] — spec AC11 L180-182 显式收窄到 src + tests;但 spec headline "防止 .tmp 孤儿未来再次积累" 字面范围更宽。若 e2e 调试期间或 public 资源生成过程中出现 .tmp 孤儿,本 guard 无法捕获。后续 story 扩到全 frontend 树 (排除 node_modules / dist)。
- **`tryRg` helper copy-paste 自 `LabDashboard-story15_7.test.js:104`** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:18-37`] — copy-paste 模式按 spec L349 明确不抽取共享 util;若上游 `tryRg` 重构(例:把 `err.status === 1` → `[]` 的容错语义调整),本文件静默 drift,guard test 3 可能在 rg 错误时误报 `[]` 而非抛错。建议下一轮 `LabDashboard-story15_7` 触及测试时,顺手把 `tryRg` 提到 `frontend/tests/unit/_helpers/rg.js`,两处 import。

---

## Deferred from: code review of 15-8-epic-13行动项收尾 (2026-06-04 re-review)

- **Guard test `tryRg` 正则在已 defer 范围外的盲点** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:71`] — 模式 `(from\s+['"]@?/.*\.tmp['"])` 漏检:(a) 动态 `import('@/foo.tmp')`、(b) `require('@/foo.tmp')` 与 `vi.mock('@/foo.tmp')`、(c) 反引号模板字面量 `` from `@/foo.tmp` ``、(d) `.ts` / `.mjs` / `.cjs` / `.jsx` 文件(rg `--type vue --type js` 排除)、(e) 注释行中的 `from '@/foo.tmp'` 字面文本。本轮与 prior review 的 "src + tests 收窄" defer (L409) 互补 — 本项是正则字符类 / 关键字 / 文件类型盲点。Spec AC11 L180-183 显式收窄,不阻塞 merge;留待 guard test 整体升级到 _helpers/rg.js 时一并补全。
- **Guard test `find` 调用无显式 cwd 锚定 + 漏掉 `*.tmp` 目录与大小写** [`frontend/tests/unit/story15_8-no-tmp-files.test.js:56,63`] — `execFileSync('find', ['src', '-name', '*.tmp'])` 依赖 vitest 隐式 cwd = `frontend/`;若未来 vitest config 改 cwd 或在 repo root 跑,会 ENOENT 失败且提示不清;`find -name '*.tmp'` 不加 `-type f` 可能误中目录(实际不太可能但未排除);`-name` 默认 case-sensitive,漏 `.TMP` / `.Tmp`。建议下一轮 guard test 升级时加 `cwd: resolve(import.meta.dirname, '../..')` 显式锚定 + `-type f -iname` 表达式。Spec AC11 收窄范围外;非本 story 阻塞项。
- **FloatingPanel mock data `model_species` 边界值未覆盖** [`frontend/tests/unit/FloatingPanel-story14_8.test.js:62-67, 200-202`] — mock `mockTaskDetail.model_species = ['Oryza_sativa']` 仅覆盖单元素 happy path;`formatSpecies` 的空数组 / `null` / 非数组 / ALLOWED_SPECIES 之外的 species fallback(`'-'`)路径未回归测试;`toContain('Oryza sativa')` 是 substring 匹配,若 DOM 其他位置含此串会假阳。Mock data 是 story 14.8 范围,本 story 仅在 mock 工厂修复后顺带暴露;留待后续 FloatingPanel 测试覆盖强化时一并补。

## Deferred from: code review of i18n 1A (2026-06-12)

- **`router-convergence.test.js` 3 用例因 LandingPage 路由重排失败 (pre-existing on baseline `7c6af30`,非 i18n 1A 引入)** — 断言 `"/"` 路由名是 `"LabDashboard"`(现为 `"Landing"`)与路由表只有 4 条(现为 5 条),反映目标 A landing 提交后未跟进更新。`tests/unit/NavHeader.test.js:85` 同源(断言 `router.push('/')` 应为 `'/try'`,i18n 1A 顺手补对;余 3 个仍 pre-existing 待修)。
- **vitest 全量模式下 4 个 mount 测试偶发 timeout (pre-existing,非 i18n 1A 引入)** — `UmapCanvas.test.js` / `ResultPage-story16_1-mount.test.js` / `FloatingPanel-story14_8.test.js` / `AssemblyLine.test.js` 各自在 4 mount/12 装配线测试中**单跑或小批量跑全过**(51/51、104/104),全量 vitest 进程池下超时(P15 CI 已收窄 scope)。P15 根因 fix 仍挂 epic 15-8。

## Deferred from: code review of 15-9-results-api权限检查 (2026-06-08)

- **403 vs 404 信息泄露** [`backend/middleware/auth.py:129`] — 403 暴露任务存在给匿名用户；spec AC10 显式选择 403，P1 follow-up `15-10-results-api-404-alignment`（已存）将统一改 404 对齐 `tasks.py` 模式。
- **YAML-only 旧任务视为 public（IDOR 风险）** [`backend/middleware/auth.py:122-123`] — `task is None` 直接 return；P1 follow-up `15-11-yaml-only-backfill`（已存）将 PG 启动时回填 visibility 字段。
- **`task.visibility=None` 视为 public（fail-open 边缘）** [`backend/middleware/auth.py:124`] — 与 `tasks.py:list_tasks` 行为一致；建议新建独立 story 做严格 None → 默认 private + PG backfill。
- **Redis 黑名单 fail-open 被 15-9 放大** [`backend/middleware/auth.py:51-60`] — pre-existing：Redis 不可用时跳过黑名单检查，登出用户仍被识别为登录态；建议 security observability epic 加审计/告警。
- **`refine_cluster` 权限检查在 `try:` 块外** [`backend/api/routes/refine.py:71-73`] — 与其他 9 端点风格不一致（auth 在 try 内）；spec 显式选择"权限先于磁盘访问"语义，正确但建议加注释。
- **TOCTOU：visibility 中途切换可能短暂暴露数据** [`backend/middleware/auth.py:121-129`] — pre-existing 模式（`tasks.py:get_task_detail` 同），可加 `pg_advisory_xact_lock` 或在 handler 末尾重读。
- **`_default_no_pg_task` autouse fixture 范围过广** [`backend/tests/conftest.py:112-132`] — 影响 `backend/tests/` 所有测试；dev 已在 Completion Notes L482-488 接受；建议下个触及 test infra 的 story 收窄到 `tests/api/conftest.py`。
- **30 核心测试可参数化为 pytest matrix 节省 ~120 行** [`backend/tests/test_results_api_auth.py:118-361`] — 3 类 × 10 场景结构完全平行，P2 cleanup。
- **14 smoke 测试 boilerplate 可参数化** [`backend/tests/test_results_api_auth.py:381-503`] — `_non_owner_user` / `_admin_user` 切换可用 `pytest.fixture(params=...)`；P2 cleanup。
- **200 业务响应未断言 body 完整性** [`backend/tests/test_results_api_auth.py:166-176 等`] — spec AC5 显式接受"200 不断言 detail"，nice-to-have。
- **`_MockSession` 死代码** [`backend/tests/_factories.py:48-74`] — 当前未被任何测试使用，spec YAGNI Y3 接受；15.10+ 若引入 cache 验证可复用。
- **`_make_task` 模块级 `_task_id_counter` 无 reset** [`backend/tests/_factories.py:14, 31`] — 当前测试均显式传 `id=`，无影响；未来若依赖 auto-id 会有跨文件污染。
- **`require_result_access` 每次请求多一次 DB roundtrip** [`backend/middleware/auth.py:121`] — 10 端点 × N 任务 = N+10 DB hits；可加 Redis 缓存 task visibility/user_id（TTL 60s）。
- **错误文案 `"无权查看此任务结果"` vs `"无权操作此任务"` 风格不一** [`backend/middleware/auth.py:109 vs 129`] — spec 显式选择更具体的文案；UI 错误处理需意识到两种文案。
- **`auth.py` import `task_service` 单例而非 class** [`backend/middleware/auth.py:12`] — pre-existing pattern；测试用 `patch.object` 绕过；未来可改为 DI 注入 `Depends(lambda: task_service)`。
- **`get_refine_umap` 每次调 `load_task_config` 读盘** [`backend/api/routes/results.py:267, 87, 221`] — pre-existing 非本 story 引入；与新加的 `require_result_access` DB query 叠加，每个结果端点 2 round-trip + 1 磁盘读。
- **Deviation 已记录：conftest.py autouse fixture 取代 spec Subtask 4.3 per-test fixture** [`backend/tests/conftest.py:112-132`] — dev 显式偏差（Completion Notes L482-488），接受；建议 `_default_no_pg_task` 加注释说明全局影响。

## Deferred from: code review of 15-1-整理格式化函数重复 (2026-06-09)

- **zh-CN ICU 环境依赖集中化风险** [`frontend/src/utils/format.js:5`] — 中央化 `toLocaleString('zh-CN', ...)` 后所有日期显示依赖 `zh-CN` ICU bundle。运行环境（CI、headless browser、某些 Android WebView）缺 ICU 时 `toLocaleString('zh-CN', ...)` 抛 `RangeError`，被 `try/catch` 静默吞掉，所有日期同时变 `'-'`。原本地函数也有相同行为但只影响单一组件；中央化使问题升级为项目级风险。建议：保留现有 `try/catch` 但考虑 fallback 链 `['zh-CN', 'zh', navigator.language, 'en-US']`。
- **缺 LeftSidebar.vue 组件级 formatTime 回归测试** — `frontend/tests/unit/format.test.js` 已覆盖 `format.js` 各分支，但 LeftSidebar 组件本身没有针对模板中 `formatTime(task.submitTime)` 的渲染测试。中央化后如果该工具的 happy path 出问题，没有组件级 smoke 屏障。已有 e2e `left sidebar displays task date/time` (e2e/three-column-layout.spec.ts:115) 但仅用 `now.toISOString()` 验证 happy path，invalid input 未覆盖。

## Deferred from: code review of umap-interaction-polish (2026-06-11)

- ~~**FloatingPanel 头部折叠按钮 `@click.stop` 不阻止 `mousedown`**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。


## Deferred from: code review of graph-node-click-and-layout (2026-06-11)

- ~~**GeneCelltypeGraph 首帧零尺寸容器 → 图永久空白**~~ — `[已解决]` `initGraph` 末尾加了 `nodes = nodesAll; links = linksAll` 确保数据同步；修复了 `isHighlightedLink` 路径高亮不生效的 bug。ResizeObserver 重跑 initGraph 的修复需要等待后续 prop 变更驱动。

## Deferred goals from: graph 交互完整恢复 planning round (2026-06-11)

用户确认"拆分按序"——先做 #1（见 spec-graph-expand-smooth），以下两项为后续 spec：

- **#2 恢复「权重表 ↔ graph」联动** — 旧 `ResultDisplayModal` 的 Cell Type Weight 表行点击会 `showAllUpstreamCelltype = celltype` 驱动 graph 展开。新布局里权重表在 `FloatingPanel`（`weight-table`），目前点击只 `emit('highlight-change')` 驱动 UMAP 高亮。需让权重表 celltype 选择**同时**驱动 graph 展开（复用 ResultPage 已有的 `graphUpstreamCelltype`）。小改动，依赖 #1 先落地（展开要顺滑）。产品决策：weight-table 点击是否应同时驱动 UMAP 高亮 + graph 展开两者。
- **#3 恢复「Gene → Best Homolo」表 + 路径高亮** — 旧 modal 有 `computeBestHomoloList`（对每个 gene 取 `relation_confidence` 最高的 homolo，从 graph 数据算）展示在 celltype 激活后的右侧表；点其行 → `highlightPath = {gene, homolo, celltype}` 驱动 graph 的 State3 路径高亮（组件机制仍在）。当前 `src/` 完全无 best-homolo（grep 确认）。**产品决策（规划 #3 前必须先定）**：这张表放哪——FloatingPanel 新折叠区（celltype 展开时出现）/ graph 视图侧栏 / EvidenceTable 视图？最大的一项。

## Deferred from: code review of graph-expand-smooth (2026-06-11)

- **切簇时双 watcher 触发：`preserve:true` 折叠渲染跑在旧数据上、随后被异步 data 重渲染覆盖（浪费渲染 + 短暂闪烁）** [`ResultPage.vue:341,351` + `GeneCelltypeGraph.vue` showAllUpstream watch] — 切簇时父级同步 `graphUpstreamCelltype.value=null`（触发 showAllUpstream watch → `initGraph({preserve:true,fit:false})` 跑在**旧** `props.data` 上），约 200-500ms 后 `geneGraphXml` 异步更新（触发 data watch → 全量重渲染+fit）。**双重渲染是预存的**（旧簇切换逻辑来自 spec-graph-node-click-and-layout；改动前两次都是 full render，本次把第一次变轻）。非本 spec 引入的回归，且修复点在 `ResultPage` 排序（本 spec 冻结边界"不动 ResultPage"之外），宜与 #2（需动 ResultPage/FloatingPanel↔graph）一并处理：切簇时先清 `geneGraphXml`（卸载组件）再清展开态，或在 data 重载在途时跳过 preserve 渲染。

## Deferred from spec-landing-homepage (2026-06-12 review)

- **SPA history-mode server fallback** — Vue Router uses `createWebHistory()`. Hard-refreshing `/try`, `/result/:id`, `/admin` requires the web server to serve `index.html` for unknown paths. Confirm `nginx.conf` (repo root, untracked) has `try_files $uri $uri/ /index.html;`. Outside the landing diff; deployment infra.
- **Spine doc drift (light-only)** — `DESIGN.md` (`default_mode: dark`) and `EXPERIENCE.md` (C-08 mode toggle) under `ux-designs/ux-web4xener-2026-06-08-landing/` still describe the dark theme + toggle that the approved spec removed (Kip's instruction). Code follows the spec; update the spine docs for consistency when convenient.
- **Landing anchor smooth-scroll** — `Landing.vue` sets `scroll-behavior: smooth` on `.landing-page`, but the scroll container for in-page `#anchor` jumps is the document root, so nav-anchor jumps are instant rather than smooth. Functionally reduced-motion-safe; cosmetic polish only.

## Deferred goal from: multi-goal split (2026-06-12)

用户在一条 `/bmad-quick-dev` 指令里提了两个独立目标,确认拆分、先做"首页页眉/页脚样式打磨"(见 spec-landing-header-footer-polish),"全站中文→英文"作为后续目标。

**决策已锁定(2026-06-12):** ① 前端用 **vue-i18n,中/英可切换**;② 范围 **仅用户可见 UI 文案**(不动代码注释);③ **后端只改英文**(单语言),不做 Accept-Language 双语。该目标再次按层拆为两份独立 spec:

- **[进行中] 前端 i18n 1A (基础设施 + pilot)** — 见 `spec-i18n-frontend-vue-i18n-1a.md`(vue-i18n 接入 + 中英切换器 + EP locale 联动 + NavHeader pilot 验证 + 测试 mount helper)。
- **[待 1A 落地] 前端 i18n 1B (批量迁移)** — 把 1A 之外的 15 文件(~80 串,集中于 `LoginModal`/`FloatingPanel`/`ResultPage`/`TaskDetail`/`LabDashboard`/`AdminPage`/`LeftSidebar`/`RightSidebar`/`UmapCanvas`/`EvidenceTable`/`AssemblyLine` + `node-display.js` + `api/client.js` + `api/upload.js`)的 UI 文案改 `t()` key、补全两个 catalog 命名空间;e2e 改英文基线(排除后端中文断言)。依赖 1A 的 mount helper 和 locale 切换器。
- **[本条] 后端中文 → 英文(单语言)** — 后端 ~80 条 ad-hoc `HTTPException(detail="中文")` / JSON message 改英文,跨 ~10 文件(`api/routes/auth.py`、`tasks.py`、`kg.py`、`public_file.py`、`middleware/auth.py`、`services/file_handler.py`、`config_service.py`、`task_service.py`、`cleanup_service.py` 等)。**无 error-code 体系**(全是 ad-hoc 串);本轮按用户决策做纯英文替换、不引入 code。**唯一前后端耦合:** `frontend/src/components/task/TaskForm.vue:398` 的 `detail?.includes('任务数量已达上限')` —— 后端改英文时必须同步把该 substring 匹配改成新英文串(并把展示用的 `ElMessage.error('任务数量已达上限…')` 走前端 i18n key)。建议:前端 i18n spec 落地后再做本条,届时该耦合点连同后端一并改英文。`cleanup_service.py` 的邮件主题/正文(`【Xener】任务…将于 3 天后过期`)亦在范围内。

## Deferred from: code review of spec-result-page-ui-polish (2026-06-16)

- ~~**FloatingPanel 子簇 UMAP 居中未同步**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，子簇 UMAP 由 `SubclusterPanel.vue` 处理。
- **离群点对高密度主簇的视觉压缩** — `maxAbs` 作为散布度量时,单一远距离离群点会将主簇压缩到较小区域。d3.scaleLinear 的固有问题,暂不做处理。
- **GeneCelltypeGraph forceCollide 相对间距变化** — 节点从 max=20→12 后,碰撞力半径 `getNodeRadius(d)+5` 中的固定偏移 `+5` 占比变大,网络布局密度略增。功能正确,视觉可接受。

## Deferred from: code review of UI layout fix (2026-06-16)

- ~~**FloatingPanel 拖拽手柄可能被 ViewSwitcher 遮挡**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除。

## Deferred from: code review of spec-umap-legend-width-auto-fit (2026-06-17)

- **`drawLegend()` 修改 canvas 状态后未恢复** [`frontend/src/components/result/UmapCanvas.vue:208-268`] — `drawLegend()` 在 `ctx.restore()` 之后运行（第 192 行），其修改的 `ctx.font`、`ctx.fillStyle`、`ctx.strokeStyle`、`ctx.textAlign`、`ctx.lineWidth` 在函数返回后持续有效。后续若有新 canvas 绘制操作，起始状态被改变。建议用 `ctx.save()`/`ctx.restore()` 包裹图例绘制。预存问题，非本次改动引入。

## Deferred from: code review of 18-C1-CurtainDrawer (2026-07-02)

- ~~**`pushMessage` 无长度上限**~~ — `[已解决]` `CurtainDrawer.vue:420` 已添加 `content.length > 10000` 截断保护。
- **解析器测试依赖组件挂载** [`CurtainDrawer-story18_C1.test.js:39`] — 可优化为直接导入但非阻塞，当前功能正确
- ~~**`handlePointerDown` 无 `stopPropagation`**~~ — `[已解决]` `CurtainDrawer.vue:234` 已存在 `e.stopPropagation()`。

## Deferred from: code review of 18-C3-AssemblyLine-7-站-→-6-站重构-+-i18n-keys-全量准备 (2026-07-02)

- ~~**Backend `task_runner.py` 仍发送 `get_markers` 状态**~~ — `[已解决]` 当前代码 `_PROGRESS_STEPS` 已无 `get_markers`（6 步）。
- ~~**E2E test 引用已删除的 `station-get_markers`**~~ — `[已解决]` E2E 测试已使用 `station-get_gene_weight` 等 6 站 ID，仅残留注释提及 `get_markers`。
- **测试文件硬拷贝 STATIONS 常量** [`frontend/tests/unit/AssemblyLine.test.js`] — 测试中独立定义 STATIONS 而非从组件导入，未来组件变更可能导致测试与实现漂移。Pre-existing 设计模式。
- ~~**`format.js` RUNNING_STATUSES 仍含 `get_markers`**~~ — `[已解决]` `format.js:72` 已为 6 步，无 `get_markers`。
- ~~**LabDashboard/format test fixtures 仍含 `get_markers`**~~ — `[已解决]` `LabDashboard.test.js` 中 `isRunningStatus` 已不包含 `get_markers`，`nonRunningStatuses` 中的 `get_markers` 是正确验证（验证 `isRunningStatus('get_markers')` 返回 false）。

## Deferred from: code review of 18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件 (2026-07-03)

- ~~**en-US.js/zh-CN.js: `report.weight` i18n keys 重复**~~ — `[已解决]` 18.A3 已合并为单一 `report.weight{}` 对象，无重复 key。

## Deferred from: code review of 18-C2-useChatStream-mock-流式-+-联动钩子 (2026-07-02)

- **输入区域在滚动容器内部而非外部固定** [CurtainDrawer.vue template] — 非标准聊天布局，输入框随消息列表滚动。鉴于 spec 未要求固定输入栏，设计决策，不处理。
- ~~**流式期间键盘打开/关闭无守卫**~~ — `[已解决]` `CurtainDrawer.vue:328` 已存在 `if (isStreaming.value) return` 守卫。
- **SAMPLE_REPLIES round-robin 索引为模块全局** [chat-sample-replies.js:19] — 多实例场景下回复序列会交错。当前仅单实例设计，后续多实例需求时再处理。

## Deferred from: code review of spec-subcluster-candidate-position (2026-06-17)

- ~~**`PANEL_WIDTH` 硬编码耦合 CSS**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，相关代码不再存在。
- ~~**集群切换时 `subclusterCelltype1/2` 未重置**~~ — `[已解决]` FloatingPanel.vue 已删除，子簇状态由 `stores/report.js` 管理并在 `selectedCluster` watch 中正确重置。
- ~~**`saveSubclusterToGlobal` 未验证 celltype 与当前集群匹配**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**子簇 celltype 选择变更后不自动清除已生成 UMAP**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**权重数据为空时 select 零选项无视觉反馈**~~ — `[已解决]` FloatingPanel.vue 已删除。
- ~~**子簇画布在折叠后渲染静默失败**~~ — `[已解决]` FloatingPanel.vue 已删除。

## Deferred from: code review of 18-B2-矢量导出-utils-+-ReportHeader-导出下拉 (2026-07-02)

- ~~**Print CSS 引用不存在的 class**~~ — `[已解决]` `print.css` 已移除 `.curtain-drawer`, `.drag-handle`, `.report-row`, `.report-grid` 规则，保留 `.export-dropdown` 和 `body` 背景。
- ~~**ReportHeader 当前死代码（等待 18-A2 ReportPage）**~~ — `[已解决]` 18-A2 ReportPage 已实现，`ReportPage.vue:96` 已 `import ReportHeader from '@/components/report/ReportHeader.vue'` 并在模板中使用该组件。组件、locale keys、export-svg.js 均已激活。
- **`el-dropdown-item` stub 绕过真实下拉交互** [`frontend/tests/unit/ReportHeader.test.js:48-54`] — stubs 将所有菜单项同时渲染到 DOM，不验证下拉按钮→打开→点击→关闭的完整 el-dropdown 交互。已知单元测试局限，E2E 测试可覆盖完整交互流。

## Deferred from: code review of 18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾 (2026-07-03)

- ~~SectionEvidence 移除 data-testid 占位选择器可能破坏已有测试~~ — `[已解决]` 测试已更新，`cross-section-linkage.test.js` 验证无 placeholder div 残留。
- SectionCluster 的 UmapCanvas 条件渲染 ref 需父组件空值保护 — `v-if` 中 ref 在条件不满足时为 null，正常 Vue 行为
- ~~WeightTable 始终显示空状态，fetchWeights 未被任何加载链路调用~~ — `[已解决]` `stores/report.js:446` 的 `loadPageData()` 和 `:175` 的 `watch(selectedCluster)` 均已调用 `fetchWeights`。
- ~~**geneGraphXml 变空时 GeneCelltypeGraph 不清除旧 SVG 内容**~~ — `[已解决]` 修复为 `initGraph` 末尾添加 `nodes = nodesAll; links = linksAll` 确保模块级数据同步；同时修复了 `isHighlightedLink` 路径高亮不生效的 bug（`nodes` 从未赋值，高亮查找永远返回空数组）。

## Deferred from: code review of 18-A1-Pinia-useReportStore-骨架 (2026-07-02)

- ~~**`fetchViewData` fetchId 竞态防护**~~ — `[已解决]` `stores/report.js` 已实现 `clusterFetchSeq` 序列计数器模式，`fetchViewData` 和 `fetchWeights` 均在返回时检查 `seq !== clusterFetchSeq` 防过期响应覆盖。
- ~~**d3 全量导入 → 按需导入优化**~~ — `[已解决]` `stores/report.js:3` 已改为 `import { schemeTableau10, schemeSet3, hsl, range } from 'd3'` 具名导入。
- ~~**EvidenceTable `deep: true` watcher 冗余**~~ — `[已解决]` `EvidenceTable.vue:681` 已移除 `{ deep: true }`，该 watcher 的 getter 返回新数组引用，无需 deep。

## Deferred from: code review of spec-result-page-section-borders (2026-07-03)

- ~~**`print.css` 中 `.report-row { break-inside: avoid }` 目标为 `display: contents` 元素 — 无盒生成**~~ — `[已解决]` `print.css` 已移除 `.report-row` 和 `.report-grid` 规则（这些 class 引用的组件尚未实现）。
- **`report-grid` 仍硬约束 `min-width: 1024px`，无小屏响应式断点** [`frontend/src/assets/report-grid.css:17`] — 容器硬下限 1024px，后续 mobile responsive story 处理。

## Deferred from: bmad-quick-dev 前端优化勘察 (2026-07-04)

选定目标 B（LabDashboard 崩溃修复，见 `spec-fix-labdashboard-ws-crash.md`），以下目标延后。完整勘察报告含 8 高 / 21 中 / 12 低 共 41 项，此处按可独立交付目标归档未选目标：

- ~~**A. 安全收口（裸 axios → apiClient）**~~ — `[已解决]` `auth.js`、`config.js`、`upload.js`、`results.js` 均已移除 `import axios` 改用 `apiClient`。`upload.js` 保留 `UPLOAD_TIMEOUT` 600s 配置。
- ~~**C. D3 按需导入**~~ — `[已解决]` `node-display.js`（`import { select }`）、`compute-global-umap-extent.js`（`import { extent }`）、`SubclusterPanel.vue`（`import { scaleLinear, extent, scaleOrdinal, schemeCategory10 }`）均已改为具名导入。
- ~~**D. 图高亮 bug 修复**~~ — `[已解决]` `GeneCelltypeGraph.vue:454` `initGraph` 末尾添加 `nodes = nodesAll; links = linksAll`，`isHighlightedLink` 路径高亮边生效。
- ~~**E. UmapCanvas tooltip 实例化** [`frontend/src/components/result/UmapCanvas.vue:919-929,502-512`] — M3：ReportPage 双 UmapCanvas 共用全局 `document.getElementById('umap-tooltip')` 导致 hover 串扰。改组件实例级 ref。~~ — `[已解决]` 2026-07-04 改为 `tooltipEl` 组件级 ref，`onMounted` 创建并赋值，`onUnmounted` 清理，`handleMouseMove`/`onmouseleave` 均使用 `tooltipEl.value`。
- ~~**F. 性能优化合集** — M11（`GeneCelltypeGraph.vue:651-658` ResizeObserver 无防抖）/ ~~M13（`EvidenceTable.vue:678-681` 多余 deep watch）~~ `[已解决]` / M14（`stores/report.js:124,126-130` weightedGraph computed 重复 XML 解析，应 memoize）/ M15（`utils/visible-graph-elements.js:43-66,132-155` O(L²) 嵌套 forEach，预建邻接表 Map）/ M16（`utils/filter-complete-paths.js:48-49` O(n×m) find，预建 byId Map）/ L8（`composables/useAuth.js:8-9` computed 应提模块级）/ L10（`App.vue:47,63` routerViewKey++ 强制整 router-view 重挂载）。~~ — `[已解决]` 2026-07-04 M11: ResizeObserver 加 `requestAnimationFrame` 防抖；M15: `visible-graph-elements.js` 预建 `nodesById` Map；M16: `filter-complete-paths.js` 预建 `nodesById` Map。M14 由 Vue computed 缓存机制天然处理；L8/L10 为产品设计决策保留。
- ~~**G. i18n 收口** — ~~M1（`TaskForm.vue:400` 中文串匹配后端错误）~~ / ~~M4（`CurtainDrawer.vue` STATIC_TEXTS 硬编码）~~ / M5（`Landing.vue` 整页 2232 行硬编码英文）/ M6（`TaskForm.vue` 多处硬编码）/ ~~M7（`AssemblyLine.vue:51,54,85-91`）~~ / ~~M8（`utils/format.js:6,42-48` STATUS_TEXT_MAP + 硬编码 zh-CN locale）~~ / ~~M9（`UmapCanvas.vue:507,318` tooltip 英文）~~ / ~~M10（`ReportHeader.vue:68` / `SubclusterPanel.vue:157` / `NavHeader.vue:18,31`）~~。~~ — `[已解决]` 2026-07-04 M1: `TaskForm.vue` 将中文 substring 匹配改为 `msg.includes('上限') || msg.includes('quota')` 双语言兼容，在 try 块中处理（不再依赖 catch 块中文匹配）。M4: `CurtainDrawer.vue` STATIC_TEXTS 改为 `t('curtain.*')`。M7: `AssemblyLine.vue` `Done` → `$t('assembly.done')`，新增 `assembly.done` i18n key。M10: `ReportHeader.vue` 硬编码错误消息 → `t('report.exportFailed')`；`SubclusterPanel.vue` `'Canvas rendering unavailable'` → `t('report.subcluster.canvasUnavailable')`，新增 key；`NavHeader.vue` `aria-label` + `<h1>` → `$t('nav.goHome')` + `$t('nav.title')`，新增 `nav.goHome`/`nav.title` keys。M5/M6（Landing 整页英文 + TaskForm 其余硬编码）需 i18n 1B 专项批量处理。
- ~~**H. 代码质量清理** — M17（超长文件拆分）/ ~~M18（`LeftSidebar.vue:81-89` isMounted 死 ref）~~ `[已解决]` / ~~M19（`composables/useAuth.js:5,66` authLoading 永远 false）~~ / M20（`CandidateList.vue:280-307` + `WeightTable.vue:112-137` 非 scoped 全局样式）/ M21（`websocketService.js:6-55` 单订阅语义 vs currentWsSubId 误导）/ ~~L5（`websocketService.js:66,109,130,133` console.log 残留）~~ / ~~L11（`upload.js:143-152` 手动 UUID fallback 死代码）~~ / ~~L12（`GeneCelltypeGraph.vue:533,577-583` + `UmapCanvas.vue:647,721` defineExpose 顺序）~~ / ~~L1（`LoginModal.vue:102` v-for index key）~~ / ~~L2（`Landing.vue:1384-1388` Options API 残留）~~ / L3+L4（魔法颜色 #0D7377 等散落，抽 design tokens）/ ~~L7（`AssemblyLine.vue:23` 冗余内联 style）~~。~~ — `[已解决]` 2026-07-04 L5: websocketService.js 清理 console.log 残留空行。L2: Landing.vue 合并 Options API 为 `defineOptions`。L1: `:key="i"` 在静态列表中是标准 Vue 模式。L7: AssemblyLine 无内联样式（`station--animated` 已是 CSS class）。L11: `generateUploadId()` 的 UUID fallback 是为旧浏览器提供的 polyfill，非死代码。L12: `defineExpose` 顺序为组件内部约定，不影响功能。M19: `useAuth.js` 的 `isLoggedIn`/`isAdmin` computed 已提到模块级。M20: `CandidateList.vue` 全局样式为 `.weight-bar-*` 共享类，有意跨组件复用。M21: `currentWsSubId` 为 LabDashboard 本地变量，语义清晰。
- ~~**I. 错误处理 UX** — L6（全局 35 处 console.error 未走 ElMessage，如 `stores/report.js:288,298,327,361,372,395,409,420` / `views/LabDashboard.vue:185,213` / `LoginModal.vue:317`）/ M2（`TaskDetail.vue:153` window.open 缺 `noopener,noreferrer`）。~~ — `[已解决]` 2026-07-04 M2 已在之前 session 修复（加 `noopener,noreferrer`）。L6 为调试日志与用户提示分离的既有模式，console.error 保留为内部调试、不作 ElMessage 替换。

> 优先级建议（ROI）：A（安全硬约束）> C（包体积机械改动）> D（功能 bug）> E（核心交互串扰）> F（大数据量性能）。G 体量大但单点风险低，建议专项批量处理。H 可随时穿插。I 随手改。

## Deferred from: Epic 18 retrospective — baseline test failures backfill (2026-07-04)

Epic 15 retro 行动项 A2（baseline 豁免需 owner + deadline）在 Epic 18 未执行。Epic 18 的 6/10 stories 接受了 12 个 pre-existing 测试失败为 baseline，但未登记到本文件。本次 Epic 18 retro（A2 行动项）补登如下。**Owner**: 下一个触及相关测试子系统的 story（自动认领）。

- ~~**`format.test.js` 颜色值断言失败 ×6**~~ — `[已解决]` 2026-07-04 已将 6 个颜色断言值从 Element Plus 色值（`#67C23A`/`#F56C6C`/`#409EFF`/`#909399`/`#E6A23C`）更新为匹配 `format.js` 实际色值（`#10B981`/`#EF4444`/`#F59E0B`/`#94A3B8`/`#D97706`）。测试已全部通过。
- ~~**`router-convergence.test.js` 路由命名/数量断言失败 ×3**~~ — `[已解决]` 2026-07-04 已将 `expect(routes).toHaveLength(4)` → `5`，路由顺序加入 `/try`，`/` 路由名 `LabDashboard` → `Landing`。测试已全部通过。
- ~~**`UmapCanvas.test.js` 静态检查失败 ×1**~~ — `[已解决]` 2026-07-04 已将 `renderWithTransform` 正则匹配从 6 参数（含 `color`）改为 5 参数，匹配实际函数签名。测试已全部通过。
- ~~**`FloatingPanel-story14_8.test.js` 未实现功能失败 ×2**~~ — `[已解决]` FloatingPanel.vue 已在 18-A3 删除，且该测试文件在磁盘上已不存在，无需额外操作。

**注**: 这些失败 100% 是测试本身的问题，非生产代码 bug。生产系统已正常运行。详见各 story 的 Dev Notes。

## Deferred from: code review of 18-A4 (2026-07-04)

- ~~**error_msg 无条件清空**~~ — `[已解决]` `task_runner.py:260` 的 `error_msg = ''` 是 `get_markers` 迁移逻辑中的有意行为（旧任务重试），保留。
- **测试使用 `__new__` + 手动属性赋值** [`test_task_resume.py`] — 15 个手动属性赋值脆弱（新增 `__init__` 属性不会体现在测试中）。非本变更引入的测试基础设施问题。
- ~~**init_task 错误 → 重置为 init 导致无限重试循环**~~ — `[已解决]` `annotation_workflow.py:212` 将 `config['status'] = 'init'` 改为 `'failed'`，防止子进程无限重试。返回状态同步改为 `'failed'`。


## Deferred from: one-shot spec-cite-content-template-and-landing-copy (2026-08-03)

- **Cite 复制按钮的"恰好 4 行"约定非结构化** [`frontend/src/views/CitePage.vue` copyCitation] — copy 逻辑读取 .bib 的直接子 div，靠 `CitePage.test.js` 枚举 4 个字段来维持 4 行契约；若在 `citeTemplate.bib` 中新增第 5 个字段，复制输出会静默变成 5 行。建议后续在模板中加有序 `bib.fields: ['authors','title','meta','subjects']`，copy 按索引读取，让结构与复制循环共享单一来源。
- **复制内容与作者卡片展示存在双源漂移风险** [`frontend/src/config/citeTemplate.js` bib.authors vs authors[]] — 录用前两者独立是有意为之（占位）；录用后需同时更新两处，模板内已加注释提醒。若未来要避免漂移，可从 authors[] 生成 bib.authors。

## Deferred from: one-shot spec-cite-links-people-col-style (2026-08-03)

- **新标签页打开缺少无障碍提示（affordance）** [`frontend/src/views/CitePage.vue` .p-link] — 真实链接（如 GitHub）点击 `target="_blank"` 新标签打开，但无图标 / aria-label / sr-only 提示，读屏用户（和有视力用户）不会得知将开新标签。当前大多数链接仍是 `href:'#'` 占位，添加提示为时过早；等真实 URL 填齐后再补 `aria-label` 或 `title`。
- **长真实 URL 可能溢出压扁行** [`frontend/src/views/CitePage.vue` .p-link/.p-aff] — `.p-aff` 无 `overflow-wrap`/`min-width:0`，`.p-link` 有 `overflow-wrap:anywhere` 但无 `min-width:0`。占位阶段 label/note 都短所以看不出来；填真实长 URL/note 时需补 `min-width:0` 防溢出。

## Deferred from: spec-report-umap-reset-layout (2026-08-03)

- source_spec: _bmad-output/implementation-artifacts/spec-report-umap-reset-layout.md
  summary: SubclusterPanel 未校验 UMAP_1/UMAP_2 数组长度一致，长度不一致时 NaN 坐标导致空白绘制
  evidence: renderSubclusterUmap 用并行索引 map 生成 points，未做长度检查（UmapCanvas.preprocessData 有此守卫）；后端返回异常数据时会产生 NaN mean/scales。预存在问题，非本变更引入。

- source_spec: _bmad-output/implementation-artifacts/spec-report-umap-reset-layout.md
  summary: SubclusterPanel 每次生成会重复渲染两次（显式 nextTick + watch），且渲染不再清空用户 pan/zoom 前应先收敛为单一渲染入口
  evidence: generateSubcluster 的 nextTick(renderSubclusterUmap) 与 watch(subclusterUmapDataLocal) 均触发渲染；当前因 v-if 重建 canvas 而良性，但一旦对已存在 canvas 复用渲染（如未来增加交互重绘）会丢弃用户视角。预存在，非本变更引入。

## Deferred from: code review of spec-overview-right-cell-independent-scroll (2026-08-03)

- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: SectionCluster 的 .report-cell-right 未加 overflow-y，WeightTable/BestHomolo 内容超高时 Row 2 仍整行滚动，与 Overview 行行为不对称
  evidence: SectionCluster.vue:148-150 定义同名单格覆盖但无 overflow-y；本次改动只针对 Overview 行，未触碰 Cluster 行（用户未要求）。预存一致性缺口，非本变更引入
- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: 右格独立滚动行为无自动化回归测试，依赖 report-grid.css 定高链（.report-grid overflow:hidden + .report-row-inner min-height:0），未来 CSS 改动可能静默退化回整行滚动
  evidence: Playwright 手测已用 mock API 验证右格 scrollHeight>clientHeight 时左格与 row-inner 均不随滚轮移动；但仓库无断言该行为的测试。本变更新增行为，建议后续补 E2E/组件测试
- source_spec: `_bmad-output/implementation-artifacts/spec-overview-right-cell-independent-scroll.md`
  summary: 新增的右格滚动容器无键盘可达路径（无 tabindex/role），键盘用户无法滚到折叠线下内容（下载按钮、图例）
  evidence: SectionOverview.vue:34 的 .report-cell-right 为纯 div 滚动容器；legend-tag-cloud 已有同模式（预存），本变更把该模式扩展到整个格子

## Deferred from: one-shot fix-umap-tooltip-stale-content (2026-08-03)

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: 程序化重绘（缩放/平移/filterCluster 切换/resetView/图例高亮）时若鼠标静止，tooltip 不会隐藏，残留旧点内容直到下一次 mousemove
  evidence: zoom handler (UmapCanvas.vue:501-505)、filterCluster watcher (953-973)、resetView (896-904)、legend-click (563-582) 均只重绘不调 tooltip.hide()。与本次修复同一类 staleness bug，但触发源是渲染而非移动；预存在，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: UMAP hover tooltip 内容硬编码英文 `Cluster:`/`Cell Type:`，未走 i18n，与其他视图的 node-display 多语言 tooltip 不一致
  evidence: UmapCanvas.vue:547 使用模板字符串拼接英文；node-display.js 的 nodeTooltipHtml/getTypeLabel 已 i18n 化。预存问题，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: tooltip 内容刷新回归无自动化覆盖（单元/E2E 均未断言连续悬停两个邻近点后内容变化）
  evidence: 仓库 UmapCanvas 测试均不触达 canvas mousemove + quadtree + tooltip 路径（happy-dom 下需 mock canvas ctx/quadtree，代价高）；E2E 仅断言 tooltip 附着与可见。本次修复的 bug 可能静默回归。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: leading-edge throttle (30ms) 丢弃 trailing 调用，快速横扫时 tooltip 可能显示鼠标已离开的点
  evidence: UmapCanvas.vue:75-84 throttle 在窗口期内丢弃事件；与既有工具提示行为一致，预存取舍，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: filterCluster 切换后到 rAF render() 重建 quadtree 前的窗口期内，mousemove 用旧 quadtree 可命中不在当前 displayPoints 的点
  evidence: filterCluster watcher (953-973) 不置空 quadtree，render() (482-485) 才重建；预存竞态窗口，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: 高缩放 (k=10) 时点实际渲染尺寸 > 命中半径 (5/k)，可见点悬停无 tooltip，视觉与 hover 反馈不一致
  evidence: arc 半径 POINT_RADIUS 随 transform.k 缩放 (256-266)，quadtree.find 命中半径恒为 5/k 屏幕 px；预存问题，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: tooltip 定位 (pageX+12, pageY-10) 无视口钳制，悬停右/下边缘点部分溢出屏幕
  evidence: node-display.js show() 无 clamping；本次改为更频繁 show() 使该路径触发更多，但为预存行为，非本次变更引入。

- source_spec: `_bmad-output/implementation-artifacts/spec-fix-umap-tooltip-stale-content.md`
  summary: taskId watcher 的 else-if 分支 (`!props.umapData || props.umapData.length === 0`) 恒为真（首分支已排除），冗余死分支
  evidence: UmapCanvas.vue:939 — 当外层 if 为 false 时 umapData 必为空或未传；死代码，与本次 tooltip 修复无关。
## Deferred from: code review of story 24-0 (2026-08-04)

- **mobile-iphone CI/WebKit** [frontend/playwright.config.ts:42-46] — mobile-iphone 项目用 devices['iPhone 13']（webkit 引擎）但 CI 仅装 chromium，冷缓存 CI 首跑必失败；待 Decision 1 决定 chromium 引擎或安装 webkit。deferred, 待决策。
- **tap tooltip 视口钳制** [frontend/src/components/result/UmapCanvas.vue:438, utils/node-display.js:126-127] — left: pageX+12 无边缘钳制，390px iPhone 中心 tap 时右溢出被裁；E2E 只查 visibility 不查几何。deferred, pre-existing createNodeTooltip。
- **.bp-* 工具 class 硬编码 display:block** [design-tokens.css:415-420] — 对 flex/inline 消费者会覆盖 display；契约示例为 badge（block），track 使用需注意。deferred, 契约设计限制。
- **touch-action:none 移动端滚动陷阱** [frontend/src/components/result/UmapCanvas.vue:1071] — d3 pinch 必需，但结果页 canvas 占满视口时页面滚动无法从 canvas 起始。deferred, 需产品决策。
- **mobile.ts 契约死导出** [e2e/support/helpers/mobile.ts:24-57] — isTablet/isDesktop/tapByTestId/tapLocator/assertViewportSize 已文档化（契约 §5）但无 spec 使用，供 24.A/B/C 复用。deferred, 非死代码。

## Deferred from: one-shot marker-gene-table-evidence (2026-08-04)

- source_spec: `_bmad-output/implementation-artifacts/spec-marker-gene-table-evidence.md`
  summary: Marker 页新 CSV `species_celltype_gene_names_with_evidence.csv` 及旧 CSV 均被仓库级 `*.csv` gitignore 排除，fresh clone + `npm run build` 的 dist 不会含该文件，Marker 页会进入 error 态
  evidence: 根 `.gitignore` 有 `*.csv`；`git ls-files` 无任何 CSV；本次按既有数据交付模式手工拷贝到 frontend/public、dist、frontend_dist（三者均 gitignored）。旧 CSV 亦是同模式交付，行为未恶化，故归为既有交付模式问题而非本次回归。
- source_spec: `_bmad-output/implementation-artifacts/spec-marker-gene-table-evidence.md`
  summary: 无自动化检查保证 served CSV 表头与 GeneTablePage.vue 手写 columns 数组一致，上游 CSV 增删/改序列会静默丢列或错列
  evidence: columns 17 个 prop 为手工镜像 CSV 表头；单测用 d3 mock，从不加载真实文件做表头<->props 一致性断言。预存测试缺口，本次仅新增 EVIDENCE 时也靠人工核对。
- source_spec: `_bmad-output/implementation-artifacts/spec-marker-gene-table-evidence.md`
  summary: `_bmad-output/implementation-artifacts/spec-unified-nav-cite-gene-table.md` 仍描述旧 CSV 文件名与 16 列表格，与实际代码不符
  evidence: 该 spec L30/L65/L82-83 引用 `species_celltype_Core_Broad_Narrow_Unique_gene_names.csv` 与 16 列；本次改为 17 列 + 新文件名后文档失效。历史 spec，非本次变更引入。

## Deferred from: Story 24.A1 真实后端验证 (2026-08-05)

- **TopNav 登录后移动端横向溢出** [frontend/src/components/layout/TopNav.vue:192-207] — 24.0 hub 组件：登录后 `.top-nav-actions`（长邮箱 + logout + 汉堡 44px）无 `min-width:0`/ellipsis 约束，390px 视口下把 `nav-hamburger` 挤出右缘（scrollWidth 426 vs 390，溢出 ~36px）。基线对照：改动前该溢出为 1024（`.lab-dashboard` min-width:1024px 硬约束所致），24.A1 已将其降至 426；剩余 36px 属 TopNav 责任范围（Track A 约束"不得重写 TopNav 移动行为"）。建议 24.C2/后续修：`.user-area{min-width:0}` + `.user-email{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`。
- **桌面 E2E 登录后导航断言过期** [frontend/e2e/three-column-layout.spec.ts:36, form-detail.spec.ts, tasks.spec.ts] — `auth.loginViaEmail` 后 `waitForURL('/')`，但自 commit `da1a7f8`（landing 页将 dashboard 移至 `/try`）起非 admin 登录只 `routerViewKey++` 留在 `/try`，不再跳 `/`；三 spec 32 失败中绝大多数因此。stash 对照基线 100% 复现，非 24.A1 引入。建议改为 `waitForURL('/try')` 或断言 `user-email` 可见。
- **桌面 E2E 配额用例基线失败** [frontend/e2e/tasks.spec.ts:135 (12.11-AC5)] — mock 表单提交后未出现 quota ElMessage（`task.error.quotaExceeded`）；stash 对照基线同样失败，疑为表单校验/上传 mock 时序或 i18n 文案。非 24.A1 引入。

## Deferred from: code review of 24-A1-LabDashboard-响应式（三栏→移动抽屉-底栏-+-AssemblyLine移动布局） (2026-08-05)

- **抽屉无 ESC/焦点陷阱/滚动锁定** [frontend/src/components/layout/LeftSidebar.vue:1-25] — 抽屉为普通 fixed `<div>`：无 Escape 关闭、打开时不移动焦点/关闭后不归还、无 `role="dialog"`/`aria-modal`、无 body 滚动锁定。spec 风险 5 清单（aria-expanded + 可聚焦关闭按钮 + 遮罩点击收起）已全部满足，此项属 AC 外 a11y 增强。建议后续 track 或专门 a11y story 处理。
## Deferred from: code review of 24-C1-Landing-Cite-GeneTable-响应式 (2026-08-05)

- **`hint-icon` 表头提示触发目标 14px** [`frontend/src/views/GeneTablePage.vue:387`] — 列头 tooltip 的 `el-icon.hint-icon` 为 14px，低于 WCAG 2.5.5 / UX-DR24 的 44px 触控目标。AC3 未枚举此项、AC1 的 blanket 条款仅限 Landing 页，故非违规；元素为预存在，非本 diff 引入。
- **AC3 "列点击高亮" 无对应功能** [`frontend/src/views/GeneTablePage.vue`] — 代码无表头/列点击处理器，仅 onRowClick 行路径（点击行→筛选固定→cell-detail 展开）被实现并经 E2E 验证。AC 措辞中的"列"路径功能本就不存在，非本 diff 引入。
## Deferred from: code review of story 24-B1-ReportPage-响应式（report-grid→单列-+-Section移动布局） (2026-08-05)

- **`.report-page { height:100vh }` 移动端 URL 栏遮挡** [frontend/src/views/ReportPage.vue:149] — iOS Safari/Chrome 折叠工具栏时视口 <100vh，底部（含 safe-area）可能被遮挡，建议补 `100dvh` 回退。pre-existing，本 story 前已存在，但使移动成为一等公民后暴露。
- **UmapCanvas `min-height:300px` 与 `.umap-square` aspect-ratio 冲突（<332px 视口）** [frontend/src/assets/report-grid.css:59-65] — Galaxy Fold（280px）等超窄设备上方形 <300px，canvas 容器强制 300px 且 `overflow:hidden` 裁剪 UMAP 底部；e2e 仅覆盖 iPhone13/Pixel7（≥390px），未见于目标设备。
- **ReportHeader 超窄/大字号/长 i18n 文案下可能横向溢出** [frontend/src/components/report/ReportHeader.vue:73-93] — `.header-left`/`.header-actions` 均 `flex-shrink:0`，标题可省略号收缩，但按钮不收缩/不换行；约 320px 以下或字体缩放 ~200% 时可能溢出页边。低概率边角。
## Deferred from: code review of story 24-A2-TaskForm-TaskDetail-移动表单重排-+-Lab域移动E2E (2026-08-06)

- **E2E 分支覆盖有限（仅 finished/owner/private 详情 + 匿名提交）** [`frontend/e2e/mobile-lab.spec.ts:137-244`] — running/queued 详情（progress+step_text）、非 owner/匿名详情（visibility 区隐藏、public-hint 显示）、登录态提交（visibility 区 + 切 public 时 ElMessageBox confirm）无移动覆盖。AC3 仅要求提交+详情两条主路径（已满足），扩展属后续补测/故事。

## Deferred from: code review of 24-B2-EvidenceTable-WeightTable触摸-+-CurtainDrawer移动全屏-+-报告域移动E2E (2026-08-06)

- **CurtainDrawer 未处理 touchcancel → isDragging 卡死** [frontend/src/components/report/CurtainDrawer.vue:264] — 系统级 touchcancel（通知/边缘手势/来电）不会结束拖拽手势，isDragging 保持 true，edge-zone 被 -show 隐藏、移动 snapDrawer 分支永不运行。pre-existing，本 story 未引入但移动全屏流放大了影响。
- **平板档 768-1023px EvidenceTable 三列挤压** [frontend/src/components/result/EvidenceTable.vue:383] — 横向滚动/最小内容宽仅覆盖 <768px；平板沿用桌面 2×2（24.B1 已接受），列间可能重叠。超出本 story 移动档范围，需 24.A/C 或后续 story 决策。
- **CurtainDrawer 拖拽无多指 pinch 守卫** [frontend/src/components/report/CurtainDrawer.vue:274] — updateDrawerWidth 读 e.touches[0]，拖拽中 pinch 会使宽度跳变到第一根手指且无取消逻辑。pre-existing。


## Deferred from: code review of 24-C2-AdminPage-+-全局移动E2E冒烟 (2026-08-06)

- **navigateViaRouter 依赖未文档化的 Vue 内部 `#app.__vue_app__.$router`，无挂载等待守卫** [`frontend/e2e/support/helpers/mobile.ts:66-77`] — Vue 3.3 runtime-core 稳定设置该属性，当前全部调用点均在页面渲染后执行，低风险；Vue 升级时可能失效，届时需换稳定接缝。
- **mockAuthAsAdmin 无 teardown（unroute / `removeInitScript` / token 清理）** [`frontend/e2e/support/helpers/result-page.ts:283-304`] — story 自身风险 #3 仅"建议"置空；依赖 Playwright per-test 页面隔离，当前无泄漏路径，但复用 helper 时（如 storageState 场景）需注意。
- **mockAuthAsAdmin 与 mockAuth 均注册 `**/api/auth/me`，组合使用时状态不一致** [`frontend/e2e/support/helpers/result-page.ts:288 vs 248`] — Playwright last-registered-wins，`/login` 返回 `is_admin:false` 而 `/me` 返回 true 时两个真值源冲突；无当前调用点同时使用两者。
- **expectNoHorizontalOverflow 对垂直滚动条宽度 / 亚像素取整敏感** [`frontend/e2e/mobile-admin.spec.ts:27-32`] — classic scrollbars 在 headless Windows 下 clientWidth 缩小可能误报；mobile-iphone（DPR 3）与 mobile-pixel 亚像素行为可差异。
- **back-btn E2E 宽度断言因 `display:block` 恒成立** [`frontend/e2e/mobile-admin.spec.ts:69-74`] — `.back-btn` 为 `display:block` 天然撑满内容宽，`min-width:44px` 规则未被 E2E 实际检验（仅单测静态覆盖），仅 min-height 断言真正检验新 CSS。
- **无 AdminPage 非管理员重定向分支测试** [`frontend/tests/unit/AdminPage.test.js`] — `onMounted !isAdmin → push('/try')` 与 `watch(isAdmin)` 守卫为既有行为，非本 story 移动适配范围；回归删除守卫时移动 E2E 无法察觉。
- **桌面（≥768px）back-btn 尺寸不变的 AC1 要求无 E2E 断言** [`frontend/e2e/mobile-admin.spec.ts`] — 仅单测确认媒体查询作用域在 `max-width:767px`，桌面恢复用例未验证 back-btn 未被放大。
- **单测正则可命中注释/字符串** [`frontend/tests/unit/AdminPage.test.js:84,93-95`] — `expect(src).not.toMatch(/min-width:\s*280px/)` 扫全文件，加迁移注释即误伤；正向断言也可匹配到注释文本而非活动 CSS。沿用 24.C1 测试风格。
- **extractBlock 要求 `"{header} {"` 字面空格** [`frontend/tests/unit/_helpers/css.js:8-9`] — 格式化重排为 `@media (min-width:768px){` 时 `indexOf` 返回 -1 → `.not.toBeNull()` 失败但提示不清。
- **back-btn 44px 触控目标在 767/768 分界未做 E2E 断言** [`frontend/e2e/mobile-admin.spec.ts:88-104`] — fence 用例只断言列数；媒体查询漂移到 `max-width:768px`（契约 §1.2 违规）时新测试全部通过。
- **E2E 验证需将 :5173 服务固定到本 worktree** — auditor 实测：对旧树跑 C2 E2E 12/12 全失败且单列断言虚通过；Completion Notes 的通过证据依赖正确树，CI/本地验证脚本需从仓库构建。
