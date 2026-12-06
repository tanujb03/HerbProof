# HerbProof: report for chapter 04 (P30–P32): operations, transfers, isolation matrix

> Period: 5 Dec 2026 (planned 15–16 Dec). Written so the owner can check direction and decisions against `docs/SDD.md` and the promptbook, alone or with another Claude chat. It also covers the three owner-requested changes made before the chapter. Every claim is backed by the repo (`docs/progress.md`, ADR-0006, commits) or by a run I did.

## 1. Summary
- **Done:** the three owner changes (storage budget, strict public lot view, SDD v1.4.1), then P30 operations, P31 transfers and P32 isolation matrix. Six commits. CI passed on every one, and each was deployed automatically to Render (migrations on Neon) and Vercel.
- **Tests: 382 passing** (shared 49, api 333), up from 235 at the end of chapter 03. All run against real Postgres. The new tests include two property tests: a pure one at 1,000 runs in CI (10,000 runs locally, about 5 s) and one over the database.
- **Owner request, lot-lock p95:** under 20 concurrent operations on 6 overlapping lots, lot row locks are held for a **p95 of 51–108 ms** across 8 isolated runs, with a median of about 2–4.5 ms (details in §4).
- **The matrix found one real R15 gap, now fixed.** An org that could *see* another org's lot (because of an investigation flag or a past transfer) could also *attach evidence* to it. Attaching now requires the org that holds the lot.
- **Rules advanced:** R1, R2, R6 (fully enforced for operations and dispatch), R12 (matrix over 100% of the registry), R15 (tested for the investigator org).
- **No owner decisions needed.** One item is worth a look: the code-counter contention behind the lock-time tail (§8, item 1).

## 2. Owner-requested changes done first
| # | Change | Commit | Verified |
|---|---|---|---|
| 1 | **Storage budget:** global 400 MB (`EVIDENCE_TOTAL_BUDGET_MB`), 50 MB per org (`EVIDENCE_ORG_QUOTA_MB`), one 100 MB pool shared by sandbox orgs (`EVIDENCE_SANDBOX_POOL_MB`). Counter rows are locked inside the upload transaction (global first, then the pool), so the check is race-safe. Uses `E_STORAGE_FULL` / `E_ORG_QUOTA` with en/hi/mr messages and a `storage.usage` query. ADR-0006 and SDD §9.2/§17 updated. | `2aa2b5b` | 6 tests, including concurrent uploads racing for the last bytes (exactly one wins) |
| 2 | **Strict public lot view:** `toPublicLot()` / `.strict()` `PublicLotDTO` (`view: 'SHARED'`). Collector names, notes and site coordinates can't appear, and a stray field throws. `lot.list` and `lot.get` give other orgs only this view. Progress note added: the passport must build only on this DTO. | `6c020d7` | 4 tests |
| 3 | **SDD v1.4.1:** the five lot columns, the code CHECK, the submit read-back rule, the discard transition and the change log | `e51dc50` | — |

## 3. What was built
**P30 Operations** (`modules/operations`, shared `massBalance.ts`):
- **Pure ledger.** `ledger.ts` turns every quantity rule into a pure function: merge, split, process, sample, dispatch, receive and dispose. The commands lock the lots, run the ledger and persist the plan. P31 already reuses it for dispatch and receive; sampling (P40) and dispose (P45) must reuse it too.
- **Commands:**
  - `operation.merge`: two or more whole lots of the same material and form → one new lot.
  - `operation.split`: the remainder stays in the input lot, which becomes DEPLETED at 0.
  - `operation.process`: one material; the output form is chosen; losses come only from MOISTURE, FOREIGN_MATTER, DUST, SPILLAGE or OTHER; the output must balance exactly (R2: `E_MASS_BALANCE` with `diffG`).
- **What every operation writes:** an `OP-` code, DERIVED `LOT-` output lots, lineage edges (process edges split the output by input share, largest-remainder method, so they sum exactly), one audit event per affected entity, and a ConfirmCard preview that shows the codes, kg and a balance line.
- **Locking:** TypedSQL `lockLotsForUpdate` locks the lots `FOR UPDATE` in id order, so two operations can't deadlock.

