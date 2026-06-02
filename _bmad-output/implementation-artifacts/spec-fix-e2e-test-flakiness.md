---
title: Fix E2E test flakiness in login and auth specs
type: bugfix
created: 2026-05-26
status: done
route: one-shot
---

# Fix E2E test flakiness in login and auth specs

## Intent

**Problem:** E2E tests across 5 spec files fail with TimeoutError — `locator.click` and `locator.waitFor` time out when the page hasn't loaded (`login.spec.ts`) or when parallel tests compete for Redis rate limits on the same email (`auth.spec.ts`, `tasks.spec.ts`, `task-visibility.spec.ts`, `admin.spec.ts`).

**Approach:** Add `page.goto('/')` to all login tests that were missing it, and give each parallel test its own unique email for login to avoid rate-limiting collisions. For admin tests where the email must match a configured admin address, use `describe.serial` to prevent parallel rate-limit contention.

## Suggested Review Order

1. `frontend/e2e/login.spec.ts:13` — Added `page.goto('/')` to 14 tests. Verify each test navigates before interacting.
2. `frontend/e2e/login.spec.ts:144` — Fixed localStorage key from `token` to `xener_token` to match the real app key.
3. `frontend/e2e/auth.spec.ts:5` — Unique emails per test (`e2e-auth-1` through `-4`) to avoid parallel rate-limit contention.
4. `frontend/e2e/task-visibility.spec.ts:10` — Moved `loginViaEmail` from `beforeEach` into individual tests with unique emails.
5. `frontend/e2e/tasks.spec.ts:12` — Same pattern: login removed from `beforeEach`, each test uses unique email.
6. `frontend/e2e/admin.spec.ts:4` — Changed `describe` to `describe.serial` to serialize admin tests (admin email must match config, cannot use unique addresses).
