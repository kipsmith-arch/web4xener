/**
 * Story Mobile-Accordion — desktop regression guard (spec-review BH7).
 *
 * Runs ONLY on the desktop projects (chromium / firefox / webkit) because the
 * file is not `mobile-*`-prefixed. All network calls mocked — no backend.
 *
 * The mobile accordion change wraps each Section in `.report-accordion-header` +
 * `.report-accordion-body`; on desktop (≥768px) the header is hidden and the
 * body becomes `display: contents` so the Section's own `.report-cell` children
 * rejoin the flex row. This guards that the existing 2×2 grid and 50:50 split
 * are untouched — the riskiest part of the change had no real-browser coverage.
 */
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights } from './support/helpers/result-page';

test.describe('Story Mobile-Accordion — desktop report regression (BH7)', () => {
  test('desktop keeps the 2×2 grid, all 4 sections visible, accordion chrome hidden', async ({ page }) => {
    const task = createTask({ task_id: 9301, label: 'Desktop accordion regression' });
    await mockResultPageApi(page, 9301, task, ['cluster_0']);
    await mockWeights(page, 9301);

    await page.goto('/result/9301');
    await page.waitForURL('/result/9301');

    const grid = page.locator('.report-grid');
    await expect(grid).toBeVisible({ timeout: 15000 });

    // 2×2 grid: computed grid-template-columns has two tracks.
    const colCount = await grid.evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length,
    );
    expect(colCount).toBe(2);

    // All 4 sections visible (desktop shows everything regardless of activeSection).
    for (const id of ['section-overview', 'section-cluster', 'section-evidence', 'section-subcluster']) {
      await expect(page.getByTestId(id)).toBeVisible();
    }

    // Accordion chrome hidden on desktop.
    await expect(page.getByTestId('report-accordion-header-overview')).toBeHidden();

    // Overview cells sit SIDE BY SIDE (same y, different x) — the 50:50 split
    // must survive the display:contents wrapper. The left cell carries the
    // section-overview testid; the right cell is its sibling in the body.
    const left = page.locator('[data-testid="section-overview"]');
    const right = page.locator('[data-testid="section-overview"] ~ .report-cell-right');
    await expect(left).toBeVisible();
    await expect(right).toBeVisible();
    const lBox = await left.boundingBox();
    const rBox = await right.boundingBox();
    expect(lBox).not.toBeNull();
    expect(rBox).not.toBeNull();
    expect(Math.abs(lBox!.y - rBox!.y)).toBeLessThanOrEqual(1);
    expect(rBox!.x).toBeGreaterThan(lBox!.x);
  });
});
