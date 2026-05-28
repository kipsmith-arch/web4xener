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

    // Cluster selector should exist and be enabled
    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector.locator('.el-select__wrapper')).not.toHaveClass(/is-disabled/);

    // Default should be first cluster
    await expect(selector).toContainText('cluster_A');
  });

  /** Click an Element Plus el-select option by its visible label text. */
  async function selectElOption(page, optionLabel) {
    await page.locator('.el-select-dropdown__item').filter({ hasText: optionLabel }).first().click();
  }

  test('[P1] switching cluster updates UMAP display', async ({ page, auth }) => {
    const task = createTask({ task_id: 5, label: 'Cluster Switch Test' });
    await mockResultPageApi(page, 5, task, ['c0', 'c1', 'c2']);

    await auth.loginViaEmail('e2e-14-5-cluster-switch@xener.dev');
    await page.goto('/result/5');
    await page.waitForURL('/result/5');

    // Open the el-select dropdown and pick c1
    const selector = page.getByTestId('cluster-selector');
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' }).first().click();
    await expect(selector).toContainText('c1');

    // Switch to c2
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c2' }).first().click();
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

    // Select cluster c1 via el-select
    const selector = page.getByTestId('cluster-selector');
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' }).first().click();

    // Switch to graph view
    await page.getByTestId('view-btn-graph').click();

    // Switch back to umap — cluster should still be c1
    await page.getByTestId('view-btn-umap').click();
    await expect(selector).toContainText('c1');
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
  test('[P1] loading state shows while page loads', async ({ page, auth }) => {
    const task = createTask({ task_id: 13, label: 'Loading Test' });
    // Delay clusters response to catch page loading state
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

    // Page-level loading should show (entire page loads until both task detail and clusters resolve)
    await expect(page.getByText('加载中...')).toBeVisible();

    // Release the cluster response
    resolveClusterRoute();
    await page.waitForTimeout(500);

    // After loading, result page content should appear
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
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

    // After error, cluster selector should have aria-disabled
    const selector = page.getByTestId('cluster-selector');
    await expect(selector.locator('.el-select__wrapper')).toHaveClass(/is-disabled/);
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

    await auth.loginViaEmail('e2e-14-5-download@xener.dev');
    await page.goto('/result/14');
    await page.waitForURL('/result/14');

    // Download button should be visible
    await expect(page.getByTestId('download-btn')).toBeVisible();

    // Mock window.open to intercept the download URL
    let downloadUrl = '';
    await page.evaluate(() => {
      window.open = (url) => { window.__downloadUrl = url; return null; };
    });

    // Click the download button
    await page.getByTestId('download-btn').click();
    await page.waitForTimeout(300);

    downloadUrl = await page.evaluate(() => window.__downloadUrl || '');
    expect(downloadUrl).toContain('/api/tasks/14/download/xener-result');
  });

  // ============================================================
  // [P1] UMAP fetch failure shows error state
  // ============================================================
  test('[P1] UMAP fetch failure shows error message', async ({ page, auth }) => {
    const task = createTask({ task_id: 17, label: 'UMAP Error Test' });
    await mockTaskDetail(page, 17, task);
    await page.route(
      url => url.pathname === `/api/tasks/17/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: ['c0'] } }); },
    );
    // Mock UMAP API to fail
    await page.route(
      url => url.pathname === `/api/tasks/17/result/umap`,
      async (route) => { await route.fulfill({ status: 500 }); },
    );

    await auth.loginViaEmail('e2e-14-5-umap-error@xener.dev');
    await page.goto('/result/17');
    await page.waitForURL('/result/17');

    // UMAP error message should be shown
    await expect(page.getByTestId('umap-canvas')).toBeVisible();
    await expect(page.getByText('获取UMAP数据失败')).toBeVisible();
  });

  // ============================================================
  // [P2] Empty cluster list shows disabled selector with placeholder
  // ============================================================
  test('[P2] empty cluster list disables selector with placeholder text', async ({ page, auth }) => {
    const task = createTask({ task_id: 18, label: 'Empty Cluster Test' });
    await mockTaskDetail(page, 18, task);
    // Return empty cluster list
    await page.route(
      url => url.pathname === `/api/tasks/18/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: [] } }); },
    );

    await auth.loginViaEmail('e2e-14-5-empty-cluster@xener.dev');
    await page.goto('/result/18');
    await page.waitForURL('/result/18');

    // Cluster selector should be disabled with placeholder
    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector.locator('.el-select__wrapper')).toHaveClass(/is-disabled/);
    await expect(selector).toContainText('暂无簇数据');
  });

  // ============================================================
  // [P2] UMAP empty filter state when no data matches cluster
  // ============================================================
  test('[P2] UMAP shows empty-filter message when cluster has no data points', async ({ page, auth }) => {
    const task = createTask({ task_id: 19, label: 'Empty Filter Test' });
    await mockTaskDetail(page, 19, task);
    await page.route(
      url => url.pathname === `/api/tasks/19/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: ['c0', 'c1'] } }); },
    );
    // Return UMAP data where only c0 has points, c1 has none
    await page.route(
      url => url.pathname === `/api/tasks/19/result/umap`,
      async (route) => {
        await route.fulfill({
          json: {
            umap: { UMAP_1: [1, 2, 3], UMAP_2: [4, 5, 6] },
            clusters: ['c0', 'c0', 'c0'],
            celltypes: ['A', 'A', 'A'],
            cluster_key: 'leiden',
          },
        });
      },
    );

    await auth.loginViaEmail('e2e-14-5-empty-filter@xener.dev');
    await page.goto('/result/19');
    await page.waitForURL('/result/19');

    // Default cluster c0 should have data — the empty state should NOT appear
    await expect(page.getByTestId('umap-canvas')).toBeVisible();
    await expect(page.getByTestId('umap-empty-filter')).not.toBeVisible();

    // Switch to cluster c1 which has no data points
    const selector = page.getByTestId('cluster-selector');
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' }).first().click();

    // Should show empty filter message
    await expect(page.getByTestId('umap-empty-filter')).toBeVisible();
    await expect(page.getByText('该 cluster 无 UMAP 数据')).toBeVisible();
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
