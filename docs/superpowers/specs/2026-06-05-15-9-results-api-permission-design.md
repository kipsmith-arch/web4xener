# Design: Story 15.9 Results API Permission Checks

**Date:** 2026-06-05
**Status:** Approved (brainstorming validation pass)
**Baseline commit:** 499f3eb (`story15.8_finish`)
**Source spec:** `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (r14, 480 lines)
**Next step:** writing-plans

## Purpose

Add authentication and private-task ownership checks to 10 results/refine API endpoints in `backend/api/routes/results.py` (8 endpoints) and `backend/api/routes/refine.py` (2 endpoints), preventing anonymous and non-owner access to private task data, gene graphs, UMAP visualizations, file downloads, and refine analysis inputs.

## Approach (1 line)

Single `require_result_access(task_id, user)` helper in `backend/middleware/auth.py`, called at the top of each endpoint handler, enforcing 401 (anonymous + private) / 403 (non-owner + non-admin + private) / pass-through (public or owner or admin).

## Key Decisions

| # | Decision | Rationale | Trade-off |
|---|----------|-----------|-----------|
| 1 | 403 over 404 on permission denial | `epics.md` L2225 explicit instruction | Reveals task_id existence (enumeration risk) — P1 follow-up `15-10-results-api-404-alignment` |
| 2 | Helper in `auth.py` (DRY) | 10 endpoints share same rule; `require_auth`/`require_owner` naming family | Cross-file import in 2 files (vs 10 duplications) |
| 3 | YAML-only (no PG record) = public | Backward compat with pre-12.5 tasks; matches `tasks.py:list_tasks` behavior | Known risk: anyone with guessable task_id reads legacy data — P1 follow-up `15-11-yaml-only-backfill` |
| 4 | Admin short-circuit | Matches `require_owner` L107 semantics: `user.id != task.user_id and not user.is_admin` | Audit logging for admin access deferred to security observability epic |
| 5 | `patch.object(task_service, "get_task_by_label", AsyncMock)` for test mocking | Direct, stable; matches existing `task_service.get_task_by_label` at `task_service.py:242-247` | `_MockSession` left as future-extension helper, not required by 30-44 tests |
| 6 | 30-44 tests (10 scenarios × 3 endpoints + 7 smoke × 2) | Exhaustively covers 8 core + 2 edge scenarios; smoke catches per-endpoint wiring bugs | High test count for "add auth" — justified as template for 15.10+ stories |
| 7 | 7 file changes (relaxed to "at least 7, dev isolates unrelated") | Matches 15-8 workflow hygiene issues (`.gitignore`/`.bak`/etc.); P2 chore for repo hygiene | "Exactly 7" not a hard AC |

## Scope

### IN (modify or create)
1. `backend/middleware/auth.py` — add `require_result_access` + 1 import (`task_service`)
2. `backend/api/routes/results.py` — 8 endpoints (signature + handler), 3 imports
3. `backend/api/routes/refine.py` — 2 endpoints (signature + handler), 3 imports
4. `backend/tests/_factories.py` (new) — `_make_task`, `_make_user`, `_MockSession` (DRY test infra)
5. `backend/tests/test_results_api_auth.py` (new) — 30-44 tests
6. `_bmad-output/implementation-artifacts/sprint-status.yaml` — `15-9-...` ready-for-dev → in-review
7. `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` — Dev Agent Record section only

### OUT (not touched)
- Frontend (uses `apiClient` with auto JWT injection)
- `backend/services/task_service.py`, `backend/models/task.py`, `backend/models/user.py`
- `backend/main.py`, `test_visibility_integration.py` (582 lines frozen as future ref)
- CI workflow, `pyproject.toml`, `requirements.txt`
- 403→404 migration (P1 follow-up `15-10`)
- YAML-only backfill (P1 follow-up `15-11`)
- Admin audit logging, rate limiting, refine_service multi-layer defense (security observability epic)
- Repo hygiene fix (`.gitignore`/`.bak`/etc. — P2 chore)

## Risk Register (acknowledged, not mitigated this story)

| Risk | Severity | Mitigation status | Follow-up |
|------|----------|-------------------|----------|
| 403 reveals task_id existence | HIGH | P1 follow-up queued | `15-10-results-api-404-alignment` |
| YAML-only tasks readable by anyone | HIGH | Pre-existing risk (not new); P1 follow-up queued | `15-11-yaml-only-backfill` |
| `task.visibility=None` (legacy) treated as public | MEDIUM | Matches `tasks.py:list_tasks` filter; backfill deferred | Backfill chore before strict default |
| Admin access unlogged | MEDIUM | Outside "permission check" scope | Security observability epic |
| `refine_service` direct calls bypass `require_result_access` | LOW | No current bypass path exists | Multi-layer defense chore |
| 25+ unrelated dirty files in working tree | LOW | Task 0 instructs dev to `git checkout --` / `git stash` | Repo hygiene P2 chore |

## Brainstorming Outcome

**Skill used:** brainstorming (auto-loaded when spec was referenced)
**Process:**
1. Verified spec against current code (`auth.py:108`, `refine.py:105`, `results.py:437`, baseline `499f3eb` all match) — no drift
2. Confirmed with user: design is complete; proceed to plan without revisiting 403/404, test count, or mock strategy
3. No alternative approaches needed — spec baked in all decisions with explicit rationale and follow-up queueing

**Concerns raised and addressed in spec (not requiring redesign):**
- Circular import risk: spec has Subtask 1.3.0 pre-validation step + fallback path
- Stale cache in `get_refine_umap` after non-owner-triggered recompute: non-owner never reaches recompute (403 first)
- Test count 30-44 deemed justified as template for 15.10+ auth stories
- 7-file-change count relaxed (not "exactly 7") to match 15-8 workflow reality

## Implementation Constraints (from spec, abbreviated)

- **`Depends(get_current_user)` placement:** after `task_id`, before any `Query`/`Body` params
- **Function length:** `require_result_access` body ≤ 20 lines
- **Error messages:** 401 → "请先登录"; 403 → "无权查看此任务结果" (more specific than `require_owner`'s "无权操作此任务")
- **Import check:** `from backend.services.task_service import task_service` must not cause circular import
- **Test framework:** pytest, `cd backend && pytest`
- **Mock strategy:** `patch.object(task_service, "get_task_by_label", new_callable=AsyncMock)` for PG mocking
- **Fixture cleanup:** `app.dependency_overrides.pop(get_current_user, None)` (not `clear()`)

## Self-Review

- [x] **Placeholders:** None — spec is fully filled (only Dev Agent Record sections are placeholders, by design — filled by dev agent)
- [x] **Internal consistency:** AC1-AC10 align with Tasks 0-5; Source tree components table matches AC8 file list
- [x] **Scope check:** Single story, ~480 lines, 7 file changes — focused, no decomposition needed
- [x] **Ambiguity check:** Line numbers explicitly marked as "dev-actual overrides suggested"; 2 edge scenarios added (r14) to remove ambiguity
- [x] **No contradictions:** Review Revisions table (r1-r14) confirms all in-place corrections

## References

- **Authoritative spec:** `_bmad-output/implementation-artifacts/15-9-results-api权限检查.md` (r14, 2026-06-05)
- **Architecture:** `_bmad-output/planning-artifacts/architecture.md` L780-1100 (auth middleware, ownership patterns)
- **Reference implementation:** `backend/api/routes/tasks.py:254-274` (visibility check, returns 404)
- **Test template:** `backend/tests/test_visibility_integration.py:1-582` (Frozen — DRY ref into `_factories.py` only for new tests)
- **Prior story hygiene lessons:** `_bmad-output/implementation-artifacts/15-8-epic-13行动项收尾.md` (Task 0 pattern)
