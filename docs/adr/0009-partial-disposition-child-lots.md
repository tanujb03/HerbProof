# ADR-0009: Partial disposition as child lots

- **Status:** Accepted
- **Date:** 2026-12-06
- **SDD refs:** §9.2 qa_review / disposition_allocation, §13.3, §27.1, R5, R13

## Context
A QA review often splits a lot. For example, 150 kg is accepted, 20 kg of damp bags is quarantined and 9.5 kg is rejected. Lot statuses are single values, and quantities must keep balancing exactly (R2), so a status can't apply to "part of a lot". Lineage, recall impact and the passport must also be able to tell later which kilograms were accepted and which weren't.

## Decision
`qa.decide` (RESERVED) splits the quantity under review into **one child lot per allocation kind** through a DISPOSE operation:
- **Status by kind:** ACCEPT → ACTIVE, QUARANTINE → QUARANTINED, REJECT → REJECTED.
- **Lineage:** each child gets an edge from the parent.
- **The parent:** keeps any quantity outside the review, and becomes DEPLETED if none is left.
- **Quantity rules:** the ledger's `planDispose`. R5: Σ allocations = qty_under_review, each > 0, else `E_DISPOSITION_SUM`. Each kind appears at most once.
- **Real codes:** the children get normal `LOT-…` codes. `<PARENT>-A|-Q|-R` is used only by the sandbox seed.
- **What the review stores:** the evaluation snapshot and `dossier_snapshot_hash`, the sha256 of the canonical dossier JSON. A decider may send the hash they saw, and a changed dossier is then refused.
- **Quarantined children:** they leave quarantine only through a **new QA review** on that lot, decided by the RESERVED `qa.releaseQuarantine` (→ ACTIVE) or `qa.rejectQuarantine` (→ REJECTED), with a reason and the dossier hash read back. Release also needs new evidence or newly signed results since the quarantine decision (SDD §13.3, v1.4.3).

## Alternatives considered
| Option | Pros | Cons | Why not |
|---|---|---|---|
| One status for the whole lot | Simplest | Can't represent "accept most, reject the damp bags"; forces an all-or-nothing call or a manual split first | Loses the real decision |
| Per-lot "sub-quantities by status" columns | No new lots | Every query, balance and passport must understand partial states; lineage can't follow the accepted part | Complex everywhere, weak lineage |
| **Child lots via a DISPOSE operation (chosen)** | Reuses operations, ledger, edges, codes and statuses unchanged; the property test already covers dispose; recall and the passport follow the accepted child | More lots | — |

## Consequences
- **Lineage:** downstream lineage starts from the accepted child, and the passport (P47) shows that child.
- **R13 (segregation of duties):**
  - Whoever declared or submitted the lot or any of its sources can't decide it.
  - Operations make their performer the declarer of derived lots, so a processor can't approve their own output.
  - Exception: child lots of a disposition are "declared" by the QA decider, and that doesn't count. The same QA manager may therefore release a quarantine they set, while the lot's production ancestors still count. The exception is bounded: a release needs a new review, its dossier hash and new evidence or results, never one click (v1.4.3).
- **Watch for:** reviews that need more than three kinds (e.g. "accept for extraction only"). That would need a new kind and status, not a different design.

## Verification
- `apps/api/test/qa.test.ts`:
  - R5 sums, a partial review keeping the rest, child statuses, codes, edges, a DEPLETED parent;
  - snapshot hash stability and the changed-dossier refusal;
  - R13 for declarer, submitter and source declarer;
  - the RESERVED Copilot refusal, and quarantine release/reject.
- `apps/api/src/modules/operations/operations.prop.test.ts` (dispose in random sequences).
- Checked 6 Dec 2026.
