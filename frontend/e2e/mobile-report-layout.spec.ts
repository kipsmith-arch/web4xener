/**
 * Story Mobile-Accordion — ReportPage mobile accordion smoke.
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts. All network
 * calls are mocked with page.route — no backend needed.
 *
 * Covers:
 *   AC1 — mobile shows exactly ONE section expanded (Overview by default)
 *   AC1 — the 4 accordion headers are always visible (44px touch targets)
 *   AC2 — tapping a collapsed header switches to it; tapping the active header
 *         collapses it (all-collapsed state)
 *   AC2 — an expanded section stacks internally top→bottom (no narrow strips)
 *
 * Table/graph touch interactions (tap highlight, drawer) belong to 24.B2
 * and are intentionally NOT covered here.
 */
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights } from './support/helpers/result-page';
import { assertViewportIsMobile } from './support/helpers/mobile';

test.describe('Story Mobile-Accordion — ReportPage mobile accordion smoke', () => {
  test('shows only Overview expanded; accordion headers switch exclusively', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 9101, label: 'Mobile accordion report' });
    await mockResultPageApi(page, 9101, task, ['cluster_0']);
    await mockWeights(page, 9101);

    await page.goto('/result/9101');
    await page.waitForURL('/result/9101');

    const grid = page.locator('.report-grid');
    await expect(grid).toBeVisible({ timeout: 15000 });

    // AC1 — grid stays single column on mobile.
    const trackCount = await grid.evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length,
    );
    expect(trackCount).toBe(1);

    // AC1 — default state: only Overview expanded.
    await expect(page.getByTestId('section-overview')).toBeVisible();
    await expect(page.getByTestId('section-cluster')).toBeHidden();
    await expect(page.getByTestId('section-evidence')).toBeHidden();
    await expect(page.getByTestId('section-subcluster')).toBeHidden();

    // AC1 — all 4 accordion headers are visible and ≥44px tall.
    const headerIds = [
      'report-accordion-header-overview',
      'report-accordion-header-cluster',
      'report-accordion-header-evidence',
      'report-accordion-header-subcluster',
    ];
    for (const id of headerIds) {
      const hdr = page.getByTestId(id);
      await expect(hdr).toBeVisible();
      const box = await hdr.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // AC2 — click Cluster header → switches exclusively.
    await page.getByTestId('report-accordion-header-cluster').click();
    await expect(page.getByTestId('section-cluster')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('section-overview')).toBeHidden();

    // AC2 — click Evidence header → switches exclusively.
    await page.getByTestId('report-accordion-header-evidence').click();
    await expect(page.getByTestId('section-evidence')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('section-cluster')).toBeHidden();

    // AC2 — click the ACTIVE header → collapses it (all-collapsed state).
    await page.getByTestId('report-accordion-header-evidence').click();
    await expect(page.getByTestId('section-evidence')).toBeHidden();
    await expect(page.getByTestId('section-overview')).toBeHidden();

    // Re-expand still works.
    await page.getByTestId('report-accordion-header-overview').click();
    await expect(page.getByTestId('section-overview')).toBeVisible({ timeout: 5000 });

    // AC3 — ReportHeader intact on mobile.
    await expect(page.getByTestId('report-header')).toBeVisible();
    await expect(page.getByTestId('report-back-btn')).toBeVisible();
    await expect(page.getByTestId('report-export-pdf-btn')).toBeVisible();
    await expect(page.getByTestId('report-header-title')).toBeVisible();
  });

  test('expanded section stacks its two parts vertically (no side-by-side strips)', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 9102, label: 'Mobile accordion stacking' });
    await mockResultPageApi(page, 9102, task, ['cluster_0']);
    await mockWeights(page, 9102);

    await page.goto('/result/9102');
    await page.waitForURL('/result/9102');

    await expect(page.getByTestId('section-overview')).toBeVisible({ timeout: 15000 });

    // Overview: UMAP (report-cell-left) sits ABOVE MetaInfo (report-cell-right),
    // both full width — not side by side.
    const left = page.locator('[data-testid="section-overview"].report-cell-left');
    const right = page.locator('.report-accordion-body.is-active .report-cell-right');
    await expect(left).toBeVisible();
    await expect(right).toBeVisible();
    const lBox = await left.boundingBox();
    const rBox = await right.boundingBox();
    expect(lBox).not.toBeNull();
    expect(rBox).not.toBeNull();
    // Same column (approx same x), strictly different y, stacked top→bottom.
    expect(Math.abs(lBox!.x - rBox!.x)).toBeLessThanOrEqual(1);
    expect(rBox!.y).toBeGreaterThan(lBox!.y);
    // Height floor: the cells must be real content, not ~134px strips — the very
    // defect this story fixes. A collapsed/empty cell would be far shorter than
    // half the viewport height.
    const minCellHeight = Math.round(page.viewportSize()!.height * 0.3);
    expect(lBox!.height).toBeGreaterThan(minCellHeight);
    expect(rBox!.height).toBeGreaterThan(minCellHeight);

    // Cluster: clicking its header stacks the cluster UMAP above the sub-grid.
    await page.getByTestId('report-accordion-header-cluster').click();
    await expect(page.getByTestId('section-cluster')).toBeVisible({ timeout: 5000 });
    const cLeft = page.locator('.report-accordion-body.is-active [data-testid="section-cluster"].report-cell-left');
    const cRight = page.locator('.report-accordion-body.is-active .sub-grid').first();
    await expect(cLeft).toBeVisible();
    await expect(cRight).toBeVisible();
    const clBox = await cLeft.boundingBox();
    const crBox = await cRight.boundingBox();
    expect(clBox).not.toBeNull();
    expect(crBox).not.toBeNull();
    expect(Math.abs(clBox!.x - crBox!.x)).toBeLessThanOrEqual(1);
    expect(crBox!.y).toBeGreaterThan(clBox!.y);
    expect(clBox!.height).toBeGreaterThan(minCellHeight);
    expect(crBox!.height).toBeGreaterThan(minCellHeight);
  });
});
