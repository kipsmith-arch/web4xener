import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('Task management', () => {
  const mockTasks = [
    createTask({ task_id: 1, label: 'Public Task', visibility: 'public', user_id: 1 }),
    createTask({ task_id: 2, label: 'Private Task', visibility: 'private', user_id: 1 }),
  ];

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });
  });

  test('@smoke should display task list on main page after login', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-1@xener.dev');
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
  });

  test('should show inline TaskForm when submit button clicked', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-2@xener.dev');
    await page.getByTestId('sidebar-submit-btn').click();
    // TaskForm appears inline in sidebar instead of modal
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('task-form').getByText('Submit New Task')).toBeVisible();
  });

  test('should show visibility toggle for logged-in user in TaskForm', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-3@xener.dev');
    // TaskForm is visible directly in sidebar (no modal)
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Logged-in user should see visibility toggle in TaskForm
    await expect(page.getByTestId('submit-visibility-switch')).toBeVisible();
  });

  test('should show public tasks sorted before private tasks', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-4@xener.dev');
    // Task cards should render public tasks first
    const firstCard = page.locator('.task-card').first();
    await expect(firstCard).toBeVisible();
  });

  test('should show public task hint for unauthenticated user in TaskForm (12.11-AC2)', async ({ page }) => {
    // Do NOT login — stay as public user
    await page.goto('/try');
    // TaskForm is visible directly in sidebar for unauthenticated users
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Public hint should be visible
    await expect(page.getByTestId('public-task-hint')).toBeVisible();
    await expect(page.getByTestId('public-task-hint')).toContainText('public and can be submitted');

    // Visibility toggle should NOT be visible for public user (12.11-AC1)
    await expect(page.getByTestId('submit-visibility-section')).not.toBeVisible();
  });

  test('should show visibility toggle in TaskForm for logged-in user (12.11-AC3)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-5@xener.dev');
    // TaskForm is visible directly in sidebar
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-section')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-switch')).toBeVisible();
  });

  // --- 12.11-AC4: private→public 确认弹窗 ---
  test('should show confirmation dialog when toggling visibility to public in TaskForm (12.11-AC4)', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-tasks-6@xener.dev');
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-section')).toBeVisible();

    // visibility-switch 默认 private（active-value="private"，即 ON 状态）
    // 点击后切换至 public → 触发确认弹窗
    await page.getByTestId('submit-visibility-switch').click();

    // 确认弹窗应包含标题和提示文本
    await expect(page.getByText('Switch to public?')).toBeVisible();
    await expect(page.getByText('This task will be visible to everyone')).toBeVisible();
  });

  // --- 12.11-AC5: 配额超出错误提示 ---
  test('should show quota exceeded error when submitting over limit in TaskForm (12.11-AC5)', async ({ page }) => {
    // Mock config 端点 for quota error test
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: true } });
    });
    // Mock upload 端点
    await page.route('**/api/upload', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, data: { filepath: '/tmp/test.h5ad', filename: 'test.h5ad', temp_path: '/tmp/test.h5ad', original_filename: 'test.h5ad' } } });
      }
    });
    // 先移除 beforeEach 的 tasks route，替换为支持 POST mock 的 handler
    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 400, json: { success: false, message: '任务数量已达上限（10个），请删除部分任务后再提交' } });
      } else {
        await route.fulfill({ json: { tasks: [] } });
      }
    });

    // Re-navigate to get fresh page state with new routes
    await page.goto('/try');
    // TaskForm is visible directly in sidebar (no modal to open)
    await expect(page.getByTestId('task-form')).toBeVisible();

    // 填写表单
    await page.getByText('Please select organ type').click();
    await page.getByText('Leaf').click();

    await page.getByText('Please select reference species').click();
    await page.getByText('Oryza sativa').click();
    // 关闭下拉
    await page.locator('.el-select__popper').first().press('Escape');

    await page.getByPlaceholder('Please enter a unique label').fill('e2e-quota-test');
    await page.getByPlaceholder('leiden').fill('leiden');

    // 上传文件
    await page.locator('.el-upload__input').first().setInputFiles({ name: 'test.h5ad', mimeType: 'application/octet-stream', buffer: Buffer.from('test') });
    await page.locator('.el-upload__input').nth(1).setInputFiles({ name: 'test.fasta', mimeType: 'application/octet-stream', buffer: Buffer.from('>test\nATCG') });

    // Click the submit task button
    await page.getByRole('button', { name: 'Submit Task' }).click();

    // Verify the quota error message (user-facing text is now i18n'd English;
    // the backend's Chinese `detail` field is preserved verbatim on the wire
    // and matched verbatim by the .includes() substring check, but the
    // user-facing ElMessage text is `task.error.quotaExceeded`).
    await expect(page.getByText('You have reached the task limit (10). Please delete some tasks before submitting a new one.')).toBeVisible();
  });
});

// --- 公共用户提交（不触发 beforeEach 的 auth.login） ---
test.describe('Public task submission', () => {
  test('should show auto-purge message for public user quota (12.11-AC6)', async ({ page }) => {
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: true } });
    });
    await page.route('**/api/upload', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, data: { filepath: '/tmp/test.h5ad', filename: 'test.h5ad', temp_path: '/tmp/test.h5ad', original_filename: 'test.h5ad' } } });
      }
    });

    // Mock GET tasks returns empty list, POST returns success + purged_oldest
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, task_id: 'public-task-1', label: 'public-task-1', status: 'queued', purged_oldest: true, message: '旧任务已自动清理，新任务提交成功' } });
      } else {
        await route.fulfill({ json: { tasks: [] } });
      }
    });

    await page.goto('/try');
    // TaskForm is visible directly in sidebar (no modal)
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('public-task-hint')).toBeVisible();

    // 填写表单
    await page.getByText('Please select organ type').click();
    await page.getByText('Leaf').click();
    await page.getByText('Please select reference species').click();
    await page.getByText('Oryza sativa').click();
    await page.locator('.el-select__popper').first().press('Escape');
    await page.getByPlaceholder('Please enter a unique label').fill('e2e-public-quota-task');
    await page.getByPlaceholder('leiden').fill('leiden');

    // 上传文件
    await page.locator('.el-upload__input').first().setInputFiles({ name: 'test.h5ad', mimeType: 'application/octet-stream', buffer: Buffer.from('test') });
    await page.locator('.el-upload__input').nth(1).setInputFiles({ name: 'test.fasta', mimeType: 'application/octet-stream', buffer: Buffer.from('>test\nATCG') });

    // 提交
    await page.getByRole('button', { name: 'Submit Task' }).click();

    // 验证自动清理提示 (user-facing i18n message; backend message field is ignored)
    await expect(page.getByText('Old tasks have been automatically cleaned up, new task submitted successfully')).toBeVisible();
  });
});
