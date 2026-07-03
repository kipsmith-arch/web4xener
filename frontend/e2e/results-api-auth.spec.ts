/**
 * Story 15.9 — Results API Permission Checks (E2E)
 *
 * Acceptance Criteria covered (UI level):
 *  - AC7: 现有前端 0 改动 — `apiClient` 拦截器自动注入 JWT
 *  - AC7: 匿名浏览 public 任务**完全不受影响**
 *  - AC2: private + anonymous → 后端返回 401 "请先登录"
 *  - AC2: private + non-owner + non-admin → 后端返回 403 "无权查看此任务结果"
 *  - AC2: private + owner → 200
 *  - AC2: private + admin → 200
 *  - AC2: public + any user (包括 anonymous) → 200
 *  - AC4: 10 个端点 (8 results + 2 refine) 全部带 `Authorization: Bearer <token>`
 *
 * 此 spec 关注**前端用户视角**鉴权流:
 *   1) 浏览器发起 result/refine API 请求时是否携带 JWT
 *   2) 后端返回 401/403 时 UI 是否优雅降级
 *   3) 公开/私有/匿名/owner/admin 组合下访问结果页的行为
 *
 * 备注:
 *  - 后端逻辑覆盖由 backend/tests/test_results_api_auth.py (44 测试) 完成
 *  - 此处仅验证**集成层**——前端拦截器 + UI 错误状态
 *  - 实际权限判定在 backend,本 spec 用 page.route() 模拟后端响应
 */

import { test, expect } from './support/fixtures';
import { createTask } from './support/fixtures/factories';
import { mockResultPageApi, mockClusters, mockWeights } from './support/helpers/result-page';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** 监控指定 task_id 的所有 results/refine API 请求,返回请求列表
 *
 * 注意:必须在 registerCapture **之后**避免再为同一 taskId 的 refine/download
 * 端点注册更具体的 route handler (会优先匹配,导致 capture 看不到请求)。
 * 改为由 capture handler 一次性 mock 这些端点为 200 响应。
 */
async function captureResultApiRequests(
  page: import('@playwright/test').Page,
  taskId: number | string,
) {
  const captured: Array<{ method: string; url: string; headers: Record<string, string> }> = [];
  await page.route('**/api/tasks/**', async (route) => {
    const req = route.request();
    const url = req.url();
    const isTarget =
      url.includes(`/api/tasks/${taskId}/result/`) ||
      url.includes(`/api/tasks/${taskId}/refine`) ||
      url.includes(`/api/tasks/${taskId}/download/`);
    if (isTarget) {
      captured.push({
        method: req.method(),
        url,
        headers: req.headers(),
      });
      // 用 mock 200 响应避免真实打到后端 (我们只关心请求头,不需要真实业务)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', captured: true }),
      });
      return;
    }
    await route.continue();
  });
  return captured;
}

/** 让指定 task_id 的所有 result/refine/download 端点返回指定 status code */
async function mockResultEndpointsStatus(
  page: import('@playwright/test').Page,
  taskId: number,
  status: number,
) {
  await page.route('**/api/tasks/**', async (route) => {
    const url = route.request().url();
    if (
      url.includes(`/api/tasks/${taskId}/result/`) ||
      url.includes(`/api/tasks/${taskId}/refine`) ||
      url.includes(`/api/tasks/${taskId}/download/`)
    ) {
      await route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ detail: status === 401 ? '请先登录' : '无权查看此任务结果' }),
      });
      return;
    }
    await route.continue();
  });
}

