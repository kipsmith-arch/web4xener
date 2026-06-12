import { expect, Page, BrowserContext } from '@playwright/test';

/**
 * Auth helper for login flows and token management.
 */
export class AuthFixture {
  constructor(
    private page: Page,
    private context: BrowserContext,
  ) {}

  /**
   * Log in via the email verification flow using the app's modal.
   * Asserts success and returns the obtained token.
   */
  async loginViaEmail(email: string): Promise<string> {
    await this.page.goto('/try');
    await this.page.getByTestId('login-trigger').click();
    await this.page.getByTestId('email-input').waitFor({ state: 'visible' });
    await this.page.getByTestId('email-input').fill(email);
    // Ensure button is enabled before clicking — prevents race on Firefox where
    // Vue reactivity may briefly keep the button disabled after fill completes
    await this.page.getByTestId('send-code-btn').waitFor({ state: 'attached' });
    await expect(this.page.getByTestId('send-code-btn')).not.toBeDisabled();
    await Promise.all([
      this.page.waitForResponse('**/api/auth/send-code'),
      this.page.getByTestId('send-code-btn').click({ timeout: 5_000 }),
    ]);

    for (let i = 0; i < 6; i++) {
      await this.page.getByTestId(`code-input-${i}`).fill('0');
    }

    // Retry login on transient network errors (WebKit flakiness).
    // The backend uses GETDEL (atomic get-and-delete) so the code is
    // consumed on each attempt — re-send it before every retry.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) {
        // Re-send verification code (previous attempt consumed it)
        await this.page.getByTestId('send-code-btn').click();
        await this.page.waitForResponse('**/api/auth/send-code');
      }

      try {
        await Promise.all([
          this.page.waitForResponse('**/api/auth/login', { timeout: 15_000 }),
          this.page.getByTestId('login-btn').click(),
        ]);
      } catch {
        if (attempt === 2) throw new Error('Login request timed out');
        continue;
      }

      // Response received — check if login actually succeeded
      if (await this.page.getByTestId('user-email').isVisible())
        return this._extractToken();
    }

    throw new Error(`Login failed for ${email} after 3 attempts`);
  }

  /**
   * Log in as admin using the email verification flow.
   * Uses admin-specific email for backend role detection.
   */
  async loginAsAdmin(email = 'admin@xener.dev'): Promise<string> {
    return this.loginViaEmail(email);
  }

  async logout(): Promise<void> {
    await Promise.all([
      this.page.waitForResponse('**/api/auth/logout'),
      this.page.getByTestId('logout-btn').click(),
    ]);
    await this.page.getByTestId('login-trigger').waitFor({ state: 'visible' });
  }

  private async _extractToken(): Promise<string> {
    return this.page.evaluate(() => localStorage.getItem('xener_token') || '');
  }
}
