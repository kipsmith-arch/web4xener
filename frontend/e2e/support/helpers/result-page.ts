import { Page } from '@playwright/test';
import { createUmapData } from '../fixtures/factories';

/** Mock task detail endpoint. */
export async function mockTaskDetail(page: Page, taskId: number, detail: Record<string, unknown>) {
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}`,
    async (route) => { await route.fulfill({ json: detail }); },
  );
}

/** Mock clusters endpoint. */
export async function mockClusters(page: Page, taskId: number, clusters: string[]) {
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/clusters`,
    async (route) => { await route.fulfill({ json: { clusters } }); },
  );
}

/** Mock task detail, clusters, and umap endpoints for a result page. */
export async function mockResultPageApi(
  page: Page,
  taskId: number,
  taskDetail: Record<string, unknown>,
  clusters: string[],
) {
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}`,
    async (route) => {
      await route.fulfill({ json: taskDetail });
    },
  );
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/clusters`,
    async (route) => {
      await route.fulfill({ json: { clusters } });
    },
  );
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/umap`,
    async (route) => {
      await route.fulfill({ json: createUmapData(50, 3) });
    },
  );
  // Default gene-graph mock to prevent empty state when parent prop injection races
  await mockGeneGraph(page, taskId);
}

/** Select an Element Plus el-select option by its visible label. */
export async function selectElOption(page: Page, label: string) {
  await page.locator('.el-select-dropdown__item').filter({ hasText: label }).first().click();
}

// ============================================================
// Mock data factories for Story 14.7 (EvidenceTable) and 14.8 (FloatingPanel)
// ============================================================

export interface GeneGraphNode {
  id: string;
  type: 'gene' | 'homolo' | 'celltype';
  label: string;
}

export interface GeneGraphEdge {
  source: string;
  target: string;
}

export interface GeneGraphData {
  nodes: GeneGraphNode[];
  edges: GeneGraphEdge[];
}

export interface WeightsResponse {
  weights: Array<{ celltype: string; init_weight: number }>;
}

export interface SubclusterResponse {
  umap: { UMAP_1: number[]; UMAP_2: number[] };
  celltypes: string[];
}

/** Create mock gene-graph data for EvidenceTable. */
export function createGeneGraphData(): GeneGraphData {
  return {
    nodes: [
      { id: 'gene:AT1G01010', type: 'gene', label: 'AT1G01010' },
      { id: 'homolo:Os01g01010', type: 'homolo', label: 'Os01g01010' },
      { id: 'celltype:Leaf', type: 'celltype', label: 'Leaf' },
      { id: 'gene:AT1G01020', type: 'gene', label: 'AT1G01020' },
      { id: 'homolo:Os01g01020', type: 'homolo', label: 'Os01g01020' },
      { id: 'celltype:Root', type: 'celltype', label: 'Root' },
    ],
    edges: [
      { source: 'gene:AT1G01010', target: 'homolo:Os01g01010' },
      { source: 'homolo:Os01g01010', target: 'celltype:Leaf' },
      { source: 'gene:AT1G01020', target: 'homolo:Os01g01020' },
      { source: 'homolo:Os01g01020', target: 'celltype:Root' },
    ],
  };
}

/**
 * Create mock GEXF XML for the gene-graph endpoint.
 * Story 16.1 (AC3 修复 #2): 后端只返回 XML,前端 parseGeneGraphXml 解析。
 * E2E mock 必须返回真实 XML 格式,否则隐藏 Table 视图数据格式 bug。
 */
export function createGeneGraphXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="gene:AT1G01010" label="AT1G01010">
        <attvalues>
          <attvalue for="0" value="AT1G01010" />
          <attvalue for="2" value="gene" />
        </attvalues>
      </node>
      <node id="homolo:Os01g01010" label="Os01g01010">
        <attvalues>
          <attvalue for="0" value="Os01g01010" />
          <attvalue for="2" value="homolo" />
        </attvalues>
      </node>
      <node id="celltype:Leaf" label="Leaf">
        <attvalues>
          <attvalue for="0" value="Leaf" />
          <attvalue for="2" value="celltype" />
        </attvalues>
      </node>
      <node id="gene:AT1G01020" label="AT1G01020">
        <attvalues>
          <attvalue for="0" value="AT1G01020" />
          <attvalue for="2" value="gene" />
        </attvalues>
      </node>
      <node id="homolo:Os01g01020" label="Os01g01020">
        <attvalues>
          <attvalue for="0" value="Os01g01020" />
          <attvalue for="2" value="homolo" />
        </attvalues>
      </node>
      <node id="celltype:Root" label="Root">
        <attvalues>
          <attvalue for="0" value="Root" />
          <attvalue for="2" value="celltype" />
        </attvalues>
      </node>
    </nodes>
    <edges>
      <edge source="gene:AT1G01010" target="homolo:Os01g01010" id="0" />
      <edge source="homolo:Os01g01010" target="celltype:Leaf" id="1" />
      <edge source="gene:AT1G01020" target="homolo:Os01g01020" id="2" />
      <edge source="homolo:Os01g01020" target="celltype:Root" id="3" />
    </edges>
  </graph>
</gexf>`;
}

