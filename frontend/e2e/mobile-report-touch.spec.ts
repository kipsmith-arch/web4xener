/**
 * Story 24.B2 — Report domain mobile touch (AC4).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts. All network
 * calls are mocked with page.route — no backend needed.
 *
 * Covers:
 *   AC1 — EvidenceTable node tap → tooltip; blank tap hides; highlight kept
 *   AC2 — WeightTable row tap → weight-row-active highlight
 *   AC3 — CurtainDrawer narrow-strip tap → fullscreen; close btn collapses
 */
import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights } from './support/helpers/result-page';
import { assertViewportIsMobile } from './support/helpers/mobile';

const TOOLTIP = '.node-display-tooltip';

test.describe('Story 24.B2 — Report domain mobile touch', () => {
  // ================================================================
  // AC1 — EvidenceTable tap tooltip
  // ================================================================
  test('EvidenceTable node tap shows tooltip; blank tap hides it', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 2421, label: 'Story 24.B2 evidence touch' });
    await mockResultPageApi(page, 2421, task, ['cluster_0']);
    await mockWeights(page, 2421);

    await page.goto('/result/2421');
    await page.waitForURL('/result/2421');

    // Mobile accordion (spec-mobile-report-accordion): the evidence section is
    // collapsed by default — expand it before interacting.
    await page.getByTestId('report-accordion-header-evidence').click();
    await expect(page.getByTestId('section-evidence')).toBeVisible({ timeout: 15000 });

    // A gene node from createGeneGraphXml (gene:AT1G01010 → homolo → Leaf).
    // The <g> carries the testid; tap the circle inside it so the touch lands
    // exactly on the node.
    const geneNode = page.locator('[data-testid="gene-node-gene:AT1G01010"] circle');
    await expect(geneNode).toBeVisible({ timeout: 10000 });

    await geneNode.tap();
    await expect(page.locator(TOOLTIP)).toHaveCSS('visibility', 'visible', { timeout: 5000 });

    // AC1: the tap's synthetic click must still drive the local highlight
    // (render rebuilds to only the highlighted gene→homolo→celltype path).
    // The second path's nodes disappear while the tapped node stays visible.
    await expect(page.getByTestId('gene-node-gene:AT1G01020')).toBeHidden({ timeout: 5000 });
    await expect(page.getByTestId('homolo-node-homolo:Os01g01020')).toBeHidden();
    await expect(geneNode).toBeVisible();

    // Tap blank SVG area (top-left corner, below the header, above any node) → hide.
    const svg = page.locator('.evidence-svg').first();
    await expect(svg).toBeVisible();
    await svg.tap({ position: { x: 10, y: 10 } });
    await expect(page.locator(TOOLTIP)).toHaveCSS('visibility', 'hidden', { timeout: 5000 });
  });

  // ================================================================
  // AC2 — WeightTable row tap highlight
  // ================================================================
  test('WeightTable row tap activates the tapped celltype row', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 2422, label: 'Story 24.B2 weight touch' });
    await mockResultPageApi(page, 2422, task, ['cluster_0']);
    await mockWeights(page, 2422);

    await page.goto('/result/2422');
    await page.waitForURL('/result/2422');

    // Mobile accordion (spec-mobile-report-accordion): the cluster section is
    // collapsed by default — expand it before interacting.
    await page.getByTestId('report-accordion-header-cluster').click();
    await expect(page.getByTestId('section-cluster')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('weight-table')).toBeVisible();

    // mockWeights default: Leaf (0.95) > Root (0.87) > Stem (0.72) → Leaf is
    // the default-activated first row.
    const leafRow = page.locator('tr:has([data-testid="celltype-name-Leaf"])');
    await expect(leafRow).toHaveClass(/weight-row-active/, { timeout: 10000 });

    // Tap the Root row → Root becomes the active row.
    const rootRow = page.locator('tr:has([data-testid="celltype-name-Root"])');
    await rootRow.tap();
    await expect(rootRow).toHaveClass(/weight-row-active/, { timeout: 5000 });
    await expect(leafRow).not.toHaveClass(/weight-row-active/);
  });

  // ================================================================
  // AC3 — CurtainDrawer fullscreen open / close
  // ================================================================
  test('CurtainDrawer strip tap opens fullscreen; close button collapses', async ({ page }) => {
    await assertViewportIsMobile(page);

    const task = createTask({ task_id: 2423, label: 'Story 24.B2 drawer touch' });
    await mockResultPageApi(page, 2423, task, ['cluster_0']);
    await mockWeights(page, 2423);

    await page.goto('/result/2423');
    await page.waitForURL('/result/2423');

    await expect(page.getByTestId('report-page')).toBeVisible({ timeout: 15000 });

    // Closed → the right-edge strip is a visible tap target.
    const edge = page.locator('.curtain-edge-zone');
    await expect(edge).toBeVisible();

    await edge.tap();
    const drawer = page.getByTestId('curtain-drawer');
    await expect(drawer).toBeVisible({ timeout: 5000 });

    // Fullscreen: drawer width ≈ viewport width.
    const vp = page.viewportSize();
    expect(vp).not.toBeNull();
    const box = await drawer.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs(box!.width - vp!.width)).toBeLessThanOrEqual(2);

    // Close button collapses back to the strip.
    const closeBtn = page.getByTestId('curtain-close-btn');
    await expect(closeBtn).toBeVisible();
    await closeBtn.tap();
    await expect(drawer).toBeHidden();
    await expect(edge).toBeVisible();
  });
});
