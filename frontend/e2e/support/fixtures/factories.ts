import { faker } from '@faker-js/faker';

export interface UserData {
  email: string;
  token: string;
}

export interface TaskData {
  name: string;
  description: string;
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
  return {
    name: `Test task ${faker.lorem.words(3)}`,
    description: faker.lorem.sentence(),
    ...overrides,
  };
}
