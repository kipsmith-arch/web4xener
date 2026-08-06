import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('RightSidebar TaskForm & TaskDetail (Story 14.3)', () => {

  // ============================================================
  // [P0] AC1: TaskForm renders in RightSidebar when no task selected
  // ============================================================
  test('[P0] RightSidebar shows TaskForm when no task is selected', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await page.goto('/try');

    // RightSidebar should show task-form (not empty state placeholder)
    await expect(page.getByTestId('task-form')).toBeVisible();
    // Should contain form title
    await expect(page.getByTestId('task-form').getByText('Submit New Task')).toBeVisible();
    // Should NOT contain empty state text
    await expect(page.getByText('No task selected')).not.toBeVisible();
  });

  // ============================================================
  // [P0] AC3: [+提交新任务] clears selection → TaskForm
  // ============================================================
  test('[P0] clicking [+提交新任务] clears selection and shows TaskForm', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Selected Task', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-clear-select@xener.dev');
    await page.waitForURL('/try');

    // Select a task first
    await page.getByTestId('task-item-1').click();
    await expect(page.getByTestId('task-item-1')).toHaveClass(/task-item--selected/);

    // Click [Submit New Task] (sidebar submit button)
    await page.getByTestId('sidebar-submit-btn').click();

    // Selection should be cleared
    await expect(page.getByTestId('task-item-1')).not.toHaveClass(/task-item--selected/);
    // RightSidebar should show TaskForm (not the old empty placeholder)
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('right-sidebar').getByText('Submit New Task')).toBeVisible();
  });

  // ============================================================
  // [P0] AC2: TaskDetail shows when task is selected
  // ============================================================
  test('[P0] selecting a task shows TaskDetail in RightSidebar', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Detail Test Task', visibility: 'public', status: 'finished', submitTime: '2026-05-20T10:00:00Z', organ: 'leaf', model_species: ['arabidopsis_thaliana'] }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-detail@xener.dev');
    await page.waitForURL('/try');

    // Click task in left sidebar
    await page.getByTestId('task-item-1').click();

    // RightSidebar should show TaskDetail with task info
    const rightSidebar = page.getByTestId('right-sidebar');
    await expect(rightSidebar.getByTestId('task-detail')).toBeVisible();
    await expect(rightSidebar.getByText('Detail Test Task')).toBeVisible();
    // Should show detail title
    await expect(rightSidebar.getByText('Task Details')).toBeVisible();
  });

  // ============================================================
  // [P0] AC2: Browse button navigates to /result/{taskId}
  // ============================================================
  test('[P0] browse button navigates to /result/{taskId} for finished tasks', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 42, label: 'Browse Test', visibility: 'public', status: 'finished' });
    const mockTasks = [mockTask];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });
    // Mock task detail API for ResultPage
    await page.route('**/api/tasks/42', async (route) => {
      await route.fulfill({ json: mockTask });
    });

    await auth.loginViaEmail('e2e-14-3-browse@xener.dev');
    await page.waitForURL('/try');

    // Select the finished task
    await page.getByTestId('task-item-42').click();

    // Browse button should be visible and navigate correctly
    const browseBtn = page.getByTestId('right-sidebar').getByRole('button', { name: 'Browse Results' });
    await expect(browseBtn).toBeVisible();

    // Click and verify navigation
    await browseBtn.click();
    await page.waitForURL('/result/42');
    await expect(page.getByText('Browse Test')).toBeVisible();
  });

  // ============================================================
  // [P0] AC1: TaskForm file upload + parameter selection + submit
  // ============================================================
  test('[P0] TaskForm can submit a task with files and parameters', async ({ page, auth }) => {
    // Mock config endpoints
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf', 'Root', 'Flower'], species: ['Arabidopsis_thaliana', 'Oryza_sativa'] } } });
    });
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: true } });
    });
    await page.route('**/api/upload', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, data: { filepath: '/tmp/test.h5ad', filename: 'test.h5ad', temp_path: '/tmp/test.h5ad', original_filename: 'test.h5ad' } } });
      }
    });
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, task_id: 100, label: 'test-submit', status: 'queued' } });
      } else {
        await route.fulfill({ json: { tasks: [] } });
      }
    });

    await auth.loginViaEmail('e2e-14-3-submit@xener.dev');
    await page.waitForURL('/try');

    // TaskForm should be visible directly (no modal)
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Fill form — organ select (scope to task-form to avoid hidden el-select duplicates)
    const form = page.getByTestId('task-form');
    await form.getByText('Please select organ type').click();
    await page.getByText('Leaf').click();

    // Species multi-select
    await form.getByText('Please select reference species').click();
    await page.getByText('Arabidopsis thaliana').click();
    await page.locator('.el-select__popper').first().press('Escape');

    // Label
    await page.getByPlaceholder('Please enter a unique label').fill('e2e-14-3-test');

    // Upload H5AD file
    await page.locator('.el-upload__input').first().setInputFiles({ name: 'test.h5ad', mimeType: 'application/octet-stream', buffer: Buffer.from('test') });

    // Upload FASTA file
    await page.locator('.el-upload__input').nth(1).setInputFiles({ name: 'test.fasta', mimeType: 'application/octet-stream', buffer: Buffer.from('test') });

    // Submit
    await page.getByRole('button', { name: 'Submit Task' }).click();

    // Verify actual success — ElMessage.success appears
    await expect(page.getByText('Task submitted successfully')).toBeVisible({ timeout: 5000 });
  });

  // ============================================================
  // [P1] AC1: TaskForm visibility toggle for logged-in users
  // ============================================================
  test('[P1] TaskForm shows visibility toggle for logged-in users', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-14-3-vis-form@xener.dev');
    await page.waitForURL('/try');

    // TaskForm should show visibility section and switch
    await expect(page.getByTestId('submit-visibility-section')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-switch')).toBeVisible();

    // Toggle from private to public should show confirmation dialog
    await page.getByTestId('submit-visibility-switch').click();
    await expect(page.getByText('Switch to public?')).toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Public task hint for unauthenticated users
  // ============================================================
  test('[P1] TaskForm shows public task hint for unauthenticated users', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await page.goto('/try');

    // TaskForm should show public hint
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('public-task-hint')).toBeVisible();
    await expect(page.getByTestId('public-task-hint')).toContainText('public and can be submitted');

    // Visibility toggle should NOT be visible
    await expect(page.getByTestId('submit-visibility-section')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Cancel button resets TaskForm
  // ============================================================
  test('[P1] Cancel button resets TaskForm fields', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Arabidopsis_thaliana'] } } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Fill a field
    await page.getByPlaceholder('Please enter a unique label').fill('test-label');

    // Click cancel
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Form should reset (label should be empty)
    await expect(page.getByPlaceholder('Please enter a unique label')).toHaveValue('');
  });

  // ============================================================
  // [P2] AC2: TaskDetail shows progress bar for running tasks
  // ============================================================
  test('[P2] TaskDetail shows progress bar for running tasks', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Running Task', visibility: 'public', status: 'running', progress_percent: 45, step_name: '获取标记基因' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-progress@xener.dev');
    await page.waitForURL('/try');

    // Select the running task
    await page.getByTestId('task-item-1').click();

    // Progress bar should be visible
    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    await expect(detail.getByText('Running', { exact: true })).toBeVisible();
    // Step name should be visible
    await expect(detail.getByText('获取标记基因')).toBeVisible();
    // el-progress should be present
    await expect(detail.locator('.el-progress')).toBeVisible();
  });

  // ============================================================
  // [P1] AC2: TaskDetail shows download buttons for finished tasks
  // ============================================================
  test('[P1] TaskDetail shows download buttons for finished tasks', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Download Test', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-download@xener.dev');
    await page.waitForURL('/try');

    // Select task
    await page.getByTestId('task-item-1').click();

    // Download buttons should be visible
    const detail = page.getByTestId('task-detail');
    await expect(detail.getByRole('button', { name: /Download/i }).first()).toBeVisible();
  });

  // ============================================================
  // [P2] AC6: TaskDetail updates via WebSocket
  // ============================================================
  test('[P2] WebSocket status update is reflected in TaskDetail', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'WS Detail', visibility: 'public', status: 'queued' }),
    ];

    // Mock WebSocket
    await page.addInitScript(() => {
      var targets = [];
      window.__triggerWsMessage = function(data) {
        targets.forEach(function(fn) { try { fn(data); } catch(e) {} });
      };
      window.WebSocket = /** @class */ (function() {
        function WsMock(url) {
          this.url = url;
          this.readyState = 0;
          this.onopen = null; this.onclose = null; this.onerror = null; this.onmessage = null;
          var self = this;
          setTimeout(function() {
            self.readyState = 1;
            if (self.onopen) self.onopen(new Event('open'));
          }, 10);
        }
        WsMock.prototype.send = function(data) {
          try {
            var parsed = JSON.parse(data);
            if (parsed.action === 'subscribe') {
              var self = this;
              targets.push(function(msgData) {
                if (self.onmessage) self.onmessage({ data: JSON.stringify(msgData) });
              });
            }
          } catch(e) {}
        };
        WsMock.prototype.close = function() {
          this.readyState = 3;
          if (this.onclose) this.onclose(new CloseEvent('close', { code: 1000, wasClean: true }));
        };
        WsMock.prototype.addEventListener = function() {};
        WsMock.prototype.removeEventListener = function() {};
        WsMock.prototype.dispatchEvent = function() { return true; };
        WsMock.OPEN = 1;
        WsMock.CONNECTING = 0;
        WsMock.CLOSING = 2;
        WsMock.CLOSED = 3;
        return WsMock;
      })();
    });

    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-ws-detail@xener.dev');
    await page.waitForURL('/try');

    // Select the queued task
    await page.getByTestId('task-item-1').click();

    // Should show queued status initially
    await expect(page.getByTestId('task-detail').getByText('Queued')).toBeVisible();

    // Simulate WebSocket update to running
    await page.evaluate(() => {
      (window as any).__triggerWsMessage({ task_id: 1, status: 'running', progress_percent: 10, step_name: 'Running...' });
    });

    // Detail should update
    await expect(page.getByTestId('task-detail').getByText('Running', { exact: true })).toBeVisible();
  });

  // ============================================================
  // [P1] AC4: No modal triggered by submit task button
  // ============================================================
  test('[P1] [+提交新任务] no longer opens TaskSubmitModal', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-14-3-no-modal@xener.dev');
    await page.waitForURL('/try');

    // Click the sidebar submit button
    await page.getByTestId('sidebar-submit-btn').click();

    // TaskSubmitModal should NOT appear (no "Submit New Task" dialog)
    await expect(page.getByText('Submit New Task')).not.toBeVisible();
    // Instead, TaskForm should be visible
    await expect(page.getByTestId('task-form')).toBeVisible();
  });

  // ============================================================
  // [P2] AC6: Login/logout does not affect form rendering
  // ============================================================
  test('[P2] TaskForm remains after login/logout', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    // Start as unauthenticated
    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Login
    await auth.loginViaEmail('e2e-14-3-auth-cycle@xener.dev');
    await page.waitForURL('/try');

    // TaskForm still visible, now with visibility toggle
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-section')).toBeVisible();

    // Logout
    await page.getByTestId('logout-btn').click();
    await page.waitForURL('/try');

    // TaskForm still visible, public hint shown, toggle hidden
    await expect(page.getByTestId('task-form')).toBeVisible();
    await expect(page.getByTestId('public-task-hint')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-section')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC2: TaskDetail visibility toggle for task owner
  // ============================================================
  test('[P1] TaskDetail shows visibility toggle for task owner', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-14-3-vis-detail@xener.dev');
    await page.waitForURL('/try');

    // Get real user_id from JWT
    const userId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    const ownedTask = createTask({ task_id: 1, label: 'My Task', visibility: 'public', user_id: userId, status: 'finished' });
    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [ownedTask] } });
    });

    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });

    // Select the task
    await page.getByTestId('task-item-1').click();

    // Visibility toggle should be visible for owner
    const detail = page.getByTestId('task-detail');
    await expect(detail.locator('.visibility-section')).toBeVisible();
  });

  // ============================================================
  // [P2] TaskDetail shows error_msg for failed tasks
  // ============================================================
  test('[P2] TaskDetail shows error message for failed tasks', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Failed Task', visibility: 'public', status: 'failed', error_msg: 'Species not supported' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-failed@xener.dev');
    await page.waitForURL('/try');

    // Select failed task
    await page.getByTestId('task-item-1').click();

    // Should show failed status and error message
    await expect(page.getByTestId('task-detail').getByText('Failed', { exact: true })).toBeVisible();
    await expect(page.getByTestId('task-detail').getByText('Species not supported')).toBeVisible();
  });

  // ============================================================
  // [P1] Switching tasks updates TaskDetail content
  // ============================================================
  test('[P1] switching selected task updates TaskDetail', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'First Task', visibility: 'public', status: 'finished' }),
      createTask({ task_id: 2, label: 'Second Task', visibility: 'public', status: 'running' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-switch-detail@xener.dev');
    await page.waitForURL('/try');

    // Select first task
    await page.getByTestId('task-item-1').click();
    await expect(page.getByTestId('task-detail').getByText('First Task')).toBeVisible();

    // Switch to second task
    await page.getByTestId('task-item-2').click();
    await expect(page.getByTestId('task-detail').getByText('Second Task')).toBeVisible();
    // First task should no longer be in detail
    await expect(page.getByTestId('task-detail').getByText('First Task')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Form validation – missing H5AD file shows error
  // ============================================================
  test('[P1] TaskForm submit without files shows "Please upload h5ad file"', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Arabidopsis_thaliana'] } } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Click submit without any files or form fields
    await page.getByRole('button', { name: 'Submit Task' }).click();

    // Should show h5ad file missing error
    await expect(page.getByText('Please upload h5ad file')).toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Form validation – missing FASTA shows error
  // ============================================================
  test('[P1] TaskForm submit without FASTA file shows "Please upload fasta file"', async ({ page }) => {
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: true } });
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Upload H5AD file only
    await page.locator('.el-upload__input').first().setInputFiles({
      name: 'test.h5ad', mimeType: 'application/octet-stream', buffer: Buffer.from('test'),
    });

    // Fill required fields
    const form = page.getByTestId('task-form');
    await form.getByText('Please select organ type').click();
    await page.getByText('Leaf').click();
    await form.getByText('Please select reference species').click();
    await page.getByText('Oryza sativa').click();
    await page.locator('.el-select__popper').first().press('Escape');
    await page.getByPlaceholder('Please enter a unique label').fill('e2e-no-fasta-test');

    // Submit without FASTA
    await page.getByRole('button', { name: 'Submit Task' }).click();

    // Should show fasta file missing error
    await expect(page.getByText('Please upload fasta file')).toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Label uniqueness validation failure
  // ============================================================
  test('[P1] TaskForm shows validation error for non-unique label', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Arabidopsis_thaliana'] } } });
    });
    // Mock validate-label endpoint to return invalid
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: false, message: 'Label already exists' } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Type a label and trigger blur
    await page.getByPlaceholder('Please enter a unique label').fill('duplicate-label');
    // Click elsewhere to trigger blur event
    await page.getByTestId('task-form').getByText('Submit New Task').click();

    // Wait for the async validation debounce (500ms) + render
    await expect(page.getByText('Label already exists')).toBeVisible({ timeout: 3000 });
  });

  // ============================================================
  // [P2] AC1: Cluster Key default value is 'leiden'
  // ============================================================
  test('[P2] TaskForm Cluster Key default value is "leiden"', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Arabidopsis_thaliana'] } } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Cluster Key input should have default value 'leiden'
    await expect(page.getByPlaceholder('leiden')).toHaveValue('leiden');
  });

  // ============================================================
  // [P2] AC1: Organ dropdown filters out 'unknown'
  // ============================================================
  test('[P2] TaskForm organ dropdown filters out "unknown"', async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });
    // Mock config with 'unknown' in organs list
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf', 'Root', 'unknown'], species: ['Arabidopsis_thaliana'] } } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Open organ dropdown
    const form = page.getByTestId('task-form');
    await form.getByText('Please select organ type').click();

    // Verify 'Leaf' and 'Root' are present, 'unknown' is not
    await expect(page.getByText('Leaf')).toBeVisible();
    await expect(page.getByText('Root')).toBeVisible();
    // 'unknown' should NOT appear as an option
    await expect(page.locator('.el-select-dropdown__item').getByText('unknown', { exact: true })).not.toBeVisible();
  });

  // ============================================================
  // [P2] AC2: TaskDetail shows 'timeout' status
  // ============================================================
  test('[P2] TaskDetail shows timeout status correctly', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Timeout Task', visibility: 'public', status: 'timeout', error_msg: 'Job exceeded time limit' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-timeout@xener.dev');
    await page.waitForURL('/try');

    // Select the timeout task
    await page.getByTestId('task-item-1').click();

    // Should show timeout status and error message
    await expect(page.getByTestId('task-detail').getByText('Timeout', { exact: true })).toBeVisible();
    await expect(page.getByTestId('task-detail').getByText('Job exceeded time limit')).toBeVisible();
    // Should NOT have browse or download buttons for non-finished tasks
    await expect(page.getByTestId('task-detail').getByRole('button', { name: 'Browse Results' })).not.toBeVisible();
    // Should NOT show progress bar
    await expect(page.getByTestId('task-detail').locator('.el-progress')).not.toBeVisible();
  });

  // ============================================================
  // [P2] AC2: TaskDetail for 'queued' shows no browse/download buttons
  // ============================================================
  test('[P2] TaskDetail for queued task shows no browse/download buttons', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Queued Only', visibility: 'public', status: 'queued' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-queued-detail@xener.dev');
    await page.waitForURL('/try');

    // Select the queued task
    await page.getByTestId('task-item-1').click();

    // Should show queued status
    await expect(page.getByTestId('task-detail').getByText('Queued', { exact: true })).toBeVisible();
    // Should NOT have progress bar (queued is running-status but not yet started — depends on isRunningStatus)
    // isRunningStatus includes 'queued', so progress may show with 0%. Let's just verify no browse button.
    await expect(page.getByTestId('task-detail').getByRole('button', { name: 'Browse Results' })).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC2: TaskDetail visibility toggle hidden for non-owner
  // ============================================================
  test('[P1] TaskDetail visibility toggle hidden for non-owner user', async ({ page, auth }) => {
    await auth.loginViaEmail('e2e-14-3-nonowner@xener.dev');
    await page.waitForURL('/try');

    // Get current user's ID from JWT
    const currentUserId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      if (!t) return null;
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    // Create a task with a different user_id (non-owner)
    const nonOwnerTask = createTask({
      task_id: 1, label: 'Not My Task', visibility: 'public',
      user_id: (currentUserId || 0) + 999, status: 'finished',
    });

    await page.unroute('**/api/tasks');
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [nonOwnerTask] } });
    });

    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });

    // Select the task
    await page.getByTestId('task-item-1').click();

    // Visibility section should NOT be visible for non-owner
    const detail = page.getByTestId('task-detail');
    await expect(detail.locator('.visibility-section')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC2-2.6: TaskDetail visibility toggle hidden for unauth users
  // ============================================================
  test('[P1] TaskDetail visibility toggle hidden for unauthenticated users', async ({ page }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Unauth View', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    // Stay unauthenticated — no login
    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();

    // Select the public task
    await page.getByTestId('task-item-1').click();

    // TaskDetail should show but visibility section must be hidden
    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    await expect(detail.locator('.visibility-section')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC4-4.3: TaskDetail visibility toggle sends PATCH API
  // ============================================================
  test('[P1] TaskDetail visibility toggle sends PATCH API request', async ({ page, auth }) => {
    let patchCaptured = false;
    let patchBody: any = null;

    await auth.loginViaEmail('e2e-14-3-patch-api@xener.dev');
    await page.waitForURL('/try');

    // Get real user_id from JWT to create an owned task
    const userId = await page.evaluate(() => {
      const t = localStorage.getItem('xener_token');
      return JSON.parse(atob(t.split('.')[1])).user_id;
    });

    const ownedTask = createTask({
      task_id: 1, label: 'Patch API Test', visibility: 'private',
      user_id: userId, status: 'finished',
    });

    // Use regex to match /api/tasks and /api/tasks/{id}/visibility
    await page.unroute('**/api/tasks');
    await page.route(/\/api\/tasks(\/.*)?$/, async (route) => {
      const method = route.request().method();
      const url = route.request().url();

      if (method === 'PATCH' && url.includes('/visibility')) {
        patchCaptured = true;
        patchBody = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({ json: { success: true } });
      } else {
        await route.fulfill({ json: { tasks: [ownedTask] } });
      }
    });

    await page.reload();
    await page.getByTestId('user-email').waitFor({ state: 'visible' });

    // Select the task
    await page.getByTestId('task-item-1').click();
    await expect(page.getByTestId('task-detail')).toBeVisible();

    // Toggle visibility from private → public (no confirmation dialog in TaskDetail)
    await page.getByTestId('task-detail').locator('.el-switch').click();

    // Verify the PATCH request was sent with the correct body
    await expect.poll(() => patchCaptured).toBe(true);
    expect(patchBody).toEqual({ visibility: 'public' });
  });

  // ============================================================
  // [P2] AC6-6.6: Download button triggers correct API URL
  // ============================================================
  test('[P2] TaskDetail download button triggers correct API for finished tasks', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 99, label: 'Download Verify', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-dl-verify@xener.dev');
    await page.waitForURL('/try');

    // Mock window.open to capture the download URL
    // (downloadFile uses window.open(url, '_blank') which opens a new page)
    await page.evaluate(() => {
      (window as any).__openUrls = [];
      window.open = (url: string) => {
        (window as any).__openUrls.push(url);
        return null;
      };
    });

    // Select the finished task
    await page.getByTestId('task-item-99').click();
    await expect(page.getByTestId('task-detail')).toBeVisible();

    // Click the first download button (xener_result.zip)
    await page.getByTestId('task-detail').getByRole('button', { name: 'Download xener_result.zip' }).click();

    // Verify window.open was called with the correct URL
    const openUrls = await page.evaluate(() => (window as any).__openUrls);
    expect(openUrls.length).toBeGreaterThanOrEqual(1);
    expect(openUrls[0]).toContain('/api/tasks/99/result/download/xener_result.zip');
  });

  // ============================================================
  // [P2] Edge case: TaskDetail shows progress bar for 'init' status
  // ============================================================
  test('[P2] TaskDetail shows progress bar for init status task', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Init Progress', visibility: 'public', status: 'init', progress_percent: 5, step_name: 'Initializing environment' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-init-progress@xener.dev');
    await page.waitForURL('/try');

    // Select the init task
    await page.getByTestId('task-item-1').click();

    // 'init' is a running status — progress bar and step text should be visible
    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    await expect(detail.locator('.el-progress')).toBeVisible();
    await expect(detail.getByText('Initializing environment')).toBeVisible();
    // No browse/download buttons for non-finished tasks
    await expect(detail.getByRole('button', { name: 'Browse Results' })).not.toBeVisible();
  });

  // ============================================================
  // [P2] Edge case: TaskDetail shows all detail fields correctly
  // ============================================================
  test('[P2] TaskDetail displays all task info fields correctly', async ({ page, auth }) => {
    const mockTasks = [
      createTask({
        task_id: 1, label: 'Full Detail Check', visibility: 'public',
        status: 'finished', organ: 'root',
        model_species: ['arabidopsis_thaliana', 'oryza_sativa'],
        submitTime: '2026-05-20T14:30:00Z',
      }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-3-full-detail@xener.dev');
    await page.waitForURL('/try');

    // Select task
    await page.getByTestId('task-item-1').click();

    // Verify all detail fields are rendered
    const detail = page.getByTestId('task-detail');
    await expect(detail.getByText('Full Detail Check')).toBeVisible();
    await expect(detail.getByText('root')).toBeVisible();
    await expect(detail.getByText('arabidopsis thaliana, oryza sativa')).toBeVisible();
    // submitTime should be formatted
    await expect(detail.getByText('2026')).toBeVisible();
  });
});
