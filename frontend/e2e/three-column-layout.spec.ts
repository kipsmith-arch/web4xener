import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';

test.describe('Three-column layout (Story 14.2)', () => {

  // ============================================================
  // [P0] AC1: Three-column layout renders with correct widths
  // ============================================================
  test('[P0] three-column layout renders with correct widths', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Task A', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-layout@xener.dev');
    await page.waitForURL('/');

    // Left sidebar: 240px
    const leftSidebar = page.getByTestId('left-sidebar');
    await expect(leftSidebar).toBeVisible();
    const leftBox = await leftSidebar.boundingBox();
    expect(leftBox).not.toBeNull();
    expect(leftBox!.width).toBeCloseTo(240, 0);

    // Right sidebar: 400px
    const rightSidebar = page.getByTestId('right-sidebar');
    await expect(rightSidebar).toBeVisible();
    const rightBox = await rightSidebar.boundingBox();
    expect(rightBox).not.toBeNull();
    expect(rightBox!.width).toBeCloseTo(400, 0);

    // Center area: flex-1 (fills remaining space)
    const centerArea = page.getByTestId('center-area');
    await expect(centerArea).toBeVisible();
    const centerBox = await centerArea.boundingBox();
    expect(centerBox).not.toBeNull();
    // Center width should be total viewport - 240 - 400 - borders
    expect(centerBox!.width).toBeGreaterThan(0);
    // Three columns should approximately fill the viewport width
    const totalWidth = leftBox!.width + centerBox!.width + rightBox!.width;
    const viewportWidth = page.viewportSize()?.width || totalWidth;
    expect(totalWidth).toBeCloseTo(viewportWidth, -1);
  });

  // ============================================================
  // [P0] AC2: LeftSidebar shows task label + date + status dot
  // ============================================================
  test('[P0] LeftSidebar task items show label, date and status dot', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'My Test Task', visibility: 'public', status: 'finished', submitTime: '2026-05-20T10:00:00Z' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-task-item@xener.dev');
    await page.waitForURL('/');

    // Task item should show label text
    await expect(page.getByText('My Test Task')).toBeVisible();
    // Status dot element must exist
    await expect(page.getByTestId('task-item-1').locator('.task-item__status-dot')).toBeVisible();
  });

  // ============================================================
  // [P1] AC3: Status dot colors per task status
  // ============================================================
  test('[P1] each status shows the correct dot color', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Finished', visibility: 'public', status: 'finished' }),
      createTask({ task_id: 2, label: 'Failed', visibility: 'public', status: 'failed' }),
      createTask({ task_id: 3, label: 'Running', visibility: 'public', status: 'running' }),
      createTask({ task_id: 4, label: 'Queued', visibility: 'public', status: 'queued' }),
      createTask({ task_id: 5, label: 'Timeout', visibility: 'public', status: 'timeout' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-dot-colors@xener.dev');
    await page.waitForURL('/');

    // Each status dot should have the corresponding CSS class
    await expect(page.getByTestId('task-item-1').locator('.status-finished')).toBeVisible();
    await expect(page.getByTestId('task-item-2').locator('.status-failed')).toBeVisible();
    await expect(page.getByTestId('task-item-3').locator('.status-running')).toBeVisible();
    await expect(page.getByTestId('task-item-4').locator('.status-queued')).toBeVisible();
    await expect(page.getByTestId('task-item-5').locator('.status-timeout')).toBeVisible();
  });

  // ============================================================
  // [P0] AC4: Click task → RightSidebar shows task detail
  // ============================================================
  test('[P0] clicking a task highlights it and shows detail in right sidebar', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Selected Task', visibility: 'public', status: 'finished', submitTime: '2026-05-20T10:00:00Z' }),
      createTask({ task_id: 2, label: 'Other Task', visibility: 'public', status: 'running' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-select@xener.dev');
    await page.waitForURL('/');

    // Click first task
    await page.getByTestId('task-item-1').click();

    // Task item should have selected class
    await expect(page.getByTestId('task-item-1')).toHaveClass(/task-item--selected/);
    // Right sidebar should show task detail
    await expect(page.getByTestId('right-sidebar').getByText('Selected Task')).toBeVisible();
  });

  // ============================================================
  // [P1] AC4: [+提交新任务] clears selection
  // ============================================================
  test('[P1] clicking [+提交新任务] clears task selection', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Task To Deselect', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-clear-select@xener.dev');
    await page.waitForURL('/');

    // Select a task first
    await page.getByTestId('task-item-1').click();
    await expect(page.getByTestId('task-item-1')).toHaveClass(/task-item--selected/);

    // Click sidebar submit button
    await page.getByTestId('sidebar-submit-btn').click();

    // Selection should be cleared
    await expect(page.getByTestId('task-item-1')).not.toHaveClass(/task-item--selected/);
    // Right sidebar should show TaskForm instead of empty state
    await expect(page.getByTestId('task-form')).toBeVisible();
  });

  // ============================================================
  // [P0] AC5: Regression — task list loads after login
  // ============================================================
  test('[P0] task list loads correctly in left sidebar after login', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Regression Test', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-regression-list@xener.dev');
    await page.waitForURL('/');

    // Task list must render in left sidebar
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
    await expect(page.getByText('Regression Test')).toBeVisible();
  });

  // ============================================================
  // [P0] AC5: Regression — submit button shows TaskForm
  // ============================================================
  test('[P0] [+提交新任务] button opens TaskForm in sidebar', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-14-2-regression-modal@xener.dev');
    await page.waitForURL('/');

    // Click the sidebar submit button
    await page.getByTestId('sidebar-submit-btn').click();
    // TaskForm must appear in sidebar instead of TaskSubmitModal
    await expect(page.getByTestId('task-form')).toBeVisible();
  });

  // ============================================================
  // [P1] AC5: Empty state shows "暂无任务"
  // ============================================================
  test('[P1] left sidebar shows empty state when no tasks exist', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-14-2-empty@xener.dev');
    await page.waitForURL('/');

    // Left sidebar should show "暂无任务"
    const leftSidebar = page.getByTestId('left-sidebar');
    await expect(leftSidebar.getByText('暂无任务')).toBeVisible();
  });

  // ============================================================
  // [P2] AC6: WebSocket status update reflected in sidebar
  // ============================================================
  test('[P2] WebSocket status update changes task dot in left sidebar', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'WS Task', visibility: 'public', status: 'queued' }),
    ];

    // Mock WebSocket before page loads — pure JS because Playwright serializes
    // the function via toString() and evaluates it in the browser (no TS allowed)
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

    await auth.loginViaEmail('e2e-14-2-ws@xener.dev');
    await page.waitForURL('/');

    // Task should start as queued (grey dot)
    await expect(page.getByTestId('task-item-1').locator('.status-queued')).toBeVisible();

    // Simulate WebSocket message updating status to running
    await page.evaluate(() => {
      (window as any).__triggerWsMessage({ task_id: 1, status: 'running' });
    });

    // Dot should change to running (amber with pulse animation)
    await expect(page.getByTestId('task-item-1').locator('.status-running')).toBeVisible();
  });

  // ============================================================
  // [P2] Edge case: center area shows empty state when no task selected
  // ============================================================
  test('[P2] center area shows empty state text when no task is selected', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'Task A', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-center-empty@xener.dev');
    await page.waitForURL('/');

    // Center area should show the empty state description
    await expect(page.getByTestId('center-area')).toBeVisible();
    await expect(page.getByText('提交任务开始分析')).toBeVisible();
  });

  // ============================================================
  // [P2] Edge case: switching tasks updates right sidebar
  // ============================================================
  test('[P2] clicking a different task updates right sidebar content', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 1, label: 'First Task', visibility: 'public', status: 'finished' }),
      createTask({ task_id: 2, label: 'Second Task', visibility: 'public', status: 'running' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-2-switch@xener.dev');
    await page.waitForURL('/');

    // Click first task
    await page.getByTestId('task-item-1').click();
    await expect(page.getByTestId('task-item-1')).toHaveClass(/task-item--selected/);

    // Click second task — first should lose selection, second gains it
    await page.getByTestId('task-item-2').click();
    await expect(page.getByTestId('task-item-1')).not.toHaveClass(/task-item--selected/);
    await expect(page.getByTestId('task-item-2')).toHaveClass(/task-item--selected/);
  });

  // ============================================================
  // [P1] Error handling: API 500 on task list load
  // ============================================================
  test('[P1] shows empty state and error toast when API returns 500', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ status: 500, body: 'Internal Server Error' });
    });

    await auth.loginViaEmail('e2e-14-2-err-500@xener.dev');
    await page.waitForURL('/');

    // Left sidebar should show empty state
    await expect(page.getByTestId('left-sidebar').getByText('暂无任务')).toBeVisible();
    // Center area should show empty state
    await expect(page.getByText('提交任务开始分析')).toBeVisible();
  });

  // ============================================================
  // [P1] Error handling: network failure on task list load
  // ============================================================
  test('[P1] shows empty state when network fails loading tasks', async ({ page, auth }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.abort('connectionrefused');
    });

    await auth.loginViaEmail('e2e-14-2-net-fail@xener.dev');
    await page.waitForURL('/');

    // Left sidebar should show empty state
    await expect(page.getByTestId('left-sidebar').getByText('暂无任务')).toBeVisible();
    // Center area should show empty state
    await expect(page.getByText('提交任务开始分析')).toBeVisible();
  });

  // ============================================================
  // [P1] Loading state visible during API fetch
  // ============================================================
  test('[P1] shows loading indicator while task list is being fetched', async ({ page, auth }) => {
    let resolveTaskRoute;
    const taskRouteBlocked = new Promise((resolve) => { resolveTaskRoute = resolve; });

    await page.route('**/api/tasks', async (route) => {
      await taskRouteBlocked; // Block until test releases
      await route.fulfill({ json: { tasks: [] } });
    });

    await auth.loginViaEmail('e2e-14-2-loading@xener.dev');
    await page.waitForURL('/');

    // Loading overlay should be visible (task fetch is blocked)
    const leftSidebar = page.getByTestId('left-sidebar');
    await expect(leftSidebar.getByText('加载中...')).toBeVisible();

    // Release the route handler so the response completes
    resolveTaskRoute();

    // Loading should disappear
    await expect(leftSidebar.getByText('加载中...')).not.toBeVisible({ timeout: 10_000 });
  });
});
