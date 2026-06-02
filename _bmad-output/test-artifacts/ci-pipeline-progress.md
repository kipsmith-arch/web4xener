---
stepsCompleted: ['step-01-preflight', 'step-02-generate-pipeline', 'step-03-configure-quality-gates', 'step-04-validate-and-summary']
lastStep: 'step-04-validate-and-summary'
lastSaved: '2026-05-22'
---

## Step 1: Preflight Checks

### Git Repository
- ✅ `.git/` exists
- ⚠️ No remote configured — CI platform defaulted to GitHub Actions

### Test Stack
- **test_stack_type**: fullstack (auto-detected)
- **Frontend**: Vue 3 + Vite + Playwright (config at `frontend/playwright.config.ts`)
- **Backend**: Python FastAPI + pytest (config at `backend/pytest.ini`)

### Test Framework Verification
- ✅ Playwright config: `frontend/playwright.config.ts`
- ✅ pytest config: `backend/pytest.ini`
- ⚠️ `@playwright/test` not yet installed (needs `npm install`)
- ✅ pytest available (v9.0.2)
- ✅ Backend conftest.py with shared fixtures

### CI Platform
- **Detected**: `github-actions` (default — no remote, no existing CI files)
- **Git remote**: none configured

### Environment Context
- **Node**: .nvmrc → 20 (LTS)
- **Python**: 3.12 (from runtime), pytest 9.0.2, pytest-asyncio, pytest-cov
- **Dependency managers**: npm (frontend), pip (backend)

---

## Step 2: Generate CI Pipeline

### GitHub Actions Workflow
Created `.github/workflows/test.yml` with:

| Job | Description |
|-----|-------------|
| `frontend-lint` | ESLint check, Node 20, 5min timeout |
| `frontend-e2e` | Playwright E2E, 4 shards, Chromium only, 30min timeout |
| `backend-test` | pytest, Python 3.12, 15min timeout |
| `burn-in` | 10-iteration flaky detection, PR/schedule only |
| `report` | Aggregate summary from all jobs |

### Key Design Decisions
- **Separate jobs** for frontend/backend — independent runtimes, no cross-contamination
- **Sharding**: 4 parallel shards for Playwright (configurable)
- **Dependency caching**: npm for frontend, pip for backend
- **Artifacts**: E2E traces/screenshots on failure, coverage data on completion
- **Script injection prevention**: All `env:` intermediaries used (template safety patterns retained)

---

## Step 3: Quality Gates & Notifications

### Burn-In Configuration
- **Enabled**: PR to main/dev and scheduled (Sundays 2AM UTC)
- **Iterations**: 10 on chromium shard
- **Failures**: Block merge, upload failure artifacts with 30-day retention
- **Skip**: Only scheduled/PR — direct pushes skip burn-in

### Quality Gates
| Gate | Threshold | Action |
|------|-----------|--------|
| P0 tests (critical paths) | 100% pass | Fail CI on any failure |
| P1 tests (core features) | ≥ 95% pass | Fail CI below threshold |
| Burn-in | 0 flaky in 10 runs | Block merge if detected |
| Backend tests | All passing | Fail CI on any failure |

### Branch Protection Recommendations (GitHub UI)
1. Require `frontend-e2e`, `backend-test` to pass before merge
2. Require `burn-in` to pass on PRs
3. Require up-to-date branches
4. Include `CODEOWNERS` for workflow review

### Notifications
- Default: GitHub commit status checks
- On failure: artifact links in check run summary
- Slack/email integration: configure via GitHub repo Settings → Notifications

---

## Step 4: Validation & Summary

### Checklist Validation
- ✅ CI config created at `.github/workflows/test.yml`
- ✅ Parallel sharding: 4 shards, fail-fast: false
- ✅ Burn-in: 10 iterations, PR/cron triggers, exit on failure
- ✅ Dependency caching: npm + Playwright browsers
- ✅ Artifacts: on-failure only, 30-day retention, unique per shard
- ✅ Retry: Playwright config has retries=2 in CI
- ✅ Helper script: `scripts/ci-local.sh` for local CI simulation
- ✅ Documentation: `docs/ci.md` + `docs/ci-secrets-checklist.md`
- ✅ Script injection prevention: all env: intermediaries
- ✅ .gitignore patterns for test artifacts
