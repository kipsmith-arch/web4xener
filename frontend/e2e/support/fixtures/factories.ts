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
