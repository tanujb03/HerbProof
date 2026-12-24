# 06 · My Work — `/app`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWork.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | All |
| Data | `GET /api/q/mywork.queue` → `{ sections: [{ key, count, items: [{ kind, code, title, subtitle, status, dueAt?, href }] }] }` |

## 1. Layout
- Header (shell §5: thumbnail, tick rule, header readouts HELD kg / FLAGGED lots / DUE TODAY): kicker `[ MY WORK ]` · title "Good morning, Meera" (time-based: morning < 12, afternoon < 17, evening) · description: "{n} things need you today."
- **Readout strip** (4 readouts in a row, bordered card, dividers between): role-dependent counts, each Readout `lg` with a label. Clicking one scrolls to its section.
- **Sections**: one card per section in role order. Card header: title text-lg + count pill + "View all →" link. Body: up to 5 rows (52 px each): kind icon 18 · code as SpecimenChip/mono · title text-sm 500 · subtitle text-xs `#55574F` · StatusBadge · age in mono 11 (`3h`, `2d`) · `chevron-right`.

| Role | Sections (in order) |
|---|---|
| COLLECTOR | Draft lots to submit · Incoming transfers to receive · Recently submitted |
| PROCESSOR | Incoming transfers · Lots ready to process · Samples to send · Test orders awaiting lab |
| LAB_TECH | New test orders to accept · In progress · Returned to me |
| LAB_SIGNATORY | Awaiting my signature · Amendments in progress |
| QA_MANAGER | QA reviews open · Signed results without a review · Open investigations (flags on lots I hold) · Quarantined lots |
| ORG_ADMIN | Pending invites · Partner requests · Specs in draft |

- Multi-role users: sections are merged and de-duplicated, ordered by the table order of their first role.
- **Investigation banner** (top, if any flag is open on a lot this org holds): a full-width saffron-light card with a pulse dot: "**PWD-01B is under investigation.** Raised by Manufacturer X QA on 14 Dec. Review the trace." [Open trace →].

## 2. Empty state
EmptyState with sketch: "Nothing needs you right now." + a role-specific action (Collector: "Record a harvest"; Lab: "View all orders").

## 3. Loading
Skeleton: the readout strip (4 blocks) + 2 section cards with 3 skeleton rows each.

## 4. Verification checklist
- [ ] Header has thumbnail, bracket kicker and tick rule; rows show the common name first, botanical italic second; dates never wrap.
- [ ] Greeting by time; readout strip with role counts.
- [ ] Sections exactly per role table; max 5 rows; View all links.
- [ ] Investigation banner logic; empty and skeleton states.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Enter: greeting focuses in (MI-03 app); KPI tiles fade up with 30 ms stagger; each KPI number rolls from 0 (MI-02) on the first visit of the session only.
- Task rows: MI-09 hover; completing a task strikes through (line draws 240 ms), then the row collapses with opacity + translateY (not height) and the list reflows with Motion `layout` (the only allowed layout animation, 240 ms).
- Header specimen thumbnail tilts on hover (MI-10).
