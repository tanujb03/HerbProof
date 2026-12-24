# 07 · Lots list — `/app/lots`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Lots.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | COLLECTOR, PROCESSOR, QA_MANAGER, ORG_ADMIN |
| Data | `GET /api/q/lot.list?status=&material=&site=&alert=&q=&cursor=&sort=` → `{items: LotRowDTO[], nextCursor}` |

## 1. Header
Shell §5 header with kicker `[ INVENTORY ]` and tick rule. Title "Lots" · description "Everything your organisation holds or has held." · actions: primary "New lot" (`plus`) → `/app/lots/new`; secondary "Export CSV" (current filters, client-side from loaded pages; max 500 rows).

## 2. Filter bar (sticky under the header, 48 px)
- Search input 280 px ("Code, material or site").
- Status: a multi-select popover with checkboxes for DRAFT, ACTIVE, IN_TRANSIT, QUARANTINED, REJECTED, DEPLETED. Default: everything except DEPLETED.
- Material: a combobox (`material.search`).
- Site: a select.
- Alert: a toggle chip "Under investigation" (saffron outline when on) and "Recalled".
- Active filters show as removable chips below (text-xs, `x` 12). A "Clear all" link.
- Filters sync to the URL query string.

## 3. Table (DataTable, design system §9.12)
| Column | Width | Content |
|---|---|---|
| Code | 200 | SpecimenChip (with flag dot / RECALLED micro-badge) |
| Material | auto | common name 500 + botanical italic text-xs `#55574F` + part/form chip |
| Quantity | 140, right | mono `179.500 kg` |
| Status | 140 | StatusBadge |
| Holder | 180 | org name (own org shows "You") |
| Origin | 160 | `SOURCE · Nashik` or `DERIVED · 3 inputs` (mono 11) |
| Updated | 120, right | relative time mono 11, title attribute = absolute |
- Row click: see §3b. Sort by Updated (default desc), Quantity, Code.
- Selection checkboxes (left) enable bulk actions in a floating bar at the bottom: "Merge selected" (only if ≥ 2 ACTIVE lots of the same material) and "Request test".

## 3b. Density (v1.4)
- **Summary strip** between the header and the filter bar: 4 readouts for the whole org, not the current page: ON HAND (kg), ACTIVE, IN TRANSIT, FLAGGED (saffron value when > 0). Clicking a count applies that filter.
- **Master-detail** at ≥ 1280 px: the table (flex 3) with a sticky **preview rail** (320-360 px) on the right. The first row is selected by default; click or ↑/↓ selects (MI-09), Enter or a double-click opens the lot. The rail shows: thumbnail 48 + code mono 20 + StatusBadge, a one-line provenance sentence, 5 mono key/value rows (quantity, form, origin, holder, updated), the last 3 timeline events, and "Open lot →". With the rail open, hide Holder and Origin from the table.
- < 1280 px: no rail; a row click opens the lot.
- The full botanical name must be readable (no truncation at 1440): it wraps under the common name, and the part/form chip goes on its own line or into the rail.

## 4. States
- Empty (no lots at all): sketch + "No lots yet. Record your first harvest." [New lot].
- Empty (filters): "No lots match these filters." [Clear filters].
- Loading: 8 skeleton rows with the column layout.

## 5. Mobile (< 768)
Rows become cards: SpecimenChip + StatusBadge on row 1, material on row 2, qty + holder on row 3.

## 6. Verification checklist
- [ ] Filters exactly as listed, URL-synced, DEPLETED hidden by default.
- [ ] Summary strip, preview rail with keyboard selection, tick rule and kicker.
- [ ] Seven columns (five with the rail open) with formats above; investigation dot and RECALLED badge.
- [ ] Bulk bar rules; CSV export; empty/filtered/loading states; mobile cards.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- First 12 rows fade up (20 ms stagger); the rest render instantly.
- MI-09 row hover + preview rail cross-fade; lot codes scramble only when they first enter the viewport.
- Filter chips: toggle = press + fill wipe from left (180 ms); result count rolls (MI-02).
- Sorting: rows re-order instantly; the sorted column header's arrow rotates 180° (180 ms).
