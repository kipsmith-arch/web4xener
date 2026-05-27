---
workflowStatus: 'in-progress'
totalSteps: 5
stepsCompleted: ['step-01-detect-mode', 'step-02-load-context', 'step-03-risk-and-testability']
lastStep: 'step-03-risk-and-testability'
nextStep: '{skill-root}/steps-c/step-04-coverage-plan.md'
lastSaved: '2026-05-27'
inputDocuments:
  - _bmad-output/planning-artifacts/epics.md
  - _bmad-output/implementation-artifacts/sprint-status.yaml
  - _bmad-output/implementation-artifacts/14-1-引入-vue-router-与页面框架.md
  - _bmad-output/implementation-artifacts/14-2-主页面三栏布局.md
  - _bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md
  - _bmad-output/test-artifacts/test-design/test-design-epic-12.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/risk-governance.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/probability-impact.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/test-levels-framework.md
  - .claude/skills/bmad-testarch-test-design/resources/knowledge/test-priorities-matrix.md
---

# Step 3 Output: Risk & Testability Assessment

## Mode
Epic-Level — Epic 14 (UI v2 全面重构)

## Stack Detection
Fullstack — Frontend (Vue 3 + Element Plus + Vite + Playwright) + Backend (FastAPI + pytest)

## Key Findings

### Risk Summary
- 1 x 🔴 BLOCK (score 9): UI-SEC-001 /result/{taskId} 可见性校验缺失
- 4 x 🟠 MITIGATE (score 6-8): UI-REG-001 回归风险, UI-REG-003 Nginx SPA, UI-TEST-001 选择器变更, UI-REG-005 TaskForm 迁移
- 3 x 🟡 MONITOR (score 4-5): WebSocket 断连, UMAP 性能, EvidenceTable 数据渲染
- 3 x 🟢 DOCUMENT (score 1-3): 过渡期 Modal 并存, AssemblyLine 工位同步, 可见性切换空缺

### Test Plan Output
Full test design document written to: `_bmad-output/test-artifacts/test-design/test-design-epic-14.md`

### Stories Covered
- 14.1-14.3: Verification of existing coverage (confirmed adequate)
- 14.4-14.10: Full test design with ~50 new E2E tests + ~40 new unit tests + ~5 new API tests
