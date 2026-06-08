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
  weights: Array<{ celltype: string; weight: number }>;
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

/** Mock gene-graph endpoint for EvidenceTable. */
export async function mockGeneGraph(page: Page, taskId: number, data?: GeneGraphData) {
  const graphData = data || createGeneGraphData();
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/gene-graph`,
    async (route) => {
      // Ignore query params (e.g., ?cluster=cluster_0) - return same data
      await route.fulfill({ json: graphData });
    },
  );
}

/** Mock weights endpoint for FloatingPanel. */
export async function mockWeights(page: Page, taskId: number, weights?: WeightsResponse) {
  const weightsData = weights || {
    weights: [
      { celltype: 'Leaf', weight: 0.9523 },
      { celltype: 'Root', weight: 0.8734 },
      { celltype: 'Stem', weight: 0.7201 },
    ],
  };
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/result/weights`,
    async (route) => { await route.fulfill({ json: weightsData }); },
  );
}

/** Mock subcluster endpoint for FloatingPanel. */
export async function mockSubcluster(page: Page, taskId: number, response?: SubclusterResponse) {
  const subclusterData = response || {
    umap: {
      UMAP_1: [1.2, 2.3, 3.1, 1.8, 2.9, 3.5],
      UMAP_2: [4.1, 3.2, 5.6, 4.8, 3.9, 5.1],
    },
    celltypes: ['Leaf', 'Leaf', 'Root', 'Root', 'Leaf', 'Root'],
  };
  await page.route(
    url => url.pathname === `/api/tasks/${taskId}/subcluster`,
    async (route) => { await route.fulfill({ json: subclusterData }); },
  );
}
