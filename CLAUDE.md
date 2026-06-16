# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Xener Web** — A bioinformatics web application for cross-species single-cell cell type annotation using knowledge graphs. Users upload H5AD expression data + FASTA reference files, select reference species/organ, and run the Xener annotation pipeline. Results include UMAP visualization (D3.js), knowledge-graph relationship views, and evidence tables, plus sub-cluster refinement.

## Tech Stack

- **Frontend:** Vue 3 (Composition API, `<script setup>`), Vite 4, Vue Router 4, Pinia, Element Plus, vue-i18n 9, D3.js 7, Axios
- **Backend:** Python 3.11+, FastAPI, SQLAlchemy 2.0 (async/asyncpg), Redis, Pydantic, PyJWT + bcrypt, WebSocket
- **Algorithm:** `xener` package (external wheel, see `readme4xener.md`)
- **Infrastructure:** PostgreSQL, Redis, Docker, Nginx (SPA + API proxy + WebSocket)

## Development Commands

### Backend

```bash
python -m uvicorn backend.main:app --reload                    # Dev server
cd backend && python -m pytest tests/ -v                       # All tests
cd backend && python -m pytest tests/ -m unit                  # Unit only
cd backend && python -m pytest tests/ -m integration           # Integration (needs DB+Redis)
cd backend && python -m pytest tests/test_tasks_api.py -v      # Single file
cd backend && python -m pytest tests/ -k "auth"                # Keyword filter
cd backend && python -m pytest tests/ -m "not slow"            # Exclude slow
```

### Frontend

```bash
cd frontend && npm run dev                     # Vite dev server
cd frontend && npm test                        # Vitest unit tests
cd frontend && npm run test:watch              # Watch mode
cd frontend && npx vitest run tests/unit/xxx   # Single test file
cd frontend && npm run test:e2e                # Playwright E2E (chromium)
cd frontend && npm run test:e2e:chromium       # E2E chromium only
cd frontend && npm run test:e2e:ui             # Playwright UI mode
cd frontend && npx playwright test --grep "@smoke"  # Smoke subset
cd frontend && npm run lint                    # ESLint (autofix)
cd frontend && npm run build                   # Vite production build
cd frontend && npm run test:build              # Deployability test
```

### Full CI Simulation

```bash
bash scripts/ci-local.sh
```

## Project Architecture

### Backend (`backend/`)

```
backend/
├── main.py                    # FastAPI app, lifespan, CORS, SPA fallback
├── requirements.txt
├── api/routes/                # Route modules (auth, tasks, results, files, kg, refine, websocket, config, init, public_file)
├── core/                      # Config (pydantic-settings), DB init (SQLAlchemy + Redis), Xener engine wrapper
├── middleware/                 # JWT auth, rate limiting (slowapi), request timeout
├── models/                    # SQLAlchemy models + Pydantic schemas (task, user, auth, verification_code)
├── services/                  # Business logic: annotation pipeline, cleanup daemon, config, email, file handler, refine, scheduler (task queue + background runner), websocket manager, user service
└── tests/                     # pytest suite: api/, integration/, unit/, nfr/ (k6), + root-level test files
```

Key patterns:
- **Lifespan** (`main.py:lifespan`): Initializes DB/Redis, rebuilds task queue from PG + YAML fallback, starts Xener engine, task runner (background thread), and cleanup daemon. Graceful shutdown in reverse.
- **Task execution**: Single-threaded background runner processes one task at a time from an in-memory queue. Tasks go through statuses: `pending` → `init` → `get_markers` → `get_gene_weight` → `mapping` → `get_topk_gene` → `cell_annotation` → `saving` → `finished` (or `failed`/`timeout`).
- **Auth**: JWT-based, optional login. Unauthenticated users = public account. Auth middleware checks Bearer tokens. Admin role required for `/admin` route.

### Frontend (`frontend/src/`)

```
frontend/src/
├── api/               # Axios client modules (client.js with JWT interceptor, auth, config, tasks, results, upload)
├── components/        # Vue components
│   ├── common/        # Shared: ViewSwitcher, LanguageSwitcher, AssemblyLine
│   ├── layout/        # NavHeader, LeftSidebar, RightSidebar
│   ├── result/        # UmapCanvas, EvidenceTable, FloatingPanel (result page)
│   └── task/          # TaskForm, TaskDetail
├── composables/       # useAuth (Pinia-based auth state)
├── i18n/              # vue-i18n setup + locale files (en-US.js, zh-CN.js)
├── router/            # 4 routes: / (Landing), /try (LabDashboard), /result/:taskId, /admin (admin guard)
├── services/          # websocketService (real-time task status)
├── utils/             # format helpers, XML graph parser, homolo computation
├── views/             # Landing, LabDashboard, ResultPage
├── App.vue            # Root: el-config-provider locale binding
└── main.js            # Entry: app.use(i18n, pinia, router, ElementPlus)
```

### Internationalization (vue-i18n)

- Actively being migrated on branch `feat/i18n-english`.
- **Pattern**: Locale files in `src/i18n/locales/` organized by namespace (`common`, `nav`, `task.list`, `task.form`, `result`, `umap`, `login`, `admin`, etc.).
- **Usage**: Templates use `$t('namespace.key')`, JS uses `i18n.global.t('key')`.
- **Element Plus locale** is bound in `App.vue` via `<el-config-provider :locale="elLocale">`, synced reactively with vue-i18n locale.
- **Locale persistence**: `localStorage.getItem('locale')` on load, `setLocale()` writes back.
- **Fallback**: `en-US` is the fallback locale — missing keys in `zh-CN` silently fall through to English.
- **Known pattern**: Some technical terms like "FASTA File", "Organ Type", "Species" remain in English in both locales.

### Testing Patterns

- **Backend**: pytest markers — `unit` (default, fast, no external services), `integration` (needs PostgreSQL + Redis), `slow` (long-running). Conftest provides async fixtures with test DB/Redis.
- **Frontend unit**: Vitest with `happy-dom`, 30s timeout. No real browser.
- **Frontend E2E**: Playwright, 15s action timeout, Chromium/Firefox/WebKit. Run as 4 shards in CI. Use `@smoke` tag for critical-path subset.

## Important Conventions

1. **API imports**: The ESLint `no-restricted-imports` rule forbids bare `axios` — always import from `@/api/client.js`.
2. **Code style** (backend): Comments are in Chinese for domain logic. Module-level docstrings are rare; primary design doc is `design.md` (Chinese).
3. **Task labels** (backend): Each task's workspace uses the user-provided label as directory name under `USER_DATA_DIR`. The label must be unique and is used to derive `data_info.yaml` path.
4. **Python env**: Uses conda (`.vscode/settings.json` references `conda activate`). The `xener` wheel is installed from a local path.
5. **Git workflow**: Feature branches off `dev`, merge back to `dev`. `master` is legacy.
6. **CSS scoping**: All Vue components use `<style scoped>`. `App.vue` holds a few global utility classes only.
7. **No build step for backend** — `uvicorn backend.main:app` runs directly; no compilation needed.
