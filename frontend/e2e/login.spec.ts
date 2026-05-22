import { test, expect } from './support/fixtures';

test.describe('Login flow', () => {
  test('should show login page and send verification code', async ({ page }) => {
    await page.goto('/login');

    // Page renders with key elements
    await expect(page.getByTestId('email-input')).toBeVisible();
    await expect(page.getByTestId('send-code-btn')).toBeVisible();
  });

  test('should navigate to tasks after successful login', async ({ auth }) => {
    await auth.loginViaEmail('test@xener.dev');
    await expect(page).toHaveURL(/\/tasks/);
  });
});
