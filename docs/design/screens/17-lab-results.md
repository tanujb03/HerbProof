# 17 · Results entry — `/app/lab/orders/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LabResults.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LabResults). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_TECH |
| Commands | `resultSet.saveDraft` (autosave 800 ms), `resultSet.submit`, `resultSet.evaluate` (preview), `evidence.upload` |

## Layout
Header: kicker `TO-… · LOT · org`, title "Results entry", "Spec vN pinned on this order · demo values". Right: save status readout, version switcher (v1 · draft / v2 …), Save draft, Submit for signing.
Parameter grid (one row per spec parameter): Parameter + code, Limit (mono), Result input (mono right-aligned; accepts `< LOQ` syntax `<0.2`), Unit, Method, Not tested checkbox (+ reason popover), Live verdict (StatusBadge from `resultSet.evaluate` on the draft). NON_CONFORMING rows: inv background + 3 px saffron inset; MISSING rows: 3 px resin inset.
Below: CoA upload card; "Before you submit" card summarising missing required parameters and the line "You entered these results, so someone else must sign them."

## Verification checklist
- [ ] Grid mirrors spec parameters exactly
- [ ] Live verdict per row
- [ ] < LOQ input handling
- [ ] Autosave + version switcher
- [ ] Submit warns about MISSING

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Result rows: entering a value shows the spec band bar; the value marker slides to its position (240 ms). In-spec → MI-15 tick; out-of-spec → marker turns saffron + MI-16.
- Overall verdict chip flips (rotateX) when the last result is entered.
