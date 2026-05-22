import { test, expect } from './support/fixtures';

test.describe('Task management', () => {
  test.beforeEach(async ({ auth }) => {
    await auth.loginViaEmail('test@xener.dev');
  });

  test('should display task list', async ({ page }) => {
    await page.goto('/tasks');
    await expect(page.getByTestId('task-list')).toBeVisible();
  });

  test('should create a new task', async ({ page }) => {
    await page.goto('/tasks/new');

    await page.getByTestId('task-name-input').fill('Test analysis task');
    await page.getByTestId('submit-task-btn').click();

    // Task appears in the list
    await expect(page.getByTestId('task-list')).toContainText('Test analysis task');
  });
});
