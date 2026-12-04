# 10–12 · Operations — `/app/operations/new?type=merge|split|process`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Operations.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Operations). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | merge: PROCESSOR, QA_MANAGER · split: COLLECTOR, PROCESSOR, QA_MANAGER · process: PROCESSOR |
| Commands | `operation.merge`, `operation.split`, `operation.process` (WRITE, idempotency key per form mount) |

## Shared rules
- Each operation is its own route with a single card form (canvas shows the three side by side). Inputs must be ACTIVE and held by the actor's org (R1, R6); pickers only list usable lots.
- The **MassBalanceBar** sits directly above the submit button and recomputes 100 ms after typing stops. Submit stays disabled until it reads BALANCED; the warn helper copy is: "Inputs and outputs differ by {x} kg. Record it as a loss or fix the quantities."
- All quantities are QtyInput (kg, 3 decimals, sent as integer grams). On success: toast "{CODE} created" and navigate to the new lot (merge/process) or the parent (split).

## Merge
Rows of selected input lots (SpecimenChip + holder + qty mono). Same material only (picker filters). Whole inputs only. Output preview line `OUTPUT AGG-01 · 300.000 kg`. Button: "Merge {n} lots".

## Split
Parent summary; output rows (label + QtyInput) with + Add output (max 10); remainder row (stays in parent; lime when 0). Button: "Split into {n} lots".

## Process
Step chips (Clean, Dry, Grind, Sieve, Wash — toggle, ok style when on); output form select; output QtyInput; losses by category (Foreign matter, Moisture, Dust, Spillage, Other + note) with + Add loss. Button "Process".

## Verification checklist
- [ ] Each route renders one card; three panels match the canvas
- [ ] MassBalanceBar gates submit; exact warn copy
- [ ] Pickers only show usable lots
- [ ] Integer-gram payloads; idempotency key
- [ ] Success toast + navigation

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Operation form: input → output split lines animate their segment widths with transform (MI-12). Yield % rolls (MI-02); a yield outside spec flips the readout to saffron with MI-16 shake once.
- Submitted operation: the new child lot chips pop in one by one (spring, 60 ms apart).
