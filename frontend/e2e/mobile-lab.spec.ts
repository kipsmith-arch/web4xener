/**
 * Story 24.A1 — LabDashboard mobile E2E (AC1 / AC2 / AC3).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts, so it can
 * assert touch + mobile-breakpoint behavior without affecting the desktop
 * suites. All network calls are mocked with page.route — no backend needed.
 *
 * Covers:
 *   AC1 — mobile /try single-column stacking (right-sidebar below center-area)
 *   AC1 — task-list drawer expand/collapse + task selection closes the drawer
 *   AC2 — AssemblyLine (6 stations + done flag) does not overflow horizontally
 */
import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';
import { assertViewportIsMobile } from './support/helpers/mobile';

test.describe('Story 24.A1 — Lab mobile', () => {
  const mockTasks = [
    createTask({
      task_id: 101,
      label: 'Mobile Task Alpha',
      status: 'finished',
      visibility: 'public',
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana'],
    }),
    createTask({
      task_id: 102,
      label: 'Mobile Task Beta',
      status: 'finished',
      visibility: 'private',
    }),
  ];

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: mockTasks } });
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    // Selecting a finished task mounts UmapCanvas, which fetches the umap
    // endpoint; keep the "no backend needed" contract by mocking it too.
    await page.route(
      url => url.pathname === '/api/tasks/101/result/umap',
      async (route) => {
        await route.fulfill({ json: createUmapData(50, 3) });
      },
    );
  });

  test('single-column stacking: right-sidebar is below center-area (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    await expect(page.getByTestId('center-area')).toBeVisible();
    await expect(page.getByTestId('right-sidebar')).toBeVisible();

    const centerBox = await page.getByTestId('center-area').boundingBox();
    const rightBox = await page.getByTestId('right-sidebar').boundingBox();
    expect(centerBox).not.toBeNull();
    expect(rightBox).not.toBeNull();

    // RightSidebar stacks below the center area on mobile.
    expect(rightBox!.y).toBeGreaterThanOrEqual(centerBox!.y + centerBox!.height);
    // RightSidebar is full width on mobile.
    const vp = page.viewportSize();
    expect(vp).not.toBeNull();
    expect(rightBox!.width).toBeCloseTo(vp!.width, -1);
  });

  test('task-list drawer expands/collapses and selecting a task closes it (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    const btn = page.getByTestId('mobile-task-list-btn');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();

    await btn.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('drawer-mask')).toBeVisible();

    // Task items are readable inside the open drawer.
    const taskItem = page.getByTestId('task-item-101');
    await expect(taskItem).toBeVisible();
    await expect(taskItem).toContainText('Mobile Task Alpha');

    // Selecting a task closes the drawer and shows detail in the right sidebar.
    await taskItem.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();
    await expect(page.getByTestId('right-sidebar').getByText('Mobile Task Alpha')).toBeVisible();
  });

  test('drawer close button collapses the drawer (AC1)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    const btn = page.getByTestId('mobile-task-list-btn');
    await btn.tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');

    await page.getByTestId('drawer-close-btn').tap();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('drawer-mask')).toBeHidden();
  });

  test('AssemblyLine does not overflow horizontally on mobile (AC2)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.goto('/try');

    // Select the finished task so the assembly line renders with all 6
    // stations + the done flag in compact mode.
    await page.getByTestId('mobile-task-list-btn').tap();
    await page.getByTestId('task-item-101').tap();

    const assembly = page.getByTestId('assembly-line');
    await expect(assembly).toBeVisible();
    await expect(page.getByTestId('station-done')).toBeVisible();

    // The track itself must not have horizontally overflowing content.
    const trackOverflow = await page.locator('.assembly-track').evaluate(
      (el) => el.scrollWidth <= el.clientWidth,
    );
    expect(trackOverflow).toBe(true);

    // The page must not gain a horizontal scrollbar on mobile.
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(true);
  });

  test('mobile submit task full flow: files + params + success (AC3)', async ({ page }) => {
    await assertViewportIsMobile(page);
    // Self-contained mocks — do not rely on the 24.A1 beforeEach (review P5).
    const optionsLoaded = page.waitForResponse(r => r.url().includes('/api/config/options') && r.request().method() === 'GET');
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/config/validate-label*', async (route) => {
      await route.fulfill({ json: { valid: true } });
    });
    await page.route('**/api/upload', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      // Distinct payloads per file type so a swapped/missing setInputFiles
      // wiring is caught instead of silently passing (review P6).
      const isFasta = (route.request().postData() || '').includes('filename="test.fasta"');
      await route.fulfill({
        json: {
          success: true,
          data: {
            filepath: isFasta ? '/tmp/test.fasta' : '/tmp/test.h5ad',
            filename: isFasta ? 'test.fasta' : 'test.h5ad',
            temp_path: isFasta ? '/tmp/test.fasta' : '/tmp/test.h5ad',
            original_filename: isFasta ? 'test.fasta' : 'test.h5ad',
          },
        },
      });
    });
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ json: { success: true, task_id: 300, label: 'mobile-submit', status: 'queued' } });
      } else {
        await route.fulfill({ json: { tasks: [] } });
      }
    });

    await page.goto('/try');
    await optionsLoaded; // config options resolved before interacting (review P7)
    await expect(page.getByTestId('task-form')).toBeVisible();

    const form = page.getByTestId('task-form');

    // AC1: form page has no horizontal scroll.
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(true);

    // AC1/AC2 geometry — happy-dom cannot apply media queries, so assert real
    // layout here: the el-col pair stacks single-column and controls are
    // ≥44px tall (review P4).
    const firstCol = await form.locator('.el-col').nth(0).boundingBox();
    const secondCol = await form.locator('.el-col').nth(1).boundingBox();
    expect(firstCol).not.toBeNull();
    expect(secondCol).not.toBeNull();
    expect(secondCol!.y).toBeGreaterThanOrEqual(firstCol!.y + firstCol!.height - 1);
    const inputBox = await form.locator('.el-input__inner').first().boundingBox();
    expect(inputBox).not.toBeNull();
    expect(inputBox!.height).toBeGreaterThanOrEqual(44);
    const selectBox = await form.locator('.el-select__wrapper').first().boundingBox();
    expect(selectBox).not.toBeNull();
    expect(selectBox!.height).toBeGreaterThanOrEqual(44);

    // Organ select (scoped to the form; options render in a body-teleported popper).
    await form.getByText('Please select organ type').tap();
    await page.getByText('Leaf').tap();

    // Reference species multi-select.
    await form.getByText('Please select reference species').tap();
    await page.getByText('Oryza sativa').tap();
    // Close on the popper, not page-level focus (review P8).
    await page.locator('.el-select__popper').last().press('Escape');

    // Label
    await page.getByPlaceholder('Please enter a unique label').fill('mobile-e2e-submit');

    // H5AD + FASTA uploads
    await page.locator('.el-upload__input').first().setInputFiles({
      name: 'test.h5ad', mimeType: 'application/octet-stream', buffer: Buffer.from('test'),
    });
    await page.locator('.el-upload__input').nth(1).setInputFiles({
      name: 'test.fasta', mimeType: 'application/octet-stream', buffer: Buffer.from('test'),
    });

    // Submit
    await page.getByRole('button', { name: 'Submit Task' }).tap();

    // Success ElMessage
    await expect(page.getByText('Task submitted successfully')).toBeVisible({ timeout: 5000 });
  });

  test('mobile view task detail: info/status/actions/visibility + no h-scroll (AC3)', async ({ page }) => {
    await assertViewportIsMobile(page);
    // Logged-in so the owner-only visibility section renders; all mocked, no backend.
    await page.addInitScript(() => {
      localStorage.setItem('xener_token', 'mock-token-000');
    });
    // Self-contained mocks — do not rely on the 24.A1 beforeEach (review P5).
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        json: {
          success: true,
          data: { id: 1, email: 'mobile-detail@xener.dev', is_admin: false },
        },
      });
    });

    const finishedTask = createTask({
      task_id: 201,
      label: 'Mobile Detail Task',
      status: 'finished',
      visibility: 'private',
      user_id: 1,
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana', 'oryza_sativa'],
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [finishedTask] } });
    });
    // Selecting the finished task mounts UmapCanvas → mock its data too.
    await page.route(
      url => url.pathname === '/api/tasks/201/result/umap',
      async (route) => { await route.fulfill({ json: createUmapData(50, 3) }); },
    );

    await page.goto('/try');
    await page.getByTestId('mobile-task-list-btn').tap();
    await page.getByTestId('task-item-201').tap();

    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    // info / status / actions / visibility sections all visible
    await expect(detail.locator('.info-section')).toBeVisible();
    await expect(detail.locator('.status-section')).toBeVisible();
    await expect(detail.locator('.actions-section')).toBeVisible();
    await expect(detail.locator('.visibility-section')).toBeVisible();
    // Browse + Download buttons reachable
    await expect(detail.getByRole('button', { name: 'Browse Results' })).toBeVisible();
    await expect(detail.getByRole('button', { name: /Download/i }).first()).toBeVisible();

    // No horizontal scroll on mobile.
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(true);
  });

  // 24.A2 review deferred (E2E branch coverage): the finished/owner/private +
  // anonymous-submit paths were covered; these add the running progress state,
  // the anonymous detail visibility hiding, and the logged-in visibility +
  // public confirm flow.
  test('mobile running task detail shows progress and step text (24.A2 deferred)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.addInitScript(() => {
      localStorage.setItem('xener_token', 'mock-token-000');
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        json: { success: true, data: { id: 1, email: 'mobile-running@xener.dev', is_admin: false } },
      });
    });
    const runningTask = createTask({
      task_id: 202,
      label: 'Mobile Running Task',
      status: 'running',
      progress_percent: 55,
      step_name: 'gene_weight',
      visibility: 'private',
      user_id: 1,
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [runningTask] } });
    });

    await page.goto('/try');
    await page.getByTestId('mobile-task-list-btn').tap();
    await page.getByTestId('task-item-202').tap();

    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    // running → progress bar + step text render (owner sees the visibility row too).
    await expect(detail.locator('.el-progress')).toBeVisible();
    await expect(detail.locator('.step-text')).toHaveText('gene_weight');
    await expect(detail.locator('.visibility-section')).toBeVisible();
  });

  test('mobile anonymous task detail hides visibility and shows the public hint (24.A2 deferred)', async ({ page }) => {
    await assertViewportIsMobile(page);
    // NO token injected → anonymous user.
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    const publicTask = createTask({
      task_id: 203,
      label: 'Mobile Anon Task',
      status: 'finished',
      visibility: 'public',
      user_id: 1,
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [publicTask] } });
    });
    await page.route(
      url => url.pathname === '/api/tasks/203/result/umap',
      async (route) => { await route.fulfill({ json: createUmapData(50, 3) }); },
    );

    await page.goto('/try');
    // Anonymous submit form shows the auto-public hint.
    await expect(page.getByTestId('public-task-hint')).toBeVisible();
    await page.getByTestId('mobile-task-list-btn').tap();
    await page.getByTestId('task-item-203').tap();

    const detail = page.getByTestId('task-detail');
    await expect(detail).toBeVisible();
    // Not the owner → the owner-only visibility section must not render.
    await expect(detail.locator('.visibility-section')).toBeHidden();
  });

  test('mobile logged-in submit shows visibility section + public confirm (24.A2 deferred)', async ({ page }) => {
    await assertViewportIsMobile(page);
    await page.addInitScript(() => {
      localStorage.setItem('xener_token', 'mock-token-000');
    });
    await page.route('**/api/config/options', async (route) => {
      await route.fulfill({ json: { success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } } });
    });
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        json: { success: true, data: { id: 1, email: 'mobile-vis@xener.dev', is_admin: false } },
      });
    });
    await page.route('**/api/tasks', async (route) => {
      await route.fulfill({ json: { tasks: [] } });
    });

    await page.goto('/try');
    await expect(page.getByTestId('task-form')).toBeVisible();
    // Logged-in → visibility section + switch render.
    await expect(page.getByTestId('submit-visibility-section')).toBeVisible();
    await expect(page.getByTestId('submit-visibility-switch')).toBeVisible();
    // Toggling private → public fires the ElMessageBox confirm.
    await page.getByTestId('submit-visibility-switch').tap();
    await expect(page.getByText('Switch to public?')).toBeVisible();
    await expect(page.getByText('This task will be visible to everyone')).toBeVisible();
  });
});
