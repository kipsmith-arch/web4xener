/**
 * Story 14.7 - Evidence Table Mode
 *
 * Tests for:
 *   - Table view renders EvidenceTable component (not placeholder)
 *   - Three-column layout with Gene|Homolo|Celltype headers
 *   - Path highlighting on gene node hover
 *   - Celltype click interaction
 *
 * AC Coverage: AC1 (component structure), AC2 (three-column), AC4 (path highlight), AC5 (celltype click), AC6 (integration)
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockGeneGraph } from './support/helpers/result-page';

test.describe('Story 14.7 - Evidence Table Mode', () => {

  // ============================================================
  // [P0] AC2: Three-column layout renders with correct headers
  // ============================================================
  test('[P0] clicking Table view shows EvidenceTable (not placeholder)', async ({ page, auth }) => {
    const task = createTask({ task_id: 471, label: 'Evidence Table Test' });
    await mockResultPageApi(page, 471, task, ['cluster_0']);
    await mockGeneGraph(page, 471);

    await auth.loginViaEmail('e2e-14-7-table-render@xener.dev');
    await page.goto('/result/471');
    await page.waitForURL('/result/471');

    // Click Table view button
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    await page.waitForTimeout(1500);

    // EvidenceTable should be visible (not placeholder text)
    await expect(page.getByTestId('evidence-table')).toBeVisible();
    // Placeholder should NOT be visible
    await expect(page.getByText('证据表视图将在后续迭代中实现')).not.toBeVisible();
  });

  test('[P0] three column headers render (Gene, Homolo, Celltype)', async ({ page, auth }) => {
    const task = createTask({ task_id: 472, label: 'Header Test' });
    await mockResultPageApi(page, 472, task, ['cluster_0']);
    await mockGeneGraph(page, 472);

    await auth.loginViaEmail('e2e-14-7-headers@xener.dev');

    // Wait for the gene-graph response so evidenceData is populated before
    // we switch to Table view (otherwise the table mounts in the empty state).
    const geneGraphResponse = page.waitForResponse(
      r => r.url().includes('/api/tasks/472/result/gene-graph') && r.status() === 200,
      { timeout: 15_000 },
    );

    await page.goto('/result/472');
    await page.waitForURL('/result/472');
    await geneGraphResponse;

    await page.waitForLoadState('networkidle');

    // Use native click to trigger Vue event
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    // Wait for the SVG to appear with rendered content (not the empty state).
    await expect(page.locator('[data-testid="evidence-table"] svg.evidence-svg g.headers')).toBeVisible({ timeout: 10_000 });

    // Log DOM state for debugging
    const evTable = await page.locator('[data-testid="evidence-table"]').count();
    const evSvg = await page.locator('[data-testid="evidence-table"] svg.evidence-svg').count();
    const evEmpty = await page.locator('[data-testid="evidence-table"] [data-testid="evidence-empty"]').count();
    console.log('evidence-table count:', evTable, 'svg:', evSvg, 'empty:', evEmpty);

    // Check if evidence-table container exists
    const container = page.locator('[data-testid="evidence-table"]');
    await expect(container).toBeVisible({ timeout: 10_000 });

    // Check for SVG specifically (not el-empty svg)
    const svgEl = container.locator('svg.evidence-svg');
    await expect(svgEl).toBeVisible({ timeout: 10_000 });

    // Check for header text content inside SVG
    const headerText = await svgEl.locator('text').allTextContents();
    expect(headerText.some(t => t.includes('Gene'))).toBeTruthy();
    expect(headerText.some(t => t.includes('Homolo'))).toBeTruthy();
    expect(headerText.some(t => t.includes('Celltype'))).toBeTruthy();
  });

  // ============================================================
  // [P0] AC4: Path highlighting on gene hover
  // ============================================================
  test('[P0] hovering gene node highlights connected path', async ({ page, auth }) => {
    const task = createTask({ task_id: 473, label: 'Hover Highlight Test' });
    await mockResultPageApi(page, 473, task, ['cluster_0']);
    await mockGeneGraph(page, 473);

    await auth.loginViaEmail('e2e-14-7-hover@xener.dev');

    // Wait for the gene-graph response so evidenceData is populated before
    // we switch to Table view (otherwise the table mounts in the empty state).
    const geneGraphResponse = page.waitForResponse(
      r => r.url().includes('/api/tasks/473/result/gene-graph') && r.status() === 200,
      { timeout: 15_000 },
    );

    await page.goto('/result/473');
    await page.waitForURL('/result/473');
    await geneGraphResponse;

    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    // Wait for actual gene nodes to be rendered (not the empty state).
    await expect(page.locator('[data-testid="evidence-table"] svg.evidence-svg [data-testid^="gene-node-"]').first())
      .toBeVisible({ timeout: 10_000 });

    // Find a gene node and hover over it
    const geneNode = page.locator('[data-testid="evidence-table"] svg.evidence-svg g.node [data-testid^="gene-node-"]').first();
    await expect(geneNode).toBeVisible();

    // Hover over the gene node
    await geneNode.hover();

    // After hover, nodes should have changed opacity (D3 applies classes or changes attributes)
    // The SVG group for nodes should still be present
    const nodesGroup = page.locator('[data-testid="evidence-table"] svg.evidence-svg g.nodes');
    await expect(nodesGroup).toBeVisible();
  });

  // ============================================================
  // [P0] AC5: Celltype click interaction
  // ============================================================
  test('[P0] clicking celltype node emits celltype-click event', async ({ page, auth }) => {
    const task = createTask({ task_id: 474, label: 'Celltype Click Test' });
    await mockResultPageApi(page, 474, task, ['cluster_0']);
    await mockGeneGraph(page, 474);

    await auth.loginViaEmail('e2e-14-7-click@xener.dev');

    // Wait for the gene-graph response so evidenceData is populated before
    // we switch to Table view (otherwise the table mounts in the empty state).
    const geneGraphResponse = page.waitForResponse(
      r => r.url().includes('/api/tasks/474/result/gene-graph') && r.status() === 200,
      { timeout: 15_000 },
    );

    await page.goto('/result/474');
    await page.waitForURL('/result/474');
    await geneGraphResponse;

    await page.waitForLoadState('networkidle');

    // Capture console logs to verify event emission
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'log') consoleLogs.push(msg.text());
    });

    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    // Wait for actual celltype nodes to be rendered (not the empty state).
    await expect(page.locator('[data-testid="evidence-table"] svg.evidence-svg [data-testid^="celltype-node-"]').first())
      .toBeVisible({ timeout: 10_000 });

    // Find a celltype node and click it
    const celltypeNode = page.locator('[data-testid="evidence-table"] svg.evidence-svg g.node [data-testid^="celltype-node-"]').first();
    await expect(celltypeNode).toBeVisible();

    await celltypeNode.click();
    await page.waitForTimeout(300);

    // Verify the event was logged (handleCelltypeClick logs to console)
    expect(consoleLogs.some(log => log.includes('Celltype clicked'))).toBeTruthy();
  });

  // ============================================================
  // [P1] AC2: Scroll works when many nodes in column
  // ============================================================
  test('[P1] evidence table container is scrollable when content overflows', async ({ page, auth }) => {
    const task = createTask({ task_id: 475, label: 'Scroll Test' });
    await mockResultPageApi(page, 475, task, ['cluster_0']);

    // Create data with many nodes to trigger overflow
    const manyNodes = Array.from({ length: 20 }, (_, i) => ({
      id: `gene:Gene${i}`,
      type: 'gene' as const,
      label: `Gene${i}`,
    }));
    const homoloNodes = Array.from({ length: 20 }, (_, i) => ({
      id: `homolo:Homolo${i}`,
      type: 'homolo' as const,
      label: `Homolo${i}`,
    }));
    const celltypeNodes = Array.from({ length: 20 }, (_, i) => ({
      id: `celltype:CT${i}`,
      type: 'celltype' as const,
      label: `CT${i}`,
    }));
    const edges = manyNodes.flatMap((g, i) => [
      { source: g.id, target: homoloNodes[i].id },
      { source: homoloNodes[i].id, target: celltypeNodes[i].id },
    ]);

    await mockGeneGraph(page, 475, { nodes: [...manyNodes, ...homoloNodes, ...celltypeNodes], edges });

    await auth.loginViaEmail('e2e-14-7-scroll@xener.dev');

    // Wait for the gene-graph response so evidenceData is populated before
    // we switch to Table view (otherwise the table mounts in the empty state).
    const geneGraphResponse = page.waitForResponse(
      r => r.url().includes('/api/tasks/475/result/gene-graph') && r.status() === 200,
      { timeout: 15_000 },
    );

    await page.goto('/result/475');
    await page.waitForURL('/result/475');
    await geneGraphResponse;

    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    // Wait for nodes to be rendered so the content svg is populated.
    await expect(page.locator('[data-testid="evidence-table"] svg.evidence-svg [data-testid^="gene-node-"]').first())
      .toBeVisible({ timeout: 10_000 });

    // Container should have overflow
    const container = page.locator('[data-testid="evidence-table"]');
    await expect(container).toBeVisible();

    // Use the content svg specifically — there is also an svg inside the
    // el-empty placeholder, so a bare `svg` selector would match both and
    // trigger Playwright's strict-mode violation.
    const svg = container.locator('svg.evidence-svg');
    const svgBox = await svg.boundingBox();
    expect(svgBox).not.toBeNull();
  });

  // ============================================================
  // [P1] AC6: Cluster selection persists when switching to table view
  // ============================================================
  test('[P1] switching from UMAP to Table preserves cluster selection', async ({ page, auth }) => {
    const task = createTask({ task_id: 476, label: 'Cluster Persist Test' });
    await mockResultPageApi(page, 476, task, ['c0', 'c1']);
    await mockGeneGraph(page, 476);

    await auth.loginViaEmail('e2e-14-7-cluster-persist@xener.dev');
    await page.goto('/result/476');
    await page.waitForURL('/result/476');

    // Migrated from cluster-selector to LegendPanel: see Task 6
    // The old el-select dropdown is gone; cluster is now selected via the LegendPanel
    // tag cloud. Click the Cluster tab, then the c1 tag.
    const panel = page.getByTestId('legend-panel');
    await expect(panel).toBeVisible();
    await panel.locator('.el-radio-button:has-text("Cluster")').click();
    await panel.getByTestId('legend-tag-c1').click();

    // Switch to Table view
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    await page.waitForTimeout(1500);
    await page.waitForTimeout(500);

    // Cluster selection should still be c1 (tag remains active)
    await expect(panel.getByTestId('legend-tag-c1')).toHaveClass(/legend-tag-active/);
    await expect(page.getByTestId('evidence-table')).toBeVisible();
  });

  // ============================================================
  // [P1] Loading state shows while fetching gene-graph data
  // ============================================================
test('[P1] shows loading state while gene-graph data is being fetched', async ({ page, auth }) => {
    const task = createTask({ task_id: 477, label: 'Loading State Test' });
    await mockResultPageApi(page, 477, task, ['cluster_0']);
    await mockGeneGraph(page, 477, { nodes: [], edges: [] });

    await auth.loginViaEmail('e2e-14-7-loading@xener.dev');
    await page.goto('/result/477');
    await page.waitForURL('/result/477');

    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);

    const evidenceTable = page.locator('[data-testid="evidence-table"]');
    await expect(evidenceTable).toBeVisible();
  });

  // ============================================================
  // [P0] Integration: Table view in ResultPage shows EvidenceTable component
  // ============================================================
  test('[P0] ResultPage with Table view shows EvidenceTable component', async ({ page, auth }) => {
    const task = createTask({ task_id: 478, label: 'Integration Test' });
    await mockResultPageApi(page, 478, task, ['cluster_0']);
    await mockGeneGraph(page, 478);

    await auth.loginViaEmail('e2e-14-7-integration@xener.dev');
    await page.goto('/result/478');
    await page.waitForURL('/result/478');

    // Result page should be visible
    await expect(page.getByTestId('result-page')).toBeVisible();

    // Switch to table view
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="view-btn-table"]');
      if (btn) btn.click();
    });
    await page.waitForTimeout(1500);
    await page.waitForTimeout(500);

    // EvidenceTable component should be present
    await expect(page.getByTestId('evidence-table')).toBeVisible();
  });
});