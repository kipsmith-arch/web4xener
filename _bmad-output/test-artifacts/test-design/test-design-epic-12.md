# Epic 12 测试设计文档 — 用户系统

**生成日期**: 2026-05-25
**模式**: Epic-Level
**史诗**: Epic 12 — 用户系统（Phase 1 → Phase 2 → Phase 3）
**检测栈**: fullstack（Vue 3 + Element Plus / FastAPI / PostgreSQL + Redis）

---

## 1. 风险评估矩阵

### 1.1 风险登记表

| ID | 类别 | 风险描述 | P | I | 分数 | 等级 | 缓解措施 | 责任人 |
|----|------|---------|---|---|------|------|---------|-------|
| SEC-001 | SEC | JWT_SECRET 硬编码弱密钥 `"XENER"`，可伪造任意 token | 3 | 3 | **9** | 🔴 BLOCK | 使用密码学安全的随机密钥，通过环境变量注入 | 开发团队 |
| OPS-001 | OPS | SMTP 配置为空，非管理员 send-code 返回 500，邮件功能不可用 | 3 | 2 | **6** | 🟠 MITIGATE | 部署前配置 SMTP 凭据；dev 环境使用 logsmtp 模拟 | DevOps |
| BUS-003 | BUS | Redis 重启丢失验证码和黑名单，所有待验证 code 失效，已登出 token 失效 | 3 | 2 | **6** | 🟠 MITIGATE | 增加 Redis 持久化配置（RDB/AOF）；文档说明重启影响 | 开发团队 |
| TECH-003 | TECH | YAML/PG 双写不一致：`create_task` 先写 YAML 再异步写 PG，PG 失败时 PG 无此任务但 YAML 存在 | 2 | 2 | **4** | 🟡 MONITOR | 增加 PG 写入重试；启动时 cron 校验 YAML/PG 一致性 | 开发团队 |
| SEC-002 | SEC | Redis 不可用时跳过黑名单检查，已登出 token 仍有效 | 2 | 2 | **4** | 🟡 MONITOR | 已有降级（记录警告日志）；暂无修复必要 | 架构师 |
| BUS-002 | BUS | 公共账户配额竞争：同时提交时两个请求都通过 count=9 检查，导致超限 | 2 | 1 | **2** | 🟢 DOCUMENT | 原子 INCR + 检查修复已合入；TestClient 验证 | 开发团队 |
| TECH-001 | TECH | tasks.spec.ts 无 API mock，依赖真实后端状态，CI 中不可靠 | 3 | 1 | **3** | 🟢 DOCUMENT | 为 tasks.spec.ts 添加 page.route() mock | QA |
| TECH-002 | TECH | visibility 切换后无响应断言，测试无法捕获后端错误 | 3 | 1 | **3** | 🟢 DOCUMENT | 添加 waitForResponse + 可见性文本断言 | QA |

### 1.2 风险分布

| 等级 | 数量 | 行动 |
|------|------|------|
| 🔴 BLOCK (9) | 1 | 必须修复后才能发布 |
| 🟠 MITIGATE (6-8) | 2 | 应在发布前缓解 |
| 🟡 MONITOR (4-5) | 2 | 持续观察 |
| 🟢 DOCUMENT (1-3) | 3 | 文档化已知问题 |

---

## 2. 覆盖矩阵

### 2.1 现有测试覆盖

| Story | FR | 现有 API 测试 | 现有 E2E 测试 | 覆盖状态 |
|-------|----|--------------|--------------|---------|
| 12.1 PG/Redis 初始化 | FR-USER-1 | — | — | ❌ 无测试 |
| 12.2 send-code | FR-USER-2/3/13/15 | test_health.py: send-code 邮箱校验 | login.spec.ts: 邮箱输入/验证码/格式校验 | ⚠️ 部分覆盖 |
| 12.3 login/logout | FR-USER-2/3/4/13 | test_auth_edge_cases.py: token 生命周期/边缘场景 | login.spec.ts: 登录流程/auth.spec.ts: 状态持久化 | ⚠️ 有 gap |
| 12.4 认证中间件 | FR-USER-4/5 | test_auth_edge_cases.py: me/过期/invalid token | — | ⚠️ Redis 降级未测 |
| 12.5 可见性切换 | FR-USER-6/7 | test_admin_roles.py: 权限基础 | task-visibility.spec.ts | ⚠️ 切换断言缺失 |
| 12.6 任务配额 | FR-USER-9 | — | — | ❌ 无测试 |
| 12.7 过期清理 | FR-USER-10/11/12 | — | — | ❌ 无测试 |
| 12.8 管理员后台 | FR-USER-3/14 | test_admin_roles.py: is_admin flag | admin.spec.ts | ✅ 基本覆盖 |
| 12.9 登录弹窗 | UX-DR-01/02/09 | — | login.spec.ts | ✅ 基本覆盖 |
| 12.10 任务列表区分 | FR-USER-8, UX-DR-05/06 | — | task-visibility.spec.ts | ⚠️ 部分覆盖 |
| 12.11 任务提交增强 | UX-DR-03/04/08 | — | tasks.spec.ts | ⚠️ 无 mock |
| 12.12 YAML 迁移 | AR-04 | — | — | ❌ 无测试 |
| 12.13 TaskInfo 字段 | — | — | — | ❌ 无测试 |
| 12.14 角色过滤 | FR-USER-5/8 | — | task-visibility.spec.ts | ⚠️ 部分覆盖 |

