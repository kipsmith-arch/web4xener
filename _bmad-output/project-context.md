---
project_name: web4xener
user_name: Kip
date: '2026-06-24'
sections_completed: ['technology_stack', 'project_structure', 'naming_conventions', 'code_organization', 'critical_rules', 'api_conventions', 'testing_rules', 'workflow']
---

# Project Context for AI Agents

_This file contains critical rules and patterns that AI agents must follow when implementing code in this project. Focus on unobvious details that agents might otherwise miss._

---

## Technology Stack & Versions

### Frontend
- **Vue.js**: ^3.3.4 (Composition API, `<script setup>`)
- **Vue Router**: ^4.2.4 (multi-page routing: `/`, `/try`, `/result/:taskId`, `/admin`)
- **Vite**: ^4.4.9 (dev server on port 5173, proxy `/api` and `/ws` to backend)
- **Pinia**: ^2.1.6 (initialized in `main.js` via `createPinia()`, scoped to ReportPage only — see Epic 18 / UX-DR1)
- **Element Plus**: ^2.3.14 (UI component library)
- **vue-i18n**: ^9.14.4 (internationalization, composition mode, en-US + zh-CN)
- **D3.js**: ^7.9.0 (UMAP visualization, force-directed graph, evidence table — replaces Plotly.js)
- **Axios**: ^1.5.0 (HTTP client)

### Backend
- **FastAPI**: ^0.103.1 (ASGI web framework)
- **Uvicorn**: ^0.23.2 (ASGI server, run with `uvicorn main:app --reload --port 8000`)
- **Pydantic**: ^2.4.2 (data validation, use `pydantic-settings` for config)
- **SQLAlchemy**: ^2.0+ with **asyncpg** (async PostgreSQL driver)
- **Redis**: ^5.0+ with **hiredis** (caching, session)
- **WebSockets**: ^11.0.3 (real-time task status push)
- **PyJWT**: ^2.8.0 (JWT authentication)
- **bcrypt**: ^4.1.0 (password hashing)
- **SlowAPI**: ^0.1.9 (rate limiting)
- **PyYAML**: ^6.0 (task state persistence)

### Database
- **PostgreSQL** (async via SQLAlchemy 2.0+)
- User authentication, task-user association

### Testing
- **Playwright**: ^1.52.0 (E2E tests, project: chromium)
- **Vitest**: ^4.1.5 (unit tests)

---

## Critical Implementation Rules

### Config Access
- **ALL** backend config must go through `backend/core/config.py` via `from backend.core.config import settings`
- **NEVER** call `load_dotenv()` in services or routes modules
- Frontend env vars: `VITE_*` prefix (Vite exposes these)

### Path Resolution
- Use `@/` alias in Vue files to resolve to `frontend/src/`
- Backend absolute imports: `from backend.module import ...` (root-anchored)
- Task workspace path: `USER_DATA/{task_label}/` (not exposed to frontend)

### File Handling
- Upload max size: 1024MB
- Supported formats: `.h5ad` (single-cell data), `.fasta` (sequence)
- Output files (`.zip` containing `.csv`): `xener_result.zip`, `celltype_weight.zip`
- Task state stored in `data_info.yaml` (YAML format)

### State Management (Composable Singletons + ReportPage Pinia Exception)
- Frontend shared state uses **module-scope `ref()` singletons** in composables (e.g., `useAuth.js`) — this remains the default pattern
- Pinia is enabled in `main.js` via `createPinia()`, but **scoped solely to `useReportStore`** for ReportPage (per Epic 18 / UX-DR1). New components must NOT use Pinia stores — use composable singletons instead
- `localStorage` is used directly for token (`xener_token`) and locale (`locale`) persistence
- `localStorage` is used directly for token (`xener_token`) and locale (`locale`) persistence

### WebSocket
- Endpoint: `/ws/status` (proxied by Vite to `ws://localhost:8000/ws/status`)
- Real-time push: task step completion, UMAP partial results
- Reconnection handled client-side with exponential backoff

### Authentication Flow
- JWT in `Authorization: Bearer <token>` header
- Backend middleware `backend/middleware/auth.py` validates JWT
- Refresh via `/api/auth/refresh`
- Endpoints `/api/auth/*`, `/api/knowledge-graph/*` are public

