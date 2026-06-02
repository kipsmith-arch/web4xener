# Playwright E2E Tests — Xener Web

## Setup

```bash
cd frontend
npm install
npx playwright install --with-deps
```

## Running Tests

| Command | Description |
|---------|-------------|
| `npm run test:e2e` | Run all E2E tests headlessly |
| `npm run test:e2e:ui` | Open Playwright UI mode |
| `npm run test:e2e:debug` | Run with Playwright Inspector |
| `npm run test:e2e:chromium` | Chromium only |

## Architecture

```
e2e/
├── login.spec.ts          # Login flow tests
├── tasks.spec.ts          # Task CRUD tests
└── support/
    ├── fixtures/index.ts  # Extended test fixtures
    ├── helpers/
    │   ├── api-client.ts  # HTTP client for API assertions
    │   └── auth.ts        # Auth helper (login/logout)
    └── page-objects/
        └── login-page.ts  # Login page model
```

## Best Practices

- Use **`data-testid`** selectors (`getByTestId`) over CSS/XPath
- One **Given/When/Then** scenario per test
- Use **fixtures** for shared setup (auth, API context)
- **Clean up** test data in `afterEach` / `afterAll`
- **Trace on failure** is enabled — upload artifacts to CI

## CI Integration

```bash
# CI job
npx playwright test --reporter=html,junit
```

Artifacts: `playwright-report/`, `test-results/`
