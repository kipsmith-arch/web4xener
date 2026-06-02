/**
 * Story 14.5 — Result Page Cluster Selection
 *
 * Acceptance Criteria: 3, 4
 * Tests for:
 *  - Cluster selector default to first
 *  - Switching cluster updates UMAP
 *  - Loading state (replaces waitForTimeout)
 *  - Error state (500)
 *  - Empty cluster list
 *  - Empty filter result for cluster with no data
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockTaskDetail } from './support/helpers/result-page';

test.describe('Result Page — Cluster Selection', () => {

  test('[P1] cluster selector shows cluster list and defaults to first', async ({ page, auth }) => {
    const task = createTask({ task_id: 4, label: 'Cluster Test' });
    const clusters = ['cluster_A', 'cluster_B', 'cluster_C'];
    await mockResultPageApi(page, 4, task, clusters);

    await auth.loginViaEmail('e2e-14-5-cluster-default@xener.dev');
    await page.goto('/result/4');
    await page.waitForURL('/result/4');

    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector.locator('.el-select__wrapper')).not.toHaveClass(/is-disabled/);
    await expect(selector).toContainText('cluster_A');
  });

  test('[P1] switching cluster updates UMAP display', async ({ page, auth }) => {
    const task = createTask({ task_id: 5, label: 'Cluster Switch Test' });
    await mockResultPageApi(page, 5, task, ['c0', 'c1', 'c2']);

    await auth.loginViaEmail('e2e-14-5-cluster-switch@xener.dev');
    await page.goto('/result/5');
    await page.waitForURL('/result/5');

    const selector = page.getByTestId('cluster-selector');
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' }).first().click();
    await expect(selector).toContainText('c1');

    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'c2' }).first().click();
    await expect(selector).toContainText('c2');
  });

  test('[P1] loading state shows while page loads', async ({ page, auth }) => {
    const task = createTask({ task_id: 13, label: 'Loading Test' });
    let resolveClusterRoute: (value?: unknown) => void;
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

    // Page-level loading should show (entire page loads until clusters resolve)
    await expect(page.getByText('加载中...')).toBeVisible();

    // Release the cluster response — expect().toBeVisible() implicitly waits
    resolveClusterRoute!();
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
  });

  test('[P1] cluster fetch failure shows error state in selector', async ({ page, auth }) => {
    const task = createTask({ task_id: 16, label: 'Cluster Error Test' });
    await mockTaskDetail(page, 16, task);
    await page.route(
      url => url.pathname === `/api/tasks/16/result/clusters`,
      async (route) => { await route.fulfill({ status: 500 }); },
    );
    await page.route(
      url => url.pathname === `/api/tasks/16/result/umap`,
      async (route) => { await route.fulfill({ json: { umap: { UMAP_1: [1], UMAP_2: [2] }, clusters: ['c0'], celltypes: ['A'], cluster_key: 'leiden' } }); },
    );

    await auth.loginViaEmail('e2e-14-5-cluster-error@xener.dev');
    await page.goto('/result/16');
    await page.waitForURL('/result/16');

    const selector = page.getByTestId('cluster-selector');
    await expect(selector.locator('.el-select__wrapper')).toHaveClass(/is-disabled/);
  });

  test('[P2] empty cluster list disables selector with placeholder text', async ({ page, auth }) => {
    const task = createTask({ task_id: 18, label: 'Empty Cluster Test' });
    await mockTaskDetail(page, 18, task);
    await page.route(
      url => url.pathname === `/api/tasks/18/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: [] } }); },
    );
    await page.route(
      url => url.pathname === `/api/tasks/18/result/umap`,
      async (route) => { await route.fulfill({ json: { umap: { UMAP_1: [1], UMAP_2: [2] }, clusters: ['c0'], celltypes: ['A'], cluster_key: 'leiden' } }); },
    );

    await auth.loginViaEmail('e2e-14-5-empty-cluster@xener.dev');
    await page.goto('/result/18');
    await page.waitForURL('/result/18');

    const selector = page.getByTestId('cluster-selector');
    await expect(selector).toBeVisible();
    await expect(selector.locator('.el-select__wrapper')).toHaveClass(/is-disabled/);
    await expect(selector).toContainText('暂无簇数据');
  });

  test('[P2] UMAP shows empty-filter message when cluster has no data points', async ({ page, auth }) => {
    const task = createTask({ task_id: 19, label: 'Empty Filter Test' });
    await mockTaskDetail(page, 19, task);
    await page.route(
      url => url.pathname === `/api/tasks/19/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: ['c0', 'c1'] } }); },
    );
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

    // Default cluster c0 has data — empty state should NOT appear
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
});