### Internationalization (i18n)
- **vue-i18n** ^9.14.4, composition mode (`legacy: false`)
- Locales: `en-US` (fallback), `zh-CN` — files in `frontend/src/i18n/locales/`
- Templates use `$t()`, JS uses `i18n.global.t()`
- Element Plus locale bound reactively via `<el-config-provider>` in `App.vue`
- `LanguageSwitcher.vue` component for user-facing locale toggle
- Initial locale read from `localStorage.locale`; invalid stored values discarded

### Task Workflow
- FIFO queue managed in `backend/services/task_service.py`
- Task state machine: `pending → running → completed/failed/expired`
- On startup: scan `USER_DATA`, rebuild queue from `data_info.yaml`
- Timeout: `MAX_TIME_LIMIT` env var (default 30 min)

### Vue Component Conventions
- Use **Composition API** with `<script setup>` syntax
- Component files: PascalCase (e.g., `TaskSubmitModal.vue`)
- Sub-components in `components/common/`, `components/task/`, `components/result/`
- No Options API unless legacy code requires it

### Routing (Vue Router 4)
- Routes defined in `frontend/src/router/index.js`
- Main routes: `/` (Landing), `/try` (LabDashboard), `/result/:taskId` (ResultPage), `/admin` (AdminPage)
- `/` and `/result/:taskId` have `meta.hideNavHeader = true` — NavHeader not rendered
- `/admin` has `meta.requiresAdmin = true` — beforeEach guard checks `is_admin`
- Route guards check authentication state from `useAuth` composable (plain `ref()`, not Pinia — only ReportPage uses Pinia)
- AdminPage lives in `components/`, not `views/` — imported via lazy `import()`

---

## Project Structure

```
web4xener/
├── backend/
│   ├── api/            # Route handlers
│   ├── core/           # config.py, shared utilities
│   ├── middleware/     # auth.py, rate_limit.py
│   ├── models/         # SQLAlchemy models
│   ├── services/       # annotation_workflow.py, task_service.py, etc.
│   ├── tests/          # pytest/unit tests
│   ├── main.py         # FastAPI app entry
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/        # Axios API clients
│   │   ├── components/ # Vue components (layout/, task/, result/, common/)
│   │   ├── composables/# Vue composables (useAuth.js)
│   │   ├── i18n/       # vue-i18n locales + config
│   │   ├── router/     # Vue Router config
│   │   ├── services/   # WebSocket service
│   │   ├── utils/      # Utility functions
│   │   ├── views/      # Page-level components (Landing, LabDashboard, ResultPage)
│   │   ├── App.vue
│   │   └── main.js
│   ├── package.json
│   └── vite.config.js
├── docs/               # Project knowledge
├── _bmad/             # BMAD config and modules
├── _bmad-output/      # BMAD generated artifacts
│   ├── planning-artifacts/
│   ├── implementation-artifacts/
│   └── test-artifacts/
└── design.md          # Original project design spec
```

---

## Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| Vue components | PascalCase, `.vue` extension | `TaskSubmitModal.vue` |
| Component directories | kebab-case | `src/components/task/` |
| API client modules | kebab-case + `-api.js` | `task-api.js` |
| Pinia stores | Limited to `useReportStore` (ReportPage only, Epic 18 / UX-DR1) | `stores/report.js` |
| Backend modules | snake_case, `.py` | `task_service.py` |
| Backend classes | PascalCase | `AnnotationWorkflow` |
| API routes | kebab-case, descriptive | `POST /api/tasks/submit` |
| Task step functions | snake_case | `get_markers()`, `compute_weights()` |
| Environment vars | UPPER_SNAKE_CASE | `MAX_QUEUE_LEN`, `VITE_API_TARGET` |

---

## Code Organization

### Frontend Layering
1. **`views/`** — Page-level, routes to these directly
2. **`components/`** — Reusable UI blocks, imported by views
3. **`services/`** — WebSocket service
4. **`composables/`** — Shared Vue composition logic (use* pattern)
5. **`utils/`** — Pure JS helpers, no Vue reactivity
6. **`api/`** — Raw Axios clients, used by services

