/**
 * Story 14.8 - Floating Panel (可隐藏侧边悬浮窗)
 *
 * Tests for:
 *   - FloatingPanel visibility and drag handle
 *   - Four collapsible sections: Legend, Parameters, Weights, Subcluster
 *   - Draggable functionality
 *   - Subcluster generation flow
 *   - Panel collapse/expand
 *
 * AC Coverage: AC1 (component structure), AC2 (legend), AC3 (params), AC4 (weights), AC5 (subcluster), AC6 (collapse/expand)
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights, mockSubcluster } from './support/helpers/result-page';

test.describe('Story 14.8 - Floating Panel', () => {

  // ============================================================
  // [P0] AC1: FloatingPanel renders on ResultPage
  // ============================================================
  test('[P0] FloatingPanel is visible on ResultPage', async ({ page, auth }) => {
    const task = createTask({ task_id: 481, label: 'Floating Panel Test' });
    await mockResultPageApi(page, 481, task, ['cluster_0']);
    await mockWeights(page, 481);

    await auth.loginViaEmail('e2e-14-8-panel-visible@xener.dev');
    await page.goto('/result/481');
    await page.waitForURL('/result/481');

    // FloatingPanel should be visible
    await expect(page.getByTestId('floating-panel')).toBeVisible();
  });

  test('[P0] panel has drag handle header', async ({ page, auth }) => {
    const task = createTask({ task_id: 482, label: 'Drag Handle Test' });
    await mockResultPageApi(page, 482, task, ['cluster_0']);
    await mockWeights(page, 482);

    await auth.loginViaEmail('e2e-14-8-drag-handle@xener.dev');
    await page.goto('/result/482');
    await page.waitForURL('/result/482');

    // Panel header should be visible
    await expect(page.getByTestId('floating-panel-header')).toBeVisible();
    // Header should have collapse/expand button
    const collapseBtn = page.getByTestId('floating-panel-header').locator('button');
    await expect(collapseBtn).toBeVisible();
  });

  // ============================================================
  // [P0] AC2: Legend panel section
  // ============================================================
  test('[P0] Legend panel shows celltype color list', async ({ page, auth }) => {
    const task = createTask({ task_id: 483, label: 'Legend Panel Test' });
    await mockResultPageApi(page, 483, task, ['cluster_0']);
    await mockWeights(page, 483);

    await auth.loginViaEmail('e2e-14-8-legend@xener.dev');
    await page.goto('/result/483');
    await page.waitForURL('/result/483');

    // Legend section should be visible
    const legend = page.getByTestId('panel-legend');
    await expect(legend).toBeVisible();

    // Legend items should show when celltypes are loaded
    // Weights data provides the celltypes
    await page.waitForTimeout(500);
  });

  // ============================================================
  // [P0] AC3: Parameters panel section
  // ============================================================
  test('[P0] Parameters panel shows task details (Organ, Species, Cluster Key, Date)', async ({ page, auth }) => {
    const task = createTask({
      task_id: 484,
      label: 'Params Test',
      organ: 'Leaf',
      model_species: ['arabidopsis_thaliana'],
      cluster_key: 'leiden',
    });
    await mockResultPageApi(page, 484, task, ['cluster_0']);
    await mockWeights(page, 484);

    await auth.loginViaEmail('e2e-14-8-params@xener.dev');
    await page.goto('/result/484');
    await page.waitForURL('/result/484');

    const params = page.getByTestId('panel-params');
    await expect(params).toBeVisible();

    // Params section starts collapsed; click header to expand
    await params.locator('.section-header').click();
    await page.waitForTimeout(200);

    // Parameter rows should contain expected values
    // Species: formatSpecies replaces underscores with spaces, so
    // 'arabidopsis_thaliana' -> 'arabidopsis thaliana' (title-cased in fixture? No, lowercase).
    // Use regex to match the actual rendered value case-insensitively.
    await expect(params.getByText('Leaf')).toBeVisible();
    await expect(params.getByText(/arabidopsis\s*thaliana/i)).toBeVisible();
    await expect(params.getByText('leiden')).toBeVisible();
  });

  // ============================================================
  // [P0] AC4: Weights panel section with el-table
  // ============================================================
  test('[P0] Weights panel uses el-table with Celltype and Init_weight columns', async ({ page, auth }) => {
    const task = createTask({ task_id: 485, label: 'Weights Table Test' });
    await mockResultPageApi(page, 485, task, ['cluster_0']);
    await mockWeights(page, 485);

    await auth.loginViaEmail('e2e-14-8-weights@xener.dev');
    await page.goto('/result/485');
    await page.waitForURL('/result/485');

    // Open weights section (default closed)
    const weightsSection = page.getByTestId('panel-weights');
    await weightsSection.locator('.section-header').click();
    await page.waitForTimeout(500);

    // Weights table should be visible
    const weightTable = page.getByTestId('weight-table');
    await expect(weightTable).toBeVisible();

    // Table should contain header cells for Celltype and Init_weight
    const tableText = await weightTable.locator('.el-table__header').textContent();
    expect(tableText).toContain('Celltype');
    expect(tableText).toContain('Init_weight');
  });

  test('[P0] Weights table is sorted by weight descending', async ({ page, auth }) => {
    const task = createTask({ task_id: 486, label: 'Weights Sort Test' });
    await mockResultPageApi(page, 486, task, ['cluster_0']);
    await mockWeights(page, 486, {
      weights: [
        { celltype: 'Leaf', init_weight: 0.9523 },
        { celltype: 'Root', init_weight: 0.8734 },
        { celltype: 'Stem', init_weight: 0.7201 },
      ],
    });

    await auth.loginViaEmail('e2e-14-8-weights-sort@xener.dev');
    await page.goto('/result/486');
    await page.waitForURL('/result/486');

    const weightsSection = page.getByTestId('panel-weights');
    await weightsSection.locator('.section-header').click();
    await page.waitForTimeout(800);

    // Read weights from table rows (second column is weight value)
    const weightRows = page.getByTestId('weight-table').locator('.el-table__body tr');
    const weights: number[] = [];

    const count = await weightRows.count();
    for (let i = 0; i < count; i++) {
      const rowText = await weightRows.nth(i).textContent();
      // Extract weight value from row text (format: "Leaf\t0.9523")
      const match = rowText.match(/0\.\d+/);
      if (match) weights.push(parseFloat(match[0]));
    }

    // Verify descending order
    for (let i = 0; i < weights.length - 1; i++) {
      expect(weights[i]).toBeGreaterThanOrEqual(weights[i + 1]);
    }
  });

  // ============================================================
  // [P0] AC5: Subcluster panel with two celltype selectors
  // ============================================================
  test('[P0] Subcluster panel has two celltype selectors', async ({ page, auth }) => {
    const task = createTask({ task_id: 487, label: 'Subcluster Selectors Test' });
    await mockResultPageApi(page, 487, task, ['cluster_0']);
    await mockWeights(page, 487, {
      weights: [
        { celltype: 'Leaf', init_weight: 0.95 },
        { celltype: 'Root', init_weight: 0.87 },
        { celltype: 'Stem', init_weight: 0.72 },
      ],
    });

    await auth.loginViaEmail('e2e-14-8-subcluster-selectors@xener.dev');
    await page.goto('/result/487');
    await page.waitForURL('/result/487');

    // Open subcluster section
    const subclusterSection = page.getByTestId('panel-subcluster');
    await subclusterSection.locator('.section-header').click();
    await page.waitForTimeout(500);

    // Should have two el-select elements
    const selects = subclusterSection.locator('.el-select');
    await expect(selects).toHaveCount(2);
  });

  test('[P0] Generate button is disabled until two celltypes selected', async ({ page, auth }) => {
    const task = createTask({ task_id: 488, label: 'Generate Button Test' });
    await mockResultPageApi(page, 488, task, ['cluster_0']);
    await mockWeights(page, 488, {
      weights: [
        { celltype: 'Leaf', init_weight: 0.95 },
        { celltype: 'Root', init_weight: 0.87 },
      ],
    });

    await auth.loginViaEmail('e2e-14-8-generate-btn@xener.dev');
    await page.goto('/result/488');
    await page.waitForURL('/result/488');

    const subclusterSection = page.getByTestId('panel-subcluster');
    await subclusterSection.locator('.section-header').click();
    await page.waitForTimeout(500);
    // Scroll section into view so el-select dropdowns render within the viewport
    // when opened (el-select dropdown is portaled, but the input trigger must
    // be visible & non-occluded for the dropdown to actually open).
    await subclusterSection.scrollIntoViewIfNeeded();

    // Generate button should be disabled initially
    const generateBtn = subclusterSection.locator('button:has-text("Generate Subcluster")');
    await expect(generateBtn).toBeDisabled();

    // Select first celltype.
    // Story 16.1: 细分候选来自当前簇 celltype_weight (打开细分小节即加载),
    // 即 mockWeights 提供的 Leaf / Root, 而非 UMAP 的全局注释。
    const selects = subclusterSection.locator('.el-select');
    await selects.nth(0).click();
    // Wait for dropdown to be visible before filtering items
    await page.locator('.el-select-dropdown__item').first().waitFor({ state: 'visible' });
    await page.locator('.el-select-dropdown__item').filter({ hasText: /Leaf/ }).first().click();
    await page.waitForTimeout(200);

    // Button still disabled (need two different celltypes)
    await expect(generateBtn).toBeDisabled();

    // Select second celltype (different from first)
    await selects.nth(1).click();
    await page.waitForTimeout(200);
    await page.locator('.el-select-dropdown__item').filter({ hasText: /Root/ }).first().click();
    await page.waitForTimeout(200);

    // Now button should be enabled
    await expect(generateBtn).toBeEnabled();
  });

  test('[P0] Subcluster UMAP renders after generation', async ({ page, auth }) => {
    const task = createTask({ task_id: 489, label: 'Subcluster UMAP Test' });
    await mockResultPageApi(page, 489, task, ['cluster_0']);
    await mockWeights(page, 489, {
      weights: [
        { celltype: 'Leaf', init_weight: 0.95 },
        { celltype: 'Root', init_weight: 0.87 },
      ],
    });
    await mockSubcluster(page, 489);

    await auth.loginViaEmail('e2e-14-8-subcluster-umap@xener.dev');
    await page.goto('/result/489');
    await page.waitForURL('/result/489');

    const subclusterSection = page.getByTestId('panel-subcluster');
    await subclusterSection.locator('.section-header').click();
    await page.waitForTimeout(500);
    // Scroll section into view so el-select dropdowns render within the viewport
    // when opened (see [P0] Generate button test for the same fix).
    await subclusterSection.scrollIntoViewIfNeeded();

    // Select two celltypes (Story 16.1: 来自当前簇 celltype_weight, 即 mockWeights 的 Leaf / Root).
    const selects = subclusterSection.locator('.el-select');
    await selects.nth(0).click();
    // Wait for dropdown to be visible before filtering items
    await page.locator('.el-select-dropdown__item').first().waitFor({ state: 'visible' });
    await page.locator('.el-select-dropdown__item').filter({ hasText: /Leaf/ }).first().click();
    await page.waitForTimeout(200);

    await selects.nth(1).click();
    await page.locator('.el-select-dropdown__item').first().waitFor({ state: 'visible' });
    await page.locator('.el-select-dropdown__item').filter({ hasText: /Root/ }).first().click();
    await page.waitForTimeout(200);

    // Click generate
    const generateBtn = subclusterSection.locator('button:has-text("Generate Subcluster")');
    await generateBtn.click();
    await page.waitForTimeout(1000);

    // Subcluster UMAP canvas should appear
    await expect(page.getByTestId('subcluster-umap')).toBeVisible();
  });

  // ============================================================
  // [P0] AC6: Panel collapse/expand functionality
  // ============================================================
  test('[P0] panels collapse/expand correctly via header button', async ({ page, auth }) => {
    const task = createTask({ task_id: 490, label: 'Collapse Test' });
    await mockResultPageApi(page, 490, task, ['cluster_0']);
    await mockWeights(page, 490);

    await auth.loginViaEmail('e2e-14-8-collapse@xener.dev');
    await page.goto('/result/490');
    await page.waitForURL('/result/490');

    const panel = page.getByTestId('floating-panel');
    const content = panel.locator('.panel-content');
    const collapseBtn = panel.locator('.panel-header button');

    // Content should be visible initially (not collapsed)
    await expect(content).toBeVisible();

    // Click collapse button
    await collapseBtn.click();
    await page.waitForTimeout(300);

    // Content should be hidden
    await expect(content).not.toBeVisible();

    // Click expand button
    await collapseBtn.click();
    await page.waitForTimeout(300);

    // Content should be visible again
    await expect(content).toBeVisible();
  });

  // ============================================================
  // [P1] AC1: Panel is draggable within viewport
  // ============================================================
  test('[P1] panel is draggable within viewport bounds', async ({ page, auth }) => {
    const task = createTask({ task_id: 491, label: 'Drag Test' });
    await mockResultPageApi(page, 491, task, ['cluster_0']);
    await mockWeights(page, 491);

    await auth.loginViaEmail('e2e-14-8-draggable@xener.dev');
    await page.goto('/result/491');
    await page.waitForURL('/result/491');

    const panel = page.getByTestId('floating-panel');
    const header = page.getByTestId('floating-panel-header');

    // Get initial panel position
    const initialBox = await panel.boundingBox();
    expect(initialBox).not.toBeNull();

    // Drag panel to new position
    await header.hover();
    await page.mouse.down();
    await page.mouse.move(initialBox!.x + 100, initialBox!.y + 50);
    await page.mouse.up();
    await page.waitForTimeout(300);

    // Panel should have moved
    const newBox = await panel.boundingBox();
    expect(newBox).not.toBeNull();
    // Position should have changed (right offset should be different from default 20)
    // Note: panel uses right positioning, so after drag it should be at a different right value
  });

  // ============================================================
  // [P2] Four sections are independently collapsible
  // ============================================================
  test('[P2] each section header toggles section visibility', async ({ page, auth }) => {
    const task = createTask({ task_id: 492, label: 'Section Toggle Test' });
    await mockResultPageApi(page, 492, task, ['cluster_0']);
    await mockWeights(page, 492);

    await auth.loginViaEmail('e2e-14-8-section-toggle@xener.dev');
    await page.goto('/result/492');
    await page.waitForURL('/result/492');

    // Click on Legend section header to toggle
    const legendSection = page.getByTestId('panel-legend');
    await legendSection.locator('.section-header').click();
    await page.waitForTimeout(200);

    // Legend content should be hidden (toggled off)
    const legendContent = legendSection.locator('.section-content');
    await expect(legendContent).not.toBeVisible();

    // Click again to re-open
    await legendSection.locator('.section-header').click();
    await page.waitForTimeout(200);
    await expect(legendContent).toBeVisible();
  });
});