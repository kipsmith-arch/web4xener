# CI Secrets Checklist

## Required Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Description | Required For |
|--------|-------------|-------------|
| (none currently) | No external service secrets needed for basic test pipeline | — |

## Optional Secrets

| Secret | Description | Required For |
|--------|-------------|-------------|
| `PACT_BROKER_BASE_URL` | PactFlow broker URL | Contract testing (future) |
| `PACT_BROKER_TOKEN` | PactFlow API token | Contract testing (future) |
| `SLACK_WEBHOOK_URL` | Slack notification webhook | Failure notifications |
| `DOCKER_USERNAME` / `DOCKER_PASSWORD` | Container registry creds | Docker-based deployments |

## How to Add Secrets

1. Go to GitHub repo → **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Enter name (uppercase with underscores) and value
4. Save

## Branch Protection (GitHub UI)

1. Go to **Settings** → **Branches** → **Add branch protection rule**
2. Branch pattern: `main`, `dev`
3. Require status checks:
   - `frontend-e2e`
   - `backend-test`
   - `burn-in` (on PRs)
4. Require branches to be up-to-date
5. Save
