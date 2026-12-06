# ADR-0011: Allocate human codes before taking lot locks

- **Status:** Accepted
- **Date:** 2026-12-05
- **SDD refs:** §9.1, §9.2 `code_counter`, §13.1, R1

## Context
Human codes (`LOT-2026-000123`, `OP-…`, `TR-…`) came from a row-locked upsert on `code_counter`, run inside the command's transaction. Operations call it after `FOR UPDATE` on their lots, so the counter row stayed locked until commit. Every operation in the org queued on one row while holding its lot locks, even when the lots didn't overlap. Chapter 04's benchmark (20 concurrent merge/split/process commands on 6 overlapping lots) showed a lock-hold p95 of 51–108 ms against a p50 of about 3 ms. The owner asked to move code allocation out of the locked section.

Constraints:
- Codes stay unique and year-scoped in Asia/Kolkata.
- Gaps are acceptable.
- P95 will run the app as a least-privilege role (no DDL).
- The pg pool has 5 connections.

## Decision
The runner allocates the codes a command declares (`codes: (input) => ({ OP: 1, LOT: n })`) **before it opens the command's transaction**:
- One autocommitted upsert per prefix reserves a contiguous range (`value = value + n RETURNING value`), so the counter row is locked for a single statement.
- The handler takes codes from a `CodeCursor` (`codes.take('LOT')`). Each transaction attempt gets a fresh cursor over the same reserved range, so a retried attempt reuses the codes its rolled-back attempt never wrote.
- Taking more than was declared is `E_INTERNAL`, because it means a definition is wrong.
- Codes of a command that fails or rolls back are never used, so numbering can have **gaps**, never duplicates (`code` columns stay `UNIQUE`).
- `nextCode(tx, …)` remains only for short transactions that take no other locks, and for tests. A test fails if any module under `src/modules` calls it.

## Alternatives considered
| Option | Pros | Cons | Why not |
|---|---|---|---|
| Per-(prefix, year) Postgres sequences | `nextval` never blocks or waits | A new sequence each year (`CREATE SEQUENCE` at runtime or pre-created for future years), which needs DDL rights the least-privilege role (P95) won't have; `ALTER SEQUENCE … RESTART` also needs ownership | DDL at runtime, privilege conflict |
| Separate short transaction **inside** the handler (second pool connection) | Small code change | The command's transaction already holds one of 5 pool connections; with 5 commands each wanting a second connection, the pool starves until the 10 s wait limit | Pool deadlock risk |
| Keep it in the transaction, just take codes before `FOR UPDATE` | Smallest change | The counter row is still held until commit, so operations still serialise on it (only the lock order changes) | Doesn't remove the queue |
| **Runner allocates before the transaction (chosen)** | No DDL; one connection at a time; no lock held across statements; works for every command | Codes are declared per command; gaps on failure | — |

## Consequences
- Gaps appear when a command fails after allocation (validation in the handler, mass-balance refusal, a lost race). Codes are identifiers, not counts: nothing may infer quantities or event totals from them. Documented in SDD §9.2.
- A refused operation burns codes. Rate limits already bound this.
- **Benchmark, same machine, before/after runs interleaved** (8 runs, 20 concurrent operations, 6 overlapping lots): lock-hold **p50 3.2–4.1 → 3.8–4.8 ms; p95 86–99 → 65–73 ms (about −25%)**; max about 95–100 ms in both.
- **What remains of the tail is client-side.** Sampling `pg_stat_activity` during the run shows lock holders mostly `idle in transaction / ClientRead`, waiting for Node to send the next of their ~15 statements while it interleaves 20 flows. There are no lock waits inside the locked section. **Revisit trigger:** a production p95 lock hold above 250 ms. The next steps then would be fewer round trips inside the locked section (batch inserts, write audit rows in one statement) or a single SQL function per operation.

## Verification
- `apps/api/src/core/codes/codeGenerator.test.ts`: contiguous ranges, fresh cursor per attempt, 20 concurrent allocations → 60 distinct codes, the year boundary in India, gap-not-duplicate, no `nextCode(` under `src/modules`.
- `apps/api/test/operations.test.ts` "20 mixed concurrent operations…" writes `apps/api/test-results/lock-timing.json`. Numbers checked 5 Dec 2026 on local Docker Postgres 16 (`postgres:16-alpine`; production Neon runs 18).
