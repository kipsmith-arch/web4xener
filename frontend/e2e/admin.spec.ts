import { test, expect } from './support/fixtures';

test.describe.serial('Admin page (Epic 12 / Phase 3)', () => {
  test('@smoke admin user should see admin page after login', async ({ page, auth }) => {
    await auth.loginViaEmail('1718600332@qq.com');

    await expect(page.getByTestId('admin-page')).toBeVisible();
  });

  test('@regression admin page should show management cards', async ({ page, auth }) => {
    await auth.loginViaEmail('1718600332@qq.com');

    await expect(page.getByTestId('admin-page')).toBeVisible();
    await expect(page.getByTestId('admin-card-status')).toBeVisible();
    await expect(page.getByTestId('admin-card-users')).toBeVisible();
    await expect(page.getByTestId('admin-card-tasks')).toBeVisible();
  });
});

test.describe('Non-admin access (Epic 12)', () => {
  test('non-admin user should not see admin page', async ({ page, auth }) => {
    await auth.loginViaEmail('user@xener.dev');

    await expect(page.getByTestId('admin-page')).not.toBeVisible();
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
  });
});
