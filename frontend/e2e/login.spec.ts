import { test, expect } from './support/fixtures';
import { createUser } from './support/fixtures/factories';

test.describe('Login flow (Epic 12)', () => {
  // @smoke
  test('should show login trigger when unauthenticated', async ({ page }) => {
    await page.goto('/try');
    await expect(page.getByTestId('login-trigger')).toBeVisible();
    await expect(page.getByTestId('login-trigger')).toHaveText('Login');
  });

  // @smoke
  test('should open login modal when trigger clicked', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await expect(page.getByTestId('email-input')).toBeVisible();
    await expect(page.getByTestId('send-code-btn')).toBeVisible();
    await expect(page.getByTestId('send-code-btn')).toHaveText('Send Code');
  });

  test('should accept email and show verification step', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    await expect(page.getByTestId('code-input-0')).toBeVisible();
    await expect(page.getByTestId('login-btn')).toBeVisible();
  });

  test('should fill all 6 code digits and enable login button', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    await page.getByTestId('code-input-0').fill('1');
    await page.getByTestId('code-input-1').fill('2');
    await page.getByTestId('code-input-2').fill('3');
    await page.getByTestId('code-input-3').fill('4');
    await page.getByTestId('code-input-4').fill('5');
    await page.getByTestId('code-input-5').fill('6');

    await expect(page.getByTestId('login-btn')).not.toBeDisabled();
  });

  test('should validate email format before sending code', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('invalid-email');
    await page.getByTestId('send-code-btn').click();

    // Front-end validation, no API call made
    await expect(page.getByTestId('email-error')).toHaveText('Invalid email format');
  });

  test('should show error for empty email', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('');
    // send-code-btn should be disabled when email is empty
    await expect(page.getByTestId('send-code-btn')).toBeDisabled();
  });

  test('should close modal on overlay click', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await expect(page.getByTestId('email-input')).toBeVisible();

    await page.getByTestId('login-overlay').click({ position: { x: 10, y: 10 } });
    await expect(page.getByTestId('email-input')).not.toBeVisible();
  });

  test('should show error message when verification code is wrong', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');

    // Mock send-code to return success (use Promise.all to avoid race: route.fulfill
    // is synchronous, so waitForResponse must register BEFORE click)
    await page.route('**/api/auth/send-code', async (route) => {
      await route.fulfill({ json: { success: true, message: 'Verification code sent' } });
    });
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    // Fill 6-digit code
    for (let i = 0; i < 6; i++) {
      await page.getByTestId(`code-input-${i}`).fill(String(i + 1));
    }

    // Mock login to return 401 with error message
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        json: { detail: 'Wrong or expired verification code' },
      });
    });
    await Promise.all([
      page.waitForResponse('**/api/auth/login'),
      page.getByTestId('login-btn').click(),
    ]);

    await expect(page.getByTestId('code-error')).toHaveText('Wrong or expired verification code');
  });

  test('should complete full login flow end-to-end', async ({ page }) => {
    const email = `e2e-full-login-${Date.now()}@xener.dev`;
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill(email);

    // Use real send-code API (DEV_MODE skips email sending)
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    // Wait for code step to appear (send-code response triggers UI transition)
    await page.getByTestId('code-input-0').waitFor({ state: 'visible', timeout: 15000 });

    // Fill 000000 (DEV_MODE fixed code)
    for (let i = 0; i < 6; i++) {
      await page.getByTestId(`code-input-${i}`).fill('0');
    }

    // Use real login API
    await Promise.all([
      page.waitForResponse('**/api/auth/login'),
      page.getByTestId('login-btn').click(),
    ]);

    // Modal should close, user should see logged-in state
    await expect(page.getByTestId('user-email')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('user-email')).toHaveText(email);

    // Token should be stored
    const token = await page.evaluate(() => localStorage.getItem('xener_token'));
    expect(token).toBeTruthy();
    // Verify it's a valid JWT (3 dot-separated base64 segments)
    expect(token.split('.')).toHaveLength(3);
  });

  test('should show rate limit error on too many send-code attempts', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');

    // Mock send-code to return 400 rate limit
    await page.route('**/api/auth/send-code', async (route) => {
      await route.fulfill({
        status: 400,
        json: { detail: 'Please try again later' },
      });
    });
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    await expect(page.getByTestId('email-error')).toHaveText('Please try again later');
  });

  test('should show send-code server error below email input (12.9-AC8)', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');

    // Mock send-code to return 500 with error detail
    await page.route('**/api/auth/send-code', async (route) => {
      await route.fulfill({
        status: 500,
        json: { detail: 'Email delivery failed, please try again later' },
      });
    });
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    await expect(page.getByTestId('email-error')).toHaveText('Email delivery failed, please try again later');
  });

  test('should show network error when send-code has no response (12.9-AC8)', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');

    // Abort send-code requests to simulate network failure
    await page.route('**/api/auth/send-code', async (route) => {
      await route.abort('connectionrefused');
    });

    // Suppress the unhandled rejection from the aborted request
    page.on('pageerror', () => {});

    await page.getByTestId('send-code-btn').click();

    // Should show generic network error
    await expect(page.getByTestId('email-error')).toHaveText('Network error, please try again later');
  });

  test('should show countdown after send-code succeeds', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await page.getByTestId('email-input').fill('test@xener.dev');

    // Mock send-code to return success
    await page.route('**/api/auth/send-code', async (route) => {
      await route.fulfill({ json: { success: true, message: 'Verification code sent' } });
    });
    await Promise.all([
      page.waitForResponse('**/api/auth/send-code'),
      page.getByTestId('send-code-btn').click(),
    ]);

    // Should show verification step
    await expect(page.getByTestId('code-input-0')).toBeVisible();

    // Resend area should show disabled button with countdown (12.9-AC2)
    const resendDisabled = page.getByTestId('resend-btn-disabled');
    await expect(resendDisabled).toBeVisible();
    await expect(resendDisabled).toContainText(/Resend \(\d+s\)/);
  });

  test('should close modal on ESC key press', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await expect(page.getByTestId('email-input')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('email-input')).not.toBeVisible();
  });

  test('should close modal on X button click', async ({ page }) => {
    await page.goto('/try');
    await page.getByTestId('login-trigger').click();
    await expect(page.getByTestId('email-input')).toBeVisible();

    // X button has aria-label "Close"
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('email-input')).not.toBeVisible();
  });
});
