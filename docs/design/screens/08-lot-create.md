# 08 · Lot create (draft) — `/app/lots/new` and `/app/lots/[code]/edit` (DRAFT only)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LotNew.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | COLLECTOR, PROCESSOR, QA_MANAGER |
| Data | `lot.createDraft` / `lot.updateDraft` (DRAFT tier, autosave) · `lot.submit` (WRITE) · `material.search`, `site.list` · `evidence.upload` |

## 1. Layout: two columns (form 7 cols, preview 5 cols)
**Form (card, sections separated by dividers):**
1. **What** — Material (combobox: common name + botanical italic; recently used first), Plant part (select from the material's allowed parts), Form (select, exactly the API's `Form` enum: Fresh · Dried, whole · Cut · Powder · Other; labels from `lots.form.*`. No "Extract": an extract is a manufactured product, not a raw-material form), Cultivation (segmented: Wild-collected · Cultivated).
2. **How much** — QtyInput (kg, 3 decimals, unit switch kg/quintal; helper `= 120,000 g`), Package count (optional int), Package type (Bag / Sack / Drum / Box).
3. **Where and when** — Site (select + "Add site" inline dialog), Collection date (date picker, default today, not in the future), Collector name(s) (text, optional, for collector groups: "Recorded for women collectors' attribution", tooltip).
4. **Evidence** — a drop zone (dashed hairline 1.5 px, radius 6, 120 px tall, `upload-cloud` 24, "Drop photos or PDFs, or browse"; max 5 MB each, JPEG/PNG/WebP/PDF). Uploaded files list as rows: type icon, name, size mono, EvidenceBadge `Declared`, remove.
5. **Notes** — textarea (max 1000 chars, counter mono 11).

**Preview (sticky, top 80):** a "label preview" card: a large SpecimenChip `DRAFT` placeholder code ("Code assigned on submit"), material, qty in `text-num-lg`, site, date, and an EvidenceBadge row. Below it, a checklist of submit requirements (each with check/circle icons): Material ✓ · Quantity > 0 ✓ · Site ✓ · Date ✓.

## 2. Behaviour
- **Autosave** the draft 800 ms after the last change (`lot.updateDraft`; the first change calls `createDraft` and replaces the URL with `/app/lots/[code]/edit`). Status text next to the title: mono 11 "SAVED · 10:42" / "SAVING…" / "NOT SAVED · RETRY".
- Footer bar (sticky bottom, 64 px, bg card, top hairline): left "Discard draft" (ghost danger-text → confirm dialog); right secondary "Save and close", primary "Submit lot".
- **Submit** opens a confirm dialog with a readback list (material, part, form, `120.000 kg (one hundred twenty kilograms)`, site, date) and the warning: "After submitting, quantity can only change through operations." Buttons [Back] [Submit]. On success: toast "LOT-2026-000123 submitted." → lot detail page; Scramble animation on the new code in the header.
- Validation: zod schema from `@herbproof/shared` (`LotDraftInput`); errors shown inline + an error summary at the top on submit.

## 3. Verification checklist
- [ ] Five sections with exact fields; QtyInput with gram helper and kg/quintal switch.
- [ ] Autosave with status readout; URL replaced after first save.
- [ ] Sticky preview card with requirement checklist.
- [ ] Submit dialog readback (structured + spelled out); success toast + Scramble.
- [ ] Evidence limits enforced client- and server-side.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sections reveal step by step as fields complete (fade up 8 px). Autosave MI-14; field ticks MI-15; errors MI-16.
- Grams input: the formatted kg preview under it rolls (MI-02).
- Create success: the new lot code scrambles in on a lime toast (MI-20), then navigation to the lot detail (MI-18).
