---
workflowStatus: 'completed'
totalSteps: 5
stepsCompleted:
  - 'step-01-detect-mode'
  - 'step-02-load-context'
  - 'step-03-risk-and-testability'
  - 'step-04-coverage-plan'
  - 'step-05-generate-output'
lastStep: 'step-05-generate-output'
nextStep: ''
lastSaved: '2026-05-25'
inputDocuments:
  - _bmad-output/planning-artifacts/epics.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/implementation-artifacts/epic-12-retro-2026-05-18.md
  - _bmad-output/implementation-artifacts/sprint-status.yaml
  - backend/api/routes/auth.py
  - backend/api/routes/tasks.py
  - backend/services/user_service.py
  - backend/services/task_service.py
  - backend/tests/api/test_auth_edge_cases.py
  - backend/tests/api/test_admin_roles.py
  - backend/tests/api/test_health.py
  - frontend/e2e/login.spec.ts
  - frontend/e2e/auth.spec.ts
  - frontend/e2e/task-visibility.spec.ts
  - frontend/e2e/admin.spec.ts
  - frontend/e2e/tasks.spec.ts
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/risk-governance.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/probability-impact.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/test-levels-framework.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/test-priorities-matrix.md
---

## Step 1: 模式检测

**模式**: Epic-Level
**理由**: 用户明确请求 "为epic12补充测试设计"，且 sprint-status.yaml 中存在 Epic 12 记录（12个story）+ retro 已完��。
**前提条件**: Epic 12 需求文档（epics.md §Epic 12）、架构上下文（architecture.md）、现有测试文件全部可用。

## Step 2: 上下文加载

**配置解析**:
- tea_use_playwright_utils: true
- tea_use_pactjs_utils: false
- tea_pact_mcp: none
- tea_browser_automation: auto
- test_stack_type: auto → 检测为 fullstack

**加载文档**:
- Epic 文档含 14 个 story 的完整验收条件
- architecture.md 含认证架构决策（ADR 3.2+）
- 现有测试文件 9 个（4 API + 5 E2E）
- 支持文件 3 个（factories.ts, fixtures/index.ts, auth.ts）

**知识片段加载**:
- risk-governance.md（核心）
- probability-impact.md（核心）
- test-levels-framework.md（核心）
- test-priorities-matrix.md（核心）

## Step 3: 风险与可测试性评估

**高风险项 (≥6)**:
1. SEC-001: JWT_SECRET 硬编码弱密钥 → 分数 9 (BLOCK)
2. OPS-001: SMTP 配置为空 → 分数 6 (MITIGATE)
3. BUS-003: Redis 重启丢失验证码/黑名单 → 分数 6 (MITIGATE)

**可测试性结论**: 整体良好 — 全部 data-testid 选择器、factory 模式、fixture 体系完善。主要 gap 在 API 层集成测试（Redis/DB 交互场景）。

## Step 4: 覆盖计划

**补充测试总数**: 34 个（P0: 11, P1: 10, P2: 7, P3: 6）
**新增文件建议**: 8 个（6 API + 2 E2E）
**资源估算**: ~24–39 工时