**P31 Transfers** (`modules/transfers`, `core/notify`):
- **`transfer.dispatch`:** whole lot only; held by the org, ACTIVE and not recalled; needs an ACTIVE partner link (else `E_PARTNER_REQUIRED`); the lot goes IN_TRANSIT; code `TR-…`.
- **`transfer.cancel`:** sender only, before receipt.
- **`transfer.receive`:** receiver only.
  - Checks received + damaged ≤ dispatched and computes the shortage.
  - Writes a RECEIVE operation with TRANSIT_DAMAGE / TRANSIT_SHORTAGE losses.
  - The holder becomes the receiver.
  - The status is RECEIVED, or RECEIVED_WITH_DISCREPANCY when anything was damaged or short.
  - The sender is notified.
- **Queries:** `transfer.list` (incoming / outgoing) and `transfer.get` (by id or code).
- **Conflicts:** a second receive, a receive after cancel and a cancel after receive are all `E_CONFLICT_VERSION`, including when they race.

**P32 Isolation matrix** (`test/isolation.matrix.test.ts`, `test/helpers/noLeak.ts`):
- **Setup:** orgs A, B (A's partner), C (unrelated) and I (holds an investigation flag on one of A's lots).
- **Coverage:** all 44 registry entries have a matrix entry, and the test fails if one is missing or extra.
- **C (unrelated):** runs every entry with **all six roles**, so a refusal must come from the record rules.
  - Every check: the call is refused (403/404) or stays inside C's own scope, A's full state snapshot is unchanged, and `expectNoLeak` finds none of A's ids, codes, site name, coordinates, collector names or notes in the response or error.
- **I (investigator):** may read only the flagged lot (shared view); every write is refused.
- **B (partner):** sees only the transferred lot and its transfer.

## 4. Lot row-lock hold time (owner request)
**How it's measured:**
- `core/metrics/lockTiming.ts` stamps the moment `FOR UPDATE` returns and the moment the transaction commits or rolls back.
- The command runner logs the difference at debug level as `lockHeldMs`.
- The contention test writes the stats to `apps/api/test-results/lock-timing.json`.

**Scenario:** 20 merge/split/process commands started at once on 6 overlapping lots. Local Docker Postgres 16 (production Neon is 18), while another Claude session was also using the machine.

| Run | n | p50 | **p95** | max |
|---|---|---|---|---|
| Isolated runs 1–3 | 20 | 2.2–2.6 ms | **51–71 ms** | 64–82 ms |
| Isolated runs 4–8 (heavier machine load) | 20 | 3.6–4.5 ms | **96–108 ms** | 106–120 ms |
| Inside the full test suite (all concurrency tests together) | 38 | 3 ms | **31 ms** | 49 ms |

**Reading:**
- An uncontended operation holds its locks for about 3 ms.
- The tail comes from queueing. The most likely cause is that every operation also takes the single `code_counter` row (for its `OP` and `LOT` codes) while holding its lot locks, so all 20 operations line up behind each other even when their lots don't overlap: 20 × ~5 ms is about the observed max.
- That is an inference that fits the numbers. I have not proven it with a profile.
- Even the worst p95 is about 1% of the 10 s transaction wait limit.
- If it ever matters: allocate codes before taking the lot locks, or use one Postgres sequence per prefix.

## 5. Decisions worth checking (with reasons)
1. **Isolation level:** operations run at **ReadCommitted with explicit `FOR UPDATE`**, not Serializable (planned in P12). Under Serializable, a transaction that waited on a lock is aborted (40001) and retried. With row locks it simply re-reads the committed quantity after the wait, which is exactly what R1 needs. The concurrency tests prove it: 10 concurrent 1 kg splits of a 4.5 kg lot give exactly 4 successes and 6 `E_QTY_EXCEEDS_AVAILABLE`, and the lot ends at 0.5 kg.
2. **Two property tests.** The pure ledger runs 1,000 random sequences of all 8 step kinds, with valid and invalid quantities. After every step, Σ lots + losses + samples = Σ SOURCE, and an invalid step must throw and leave the state unchanged. A second test runs random merge/split/process sequences through the real commands and checks the same sum in SQL.
3. **Receive is a RECEIVE operation** whose input and output are the same lot, so the conservation sum also holds across orgs. A revoked partner link does **not** block receiving goods already in transit.
4. **Not-found versus not-holder.** A lot your org never held or originated returns `E_NOT_FOUND`, so its existence never leaks. A lot you originated but shipped away returns `E_NOT_HOLDER`.
5. **Notifications.** Besides "notify the sender" on receipt (required by the prompt), the receiver is notified on dispatch and cancel. The rows are written in the same transaction, and the inbox UI comes later.
6. **Evidence on receipt** means `evidenceIds` already uploaded to the transfer. Each one must belong to this transfer and the receiver's org.
7. **By-design exceptions in the matrix.** `partner.request` (by slug) and `partner.list` show the other org's public identity (id, slug, name), and the matrix allows exactly those values for those two entries. Materials are a global catalog (SDD §9.2).
8. **CI order.** Migrations now run **before** lint and typecheck, because TypedSQL generation (`prisma generate --sql`) reads the migrated schema. Render already migrated before generating, and its builds passed.

