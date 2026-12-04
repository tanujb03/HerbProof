<!-- GENERATED from docs/promptbook/src/04-operations.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 04 · Operations, transfers, isolation (Days 6–7, 15–16 Dec)

### P30 · Mass balance + merge / split / process + lineage edges
**When:** Day 6 · **SDD:** §12.5, §13.1, R1, R2, R6 · **Depends on:** P22

**Do exactly this:**
1. `modules/operations/massBalance.ts`: a pure function `checkBalance({ inputs: bigint[], outputs: bigint[], losses: bigint[], samples?: bigint[] })` → `{ ok, inG, outG, lossG, diffG }`. The check is exact (no tolerance). Export it from `@herbproof/shared` too, so the web MassBalanceBar uses **the same function**.
2. TypedSQL `prisma/sql/lockLotsForUpdate.sql`: `SELECT id, qty_g, status, holder_org_id, recalled_at, row_version FROM lot WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`. The sorted order prevents deadlocks.
3. `operation.merge`:
   - ≥ 2 inputs, same material + form, all ACTIVE + held by `ctx.orgId` (R1, R6 via `assertUsable`);
   - whole inputs only (each input's qty = its current qty);
   - one output lot (code `nextCode('LOT')`, origin DERIVED);
   - one lineage edge per input with qty = the input qty;
   - inputs set to DEPLETED (qty 0).
4. `operation.split`: one input; ≥ 1 output qty; remainder stays in the input; `Σ outputs ≤ input`; output lots get new codes; edges parent → each child with that child's qty; the input is DEPLETED if the remainder is 0.
5. `operation.process`:
   - inputs (≥ 1, whole or partial qty per input);
   - steps (`ProcessStep[]`), output form, one output qty, losses by category;
   - **R2**: Σinputs = output + Σlosses exactly, else `E_MASS_BALANCE` with `details: { diffG }`;
   - edges input → output with the allocation proportional to the input share. Use the largest-remainder method so the integer grams sum exactly; write a unit test for it.
6. Each command's `preview` returns lines for the ConfirmCard (codes, qtys in kg, the balance line) and `criticalFields`.
7. `operations.prop.test.ts` (fast-check):
   - generate random sequences of create/merge/split/process/sample/dispatch/receive/dispose with valid and invalid qtys, 1,000 runs in CI and 10,000 with `PROP_RUNS=10000`;
   - invariant: `Σ lots.qty_g + Σ losses + Σ samples = Σ initial SOURCE qty` after every step;
   - invalid steps throw and leave the state unchanged.
8. Integration tests for each rule violation: over-consume (R1), unbalanced (R2), DRAFT/QUARANTINED/REJECTED/DEPLETED/IN_TRANSIT/recalled input (R6), foreign holder.

**Acceptance:** the property test passes 10,000 runs locally; the integration tests are green.
**Commit:** `feat(operations): merge/split/process with exact mass balance + property test [SDD §13.1, R1, R2, R6]`

### P31 · Transfers
**When:** Day 7 · **SDD:** §9.2 transfer, §13.2, §10 Transfer · **Depends on:** P30
1. `transfer.dispatch`:
   - whole lot only;
   - the lot is ACTIVE, held by the actor's org and passes `assertUsable`;
   - the destination org has an ACTIVE partner link → else `E_PARTNER_REQUIRED`;
   - lot → IN_TRANSIT; `dispatched_g = qty_g`; code `TR-…`.
2. `transfer.cancel`: sender only, before receipt; restores ACTIVE.
3. `transfer.receive` (receiver roles):
   - `received_g`, `damaged_g`, note, optional evidence;
   - check `received + damaged ≤ dispatched`; shortage computed;
   - RECEIVE operation with TRANSIT_DAMAGE / TRANSIT_SHORTAGE losses;
   - holder → receiver; status ACTIVE; `qty_g = received`;
   - status RECEIVED or RECEIVED_WITH_DISCREPANCY;
   - notify the sender.
4. Queries: `transfer.list` (`dir=incoming|outgoing`), `transfer.get`.
5. Tests: no partner → `E_PARTNER_REQUIRED`; receive math; double receive → conflict; a cancel after receive is rejected.

**Commit:** `feat(transfers): dispatch/receive with discrepancies [SDD §13.2]`

### P32 · Tenant-isolation matrix (R12, R15)
**When:** Day 7 · **Depends on:** P31
1. `test/isolation.matrix.test.ts`: seed orgs A, B, C (A–B partners, C unrelated). For **every** registered query and command (iterate the registry; fail the test if a new one has no matrix entry), assert what C can see and do with A's records: nothing (403/404). Assert that B sees only transfer-related lots. Assert that a flagged-investigation org sees the lot read-only and **cannot** change its status, qty or records (R15).
2. A helper `expectNoLeak(response, foreignIds)` scans JSON bodies for foreign UUIDs and codes.

**Acceptance:** the matrix covers 100% of registry entries (the test asserts this count).
**Commit:** `test(security): tenant isolation matrix over the whole registry [SDD R12, R15]`
