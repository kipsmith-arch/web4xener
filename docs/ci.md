# CI/CD Pipeline — Xener Web

## Platform: GitHub Actions

Configuration: `.github/workflows/test.yml`

## Pipeline Stages

| Stage | Jobs | Timeout |
|-------|------|---------|
| Lint | Frontend ESLint | 5 min |
| Test | E2E (4 shards) + Backend pytest | 30 min / 15 min |
| Burn-In | 10x E2E flaky detection (PR/cron) | 60 min |
| Report | Aggregate summary | — |

## Running Locally

```bash
# Full CI simulation
bash scripts/ci-local.sh

# Or individually:
cd frontend && npm run test:e2e -- --project=chromium
cd backend && python -m pytest tests/ -v
```

## Required Setup

1. **Add secrets**: See [ci-secrets-checklist.md](ci-secrets-checklist.md)
2. **Branch protection**: Configure in GitHub repo Settings → Branches
3. **Push remote**: Pipeline triggers on push/PR to main and dev

## Troubleshooting

| Problem | Check |
|---------|-------|
| Tests pass locally but fail in CI | Run `bash scripts/ci-local.sh` to mirror CI env |
| Cache miss | Verify lockfile committed (`package-lock.json`) |
| Browser not found | `npx playwright install --with-deps` |
| Backend import errors | `PYTHONPATH` must include project root |
