# 20 · QA dossier + decision — `/app/qa/reviews/[id]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `QaDossier.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-QaDossier). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER (not the lot creator — R13) |
| Commands | `qa.dossier`, `qa.decide` (RESERVED), `investigation.raise` |

## Layout
""Header with actions Trace lineage, Raise investigation (danger). Three evidence summary cards (Evidence, Lab, Origin with contribution shares). Verdict card (overall chip + only failing/missing rows + "Full evaluation →"). **DispositionAllocator** card: Accept / Quarantine / Reject rows, footer readouts, reason textarea (≥ 10 chars), effect note ("Creates three child lots…; this lot becomes DEPLETED. Human-only action."), Decide button disabled until remaining = 0.000 and the reason is valid.

## Verification checklist
- [ ] Three summary cards
- [ ] Verdict card shows only failing rows
- [ ] DispositionAllocator rules (R5)
- [ ] Decide is RESERVED; Copilot gets a prepare card

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sections open like dossier tabs: the content reveals with clip-path top → bottom (300 ms).
- Evidence thumbnails tilt on hover (MI-10); opening one zooms from its thumbnail (shared-element, 300 ms).
