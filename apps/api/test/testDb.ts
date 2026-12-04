// The only database tests may touch: Postgres on :5433 (apps/api/CLAUDE.md).
export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? 'postgres://herbproof:herbproof@localhost:5433/herbproof';

/** Refuse to reset or truncate anything that isn't the test database on port 5433. */
export function assertTestDatabase(url: string): void {
  const parsed = new URL(url);
  if (parsed.port !== '5433') {
    throw new Error(
      `Refusing to run tests against ${parsed.host}${parsed.pathname}: tests only use the :5433 test DB.`,
    );
  }
}
