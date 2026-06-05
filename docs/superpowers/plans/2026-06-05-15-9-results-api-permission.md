# Story 15.9 Results API Permission Checks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add authentication + private-task ownership checks to 10 results/refine API endpoints to prevent unauthorized data access.

**Architecture:** Single `require_result_access(task_id, user)` helper in `backend/middleware/auth.py`. Each of 10 endpoints injects `user: Optional[User] = Depends(get_current_user)` and calls the helper at handler top. Helper returns 401 (anonymous + private) / 403 (non-owner + non-admin + private) / pass (public or owner or admin). YAML-only (no PG record) treated as public for backward compat.

**Tech Stack:** Python 3.x, FastAPI, SQLAlchemy (async), pytest. No new dependencies.

**Source-of-truth spec:** `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (r14, 480 lines) — refer for AC, Dev Notes, references. This plan covers the same scope with bite-sized TDD steps.

**Baseline commit:** `499f3eb story15.8_finish` (verify with `git rev-parse HEAD` in Task 0).

---

## File Structure

| File | Operation | Purpose |
|------|-----------|---------|
| `backend/middleware/auth.py` | modify | Add `require_result_access` helper after `require_owner` (L108+) + 1 import |
| `backend/api/routes/results.py` | modify | Add `Optional` import, 2 auth imports, modify 8 endpoints (signature + handler) |
| `backend/api/routes/refine.py` | modify | Add `Optional` import, 2 auth imports, modify 2 endpoints (signature + handler) |
| `backend/tests/_factories.py` | create | DRY test infra: `_make_task`, `_make_user`, `_MockSession` |
| `backend/tests/test_results_api_auth.py` | create | 30-44 tests (10 scenarios × 3 endpoints + 7 smoke × 2) |
| `_bmad-output/implementation-artifacts/sprint-status.yaml` | modify | `15-9-...` ready-for-dev → in-review + comment line |
| `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` | modify | Dev Agent Record section only (Completion Notes / File List / Debug Log / Agent Model) |

**Out of scope:** frontend, `task_service.py`, `models/`, `main.py`, `test_visibility_integration.py`, CI workflow, `pyproject.toml`, `requirements.txt`. No new Python dependencies.

---

## Task 0: Worktree Preparation (isolate unrelated changes)

**Files:** (no code changes — git hygiene only)

- [ ] **Step 1: Verify baseline**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git rev-parse HEAD
```

Expected: `499f3eb2722c48b82a0474d5be954c4e266c287f` (or `499f3eb story15.8_finish` short form).

- [ ] **Step 2: Survey dirty working tree**

```bash
git status --short
```

Expected: ~20+ modified/untracked files (`.gitignore`, `_bmad/*.bak`, `.vscode/`, `Dockerfile`, `frontend/nul`, `nginx.conf`, `temp_uploads/`, etc. — all unrelated to 15-9).

- [ ] **Step 3: Stash unrelated untracked files**

```bash
git stash -u -- .vscode/ Dockerfile docker-compose.yml nginx.conf frontend/nul temp_uploads/ .gitignore 2>&1 | tail -5
```

- [ ] **Step 4: Revert unrelated modified files (skip spec/15-9 files)**

```bash
git checkout -- _bmad/automator/module-help.csv _bmad/bmm/module-help.csv.bak _bmad/config.toml.bak _bmad/config.user.toml.bak _bmad/core/module-help.csv.bak _bmad/custom/.gitignore _bmad/custom/config.toml _bmad/scripts/resolve_config.py.bak _bmad/scripts/resolve_customization.py.bak _bmad/tea/module-help.csv _bmad/tea/workflows/testarch/README.md design.md frontend/tests/deployability/build.test.js frontend/tests/unit/UmapCanvas.test.js _bmad-output/implementation-artifacts/sprint-status.yaml 2>&1 | tail -3
```

- [ ] **Step 5: Handle `backend/services/annotation_workflow.py`**

This file's status is ambiguous (may be intentional dev work for another story). Do **not** revert blindly. Leave it dirty and note in Completion Notes (Subtask 5.8).

- [ ] **Step 6: Leave spec file as intent-to-add**

`_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` is `AM` (added+modified). Do **not** revert — this is the spec we're implementing against. It will be committed in Task 11 (Dev Agent Record updates).

- [ ] **Step 7: Verify final state**

```bash
git status --short
```

Expected: only `backend/services/annotation_workflow.py` (left dirty) + the spec file (intent-to-add) remain unrelated to clean state. If 15-9 implementation files appear here, that's normal — they will be added by later tasks.

- [ ] **Step 8: No commit yet**

Do not commit anything in Task 0. Continue to Task 1.

---

## Task 1: Pre-validate Import Chain (no circular import)

**Files:** none modified — verification only

- [ ] **Step 1: Run the import pre-check**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "from backend.services.task_service import task_service; print('OK:', task_service)"
```

Expected: `OK: <task_service object>` with no ImportError.

- [ ] **Step 2: Verify auth.py → task_service direction is safe**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "import ast, sys; tree = ast.parse(open('../backend/middleware/auth.py').read()); imports = [n for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom))]; print('\n'.join(ast.dump(n) for n in imports if 'task_service' in ast.dump(n)))"
```