### Backend Layering
1. **`main.py`** — FastAPI app, route registration, lifespan
2. **`api/`** — Route handlers (request/response only)
3. **`services/`** — Business logic, algorithm calls
4. **`core/`** — Config, constants, shared utilities
5. **`middleware/`** — Auth, rate limiting (cross-cutting)
6. **`models/`** — SQLAlchemy ORM models

**Rule**: API handlers call services; services call services; no direct DB access from handlers.

---

## API Conventions

### Request/Response
- Use Pydantic models for request validation (`BaseModel` subclass)
- Response: JSON, use `{"data": ..., "message": "..."}` or raise `HTTPException`
- File upload: `multipart/form-data`, max 1024MB
- Error format: `{"detail": "error message"}`

### Endpoints (key ones)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/send-code` | No | Send verification code |
| POST | `/api/auth/login` | No | Login, returns JWT |
| POST | `/api/auth/logout` | Yes | Logout |
| GET | `/api/auth/me` | Yes | Current user info |
| GET | `/api/tasks` | Yes | List user's tasks |
| POST | `/api/tasks/submit` | Yes | Submit new task |
| GET | `/api/tasks/{id}` | Yes | Get task detail |
| PATCH | `/api/tasks/{id}/visibility` | Yes | Toggle task visibility |
| WS | `/ws/status` | No | Real-time task status updates |
| GET | `/api/knowledge-graph/*` | No | Species/organ/cell data |
| GET | `/api/public/download` | No | Download files from PUBLIC_FILE_DIR |

### Proxy Rules (Vite dev)
- `/api` → `http://localhost:8000` (backend)
- `/ws` → `ws://localhost:8000` (websocket)

---

## Testing Rules

### E2E (Playwright)
- Config: `playwright.config.ts`, default project: `chromium`
- Run: `npm run test:e2e -- --project=chromium`
- Smoke tests tagged `@smoke` — run first
- Test files: `frontend/tests/e2e/*.spec.ts`

### Unit (Vitest)
- Run: `npm run test`
- Mock API calls via `import.meta.env` Vite stubs
- Component tests use `@vue/test-utils`

### Backend (pytest)
- Config: `backend/pytest.ini`
- Run: `cd backend && pytest`
- Fixtures in `conftest.py`

### CI Gate
- L0 (local): `npm run lint` → `npm run build` → smoke test
- L1 (CI): git push triggers full test suite
- L2 (deploy): smoke on production host

---

## Development Workflow

### Start Development
```bash
# Terminal 1: Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

### Commit Flow
1. `npm run lint` passes (or fix auto-fixable issues)
2. `npm run build` passes
3. Local smoke test (`npx playwright test --grep "@smoke" --project=chromium`)
4. Commit with message: `type(scope): description` (e.g., `feat(task): add cluster selection UI`)

### Feature Branch
- Branch from `main`
- Name: `feat/description`, `fix/description`, `epic14/story14-6`
- PR after story is `done`, reviewed via `bmad-code-review`

---

## Key Artifacts

| File | Purpose |
|------|---------|
| `design.md` | Original project spec (algorithm inputs/outputs) |
| `_bmad-output/planning-artifacts/prd.md` | Product requirements |
| `_bmad-output/planning-artifacts/architecture.md` | Technical architecture |
| `_bmad-output/planning-artifacts/ux-design-specification.md` | UI/UX spec |
| `_bmad-output/implementation-artifacts/sprint-status.yaml` | Sprint + story tracking |
| `_bmad-output/test-artifacts/test-design*.md` | Test strategy for each epic |
| `docs/ci.md` | CI/CD setup documentation |

---

## Known Issues / Workarounds

- **Pinia scoped to ReportPage**: `createPinia()` is called in `main.js` solely for `useReportStore` (ReportPage, per Epic 18 / UX-DR1). New components must NOT use Pinia stores — use composable `ref()` singletons instead (see `AGENTS.md`).
- **E2E test flakiness**: Some E2E tests are flaky due to timing. Known issues documented in `spec-fix-e2e-test-flakiness.md`.
- **PostgreSQL setup**: DB is async via SQLAlchemy 2.0+. Never use sync DB calls in route handlers.

---

_Generated for project-context.md — update this file when project conventions change._