### 2.2 补充测试设计（按优先级）

#### P0 — 关键路径（必须补充）

| ID | Story | 场景 | 级别 | 测试描述 | 现有状态 |
|----|-------|------|------|---------|---------|
| TC-P0-01 | 12.3 | **登出后 token 应被拒绝** | API | 完整流程：send-code → login → logout → 用同一 token 调用 /me → 401 | ❌ 缺失（test_auth_edge_cases.py 只测了直接调用/logout 无 token） |
| TC-P0-02 | 12.4 | **Redis 降级时认证中间件不阻塞** | API | mock Redis 不可用，携带有效 JWT 调用受保护端点 → 200 | ❌ 缺失 |
| TC-P0-03 | 12.6 | **公共账户超限自动删除最旧任务** | API | 创建 10 个公共任务 → 提交第 11 个 → 自动删除最旧任务且成功创建 | ❌ 缺失 |
| TC-P0-04 | 12.6 | **个人账户超限返回错误** | API | 创建 10 个个人任务 → 提交第 11 个 → 400 "任务数量已达上限" | ❌ 缺失 |
| TC-P0-05 | 12.14 | **未登录用户仅见 public 任务** | API | GET /api/tasks 无认证 → 只返回 visibility=public 的任务 | ❌ 缺失 |
| TC-P0-06 | 12.14 | **登录用户见 public + 自己的 private** | API | GET /api/tasks 带认证 → 返回 public + 自己的 private，不含他人 private | ❌ 缺失 |
| TC-P0-07 | 12.14 | **管理员见全部任务** | API | 管理员 GET /api/tasks → 返回全部任务含 owner_email | ❌ 缺失 |
| TC-P0-08 | 12.5 | **非所有者无法切换可见性** | API | 用户 A 的 token 尝试 PATCH 用户 B 的任务 → 403 | ❌ 缺失 |
| TC-P0-09 | 12.3 | **管理员密码登录完整流程** | API | send-code(管理员邮箱) → login(管理员密码) → /me 含 is_admin=true | ❌ 缺失 |
| TC-P0-10 | 12.5 | **visibility 切换后断言验证** | E2E | 点击 visibility-switch → waitForResponse → 验证可见性文本/标签更新 | ❌ 缺失（task-visibility.spec.ts 点击后无断言） |
| TC-P0-11 | 12.9 | **登录失败显示统一错误提示** | E2E | 输入错误验证码 → 点击登录 → 页面显示"验证码错误或已过期" | ❌ 缺失（login.spec.ts 无负面场景） |

#### P1 — 重要路径（应补充）

| ID | Story | 场景 | 级别 | 测试描述 | 现有状态 |
|----|-------|------|------|---------|---------|
| TC-P1-01 | 12.7 | **过期任务自动删除** | API | finished 状态任务 >7天 → 清理服务删除 PG 记录 + 工作区 | ❌ 缺失 |
| TC-P1-02 | 12.7 | **running 任务不清理** | API | running 状态 >7天 → 不清除 | ❌ 缺失 |
| TC-P1-03 | 12.12 | **YAML 迁移幂等性** | API | 迁移脚本重复执行 → 已存在的 label 跳过，不产生重复 | ❌ 缺失 |
| TC-P1-04 | 12.12 | **队列重建从 PG 读取** | API | 启动时从 tasks 表查 queued/running 任务重建队列 | ❌ 缺失 |
| TC-P1-05 | 12.10 | **任务卡片色调区分** | E2E | public 任务灰色左边框(CBD5E0)，private 蓝色左边框(1E3A5F) + 背景(EBF4FF) | ❌ 缺失 |
| TC-P1-06 | 12.10 | **私有任务 toggle 对所有者可见** | E2E | 登录用户查看自己的 private 任务 → 卡片上显示 visibility-switch | ❌ 缺失 |
| TC-P1-07 | 12.11 | **提交窗口可见性 toggle** | E2E | 登录用户打开提交窗口 → 显示 visibility toggle 默认 private | ❌ 缺失 |
| TC-P1-08 | 12.11 | **公共账户提交提示文案** | E2E | 未登录打开提交窗口 → 显示"未登录状态下提交的任务为公共任务"提示 | ❌ 缺失 |
| TC-P1-09 | 12.9 | **登出后保留当前页面** | E2E | 登录→导航→登出→页面不刷新，登录按钮恢复 | ❌ 缺失（auth.spec.ts 只测了/主页） |
| TC-P1-10 | 12.7 | **private 任务过期前邮件通知** | API | 距过期 3 天/1 天 → 调用 email_service 发送通知 | ❌ 缺失 |

