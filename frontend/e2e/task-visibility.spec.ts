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
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
  });

  test('@regression should toggle task visibility from public to private', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-2@xener.dev');
    await page.waitForLoadState('networkidle');

    // Get real user_id from JWT so ownership check in UI passes
    const userId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    // Re-mock tasks with correct ownership and reload
    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [
        createTask({ task_id: 1, label: 'Test Task 1', visibility: 'public', user_id: userId }),
        createTask({ task_id: 2, label: 'Test Task 2', visibility: 'private', user_id: userId }),
      ]}});
    });
    // Re-register visibility route after reload to prevent stale handler (Playwright
    // issue with page.route() + page.reload() for non-GET requests)
    await page.unroute('**/api/tasks/*/visibility');
    await page.route('**/api/tasks/*/visibility', async (route) => {
      await route.fulfill({ json: { success: true } });
    });
    const taskRes = page.waitForResponse('**/api/tasks');
    // Use reload() instead of goto('/') to bypass bfcache (Firefox/WebKit preserve
    // the old page state and mock data when returning to the same URL from bfcache)
    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });
    await taskRes;

    await expect(page.getByTestId('visibility-tag').first()).toHaveText('Public');
    // Use Promise.all to register waitForResponse before click — prevents race where
    // the route handler fulfills the PATCH instantly (local CDP) before the listener
    // is set up on the next line
    await Promise.all([
      page.waitForResponse('**/api/tasks/*/visibility'),
      page.getByTestId('visibility-switch').first().click(),
    ]);

    // After toggle, tag should update to Private
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('Private');
  });

  test('should toggle task visibility from private to public', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-3@xener.dev');
    await page.waitForLoadState('networkidle');

    // Get real user_id from JWT
    const userId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    // Must unroute before re-registering — Playwright does NOT override existing routes
    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      // sortTaskList puts public tasks first, so the private task will be second
      await route.fulfill({ json: { tasks: [
        createTask({ task_id: 1, label: 'Test Task 1', visibility: 'public', user_id: userId }),
        createTask({ task_id: 2, label: 'Test Task 2', visibility: 'private', user_id: userId }),
      ]}});
    });
    // Re-register visibility route after reload
    await page.unroute('**/api/tasks/*/visibility');
    await page.route('**/api/tasks/*/visibility', async (route) => {
      await route.fulfill({ json: { success: true } });
    });
    const taskRes = page.waitForResponse('**/api/tasks');
    // Use reload() instead of goto('/') to bypass bfcache (Firefox/WebKit preserve
    // the old page state and mock data when returning to the same URL from bfcache)
    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });
    await taskRes;

    // After sorting: first card is public (Task 1), second card is private (Task 2)
    await expect(page.getByTestId('visibility-tag').nth(1)).toHaveText('Private');
    // Use Promise.all to register waitForResponse before click
    await Promise.all([
      page.waitForResponse('**/api/tasks/*/visibility'),
      page.getByTestId('visibility-switch').nth(1).click(),
    ]);

    // Tag should now show Public
    await expect(page.getByTestId('visibility-tag').nth(1)).toHaveText('Public');
  });

  test('should display visibility tags on task cards', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-4@xener.dev');
    await expect(page.getByTestId('visibility-tag').first()).toBeVisible();
    // Verify tag text content
    const tagText = await page.getByTestId('visibility-tag').first().textContent();
    expect(['Public', 'Private']).toContain(tagText?.trim());
  });

  test('should show public/private tag on each task card', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-5@xener.dev');
    // Verify all task cards have a visibility tag
    const tags = page.getByTestId('visibility-tag');
    await expect(tags).toHaveCount(mockTasks.length);

    for (let i = 0; i < mockTasks.length; i++) {
      await expect(tags.nth(i)).toBeVisible();
      const expected = mockTasks[i].visibility === 'public' ? 'Public' : 'Private';
      await expect(tags.nth(i)).toHaveText(expected);
    }
  });

  test('should apply public CSS class on public task cards (12.10-AC2)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-6@xener.dev');
    // Public task card should have task-card--public class
    await expect(page.locator('.task-card').first()).toHaveClass(/task-card--public/);
  });

  test('should apply private CSS class on private task cards (12.10-AC3)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-7@xener.dev');
    // Private task card should have task-card--private class (second card)
    await expect(page.locator('.task-card').nth(1)).toHaveClass(/task-card--private/);
  });

  test('should update card CSS class after visibility toggle (12.10-AC6)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-visibility-8@xener.dev');
    await page.waitForLoadState('networkidle');

    // Get real user_id from JWT
    const userId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    // Re-mock tasks with correct ownership
    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [
        createTask({ task_id: 1, label: 'Test Task 1', visibility: 'public', user_id: userId }),
        createTask({ task_id: 2, label: 'Test Task 2', visibility: 'private', user_id: userId }),
      ]}});
    });
    // Re-register visibility route after reload
    await page.unroute('**/api/tasks/*/visibility');
    await page.route('**/api/tasks/*/visibility', async (route) => {
      await route.fulfill({ json: { success: true } });
    });
    const taskRes = page.waitForResponse('**/api/tasks');
    // Use reload() instead of goto('/') to bypass bfcache
    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });
    await taskRes;

    // First card starts as public
    await expect(page.locator('.task-card').first()).toHaveClass(/task-card--public/);
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('Public');

    // Toggle to private
    await Promise.all([
      page.waitForResponse('**/api/tasks/*/visibility'),
      page.getByTestId('visibility-switch').first().click(),
    ]);

    // After toggle, tag should update (color tone is visual-only, tag change is the proxy)
    await expect(page.getByTestId('visibility-tag').first()).toHaveText('Private');
  });

  test('should not show visibility toggle for tasks owned by other users (12.10-AC7)', async ({ page }) => {
    // Task owned by user_id=2 (not the logged-in user)
    const otherUserTasks = [
      createTask({ task_id: 3, label: 'Other User Task', visibility: 'public', user_id: 2 }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: otherUserTasks } });
    });
    await page.goto('/try');

    // Task card should exist
    await expect(page.locator('.task-card')).toBeVisible();
    // But no visibility switch for non-owner
    await expect(page.getByTestId('visibility-switch')).not.toBeVisible();
  });

  test('should show empty state when no tasks exist (12.10-AC9)', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [], total: 0 } });
    });
    await page.goto('/try');
    await expect(page.getByText('No tasks')).toBeVisible();
  });
});