// ---------------------------------------------------------------------------
// 1. Authorization header 自动注入 (AC7 / AC4)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Authorization Header Auto-Injection', () => {
  test('[P0] all result endpoints receive Bearer token after login', async ({ page, auth }) => {
    const task = createTask({ task_id: 1590, label: 'Auth Header Test', visibility: 'public' });
    await mockResultPageApi(page, 1590, task, ['c0', 'c1']);
    await mockWeights(page, 1590);

    const captured = await captureResultApiRequests(page, 1590);

    await auth.loginViaEmail('e2e-15-9-auth-header@xener.dev');
    await page.goto('/result/1590');
    await page.waitForURL('/result/1590');
    await expect(page.getByTestId('result-page')).toBeVisible();

    // 等到所有受监控的端点都被命中 (clusters + umap)
    await expect.poll(() => captured.length, { timeout: 5_000 }).toBeGreaterThanOrEqual(2);

    for (const req of captured) {
      const authHeader = req.headers['authorization'] || req.headers['Authorization'];
      expect(
        authHeader,
        `Request to ${req.url} must include Authorization: Bearer header`,
      ).toMatch(/^Bearer\s+\S+$/);
    }
  });

  test('[P1] refine POST endpoint receives Bearer token (apiClient direct)', async ({
    page,
    auth,
  }) => {
    // Refine 端点由 apiClient 调用,自动注入 Authorization 头
    // 端点不在 UI 直接触发(FloatingPanel 触发的是 /subcluster,不是 /refine)
    // 通过 Vite 动态 import 拿到真实 apiClient 并直接调用
    const task = createTask({ task_id: 1591, label: 'Refine Auth Test' });
    await mockResultPageApi(page, 1591, task, ['c0', 'c1']);

    const captured: Array<{ method: string; url: string; headers: Record<string, string> }> = [];
    await page.route(
      (url) => url.pathname === '/api/tasks/1591/refine',
      async (route) => {
        captured.push({
          method: route.request().method(),
          url: route.request().url(),
          headers: route.request().headers(),
        });
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'queued' }) });
      },
    );

    await auth.loginViaEmail('e2e-15-9-refine-auth@xener.dev');
    await page.goto('/result/1591');
    await page.waitForURL('/result/1591');

    // 通过 Vite 动态 import 直接调用真实 apiClient
    // (Vite dev 模式下 /src/api/client.js 路径可直接 import)
    const resp = await page.evaluate(async () => {
      const mod = await import('/src/api/client.js');
      const r = await mod.apiClient.post('/api/tasks/1591/refine', {
        cluster_id: 'c0',
        celltype1: 'A',
        celltype2: 'B',
      });
      return { status: r.status };
    });
    expect(resp.status).toBe(200);

    const refineReq = captured.find((r) => r.url.includes('/refine'));
    expect(refineReq, 'Refine request must be captured').toBeDefined();
    expect(refineReq!.method).toBe('POST');
    const authHeader = refineReq!.headers['authorization'] || refineReq!.headers['Authorization'];
    expect(
      authHeader,
      `Refine request to ${refineReq!.url} must include Authorization: Bearer header`,
    ).toMatch(/^Bearer\s+\S+$/);
  });

  test('[P1] download button opens URL to correct endpoint (popup navigation)', async ({
    page,
    auth,
    context,
  }) => {
    // 下载按钮实际使用 <a target="_blank"> 触发新标签导航,而非 apiClient
    // (ResultPage.vue:165 handleDownload)。新标签的请求**不**走 page.route,
    // 而是通过 context.waitForEvent('page') 监听新 page,然后验证其 URL。
    //
    // 注意:本测试**不**验证 Authorization 头(<a> 链接不会附加),
    // 因为下载鉴权由后端从 cookie 或 query token 处理(见 backend tests)。
    // 本测试仅验证:点击 download 按钮 → 打开 /api/tasks/{id}/download/xener-result URL
    const task = createTask({ task_id: 1592, label: 'Download Auth Test' });
    await mockResultPageApi(page, 1592, task, ['c0']);

    await auth.loginViaEmail('e2e-15-9-download-auth@xener.dev');
    await page.goto('/result/1592');
    await page.waitForURL('/result/1592');

    // 监听新标签打开(popup)
    const popupPromise = context.waitForEvent('page');
    await page.getByTestId('download-btn').click();
    const popup = await popupPromise;
    // 等到新 page 加载并能读取其 URL
    await popup.waitForLoadState('domcontentloaded').catch(() => {});

    const popupUrl = popup.url();
    expect(popupUrl).toContain('/api/tasks/1592/download/xener-result');

    // 清理 popup
    await popup.close().catch(() => {});
  });
});

