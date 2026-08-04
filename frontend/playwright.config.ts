import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 4 : 3,
  reporter: [
    ['html', { outputFolder: '../playwright-report' }],
    ['junit', { outputFile: '../playwright-report/results.xml' }],
    ['list'],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: 'chromium',
      // Story 24.0 hub (AC4): mobile-only specs stay off desktop projects.
      testIgnore: /mobile-.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testIgnore: /mobile-.*\.spec\.ts/,
      use: { ...devices['Desktop Firefox'] },
    },
    ...(process.env.CI === 'true' ? [] : [{
      name: 'webkit',
      testIgnore: /mobile-.*\.spec\.ts/,
      use: { ...devices['Desktop Safari'] },
    }]),
    // Story 24.0 hub (AC4): mobile viewport projects with touch enabled.
    // Restricted to mobile-*.spec.ts so the existing desktop specs don't
    // accidentally run (and fail) on touch viewports.
    // CI only installs the chromium browser (docs/e2e-test-pitfalls.md §4
    // excludes WebKit from CI), so mobile-iphone pins the chromium engine
    // while keeping the iPhone viewport + touch flags.
    {
      name: 'mobile-iphone',
      testMatch: /mobile-.*\.spec\.ts/,
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
    {
      name: 'mobile-pixel',
      testMatch: /mobile-.*\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],
});
