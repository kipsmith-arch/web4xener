import { expect, Page } from '@playwright/test';

/**
 * Story 24.0 hub (AC4) — mobile test helpers.
 *
 * Breakpoint contract (docs/mobile-contract.md, AD-36 / UX-DR24):
 *   mobile  → width < 768px
 *   tablet  → 768px ≤ width < 1024px
 *   desktop → width ≥ 1024px
 *
 * These helpers mirror the same thresholds the app's useBreakpoint composable
 * uses, so a spec can assert the device it is running on regardless of which
 * project Playwright picked.
 */

export const MOBILE_BP = 768;
export const TABLET_BP = 1024;

export function isMobile(page: Page): boolean {
  const vp = page.viewportSize();
  return !!vp && vp.width < MOBILE_BP;
}

export function isTablet(page: Page): boolean {
  const vp = page.viewportSize();
  return !!vp && vp.width >= MOBILE_BP && vp.width < TABLET_BP;
}

export function isDesktop(page: Page): boolean {
  const vp = page.viewportSize();
  return !!vp && vp.width >= TABLET_BP;
}

/** Assert the current viewport width is strictly below the tablet breakpoint. */
export async function assertViewportIsMobile(page: Page): Promise<void> {
  const vp = page.viewportSize();
  expect(vp).not.toBeNull();
  expect(vp!.width).toBeLessThan(MOBILE_BP);
}

/** Assert the current viewport matches the expected width/height exactly. */
export async function assertViewportSize(page: Page, width: number, height: number): Promise<void> {
  const vp = page.viewportSize();
  expect(vp).not.toBeNull();
  expect(vp!.width).toBe(width);
  expect(vp!.height).toBe(height);
}

/** Touch-tap an element by its data-testid (requires a hasTouch project). */
export async function tapByTestId(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).tap();
}

/** Touch-tap a CSS locator (e.g. the canvas). */
export async function tapLocator(page: Page, selector: string): Promise<void> {
  await page.locator(selector).tap();
}

/**
 * Navigate through the app's own SPA router (client-side pushState).
 * Story 24.C2: /admin is route-guarded on `currentUser.is_admin`, which is a
 * module-scoped ref reset on a full page load — so guarded pages must be
 * reached by client-side router navigation while currentUser stays populated.
 * Reads the router off the mounted Vue app (`#app.__vue_app__.$router`).
 */
export async function navigateViaRouter(page: Page, path: string): Promise<void> {
  await page.evaluate((p) => {
    const app = (window.document.querySelector('#app') as unknown as { __vue_app__?: Record<string, unknown> } | null)
      ?.__vue_app__;
    const router = (app?.config as Record<string, unknown> | undefined)?.globalProperties as
      | { $router?: { push: (p: string) => Promise<unknown> } }
      | undefined;
    if (!router?.$router) throw new Error('Vue app router not found on #app');
    return router.$router.push(p);
  }, path);
  await page.waitForURL((url) => url.pathname === new URL(path, page.url()).pathname);
}

