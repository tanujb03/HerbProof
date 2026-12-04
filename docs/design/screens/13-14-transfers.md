# 13–14 · Transfers + receive — `/app/transfers`, `/app/transfers/[id]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Transfers.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Transfers). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | holder roles dispatch; receiver roles receive |
| Commands | `transfer.list`, `transfer.get`, `transfer.dispatch`, `transfer.cancel`, `transfer.receive` |

## List
Tabs Incoming (count) / Outgoing. Table: Transfer (mono), Lot (SpecimenChip), Direction, Quantity, Status, Date. Primary action "Dispatch a lot" (dialog: lot picker of ACTIVE held lots, partner org select limited to ACTIVE partner links, readback confirm). Whole-lot transfers only.

## Receive
Card with code + status; 3 readouts (Lot, From, Dispatched). Two QtyInputs: Received in good condition, Damaged. Computed Shortage row (warn tokens). Discrepancy note required if damaged or shortage > 0. Evidence upload. Buttons Cancel / "Receive" or "Receive with discrepancy" (label switches). Rule text: received + damaged ≤ dispatched.

## Verification checklist
- [ ] Incoming/Outgoing tabs with counts
- [ ] Dispatch dialog filters partners
- [ ] Receive form computes shortage live and requires the note
- [ ] Button label switches on discrepancy

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Transfer route line: dashed line draws origin → destination (MI-23 style, 500 ms); the truck/parcel icon travels along it once on status change to IN_TRANSIT.
- Receive: the received quantity rolls; a mismatch triggers MI-16 on the variance field.
