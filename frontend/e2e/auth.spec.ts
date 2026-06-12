import { test, expect } from './support/fixtures';

test.describe('Authentication state (Epic 12)', () => {
  test('@smoke should show user email and logout button after login', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-auth-1@xener.dev');

    await expect(page.getByTestId('user-email')).toBeVisible();
    await expect(page.getByTestId('user-email')).toHaveText('e2e-auth-1@xener.dev');
    await expect(page.getByTestId('logout-btn')).toBeVisible();

    // Token should be persisted in localStorage
    const token = await page.evaluate(() => localStorage.getItem('xener_token'));
    expect(token).toBeTruthy();
  });

  test('@regression should clear auth state on logout', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-auth-2@xener.dev');
    await expect(page.getByTestId('user-email')).toBeVisible();

    await page.getByTestId('logout-btn').click();
    await expect(page.getByTestId('login-trigger')).toBeVisible();

    // Token should be removed after logout
    const token = await page.evaluate(() => localStorage.getItem('xener_token'));
    expect(token).toBeFalsy();
  });

  test('should stay logged in across page navigation', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-auth-3@xener.dev');

    // Reload page — app should restore auth from localStorage + /api/auth/me
    await page.reload();
    // Wait for auth check to complete (user-email visible confirms /api/auth/me succeeded)
    await page.getByTestId('user-email').waitFor({ state: 'visible', timeout: 15000 });

    await expect(page.getByTestId('user-email')).toBeVisible();
  });

  test('should clear auth state on logout from any page', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-auth-4@xener.dev');

    // Reload page, then logout from home
    await page.reload();
    // Wait for auth check to complete before clicking logout
    await page.getByTestId('logout-btn').waitFor({ state: 'visible', timeout: 15000 });
    await Promise.all([
      page.waitForResponse('**/api/auth/logout'),
      page.getByTestId('logout-btn').click(),
    ]);

    // Should be redirected back to login state
    await expect(page.getByTestId('login-trigger')).toBeVisible();

    // Token should be removed
    const token = await page.evaluate(() => localStorage.getItem('xener_token'));
    expect(token).toBeFalsy();

    // Navigating back to home should still show logged-out state
    await page.goto('/try');
    await expect(page.getByTestId('login-trigger')).toBeVisible();
  });
});
