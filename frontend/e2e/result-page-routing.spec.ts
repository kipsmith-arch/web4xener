/**
 * Story 14.5 — Result Page Routing & Navigation
 *
 * Acceptance Criteria: 1, 2, 9
 * Tests for:
 *  - /result/{taskId} route loading
 *  - Browse button navigation
 *  - Navigation bar elements
 *  - NavHeader hidden on result page
 *  - Back button returns with selectTask query
 *  - Page refresh restores state
 *  - 404 task error state
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi } from './support/helpers/result-page';

test.describe('Result Page — Routing & Navigation', () => {

  test('[P0] navigates to /result/{taskId} and renders result page', async ({ page, auth }) => {
    const task = createTask({ task_id: 1, label: 'RNA-seq Analysis' });
    await mockResultPageApi(page, 1, task, ['cluster_0', 'cluster_1', 'cluster_2']);

    await auth.loginViaEmail('e2e-14-5-route@xener.dev');
    await page.goto('/result/1');
    await page.waitForURL('/result/1');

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

    await page.getByTestId('task-item-10').click();
    const browseBtn = page.getByTestId('browse-result-btn');
    await expect(browseBtn).toBeVisible();
    await browseBtn.click();
    await page.waitForURL('/result/10');
    await expect(page.getByTestId('result-page')).toBeVisible();
  });

  test('[P0] navigation bar shows back, task name, cluster selector, download', async ({ page, auth }) => {
    const task = createTask({ task_id: 2, label: 'Navigation Test', status: 'finished' });
    await mockResultPageApi(page, 2, task, ['cluster_0', 'cluster_1']);

    await auth.loginViaEmail('e2e-14-5-navbar@xener.dev');
    await page.goto('/result/2');
    await page.waitForURL('/result/2');

    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
    await expect(page.getByTestId('download-btn')).toBeVisible();
    await expect(page.getByText('Navigation Test')).toBeVisible();
  });

  test('[P0] NavHeader is not visible on /result/:taskId page', async ({ page, auth }) => {
    const task = createTask({ task_id: 3, label: 'NavHeader Test' });
    await mockResultPageApi(page, 3, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-navheader@xener.dev');
    await page.goto('/result/3');
    await page.waitForURL('/result/3');

    await expect(page.getByTestId('nav-header')).not.toBeVisible();
  });

  test('[P0] back button navigates to / with selectTask query', async ({ page, auth }) => {
    const task = createTask({ task_id: 11, label: 'Back Button Test' });
    await mockResultPageApi(page, 11, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-back@xener.dev');
    await page.goto('/result/11');
    await page.waitForURL('/result/11');

    await page.getByTestId('navbar-back-btn').click();

    await expect(page).toHaveURL(/\/\?selectTask=11/);
  });

  test('[P1] page refresh restores result page from URL params', async ({ page, auth }) => {
    const task = createTask({ task_id: 12, label: 'Refresh Test' });
    await mockResultPageApi(page, 12, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-refresh@xener.dev');
    await page.goto('/result/12');
    await page.waitForURL('/result/12');

    await page.reload();
    await page.waitForURL('/result/12');

    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
  });

  test('[P1] unauthenticated API response shows error state', async ({ page, auth }) => {
    // NFR Security (UI-SEC-001): Frontend should gracefully handle 401
    await page.route(
      url => url.pathname === '/api/tasks/401',
      async (route) => { await route.fulfill({ status: 401 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/401/result/clusters',
      async (route) => { await route.fulfill({ status: 401 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/401/result/umap',
      async (route) => { await route.fulfill({ status: 401 }); },
    );

    // Login first, then simulate 401 on the task detail endpoint
    await auth.loginViaEmail('e2e-14-5-unauthorized@xener.dev');
    await page.goto('/result/401');
    await page.waitForURL('/result/401');

    // Should show error state (not hang on loading)
    await expect(page.getByText('Task not found')).toBeVisible();
    await expect(page.getByText('Back to Home')).toBeVisible();
  });

  test('[P1] unauthorized (403) private task shows error state', async ({ page, auth }) => {
    // NFR Security (UI-SEC-001): Frontend handles forbidden private task access
    await page.route(
      url => url.pathname === '/api/tasks/403',
      async (route) => { await route.fulfill({ status: 403 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/403/result/clusters',
      async (route) => { await route.fulfill({ status: 403 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/403/result/umap',
      async (route) => { await route.fulfill({ status: 403 }); },
    );

    await auth.loginViaEmail('e2e-14-5-forbidden@xener.dev');
    await page.goto('/result/403');
    await page.waitForURL('/result/403');

    await expect(page.getByText('Task not found')).toBeVisible();
    await expect(page.getByText('Back to Home')).toBeVisible();
  });

  test('[P1] non-existent task shows error state', async ({ page, auth }) => {
    await page.route(
      url => url.pathname === '/api/tasks/999',
      async (route) => { await route.fulfill({ status: 404 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/999/result/clusters',
      async (route) => { await route.fulfill({ status: 404 }); },
    );
    await page.route(
      url => url.pathname === '/api/tasks/999/result/umap',
      async (route) => { await route.fulfill({ status: 404 }); },
    );

    await auth.loginViaEmail('e2e-14-5-not-found@xener.dev');
    await page.goto('/result/999');
    await page.waitForURL('/result/999');

    await expect(page.getByText('Task not found')).toBeVisible();
    await expect(page.getByText('Back to Home')).toBeVisible();
  });
});
