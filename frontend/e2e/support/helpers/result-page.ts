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
    url => url.pathname.startsWith(`/api/tasks/${taskId}`),
    async (route) => {
      const urlPath = route.request().url();
      if (urlPath.includes('/result/clusters')) {
        await route.fulfill({ json: { clusters } });
      } else if (urlPath.includes('/result/umap')) {
        await route.fulfill({ json: createUmapData(50, 3) });
      } else {
        await route.fulfill({ json: taskDetail });
      }
    },
  );
}

/** Select an Element Plus el-select option by its visible label. */
export async function selectElOption(page: Page, label: string) {
  await page.locator('.el-select-dropdown__item').filter({ hasText: label }).first().click();
}
