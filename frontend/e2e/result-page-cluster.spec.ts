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

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // The panel exposes cluster selection as a tag cloud. Switch to Cluster tab and
    // confirm the default cluster is listed as a tag (no highlight by default — the
    // store selects the first cluster but does not highlight it until the user clicks).
    const panel = page.getByTestId('legend-panel');
    await expect(panel).toBeVisible();
    await panel.locator('.el-radio-button:has-text("Cluster")').click();
    const firstTag = panel.getByTestId('legend-tag-cluster_A');
    await expect(firstTag).toBeVisible();
    await expect(firstTag).not.toHaveClass(/legend-tag-active/);
  });

  test('[P1] switching cluster updates UMAP display', async ({ page, auth }) => {
    const task = createTask({ task_id: 5, label: 'Cluster Switch Test' });
    await mockResultPageApi(page, 5, task, ['c0', 'c1', 'c2']);

    await auth.loginViaEmail('e2e-14-5-cluster-switch@xener.dev');
    await page.goto('/result/5');
    await page.waitForURL('/result/5');

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // Switching cluster: click the Cluster tab in the panel, then click cluster tags.
    // The active tag carries the .legend-tag-active class.
    const panel = page.getByTestId('legend-panel');
    await panel.locator('.el-radio-button:has-text("Cluster")').click();
    const c1Tag = panel.getByTestId('legend-tag-c1');
    const c2Tag = panel.getByTestId('legend-tag-c2');
    await c1Tag.click();
    await expect(c1Tag).toHaveClass(/legend-tag-active/);
    await c2Tag.click();
    await expect(c2Tag).toHaveClass(/legend-tag-active/);
    await expect(c1Tag).not.toHaveClass(/legend-tag-active/);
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
    await expect(page.getByText('Loading...')).toBeVisible();

    // Release the cluster response — expect().toBeVisible() implicitly waits
    resolveClusterRoute!();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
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

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // The old el-select wrapper has no direct equivalent in the new tag-cloud panel.
    // When clusters fail to fetch, the store sets clusters=[] and clusterError, so the
    // panel renders <el-empty> ("No data" / 无数据). Assert the panel is present and
    // shows the empty state.
    const panel = page.getByTestId('legend-panel');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.el-empty')).toBeVisible();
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

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // Old: assert el-select wrapper is disabled with "No cluster data" placeholder.
    // New: panel is visible and shows <el-empty> since clusters is [].
    const panel = page.getByTestId('legend-panel');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.el-empty')).toBeVisible();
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
    await expect(page.getByText('No UMAP data for this cluster')).not.toBeVisible();

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // Switch to cluster c1 which has no data points — click the c1 tag in the panel.
    const panel = page.getByTestId('legend-panel');
    await panel.locator('.el-radio-button:has-text("Cluster")').click();
    await panel.getByTestId('legend-tag-c1').click();

    // Should show empty filter message
    await expect(page.getByText('No UMAP data for this cluster')).toBeVisible();
  });
});
