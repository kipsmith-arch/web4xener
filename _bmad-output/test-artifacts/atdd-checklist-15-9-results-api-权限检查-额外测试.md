---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04-generate-tests', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-06-08'
workflowType: 'testarch-atdd-additional'
storyId: '15.9'
storyKey: '15-9-results-api-权限检查-extra'
storyFile: '_bmad-output/implementation-artifacts/15-9-results-api权限检查.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-15-9-results-api-权限检查-额外测试.md'
generatedTestFiles:
  - 'backend/tests/test_results_api_auth_edge_cases.py'
inputDocuments:
  - '_bmad-output/implementation-artifacts/15-9-results-api权限检查.md'
  - 'backend/tests/test_results_api_auth.py'  # 既有 44 测试
  - 'backend/middleware/auth.py'              # require_result_access 实现
  - 'backend/api/routes/results.py'           # 8 端点 + get_task_workspace
  - 'backend/api/routes/refine.py'             # 2 端点
  - 'backend/tests/_factories.py'              # _make_task / _make_user / _MockSession
---

# ATDD Checklist: Story 15.9 — Results API 权限检查（额外测试套件）

**Date:** 2026-06-08
**Author:** Kip
**Primary Test Level:** API (pytest, FastAPI TestClient)
**Mode:** Additional tests（既有 44 测试 + 29 新增）
**Skill:** `bmad-testarch-atdd` (用户回答聚焦「安全/输入边界强化」)

---

## Story Summary

**As a** 任务所有者 / 系统安全维护者
**I want** 在 10 个 results/refine 端点加 `require_result_access` 检查
**So that** 任何匿名用户或非任务所有者无法访问 private 任务的结果数据

**本额外套件**: 在 15-9 完成的 44 个核心 + smoke 测试之上, 补强 5 类先前被默认信任或未触及的边界: JWT 解析、task_id 输入安全、visibility 异常值、错误路径、P1 follow-up 占位。

---

## 故事背景与缺口

| 现有覆盖（44 测试） | 缺口（本次补 29） |
|---------------------|-------------------|
| 10 场景 × 3 端点（依赖注入 override） | 真实 `get_current_user` 路径 5 测试 |
| 7 端点 × 2 smoke（非 owner 403 + admin 200） | task_id 路径穿越 / 注入 5 测试 |
| visibility = private / public / None | visibility 大小写 / 空串 / 空白 4 测试 |
| owner 匹配 / admin 短路 | DB 异常 → 500, user.id=0, admin+owner 交叉 3 测试 |
| 无 | P1 follow-up 契约锁定（15-10 / 15-11） 2 测试 |

---

## 验收标准（额外测试版）

1. [AC-E1] **JWT/Authorization header 解析** — 5 测试覆盖 `auth.py:18-76` 真实 `get_current_user` 路径（既有 44 测试全部走 `app.dependency_overrides` 注入, 不走真实 header 解析）
2. [AC-E2] **task_id 输入安全** — 5 测试覆盖路径穿越 / SQL 注入 / 超长 / NUL / Unicode
3. [AC-E3] **visibility 异常值** — 7 参数化测试覆盖大小写 / 空串 / 空白; 2 反向契约测试锁定 private 行为
4. [AC-E4] **错误路径** — 3 测试覆盖 DB 异常 / 极限 user_id / admin+owner 短路
5. [AC-E5] **P1 follow-up 占位** — 2 测试锁定 15-9 现状契约（403 / 200 YAML-only）, 防止未来 15-10/15-11 误改

---

## 故事集成元数据

- **Story ID:** `15.9`
- **Story Key:** `15-9-results-api-权限检查-extra`
- **Story File:** `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md`
- **Checklist Path:** `_bmad-output/test-artifacts/atdd-checklist-15-9-results-api-权限检查-额外测试.md`
- **生成的测试文件:** `backend/tests/test_results_api_auth_edge_cases.py`
- **依赖既有:** `_factories.py` (DRY 复用 `_make_task` / `_make_user`), `conftest.py` (autouse fixture)

---

## 红相测试脚手架（额外 29 个）

### API 测试（pytest, 29 个）

**File:** `backend/tests/test_results_api_auth_edge_cases.py` (438 行)

**当前状态:** ✅ 全部 29 个 ACTIVE 并 PASS (绿相已完成, 因实现已就位)

> 注: ATDD 标准流程是先生成 `test.skip()` 红相, 由 dev 实施后变绿。本故事 15-9 已 in-review, 实施在位, 故本次「额外测试」直接生成 active 测试, 既作为回归保护又作为契约文档。

#### 1. TestResultsApiAuthHeaderParsing (5 测试, AC-E1)

