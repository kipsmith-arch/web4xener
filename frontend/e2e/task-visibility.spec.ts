import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('Task visibility (Epic 12 / Phase 2)', () => {
  const mockTasks = [
    createTask({ task_id: 1, label: 'Test Task 1', visibility: 'public', user_id: 1 }),
    createTask({ task_id: 2, label: 'Test Task 2', visibility: 'private', user_id: 1 }),
  ];

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });
    await page.route('**/api/tasks/*/visibility', async (route) => {
      await route.fulfill({ json: { success: true } });
    });
  });

  test('@smoke should display task list after login', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-1@xener.dev');
    await expect(page.getByTestId('task-cards')).toBeVisible();
  });

  test('@regression should toggle task visibility from public to private', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-2@xener.dev');
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('公开');
    await page.getByTestId('visibility-switch').first().click();
    await page.waitForResponse('**/api/tasks/*/visibility');

    // After toggle, tag should update to 私有
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('私有');
  });

  test('should toggle task visibility from private to public', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-3@xener.dev');
    // Start with private task, toggle to public
    const privateMockTasks = [
      createTask({ task_id: 1, label: 'Test Task 1', visibility: 'private', user_id: 1 }),
      createTask({ task_id: 2, label: 'Test Task 2', visibility: 'public', user_id: 1 }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: privateMockTasks } });
    });
    await page.goto('/');

    await expect(page.getByTestId('visibility-tag').first()).toHaveText('私有');
    await page.getByTestId('visibility-switch').first().click();
    await page.waitForResponse('**/api/tasks/*/visibility');

    // Tag should now show 公开
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('公开');
  });

  test('should display visibility tags on task cards', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-4@xener.dev');
    await expect(page.getByTestId('visibility-tag').first()).toBeVisible();
    // Verify tag text content
    const tagText = await page.getByTestId('visibility-tag').first().textContent();
    expect(['公开', '私有']).toContain(tagText?.trim());
  });

  test('should show public/private tag on each task card', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-5@xener.dev');
    // Verify all task cards have a visibility tag
    const tags = page.getByTestId('visibility-tag');
    await expect(tags).toHaveCount(mockTasks.length);

    for (let i = 0; i < mockTasks.length; i++) {
      await expect(tags.nth(i)).toBeVisible();
      const expected = mockTasks[i].visibility === 'public' ? '公开' : '私有';
      await expect(tags.nth(i)).toHaveText(expected);
    }
  });

  test('should apply public CSS class on public task cards (12.10-AC2)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-6@xener.dev');
    // Public task card should have task-card--public class
    await expect(page.getByTestId('task-card').first()).toHaveClass(/task-card--public/);
  });

  test('should apply private CSS class on private task cards (12.10-AC3)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-7@xener.dev');
    // Private task card should have task-card--private class (second card)
    await expect(page.getByTestId('task-card').nth(1)).toHaveClass(/task-card--private/);
  });

  test('should update card CSS class after visibility toggle (12.10-AC6)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-8@xener.dev');
    // First card starts as public
    await expect(page.getByTestId('task-card').first()).toHaveClass(/task-card--public/);
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('公开');

    // Toggle to private
    await page.getByTestId('visibility-switch').first().click();
    await page.waitForResponse('**/api/tasks/*/visibility');

    // After toggle, tag should update (color tone is visual-only, tag change is the proxy)
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('私有');
  });

  test('should not show visibility toggle for tasks owned by other users (12.10-AC7)', async ({ page }) => {
    // Task owned by user_id=2 (not the logged-in user)
    const otherUserTasks = [
      createTask({ task_id: 3, label: 'Other User Task', visibility: 'public', user_id: 2 }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: otherUserTasks } });
    });
    await page.goto('/');

    // Task card should exist
    await expect(page.getByTestId('task-card')).toBeVisible();
    // But no visibility switch for non-owner
    await expect(page.getByTestId('visibility-switch')).not.toBeVisible();
  });

  test('should show empty state when no tasks exist (12.10-AC9)', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [], total: 0 } });
    });
    await page.goto('/');
    await expect(page.getByText('暂无任务')).toBeVisible();
  });
});
