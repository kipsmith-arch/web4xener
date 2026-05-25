import { Page, BrowserContext } from '@playwright/test';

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
    await this.page.goto('/');
    await this.page.getByTestId('login-trigger').click();
    await this.page.getByTestId('email-input').waitFor({ state: 'visible' });
    await this.page.getByTestId('email-input').fill(email);
    await this.page.getByTestId('send-code-btn').click();
    await this.page.waitForResponse('**/api/auth/send-code');

    for (let i = 0; i < 6; i++) {
      await this.page.getByTestId(`code-input-${i}`).fill(String(i + 1));
    }

    await this.page.getByTestId('login-btn').click();
    await this.page.waitForResponse('**/api/auth/login');

    // Wait for modal to close — user-email visible confirms login
    await this.page.getByTestId('user-email').waitFor({ state: 'visible' });
    return this._extractToken();
  }

  /**
   * Log in as admin using the email verification flow.
   * Uses admin-specific email for backend role detection.
   */
  async loginAsAdmin(email = 'admin@xener.dev'): Promise<string> {
    return this.loginViaEmail(email);
  }

  async logout(): Promise<void> {
    await this.page.getByTestId('logout-btn').click();
    await this.page.waitForResponse('**/api/auth/logout');
    await this.page.getByTestId('login-trigger').waitFor({ state: 'visible' });
  }

  private async _extractToken(): Promise<string> {
    return this.page.evaluate(() => localStorage.getItem('token') || '');
  }
}