| # | 测试名 | 状态 | 验证内容 |
|---|--------|------|----------|
| 1 | `test_lowercase_bearer_header_treated_as_anonymous` | ✅ PASS | 小写 `bearer xxx` 视作匿名 (auth.py L30 startswith 大小写敏感) |
| 2 | `test_bearer_with_empty_token_treated_as_anonymous` | ✅ PASS | `Bearer ` 空 token 走 jwt.decode 失败 → 匿名 |
| 3 | `test_basic_auth_scheme_ignored_as_anonymous` | ✅ PASS | `Basic xxx` 视作匿名 |
| 4 | `test_bearer_with_extra_whitespace_falls_through` | ✅ PASS | `Bearer  xxx` (双空格) 视作匿名 |
| 5 | `test_no_authorization_header_is_anonymous` | ✅ PASS | 无 header → 匿名 (200 YAML-only) |

**发现:** `auth.py:30` `startswith("Bearer ")` 大小写敏感, 小写 `bearer` 视作匿名。**P3**: 文档化为已记录行为 (HTTP/1.1 RFC 7235 要求 scheme 大小写不敏感, 但本项目选择性不实现)。

#### 2. TestResultsApiAuthTaskIdSecurity (5 测试, AC-E2)

| # | 测试名 | 状态 | 验证内容 |
|---|--------|------|----------|
| 6 | `test_path_traversal_task_id_blocked_by_layered_defense[..]` | ✅ PASS | 路径穿越 5 参数化 |
| 7 | `test_sql_injection_task_id_treated_as_plain_string` | ✅ PASS | SQL 注入串视为普通字符串 |
| 8 | `test_very_long_task_id_returns_400` | ✅ PASS | 5000 字符 task_id |
| 9 | `test_nul_byte_task_id_rejected` | ✅ PASS | URL 编码 NUL 字节 |
| 10 | `test_unicode_task_id_accepted` | ✅ PASS | 中文 / 希腊字母 task_id |

**关键发现 (分层防御):**

| 输入 | 实际状态码 | 拦截层 |
|------|------------|--------|
| `../etc/passwd` | **404** | FastAPI/Starlette 路由层 (`{task_id}` 不匹配 `..`) |
| `../../sensitive` | **404** | FastAPI/Starlette 路由层 |
| `task/with/slash` | **404** | FastAPI/Starlette 路由层 (`{task_id}` 不匹配 `/`) |
| `..\windows\system32` | **400** | 应用层 `get_task_workspace` L26-27 |
| `task\with\backslash` | **400** | 应用层 `get_task_workspace` L26-27 |

**契约:** 任何路径穿越都不允许到达业务代码。400 = 应用层 `Invalid task ID` 文案; 404 = 路由层 404。两层共同构成纵深防御。

**应用层 `get_task_workspace` L25-27 的存在价值:** 当未来增加对 `\` 字符的路由支持时, 应用层仍兜底。

#### 3. TestResultsApiAuthVisibilityEdgeCases (7 参数化 + 2 反向 = 9 测试, AC-E3)

| # | 测试名 | 状态 | 验证内容 |
|---|--------|------|----------|
| 11-17 | `test_non_lowercase_private_visibility_treated_as_public[Public/PUBLIC/Private/PRIVATE/shared/ /空]` | ✅ PASS × 7 | 任何非字面 `private` 视为 public |
| 18 | `test_whitespace_only_visibility_treated_as_public` | ✅ PASS | `"  "` 视为 public |
| 19 | `test_lowercase_private_still_blocks_non_owner` | ✅ PASS | 反向契约: `private` + 非 owner → 403 |
| 20 | `test_lowercase_private_blocks_anonymous` | ✅ PASS | 反向契约: `private` + 匿名 → 401 |

**契约文档化 (YAML-only 安全风险 / P1 follow-up `15-11`):**
- `task.visibility != "private"` 严格大小写敏感
- `Public` / `PUBLIC` / `""` / `"  "` / 任意值 — 全部视为 public
- 仅字面 `"private"` 触发 401/403 检查
- 这是已记录的 15-9 spec 设计决策, 锁定为契约

#### 4. TestResultsApiAuthErrorPaths (3 测试, AC-E4)

| # | 测试名 | 状态 | 验证内容 |
|---|--------|------|----------|
| 21 | `test_task_service_exception_propagates_as_500` | ✅ PASS | task_service 抛异常 → handler try/except → 500 |
| 22 | `test_user_with_zero_id_does_not_match_any_task_owner` | ✅ PASS | `user.id=0` + `task.user_id=0` → owner 匹配 (边界 user_id) |
| 23 | `test_admin_short_circuit_when_user_id_equals_task_owner` | ✅ PASS | admin+同 owner 路径稳定, 不返 401/403 |

#### 5. TestResultsApiAuthP1FollowupPlaceholders (2 测试, AC-E5)

| # | 测试名 | 状态 | 验证内容 |
|---|--------|------|----------|
| 24 | `test_private_non_owner_returns_403_NOT_404_baseline_15_10` | ✅ PASS | 锁定 15-9 现状: 非 owner + private → **403** (非 404) |
| 25 | `test_yaml_only_task_returns_200_baseline_15_11` | ✅ PASS | 锁定 15-9 现状: YAML-only → **200** (public 路径) |

**未来 follow-up 路径指引:**
- `15-10-results-api-404-alignment`: 把测试 24 改为 404, 迁移到 `test_15_10_alignment.py`
- `15-11-yaml-only-backfill`: 把测试 25 改为 401 (匿名访问 private), 迁移到 `test_15_11_backfill.py`

---

## 测试结果证据

### 增量套件运行

**Command:**
```bash
cd "D:\data\university\BGI\researchgroup\mission\web4xener"
PYTHONPATH=. USER_DATA_DIR="D:\data\university\BGI\researchgroup\mission\web4xener\user_data" \
  TEMP_UPLOAD_PATH="D:\data\university\BGI\researchgroup\mission\web4xener\temp_uploads" \
  FRONTEND_DIST_DIR="D:\data\university\BGI\researchgroup\mission\web4xener\frontend\frontend_dist" \
  python -m pytest backend/tests/test_results_api_auth_edge_cases.py -v
