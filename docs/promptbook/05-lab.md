<!-- GENERATED from docs/promptbook/src/05-lab.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 05 · Lab (Days 9–11, 18–20 Dec; 21 Dec is buffer)

### P40 · Samples and test orders
**When:** Day 9 · **SDD:** §9.2 sample, test_order; §10 TestOrder · **Depends on:** P31
1. `sample.create`: lot usable (R6) and held; `qty_g > 0` and ≤ lot qty; SAMPLE operation (input = lot qty consumed, output none, the sample counts in the balance); decrements the lot; code `SMP-…`.
2. `sample.send`: status SENT; links to a test order.
3. `testOrder.request`:
   - from a sample, lab org (partner link required), spec version **APPROVED only** → else `E_SPEC_NOT_APPROVED`;
   - pins `spec_version_id`; code `TO-…`;
   - `testOrder.retest(parentId, reason)` creates a child order.
4. `testOrder.accept` / `testOrder.reject(reason ≥ 10 chars)`: lab roles of the lab org.
5. Queries: `sample.list`, `testOrder.list` (tab filters: new / in progress / returned / signed), `testOrder.get`.
6. Tests: unapproved spec, a non-partner lab, sample > lot qty, accept by a non-lab org → 403.

**Commit:** `feat(lab): samples and test orders with pinned spec versions [SDD §9.2, §10]`

### P41 · Result sets, segregation of duties, amendments
**When:** Day 10 · **SDD:** §10 ResultSet, §13.4, R3, R4 · **Depends on:** P40, P23
1. `resultSet.saveDraft` (DRAFT): creates or updates v1 (or the open amendment version); results per parameter (`value_num` or `value_text`, `unit`, `method`, `lod`, `loq`, `not_tested` + `remark`). The order moves to IN_PROGRESS on the first save.
2. `resultSet.submit`: requires a CoA evidence id; sets `submitted_by`; order → SUBMITTED.
3. `resultSet.return(reason)`: SUBMITTED → RETURNED → editable again as DRAFT (same version).
4. `resultSet.sign` (**RESERVED**): R4 → if `signer === submitted_by`, throw `E_SOD_SIGNER_IS_SUBMITTER`; sets SIGNED; the order → SIGNED; when amending, the previous version → SUPERSEDED; notify the requesting org.
5. `resultSet.startAmendment(reason)` (LAB_SIGNATORY): creates version n+1 as DRAFT, copied from n.
6. Tests: R4; editing a SIGNED set → DB trigger error (R3); the amendment flow keeps v1 SIGNED until v2 is signed; Copilot sign → `E_RESERVED_HUMAN_ONLY`.

**Commit:** `feat(lab): result sets, SoD signing, amendments [SDD §13.4, R3, R4, R11]`

### P42 · Spec evaluator
**When:** Day 11 · **SDD:** §12.6, R9 · **Depends on:** P41
1. Pure `modules/lab/evaluator.ts` → `evaluate(params, results)` → `{ overall: 'PASS'|'FAIL'|'INCOMPLETE', specVersionId, rows: [{ code, name, verdict, value, unit, limit, rule }] }`. Implement **exactly** the rules in SDD §12.6, including `< LOQ` and the unit/method mismatch → INCONCLUSIVE.
2. The `rule` string format: `MAX ≤ 10.0 · v2`, `MIN ≥ 2.0 · v2`, `RANGE 5.0–8.0 · v2`, `REPORT_ONLY · v2`, `LOQ 0.2 ≤ max · v2`.
3. Query `resultSet.evaluate({ resultSetId | draft })` uses the latest SIGNED set, or the draft for preview.
4. Table-driven unit tests: at least 25 cases covering every branch.

**Commit:** `feat(lab): spec evaluator with explicit rules [SDD §12.6, R9]`
