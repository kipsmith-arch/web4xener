import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('Router convergence (Epic 14)', () => {

  // ============================================================
  // [P0] Admin login redirect to /admin + "返回主页" button
  // ============================================================
  test('[P0] admin login redirects to /admin and home button works', async ({ page, auth }) => {
    await auth.loginAsAdmin('1718600332@qq.com');
    // After successful login, admin should be redirected to /admin
    await page.waitForURL('/admin');
    await expect(page.getByTestId('admin-page')).toBeVisible();

    // "返回主页" button should navigate back to /
    await page.getByTestId('back-btn').click();
    await page.waitForURL('/');
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
  });

  // ============================================================
  // [P0] Non-admin stays on / after login (no redirect)
  // ============================================================
  test('[P0] non-admin stays on / after login', async ({ page, auth }) => {
    await auth.loginViaEmail('user@xener.dev');
    // Non-admin user must remain on / — no redirect to /admin
    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('user-email')).toBeVisible();
  });

  // ============================================================
  // [P1] Logout redirect
  // ============================================================
  test('[P1] logout redirects to /', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-logout-redirect@xener.dev');
    await auth.logout();
    // After logout the app should return to /
    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('login-trigger')).toBeVisible();
  });

  // ============================================================
  // [P1] Route guard: /admin redirects non-admin to /
  // ============================================================
  test('[P1] /admin route guard redirects non-admin', async ({ page, auth }) => {
    // Mock tasks endpoint so the non-admin landing page loads cleanly
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('user@xener.dev');
    // Attempt to navigate to /admin while non-admin
    await page.goto('/admin');
    // Route guard must intercept and redirect to /
    await page.waitForURL('/');
    // Wait for LabDashboard loading to complete (empty state appears)
    await expect(page.getByText('暂无任务')).toBeVisible({ timeout: 10000 });
  });

  // ============================================================
  // [P1] /result/:taskId loads correctly with task info + back btn
  // ============================================================
  test('[P1] /result/:taskId loads and shows task info', async ({ page }) => {
    const taskId = 'test-123';
    const mockTaskDetail = createTask({
      task_id: 123,
      label: 'Result Test Task',
      status: 'finished',
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana'],
    });

    // Mock the task detail API
    await page.route(`**/api/tasks/${taskId}`, async (route) => {
      await route.fulfill({ json: mockTaskDetail });
    });

    await page.goto(`/result/${taskId}`);
    // Task label should be rendered on the page
    await expect(page.getByText('Result Test Task')).toBeVisible();
    // Back button must exist on ResultPage
    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();
  });

  // ============================================================
  // [P1] ResultPage back button navigates to /
  // ============================================================
  test('[P1] result page back button navigates home', async ({ page }) => {
    const taskId = 'test-456';
    await page.route(`**/api/tasks/${taskId}`, async (route) => {
      await route.fulfill({
        json: createTask({ task_id: 456, label: 'Back Nav Task' }),
      });
    });

    await page.goto(`/result/${taskId}`);
    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();

    // Click back button and verify navigation to /
    await page.getByTestId('navbar-back-btn').click();
    await page.waitForURL('/');
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
  });

  // ============================================================
  // [P1] NavHeader (login/logout controls) on every route
  // ============================================================
  test('[P1] NavHeader visible on all routes', async ({ page, auth }) => {
    // --- Route: / (unauthenticated) ---
    await page.goto('/');
    // The NavHeader (with the app title) is always visible, regardless of login state.
    await expect(page.locator('.el-header')).toBeVisible();

    // --- Route: /result/:taskId (may be authenticated from a prior test) ---
    await page.route('**/api/tasks/nav-header-test', async (route) => {
      await route.fulfill({
        json: createTask({ task_id: 789, label: 'NavHeader Route Test' }),
      });
    });
    await page.goto('/result/nav-header-test');
    await expect(page.locator('.el-header')).toBeVisible();

    // --- Route: /admin (authenticated as admin) ---
    await auth.loginAsAdmin('1718600332@qq.com');
    await page.waitForURL('/admin');
    await expect(page.getByTestId('admin-page')).toBeVisible();
    await expect(page.locator('.el-header')).toBeVisible();
    await expect(page.getByTestId('user-email')).toBeVisible();
  });

  // ============================================================
  // [P2] Unknown / nonexistent route -> redirect to /
  // ============================================================
  test('[P2] unknown route redirects to /', async ({ page }) => {
    await page.goto('/nonexistent-route');
    // The catch-all route should redirect to /
    await page.waitForURL('/');
    await expect(page.getByTestId('login-trigger')).toBeVisible();
  });

  // ============================================================
  // [P0] Regression: task submission via inline TaskForm works
  // ============================================================
  test('[P0] task submission via inline TaskForm works after routing', async ({ page, auth }) => {
    // Mock empty task list to avoid loading issues
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-router-submit@xener.dev');
    // / must still render LabDashboard with submit button
    await expect(page.getByTestId('sidebar-submit-btn')).toBeVisible();
    await page.getByTestId('sidebar-submit-btn').click();
    // TaskForm must appear in sidebar (no regression)
    await expect(page.getByTestId('task-form')).toBeVisible();
  });
});
