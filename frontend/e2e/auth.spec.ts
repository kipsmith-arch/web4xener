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

    await page.goto('/about');
    await page.goto('/');

    await expect(page.getByTestId('user-email')).toBeVisible();
  });

  test('should clear auth state on logout from any page', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-auth-4@xener.dev');

    // Navigate to another page, then logout
    await page.goto('/about');
    await page.getByTestId('logout-btn').click();
    await page.waitForResponse('**/api/auth/logout');

    // Should be redirected back to login state
    await expect(page.getByTestId('login-trigger')).toBeVisible();

    // Token should be removed
    const token = await page.evaluate(() => localStorage.getItem('xener_token'));
    expect(token).toBeFalsy();

    // Navigating back to home should still show logged-out state
    await page.goto('/');
    await expect(page.getByTestId('login-trigger')).toBeVisible();
  });
});
