import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      // Tests always use the test database on :5433 (apps/api/CLAUDE.md).
      DATABASE_URL:
        process.env.DATABASE_URL_TEST ?? 'postgres://herbproof:herbproof@localhost:5433/herbproof',
    },
  },
});
