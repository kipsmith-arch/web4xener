import { test as base } from '@playwright/test';
import { AuthFixture } from '../helpers/auth';
import { ApiClient } from '../helpers/api-client';

/**
 * Extended fixtures for Xener E2E tests.
 *
 * Usage:
 *   test.use({ storageState: '.auth/admin.json' });
 *   test('description', async ({ page, api, auth }) => { ... });
 */
type XenerFixtures = {
  auth: AuthFixture;
  api: ApiClient;
};

export const test = base.extend<XenerFixtures>({
  auth: async ({ page, context }, use) => {
    const auth = new AuthFixture(page, context);
    await use(auth);
    // Cleanup: clear auth state after each test
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    }).catch(() => {});
  },

  api: async ({ request }, use) => {
    const api = new ApiClient(request);
    await use(api);
  },
});

export { expect } from '@playwright/test';
