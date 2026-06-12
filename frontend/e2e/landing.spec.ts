import { test, expect } from './support/fixtures';

test.describe('Landing homepage', () => {
  // @smoke
  test('visiting / shows the landing with a Try link to /try', async ({ page }) => {
    await page.goto('/');

    // The landing's own nav renders a Try link (router-link to /try).
    const tryLink = page.getByTestId('nav-try');
    await expect(tryLink).toBeVisible();
    await expect(tryLink).toHaveAttribute('href', '/try');

    // The app-level NavHeader must NOT render on the landing route.
    await expect(page.locator('.el-header')).toHaveCount(0);
  });
});
