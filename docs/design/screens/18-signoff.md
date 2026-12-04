# 18 · Sign-off review — `/app/lab/signoff/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `SignOff.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-SignOff). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_SIGNATORY |
| Commands | `resultSet.sign` (RESERVED), `resultSet.return`, `resultSet.startAmendment` |

## Layout
Header with submitter line; actions Return to technician (reason dialog) and Sign result set. A lime "Two keys" banner explains SoD. If the viewer is the submitter, the Sign button is disabled with tooltip "You submitted this result set; another signatory must sign (E_SOD_SIGNER_IS_SUBMITTER)".
Left: SpecEvalTable with overall verdict chip. Right: Amendment diff (v(n-1) vs v(n), changed cells in ok-bg, "changed" mono tag). Sign dialog: statement + required checkbox "I reviewed every parameter and the attached CoA." + Sign.

## Verification checklist
- [ ] Two-keys banner and SoD-disabled state
- [ ] SpecEvalTable + amendment diff
- [ ] Sign dialog requires the checkbox
- [ ] Copilot can only open this screen (prepare card)

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Signature: the signature line draws (stroke-dashoffset, 600 ms) after confirm; the verdict stamp lands (scale 1.3 → 1, rotate −4° → −2°, 300 ms) with a soft thud (sound on).
- The RESERVED action button needs a 1.2 s press-and-hold: a lime ring fills around it; release early = ring drains back (300 ms).
