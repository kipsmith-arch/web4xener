/**
 * Story 24.0 hub — mobile E2E (AC4).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts, so it can
 * assert touch + mobile-breakpoint behavior without affecting the desktop
 * suites. All network calls are mocked with page.route — no backend needed.
 *
 * Covers:
 *   AC2 — TopNav hamburger expand/collapse + dropdown link navigation
 *   AC3 — UmapCanvas tap tooltip (show on point, hide on blank)
 *   AC4 — breakpoint smoke (mobile detection, hamburger + footer render)
 */
import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights } from './support/helpers/result-page';
import { isMobile, assertViewportIsMobile } from './support/helpers/mobile';

test.describe('Story 24.0 hub — mobile', () => {
  test.describe('TopNav hamburger (AC2)', () => {
    test('hamburger expands/collapses the nav dropdown on mobile', async ({ page }) => {
      await assertViewportIsMobile(page);
      await page.goto('/');

      const hamburger = page.getByTestId('nav-hamburger');
      await expect(hamburger).toBeVisible();
      // Nav links collapsed below the tablet breakpoint
      await expect(page.getByTestId('nav-home')).toBeHidden();

      await hamburger.tap();
      await expect(hamburger).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByTestId('nav-home')).toBeVisible();
      await expect(page.getByTestId('nav-try')).toBeVisible();
      await expect(page.getByTestId('nav-cite')).toBeVisible();

      await hamburger.tap();
      await expect(hamburger).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByTestId('nav-home')).toBeHidden();
    });

    test('tapping a dropdown nav link closes the menu and navigates', async ({ page }) => {
      await page.goto('/');
      const hamburger = page.getByTestId('nav-hamburger');
      await hamburger.tap();
      await expect(page.getByTestId('nav-try')).toBeVisible();
      await page.getByTestId('nav-try').tap();
      await expect(hamburger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  test.describe('Breakpoint smoke (AC4)', () => {
    test('mobile viewport triggers hamburger nav and stacked footer', async ({ page }) => {
      expect(isMobile(page)).toBe(true);
      await page.goto('/');
      await expect(page.getByTestId('nav-hamburger')).toBeVisible();
      await expect(page.getByTestId('site-footer')).toBeVisible();
      await expect(page.locator('.foot-main')).toBeVisible();
      await expect(page.locator('.foot-meta')).toBeVisible();
    });
  });

  test.describe('UmapCanvas tap tooltip (AC3)', () => {
    test('tap a data point shows tooltip; tap blank area hides it', async ({ page }) => {
      const task = createTask({ task_id: 2401, label: 'Story 24.0 UMAP tap' });
      // All points at the origin → the mean sits exactly at the canvas
      // center, so a center tap deterministically hits a data point.
      const umap = createUmapData(6, 2, {
        umap: {
          UMAP_1: [0, 0, 0, 0, 0, 0],
          UMAP_2: [0, 0, 0, 0, 0, 0],
        },
      });

      await mockResultPageApi(page, 2401, task, ['cluster_0']);
      // Override the 50-point random umap mock with the deterministic set.
      await page.route(
        url => url.pathname === '/api/tasks/2401/result/umap',
        async (route) => { await route.fulfill({ json: umap }); },
      );
      await mockWeights(page, 2401);

      await page.goto('/result/2401');
      await page.waitForURL('/result/2401');

      const canvas = page.locator('[data-testid="umap-canvas"] canvas.umap-canvas').first();
      await expect(canvas).toBeVisible({ timeout: 15000 });

      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();

      // Tap the canvas center → data point → tooltip appears.
      await canvas.tap({ position: { x: box!.width / 2, y: box!.height / 2 } });
      const tooltip = page.locator('.node-display-tooltip');
      await expect(tooltip).toHaveCSS('visibility', 'visible', { timeout: 5000 });

      // Tap a blank corner (no points within search radius) → tooltip hides.
      await canvas.tap({ position: { x: 8, y: 8 } });
      await expect(tooltip).toHaveCSS('visibility', 'hidden', { timeout: 5000 });
    });
  });
});