#### P2 — 辅助功能（建议补充）

| ID | Story | 场景 | 级别 | 测试描述 | 现有状态 |
|----|-------|------|------|---------|---------|
| TC-P2-01 | 12.3 | **send-code 频率限制** | API | 60s 内重复调用 send-code → 400 "请稍后再试" | ❌ 缺失 |
| TC-P2-02 | 12.3 | **login 频率限制** | API | 同一邮箱 5次/分钟后 → 429 | ❌ 缺失 |
| TC-P2-03 | 12.2 | **管理员邮箱 send-code 不发送邮件** | API | 管理员邮箱调用 send-code → 不调用 email_service | ❌ 缺失 |
| TC-P2-04 | 12.4 | **黑名单中的 token 视为未认证** | API | 登出的 token 调用 /me → 401 | ❌ 缺失 |
| TC-P2-05 | 12.12 | **PG 中 orphaned 任务标记** | API | PG 有记录但工作区不存在 → 标记 status=failed error_msg="工作区丢失" | ❌ 缺失 |
| TC-P2-06 | 12.1 | **数据库连接失败退出** | API | DATABASE_URL 错误 → sys.exit(1) | ❌ 缺失 |
| TC-P2-07 | 12.11 | **toggle public 确认弹窗** | E2E | private→public 切换时弹出确认提示 | ❌ 缺失 |

#### P3 — 边缘场景（可选）

| ID | Story | 场景 | 级别 | 测试描述 | 现有状态 |
|----|-------|------|------|---------|---------|
| TC-P3-01 | 12.3 | **验证码 GETDEL 原子性竞争** | API | 并发两次 login 用同一 code → 只有一次成功 | ❌ 缺失 |
| TC-P3-02 | 12.6 | **管理员配额限制** | API | 管理员也受 10 任务上限限制 | ❌ 缺失 |
| TC-P3-03 | 12.7 | **清理空操作** | API | 无可清理任务时清理服务正常运行 | ❌ 缺失 |
| TC-P3-04 | 12.10 | **空列表显示"暂无任务"** | E2E | 无任务时页面显示空状态提示 | ❌ 缺失 |
| TC-P3-05 | 12.5 | **YAML-only 旧任务可见性切换** | API | 旧任务（PG 无记录但 YAML 存在）→ PATCH 可见性 → 自动创建 PG 记录 | ❌ 缺失 |
| TC-P3-06 | 12.2 | **send-code 邮箱超长** | API | 邮箱 >254 字符 → 400 | ❌ 缺失 |

---

## 3. 执行策略

### 3.1 CI/CD 集成

| 触发 | 范围 | 时间预算 |
|------|------|---------|
| **PR** | P0 API 测试 + P0 E2E（@smoke） | < 5 min |
| **Nightly** | P0 + P1 全部 | < 15 min |
| **Weekly** | 全量回归 (P0-P3) | < 30 min |

### 3.2 新增测试文件建议

```
backend/tests/api/
├── test_auth_edge_cases.py   # 已存在 — 补充 Redis 降级/黑名单/require_auth
├── test_admin_roles.py        # 已存在 — 扩展管理员/非管理员角色测试
├── test_task_quota.py         # 新增 — 配额管理（P0）
├── test_task_visibility.py    # 新增 — 可见性切换 + 角色过滤（P0）
├── test_cleanup_service.py    # 新增 — 过期清理（P1）
├── test_yaml_migration.py     # 新增 — YAML 迁移（P1）
├── test_redis_degradation.py  # 新增 — Redis 降级（P0）
└── test_auth_flow.py          # 新增 — 完整认证流程（P0）

frontend/e2e/
├── login.spec.ts              # 已存在 — 补充负面场景 + 错误提示验证
├── auth.spec.ts               # 已存在 — 补充跨页面导航后登出验证
├── task-visibility.spec.ts    # 已存在 — 补充 visibility 切换断言
├── tasks.spec.ts              # 已存在 — 补充 API mock + @smoke 标签
└── task-quota.spec.ts         # 新增 — 前端配额提示验证（P2）
```

### 3.3 E2E 测试增强

