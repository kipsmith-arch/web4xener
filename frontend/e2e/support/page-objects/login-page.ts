import { Page, Locator } from '@playwright/test';

export class LoginPage {
  readonly emailInput: Locator;
  readonly sendCodeBtn: Locator;
  readonly codeInput: Locator;
  readonly verifyBtn: Locator;

  constructor(private page: Page) {
    this.emailInput = page.getByTestId('email-input');
    this.sendCodeBtn = page.getByTestId('send-code-btn');
    this.codeInput = page.getByTestId('code-input');
    this.verifyBtn = page.getByTestId('verify-code-btn');
  }

  async goto() {
    await this.page.goto('/login');
  }

  async sendCode(email: string) {
    await this.emailInput.fill(email);
    await this.sendCodeBtn.click();
  }

  async verifyCode(code: string) {
    await this.codeInput.fill(code);
    await this.verifyBtn.click();
  }

  async login(email: string, code: string) {
    await this.goto();
    await this.sendCode(email);
    await this.verifyCode(code);
    await this.page.waitForURL(/\/dashboard|\/tasks/);
  }
}
