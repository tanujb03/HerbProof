# 05 · Onboarding — `/app/onboarding`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Onboarding.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | light (first workspace screen) |
| Roles | ORG_ADMIN of a new org |
| Data | `org.update`, `site.create`, `membership.invite` (bulk), `catalog.seedDefaults` |

## Layout
- A full-page centred column (max-w 640), no sidebar. A top bar shows only the logo and "Skip for now" (ghost) at the right.
- **Stepper** (4 steps) at the top: horizontal; each step is a 24 px circle (mono number) + label text-sm. Done = lime fill + ink check; current = ink fill + cream number; future = hairline outline. Connectors are 1 px lines that turn ink when done.

| Step | Title | Content | Primary |
|---|---|---|---|
| 1 | Your organisation | Org name (prefilled), Org type (select), State (select: Indian states list, `packages/shared/src/geo/states.ts`), GSTIN (optional, pattern-validated, `^[0-9]{2}[A-Z0-9]{13}$`) | Continue |
| 2 | First site | Site name, Type (Forest collection / Warehouse / Processing unit / Laboratory / Factory), District, Village/town; a small note "You can add more later." | Continue |
| 3 | Invite your team | Repeating rows: email + role select (roles valid for this org type only, SDD §4); [+ Add another]; max 10 | Send invites / "Skip" link |
| 4 | Starter catalog | A checklist of default materials (Ashwagandha root, Shatavari root, Guduchi stem, Amla fruit, Brahmi herb) and default spec template "API-style heavy metals + microbial (demo)" | Finish → |

- After Finish: a full-card success state with a herbarium sketch (96 px), "You're set up." and two buttons: primary "Record your first lot" → `/app/lots/new`; secondary "Go to My Work".
- Progress is persisted per step (each step calls its command), so refreshing resumes at the first incomplete step.

## Verification checklist
- [ ] 4-step stepper with exact visual states; per-step commands; resumable.
- [ ] Role select filtered by org type; GSTIN optional and pattern-checked.
- [ ] Success state with two CTAs; "Skip for now" goes to `/app` and onboarding is reachable from Settings.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Steps slide horizontally (x 24 → 0, fade, 240 ms); the step rail's lime fill grows to the new step (MI-17 style).
- Finishing: the first lot code scrambles in at the centre, then the page wipes (MI-19) to My Work.