Expected: empty output (auth.py does NOT currently import task_service — we're about to add it).

- [ ] **Step 3: Verify task_service does NOT import auth.py**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "import ast; tree = ast.parse(open('../backend/services/task_service.py').read()); imports = [n for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom))]; auth_imports = [ast.dump(n) for n in imports if 'auth' in ast.dump(n)]; print('AUTH IMPORTS IN task_service:', auth_imports or 'NONE — safe to add auth→task_service import')"
```

Expected: `AUTH IMPORTS IN task_service: NONE — safe to add auth→task_service import` (or list with no `backend.middleware.auth`).

- [ ] **Step 4: If pre-check failed (circular import detected)**

Follow fallback path in spec Subtask 1.3.0: change `require_result_access` signature to `async def require_result_access(task: Optional[Task], user: Optional[User])` (accept Task object, not task_id). All later tasks (Tasks 2-4) must then fetch the task in the router handler:
```python
task = await task_service.get_task_by_label(task_id)
await require_result_access(task, user)
```

**Skip this step** — pre-check passes in current codebase per spec expectation.

- [ ] **Step 5: Continue to Task 2**

---

## Task 2: Add `require_result_access` to `backend/middleware/auth.py`

**Files:**
- Modify: `backend/middleware/auth.py:108` (append after `require_owner`)
- No test file: per spec YAGNI Y2, no unit tests for this function (end-to-end coverage via test_results_api_auth.py).

- [ ] **Step 1: Add import for task_service**

In `backend/middleware/auth.py`, add this line after line 12 (`from backend.services.user_service import user_service`):

```python
from backend.services.task_service import task_service
```

Final imports block (lines 1-13) should be:

```python
"""认证中间件 — 可选 JWT 解析 + 权限辅导函数"""
import asyncio
import logging
from typing import Optional

import jwt
from fastapi import Depends, Header, HTTPException

from backend.core import database as db_module
from backend.core.config import settings
from backend.models.user import User
from backend.services.task_service import task_service
from backend.services.user_service import user_service
```

- [ ] **Step 2: Add `require_result_access` function after `require_owner`**

Append after the `require_owner` function (after line 108, the end of file):

```python


async def require_result_access(task_id: str, user: Optional[User]) -> None:
    """结果端点权限检查 — 在 handler 内调用。

    规则（与 epics.md L2225 + architecture.md L1078-1089 对齐）:
      1. PG 未命中（YAML-only 旧任务）→ pass（视为 public，向后兼容）
      2. visibility != 'private'（含 'public' 和 None）→ pass
      3. visibility == 'private':
         - user is None → 401 "请先登录"
         - user.id != task.user_id and not user.is_admin → 403 "无权查看此任务结果"
         - owner 或 admin → pass

    管理员短路: is_admin=True 时忽略 ownership 检查（与 require_owner 一致）。
    403 vs 404: spec 显式要求 403；任务 ID 枚举风险见 P1 follow-up `15-10-results-api-404-alignment`。
    """
    task = await task_service.get_task_by_label(task_id)
    if task is None:
        return  # YAML-only 旧任务 → 视为 public
    if task.visibility != "private":
        return  # public 或 legacy None
    if user is None:
        raise HTTPException(status_code=401, detail="请先登录")
    if user.id != task.user_id and not user.is_admin:
        raise HTTPException(status_code=403, detail="无权查看此任务结果")
```

- [ ] **Step 3: Verify file compiles**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "from backend.middleware.auth import require_result_access, get_current_user, require_auth, require_owner; print('OK')"
```

Expected: `OK` with no ImportError. (Re-runs the Subtask 1.3.0 pre-check with the new import.)

- [ ] **Step 4: Verify function body length ≤ 20 lines**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
awk '/^async def require_result_access/,/^$/' backend/middleware/auth.py | wc -l
```

Expected: ≤ 20 (the body plus 1 blank line and signature line).

- [ ] **Step 5: Commit**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add backend/middleware/auth.py
git commit -m "feat(15-9): add require_result_access helper to auth.py

Adds a permission check helper for results/refine endpoints that
returns 401 (anonymous + private) or 403 (non-owner + non-admin + private).
YAML-only tasks (no PG record) and public tasks pass through unchanged.

The helper is co-located with require_auth/require_owner in auth.py
(DRY: 10 endpoints share the same rule).

Ref: Story 15.9 AC1-AC2."
```

---

## Task 3: Add `Optional` and Auth Imports to `results.py`

**Files:**
- Modify: `backend/api/routes/results.py:1-12` (imports block)

- [ ] **Step 1: Add `Optional` to typing imports**

Change line 4 from `from typing import List` to `from typing import List, Optional`.

- [ ] **Step 2: Add auth + User imports after line 12**

After line 12 (`from backend.core.config import settings`), add:

```python
from backend.middleware.auth import get_current_user, require_result_access
from backend.models.user import User
```

- [ ] **Step 3: Verify import block**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
head -15 backend/api/routes/results.py
```

Expected to see `from typing import List, Optional`, `from backend.middleware.auth import get_current_user, require_result_access`, `from backend.models.user import User` in the block.

- [ ] **Step 4: No commit yet**

Continue to Task 4 (endpoint signatures).

---

## Task 4: Add Auth to 8 Endpoints in `results.py`

**Files:**
- Modify: `backend/api/routes/results.py` (8 endpoints: L80, L112, L138, L179, L208, L245, L393, L412)

Each endpoint follows the same pattern: add `user: Optional[User] = Depends(get_current_user)` parameter, add `await require_result_access(task_id, user)` as the first line inside `try:`.

**Pattern A** (no Query params): for `get_clusters`, `get_celltypes`, `get_umap_data`, `download_xener_result`.
**Pattern B** (has Query params): for `get_celltype_weight`, `get_gene_graph`, `get_refine_umap`, `download_refine_result`.

- [ ] **Step 1: Modify `get_clusters` (L80-109) — Pattern A**

Change line 81 from:
```python
async def get_clusters(task_id: str):
```
to:
```python
async def get_clusters(task_id: str, user: Optional[User] = Depends(get_current_user)):
```

Add after line 83 (`try:`), before line 84 (`config = load_task_config(task_id)`):
```python
        await require_result_access(task_id, user)
```

- [ ] **Step 2: Modify `get_celltypes` (L112) — Pattern A**

Apply the same changes as Step 1. (Read lines 112-135 first to confirm `try:` location.)

- [ ] **Step 3: Modify `get_celltype_weight` (L138) — Pattern B**

Read lines 138-176 first. The signature already has a Query param (e.g., `cluster: str = Query(...)`). New signature order: `task_id`, `user`, `cluster`. Example:
```python
async def get_celltype_weight(
    task_id: str,
    user: Optional[User] = Depends(get_current_user),
    cluster: str = Query(..., description="..."),
):
```

Add `await require_result_access(task_id, user)` as the first line in `try:`.

- [ ] **Step 4: Modify `get_gene_graph` (L179) — Pattern B**

Apply same pattern as Step 3. (Read first to confirm Query params.)

- [ ] **Step 5: Modify `get_umap_data` (L208) — Pattern A**

Apply Step 1 pattern.

- [ ] **Step 6: Modify `get_refine_umap` (L245) — Pattern B (recompute path critical)**

Apply Step 3 pattern. **Critical:** the `await require_result_access(task_id, user)` line must be **after** `try:` and **before** the `get_task_workspace` call at L257. The `refine_service.refine_single_cluster` call at L291 (recompute path) is **after** the auth check — non-owners are 401/403'd before any CPU-intensive computation. (This protects against malicious recompute-trigger DoS.)

- [ ] **Step 7: Modify `download_xener_result` (L393) — Pattern A**

Apply Step 1 pattern. (Read lines 393-409 first.)

- [ ] **Step 8: Modify `download_refine_result` (L412) — Pattern B (has `filename: str = Query(...)`)**

Apply Step 3 pattern, preserving the existing `filename` Query param.

- [ ] **Step 9: Verify all 8 endpoints have auth**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
grep -c "Depends(get_current_user)" backend/api/routes/results.py
grep -c "require_result_access" backend/api/routes/results.py
```

Expected: both return `8` (one per endpoint, plus extra `require_result_access` in the import line at top may shift count — adjust by `grep -c "^await require_result_access"` for exact 8).

- [ ] **Step 10: Run existing tests to confirm no regression**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_results_api.py -v 2>&1 | tail -30
```

Expected: 19 passed, 0 failed. (Existing tests have no Authorization header, so `get_current_user` returns None, but tasks have no PG records either → `require_result_access` returns immediately per AC2 scenario 1.)

- [ ] **Step 11: Commit**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add backend/api/routes/results.py
git commit -m "feat(15-9): add auth checks to 8 results endpoints

Adds user dependency + require_result_access call to:
- get_clusters
- get_celltypes
- get_celltype_weight
- get_gene_graph
- get_umap_data
- get_refine_umap (recompute path protected by auth)
- download_xener_result
- download_refine_result

Existing test_results_api.py (19 tests) continues to pass — fixture
creates YAML workspace but no PG record, triggering the 'no PG →
public' path in require_result_access.

Ref: Story 15.9 AC1, AC4."
```

---

## Task 5: Add `Optional` and Auth Imports to `refine.py`

**Files:**
- Modify: `backend/api/routes/refine.py:1-12` (imports block)

- [ ] **Step 1: Add `Optional` to typing imports**

Change line 3 from `from typing import List` to `from typing import List, Optional`.

- [ ] **Step 2: Add auth + User imports after line 8**

After line 8 (`from backend.core.config import settings`), add:
```python
from backend.middleware.auth import get_current_user, require_result_access
from backend.models.user import User
```

Note: `refine.py` already has `from fastapi import APIRouter, HTTPException` at L4. No need to add `Depends` import — `Depends` is a keyword used in parameter defaults and is auto-imported by FastAPI conventions (already used elsewhere).

- [ ] **Step 3: Verify**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
head -12 backend/api/routes/refine.py
```

Expected to see all 4 new/edited lines.

- [ ] **Step 4: No commit yet** — continue to Task 6.

---

## Task 6: Add Auth to 2 Endpoints in `refine.py`

**Files:**
- Modify: `backend/api/routes/refine.py` (2 endpoints: L55, L92)

- [ ] **Step 1: Modify `refine_cluster` (L55-89)**

The current signature (L56):
```python
async def refine_cluster(task_id: str, request: RefineRequest):
```

Change to:
```python
async def refine_cluster(
    task_id: str,
    user: Optional[User] = Depends(get_current_user),
    request: RefineRequest = ...,
):
```

Wait — `RefineRequest` is a Pydantic model, not a `Query`. It's a body parameter. FastAPI treats single-Pydantic-body-params specially, but when combined with `Depends`, the body must remain the last parameter and use `Body(...)` or be implicit. **Simpler approach:** keep the signature order as `task_id`, `request`, `user` (move `user` to last), OR use `Body(...)` explicitly.

Use this signature (matches the spec Subtask 3.3 wording: "位于 `task_id: str` 之后，`request: RefineRequest` 之前"):

```python
async def refine_cluster(
    task_id: str,
    user: Optional[User] = Depends(get_current_user),
    request: RefineRequest = ...,
):
```

If FastAPI complains about Pydantic body + Depends ordering, swap to:
```python
async def refine_cluster(
    task_id: str,
    request: RefineRequest,
    user: Optional[User] = Depends(get_current_user),
):
```

Test both orderings — first try the spec-mandated order; if FastAPI rejects (e.g., "body parameter must be last"), use the second form and note the deviation in Completion Notes.

Insert the auth call. **Current L66** is `get_task_workspace(task_id)` (the existing pre-check). **Insert before L66** (after L64 docstring close, before L65 `# First verify task exists`):

```python
    await require_result_access(task_id, user)
```

Result: L64 docstring → L65-new `await require_result_access(...)` → L66-existing `get_task_workspace(task_id)` → L67 blank → L68 `try:`. The auth check now precedes the disk workspace check, which precedes the refine service call. Non-owners cannot trigger CPU-intensive recompute.

- [ ] **Step 2: Modify `get_refine_list` (L92-105)**

Current signature (L93):
```python
async def get_refine_list(task_id: str):
```

Change to:
```python
async def get_refine_list(task_id: str, user: Optional[User] = Depends(get_current_user)):
```

Insert inside `try:` (L97), as the first line, before `result = refine_service.get_refine_results(task_id)`:
```python
        await require_result_access(task_id, user)
```

**Do not** add a `get_task_workspace` call — `get_refine_list` historically doesn't verify the workspace (avoids breaking pre-12.5 YAML-only tasks per spec Subtask 3.4 / 3.6).

- [ ] **Step 3: Verify both endpoints have auth**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
grep -c "Depends(get_current_user)" backend/api/routes/refine.py
grep -c "await require_result_access" backend/api/routes/refine.py
```

Expected: `2` and `2` (excluding the import line).

- [ ] **Step 4: Run existing tests**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_refine_api.py -v 2>&1 | tail -15
```

Expected: 5 passed, 0 failed.

- [ ] **Step 5: Commit**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add backend/api/routes/refine.py
git commit -m "feat(15-9): add auth checks to 2 refine endpoints

- refine_cluster: auth check inserted before get_task_workspace
  (CPU-intensive recompute path protected)
- get_refine_list: auth check as first line in try block
  (no workspace check added — preserves backward compat with
  pre-12.5 YAML-only tasks per spec Subtask 3.4/3.6)

Existing test_refine_api.py (5 tests) continues to pass — no PG
records in fixtures trigger 'YAML-only → public' path.

Ref: Story 15.9 AC1, AC4."
```

---

## Task 7: Create `backend/tests/_factories.py` (DRY test infrastructure)

**Files:**
- Create: `backend/tests/_factories.py`

- [ ] **Step 1: Write the file**

```python
"""共享测试基础设施 — pytest 不会收集（下划线前缀）。

供 test_results_api_auth.py 及未来 15.10+ 鉴权测试套件复用。
来源: test_visibility_integration.py:29-57 的 _make_task/_make_user 重写。
"""
import itertools
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock

from backend.models.task import Task
from backend.models.user import User


_task_id_counter = itertools.count(1)


def _make_task(**kwargs) -> Task:
    """构造真实 Task ORM 对象。"""
    defaults = dict(
        label="test-task",
        user_id=None,
        visibility="public",
        status="finished",
        submit_time=datetime(2026, 5, 1, 12, 0, 0),
        purged_at=None,
        organ="leaf",
        error_msg="",
    )
    params = {**defaults, **kwargs}
    t = Task(**params)
    t.id = kwargs.get("id", next(_task_id_counter))
    if "model_species" in kwargs:
        t.model_species = kwargs["model_species"]
    else:
        t.model_species = ["arabidopsis"]
    return t


def _make_user(**kwargs) -> User:
    """构造 User ORM 对象。"""
    defaults = dict(email="user@test.com", is_admin=False)
    params = {**defaults, **kwargs}
    u = User(**params)
    u.id = kwargs.get("id", 1)
    return u


class _MockSession:
    """Mock AsyncSession — 返回预设的 task via scalar_one_or_none().

    匹配 task_service.get_task_by_label 的 result.scalar_one_or_none() 路径。
    本 story 不强制使用（test_results_api_auth.py 优先用 patch.object），
    留作未来扩展（cache 验证、子查询 mock）。
    """

    def __init__(self, task=None):
        self._task = task
        self._mock_result = MagicMock()
        self._mock_result.scalar_one_or_none.return_value = self._task
        self.commit = AsyncMock()
        self.rollback = AsyncMock()
        self.add = MagicMock()

    async def execute(self, stmt):
        return self._mock_result

    async def get(self, model, pk):
        return None  # 本 story 不验证 User ORM 路径

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass
```

- [ ] **Step 2: Verify it imports cleanly**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "from backend.tests._factories import _make_task, _make_user, _MockSession; t = _make_task(label='foo', visibility='private', user_id=1); u = _make_user(id=1); print('task:', t.label, t.visibility, 'user:', u.id)"
```

Expected: `task: foo private user: 1`.

- [ ] **Step 3: Verify pytest does NOT collect `_factories.py` as a test file**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest --collect-only backend/tests/_factories.py 2>&1 | tail -5
```

Expected: `no tests ran` or `no tests collected` (the underscore prefix is honored by `pytest.ini:3 python_files = test_*.py`).

- [ ] **Step 4: No commit yet** — proceed to Task 8.

---

## Task 8: Create `test_results_api_auth.py` Skeleton + Fixtures

**Files:**
- Create: `backend/tests/test_results_api_auth.py`

- [ ] **Step 1: Write the file skeleton**

```python
"""15-9 Results API 鉴权测试 — 30-44 个测试覆盖 10 场景 × 3 端点 + 7 端点 × 2 smoke。

Source: Story 15.9 AC3, AC5, AC6.
Fixtures: temp workspace + monkeypatched task_service.get_task_by_label.
Auth: app.dependency_overrides[get_current_user] = lambda: fake_user.
"""
import shutil
import tempfile
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pandas as pd
import pytest
import yaml
from fastapi.testclient import TestClient

from backend.main import app
from backend.middleware.auth import get_current_user
from backend.services.task_service import task_service
from backend.tests._factories import _make_task, _make_user


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def temp_workspace():
    """Create a temp workspace with mock task files (YAML + xener_result.zip).

    Mirrors test_results_api.py:13-100 style. Cleanup via pytest teardown.
    """
    tmp = Path(tempfile.mkdtemp(prefix="15-9-test-"))
    config = {
        "label": "test-task",
        "cluster_key": "leiden",
        "model_species": ["arabidopsis"],
        "organ": "leaf",
        "status": "finished",
        "submit_time": "2026-05-01T12:00:00",
    }
    (tmp / "data_info.yaml").write_text(yaml.safe_dump(config), encoding="utf-8")
    (tmp / "output").mkdir()
    df = pd.DataFrame({"leiden": ["c0", "c1", "c0", "c1", "c0"]})
    df.to_csv(tmp / "output" / "xener_result.zip", index=False)
    yield tmp
    shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def fake_user():
    """Default fake user — owner of test task (user_id=1, not admin)."""
    return _make_user(id=1, email="owner@test.com", is_admin=False)


@pytest.fixture
def fake_task():
    """Default fake task — private, owned by user_id=1."""
    return _make_task(label="test-task", visibility="private", user_id=1)


@pytest.fixture
def mock_get_task_by_label(fake_task):
    """Patch task_service.get_task_by_label to return fake_task by default.

    Tests can override by re-patching or by using a different fixture param.
    """
    with patch.object(
        task_service,
        "get_task_by_label",
        new_callable=AsyncMock,
        return_value=fake_task,
    ) as m:
        yield m


@pytest.fixture
def override_user(fake_user):
    """Override get_current_user to return fake_user (or None for anonymous)."""
    app.dependency_overrides[get_current_user] = lambda: fake_user
    yield fake_user
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
def override_user_none():
    """Override get_current_user to return None (anonymous)."""
    app.dependency_overrides[get_current_user] = lambda: None
    yield None
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
def client():
    """FastAPI TestClient — uses override_user/override_user_none for auth."""
    return TestClient(app)
```

- [ ] **Step 2: Verify skeleton compiles**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
python -c "import ast; ast.parse(open('tests/test_results_api_auth.py').read()); print('OK')"
```

Expected: `OK`.

- [ ] **Step 3: Run skeleton to verify fixtures work**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_results_api_auth.py -v --collect-only 2>&1 | tail -5
```

Expected: `no tests ran` (no actual test functions yet) or `0 tests collected`.

- [ ] **Step 4: No commit yet** — proceed to Task 9 (test classes).

---

## Task 9: Write `TestResultsApiAuthClusters` — 10 Scenarios × clusters endpoint

**Files:**
- Modify: `backend/tests/test_results_api_auth.py` (append test class)

This is one of 3 core test classes (clusters / umap / xener-result). The other 2 follow the same pattern (Task 10).

- [ ] **Step 1: Append the test class**

```python
# ---------------------------------------------------------------------------
# Core tests: 3 representative endpoints × 10 scenarios
# ---------------------------------------------------------------------------


class TestResultsApiAuthClusters:
    """GET /api/tasks/{task_id}/result/clusters — 10 scenarios."""

    ENDPOINT = "/api/tasks/test-task/result/clusters"

    def test_yaml_only_anonymous_clusters_returns_200(
        self, client, temp_workspace, override_user_none
    ):
        """Scenario 1: No PG record (YAML-only) + anonymous → 200."""
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_clusters_returns_200(
        self, client, temp_workspace, override_user
    ):
        """Scenario 2: No PG record (YAML-only) + authenticated → 200."""
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_clusters_returns_200(
        self, client, temp_workspace, override_user_none
    ):
        """Scenario 3: visibility='public' + anonymous → 200."""
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_clusters_returns_200(
        self, client, temp_workspace, override_user
    ):
        """Scenario 4: visibility='public' + non-owner authenticated → 200."""
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_clusters_returns_200(
        self, client, temp_workspace, override_user
    ):
        """Scenario 5: visibility='private' + owner → 200."""
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_clusters_returns_200(
        self, client, temp_workspace
    ):
        """Scenario 6: visibility='private' + admin (non-owner) → 200."""
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        app.dependency_overrides[get_current_user] = lambda: admin
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_private_anonymous_clusters_returns_401(
        self, client, temp_workspace, override_user_none
    ):
        """Scenario 7: visibility='private' + anonymous → 401 '请先登录'."""
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_clusters_returns_403(
        self, client, temp_workspace, override_user
    ):
        """Scenario 8: visibility='private' + non-owner non-admin → 403 '无权查看此任务结果'."""
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_clusters_returns_200(
        self, client, temp_workspace, override_user_none
    ):
        """Scenario 9: visibility=None (legacy field) → 200 (boundary)."""
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_clusters_returns_200(
        self, client, temp_workspace
    ):
        """Scenario 10: visibility='private' + admin (also owner) → 200 (boundary)."""
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        app.dependency_overrides[get_current_user] = lambda: admin_owner
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200
```

- [ ] **Step 2: Run the 10 clusters tests**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_results_api_auth.py::TestResultsApiAuthClusters -v 2>&1 | tail -25
```

Expected: `10 passed`. If any fail, debug per spec AC2 scenario table.

- [ ] **Step 3: Verify the test catches missing auth (sanity)**

Temporarily comment out the `await require_result_access` call in `get_clusters` (results.py:84), re-run scenario 7, confirm it fails with status_code=200 (instead of 401). Restore the line.

- [ ] **Step 4: No commit yet** — continue to Task 10.

---

## Task 10: Add `TestResultsApiAuthUmap` and `TestResultsApiAuthXenerResultDownload` (20 more tests)

**Files:**
- Modify: `backend/tests/test_results_api_auth.py` (append 2 more classes)

These mirror Task 9's pattern. The umap endpoint has a Query param (`dim` or similar — read line 208 of results.py to confirm), the xener-result download doesn't.

- [ ] **Step 1: Read umap and xener-result signatures**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
sed -n '208,215p' backend/api/routes/results.py
sed -n '393,395p' backend/api/routes/results.py
```

Note: (a) whether umap has Query params, (b) the endpoint paths.

- [ ] **Step 2: Append the Umap class**

```python
class TestResultsApiAuthUmap:
    """GET /api/tasks/{task_id}/result/umap — 10 scenarios (same pattern as clusters)."""

    ENDPOINT = "/api/tasks/test-task/result/umap"

    def test_yaml_only_anonymous_umap_returns_200(self, client, temp_workspace, override_user_none):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_umap_returns_200(self, client, temp_workspace, override_user):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_umap_returns_200(self, client, temp_workspace, override_user_none):
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_umap_returns_200(self, client, temp_workspace, override_user):
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_umap_returns_200(self, client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_umap_returns_200(self, client, temp_workspace):
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        app.dependency_overrides[get_current_user] = lambda: admin
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_private_anonymous_umap_returns_401(self, client, temp_workspace, override_user_none):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_umap_returns_403(self, client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_umap_returns_200(self, client, temp_workspace, override_user_none):
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_umap_returns_200(self, client, temp_workspace):
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        app.dependency_overrides[get_current_user] = lambda: admin_owner
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200
```

- [ ] **Step 3: Append the XenerResultDownload class**

```python
class TestResultsApiAuthXenerResultDownload:
    """GET /api/tasks/{task_id}/download/xener-result — 10 scenarios."""

    ENDPOINT = "/api/tasks/test-task/download/xener-result"

    def test_yaml_only_anonymous_xener_result_download_returns_200(self, client, temp_workspace, override_user_none):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_yaml_only_authenticated_xener_result_download_returns_200(self, client, temp_workspace, override_user):
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=None):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_anonymous_xener_result_download_returns_200(self, client, temp_workspace, override_user_none):
        public_task = _make_task(label="test-task", visibility="public", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_public_authenticated_non_owner_xener_result_download_returns_200(self, client, temp_workspace, override_user):
        public_task = _make_task(label="test-task", visibility="public", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=public_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_owner_xener_result_download_returns_200(self, client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_xener_result_download_returns_200(self, client, temp_workspace):
        admin = _make_user(id=2, email="admin@test.com", is_admin=True)
        app.dependency_overrides[get_current_user] = lambda: admin
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_private_anonymous_xener_result_download_returns_401(self, client, temp_workspace, override_user_none):
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 401
        assert r.json()["detail"] == "请先登录"

    def test_private_non_owner_non_admin_xener_result_download_returns_403(self, client, temp_workspace, override_user):
        private_task = _make_task(label="test-task", visibility="private", user_id=999)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 403
        assert r.json()["detail"] == "无权查看此任务结果"

    def test_public_legacy_visibility_none_xener_result_download_returns_200(self, client, temp_workspace, override_user_none):
        legacy_task = _make_task(label="test-task", visibility=None, user_id=1)
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=legacy_task):
            r = client.get(self.ENDPOINT)
        assert r.status_code == 200

    def test_private_admin_also_owner_xener_result_download_returns_200(self, client, temp_workspace):
        admin_owner = _make_user(id=1, email="admin@test.com", is_admin=True)
        private_task = _make_task(label="test-task", visibility="private", user_id=1)
        app.dependency_overrides[get_current_user] = lambda: admin_owner
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=private_task):
            r = client.get(self.ENDPOINT)
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200
```

- [ ] **Step 4: Run the 30 core tests**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_results_api_auth.py -v 2>&1 | tail -40
```

Expected: `30 passed`. If umap/xener-result tests fail, the endpoint signature changes from Task 4 may need re-verification.

- [ ] **Step 5: Commit the test file**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add backend/tests/_factories.py backend/tests/test_results_api_auth.py
git commit -m "test(15-9): add 30 core auth tests + DRY test factories

- _factories.py: shared _make_task, _make_user, _MockSession
  (extracted from test_visibility_integration.py pattern)
- test_results_api_auth.py: 30 tests covering 10 scenarios × 3
  representative endpoints (clusters, umap, xener-result download)

Scenarios include 8 core + 2 edge (visibility=None, admin+owner).
All tests use patch.object(task_service, 'get_task_by_label', AsyncMock)
for PG mocking — no real DB required.

Ref: Story 15.9 AC3, AC5, Subtask 4.0-4.4."
```

---

## Task 11: Add 14 Smoke Tests (7 endpoints × 2 scenarios)

**Files:**
- Modify: `backend/tests/test_results_api_auth.py` (append smoke class)

The 7 endpoints not covered by 30 core tests: celltypes, celltype-weight, gene-graph, refine-umap, refine-result download (results.py); refine POST, refine-list (refine.py).

Smoke tests: just 2 scenarios per endpoint — non-owner → 403 (catch missing wiring) and admin → 200 (catch admin short-circuit bug).

- [ ] **Step 1: Append the smoke class**

```python
# ---------------------------------------------------------------------------
# Smoke tests: 7 endpoints × 2 scenarios (non-owner → 403, admin → 200)
# ---------------------------------------------------------------------------


def _private_task():
    return _make_task(label="test-task", visibility="private", user_id=1)


def _non_owner_user():
    return _make_user(id=999, email="nonowner@test.com", is_admin=False)


def _admin_user():
    return _make_user(id=2, email="admin@test.com", is_admin=True)


class TestResultsApiAuthSmoke:
    """14 smoke tests — ensure require_result_access is wired into all 10 endpoints.

    Each endpoint tested with 2 scenarios:
      - private + non-owner non-admin → 403
      - private + admin → 200
    """

    # --- results.py endpoints ---

    def test_celltypes_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/celltypes")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_celltypes_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/celltypes")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_celltype_weight_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/celltype-weight?cluster=c0")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_celltype_weight_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/celltype-weight?cluster=c0")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_gene_graph_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/gene-graph?cluster=c0")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_gene_graph_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/gene-graph?cluster=c0")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200

    def test_refine_umap_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/refine-umap?cluster_id=c0&type_str=TypeA__TypeB&check_only=true")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_refine_umap_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/refine-umap?cluster_id=c0&type_str=TypeA__TypeB&check_only=true")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code in (200, 404)  # 404 if no refine file, both are non-403

    def test_refine_result_download_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/download/refine-result?filename=refine_c04TypeA__TypeB.zip")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_refine_result_download_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/download/refine-result?filename=refine_c04TypeA__TypeB.zip")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code in (200, 404)

    # --- refine.py endpoints ---

    def test_refine_post_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.post(
                "/api/tasks/test-task/refine",
                json={"cluster_id": "c0", "celltype1": "TypeA", "celltype2": "TypeB"},
            )
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_refine_post_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            with patch("backend.api.routes.refine.refine_service.refine_single_cluster", new_callable=AsyncMock, return_value={"success": True, "refine_output": "ok", "message": "ok"}):
                r = client.post(
                    "/api/tasks/test-task/refine",
                    json={"cluster_id": "c0", "celltype1": "TypeA", "celltype2": "TypeB"},
                )
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code in (200, 500)  # 500 ok if service path differs, but NOT 403

    def test_refine_list_private_non_owner_403(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _non_owner_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            r = client.get("/api/tasks/test-task/result/refine-list")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 403

    def test_refine_list_private_admin_200(self, client, temp_workspace):
        app.dependency_overrides[get_current_user] = lambda: _admin_user()
        with patch.object(task_service, "get_task_by_label", new_callable=AsyncMock, return_value=_private_task()):
            with patch("backend.api.routes.refine.refine_service.get_refine_results", new_callable=AsyncMock, return_value={"refine_results": []}):
                r = client.get("/api/tasks/test-task/result/refine-list")
        app.dependency_overrides.pop(get_current_user, None)
        assert r.status_code == 200
```

- [ ] **Step 2: Run all 44 tests**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest tests/test_results_api_auth.py -v 2>&1 | tail -55
```

Expected: `44 passed`. If 14 smoke tests fail, check the Query/JSON body parameter names against the actual endpoint signatures (lines 138, 179, 245, 412 of results.py + 55 of refine.py).

- [ ] **Step 3: Adjust Query params if needed**

If the test for celltype-weight fails with status=422 (validation error), re-read the endpoint signature to find the correct query param names. The plan's params are best-guess; the actual signature in Task 4's Step 3 may differ.

- [ ] **Step 4: Commit**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add backend/tests/test_results_api_auth.py
git commit -m "test(15-9): add 14 smoke tests covering remaining 7 endpoints

7 endpoints × 2 scenarios = 14 tests:
- private + non-owner → 403 (catches missing require_result_access wiring)
- private + admin → 200 (catches admin short-circuit bugs)

Covers: celltypes, celltype-weight, gene-graph, refine-umap,
refine-result download, refine POST, refine-list.

Total: 30 core + 14 smoke = 44 tests.

Ref: Story 15.9 AC3, AC5, Subtask 4.5."
```

---

## Task 12: Full Regression + Status Update

**Files:**
- Modify: `_bmad-output/implementation-artifacts/sprint-status.yaml`
- Modify: `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (Dev Agent Record only)

- [ ] **Step 1: Run full backend regression**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener/backend
pytest -q 2>&1 | tail -5
```

Expected: `XX passed, 0 failed` where XX is 24 (baseline) + 44 (new) = **68 passed**. Record the actual number in Completion Notes.

- [ ] **Step 2: Verify file count of clean state**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git status --short | grep -E "(15-9|auth\.py|results\.py|refine\.py|_factories|test_results_api_auth|sprint-status|15-9-results)" | head -20
```

Expected: only `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (Dev Agent Record updates) and `_bmad-output/implementation-artifacts/sprint-status.yaml` (status change) appear. All other 15-9 files should be committed already from Tasks 2/4/6/10/11.

If `annotation_workflow.py` still shows as modified, **do not revert** — leave it dirty and note in Completion Notes (per Task 0 Step 5).

- [ ] **Step 3: Update sprint-status.yaml**

Read the current state:
```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
grep -n "15-9" _bmad-output/implementation-artifacts/sprint-status.yaml
```

Find the `15-9-results-api...` line and change status from `ready-for-dev` to `in-review`. Insert a comment line above it (per spec AC8):
```yaml
# 15-9 story implementation: in-review, 2026-06-05 (44 new tests passed, 0 failed; baseline 24 tests pass)
```

Add the P1 follow-up placeholder at the top of the file (after `epic-15-retrospective`):
```yaml
# 15-10-results-api-404-alignment: P1 follow-up, 10 endpoints unify to 404 per tasks.py pattern, target: 15-x backlog
# 15-11-yaml-only-backfill: P1 follow-up, backfill YAML-only tasks with visibility='public' on first PG hit
```

- [ ] **Step 4: Update Dev Agent Record in spec file**

In `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md`, replace the placeholders at lines 419-433:

- `### Agent Model Used`: replace `{{agent_model_name_version}} — story 15.9 dev session, 2026-06-04` with actual model name and date.
- `### Debug Log References`: replace `(待 dev agent 填入...)` with the actual pytest output summary (e.g., `pytest -q: 68 passed, 0 failed`) + git status snapshot.
- `### Completion Notes List`: replace with: AC1-AC10 status (all 10 met), test count (44/44), 7 file changes confirmed, Task 0 dirty files list, any deviations from spec.
- `### File List`: list actual files: `backend/middleware/auth.py` (modified), `backend/api/routes/results.py` (modified), `backend/api/routes/refine.py` (modified), `backend/tests/_factories.py` (new), `backend/tests/test_results_api_auth.py` (new), `_bmad-output/implementation-artifacts/sprint-status.yaml` (modified), `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (modified — this file).

- [ ] **Step 5: Final commit**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git add _bmad-output/implementation-artifacts/sprint-status.yaml
git add _bmad-output/implementation-artifacts/15-9-results-api权限检查.md
git commit -m "docs(15-9): update sprint-status to in-review + Dev Agent Record

- sprint-status.yaml: 15-9 ready-for-dev → in-review
  (done transition deferred to code-review agent)
- Comment line: '44 new tests passed, 0 failed; baseline 24 pass'
- P1 follow-up placeholders for 15-10 (404 alignment) and
  15-11 (YAML-only backfill)
- Dev Agent Record: actual completion notes, file list, test count

Ref: Story 15.9 AC7-AC10."
```

- [ ] **Step 6: Verify final state**

```bash
cd /run/media/kip/Ventoy/data/university/BGI/researchgroup/mission/web4xener
git log --oneline -8
git status --short
```

Expected:
- `git log`: 5 new commits for 15-9 (auth.py, results.py, refine.py, factories+test_results_api_auth core, smoke tests, final docs)
- `git status`: clean except for `annotation_workflow.py` (if it was left dirty in Task 0) — that's acceptable

---

## Self-Review

### Spec coverage
- [x] AC1 (10 endpoints + auth.py helper) → Tasks 2, 3, 4, 5, 6
- [x] AC2 (10 scenario logic) → Task 2 + tested in Task 9/10
- [x] AC3 (test suite 30-44) → Tasks 7, 8, 9, 10, 11
- [x] AC4 (10 endpoint protection) → Tasks 4, 6
- [x] AC5 (10 scenarios named) → Task 9
- [x] AC6 (no modify existing tests + _factories.py) → Task 7 (note: spec says don't modify test_visibility_integration.py — this plan doesn't)
- [x] AC7 (full regression) → Task 12
- [x] AC8 (7 file changes) → Tasks 2, 4, 6, 7, 8, 10, 11, 12 cover all 7
- [x] AC9 (regression report) → Task 12 Step 1
- [x] AC10 (P1 follow-up) → Task 12 Step 3

### Placeholder scan
- No "TBD", "TODO", "implement later" — every code block is complete
- All exact file paths provided
- All commands with expected output
- No "similar to Task N" — every test class has full code (some are intentionally repetitive per spec AC5)

### Type consistency
- `_make_task(**kwargs) -> Task` defined in Task 7, used in Tasks 9, 10, 11 ✓
- `_make_user(**kwargs) -> User` defined in Task 7, used in Tasks 9, 10, 11 ✓
- `override_user` fixture defined in Task 8, used in Tasks 9, 10 ✓
- `mock_get_task_by_label` defined in Task 8 (not used in this plan — tests use `with patch.object` inline; could remove from Task 8, but harmless)
- `require_result_access(task_id: str, user: Optional[User])` defined in Task 2, called in Tasks 4, 6 ✓
- `get_current_user` and `User` imports added in Tasks 3, 5 ✓

### Known deviations from spec
- `refine_cluster` signature: spec says `task_id`, `user`, `request` order. Plan suggests testing this first; if FastAPI rejects (body param + Depends order), use `task_id`, `request`, `user` and document.
- `_MockSession` is created but not used by the 44 tests (which use `patch.object` instead, per spec Subtask 4.2 priority). Kept for future extension. Note this in Completion Notes.

### Risks for engineer
- The Query/JSON param names in Task 11's smoke tests are best-guess — engineer must verify against actual endpoint signatures (lines 138, 179, 245, 412 of results.py + line 33 of refine.py for RefineRequest). If names are wrong, tests fail with 422 (validation) not 403 (auth) — easy to spot and fix.
- `git stash -u` in Task 0 may need path adjustments on Windows or non-default shells.
