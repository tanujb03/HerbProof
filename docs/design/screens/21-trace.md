# 21 · Trace / recall — `/app/trace/[code]` (loud moment 5)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Trace.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Trace). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER (any org in the lineage) |
| Commands | `lineage.trace`, `lineage.recallImpact`, `investigation.raise`, `lot.recall` (RESERVED, holder only) |

## Graph
""React Flow canvas 520 px tall inside an Igloo HUD (corner brackets, label "Upstream ← focus → downstream · depth n"), dot grid + contour lines. Nodes per LineageNode component. The recall path (focus → ancestors → sister lots) draws as animated saffron dashes (stroke 2, dash 6/6, offset animation 1 s linear) when the page loads: edges animate in sequence 120 ms apart (off under reduced motion). Segmented control Upstream / Downstream / Both; minimap bottom-right 160 × 100.

## Impact
Card "Impact · {n} lots · {m} organisations": table Lot, Holder, On hand, Alert, Contribution. Side card "What happens on raise" + Kalam aside "flags, not edits ↑". Actions: Export impact CSV, Raise investigation on {n} lots (danger, confirm dialog listing orgs to be notified). Recall appears only for lots the viewer's org holds.

## Verification checklist
- [ ] HUD frame + contour canvas
- [ ] Recall path animation sequence
- [ ] Impact table with contribution shares
- [ ] Raise dialog lists notified orgs; R15 copy
- [ ] Recall only for holder

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Graph enter: MI-23 (nodes and edges from the focus outward).
- Node text is at least 11 px at the default zoom. If the whole graph can't fit at that size, centre the focus lot and let the user pan; the graph fills at least 70% of the frame height or the frame shrinks to it. Node line 2 is the common name. Quantities always carry their unit.
- Dark theme: canvas background is the night-lab `bg-canvas` token (never React Flow's default near-black), with the contour lines visible; edge labels use dark chips.
- Recall simulation: impacted path draws in saffron, impacted nodes flash; the impacted-quantity total rolls (MI-02).
- Pan/zoom is direct (no easing); "fit view" eases 400 ms. MI-31 dwell sketch in the sandbox only.
