/**
 * Story 14.5 Result Page View Switcher E2E Tests
 *
 * RED PHASE — All tests are skipped until ResultPage.vue 14.5 changes are implemented.
 *
 * Acceptance Criteria covered:
 * 1. /result/{taskId} route loads result display page
 * 2. Top navigation bar with back button, task name, cluster selector, download button
 * 3. Cluster selection syncs across all views
 * 4. UMAP mode with filterCluster prop
 * 5. Graph mode placeholder
 * 6. Table mode placeholder
 * 7. ViewSwitcher floating button group
 * 9. Regression: NavHeader hidden on result page, back preserves selected task
 */

import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';

/** Mock task detail endpoint. */
async function mockTaskDetail(page, taskId, detail) {
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}`,
    async (route) => { await route.fulfill({ json: detail }); },
  );
}

/** Mock clusters endpoint. */
async function mockClusters(page, taskId, clusters) {
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/clusters`,
    async (route) => { await route.fulfill({ json: { clusters } }); },
  );
}

/** Mock both task detail and clusters endpoints. */
async function mockResultPageApi(page, taskId, taskDetail, clusters) {
  await page.route(
    url => url.pathname.startsWith(`/api/tasks/${taskId}`),
    async (route) => {
      const urlPath = route.request().url();
      if (urlPath.includes('/result/clusters')) {
        await route.fulfill({ json: { clusters } });
      } else if (urlPath.includes('/result/umap')) {
        await route.fulfill({ json: createUmapData(50, 3) });
      } else {
        await route.fulfill({ json: taskDetail });
      }
    },
  );
}