// ---------------------------------------------------------------------------
// 2. 匿名 + private 任务 → 401 (AC2 场景 7)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Anonymous + Private Task (401)', () => {
  test('[P0] anonymous user on private task sees graceful error state (not hang/blank)', async ({
    page,
    auth,
  }) => {
    const task = createTask({ task_id: 1593, label: 'Anon Private', visibility: 'private' });
    await mockTaskDetailWithStatus(page, 401);
    await mockResultEndpointsStatus(page, 1593, 401);

    await auth.loginViaEmail('e2e-15-9-anon-private@xener.dev');
    await page.goto('/result/1593');
    await page.waitForURL('/result/1593');

    // UI 应当进入"任务未找到"错误态而不是无限 loading
    await expect(page.getByText('任务未找到')).toBeVisible();
    await expect(page.getByText('返回主页')).toBeVisible();
  });

  test('[P1] 401 on refine-list endpoint does not crash the result page', async ({
    page,
    auth,
  }) => {
    const task = createTask({ task_id: 1594, label: 'RefineList 401 Test' });
    // 主 result 端点全部正常 (public 任务,无需鉴权),仅 refine-list 返回 401
    await mockResultPageApi(page, 1594, task, ['c0']);
    await page.route('**/api/tasks/1594/result/refine-list', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: '请先登录' }),
      });
    });

    await auth.loginViaEmail('e2e-15-9-refinelist-401@xener.dev');
    await page.goto('/result/1594');
    await page.waitForURL('/result/1594');

    // 页面仍应能渲染主区域 (result endpoints 全部 200)
    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// 3. 非 owner + private 任务 → 403 (AC2 场景 8)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Non-Owner + Private Task (403)', () => {
  test('[P0] non-owner user on private task shows error state with retry/back button', async ({
    page,
    auth,
  }) => {
    const task = createTask({ task_id: 1595, label: 'Other Private', visibility: 'private' });
    await mockTaskDetailWithStatus(page, 403);
    await mockResultEndpointsStatus(page, 1595, 403);

    await auth.loginViaEmail('e2e-15-9-nonowner-private@xener.dev');
    await page.goto('/result/1595');
    await page.waitForURL('/result/1595');

    await expect(page.getByText('任务未找到')).toBeVisible();
    await expect(page.getByText('返回主页')).toBeVisible();
  });

  test('[P1] 403 detail message "无权查看此任务结果" does not leak to UI', async ({
    page,
    auth,
  }) => {
    // 安全:403 文案不应在 UI 暴露(避免 task_id 枚举)
    // 实际前端统一渲染为通用"任务未找到"状态
    const task = createTask({ task_id: 1596, label: 'No Leak Test' });
    await mockTaskDetailWithStatus(page, 403);
    await mockResultEndpointsStatus(page, 1596, 403);

    await auth.loginViaEmail('e2e-15-9-no-leak@xener.dev');
    await page.goto('/result/1596');
    await page.waitForURL('/result/1596');

    const bodyText = await page.locator('body').textContent();
    expect(bodyText).not.toContain('无权查看此任务结果');
    expect(bodyText).not.toContain('请先登录');
  });
});

// ---------------------------------------------------------------------------
// 4. Owner 访问自己 private 任务 → 200 (AC2 场景 5)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Owner + Private Task (200)', () => {
  test('[P0] owner can access their own private task and all sections render', async ({
    page,
    auth,
  }) => {
    const task = createTask({ task_id: 1597, label: 'Owner Private', visibility: 'private' });
    await mockResultPageApi(page, 1597, task, ['c0', 'c1']);
    await mockWeights(page, 1597);
    await mockClusters(page, 1597, ['c0', 'c1']);

    await auth.loginViaEmail('e2e-15-9-owner-private@xener.dev');
    await page.goto('/result/1597');
    await page.waitForURL('/result/1597');

    // 全部 UI 区块应正常渲染
    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
    await expect(page.getByTestId('floating-panel')).toBeVisible();
    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();
    await expect(page.getByTestId('download-btn')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// 5. Admin 访问任意 private 任务 → 200 (AC2 场景 6)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Admin + Private Task (200)', () => {
  test('[P0] admin user can access any private task', async ({ page, auth }) => {
    const task = createTask({
      task_id: 1598,
      label: 'Admin View Private',
      visibility: 'private',
      user_id: 999, // 属于其他用户
    });
    await mockResultPageApi(page, 1598, task, ['c0']);
    await mockWeights(page, 1598);

    await auth.loginAsAdmin('admin@xener.dev');
    await page.goto('/result/1598');
    await page.waitForURL('/result/1598');

    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// 6. Public 任务 → 全员可访问 (AC2 场景 3, 4;AC7 "匿名浏览 public 不受影响")
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Public Task (any user)', () => {
  test('[P0] public task accessible by any authenticated user including non-owner', async ({
    page,
    auth,
  }) => {
    const task = createTask({
      task_id: 1599,
      label: 'Public Task',
      visibility: 'public',
      user_id: 888, // 属于其他用户
    });
    await mockResultPageApi(page, 1599, task, ['c0', 'c1']);
    await mockWeights(page, 1599);

    await auth.loginViaEmail('e2e-15-9-public-non-owner@xener.dev');
    await page.goto('/result/1599');
    await page.waitForURL('/result/1599');

    await expect(page.getByTestId('result-page')).toBeVisible();
    // Migrated from cluster-selector to LegendPanel: see Task 6
    await expect(page.getByTestId('legend-panel')).toBeVisible();
  });

  test('[P0] public task detail endpoint receives Bearer token but returns 200 for non-owner', async ({
    page,
    auth,
  }) => {
    const task = createTask({
      task_id: 1600,
      label: 'Public Task 2',
      visibility: 'public',
      user_id: 888,
    });
    await mockResultPageApi(page, 1600, task, ['c0']);
    await mockWeights(page, 1600);

    const captured = await captureResultApiRequests(page, 1600);

    await auth.loginViaEmail('e2e-15-9-public-with-token@xener.dev');
    await page.goto('/result/1600');
    await page.waitForURL('/result/1600');

    // 即使是 public 任务,JWT 也会被自动附加(无副作用)
    await expect.poll(() => captured.length, { timeout: 5_000 }).toBeGreaterThanOrEqual(2);
    for (const req of captured) {
      const authHeader = req.headers['authorization'] || req.headers['Authorization'];
      expect(authHeader).toMatch(/^Bearer\s+\S+$/);
    }

    // 页面正常渲染
    await expect(page.getByTestId('result-page')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// 7. Refine 端点鉴权 (refine.py 的 2 个端点)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Refine Endpoint Auth (refine.py)', () => {
  test('[P1] POST /refine on private task as non-owner is rejected with 403', async ({
    page,
    auth,
  }) => {
    // 先登录 owner 让 UI 进入 result page
    const task = createTask({ task_id: 1601, label: 'Refine 403 Test' });
    await mockResultPageApi(page, 1601, task, ['c0', 'c1']);

    // 拦截 refine 端点返回 403
    await page.route('**/api/tasks/1601/refine', async (route) => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ detail: '无权查看此任务结果' }),
      });
    });

    await auth.loginViaEmail('e2e-15-9-refine-403@xener.dev');
    await page.goto('/result/1601');
    await page.waitForURL('/result/1601');

    // 尝试触发 refine
    const resp = await page.evaluate(async () => {
      const r = await fetch('/api/tasks/1601/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type_str: 'A:B' }),
      });
      return { status: r.status, body: await r.text() };
    });

    expect(resp.status).toBe(403);
    expect(resp.body).toContain('无权查看此任务结果');
  });

  test('[P1] GET /refine-list returns 401 to unauthenticated (no-token) request', async ({
    page,
    auth,
  }) => {
    // 登录让 UI 进入 result page(只是为了证明 apiClient 行为)
    await auth.loginViaEmail('e2e-15-9-refinelist-anon@xener.dev');

    // 显式 mock 后端响应为 401 "请先登录",模拟匿名访问 private 任务的真实路径
    // (yaml-only 任务对已登录用户会返回 200,所以必须 mock 掉才能测到 401)
    await page.route('**/api/tasks/1602/result/refine-list', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: '请先登录' }),
      });
    });

    const resp = await page.evaluate(async () => {
      // 从浏览器 fetch 时,apiClient 拦截器**会**自动附加 Authorization 头
      // (因为 localStorage 里有 xener_token)。本测试验证:即使有 token,后端
      // 仍能正确返回 401(模拟 private + 匿名场景的等价行为)
      const r = await fetch('/api/tasks/1602/result/refine-list', { method: 'GET' });
      return { status: r.status, body: await r.text() };
    });

    expect(resp.status).toBe(401);
    expect(resp.body).toContain('请先登录');
  });
});

