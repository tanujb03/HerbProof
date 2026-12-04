# CLAUDE.md — apps/api (Express 5 · ESM · Prisma 7 · Better Auth · LangGraph)

## Shape
- `src/app.ts` middleware order is load-bearing:
  1. trust proxy;
  2. pino-http (request id);
  3. helmet;
  4. **Better Auth `app.all('/api/auth/*splat', toNodeHandler(auth))`**;
  5. **CopilotKit runtime `/api/copilotkit`** (raw body; the mount wraps its own Better Auth session + org check);
  6. `express.json()`;
  7. rate limits;
  8. session → org context;
  9. generated command/query routes;
  10. public routes;
  11. 404;
  12. error handler.
  Never move 4 or 5 below 6.
- The package is ESM (`"type": "module"`). Use `.js` extensions in relative imports when NodeNext requires them.
- Modules live in `src/modules/<name>/` with `commands.ts`, `queries.ts`, optional `service.ts`, and tests beside them.

## Writing a command (always this way)
```ts
export const submitLot = defineCommand({
  name: 'lot.submit', tier: 'WRITE', roles: ['COLLECTOR','PROCESSOR','QA_MANAGER'],
  input: LotSubmitInput, output: LotDTO,
  describe: { en: '…', hi: '…', mr: '…' },
  criticalFields: ['qtyKg','materialId','siteId','harvestDate'],
  policy: async (ctx, input, tx) => { /* holder / state checks → AppError */ },
  preview: async (ctx, input, tx) => ({ title, lines, effects }),
  handler: async (ctx, input, tx) => { /* domain logic, tx only */ },
  audit: (input, out) => [{ entityType: 'LOT', entityId: out.id, after: out }],
  copilot: { expose: true },
});
```
- Use `tx` (from the runner) for every DB access inside a command. Never `prisma` directly.
- Lock rows with the TypedSQL `lockLotsForUpdate` (sorted ids) before changing quantities.
- Throw `AppError(code)` from `core/errors/codes.ts`. Add new codes there and to `packages/shared/src/errors.ts`.
- Return DTOs (`qtyG` as a string + `qtyKg` with 3 decimals). Never return Prisma models.

## Data
- Prisma 7: the URL is in `prisma.config.ts`; the client uses `@prisma/adapter-pg`. `prisma/sql/` is **reserved for TypedSQL**. Put migration SQL edits (triggers, CHECKs, partial indexes) in `migrations/*/migration.sql` created with `--create-only`.
- `audit_event` is append-only (DB trigger). `result_set` SIGNED rows are immutable except → SUPERSEDED.
- Ids are uuidv7 generated in app code.

## Copilot
- Tools come **only** from the registry (`copilot/tools/fromRegistry.ts`), filtered by roles. RESERVED → `prepare_*`.
- Confirmation tokens are minted at `POST /api/copilot/confirm/:stepId` and stored on the step row; `execute` reads them from the row. Never put a token into messages, state or logs.
- Record text and evidence are fenced as data in prompts. Evidence file contents are never sent to the LLM.

## Tests
- Vitest + Supertest against Postgres on :5433 (`DATABASE_URL_TEST`). Truncate between files.
- Every command needs: a happy path, each rule violation, a forbidden role, and an isolation-matrix entry (the matrix test fails if a command is missing).
- Property test: `modules/operations/operations.prop.test.ts` (1,000 runs in CI; `PROP_RUNS=10000` locally).
