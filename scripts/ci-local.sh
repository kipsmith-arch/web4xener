#!/bin/bash
# ci-local.sh — Run the full CI pipeline locally to verify before push
set -euo pipefail

echo "=== Frontend Lint ==="
cd frontend && npm run lint && cd ..

echo "=== Frontend E2E Tests ==="
cd frontend && npx playwright test --project=chromium && cd ..

echo "=== Backend Tests ==="
cd backend && python -m pytest tests/ -v --tb=short && cd ..

echo "=== All CI checks passed locally ==="
