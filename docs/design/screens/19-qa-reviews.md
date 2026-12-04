# 19 · QA reviews — `/app/qa/reviews`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `QaReviews.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-QaReviews). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER |
| Commands | `qa.list`, `qa.openReview` |

## Layout
Table: Review code (or — when none), Lot, Under review qty, Verdict (PASS/FAIL/INCOMPLETE text in ok/bad/warn fg), Status, action (Open dossier / Open review). Note under table about R13 and the disabled-button tooltip.

## Verification checklist
- [ ] Lists signed-results-without-review too
- [ ] R13 explanation on disabled actions

## Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Queue rows MI-09; a newly arrived review slides in at the top (y −8 → 0, 240 ms) with a lime left bar flash once.
- Decision buttons: MI-07; after a decision the row exits right (x 24, opacity 0, 200 ms).
