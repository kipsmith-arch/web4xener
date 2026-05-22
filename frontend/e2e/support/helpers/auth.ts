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
   * Log in via the email verification flow.
   * Asserts success and returns the obtained token.
   */
  async loginViaEmail(email: string): Promise<string> {
    await this.page.goto('/login');
    await this.page.getByTestId('email-input').fill(email);
    await this.page.getByTestId('send-code-btn').click();

    // Wait for code input to appear (real flow: extract from email/console)
    await this.page.getByTestId('code-input').waitFor({ state: 'visible' });
    await this.page.getByTestId('code-input').fill('123456');
    await this.page.getByTestId('verify-code-btn').click();

    // Wait for redirect after successful login
    await this.page.waitForURL(/\/dashboard|\/tasks/);
    return this._extractToken();
  }

  async logout(): Promise<void> {
    await this.page.goto('/logout');
    await this.page.waitForURL('/login');
  }

  private async _extractToken(): Promise<string> {
    return this.page.evaluate(() => localStorage.getItem('token') || '');
  }
}
