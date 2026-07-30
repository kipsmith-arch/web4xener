import { test, expect } from './support/fixtures';

test.describe('Landing homepage', () => {
  // @smoke
  test('visiting / shows the shared top nav with a Try link to /try', async ({ page }) => {
    await page.goto('/');

    // The shared TopNav renders on the landing route with a Try link to /try.
    await expect(page.getByTestId('top-nav')).toBeVisible();
    const tryLink = page.getByTestId('nav-try');
    await expect(tryLink).toBeVisible();
    await expect(tryLink).toHaveAttribute('href', '/try');
  });
});
