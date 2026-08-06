/**
 * Story 24.C2 — AdminPage mobile E2E (Task 2 / AC1).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts. All network
 * calls are mocked with page.route — no backend needed.
 *
 * The /admin route is guarded: it requires `currentUser.is_admin`, which is
 * only populated after checkAuth() resolves. checkAuth() reads the injected
 * token (mockAuthAsAdmin's addInitScript) and hits the mocked GET /me, so the
 * spec first visits /try (LabDashboard onMounted calls checkAuth()) and then
 * navigates to /admin via the app's own router (client-side push keeps the
 * module-scoped currentUser alive — a page.goto() would reset it).
 *
 * Covers:
 *   AC1 — three admin cards stack in a single column with no horizontal overflow
 *   AC1 — back-btn is a ≥44×44px touch target on mobile
 *   AC1 — desktop restore (≥1024px → three columns)
 *   AC1 — breakpoint fences (767/768 single→two, 1023/1024 two→three)
 */
import { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { mockAuthAsAdmin } from './support/helpers/result-page';
import { navigateViaRouter } from './support/helpers/mobile';

/**
 * Assert the page body never scrolls horizontally at the current viewport.
 * Tolerance: ≤1px overflow is allowed — classic scrollbars (headless Windows)
 * shrink clientWidth and mobile DPR3 devices round subpixel widths, so an
 * exact 0 would false-positive without any real regression (24.C2 review
 * deferred).
 */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

/** Read the computed touch-target rule for back-btn (min-width/min-height). */
async function backBtnTouchStyle(page: Page): Promise<{ minWidth: string; minHeight: string }> {
  return page.getByTestId('back-btn').evaluate((el) => {
    const cs = getComputedStyle(el as HTMLElement);
    return { minWidth: cs.minWidth, minHeight: cs.minHeight };
  });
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

/** Drive the app to /admin: /try first fills currentUser, then client-side push. */
async function gotoAdmin(page: Page): Promise<void> {
  await mockAuthAsAdmin(page);
  await page.route('**/api/tasks', async (route) => {
    await route.fulfill({ json: { tasks: [] } });
  });
  // Wait for checkAuth() to resolve BEFORE pushing /admin: the route guard
  // (router/index.js) reads currentUser, and left-sidebar renders before the
  // mocked GET /api/auth/me round-trips, so navigating early could bounce us
  // back to /try and burn the full 30s navigation timeout.
  const meResponse = page.waitForResponse(
    (res) => res.request().method() === 'GET' && res.url().includes('/api/auth/me'),
  );
  await page.goto('/try');
  await meResponse;
  // Wait for the loaded dashboard, NOT the left-sidebar: on mobile the sidebar
  // is a closed drawer (visibility:hidden, 24.A1) so toBeVisible would never
  // pass there. center-area is present on every /try viewport.
  await expect(page.getByTestId('center-area')).toBeVisible();
  await navigateViaRouter(page, '/admin');
  await expect(page.getByTestId('admin-page')).toBeVisible();
}

test.describe('Story 24.C2 — AdminPage mobile', () => {
  test.describe('mobile viewport (AC1)', () => {
    test.beforeEach(async ({ page }) => {
      await gotoAdmin(page);
    });

    test('three cards stack in a single column without horizontal overflow', async ({ page }) => {
      await expect(page.getByTestId('admin-card-status')).toBeVisible();
      await expect(page.getByTestId('admin-card-users')).toBeVisible();
      await expect(page.getByTestId('admin-card-tasks')).toBeVisible();

      await expectColumnCount(page, '.admin-cards', 1);
      await expectNoHorizontalOverflow(page);
    });

    test('back-btn reaches ≥44×44px touch target', async ({ page }) => {
      const box = await page.getByTestId('back-btn').boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      // `.back-btn` is display:block, so its rendered width already fills the
      // content — the width assertion would pass even if the min-width:44 rule
      // were dropped. Assert the computed rule itself (24.C2 review deferred).
      const style = await backBtnTouchStyle(page);
      expect(style.minHeight).toBe('44px');
      expect(style.minWidth).toBe('44px');
    });
  });

  test.describe('desktop restore (AC1)', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('three cards spread to three columns at ≥1024px', async ({ page }) => {
      await gotoAdmin(page);
      await expectColumnCount(page, '.admin-cards', 3);
      await expectNoHorizontalOverflow(page);
    });

    test('back-btn keeps its natural size at ≥1024px (AC1 no-desktop-change)', async ({ page }) => {
      await gotoAdmin(page);
      const style = await backBtnTouchStyle(page);
      // The 44px touch target is mobile-only (max-width:767px); desktop must
      // stay unchanged. Guards against the media query leaking upward.
      expect(style.minHeight).not.toBe('44px');
      expect(style.minWidth).not.toBe('44px');
    });
  });

  test.describe('breakpoint fences (AC1)', () => {
    test('single column at 767px, two columns at 768px', async ({ page }) => {
      await page.setViewportSize({ width: 767, height: 800 });
      await gotoAdmin(page);
      await expectColumnCount(page, '.admin-cards', 1);

      await page.setViewportSize({ width: 768, height: 800 });
      await expectColumnCount(page, '.admin-cards', 2);
    });

    test('two columns at 1023px, three columns at 1024px', async ({ page }) => {
      await page.setViewportSize({ width: 1023, height: 800 });
      await gotoAdmin(page);
      await expectColumnCount(page, '.admin-cards', 2);

      await page.setViewportSize({ width: 1024, height: 800 });
      await expectColumnCount(page, '.admin-cards', 3);
    });

    test('back-btn 44px applies at 767px but not at 768px (media-query drift fence)', async ({ page }) => {
      await page.setViewportSize({ width: 767, height: 800 });
      await gotoAdmin(page);
      expect((await backBtnTouchStyle(page)).minHeight).toBe('44px');

      await page.setViewportSize({ width: 768, height: 800 });
      expect((await backBtnTouchStyle(page)).minHeight).not.toBe('44px');
    });
  });
});
