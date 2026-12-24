# 09 · Lot detail — `/app/lots/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LotDetail.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LotDetail). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all members of the holder org; partners in an open investigation see the read-only partner view |
| Data | `lot.get`, `lot.history`, `lineage.trace(depth=2)`, `qa.list?lot=`, `testOrder.list?lot=` |

## Layout
1. **Header**: kicker = material (common · botanical · part · form, mono 11 uppercase); the 64 px specimen thumbnail (shell §5, with flag dot when flagged) + code in Geist Mono 28/500 + StatusBadge (a decided lot shows its disposition summary, e.g. "Rejected 150 kg · quarantined 29.5 kg"); a one-line holder + provenance sentence. Actions on the right: Trace, Request test, Publish passport, ⋯ (Recall [RESERVED, holder QA only], Amend declaration, Copy link).
2. **Alert banner** when an investigation flag is OPEN: inv tokens, dashed saffron, pulse dot, text "Investigation open. Raised by {org/you} on {date} after {reason}. {n} lots in {m} organisations flagged." + "Open trace →". Recalled lots show a solid saffron banner "Recalled on {date} by {org}" instead.
3. **Readout strip** (card, 5 readouts): On hand, Received (or Declared), Damaged in transit, Sampled, Origin (`SOURCE · site` or `DERIVED · n inputs`).
4. **MassBalanceBar** for the lot's own ledger: IN = received/declared; segments = children by disposition, damage, samples; status pill.
5. **Tabs** (URL `?tab=`): Overview, Lineage, Custody (n), Lab (n), QA (n), Evidence (n), History.
6. **Overview tab**: two columns — Lineage mini-graph (ancestors 2 levels left, focus, children right; focus node 2 px ink border + lime top bar; reject child saffron top bar) with "Open full graph →"; History card (Timeline component, 5 latest).

## Tabs content
- **Lineage**: full LineageGraph (component spec) limited to depth 3 both ways, contribution share on hover ("≈ 40% of this lot came from Collector A").
- **Custody**: transfers table (TR code, from → to, qty, status, dates) + holder history.
- **Lab**: test orders with pinned spec version, latest result set status, SpecEvalTable summary per order.
- **QA**: reviews with decision, allocation, reason, decider.
- **Evidence**: grid of evidence items (thumbnail or file icon, EvidenceBadge, uploaded by/at, supersede action).
- **History**: full Timeline with expandable before/after JSON.

## States
Loading: header skeleton + strip skeleton + tab skeleton. Not found → in-app 404 state. Foreign org without share → 403 state. DRAFT lots redirect to `/app/lots/[code]/edit`.

## Verification checklist
- [ ] Lineage mini-graph text is at least 11 px at every width (show fewer nodes instead of zooming out); the minimap appears only on the full Trace page.
- [ ] Header with 64 px thumbnail, mono code 28 px, disposition-aware StatusBadge and the 4 actions
- [ ] Investigation banner logic (open flag) and recalled banner
- [ ] 5-readout strip and lot-level MassBalanceBar
- [ ] 7 URL-synced tabs with counts
- [ ] Overview: mini lineage + 5-event timeline with VIA COPILOT badge
- [ ] Partner read-only view hides actions
- [ ] Dark mode via tokens only

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Header: specimen render fades in, lot code scrambles (MI-01), status badge pops; HUD leader lines draw to the 3 key readouts (MI-28, app variant 200 ms).
- MassBalanceBar MI-12; quantity numbers MI-02; status changes MI-11.
- Tabs MI-17. Timeline items fade up with 30 ms stagger on first open of the tab.
- Flag/investigation dots MI-22.
