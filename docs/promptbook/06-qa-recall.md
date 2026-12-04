<!-- GENERATED from docs/promptbook/src/06-qa-recall.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 06 · QA, lineage, recall, passport, My Work (Days 13–15, 22–24 Dec)

### P45 · QA reviews, dossier, decision, quarantine
**When:** Day 13 · **SDD:** §13.3, R5, R13 · **Depends on:** P42
1. `qa.openReview(lotId, qtyUnderReviewG?)`: defaults to the lot qty; requires an APPROVED spec version (picked) and a SIGNED result set for that lot or one of its samples.
2. Query `qa.dossier(reviewId)`: declared vs received quantities, transfers, the sample, the order, the signed set with signer/submitter, the evaluator output, origin contributions (via the lineage query from P46; until then, stub it with direct parents) and evidence list.
3. `qa.decide` (**RESERVED**):
   - **R13**: if `ctx.user.id` declared or submitted the lot (or its source), throw `E_SOD_CREATOR_DECIDES`;
   - **R5**: Σ allocations = qty_under_review, each > 0 → else `E_DISPOSITION_SUM`;
   - reason ≥ 10 chars;
   - DISPOSE operation; child lots per allocation (ACCEPT→ACTIVE, QUARANTINE→QUARANTINED, REJECT→REJECTED) with codes `<PARENT>-A|-Q|-R` **only in the sandbox seed**; real lots use `nextCode`;
   - edges; parent DEPLETED; `evaluation_snapshot`; `dossier_snapshot_hash` = sha256 of the canonical JSON;
   - notify the sender org.
4. `qa.releaseQuarantine` / `qa.rejectQuarantine` (RESERVED).
5. Tests: R5 and R13 each; a snapshot hash stable for the same dossier; Copilot → prepare only.

**Commit:** `feat(qa): reviews, dossier, disposition as child lots [SDD §13.3, R5, R13]`

### P46 · Lineage CTEs, recall impact, investigations, recall
**When:** Day 14 · **SDD:** §12.5, §13.5, R15 · **Depends on:** P45
1. TypedSQL files `lineageUpstream.sql`, `lineageDownstream.sql` (recursive CTE, depth ≤ 50, columns lot_id, parent/child, qty_g, depth) and `recallImpact.sql`: the root ∪ ancestors ∪ all descendants of those ancestors, distinct, joined to lot (code, status, qty_g, holder_org_id, recalled_at) and the holder org name.
2. Query `lineage.trace(code, direction, depth ≤ 3 default)` → nodes + edges for React Flow, each node with the derived alert, holder name, material, qty, and a `contributionShare` to the focus. Shares come from the product of edge fractions; round to 1 decimal in percent.
3. Query `lineage.recallImpact(code)` → rows + `{ lots, orgs }` counts. In-process cache for 60 s per lot id, invalidated by any operation touching those lots.
4. `investigation.raise(rootLotId, reason)`:
   - the actor's org must appear in the lineage;
   - one OPEN flag per impacted lot not recalled (skip existing OPEN ones);
   - an audit per flag;
   - notifications to each holder and origin org, linking to `/app/trace/<root>`;
   - **no** status/qty changes (R15; assert this in the test).
5. `investigation.clear`: raising org or holder; status CLEARED.
6. `lot.recall` (**RESERVED**, holder QA only): sets `recalled_at`; terminal.
7. Performance test: seed 2,000 lots in a random DAG; `lineage.trace` and `recallImpact` p95 < 200 ms locally (log it in progress).

**Commit:** `feat(lineage): trace + recall impact CTEs, investigations, recall [SDD §12.5, §13.5, R15]`

### P47 · Passport, notifications, My Work queues
**When:** Day 15 · **SDD:** §12.7, §16.1, screens 06 and 29 · **Depends on:** P46
1. `passport.publish(lotId)` → slug = 10-char base32 (Crockford, no ambiguous chars) from crypto random bytes; `passport.revoke`.
2. `GET /api/public/passport/:slug`: returns **only** the whitelist fields of SDD §12.7. Test that no other key ever appears (snapshot of the key set). Tests are summarised by parameter group: Heavy metals, Physical, Microbial, Markers (map parameter codes → group in `packages/shared/src/paramGroups.ts`).
3. Notifications: `notify.ts` writes rows; `notification.list` (unread first, cursor); `notification.markRead`, `notification.markAllRead`.
4. `mywork.queue`: role-based sections **exactly** as screen 06's table, each `{ key, count, items (≤ 5) }`. Also return `investigationBanner` when any held lot has an OPEN flag.
5. `GET /api/public/live-lot`: the latest sandbox audit event touching a lot → `{ code, statusLabel, at }`. Cache 30 s.

**Commit:** `feat(passport,mywork): public passport whitelist, notifications, role queues [SDD §12.7]`
