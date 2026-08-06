/**
 * Story 24.C2 — global mobile E2E smoke (Task 3 / AC2).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts. All network
 * calls are mocked with page.route — no backend needed, including auth
 * (GET /api/auth/me returns an admin user via mockAuthAsAdmin).
 *
 * Full-path smoke: Landing → LabDashboard (/try) → ReportPage (/result/:taskId)
 * → Admin (/admin), asserting each page's key data-testids render, there is
 * no JS crash, and navigation is reachable. /admin additionally asserts the
 * three cards stack in a single column with no horizontal overflow.
 *
 * Page-specific overflow tolerance (per Story 24.C2 Dev Notes):
 *   - Landing  (24.C1 adapted) → assert no horizontal overflow
 *   - /try     (24.A1 backlog: .lab-dashboard still min-width:1024px)
 *              → assert reachability + key testids + task label ONLY
 *   - /result  (24.B1 adapted) → assert single column + sections + no overflow
 *   - /admin   (own adaptation) → assert three cards single column + no overflow
 *
 * The /admin route guard reads the module-scoped currentUser, so all hops are
 * client-side SPA navigation (navigateViaRouter) — currentUser gets populated
 * when /try's LabDashboard runs checkAuth(), and stays populated for /admin.
 */
import { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockAuthAsAdmin, mockResultPageApi, mockWeights } from './support/helpers/result-page';
import { assertViewportIsMobile, navigateViaRouter } from './support/helpers/mobile';

const TASK_ID = 2420;
const TASK_LABEL = 'Story 24.C2 global smoke task';

/** Assert the page body never scrolls horizontally at the current viewport. */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflows = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  });
  expect(overflows).toBe(false);
}

/** Assert a grid container resolves to exactly the expected number of tracks. */
async function expectColumnCount(page: Page, selector: string, expected: number): Promise<void> {
  const result = await page.locator(selector).evaluate((el) => {
    const style = getComputedStyle(el as HTMLElement);
    return { display: style.display, tracks: style.gridTemplateColumns.trim() };
  });
  // Guard against a flex regression: gridTemplateColumns computes to 'none'
  // on non-grid elements, whose split(/\s+/) would vacuously pass a count of 1.
  expect(result.display).toBe('grid');
  const count = result.tracks === 'none' ? 0 : result.tracks.split(/\s+/).length;
  expect(count).toBe(expected);
}

test.describe('Story 24.C2 — global mobile smoke (AC2)', () => {
  test('full path Landing → /try → /result/:taskId → /admin on mobile', async ({ page }) => {
    await assertViewportIsMobile(page);

    // AC2 "no JS crash": collect page errors across the whole client-side path.
    // Client-side router navigation never does a full page load, so visibility
    // assertions alone would miss mount-time crashes on /result and /admin.
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    const task = createTask({ task_id: TASK_ID, label: TASK_LABEL, status: 'finished' });

    // Mock admin auth (token injected per navigation + GET /me → admin).
    await mockAuthAsAdmin(page);
    // Mock the task list for /try's loadTaskList() so a task label renders.
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [task] } });
    });
    // Mock the ReportPage data set (24.B1 mobile-report-layout pattern).
    await mockResultPageApi(page, TASK_ID, task, ['cluster_0']);
    await mockWeights(page, TASK_ID);

    // ---- 1. Landing (24.C1 adapted) ----
    await page.goto('/');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#result')).toBeVisible();
    await expect(page.locator('#how')).toBeVisible();
    await expect(page.locator('#io')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // ---- 2. /try (24.A1 backlog — reachability + key testids + label only) ----
    await navigateViaRouter(page, '/try');
    // left-sidebar is a CLOSED drawer on mobile (visibility:hidden) — assert
    // the drawer toggle button + the always-visible columns instead, then open
    // the drawer to assert the task label inside it (24.A1).
    await expect(page.getByTestId('mobile-task-list-btn')).toBeVisible();
    await expect(page.getByTestId('center-area')).toBeVisible();
    await expect(page.getByTestId('right-sidebar')).toBeVisible();
    await page.getByTestId('mobile-task-list-btn').tap();
    await expect(page.getByText(TASK_LABEL)).toBeVisible();
    await expect(page.getByTestId('drawer-close-btn')).toBeVisible();

    // ---- 3. /result/:taskId (24.B1 layout + mobile accordion) ----
    await navigateViaRouter(page, `/result/${TASK_ID}`);
    await expect(page.getByTestId('report-page')).toBeVisible();
    await expectColumnCount(page, '.report-grid', 1);
    // Accordion (spec-mobile-report-accordion): assert the 4 headers first (they
    // force the grid to render, so the hidden-section asserts below run against a
    // rendered grid — not a still-loading one). Only Overview is expanded by default.
    await expect(page.getByTestId('report-accordion-header-overview')).toBeVisible();
    await expect(page.getByTestId('report-accordion-header-cluster')).toBeVisible();
    await expect(page.getByTestId('report-accordion-header-evidence')).toBeVisible();
    await expect(page.getByTestId('report-accordion-header-subcluster')).toBeVisible();
    await expect(page.getByTestId('section-overview')).toBeVisible();
    await expect(page.getByTestId('section-cluster')).toBeHidden();
    await expect(page.getByTestId('section-evidence')).toBeHidden();
    await expect(page.getByTestId('section-subcluster')).toBeHidden();
    await expectNoHorizontalOverflow(page);

    // ---- 4. /admin (own adaptation) ----
    await navigateViaRouter(page, '/admin');
    await expect(page.getByTestId('admin-page')).toBeVisible();
    await expect(page.getByTestId('admin-card-status')).toBeVisible();
    await expect(page.getByTestId('admin-card-users')).toBeVisible();
    await expect(page.getByTestId('admin-card-tasks')).toBeVisible();
    await expectColumnCount(page, '.admin-cards', 1);
    await expectNoHorizontalOverflow(page);

    expect(pageErrors).toEqual([]);
  });
});
