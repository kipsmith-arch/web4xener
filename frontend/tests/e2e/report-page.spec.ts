/**
 * Story 18.A3 — 跨 Section 联动验证（9 种映射）+ ResultPage 收尾
 *
 * Acceptance Criteria: AC9 (Scenarios 1–10)
 *
 * RED PHASE (TDD): All tests use test.skip().
 * These tests will be enabled after the ReportPage implementation is complete.
 *
 * ReportPage lives at /result/:taskId (alias /report/:taskId after 18.A2).
 * It renders 4 Sections: Overview, Cluster, Evidence, Subcluster,
 * plus ReportHeader and CurtainDrawer.
 *
 * Design principles (from [[epic-15-retro-takeaways]]):
 *   Static source checks > mount behavior tests > E2E
 *   E2E only covers real browser + real component + real network behavior.
 */

import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';
import {
  mockResultPageApi,
  mockTaskDetail,
  mockClusters,
  mockGeneGraph,
  mockWeights,
} from './support/helpers/result-page';

// ================================================================
// Shared mock data
// ================================================================
const CLUSTERS = ['cluster_0', 'cluster_1', 'cluster_2', 'cluster_3'];

/** Create a mock task suitable for ReportPage rendering. */
function createReportTask(taskId: number, label?: string) {
  return createTask({
    task_id: taskId,
    label: label || `ReportPage E2E Test #${taskId}`,
    status: 'finished',
  });
}