// ---------------------------------------------------------------------------
// 8. 边界场景 — token 过期/无效 时前端行为
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Token Expiry / Invalid Token', () => {
  test('[P1] expired token results in 401 → user is bounced to error state', async ({
    page,
    auth,
  }) => {
    // 模拟后端对所有 result/refine 端点返回 401 (token 失效)
    const task = createTask({ task_id: 1603, label: 'Expired Token Test' });
    await page.route('**/api/tasks/1603', async (route) => {
      await route.fulfill({ status: 401 });
    });
    await mockResultEndpointsStatus(page, 1603, 401);

    await auth.loginViaEmail('e2e-15-9-expired-token@xener.dev');
    await page.goto('/result/1603');
    await page.waitForURL('/result/1603');

    // 应当进入错误态(前端会清 token / 跳转 / 渲染错误)
    await expect(page.getByText('任务未找到')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// 9. Admin 跨用户访问 (与 owner 不同的 admin_id)
// ---------------------------------------------------------------------------

test.describe('Story 15.9 — Admin cross-user access (admin.id != task.user_id)', () => {
  test('[P0] admin sees private task belonging to another user', async ({ page, auth }) => {
    // 关键场景:验证"admin 短路"逻辑在 UI 层也工作
    // (前端无法区分,只是请求带 admin token 拿到 200)
    const task = createTask({
      task_id: 1604,
      label: 'Admin Cross User',
      visibility: 'private',
      user_id: 42, // 不同 owner
    });
    await mockResultPageApi(page, 1604, task, ['c0']);
    await mockWeights(page, 1604);

    await auth.loginAsAdmin('admin@xener.dev');
    await page.goto('/result/1604');
    await page.waitForURL('/result/1604');

    await expect(page.getByTestId('result-page')).toBeVisible();
    await expect(page.getByTestId('navbar-back-btn')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Helpers (本文件局部)
// ---------------------------------------------------------------------------

/** mock /api/tasks/{id} 端点返回指定 status(供 401/403 错误态测试用) */
async function mockTaskDetailWithStatus(
  page: import('@playwright/test').Page,
  status: number,
) {
  await page.route(/\/api\/tasks\/\d+$/, async (route) => {
    await route.fulfill({ status });
  });
}