## 6. Rules R1–R15 after chapter 04
| Rule | Change in this chapter |
|---|---|
| R1 | Lots are locked (sorted ids) before any quantity change. Over-consumption is refused, also under 10-way concurrency. Database CHECK ≥ 0 as a backstop. |
| R2 | Exact integer-gram balance with no tolerance (`checkBalance`, shared by API and web). `E_MASS_BALANCE` carries `diffG`. Covered by property tests and integration tests. |
| R6 | DRAFT, QUARANTINED, REJECTED, DEPLETED, IN_TRANSIT and recalled lots are refused as inputs, for dispatch and for sampling (ledger). Each state is tested. |
| R7 | Each operation audits the operation, every consumed lot (before/after) and every new lot. Each transfer audits the transfer and the lot. |
| R12 | The matrix covers 100% of registry entries: no access and no leaked id or code from an unrelated org, even with every role. |
| R15 | The investigator org reads the flagged lot only. Every write is refused and A's state is unchanged. The evidence-attach gap is fixed. |
| Others | Unchanged. R4, R5, R9, R13 and R14 arrive with lab and QA (R5's ledger function `planDispose` already exists and is tested). |

## 7. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- **Owner changes:** storage counters (a counter table rather than SUM, seeded from existing data), a pool per sandbox, the `view` discriminator on lot DTOs.
- **P30:** pure ledger plus thin persistence; ReadCommitted + `FOR UPDATE`; TypedSQL changes CI order; detailed rules; `checkBalance` lives in shared; lock timing.
- **P31:** detailed transfer rules; RECEIVE operation; extra notifications; transfer DTO with `direction`.
- **P32:** the R15 evidence fix; matrix design (all roles, snapshot, echo-aware leak scan); the partner-identity allowance.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | Lock-time tail: operations queue on the single `code_counter` row. Likely harmless at this scale; fix by allocating codes before locking, or with per-prefix sequences | Agent | When production p95 is measured (P9x), or earlier if you prefer |
| 2 | Sandbox orgs share the global material catalog | Agent | P48 (sandbox) |
| 3 | `/app` is still the Copilot spike page | Agent | P5x/P6x |
| 4 | Production DB has smoke-test accounts | Agent | P48 tooling, or keep as smoke tests |
| 5 | Least-privilege production DB role | Agent | P95 |
| 6 | Remove the ignored zod advisory when CopilotKit moves to zod 4 | Agent | At each CopilotKit upgrade |
| 7 | Sampling (P40) and dispose (P45) must reuse `planSample` / `planDispose` from the ledger, so the property test keeps describing the real code | Agent | P40, P45 |

## 9. How to verify
- `git log --oneline aa9078f..HEAD`: 6 commits plus this report, all authored by the owner, with no trailers.
- `pnpm lint && pnpm typecheck && pnpm test` (with Docker running): 382 tests. `PROP_RUNS=10000 pnpm --filter @herbproof/api exec vitest run src/modules/operations` runs the 10,000-run property test.
- To re-measure lock times: `pnpm --filter @herbproof/api exec vitest run test/operations.test.ts -t "mixed concurrent"`, then read `apps/api/test-results/lock-timing.json`.
- Live checks:
  - https://herbproof.vercel.app/api/ready returns `{"ok":true}`;
  - `POST /api/cmd/transfer.dispatch` without a session returns 401.
- Code most worth a second opinion:
  - `apps/api/src/modules/operations/ledger.ts` (all quantity rules in one place);
  - `apps/api/src/modules/transfers/commands.ts` (`closeTransfer`, the conditional state change);
  - `apps/api/test/isolation.matrix.test.ts` (the `MATRIX` table and its `own` reasons).

## 10. Next
Chapter 05 (P40+): sampling and test orders, lab results with signing, the spec evaluator, and QA decisions with partial disposition (R4, R5, R9, R13, R14).
