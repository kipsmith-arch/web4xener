/**
 * Story 14.5 — Result Page View Switcher
 *
 * Acceptance Criteria: 5, 6, 7, 8, 9
 * Tests for:
 *  - ViewSwitcher buttons render
 *  - Clicking switches visible view
 *  - Graph placeholder
 *  - Table placeholder
 *  - Cluster persists across view switches
 *  - Download button (replaces waitForTimeout)
 *  - UMAP fetch failure
 *  - No console errors (replaces waitForTimeout)
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockTaskDetail, mockGeneGraph } from './support/helpers/result-page';

test.describe('Result Page — View Switcher', () => {

  test('[P1] ViewSwitcher shows three vertical buttons', async ({ page, auth }) => {
    const task = createTask({ task_id: 6, label: 'ViewSwitch Test' });
    await mockResultPageApi(page, 6, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-viewswitcher@xener.dev');
    await page.goto('/result/6');
    await page.waitForURL('/result/6');

    await expect(page.getByTestId('view-switcher')).toBeVisible();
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

    // Assert: graph button highlighted as active
    await expect(page.getByTestId('view-btn-graph')).toHaveClass(/active/);
    // Story 16.1: Graph view now renders <GeneCelltypeGraph> with svg (no longer el-empty placeholder)
    await expect(page.locator('svg.graph-svg').first()).toBeVisible();
  });

  test('[P1] Graph mode renders GeneCelltypeGraph component', async ({ page, auth }) => {
    const task = createTask({ task_id: 9, label: 'Graph View' });
    await mockResultPageApi(page, 9, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-graph@xener.dev');
    await page.goto('/result/9');
    await page.waitForURL('/result/9');

    await page.getByTestId('view-btn-graph').click();
    // Story 16.1: 旧 el-empty placeholder 已被真实组件替代
    await expect(page.locator('svg.graph-svg').first()).toBeVisible();
  });

  test('[P1] Table mode shows EvidenceTable component', async ({ page, auth }) => {
    const task = createTask({ task_id: 10, label: 'Table Placeholder' });
    await mockResultPageApi(page, 10, task, ['cluster_0']);
    await mockGeneGraph(page, 10);

    await auth.loginViaEmail('e2e-14-5-table@xener.dev');
    await page.goto('/result/10');
    await page.waitForURL('/result/10');
    await page.waitForLoadState('networkidle');

    // Use evaluate to ensure Vue event handler is properly triggered
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    await page.waitForTimeout(1500);

    await expect(page.getByTestId('evidence-table')).toBeVisible();
  });

  test('[P2] view switching keeps selected cluster unchanged', async ({ page, auth }) => {
    const task = createTask({ task_id: 8, label: 'Cluster Persist Test' });
    await mockResultPageApi(page, 8, task, ['c0', 'c1']);

    await auth.loginViaEmail('e2e-14-5-cluster-persist@xener.dev');
    await page.goto('/result/8');
    await page.waitForURL('/result/8');

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // The old el-select dropdown is gone; cluster is now selected via the LegendPanel
    // tag cloud. To preserve selection across view switches, click the cluster tag
    // in the panel, then assert it remains active (legend-tag-active class).
    const panel = page.getByTestId('legend-panel');
    await expect(panel).toBeVisible();
    await panel.locator('.el-radio-button:has-text("Cluster")').click();
    const c1Tag = panel.getByTestId('legend-tag-c1');
    await expect(c1Tag).toBeVisible();
    await c1Tag.click();

    // Switch to graph and back — cluster should still be c1 (still the active tag)
    await page.getByTestId('view-btn-graph').click();
    await page.getByTestId('view-btn-umap').click();
    await expect(c1Tag).toHaveClass(/legend-tag-active/);
  });

  test('[P2] download button triggers file download', async ({ page, auth }) => {
    const task = createTask({ task_id: 14, label: 'Download Test' });
    await mockResultPageApi(page, 14, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-5-download@xener.dev');
    await page.goto('/result/14');
    await page.waitForURL('/result/14');

    await expect(page.getByTestId('download-btn')).toBeVisible();

    // Intercept the download URL request (component uses <a> tag, not window.open)
    let downloadRequested = false;
    await page.route(
      url => url.pathname === '/api/tasks/14/download/xener-result',
      async (route) => { downloadRequested = true; await route.abort(); },
    );

    await page.getByTestId('download-btn').click();

    // Poll until the download URL was requested
    await expect.poll(() => downloadRequested).toBe(true);
  });

  test('[P1] UMAP fetch failure shows error message', async ({ page, auth }) => {
    const task = createTask({ task_id: 17, label: 'UMAP Error Test' });
    await mockTaskDetail(page, 17, task);
    await page.route(
      url => url.pathname === `/api/tasks/17/result/clusters`,
      async (route) => { await route.fulfill({ json: { clusters: ['c0'] } }); },
    );
    await page.route(
      url => url.pathname === `/api/tasks/17/result/umap`,
      async (route) => { await route.fulfill({ status: 500 }); },
    );

    await auth.loginViaEmail('e2e-14-5-umap-error@xener.dev');
    await page.goto('/result/17');
    await page.waitForURL('/result/17');

    await expect(page.getByTestId('umap-canvas')).toBeVisible();
    await expect(page.getByText('Failed to load UMAP data')).toBeVisible();
  });

  test('[P2] page navigation elements render within acceptable time', async ({ page, auth }) => {
    // NFR Performance: Basic timing sniff test for page load
    const task = createTask({ task_id: 20, label: 'Timing Test' });
    await mockResultPageApi(page, 20, task, ['c0', 'c1']);

    await auth.loginViaEmail('e2e-14-5-timing@xener.dev');

    const start = Date.now();
    await page.goto('/result/20');
    await page.waitForURL('/result/20');

    // Wait for key elements to be ready (not just page load)
    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
    await expect(page.getByTestId('download-btn')).toBeVisible();
    const elapsed = Date.now() - start;

    // Basic threshold: mocked API should complete well under 5s
    expect(elapsed).toBeLessThan(5000);
  });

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

    // Wait for page fully rendered (replaces waitForTimeout(1000))
    await expect(page.getByTestId('result-page')).toBeVisible();
    expect(errors.length).toBe(0);
  });
});
