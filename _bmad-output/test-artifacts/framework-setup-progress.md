---
stepsCompleted: ['step-01-preflight', 'step-02-select-framework', 'step-03-scaffold-framework', 'step-04-docs-and-scripts', 'step-05-validate-and-summary']
lastStep: 'step-05-validate-and-summary'
lastSaved: '2026-05-22'
---

## Step 1: Preflight Checks

### Stack Detection
- **detected_stack**: fullstack
- **Frontend**: Vue 3 + Vite + Pinia + Element Plus + Plotly.js/D3 (Axios for HTTP)
- **Backend**: Python FastAPI + SQLAlchemy(asyncpg) + Redis + JWT Auth + WebSocket
- **Existing frontend unit test**: Vitest (devDependency)
- **Existing backend test**: None
- **Existing E2E framework**: None

### Prerequisites Validation
- ✅ `package.json` exists in project root
- ✅ `frontend/package.json` exists (Vue 3 + Vite)
- ✅ `backend/main.py` + `backend/requirements.txt` exist (FastAPI)
- ✅ No existing E2E framework config found
- ✅ No conflicting backend test framework found

### Project Context
- **Project Name**: xener-web (Xener Bioinformatics Algorithm Web Application)
- **Architecture**: Backend API (FastAPI) + Frontend SPA (Vue 3), served via Vite
- **Auth**: JWT-based (pyjwt + bcrypt)
- **Database**: PostgreSQL (asyncpg via SQLAlchemy async)
- **Cache**: Redis

---

## Step 2: Framework Selection

### Selected Frameworks
- **Frontend E2E**: Playwright
- **Backend Unit/Integration**: pytest (with pytest-asyncio)

### Decision Rationale

#### Playwright
- Multi-browser support (Chromium, Firefox, WebKit) for cross-browser coverage
- Native `waitForFunction` and network interception for D3/Plotly chart-heavy UI
- Built-in test runner with sharding for CI parallelism
- API testing context for mixed API+UI workflows
- Component testing support for Vue 3 via `@playwright/experimental-ct-vue`

#### pytest
- Python ecosystem standard, async-native via pytest-asyncio
- Rich fixture system for DB session, Redis, and HTTP client setup
- FastAPI TestClient for integration testing
- Coverage via pytest-cov
- Note: Existing backend tests (23 files) remain as-is under `tests/`. New shared fixtures are in `tests/conftest.py`.

---

## Step 3: Scaffold Framework

### Frontend — Playwright E2E
```
frontend/
├── playwright.config.ts          # 3 browsers, action 15s, nav 30s, trace/video on failure
└── e2e/
    ├── login.spec.ts              # Sample: login flow tests
    ├── tasks.spec.ts              # Sample: task CRUD tests
    └── support/
        ├── fixtures/index.ts      # mergeTests with auth + api fixtures
        ├── helpers/
        │   ├── api-client.ts      # Typed HTTP client wrapper
        │   └── auth.ts            # Email verification login helper
        └── page-objects/
            └── login-page.ts      # Login page object model
```

### Backend — pytest
```
backend/
├── pytest.ini                     # Markers (slow/integration/api/unit), asyncio_mode=auto
├── .env.test                      # Test env vars
└── tests/
    ├── conftest.py                # Shared: test client, DB/Redis fixtures, auth headers, network guard
    ├── api/test_health.py         # Sample: health check API tests
    └── unit/test_example.py       # Sample: pure unit test
```

### .gitignore
- Added `playwright-report/`, `test-results/`, `playwright/.cache/`

---

## Step 4: Documentation & Scripts

### Frontend package.json scripts
```json
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui",
"test:e2e:debug": "playwright test --debug",
"test:e2e:chromium": "playwright test --project=chromium"
```

### E2E README
Created `frontend/e2e/README.md` with setup, running, architecture, and best practices.

### Backend test commands (via pytest.ini)
- `pytest` — run all tests
- `pytest --cov` — with coverage
- `pytest -m integration` — integration tests only
- `pytest -m "not slow"` — exclude slow tests

---

## Step 5: Validation & Summary

### Checklist Validation
- ✅ Preflight — stack detected (fullstack), prerequisites met
- ✅ Framework selection — Playwright + pytest justified
- ✅ Directory structure — all E2E and backend test dirs created
- ✅ Config — playwright.config.ts (3 browsers, parallel, artifacts), pytest.ini (markers, asyncio)
- ✅ Environment — .env.example, .nvmrc (Node 20), .env.test
- ✅ Fixtures — mergeTests pattern, auth + api fixtures, data factories (faker)
- ✅ Helpers — API client, auth helper, login page object
- ✅ Sample tests — login.spec.ts, tasks.spec.ts, test_health.py, test_example.py
- ✅ Documentation — README.md, package.json test scripts
- ✅ .gitignore — added Playwright artifact exclusions
