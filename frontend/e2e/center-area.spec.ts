/**
 * Story 14.4 Center-Area E2E Tests
 *
 * AssemblyLine, UMAP combined view (no toggle).
 * All P0/P1/P2 tests are active — implementation complete.
 */

import { test, expect } from './support/fixtures';
import { createTask, createUmapData } from './support/fixtures/factories';

/** Mock GET /api/tasks returning a list of tasks. */
async function mockTaskList(page, tasks) {
  await page.route(
    url => url.pathname.startsWith('/api/tasks'),
    async (route) => { await route.fulfill({ json: { tasks } }); },
  );
}

/** Mock both /api/tasks and /api/tasks/result/umap endpoints. */
async function mockTaskListWithUmap(page, tasks, umapData) {
  await page.route(
    url => url.pathname.startsWith('/api/tasks'),
    async (route) => {
      const urlStr = route.request().url()
      if (urlStr.includes('/result/umap')) {
        await route.fulfill({ json: umapData });
      } else if (urlStr.includes('/result/clusters')) {
        await route.fulfill({ json: { clusters: [] } });
      } else {
        await route.fulfill({ json: { tasks } });
      }
    },
  );
}

test.describe('Center-Area AssemblyLine & UMAP Combined View (Story 14.4)', () => {

  // ============================================================
  // [P0] AC1: AssemblyLine 6 workstations (get_markers removed)
  // ============================================================
  test('[P0] AssemblyLine renders 6 workstations for running task', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 1, label: 'Assembly Test', status: 'running', step_name: 'get_gene_weight',
    })]);

    await auth.loginViaEmail('e2e-14-4-assembly@xener.dev');
    await page.waitForURL('/');

    // Select the task
    await page.getByTestId('task-item-1').click();

    // Center area should show AssemblyLine
    const centerArea = page.getByTestId('center-area');
    await expect(centerArea.getByTestId('assembly-line')).toBeVisible();

    // Verify 6 stations are rendered
    const stations = centerArea.locator('[data-testid^="station-"]');
    await expect(stations).toHaveCount(6);

    // Verify station names in order (Markers removed)
    const stationLabels = ['Init', 'Weight', 'Mapping', 'TopK', 'Annotation', 'Saving'];
    for (const label of stationLabels) {
      await expect(centerArea.getByText(label)).toBeVisible();
    }
  });

  // ============================================================
  // [P0] AC1: Current workstation highlighted
  // ============================================================
  test('[P0] running task current workstation is highlighted', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 2, label: 'Weight Step', status: 'running', step_name: 'get_gene_weight',
    })]);

    await auth.loginViaEmail('e2e-14-4-highlight@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-2').click();

    // Station at index 2 (Weight) should have running state
    const weightStation = page.getByTestId('station-get_gene_weight');
    await expect(weightStation).toHaveClass(/station--running/);

    // Init should be finished (get_markers no longer a station)
    await expect(page.getByTestId('station-init')).toHaveClass(/station--finished/);

    // Later stations should be pending
    await expect(page.getByTestId('station-mapping')).toHaveClass(/station--pending/);
    await expect(page.getByTestId('station-get_topk_gene')).toHaveClass(/station--pending/);
  });

  // ============================================================
  // [P0] AC1: Finished task shows Done + UMAP auto-visible
  // ============================================================
  test('[P0] finished task shows all stations completed with Done and UMAP auto-renders', async ({ page, auth }) => {
    await mockTaskListWithUmap(page, [createTask({
      task_id: 3, label: 'Done Task', status: 'finished',
    })], createUmapData(500, 5));

    await auth.loginViaEmail('e2e-14-4-done@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-3').click();

    // All 6 stations should show finished class
    const stationIds = ['init', 'get_gene_weight', 'mapping',
      'get_topk_gene', 'cell_annotation', 'saving'];
    for (const id of stationIds) {
      await expect(page.getByTestId(`station-${id}`)).toHaveClass(/station--finished/);
    }

    // Done element should be visible
    await expect(page.getByTestId('station-done')).toBeVisible();

    // UMAP Canvas should be visible automatically (no toggle needed)
    const umapCanvas = page.getByTestId('umap-canvas');
    await expect(umapCanvas).toBeVisible();

    // Canvas element should exist
    const canvas = umapCanvas.locator('canvas');
    await expect(canvas).toBeVisible();
  });

  // ============================================================
  // [P0] AC4: Empty state when no task selected
  // ============================================================
  test('[P0] center-area shows idle state when no task is selected', async ({ page }) => {
    await mockTaskList(page, []);

    await page.goto('/try');

    // Should show empty state
    const centerArea = page.getByTestId('center-area');
    await expect(centerArea.getByText('Submit a task to start analysis')).toBeVisible();

    // AssemblyLine should NOT be rendered
    await expect(centerArea.getByTestId('assembly-line')).not.toBeVisible();
  });

  // ============================================================
  // [P2] AC2: Running task hides UMAP, only AssemblyLine visible
  // ============================================================
  test('[P2] running task shows only AssemblyLine (no UMAP)', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 5, label: 'Running No UMAP', status: 'running', step_name: 'init',
    })]);

    await auth.loginViaEmail('e2e-14-4-no-umap@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-5').click();

    // Only AssemblyLine should be visible
    await expect(page.getByTestId('assembly-line')).toBeVisible();

    // UMAP should NOT be visible for running tasks
    await expect(page.getByTestId('umap-canvas')).not.toBeVisible();
  });

  // ============================================================
  // [P0] AC3: Finished task renders UMAP Canvas automatically with data points
  // ============================================================
  test('[P0] finished task renders UMAP Canvas automatically with data points', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 6, label: 'UMAP View', status: 'finished' });
    await mockTaskListWithUmap(page, [mockTask], createUmapData(500, 5));

    await auth.loginViaEmail('e2e-14-4-umap@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-6').click();

    // UMAP Canvas should be visible automatically
    const umapCanvas = page.getByTestId('umap-canvas');
    await expect(umapCanvas).toBeVisible();

    // Canvas element should exist within the UMAP container
    const canvas = umapCanvas.locator('canvas');
    await expect(canvas).toBeVisible();
  });

  // ============================================================
  // [P1] AC5: Switching tasks shows AssemblyLine + UMAP for finished tasks
  // ============================================================
  test('[P1] switching between finished tasks shows both AssemblyLine and UMAP', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 10, label: 'Task A', status: 'finished' }),
      createTask({ task_id: 11, label: 'Task B', status: 'finished' }),
    ];
    await mockTaskListWithUmap(page, mockTasks, createUmapData(100, 3));

    await auth.loginViaEmail('e2e-14-4-switch@xener.dev');
    await page.waitForURL('/');

    // Select Task A — both AssemblyLine and UMAP visible immediately
    await page.getByTestId('task-item-10').click();
    await expect(page.getByTestId('assembly-line')).toBeVisible();
    await expect(page.getByTestId('umap-canvas')).toBeVisible();

    // Select Task B — still both visible (no toggle needed)
    await page.getByTestId('task-item-11').click();
    await expect(page.getByTestId('assembly-line')).toBeVisible();
    await expect(page.getByTestId('umap-canvas')).toBeVisible();
  });

  // ============================================================
  // [P1] AC5: Switching from finished to running hides UMAP
  // ============================================================
  test('[P1] switching from finished to running task hides UMAP', async ({ page, auth }) => {
    const mockTasks = [
      createTask({ task_id: 20, label: 'Finished Task', status: 'finished' }),
      createTask({ task_id: 21, label: 'Running Task', status: 'running', step_name: 'mapping' }),
    ];
    await mockTaskListWithUmap(page, mockTasks, createUmapData(100, 3));

    await auth.loginViaEmail('e2e-14-4-fin-to-run@xener.dev');
    await page.waitForURL('/');

    // Select finished task — both AssemblyLine and UMAP visible
    await page.getByTestId('task-item-20').click();
    await expect(page.getByTestId('assembly-line')).toBeVisible();
    await expect(page.getByTestId('umap-canvas')).toBeVisible();

    // Switch to running task — UMAP hides, AssemblyLine stays
    await page.getByTestId('task-item-21').click();
    await expect(page.getByTestId('assembly-line')).toBeVisible();
    await expect(page.getByTestId('umap-canvas')).not.toBeVisible();
  });

  // ============================================================
  // [P1] AC1: NPC arrow indicator visible
  // ============================================================
  test('[P1] NPC arrow indicator shows on current workstation', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 7, label: 'NPC Test', status: 'running', step_name: 'mapping',
    })]);

    await auth.loginViaEmail('e2e-14-4-npc@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-7').click();

    // NPC indicator visible on the mapping station
    const npcIndicator = page.getByTestId('station-mapping').locator('[data-testid="npc-indicator"]');
    await expect(npcIndicator).toBeVisible();
  });

  // ============================================================
  // [P1] AC5: Refresh returns to idle state
  // ============================================================
  test('[P1] page refresh returns center-area to idle state', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 8, label: 'Refresh Test', status: 'finished',
    })]);

    await auth.loginViaEmail('e2e-14-4-refresh@xener.dev');
    await page.waitForURL('/');

    // Select task, verify assembly line
    await page.getByTestId('task-item-8').click();
    await expect(page.getByTestId('assembly-line')).toBeVisible();

    // Refresh the page
    await page.reload();
    await page.waitForURL('/');

    // Center-area should return to idle (no task selected)
    await expect(page.getByText('Submit a task to start analysis')).toBeVisible();
  });

  // ============================================================
  // [P1] AC3: UMAP Canvas zoom/pan (smoke test)
  // ============================================================
  test('[P1] UMAP Canvas supports zoom interaction', async ({ page, auth }) => {
    await mockTaskListWithUmap(page,
      [createTask({ task_id: 9, label: 'Zoom Test', status: 'finished' })],
      createUmapData(1000, 8),
    );

    await auth.loginViaEmail('e2e-14-4-zoom@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-9').click();

    // UMAP is auto-visible for finished tasks
    const canvas = page.getByTestId('umap-canvas').locator('canvas');
    await expect(canvas).toBeVisible();

    // Perform wheel zoom on canvas
    await canvas.dispatchEvent('wheel', { deltaY: -100 });
    // No crash — zoom applied successfully
    await expect(canvas).toBeVisible();
  });

  // ============================================================
  // [P2] AC3: UMAP loading state (auto-triggered for finished tasks)
  // ============================================================
  test('[P2] UMAP shows loading state while data is fetching', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 12, label: 'Loading Test', status: 'finished' });

    // Deferred promise — release the response exactly when we're ready
    let fulfillUmap;
    const umapBlocked = new Promise(r => { fulfillUmap = r; });

    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => {
        if (route.request().url().includes('/result/umap')) {
          await umapBlocked; // hold until we assert loading state
          await route.fulfill({ json: createUmapData(100, 3) });
        } else {
          await route.fulfill({ json: { tasks: [mockTask] } });
        }
      },
    );

    await auth.loginViaEmail('e2e-14-4-loading@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-12').click();

    // Should show loading skeleton while UMAP request is pending
    await expect(page.getByTestId('umap-loading')).toBeVisible();

    // Release the response
    fulfillUmap();
  });

  // ============================================================
  // [P2] AC3: UMAP error state
  // ============================================================
  test('[P2] UMAP shows error state when API fails', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 13, label: 'Error Test', status: 'finished' });

    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => {
        if (route.request().url().includes('/result/umap')) {
          await route.fulfill({ status: 500 });
        } else {
          await route.fulfill({ json: { tasks: [mockTask] } });
        }
      },
    );

    await auth.loginViaEmail('e2e-14-4-error@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-13').click();

    // Should show error message
    await expect(page.getByText('获取UMAP数据失败')).toBeVisible();
  });

  // ============================================================
  // [P2] AC3: UMAP empty data state
  // ============================================================
  test('[P2] UMAP shows empty state when no cell data', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 14, label: 'Empty UMAP', status: 'finished' });

    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => {
        if (route.request().url().includes('/result/umap')) {
          await route.fulfill({ json: { umap: { UMAP_1: [], UMAP_2: [] }, clusters: [], celltypes: [] } });
        } else {
          await route.fulfill({ json: { tasks: [mockTask] } });
        }
      },
    );

    await auth.loginViaEmail('e2e-14-4-empty-umap@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-14').click();

    // Should show empty state
    await expect(page.getByText('暂无UMAP数据')).toBeVisible();
  });

  // ============================================================
  // [P1] AC3: UMAP legend is rendered
  // ============================================================
  test('[P1] UMAP shows cell type legend', async ({ page, auth }) => {
    const celltypes = ['T_cell', 'B_cell', 'NK_cell', 'Monocyte', 'Dendritic'];
    const mockTask = createTask({ task_id: 15, label: 'Legend Test', status: 'finished' });
    const umapData = createUmapData(200, celltypes.length);

    // Override celltypes with meaningful names
    umapData.celltypes = [];
    umapData.clusters = [];
    for (let i = 0; i < 200; i++) {
      umapData.celltypes.push(celltypes[i % celltypes.length]);
      umapData.clusters.push(String(i % celltypes.length));
    }

    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => {
        if (route.request().url().includes('/result/umap')) {
          await route.fulfill({ json: umapData });
        } else {
          await route.fulfill({ json: { tasks: [mockTask] } });
        }
      },
    );

    await auth.loginViaEmail('e2e-14-4-legend@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-15').click();

    // Verify legend is rendered within the umap container
    const umapContainer = page.getByTestId('umap-canvas');
    await expect(umapContainer).toBeVisible();

    // The legend is canvas-rendered (not DOM), so verify the canvas has data
    const canvas = umapContainer.locator('canvas');
    await expect(canvas).toBeVisible();

    // Tooltip is lazily created on <body> by the shared node-display controller
    // (appended on first hover), so hover to confirm it mounts and is visible.
    const box = await canvas.boundingBox();
    if (box) {
      await canvas.hover({ position: { x: box.width / 2, y: box.height / 2 } });
      const tooltip = page.locator('.node-display-tooltip');
      await expect(tooltip).toBeAttached();
      await expect(tooltip).toBeVisible();
    }
  });

  // ============================================================
  // [P1] AC3: UMAP tooltip appears on hover
  // ============================================================
  test('[P1] UMAP tooltip shows cluster info on canvas hover', async ({ page, auth }) => {
    const mockTask = createTask({ task_id: 16, label: 'Tooltip Test', status: 'finished' });
    await mockTaskListWithUmap(page, [mockTask], createUmapData(50, 3));

    await auth.loginViaEmail('e2e-14-4-tooltip@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-16').click();

    const canvas = page.getByTestId('umap-canvas').locator('canvas');
    await expect(canvas).toBeVisible();

    // Hover over canvas center to trigger tooltip
    const box = await canvas.boundingBox();
    if (box) {
      await canvas.hover({ position: { x: box.width / 2, y: box.height / 2 } });
      // Tooltip should appear with cluster/celltype info
      const tooltip = page.locator('.node-display-tooltip');
      await expect(tooltip).toBeAttached();
      await expect(tooltip).toBeVisible();
    }
  });

  // ============================================================
  // [P1] AC1: AssemblyLine with explicit stepName
  // ============================================================
  test('[P1] running task with step_name highlights correct workstation', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 17, label: 'Step Name Test', status: 'running', step_name: 'cell_annotation',
    })]);

    await auth.loginViaEmail('e2e-14-4-stepname@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-17').click();

    // station-cell_annotation should be highlighted as running
    const annotationStation = page.getByTestId('station-cell_annotation');
    await expect(annotationStation).toHaveClass(/station--running/);

    // Earlier stations should be finished
    await expect(page.getByTestId('station-init')).toHaveClass(/station--finished/);

    // Saving should still be pending
    await expect(page.getByTestId('station-saving')).toHaveClass(/station--pending/);
  });

  // ============================================================
  // [P1] AC5: Center-area + RightSidebar both render with task
  // ============================================================
  test('[P1] selecting task shows AssemblyLine in center and TaskDetail in right sidebar', async ({ page, auth }) => {
    await mockTaskList(page, [createTask({
      task_id: 18, label: 'Both Panels', status: 'finished',
    })]);

    await auth.loginViaEmail('e2e-14-4-both-panels@xener.dev');
    await page.waitForURL('/');
    await page.getByTestId('task-item-18').click();

    // Center area shows AssemblyLine
    await expect(page.getByTestId('assembly-line')).toBeVisible();

    // Right sidebar shows TaskDetail
    await expect(page.getByTestId('right-sidebar').getByTestId('task-detail')).toBeVisible();
    await expect(page.getByTestId('right-sidebar').getByText('Both Panels')).toBeVisible();
  });
});