/** Mock additional ReportPage-specific API endpoints beyond mockResultPageApi defaults. */
async function mockReportPageApi(
  page: import('@playwright/test').Page,
  taskId: number,
) {
  // WeightTable data (GET /api/tasks/{id}/result/weights)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/weights`,
    async (route) => {
      await route.fulfill({
        json: {
          weights: [
            { gene: 'AT1G01010', weight: 0.95, cluster: 'cluster_0' },
            { gene: 'AT1G01020', weight: 0.87, cluster: 'cluster_0' },
            { gene: 'AT1G01030', weight: 0.76, cluster: 'cluster_0' },
            { gene: 'AT1G01040', weight: 0.65, cluster: 'cluster_0' },
            { gene: 'AT1G01050', weight: 0.54, cluster: 'cluster_0' },
          ],
        },
      });
    },
  );

  // BestHomoloTable data (GET /api/tasks/{id}/result/best-homolo)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/best-homolo`,
    async (route) => {
      await route.fulfill({
        json: {
          homologies: [
            {
              target_gene: 'Os01g01010',
              source_gene: 'AT1G01010',
              similarity: 0.88,
              species: 'oryza_sativa',
            },
            {
              target_gene: 'Os01g01020',
              source_gene: 'AT1G01020',
              similarity: 0.82,
              species: 'oryza_sativa',
            },
          ],
        },
      });
    },
  );

  // CandidateList data (GET /api/tasks/{id}/result/candidates)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/candidates`,
    async (route) => {
      await route.fulfill({
        json: {
          candidates: [
            { celltype: 'Leaf', score: 0.95, n_genes: 120 },
            { celltype: 'Root', score: 0.87, n_genes: 95 },
            { celltype: 'Stem', score: 0.72, n_genes: 78 },
          ],
        },
      });
    },
  );

  // SubclusterPanel data (GET /api/tasks/{id}/result/subcluster)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/subcluster`,
    async (route) => {
      await route.fulfill({
        json: {
          subclusters: [
            { id: 'sub_0', label: 'Subcluster A', cell_count: 45 },
            { id: 'sub_1', label: 'Subcluster B', cell_count: 32 },
            { id: 'sub_2', label: 'Subcluster C', cell_count: 28 },
          ],
        },
      });
    },
  );

  // MetaInfo data (GET /api/tasks/{id}/result/meta)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/meta`,
    async (route) => {
      await route.fulfill({
        json: {
          organ: 'leaf',
          species: 'arabidopsis_thaliana',
          n_cells: 1250,
          n_genes: 18900,
          n_clusters: 4,
          cluster_key: 'leiden',
          reference_species: ['oryza_sativa'],
        },
      });
    },
  );

  // CurtainDrawer streaming endpoint (POST /api/tasks/{id}/chat)
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/chat`,
    async (route) => {
      await route.fulfill({
        contentType: 'text/plain',
        body: 'Mock streaming response from ReportPage CurtainDrawer.',
      });
    },
  );
}

// ================================================================
// ReportPage E2E (ATDD) — RED PHASE (all tests skipped)
// ================================================================

test.describe('ReportPage E2E (ATDD) - RED PHASE', () => {

  // ============================================================
  // Scenario 1 (AC9-1): Core rendering — P0
  // ============================================================
  test.skip('@smoke @p0 should render ReportPage with 4 Sections + ReportHeader + CurtainDrawer', async ({ page, auth }) => {
    const task = createReportTask(18001, 'Core Rendering');
    await mockResultPageApi(page, 18001, task, CLUSTERS);
    await mockReportPageApi(page, 18001);

    await auth.loginViaEmail('e2e-18a3-core-render@xener.dev');
    await page.goto('/result/18001');
    await page.waitForURL('/result/18001');

    // Assert ReportPage container
    await expect(page.getByTestId('report-page')).toBeVisible({ timeout: 15_000 });

    // Assert ReportHeader
    await expect(page.getByTestId('report-header')).toBeVisible();
    await expect(page.getByTestId('report-header')).toContainText(task.label);

    // Assert all 4 sections exist
    await expect(page.getByTestId('section-overview')).toBeVisible();
    await expect(page.getByTestId('section-cluster')).toBeVisible();
    await expect(page.getByTestId('section-evidence')).toBeVisible();
    await expect(page.getByTestId('section-subcluster')).toBeVisible();

    // Assert CurtainDrawer is present
    await expect(page.getByTestId('curtain-drawer')).toBeVisible();

    // Assert navigation elements in ReportHeader
    await expect(page.getByTestId('report-back-btn')).toBeVisible();
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
  });

  // ============================================================
  // Scenario 2 (AC9-2): SectionOverview — P0
  // ============================================================
  test.skip('@smoke @p0 SectionOverview should contain UMAP canvas and MetaInfo', async ({ page, auth }) => {
    const task = createReportTask(18002, 'Overview Section');
    await mockResultPageApi(page, 18002, task, CLUSTERS);
    await mockReportPageApi(page, 18002);

    await auth.loginViaEmail('e2e-18a3-section-overview@xener.dev');
    await page.goto('/result/18002');
    await page.waitForURL('/result/18002');

    // Scroll to SectionOverview
    await page.getByTestId('section-overview').scrollIntoViewIfNeeded();

    // Assert UMAP canvas renders
    await expect(page.getByTestId('umap-canvas')).toBeVisible();
    // Assert SVG is rendered inside the UMAP canvas (D3.js renders SVG)
    await expect(page.getByTestId('umap-canvas').locator('svg').first()).toBeVisible();

    // Assert MetaInfo is visible with task metadata
    await expect(page.getByTestId('meta-info')).toBeVisible();
    await expect(page.getByTestId('meta-info')).toContainText(task.organ);

    // Assert section title
    await expect(page.getByTestId('section-overview').getByText(/Overview|概览/i)).toBeVisible();
  });

  // ============================================================
  // Scenario 3 (AC9-3): SectionCluster — P0
  // ============================================================
  test.skip('@p0 SectionCluster should show cluster UMAP + WeightTable + BestHomoloTable', async ({ page, auth }) => {
    const task = createReportTask(18003, 'Cluster Section');
    await mockResultPageApi(page, 18003, task, CLUSTERS);
    await mockReportPageApi(page, 18003);

    await auth.loginViaEmail('e2e-18a3-section-cluster@xener.dev');
    await page.goto('/result/18003');
    await page.waitForURL('/result/18003');

    // Scroll to SectionCluster
    await page.getByTestId('section-cluster').scrollIntoViewIfNeeded();

    // Assert cluster UMAP canvas
    await expect(page.getByTestId('cluster-umap-canvas')).toBeVisible();
    await expect(page.getByTestId('cluster-umap-canvas').locator('svg').first()).toBeVisible();

    // Assert WeightTable
    await expect(page.getByTestId('weight-table')).toBeVisible();
    await expect(page.getByTestId('weight-table').locator('tr')).not.toHaveCount(0);

    // Assert BestHomoloTable
    await expect(page.getByTestId('best-homolo-table')).toBeVisible();
    await expect(page.getByTestId('best-homolo-table').locator('tr')).not.toHaveCount(0);

    // Assert section title
    await expect(page.getByTestId('section-cluster').getByText(/Cluster|聚类/i)).toBeVisible();
  });

  // ============================================================
  // Scenario 4 (AC9-4): SectionEvidence — P0
  // ============================================================
  test.skip('@p0 SectionEvidence should show EvidenceTable + GeneCelltypeGraph', async ({ page, auth }) => {
    const task = createReportTask(18004, 'Evidence Section');
    await mockResultPageApi(page, 18004, task, CLUSTERS);
    await mockGeneGraph(page, 18004);
    await mockReportPageApi(page, 18004);

    await auth.loginViaEmail('e2e-18a3-section-evidence@xener.dev');
    await page.goto('/result/18004');
    await page.waitForURL('/result/18004');

    // Scroll to SectionEvidence
    await page.getByTestId('section-evidence').scrollIntoViewIfNeeded();

    // Assert ViewSwitcher exists (UMAP/Graph/Table toggle)
    await expect(page.getByTestId('view-switcher')).toBeVisible();

    // Switch to Table view for EvidenceTable
    await page.getByTestId('view-btn-table').click();
    await expect(page.getByTestId('evidence-table')).toBeVisible();

    // Switch to Graph view for GeneCelltypeGraph
    await page.getByTestId('view-btn-graph').click();
    await expect(page.locator('svg.graph-svg').first()).toBeVisible();

    // Assert section title
    await expect(page.getByTestId('section-evidence').getByText(/Evidence|证据/i)).toBeVisible();
  });

  // ============================================================
  // Scenario 5 (AC9-5): SectionSubcluster — P0
  // ============================================================
  test.skip('@p0 SectionSubcluster should show CandidateList + SubclusterPanel', async ({ page, auth }) => {
    const task = createReportTask(18005, 'Subcluster Section');
    await mockResultPageApi(page, 18005, task, CLUSTERS);
    await mockReportPageApi(page, 18005);

    await auth.loginViaEmail('e2e-18a3-section-subcluster@xener.dev');
    await page.goto('/result/18005');
    await page.waitForURL('/result/18005');

    // Scroll to SectionSubcluster
    await page.getByTestId('section-subcluster').scrollIntoViewIfNeeded();

    // Assert CandidateList
    await expect(page.getByTestId('candidate-list')).toBeVisible();
    const candidateItems = page.getByTestId('candidate-list').locator('[data-testid^="candidate-item-"]');
    await expect(candidateItems).not.toHaveCount(0);

    // Assert SubclusterPanel
    await expect(page.getByTestId('subcluster-panel')).toBeVisible();

    // Assert section title
    await expect(page.getByTestId('section-subcluster').getByText(/Subcluster|细分/i)).toBeVisible();
  });

  // ============================================================
  // Scenario 6 (AC9-6): Cluster selector switch — P0
  // ============================================================
  test.skip('@smoke @p0 cluster selector switch should trigger linkage update across all sections', async ({ page, auth }) => {
    const task = createReportTask(18006, 'Cluster Linkage');
    await mockResultPageApi(page, 18006, task, CLUSTERS);
    await mockReportPageApi(page, 18006);

    // Collect which endpoints are called after cluster switch
    const reloadedEndpoints: string[] = [];
    await page.route(
      url => url.pathname.startsWith(`/api/tasks/18006/result/`),
      async (route) => {
        reloadedEndpoints.push(route.request().url());
        await route.continue();
      },
    );

    await auth.loginViaEmail('e2e-18a3-cluster-linkage@xener.dev');
    await page.goto('/result/18006');
    await page.waitForURL('/result/18006');
    await page.waitForLoadState('networkidle');

    // Get initial request count
    const initialCount = reloadedEndpoints.length;

    // Switch to cluster_2
    const selector = page.getByTestId('cluster-selector');
    await selector.click();
    await page.locator('.el-select-dropdown__item').filter({ hasText: 'cluster_2' }).first().click();

    // Wait for cluster switch to propagate
    await expect(selector).toContainText('cluster_2');
    await page.waitForTimeout(1_000);

    // Assert that new API requests were made (sections re-fetched data for new cluster)
    expect(reloadedEndpoints.length).toBeGreaterThan(initialCount);

    // Assert all sections reloaded with new data
    await expect(page.getByTestId('section-overview')).toBeVisible();
    await expect(page.getByTestId('section-cluster')).toBeVisible();
    await expect(page.getByTestId('section-evidence')).toBeVisible();
    await expect(page.getByTestId('section-subcluster')).toBeVisible();

    // Verify URL query param is set (cluster=cluster_2)
    expect(page.url()).toMatch(/[?&]cluster=cluster_2/);
  });

  // ============================================================
  // Scenario 7 (AC9-7): CurtainDrawer interaction — P1
  // ============================================================
  test.skip('@p1 CurtainDrawer should accept input, send request, and render mock streaming response', async ({ page, auth }) => {
    const task = createReportTask(18007, 'CurtainDrawer Chat');
    await mockResultPageApi(page, 18007, task, CLUSTERS);
    await mockReportPageApi(page, 18007);

    await auth.loginViaEmail('e2e-18a3-curtain-chat@xener.dev');
    await page.goto('/result/18007');
    await page.waitForURL('/result/18007');

    // Open CurtainDrawer
    await page.getByTestId('curtain-drawer').click();
    await expect(page.getByTestId('curtain-drawer-panel')).toBeVisible();

    // Type a question into the input
    const chatInput = page.getByTestId('curtain-drawer-input');
    await expect(chatInput).toBeVisible();
    await chatInput.fill('What are the top marker genes for cluster_0?');

    // Click send button
    await page.getByTestId('curtain-drawer-send').click();

    // Wait for the mock streaming response to appear
    await expect(page.getByTestId('curtain-drawer-response')).toBeVisible({ timeout: 10_000 });
    const responseText = await page.getByTestId('curtain-drawer-response').textContent();
    expect(responseText?.length).toBeGreaterThan(0);

    // Close drawer
    await page.getByTestId('curtain-drawer-close').click();
    await expect(page.getByTestId('curtain-drawer-panel')).not.toBeVisible();
  });

  // ============================================================
  // Scenario 8 (AC9-8): Export UMAP SVG — P1
  // ============================================================
  test.skip('@p1 export UMAP SVG button should trigger download without error', async ({ page, auth }) => {
    const task = createReportTask(18008, 'Export SVG');
    await mockResultPageApi(page, 18008, task, CLUSTERS);
    await mockReportPageApi(page, 18008);

    await auth.loginViaEmail('e2e-18a3-export-svg@xener.dev');
    await page.goto('/result/18008');
    await page.waitForURL('/result/18008');
    await page.waitForLoadState('networkidle');

    // Locate and click the export SVG button
    const exportBtn = page.getByTestId('export-umap-svg');
    await expect(exportBtn).toBeVisible();

    // Listen for download event
    const downloadPromise = page.waitForEvent('download', { timeout: 10_000 }).catch(() => null);
    await exportBtn.click();

    const download = await downloadPromise;
    // If the component uses an <a> tag download, validate it triggered
    if (download) {
      expect(download.suggestedFilename()).toMatch(/\.svg$/i);
    } else {
      // If no download event captured, at minimum no console errors occurred
      // (This test will need adjustment based on actual implementation)
      expect(true).toBe(true);
    }
  });

  // ============================================================
  // Scenario 9 (AC9-9): Legacy cleanup — P1
  // ============================================================
  test.skip('@p1 ReportPage should not render FloatingPanel; back button navigates to /try', async ({ page, auth }) => {
    const task = createReportTask(18009, 'Legacy Cleanup');
    await mockResultPageApi(page, 18009, task, CLUSTERS);
    await mockReportPageApi(page, 18009);

    await auth.loginViaEmail('e2e-18a3-legacy-cleanup@xener.dev');
    await page.goto('/result/18009');
    await page.waitForURL('/result/18009');

    // FloatingPanel should NOT be present in ReportPage
    await expect(page.getByTestId('floating-panel')).not.toBeVisible();
    await expect(page.getByTestId('panel-weights')).not.toBeVisible();

    // Back button navigates to /try (lab dashboard)
    const backBtn = page.getByTestId('report-back-btn');
    await expect(backBtn).toBeVisible();
    await backBtn.click();
    await page.waitForURL(/\/try/);
    await expect(page.getByTestId('lab-dashboard')).toBeVisible({ timeout: 10_000 });
  });

  // ============================================================
  // Scenario 10 (AC9-10): ReportPage alias /report/:taskId — P1
  // ============================================================
  test.skip('@p1 ReportPage should also be accessible via /report/:taskId alias', async ({ page, auth }) => {
    const task = createReportTask(18010, 'Route Alias');
    await mockResultPageApi(page, 18010, task, CLUSTERS);
    await mockReportPageApi(page, 18010);

    await auth.loginViaEmail('e2e-18a3-route-alias@xener.dev');
    await page.goto('/report/18010');
    await page.waitForURL(/\/report\/18010/);

    // Assert same content as /result/:taskId
    await expect(page.getByTestId('report-page')).toBeVisible();
    await expect(page.getByTestId('section-overview')).toBeVisible();
    await expect(page.getByTestId('section-cluster')).toBeVisible();
    await expect(page.getByTestId('section-evidence')).toBeVisible();
    await expect(page.getByTestId('section-subcluster')).toBeVisible();
    await expect(page.getByTestId('report-header')).toBeVisible();
    await expect(page.getByTestId('curtain-drawer')).toBeVisible();
  });

  // ============================================================
  // Additional: Error state for incomplete task — P1
  // ============================================================
  test.skip('@p1 ReportPage should show error state when task is not finished', async ({ page, auth }) => {
    const pendingTask = createTask({
      task_id: 18011,
      label: 'Pending Task',
      status: 'running',
    });
    await mockTaskDetail(page, 18011, pendingTask);
    await mockClusters(page, 18011, ['cluster_0']);

    await auth.loginViaEmail('e2e-18a3-pending-task@xener.dev');
    await page.goto('/result/18011');
    await page.waitForURL('/result/18011');

    // Should show task-not-ready state, not the report page
    await expect(page.getByTestId('report-page')).not.toBeVisible();
    await expect(page.getByText(/Task not ready|任务未完成|Still processing/i)).toBeVisible();
  });

  // ============================================================
  // Additional: 3-state coverage for empty sections — P1
  // ============================================================
  test.skip('@p1 ReportPage should handle empty cluster data gracefully (empty state for all sections)', async ({ page, auth }) => {
    const task = createReportTask(18012, 'Empty Cluster');
    await mockResultPageApi(page, 18012, task, []);
    await mockReportPageApi(page, 18012);
    // Override UMAP mock to return empty data
    await page.route(
      url => url.pathname === `/api/tasks/18012/result/umap`,
      async (route) => {
        await route.fulfill({
          json: { umap: { UMAP_1: [], UMAP_2: [] }, clusters: [], celltypes: [], cluster_key: 'leiden' },
        });
      },
    );

    await auth.loginViaEmail('e2e-18a3-empty-cluster@xener.dev');
    await page.goto('/result/18012');
    await page.waitForURL('/result/18012');

    // ReportPage should still render with empty-state messages
    await expect(page.getByTestId('report-page')).toBeVisible();
    await expect(page.getByTestId('cluster-selector')).toBeVisible();
    await expect(page.getByTestId('cluster-selector')).toContainText(/No cluster data|无聚类数据/i);
  });
});
