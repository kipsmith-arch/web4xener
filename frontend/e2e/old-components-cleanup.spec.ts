/**
 * Story 14.9 - Old Components Cleanup
 *
 * Tests for verifying:
 *   - Old components (UmapViewer, ResultDisplayModal, TaskSubmitModal) removed
 *   - No import references to old components in App.vue
 *   - No template usage of old components
 *   - Build completes without errors
 *
 * AC Coverage: AC1 (old components deleted), AC2 (old imports cleaned), AC4 (no template references)
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi } from './support/helpers/result-page';
import * as fs from 'fs';
import * as path from 'path';

test.describe('Story 14.9 - Old Components Cleanup', () => {

  // ============================================================
  // [P0] AC1: Old component files have been deleted
  // ============================================================
  test('[P0] UmapViewer.vue does not exist in components directory', () => {
    const componentsDir = path.join(__dirname, '../src/components');
    const umapViewerPath = path.join(componentsDir, 'UmapViewer.vue');

    // Check that the file does not exist
    expect(fs.existsSync(umapViewerPath)).toBe(false);
  });

  test('[P0] ResultDisplayModal.vue does not exist in components directory', () => {
    const componentsDir = path.join(__dirname, '../src/components');
    const resultDisplayPath = path.join(componentsDir, 'ResultDisplayModal.vue');

    expect(fs.existsSync(resultDisplayPath)).toBe(false);
  });

  test('[P0] TaskSubmitModal.vue does not exist in components directory', () => {
    const componentsDir = path.join(__dirname, '../src/components');
    const taskSubmitPath = path.join(componentsDir, 'TaskSubmitModal.vue');

    expect(fs.existsSync(taskSubmitPath)).toBe(false);
  });

  // ============================================================
  // [P0] AC2: No import statements reference old components
  // ============================================================
  test('[P0] App.vue does not import UmapViewer', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('UmapViewer');
    expect(content).not.toContain("import UmapViewer");
  });

  test('[P0] App.vue does not import ResultDisplayModal', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('ResultDisplayModal');
    expect(content).not.toContain("import ResultDisplayModal");
  });

  test('[P0] App.vue does not import TaskSubmitModal', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('TaskSubmitModal');
    expect(content).not.toContain("import TaskSubmitModal");
  });

  // ============================================================
  // [P0] AC4: No template references to old components
  // ============================================================
  test('[P0] App.vue template does not contain <UmapViewer> tag', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('<UmapViewer');
    expect(content).not.toContain('</UmapViewer>');
  });

  test('[P0] App.vue template does not contain <ResultDisplayModal> tag', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('<ResultDisplayModal');
    expect(content).not.toContain('</ResultDisplayModal>');
  });

  test('[P0] App.vue template does not contain <TaskSubmitModal> tag', () => {
    const appVuePath = path.join(__dirname, '../src/App.vue');
    const content = fs.readFileSync(appVuePath, 'utf-8');

    expect(content).not.toContain('<TaskSubmitModal');
    expect(content).not.toContain('</TaskSubmitModal>');
  });

  // ============================================================
  // [P1] Build verification: frontend builds without errors
  // ============================================================
  test('[P1] frontend build completes without errors', async () => {
    // This test verifies the build succeeds
    // The actual build is run via the shell; we just check exit code
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);

    // Run build in frontend directory
    let exitCode = 0;
    try {
      await execAsync('npm run build', {
        cwd: path.join(__dirname, '..'),
        timeout: 120000,
      });
    } catch (err: any) {
      exitCode = err.code || 1;
    }

    expect(exitCode).toBe(0);
  });

  // ============================================================
  // [P1] Smoke test: basic navigation works after cleanup
  // ============================================================
  test('[P1] login page loads without errors', async ({ page, auth }) => {
    // Ensure no console errors on login page
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Mock endpoints that would otherwise 500/401 on initial page load
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['leaf'], species: ['arabidopsis_thaliana'] } } });
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await page.goto('/try');
    await page.waitForTimeout(1000);

    // Login page should render
    await expect(page.getByTestId('login-trigger')).toBeVisible();
    expect(errors.length).toBe(0);
  });

  test('[P1] main page loads without errors after cleanup', async ({ page, auth }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Mock config endpoint (real backend returns 500 when engine not initialized)
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['leaf'], species: ['arabidopsis_thaliana'] } } });
    });
    // Mock auth endpoints so loginViaEmail works without real backend
    await page.route('**/api/auth/send-code', async (route) => {
      await route.fulfill({ json: { success: true } });
    });
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        json: {
          success: true,
          data: { token: 'test-token', user: { email: 'e2e-14-9-smoke@xener.dev', role: 'user' } }
        }
      });
    });
    // Mock checkAuth to prevent 401 console error before login
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 401, json: { detail: 'Not authenticated' } });
    });

    const mockTasks = [
      createTask({ task_id: 1, label: 'Cleanup Smoke Test', visibility: 'public', status: 'finished' }),
    ];
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });

    await auth.loginViaEmail('e2e-14-9-smoke@xener.dev');
    await page.waitForURL('/');

    // Three-column layout should render
    await expect(page.getByTestId('left-sidebar')).toBeVisible();
    await expect(page.getByTestId('center-area')).toBeVisible();
    await expect(page.getByTestId('right-sidebar')).toBeVisible();

    expect(errors.filter(e => !e.includes('favicon'))).toHaveLength(0);
  });

  // ============================================================
  // [P1] No old component files anywhere in src/
  // ============================================================
  test('[P1] no old components exist anywhere in src directory', () => {
    const srcDir = path.join(__dirname, '../src');

    // Recursively check for old component files
    const oldComponents = ['UmapViewer.vue', 'ResultDisplayModal.vue', 'TaskSubmitModal.vue'];

    for (const comp of oldComponents) {
      const foundFiles: string[] = [];

      function searchDir(dir: string) {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            searchDir(fullPath);
          } else if (entry.name === comp) {
            foundFiles.push(fullPath);
          }
        }
      }

      searchDir(srcDir);
      expect(foundFiles).toHaveLength(0);
    }
  });

  // ============================================================
  // [P1] Result page loads without referencing old components
  // ============================================================
  test('[P1] result page loads correctly after cleanup', async ({ page, auth }) => {
    const task = createTask({ task_id: 495, label: 'Cleanup Result Test' });
    await mockResultPageApi(page, 495, task, ['cluster_0']);

    await auth.loginViaEmail('e2e-14-9-result-page@xener.dev');
    await page.goto('/result/495');
    await page.waitForURL('/result/495');

    // Result page should render
    await expect(page.getByTestId('result-page')).toBeVisible();
    // UMAP view should work
    await expect(page.getByTestId('umap-canvas')).toBeVisible();
    // View switcher should work
    await expect(page.getByTestId('view-switcher')).toBeVisible();
  });
});