**task-visibility.spec.ts** — 补充 visibility 切换断言：
```typescript
test('@regression should toggle task visibility from public to private', async ({ page }) => {
  await expect(page.getByTestId('visibility-tag').first()).toHaveText('公开');
  const responsePromise = page.waitForResponse('**/api/tasks/*/visibility');
  await page.getByTestId('visibility-switch').first().click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  await expect(page.getByTestId('visibility-tag').first()).toHaveText('私有');
});
```

**login.spec.ts** — 补充负面场景：
```typescript
test('should show error on wrong verification code', async ({ page }) => {
  // ... 邮箱输入 + 发送验证码 ...
  await page.getByTestId('code-input-0').fill('0');
  // fill all 6 digits with invalid code
  await page.getByTestId('login-btn').click();
  await expect(page.getByTestId('login-error')).toHaveText('验证码错误或已过期');
});
```

**tasks.spec.ts** — 补充 API mock + 标签：
```typescript
test('@smoke should display task list with mock data', async ({ page, auth }) => {
  await page.route('**/api/tasks', async (route) => {
    await route.fulfill({ json: { tasks: [] } });
  });
  await auth.loginViaEmail('test@xener.dev');
  await expect(page.getByTestId('task-cards')).toBeVisible();
});
```

---

## 4. 资源估算

| 优先级 | 新增测试数 | 修改文件数 | 估算工时 |
|--------|-----------|-----------|---------|
| P0 | 11 | 6 | ~10–15 h |
| P1 | 10 | 5 | ~8–12 h |
| P2 | 7 | 4 | ~4–8 h |
| P3 | 6 | 2 | ~2–4 h |
| **总计** | **34** | **+8 新增** | **~24–39 h** |

---

## 5. 质量门禁

| 门禁 | 阈值 | 验证方式 |
|------|------|---------|
| P0 通过率 | 100% | CI 门禁，失败阻断合并 |
| P1 通过率 | ≥ 95% | Nightly 报告 |
| 新增测试总数 | ≥ 20 | 覆盖率报告 |
| API 测试 Redis mock | 100% 覆盖 | 不允许直连 Redis 的 API 测试 |
| E2E 无硬等待 | 0 硬等待 | lint 检查 `page.waitFor(timeout)` |
| SEC-001 修复 | JWT_SECRET 不为 "XENER" | 代码审查 + 环境变量检查 |
| HIGH 违规 | 0 | 下一轮 test-review 确认 |

---

## 6. 测试数据需求

| 数据需求 | 用途 | 方案 |
|---------|------|------|
| 测试邮箱 | send-code/login 测试 | factories.ts createUser() 动态生成 |
| 管理员密码 | 管理员登录测试 | pytest fixture mock ADMIN_PASSWORD_HASH |
| 测试 JWT | token 生命周期测试 | 直接 jwt.encode 生成 |
| 过期 token | token 过期测试 | payload exp 设为过去时间 |
| mock Redis | Redis 降级测试 | pytest monkeypatch get_redis() → None |
| mock SMTP | send-code 测试 | mock email_service.send_verification_code |

---

## 7. 现有问题汇总

| # | 严重度 | 问题 | 涉及文件 | 建议修复 PR |
|---|--------|------|---------|-----------|
| 1 | HIGH | JWT_SECRET 硬编码弱密钥 | .env | 单独 PR：配置加固 |
| 2 | MEDIUM | visibility 切换后无断言 | task-visibility.spec.ts | 随本测试设计修复 |
| 3 | MEDIUM | 缺少负面 E2E 场景 | login.spec.ts | 随本测试设计修复 |
| 4 | MEDIUM | admin_roles 覆盖严重不足 | test_admin_roles.py | 随本测试设计修复 |
| 5 | LOW | tasks.spec.ts 无 API mock | tasks.spec.ts | 随本测试设计修复 |
| 6 | LOW | 硬编码邮箱并行碰撞 | 全部 E2E | CI 环境使用动态邮箱 |
| 7 | LOW | tasks.spec.ts 缺少标签 | tasks.spec.ts | 随本测试设计修复 |
| 8 | LOW | 缺少 Redis 黑名单测试 | test_auth_edge_cases.py | 随本测试设计修复 |

---

## 8. 补充建议

1. **测试数据工厂增强**：`factories.ts` 除 `createUser()/createTask()` 外，补充 `createTaskList(count, overrides)` 批量生成
2. **fixture 增强**：`fixtures/index.ts` 补充 `authenticatedUser` fixture，封装 login + token 注入
3. **Redis mock 工具**：pytest 创建 `mock_redis` fixture 用于无需真实 Redis 的测试
4. **并行动态邮箱**：在 `playwright.config.ts` 中添加 project 级别的唯一邮箱生成逻辑
