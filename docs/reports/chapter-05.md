# HerbProof: report for chapter 05 (P40–P42): lab

> Period: 5–6 Dec 2026 (planned 18–21 Dec). Written so the owner can check direction and decisions against `docs/SDD.md` and the promptbook, alone or with another Claude chat. It also covers the owner-requested code-allocation change made before the chapter. Every claim is backed by the repo (`docs/progress.md`, ADR-0011, commits) or by a run I did.

## 1. Summary
- **Done:** the code-allocation change (ADR-0011), P40 samples and test orders, P41 result sets with signing and amendments, and P42 spec evaluator. P42 went in two commits because a session limit cut the work in half. CI passed on every commit, and each was deployed automatically to Render (live 6 Dec, 04:39 UTC) and Vercel.
- **Tests: 502 passing** (shared 49, api 453), up from 382 at the end of chapter 04. All run against real Postgres.
- **Lock-hold before/after (owner request):** p95 went from **86–99 ms to 65–73 ms**, measured with before and after runs alternated on the same machine (§3).
- **A correction to the chapter 04 report.** It said the code counter was the most likely cause of the lock-time tail. Measured, the counter was about a quarter of it. The rest is transactions waiting for the app to send their next statement, not waiting on the database (§3).
- **Rules advanced:** R3 (signed results frozen by the database), R4 (submitter ≠ signer, even with both roles), R9 (evaluation only against the pinned spec version), R11 (the Copilot can't sign). R6 and R1 now cover sampling, and the isolation matrix covers 100% of the registry (60 entries).
- **Owner attention:** D: has **8.8 GB free** (§8, item 1). No decisions are needed in code.

## 2. Owner change done first: codes allocated before lot locks (`9cbab4c`, ADR-0011)
- **What changed:**
  - Each command declares the codes it needs, for example `codes: (input) => ({ OP: 1, LOT: n })`.
  - The command runner reserves them in one short, separately committed statement per prefix, **before** the command's own transaction opens.
  - The handler takes them with `codes.take('LOT')`. If a transaction is retried, it reuses the same reserved codes.
- **Gaps:** codes of a command that is refused or rolled back are never used. Numbering stays unique per (prefix, year in Asia/Kolkata) but may have gaps. This is documented in SDD §9.2 and the v1.4.2 change log.
- **Not Postgres sequences:** a new sequence every year needs `CREATE SEQUENCE` rights, which the least-privilege role planned for P95 won't have.
- **Not inside the handler:** a second database connection per transaction can starve the 5-connection pool.
- **Guard:** a test fails if any module calls the old in-transaction `nextCode(`.

## 3. Lock-hold time, before and after
Scenario as in chapter 04: 20 merge/split/process commands started at once on 6 overlapping lots, local Docker Postgres 16 (production Neon runs 18).

| Series | p50 | **p95** | max |
|---|---|---|---|
| Baseline before the change, 6 runs | 2.0–2.7 ms | 50–59 ms | 59–75 ms |
| After the change, 6 runs (taken later; the machine was busier) | 4.1–5.1 ms | 62–84 ms | 80–111 ms |
| **Before and after alternated, 4 + 4 runs (the fair comparison)** | before 3.2–4.1 / after 3.8–4.8 ms | **before 86–99 / after 65–73 ms** | ~94–104 / ~91–102 ms |

**Reading:**
- The two separate series aren't comparable, because the machine's load changed between them. Only the alternated pairs are a fair comparison. There the change cuts p95 by about 25%, while the max and p50 barely move.
- **Where the rest of the tail comes from:** I sampled Postgres's activity view while the 20 operations ran.
  - Transactions holding lot locks were mostly in the state "idle in transaction, waiting for the client" (160 samples).
  - The only lock waits (79 samples) were on the initial `FOR UPDATE`, which isn't counted in hold time.
  - So with the counter gone, nothing inside the locked section waits on the database. Each operation sends about 15 statements one round trip at a time, while Node.js juggles 20 flows.
- **If it ever matters:** fewer round trips inside the locked section (batched inserts, writing audit rows in one statement), or one SQL function per operation. ADR-0011 sets the trigger to revisit: a production p95 above 250 ms.

## 4. What was built
**P40 Samples and test orders** (`modules/lab/{samples,testOrders,queries,dto}.ts`):
- **`sample.create`:** reuses **`planSample`** from the operations ledger (chapter 04 open item 7). The lot is locked; R1, R6 and the holder check apply; the grams leave the lot as a SAMPLE operation that balances, with the sample counted as `sampleG`; code `SMP-…`.
- **`sample.send`:** CREATED → SENT, for one of the sample's own orders.
- **`testOrder.request`:**
  - The spec version must belong to the requester and be **APPROVED** (else `E_SPEC_NOT_APPROVED`), and its spec must match the lot's material and form.
  - The lab must be a LAB org with an ACTIVE partner link (else `E_PARTNER_REQUIRED`). An org can also address its own in-house lab.
  - The version is pinned on the order; code `TO-…`; the lab is notified.
- **`testOrder.retest`:** only from a SIGNED order. The child keeps the parent's sample, lab and pinned version.
- **`testOrder.accept` / `testOrder.reject`:** lab roles of the lab org only, with a reason of at least 10 characters for a rejection.
- **Queries:** `sample.list`, `testOrder.list` (side LAB or REQUESTER; tabs new, in progress, returned, submitted, signed, closed) and `testOrder.get`.

**P41 Result sets** (`modules/lab/resultSets.ts`):
- **`resultSet.saveDraft` (LAB_TECH):** creates v1 or edits the open version; replaces the whole result list; uses row versions so stale edits are refused; results must be for parameters of the pinned version; not-tested needs a remark.
- **`resultSet.submit`:** needs a certificate of analysis (CoA) the lab uploaded to this order.
- **`resultSet.return`** (LAB_SIGNATORY): SUBMITTED → RETURNED; the analyst is notified, and the set becomes editable again as the same version.
- **`resultSet.sign`** (RESERVED, LAB_SIGNATORY): R4 against the stored submitter; for an amendment, the previous version becomes SUPERSEDED in the same transaction; the requester is notified.
- **`resultSet.startAmendment`:** v n+1 as a DRAFT, copied from v n.
- **`resultSet.get`:** the lab sees every version; the requester sees only signed or superseded versions, with no lab internals.

**P42 Evaluator** (`modules/lab/evaluator.ts`, pure) and query **`resultSet.evaluate`**:
- **Order of checks (SDD §12.6):** missing or not tested → unit/method mismatch (no conversions) → REPORT_ONLY → "< LOQ" → MAX/MIN/RANGE with inclusive limits.
- **Overall:** FAIL if anything is NON_CONFORMING, else INCOMPLETE if anything is MISSING or INCONCLUSIVE, else PASS.
- **Rule strings:** `MAX ≤ 10 · v2`, `RANGE 5–8 · v2`, `LOQ 0.2 ≤ max · v2`.
- **Inputs:** a given result set, the latest SIGNED set of an order, or unsaved draft results (lab only, for a live preview).
- **R9:** always the order's pinned version. Tested by approving a stricter v2 afterwards: the order is still judged on v1.

## 5. Decisions worth checking (with reasons)
1. **Where §12.6 is silent, the evaluator never passes on uncertainty:**
   - "< LOQ" against a MIN or RANGE limit is NON_CONFORMING when the LOQ is at or below the minimum (the value is then certainly too low), and INCONCLUSIVE otherwise;
   - "< LOQ" with no LOQ given, a text value against a numeric limit, or a missing limit are INCONCLUSIVE;
   - unit and method are compared ignoring case and spacing, with no conversions.

   These are the main calls in this chapter to confirm.
2. **A sample belongs to the org that took it** (through its SAMPLE operation), not the lot's current holder: the lot may have been shipped since.
3. **A retest keeps the parent's pinned version** even if a newer version was approved since, so the two results compare. A new request always takes an APPROVED version.
4. **Spec and lot must match on material and form** for a request. That is stricter than the prompt, and it stops a powder sample being judged against a whole-root spec.
5. **During an amendment the order stays SIGNED** (SDD §10), and the requester keeps seeing v1 until v2 is signed. Drafts, submissions and return reasons never leave the lab.
6. **The CoA must be uploaded by the lab** to this test order (or this result set) before submitting. Completeness of REQUIRED parameters isn't enforced at submit; the evaluator reports it as INCOMPLETE.
7. **Bug fix:** Prisma's `Decimal#toString()` prints very small numbers as `1e-8`, which the exact decimal comparison rejects. `decimalToString` (`toFixed()`, then normalised) is now used for spec limits and results. This affected spec DTOs since chapter 03, but only for values below 1e-7.

## 6. Rules R1–R15 after chapter 05
| Rule | Change in this chapter |
|---|---|
| R1, R6 | Sampling goes through the ledger: locked lot, no over-sampling, only ACTIVE, non-recalled, held lots |
| R3 | Signed result sets and their results can't be updated or deleted: database trigger, tested directly against the database |
| R4 | `E_SOD_SIGNER_IS_SUBMITTER`, including for a user who holds both LAB_TECH and LAB_SIGNATORY |
| R7 | Every new command audits each entity, including the superseded version and the test order on signing |
| R9 | Pinned version only; a REQUIRED parameter without a result is MISSING, so the result is never PASS |
| R11 | `resultSet.sign` is RESERVED; a Copilot attempt gives `E_RESERVED_HUMAN_ONLY` (tested) |
| R12 | The matrix covers 60/60 registry entries; the lab sees only §4.4 fields; `lot.get` stays not-found for the lab |
| Others | R2, R8, R10 and R14 unchanged. R5, R13 and R15 for QA, plus recall, come in chapter 06 |

## 7. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- **ADR-0011:** codes allocated before the transaction; gaps accepted; the corrected cause of the lock-time tail.
- **P40:** the sample is a SAMPLE operation; sample ownership; request rules including material/form and the in-house lab; retest rules; sample status changes; the lab's view; the test helper `test/helpers/world.ts`.
- **P41:** who does what; draft rules; submit and CoA rule; signing and amendments; visibility through `resultSet.get`.
- **P42:** evaluation order; the calls where §12.6 is silent; the three input forms; the decimal fix.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | **D: has 8.8 GB free.** Docker's data, node_modules, caches and temp all live there by your rule | **Owner** | Soon; Docker and builds will fail if it fills |
| 2 | Remaining lock-time tail is client round trips; revisit if production p95 is above 250 ms | Agent | P9x |
| 3 | Dispose (P45) must reuse `planDispose` from the ledger (the sampling half of chapter 04's item 7 is done) | Agent | P45 |
| 4 | Sandbox orgs share the global material catalog | Agent | P48 |
| 5 | `/app` is still the Copilot spike page | Agent | P5x/P6x |
| 6 | Production DB has smoke-test accounts | Agent | P48 tooling |
| 7 | Least-privilege production DB role | Agent | P95 |
| 8 | Remove the ignored zod advisory when CopilotKit moves to zod 4 | Agent | At each CopilotKit upgrade |

## 9. How to verify
- `git log --oneline 739669c..HEAD`: 5 commits plus this report, all authored by the owner, with no trailers. The first commit's message carries the before/after numbers.
- `pnpm lint && pnpm typecheck && pnpm test` (with Docker running): 502 tests.
- The evaluator's table of cases is in `apps/api/src/modules/lab/evaluator.test.ts`; each row reads as "situation → verdict → rule string".
- Live checks: https://herbproof.vercel.app/api/ready returns `{"ok":true}`; `/api/q/resultSet.evaluate` and `/api/cmd/resultSet.sign` without a session return 401.
- Code most worth a second opinion:
  - `apps/api/src/modules/lab/evaluator.ts` (the `belowLoq` comment states the MIN/RANGE calls);
  - `apps/api/src/modules/lab/resultSets.ts` (`resultSetSign`);
  - `docs/adr/0011-code-allocation-before-locks.md`.

## 10. Next
Chapter 06 (P45–P47): QA reviews with partial disposition (R5, reusing `planDispose`) and segregation of duties (R13); lineage queries, recall impact, investigation flags (R15) and recall; then passport, notifications and the My Work queues.
