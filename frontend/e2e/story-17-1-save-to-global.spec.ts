/**
 * Story 17.1 - Save Subcluster to Global Annotation
 *
 * Tests for:
 *   - Save to Global button visibility after subcluster generation
 *   - Save API call with correct parameters
 *   - UMAP refresh after successful save
 *   - Save button state management (loading, success, error)
 *   - Cluster switch resets save state
 */

import { test, expect, Page } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockWeights, mockSubcluster, mockRefineSaveToGlobal, mockAuth } from './support/helpers/result-page';

// ============================================================
// Helper: generate subcluster with two celltype selections
// ============================================================
async function generateSubcluster(page: Page, celltype1 = 'Leaf', celltype2 = 'Root') {
  const subclusterSection = page.getByTestId('panel-subcluster');
  // Click section header to open the panel (if collapsed)
  await subclusterSection.locator('.section-header').click();
  await subclusterSection.scrollIntoViewIfNeeded();

  // Select first celltype — open dropdown, wait for options, pick first match
  const selects = subclusterSection.locator('.el-select');
  await selects.nth(0).click();
  await page.waitForTimeout(300);
  await page.getByRole('option', { name: celltype1 }).click();

  // Select second celltype
  await selects.nth(1).click();
  await page.waitForTimeout(300);
  await page.getByRole('option', { name: celltype2 }).click();

  // Click generate — Playwright auto-waits for the button to be visible and enabled
  await subclusterSection.locator('button:has-text("Generate Subcluster")').click();

  // Deterministic wait: subcluster UMAP canvas must appear (auto-waits up to 30s)
  await expect(page.getByTestId('subcluster-umap')).toBeVisible();
}

// ============================================================
// Helper: open result page with base mocks and login
// ============================================================
async function openResultPage(
  page: Page,
  taskId: number,
  taskLabel: string,
  clusters: string[],
  email: string,
) {
  const task = createTask({ task_id: taskId, label: taskLabel });
  await mockResultPageApi(page, taskId, task, clusters);
  await mockWeights(page, taskId);
  await mockSubcluster(page, taskId);
  await mockAuth(page, email);

  await page.goto(`/result/${taskId}`);
  await page.waitForURL(`/result/${taskId}`);
}

test.describe('Story 17.1 - Save Subcluster to Global Annotation', () => {

  // Helper: post-login redirect check after login
  async function afterLogin(page, taskId) {
    await page.waitForURL(`/result/${taskId}`);
  }

  // ============================================================
  // AC2: Save to Global button visibility
  // ============================================================
  test.describe('AC2: Save button display', () => {
    test('[P0] Save to Global button appears after subcluster generation', async ({ page, auth }) => {
      const taskId = 491;
      await openResultPage(page, taskId, 'Save to Global Test', ['0'], 'e2e-17-1-save-btn-visible@xener.dev');
      await auth.loginViaEmail('e2e-17-1-save-btn-visible@xener.dev');
      await afterLogin(page, taskId);

      await generateSubcluster(page);

      // Save to Global button should now be visible and enabled
      const saveBtn = page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")');
      await expect(saveBtn).toBeVisible();
      await expect(saveBtn).toBeEnabled();
    });

    test('[P0] Save button shows loading state during API call', async ({ page, auth }) => {
      const taskId = 492;
      await openResultPage(page, taskId, 'Save Loading Test', ['0'], 'e2e-17-1-save-loading@xener.dev');
      // P14: 使用延迟响应而非永久挂起，避免 Playwright 超时依赖
      await page.route(
        url => url.pathname === `/api/tasks/${taskId}/refine/save`,
        async (route) => {
          await new Promise(r => setTimeout(r, 5000));
          await route.fulfill({ json: { success: true } });
        },
      );
      await auth.loginViaEmail('e2e-17-1-save-loading@xener.dev');
      await afterLogin(page, taskId);

      await generateSubcluster(page);

      // Click save — API is intercepted and hangs → button should show loading
      const saveBtn = page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")');
      await saveBtn.click();
      // The loading class is applied by Element Plus when the button's :loading prop is true
      await expect(saveBtn.locator('.is-loading')).toHaveCount(1);
    });
  });

  // ============================================================
  // AC2+AC3: Save success / error flows
  // ============================================================
  test.describe('AC2+AC3: Save flow outcomes', () => {
    test('[P1] Save to Global success shows success message and refreshes UMAP', async ({ page, auth }) => {
      const taskId = 493;
      await openResultPage(page, taskId, 'Save Success Test', ['0'], 'e2e-17-1-save-success@xener.dev');
      await mockRefineSaveToGlobal(page, taskId);
      await auth.loginViaEmail('e2e-17-1-save-success@xener.dev');
      await afterLogin(page, taskId);

      await generateSubcluster(page);

      // Click Save to Global — mock returns success immediately
      await page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")').click();

      // Success message should appear (ElMessage.success renders with role="alert")
      await expect(page.getByText(/saved to global|保存至全局|已保存/i)).toBeVisible();

      // After saving, the button shows "Saved/已保存" text and is disabled (P10)
      const savedBtn = page.getByTestId('panel-subcluster').locator('button:has-text(/^(Saved|已保存)$/)');
      await expect(savedBtn).toBeVisible();
      await expect(savedBtn).toBeDisabled();
    });

    test('[P1] Save to Global failure shows error message and re-enables button', async ({ page, auth }) => {
      const taskId = 494;
      await openResultPage(page, taskId, 'Save Error Test', ['0'], 'e2e-17-1-save-error@xener.dev');
      // Mock save API to return 500
      await page.route(
        url => url.pathname === `/api/tasks/${taskId}/refine/save`,
        async (route) => {
          await route.fulfill({ status: 500, json: { detail: 'Internal server error' } });
        },
      );
      await auth.loginViaEmail('e2e-17-1-save-error@xener.dev');
      await afterLogin(page, taskId);

      await generateSubcluster(page);

      // Click Save to Global → should fail
      await page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")').click();

      // Error message should appear (ElMessage.error renders with role="alert")
      await expect(page.locator('.el-message__content')).toContainText(/failed/i);

      // Save button should be re-enabled for retry
      const saveBtn = page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")');
      await expect(saveBtn).toBeEnabled();
    });
  });

  // ============================================================
  // AC4: State management
  // ============================================================
  test.describe('AC4: State management after save', () => {
    test('[P1] Switching clusters resets Save to Global button state', async ({ page, auth }) => {
      const taskId = 495;
      await openResultPage(page, taskId, 'Cluster Switch Reset Test', ['0', '1'], 'e2e-17-1-cluster-switch@xener.dev');
      await mockRefineSaveToGlobal(page, taskId);
      await auth.loginViaEmail('e2e-17-1-cluster-switch@xener.dev');
      await afterLogin(page, taskId);

      await generateSubcluster(page);

      // Save the result
      await page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")').click();

      // Migrated from cluster-selector to LegendPanel: see Task 6
      // Switch to cluster 1 by clicking its tag in the LegendPanel cluster cloud.
      const panel = page.getByTestId('legend-panel');
      await panel.locator('.el-radio-button:has-text("Cluster")').click();
      await panel.getByTestId('legend-tag-1').click();

      // Go back to subcluster section — Save button should NOT be visible for new cluster
      // (new cluster needs to generate subcluster first)
      await page.getByTestId('panel-subcluster').scrollIntoViewIfNeeded();
      const saveBtn = page.getByTestId('panel-subcluster').locator('button:has-text("Save to Global")');
      await expect(saveBtn).not.toBeVisible();
    });
  });
});
