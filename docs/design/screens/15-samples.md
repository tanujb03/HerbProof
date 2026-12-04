# 15 · Samples — `/app/samples`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Samples.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Samples). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | PROCESSOR, QA_MANAGER |
| Commands | `sample.list`, `sample.create`, `sample.send`, `testOrder.request` |

## Layout
Table: Sample code, From lot, Mass, Test order, Status, action (View order / Send to lab). Primary "Take a sample" opens a dialog: lot picker, sample mass QtyInput with live helper "Lot after sampling: x kg", checkbox "Request a test now" (chains into the test-order form: lab org, spec version select showing only APPROVED versions).

## Verification checklist
- [ ] Dialog helper updates live
- [ ] Chained test request uses approved spec versions only
- [ ] Sample mass leaves the lot balance

## Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sample tiles fade up (30 ms stagger); the sample ID scrambles in. Printing a label: the label card slides up 12 px and a "printed" stamp scales 1.4 → 1 (300 ms).
- Chain-of-custody steps fill sequentially (MI-17 style).