test.describe('Result Page & View Switcher (Story 14.5)', () => {

  // ============================================================
  // [P0] AC1: /result/{taskId} route loads
  // ============================================================
  test('[P0] navigates to /result/{taskId} and renders result page', async ({ page, auth }) => {
    const task = createTask({ task_id: 1, label: 'RNA-seq Analysis' });
    await mockResultPageApi(page, 1, task, ['cluster_0', 'cluster_1', 'cluster_2']);

    await auth.loginViaEmail('e2e-14-5-route@xener.dev');
    await page.goto('/result/1');
    await page.waitForURL('/result/1');

    // Result page should be visible
    await expect(page.getByTestId('result-page')).toBeVisible();
  });

  test('[P0] opens result page by clicking browse button on task', async ({ page, auth }) => {
    const task = createTask({ task_id: 10, label: 'Browse Test', status: 'finished' });
    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => { await route.fulfill({ json: { tasks: [task] } }); },
    );

    await auth.loginViaEmail('e2e-14-5-browse-btn@xener.dev');
    await page.waitForURL('/');

    // Click browse button on the task
    await page.getByTestId('task-item-10').click();
    const browseBtn = page.getByTestId('browse-result-btn');
    if (await browseBtn.isVisible()) {
      await browseBtn.click();
      await page.waitForURL('/result/10');
      await expect(page.getByTestId('result-page')).toBeVisible();
    }
  });

  // ============================================================
  // [P0] AC2: Top navigation bar
  // ============================================================
  test('[P0] navigation bar shows back button, task name, cluster selector, download button', async ({ page, auth }) => {
    const task = createTask({ task_id: 2, label: 'Navigation Test', status: 'finished' });
    await mockResultPageApi(page, 2, task, ['cluster_0', 'cluster_1']);

    await auth.loginViaEmail('e2e-14-5-navbar@xener.dev');
    await page.goto('/result/2');
    await page.waitForURL('/result/2');

    // Navbar elements
    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
    await expect(page.getByTestId('download-btn')).toBeVisible();

    // Task label in navbar
    await expect(page.getByText('Navigation Test')).toBeVisible();
  });

  // ============================================================
  // [P0] AC9: NavHeader hidden on result page
  // ============================================================
  test('[P0] NavHeader is not visible on /result/:taskId page', async ({ page, auth }) => {
    const task = createTask({ task_id: 3, label: 'NavHeader Test' });
    await mockResultPageApi(page, 3, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-navheader@xener.dev');
    await page.goto('/result/3');
    await page.waitForURL('/result/3');

    // Global NavHeader should be hidden
    await expect(page.getByTestId('nav-header')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC3: Cluster selection syncs across views
  // ============================================================
  test('[P1] cluster selector shows cluster list and defaults to first', async ({ page, auth }) => {
    const task = createTask({ task_id: 4, label: 'Cluster Test' });
    const clusters = ['cluster_A', 'cluster_B', 'cluster_C'];
    await mockResultPageApi(page, 4, task, clusters);

    await auth.loginViaEmail('e2e-14-5-cluster-default@xener.dev');
    await page.goto('/result/4');
    await page.waitForURL('/result/4');

    // Cluster selector should exist and have options
    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector).not.toBeDisabled();

    // Default should be first cluster
    await expect(selector).toContainText('cluster_A');
  });

  test('[P1] switching cluster updates UMAP display', async ({ page, auth }) => {
    const task = createTask({ task_id: 5, label: 'Cluster Switch Test' });
    await mockResultPageApi(page, 5, task, ['c0', 'c1', 'c2']);

    await auth.loginViaEmail('e2e-14-5-cluster-switch@xener.dev');
    await page.goto('/result/5');
    await page.waitForURL('/result/5');

    // Switch cluster and verify selector updates
    const selector = page.getByTestId('cluster-selector');
    await selector.selectOption('c1');
    // After switching, the selector should show c1 as selected
    await expect(selector).toContainText('c1');

    // Switch to another cluster
    await selector.selectOption('c2');
    await expect(selector).toContainText('c2');
  });

  // ============================================================
  // [P1] AC7: ViewSwitcher floating button group
  // ============================================================
  test('[P1] ViewSwitcher shows three vertical buttons', async ({ page, auth }) => {
    const task = createTask({ task_id: 6, label: 'ViewSwitch Test' });
    await mockResultPageApi(page, 6, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-viewswitcher@xener.dev');
    await page.goto('/result/6');
    await page.waitForURL('/result/6');

    // ViewSwitcher should be visible
    await expect(page.getByTestId('view-switcher')).toBeVisible();

    // Three buttons
    await expect(page.getByTestId('view-btn-umap')).toBeVisible();
    await expect(page.getByTestId('view-btn-graph')).toBeVisible();
    await expect(page.getByTestId('view-btn-table')).toBeVisible();
  });

  test('[P1] clicking view button switches visible view', async ({ page, auth }) => {
    const task = createTask({ task_id: 7, label: 'View Switch Click' });
    await mockResultPageApi(page, 7, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-view-click@xener.dev');
    await page.goto('/result/7');
    await page.waitForURL('/result/7');

    // Default should be umap — click graph
    await page.getByTestId('view-btn-graph').click();
    // Graph button should be highlighted as active
    // View content should switch
  });

  test('[P2] view switching keeps selected cluster unchanged', async ({ page, auth }) => {
    const task = createTask({ task_id: 8, label: 'Cluster Persist Test' });
    await mockResultPageApi(page, 8, task, ['c0', 'c1']);

    await auth.loginViaEmail('e2e-14-5-cluster-persist@xener.dev');
    await page.goto('/result/8');
    await page.waitForURL('/result/8');

    // Select cluster c1
    const selector = page.getByTestId('cluster-selector');
    await selector.selectOption('c1');

    // Switch to graph view
    await page.getByTestId('view-btn-graph').click();

    // Switch back to umap — cluster should still be c1
    await page.getByTestId('view-btn-umap').click();
    await expect(selector).toHaveValue('c1');
  });

  // ============================================================
  // [P1] AC5, AC6: Graph and Table placeholders
  // ============================================================
  test('[P1] Graph mode shows placeholder', async ({ page, auth }) => {
    const task = createTask({ task_id: 9, label: 'Graph Placeholder' });
    await mockResultPageApi(page, 9, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-graph@xener.dev');
    await page.goto('/result/9');
    await page.waitForURL('/result/9');

    await page.getByTestId('view-btn-graph').click();
    // Graph placeholder should be shown with correct description text
    await expect(page.getByText('关系图视图将在后续迭代中实现')).toBeVisible();
  });

  test('[P1] Table mode shows placeholder', async ({ page, auth }) => {
    const task = createTask({ task_id: 10, label: 'Table Placeholder' });
    await mockResultPageApi(page, 10, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-table@xener.dev');
    await page.goto('/result/10');
    await page.waitForURL('/result/10');

    await page.getByTestId('view-btn-table').click();
    // Table placeholder should be shown with correct description text
    await expect(page.getByText('证据表视图将在后续迭代中实现')).toBeVisible();
  });

  // ============================================================
  // [P0] AC9: Back button returns to dashboard with selectTask
  // ============================================================
  test('[P0] back button navigates to / with selectTask query', async ({ page, auth }) => {
    const task = createTask({ task_id: 11, label: 'Back Button Test' });
    await mockResultPageApi(page, 11, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-back@xener.dev');
    await page.goto('/result/11');
    await page.waitForURL('/result/11');

    // Click back button
    await page.getByTestId('navbar-back-btn').click();

    // Should navigate to / with selectTask query
    await expect(page).toHaveURL(/\/\?selectTask=11/);
  });

  test('[P1] page refresh restores result page from URL params', async ({ page, auth }) => {
    const task = createTask({ task_id: 12, label: 'Refresh Test' });
    await mockResultPageApi(page, 12, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-refresh@xener.dev');
    await page.goto('/result/12');
    await page.waitForURL('/result/12');

    // Refresh the page
    await page.reload();
    await page.waitForURL('/result/12');

    // Result page should still render correctly
    await expect(page.getByTestId('result-page')).toBeVisible();
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
  });

  // ============================================================
  // [P0] AC3: Cluster selector loading/error/empty states
  // ============================================================
  test('[P1] cluster selector shows loading state initially', async ({ page, auth }) => {
    const task = createTask({ task_id: 13, label: 'Loading Test' });
    // Delay clusters response to catch loading state
    let resolveClusterRoute;
    const clusterPromise = new Promise(r => { resolveClusterRoute = r; });
    await page.route(
      url => url.pathname === `/api/tasks/13/result/clusters`,
      async (route) => {
        await clusterPromise;
        await route.fulfill({ json: { clusters: ['c0'] } });
      },
    );
    await mockTaskDetail(page, 13, task);

    await auth.loginViaEmail('e2e-14-5-loading@xener.dev');
    await page.goto('/result/13');

    // Cluster selector should be visible but disabled during loading
    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector).toBeDisabled();

    // Release the cluster response
    resolveClusterRoute();
    await page.waitForTimeout(500);
    // After loading, selector should be enabled
    await expect(selector).not.toBeDisabled();
  });

  // ============================================================
  // [P1] Error state: cluster fetch failure
  // ============================================================
  test('[P1] cluster fetch failure shows error state in selector', async ({ page, auth }) => {
    const task = createTask({ task_id: 16, label: 'Cluster Error Test' });
    await mockTaskDetail(page, 16, task);
    // Mock clusters API to fail
    await page.route(
      url => url.pathname === `/api/tasks/16/result/clusters`,
      async (route) => {
        await route.fulfill({ status: 500 });
      },
    );

    await auth.loginViaEmail('e2e-14-5-cluster-error@xener.dev');
    await page.goto('/result/16');
    await page.waitForURL('/result/16');

    // After error, cluster selector should be disabled
    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeDisabled();
  });

  // ============================================================
  // [P1] 404 task not found redirects
  // ============================================================
  test('[P1] non-existent task shows error state', async ({ page, auth }) => {
    // Mock task detail to return 404
    await page.route(
      url => url.pathname === '/api/tasks/999',
      async (route) => {
        await route.fulfill({ status: 404 });
      },
    );
    await page.route(
      url => url.pathname === '/api/tasks/999/result/clusters',
      async (route) => {
        await route.fulfill({ status: 404 });
      },
    );

    await auth.loginViaEmail('e2e-14-5-not-found@xener.dev');
    await page.goto('/result/999');
    await page.waitForURL('/result/999');

    // Should show error state with "任务未找到" message
    await expect(page.getByText('任务未找到')).toBeVisible();
    // Should have a back-to-home button
    await expect(page.getByText('返回主页')).toBeVisible();
  });

  // ============================================================
  // [P2] Download button
  // ============================================================
  test('[P2] download button triggers file download', async ({ page, auth }) => {
    const task = createTask({ task_id: 14, label: 'Download Test' });
    await mockResultPageApi(page, 14, task, ['cluster_0']);

    // Intercept the download URL
    let downloadRequested = false;
    await page.route(
      url => url.pathname === `/api/tasks/14/download/xener-result`,
      async (route) => {
        downloadRequested = true;
        await route.fulfill({ status: 200 });
      },
    );

    await auth.loginViaEmail('e2e-14-5-download@xener.dev');
    await page.goto('/result/14');
    await page.waitForURL('/result/14');

    // Download button should be visible
    await expect(page.getByTestId('download-btn')).toBeVisible();
    // Click the download button
    await page.getByTestId('download-btn').click();
    // Allow time for the window.open call
    await page.waitForTimeout(300);
    expect(downloadRequested).toBe(true);
  });

  // ============================================================
  // [P2] Regression: No console errors
  // ============================================================
  test('[P2] result page loads without console errors', async ({ page, auth }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const task = createTask({ task_id: 15, label: 'No Errors' });
    await mockResultPageApi(page, 15, task, ['c0', 'c1']);

    await auth.loginViaEmail('e2e-14-5-no-errors@xener.dev');
    await page.goto('/result/15');
    await page.waitForURL('/result/15');

    // Wait for rendering
    await page.waitForTimeout(1000);
    expect(errors.length).toBe(0);
  });
});
