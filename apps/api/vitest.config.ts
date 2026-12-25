import { defineConfig } from 'vitest/config';

import { TEST_DATABASE_URL } from './test/testDb.js';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    globalSetup: ['./test/globalSetup.ts'],
    setupFiles: ['./test/setup.ts'],
    // One shared test database: files run one at a time so truncation can't race.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      // Test-only secret (never used outside tests).
      BETTER_AUTH_SECRET: 'test-secret-for-vitest-only-0123456789abcdef',
      COPILOT_CONFIRM_SECRET: 'test-confirm-secret-for-vitest-only-0123456789',
      APP_ORIGIN: 'http://localhost:3000',
      BETTER_AUTH_URL: 'http://localhost:3000',
      DATABASE_URL: TEST_DATABASE_URL,
    },
  },
});
