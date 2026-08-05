/**
 * Story 24.B1 — ReportPage mobile layout smoke (AC1/AC4 helper).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts. All network
 * calls are mocked with page.route — no backend needed.
 *
 * Covers the layout-level mobile adaptation only:
 *   AC1 — .report-grid collapses to a single column (<768px)
 *   AC1 — the 4 Sections stack vertically in Row order
 *         (Overview → Cluster → Evidence → Subcluster)
 *   AC3 — ReportHeader stays intact on mobile (testids preserved)
 *
 * Table/graph touch interactions (tap highlight, drawer) belong to 24.B2
 * and are intentionally NOT covered here.
 */
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights } from './support/helpers/result-page';
import { assertViewportIsMobile } from './support/helpers/mobile';

test.describe('Story 24.B1 — ReportPage mobile layout smoke', () => {
  test('report-grid renders a single column with stacked sections on mobile', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 2411, label: 'Story 24.B1 mobile report' });
    await mockResultPageApi(page, 2411, task, ['cluster_0']);
    await mockWeights(page, 2411);

    await page.goto('/result/2411');
    await page.waitForURL('/result/2411');

    const grid = page.locator('.report-grid');
    await expect(grid).toBeVisible({ timeout: 15000 });

    // AC1 — single-column grid: computed grid-template-columns has one track.
    const trackCount = await grid.evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length,
    );
    expect(trackCount).toBe(1);

    // AC1 — the 4 Sections render in Row order (Overview → Cluster → Evidence → Subcluster).
    const ids = [
      'section-overview',
      'section-cluster',
      'section-evidence',
      'section-subcluster',
    ];
    for (const id of ids) {
      await expect(page.getByTestId(id)).toBeVisible();
    }

    // Sections stack vertically: each successive section sits strictly below
    // the previous one (same column, increasing Y).
    const ys = [];
    for (const id of ids) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      ys.push(box!.y);
    }
    for (let i = 1; i < ys.length; i++) {
      expect(ys[i]).toBeGreaterThan(ys[i - 1]);
    }

    // AC3 — ReportHeader intact on mobile.
    await expect(page.getByTestId('report-header')).toBeVisible();
    await expect(page.getByTestId('report-back-btn')).toBeVisible();
    await expect(page.getByTestId('report-export-pdf-btn')).toBeVisible();
    await expect(page.getByTestId('report-header-title')).toBeVisible();
  });
});