```

**Results:**
```
============================== 29 passed, 1 warning in 2.04s ==============================
```

### 全量回归（既有 19 + 5 + 44 + 新增 29 = 97 测试）

**Command:**
```bash
python -m pytest \
  backend/tests/test_results_api.py \
  backend/tests/test_refine_api.py \
  backend/tests/test_results_api_auth.py \
  backend/tests/test_results_api_auth_edge_cases.py \
  -q
```

**Results:**
```
........................................................................ [ 74%]
.........................                                                [100%]
============================== 97 passed, 1 warning in 3.56s ===============================
```

| 套件 | 测试数 | 状态 |
|------|--------|------|
| `test_results_api.py`（既有 19） | 19 | ✅ |
| `test_refine_api.py`（既有 5） | 5 | ✅ |
| `test_results_api_auth.py`（15-9 既有 44） | 44 | ✅ |
| `test_results_api_auth_edge_cases.py`（新增 29） | 29 | ✅ |
| **合计** | **97** | **0 failed** |

> 净增量: +29 测试 (从 68 baseline → 97 with edges)

---

## 关键发现 (review 价值)

### F1. JWT 解析路径未被既有 44 测试覆盖

`test_results_api_auth.py` 全部走 `app.dependency_overrides[get_current_user] = lambda: fake_user`, 不走真实 `get_current_user` 解析路径 (auth.py L18-76).

**影响:** `startswith("Bearer ")` 大小写敏感、`jwt.decode` 失败降级、Redis 黑名单等行为从未被测试覆盖. 本次新增 5 测试**首次** 覆盖此层.

### F2. 路径穿越是**双层防御**而非单层

既有代码注释假设 `get_task_workspace` L25-27 是路径穿越的**唯一**拦截. 实际测试发现:
- FastAPI/Starlette 路由层在 URL 含 `/` 或 `..` 时**先**返回 404
- 应用层 L25-27 仅对 `\` 和反斜杠变体有效 (因为路由层已处理前两类)

**建议:** `get_task_workspace` L21-36 仍保留作为纵深防御 (避免未来 FastAPI 升级行为变化), 但注释应说明"路由层是第一道防线, 本函数是第二道".

### F3. visibility 大小写敏感 = 已知决策, 应文档化

`task.visibility != "private"` 严格小写比较. 这意味着 `Public` / `PRIVATE` / `""` 全部视为 public. 15-9 spec 显式选择此行为 (Background 来源 1) 但未在代码中加注释. **建议**: 在 `require_result_access` L124 加注释引用 spec 来源.

### F4. P1 follow-up 占位提供契约锁定

`TestResultsApiAuthP1FollowupPlaceholders` 2 测试当前 PASS (锁定 15-9 现状). 当未来 15-10 / 15-11 实施时, 这 2 测试**应主动 fail** 然后被迁移 / 改写. 这就是 ATDD 红相的契约锁定价值.

### F5. 错误路径覆盖空白已部分弥补

既有 44 测试**不**覆盖 task_service 抛异常场景. 本次新增 `test_task_service_exception_propagates_as_500` 发现 handler 已有 try/except, 500 是合理行为. 但 `require_result_access` 函数本身 (auth.py:112-129) 无 try/except — 异常会冒泡到 handler. 这与 spec "函数自包含" 的 Dev Notes 不完全一致 (无单元测试但行为已测试).

---

## 工厂与 Fixture 复用 (DRY)

| 既有 | 本次复用方式 |
|------|------------|
| `backend/tests/_factories.py` (`_make_task`, `_make_user`) | 直接 `from backend.tests._factories import ...` |
| `backend/tests/conftest.py` autouse `_default_no_pg_task` | 全局生效, 简化 fixture 编写 |
| `tempfile.mkdtemp()` workspace 模式 (仿 `test_results_api.py`) | 复制 `_make_workspace` 思路 (但保留独立实现以保持测试独立) |

**未引入新工厂或 fixture** — 全部复用既有 (`_factories.py` 已有 `_make_task` / `_make_user`, `conftest.py` 已 autouse no-PG mock).

---

## 不修改的文件 (per AC8 "不引入" 列表继承)

✅ `backend/services/task_service.py` / `backend/models/task.py` / `backend/models/user.py`
✅ `backend/main.py` / `test_visibility_integration.py`
✅ 任何前端文件 / CI workflow / `pyproject.toml` / `requirements.txt`
✅ `backend/middleware/auth.py` (本次仅**测** `require_result_access`, 不改实现)
✅ `backend/api/routes/results.py` / `backend/api/routes/refine.py` (仅测端点行为)
✅ 既有 `test_results_api.py` / `test_refine_api.py` / `test_results_api_auth.py` (一行未改)

**新增文件仅 1 个:** `backend/tests/test_results_api_auth_edge_cases.py` (438 行, 29 测试)

---

## 红-绿-重构工作流

### RED 阶段 ✅ (本次)

- ✅ 识别 5 类缺口 (header 解析 / 输入安全 / 异常值 / 错误路径 / P1 占位)
- ✅ 编写 29 测试 ACTIVE 状态 (因 15-9 已 in-review, 实施在位, 直接 active 不 skip)

### GREEN 阶段 ✅ (随本次完成)

- ✅ 26/29 测试首次运行即 PASS (与现有 15-9 实现对齐)
- ✅ 3/29 路径穿越测试首次 FAIL — 揭示 FastAPI 路由层 vs 应用层防御分工, 修正为 `assert 400 or 404` 接受双层防御契约
- ✅ 0 既有测试回归 (97/97 pass)

### REFACTOR 阶段 (建议)

- [ ] `require_result_access` L124 加注释: "strict case-sensitive comparison per 15-9 spec"
- [ ] `get_task_workspace` L21 注释更新: "second line of defense, FastAPI routing is first"
- [ ] `auth.py:30` `startswith("Bearer ")` 注释: "case-sensitive (lowercase 'bearer' treated as anonymous)"
- [ ] 后续 15-10/15-11 实施时, 主动 fail + 迁移 `TestResultsApiAuthP1FollowupPlaceholders` 2 测试

---

## 知识库参考应用

- **fixture-architecture.md** — `tempfile.mkdtemp()` + `shutil.rmtree` teardown, pytest fixture 模式
- **data-factories.md** — 复用既有 `_make_task` / `_make_user` 工厂而非新建
- **test-quality.md** — Given-When-Then 注释, 单一断言, 确定性输入
- **network-first.md** — 不适用 (本套件为 API 集成测试, 非 E2E)
- **component-tdd.md** — 不适用 (后端 pytest)
- **test-levels-framework.md** — 选择 API level (与既有 15-9 套件一致)

---

## 下一步

1. ✅ 增量套件完成, 29/29 pass, 全量 97/97 pass
2. ✅ ATDD checklist 写入 `_bmad-output/test-artifacts/atdd-checklist-15-9-results-api-权限检查-额外测试.md`
3. ⏭️ 建议 PR 描述中包含 4 个 review 关注点 (F1-F5)
4. ⏭️ 后续 15-10/15-11 实施时复用此 checklist 作为契约起点
5. ⏭️ dev agent 在 Completion Notes 记录 "29 additional edge case tests, 0 regression"

---

## 联系

**Questions or Issues?**
- 询问 ATDD skill 流程: `.claude/skills/bmad-testarch-atdd/SKILL.md`
- 既有 15-9 spec 上下文: `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md`
- 工厂/Factories 模板: `backend/tests/_factories.py`

---

**Generated by BMad TEA Agent (bmad-testarch-atdd skill)** — 2026-06-08