/** Mock gene-graph endpoint for EvidenceTable. */
export async function mockGeneGraph(page: Page, taskId: number, data?: GeneGraphData) {
  // Story 16.1 修复 #2: mock 返回真实 GEXF XML (匹配后端契约),
  // 不再返回 JSON — 之前的 JSON mock 隐藏了 Table 视图数据格式 bug
  const _graphData = data || createGeneGraphData();  // kept for type compat, unused
  const xml = createGeneGraphXml();
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/gene-graph`,
    async (route) => {
      // Ignore query params (e.g., ?cluster=cluster_0) - return same XML
      await route.fulfill({
        contentType: 'application/xml',
        body: xml,
      });
    },
  );
}

/** Mock weights endpoint for FloatingPanel. */
export async function mockWeights(page: Page, taskId: number, weights?: WeightsResponse) {
  const weightsData = weights || {
    weights: [
      { celltype: 'Leaf', init_weight: 0.9523 },
      { celltype: 'Root', init_weight: 0.8734 },
      { celltype: 'Stem', init_weight: 0.7201 },
    ],
  };
  // Story 16.1: 端点为 /result/celltype-weight (旧 /result/weights 已废弃),
  // 字段为 init_weight (旧 weight 已废弃)。按 pathname 路由, 忽略 ?cluster= query。
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/celltype-weight`,
    async (route) => { await route.fulfill({ json: weightsData }); },
  );
}

/** Mock subcluster (refine-umap) endpoint for FloatingPanel. */
export async function mockSubcluster(page: Page, taskId: number, response?: SubclusterResponse) {
  const subclusterData = response || {
    umap: {
      UMAP_1: [1.2, 2.3, 3.1, 1.8, 2.9, 3.5],
      UMAP_2: [4.1, 3.2, 5.6, 4.8, 3.9, 5.1],
    },
    celltypes: ['Leaf', 'Leaf', 'Root', 'Root', 'Leaf', 'Root'],
  };
  // Story 16.1: 细分动作改用 GET /result/refine-umap (旧硬编码 POST /subcluster 端点不存在)。
  // 按 pathname 路由, 忽略 ?cluster_id=&type_str= query。
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/refine-umap`,
    async (route) => { await route.fulfill({ json: subclusterData }); },
  );
}

/**
 * Mock auth API endpoints so tests can run without a real backend.
 * Call before auth.loginViaEmail() to intercept:
 *   - POST /api/auth/send-code  → success (triggers step 2 transition)
 *   - POST /api/auth/login      → returns a mock token
 *   - GET  /api/auth/me         → returns mock user profile
 */
export async function mockAuth(page: Page, email = 'e2e-test@xener.dev') {
  await page.route('**/api/auth/send-code', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, message: '验证码已发送' }),
    });
  });

  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          token: 'mock-token-000',
          user: {
            id: 1,
            email,
            is_admin: false,
            created_at: '2026-01-01T00:00:00Z',
            last_login_at: '2026-06-16T00:00:00Z',
          },
        },
      }),
    });
  });

  await mockAuthMe(page, { is_admin: false, email });
}

/**
 * Mock GET /api/auth/me with a configurable profile — the single source for
 * the /me route shape shared by mockAuth() and mockAuthAsAdmin().
 *
 * 24.C2 review deferred notes (both helpers):
 *  - Playwright routes are last-registered-wins: NEVER call mockAuth() and
 *    mockAuthAsAdmin() on the same page — the second /me registration silently
 *    overrides the first and the two is_admin truth-sources disagree. No
 *    current spec combines them.
 *  - No teardown is needed: routes + addInitScript are scoped to the test's
 *    context/page, which Playwright isolates per test. A storageState reuse
 *    scenario would need to re-mock explicitly.
 */
async function mockAuthMe(page: Page, { is_admin, email }: { is_admin: boolean; email: string }) {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          id: 1,
          email,
          is_admin,
          created_at: '2026-01-01T00:00:00Z',
          last_login_at: '2026-06-16T00:00:00Z',
        },
      }),
    });
  });
}

/**
 * Mock admin auth so the /admin route guard passes without a real backend.
 * Story 24.C2 (Task 2/3): the admin page is gated by `currentUser.is_admin`,
 * which is only populated after checkAuth() resolves. checkAuth() reads
 * localStorage['xener_token'] and skips /me when no token exists, so this
 * helper:
 *   1. injects a token via addInitScript (runs before EVERY navigation), and
 *   2. routes GET /api/auth/me to an is_admin:true profile.
 *
 * The admin guard also needs currentUser populated BEFORE /admin is entered,
 * so tests must visit /try first (LabDashboard onMounted calls checkAuth())
 * and only then navigate to /admin — the AC2 global path order
 * (Landing → /try → /result → /admin) satisfies this naturally.
 *
 * Unlike mockAuth(), this does NOT touch send-code/login endpoints — the
 * global smoke navigates with an already-present token, not via the modal.
 */
export async function mockAuthAsAdmin(page: Page, email = 'admin-e2e@xener.dev') {
  await page.addInitScript((token) => {
    window.localStorage.setItem('xener_token', token);
  }, 'mock-admin-token');

  await mockAuthMe(page, { is_admin: true, email });
}

/** Mock refine save to global endpoint (Story 17.1). */
export async function mockRefineSaveToGlobal(page: Page, taskId: number, response?: Record<string, unknown>) {
  const saveData = response || {
    success: true,
    message: '细分结果已保存至全局注释',
    updated_cluster: '0',
  };
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/refine/save`,
    async (route) => {
      await route.fulfill({ json: saveData });
    },
  );
}
