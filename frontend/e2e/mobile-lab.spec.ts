/**
 * Story 24.A1 — LabDashboard mobile E2E (AC1 / AC2 / AC3).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts, so it can
 * assert touch + mobile-breakpoint behavior without affecting the desktop
 * suites. All network calls are mocked with page.route — no backend needed.
 *
 * Covers:
 *   AC1 — mobile /try single-column stacking (right-sidebar below center-area)
 *   AC1 — task-list drawer expand/collapse + task selection closes the drawer
 *   AC2 — AssemblyLine (6 stations + done flag) does not overflow horizontally
 */
import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';
import { assertViewportIsMobile } from './support/helpers/mobile';

test.describe('Story 24.A1 — Lab mobile', () => {
  const mockTasks = [
    createTask({
      task_id: 101,
      label: 'Mobile Task Alpha',
      status: 'finished',
      visibility: 'public',
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana'],
    }),
    createTask({
      task_id: 102,
      label: 'Mobile Task Beta',
      status: 'finished',
      visibility: 'private',
    }),
  ];

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    // Selecting a finished task mounts UmapCanvas, which fetches the umap
    // endpoint; keep the "no backend needed" contract by mocking it too.
    await page.route(
      url => url.pathname === '/api/tasks/101/result/umap',
      async (route) => {
        await route.fulfill({ json: createUmapData(50, 3) });
      },
    );
  });

  test('single-column stacking: right-sidebar is below center-area (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    await expect(page.getByTestId('center-area')).toBeVisible();
    await expect(page.getByTestId('right-sidebar')).toBeVisible();

    const centerBox = await page.getByTestId('center-area').boundingBox();
    const rightBox = await page.getByTestId('right-sidebar').boundingBox();
    expect(centerBox).not.toBeNull();
    expect(rightBox).not.toBeNull();

    // RightSidebar stacks below the center area on mobile.
    expect(rightBox!.y).toBeGreaterThanOrEqual(centerBox!.y + centerBox!.height);
    // RightSidebar is full width on mobile.
    const vp = page.viewportSize();
    expect(vp).not.toBeNull();
    expect(rightBox!.width).toBeCloseTo(vp!.width, -1);
  });

  test('task-list drawer expands/collapses and selecting a task closes it (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    const btn = page.getByTestId('mobile-task-list-btn');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();

    await btn.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('drawer-mask')).toBeVisible();

    // Task items are readable inside the open drawer.
    const taskItem = page.getByTestId('task-item-101');
    await expect(taskItem).toBeVisible();
    await expect(taskItem).toContainText('Mobile Task Alpha');

    // Selecting a task closes the drawer and shows detail in the right sidebar.
    await taskItem.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();
    await expect(page.getByTestId('right-sidebar').getByText('Mobile Task Alpha')).toBeVisible();
  });

  test('drawer close button collapses the drawer (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    const btn = page.getByTestId('mobile-task-list-btn');
    await btn.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');

    await page.getByTestId('drawer-close-btn').tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();
  });

  test('AssemblyLine does not overflow horizontally on mobile (AC2)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    // Select the finished task so the assembly line renders with all 6
    // stations + the done flag in compact mode.
    await page.getByTestId('mobile-task-list-btn').tap();
    await page.getByTestId('task-item-101').tap();

    const assembly = page.getByTestId('assembly-line');
    await expect(assembly).toBeVisible();
    await expect(page.getByTestId('station-done')).toBeVisible();

    // The track itself must not have horizontally overflowing content.
    const trackOverflow = await page.locator('.assembly-track').evaluate(
      (el) => el.scrollWidth <= el.clientWidth,
    );
    expect(trackOverflow).toBe(true);

    // The page must not gain a horizontal scrollbar on mobile.
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(true);
  });
});
