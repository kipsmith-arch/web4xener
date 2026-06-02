import { faker } from '@faker-js/faker';

export interface UserData {
  email: string;
  token: string;
}

export interface TaskData {
  task_id: number;
  label: string;
  status: string;
  visibility: string;
  user_id: number;
  submitTime: string;
  organ: string;
  model_species: string[];
  progress_percent?: number;
  step_name?: string;
  cluster_key?: string;
  error_msg?: string;
}

/**
 * Create realistic user data for tests.
 */
export function createUser(overrides?: Partial<UserData>): UserData {
  return {
    email: faker.internet.email(),
    token: faker.string.alphanumeric(64),
    ...overrides,
  };
}

export interface UmapApiResponse {
  umap: { UMAP_1: number[]; UMAP_2: number[] };
  clusters: string[];
  celltypes: string[];
  cluster_key: string;
}

export interface UmapPoint {
  UMAP_1: number;
  UMAP_2: number;
  cluster: number;
  celltype: string;
}

/**
 * Create realistic task data for tests.
 */
export function createTask(overrides?: Partial<TaskData>): TaskData {
  const now = new Date();
  return {
    task_id: faker.number.int({ min: 100, max: 99999 }),
    label: `Test task ${faker.lorem.words(2)}`,
    status: 'finished',
    visibility: 'public',
    user_id: 1,
    submitTime: now.toISOString(),
    organ: faker.helpers.arrayElement(['leaf', 'root', 'stem', 'flower']),
    model_species: faker.helpers.arrayElements(
      ['arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa'],
      { min: 1, max: 2 },
    ),
    ...overrides,
  };
}

/**
 * Create UMAP API response data for tests.
 *
 * Returns the column-oriented format that GET /api/tasks/{id}/result/umap returns.
 * The component zips these columns into point objects internally.
 */
export function createUmapData(
  count: number,
  clusterCount: number,
  overrides?: Partial<UmapApiResponse>,
): UmapApiResponse {
  const cellTypes = Array.from({ length: clusterCount }, (_, i) => `CellType_${i}`);
  const clusters: string[] = [];
  const celltypes: string[] = [];

  for (let i = 0; i < count; i++) {
    clusters.push(String(i % clusterCount));
    celltypes.push(cellTypes[i % clusterCount]);
  }

  return {
    umap: {
      UMAP_1: Array.from({ length: count }, () => Math.random() * 1000 - 500),
      UMAP_2: Array.from({ length: count }, () => Math.random() * 1000 - 500),
    },
    clusters,
    celltypes,
    cluster_key: 'leiden',
    ...overrides,
  };
}

/**
 * Create an array of pre-zipped UMAP point objects for direct component testing.
 */
export function createUmapPoints(count: number, clusterCount: number): UmapPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    UMAP_1: Math.random() * 1000 - 500,
    UMAP_2: Math.random() * 1000 - 500,
    cluster: i % clusterCount,
    celltype: `CellType_${i % clusterCount}`,
  }));
}
