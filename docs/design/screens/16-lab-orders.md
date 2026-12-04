# 16 · Lab orders queue — `/app/lab/orders`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LabOrders.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LabOrders). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_TECH, LAB_SIGNATORY |
| Commands | `testOrder.list`, `testOrder.accept`, `testOrder.reject` |

## Layout
Tabs New / In progress / Returned / Signed with counts. Table: Order, Lot (SpecimenChip), Panel + pinned spec version, From org, Status, Date, actions (Accept / Reject on New; Open / Continue otherwise). Reject opens a reason dialog (≥ 10 chars).

## Verification checklist
- [ ] Four tabs with counts
- [ ] Inline accept/reject on New
- [ ] Reject reason enforced

## Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Kanban-like status columns: a moved card travels with Motion `layoutId` between columns (300 ms `--ease-in-out`); the column counters roll (MI-02).
- SLA timers tick each second without animation; under 2 h left, the timer gets the MI-22 pulse.
