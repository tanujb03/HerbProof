<!-- GENERATED from docs/promptbook/src/09-ui-screens.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 09 · UI screens

> Every prompt in this chapter has the same frame:
> 1. **Build** from the numbered steps and the inlined spec (they agree; the steps say *how*, the spec says *what*).
> 2. **Use** only the components from P51–P56 and tokens. If a component is missing, add it to `components/domain` with a test, not inline in the page.
> 3. **Verify** against the canvas artboard named in the prompt, in both themes, at 1440 px and 390 px wide. Fix visual drift; log anything you can't match in `docs/progress.md` → Design drift.
> 4. **Strings** go to `messages/*.json`; numbers use the formatters; the page publishes its Copilot context with `useCopilotContext({ route, record })` (a no-op hook until P77).

### P57 · Auth + invite screens
**When:** 14 Dec (after P56) · **Depends on:** P11, P13, P56 · **Artboards:** `Auth`, `Invite`
1. Routes: `(auth)/login`, `(auth)/signup`, `(auth)/forgot`, `(auth)/reset`, `(auth)/invite/[token]`.
2. The `(auth)` layout is dark by default: it sets `data-theme="dark"` on its wrapper unless the user explicitly chose light. Left panel 480 px; right panel `surface-paper` + contour SVG + a static specimen image `public/auth/specimen.avif` (render a placeholder with the resin gradient until P87 produces the real poster) + an Instrument Serif caption.
3. Forms use react-hook-form + zod schemas from `@herbproof/shared/schemas/auth.ts`. Better Auth client in `lib/auth/client.ts`.
4. The password meter: 4 segments, using the rule in the spec.
5. Cold API: the submit stays loading; after 4 s, show the helper "Waking the server… (free tier, up to a minute)".
6. Invite: fetch `/api/public/invites/:token`; handle the four states; accept → `invite.accept` → `/app/onboarding` or `/app`.

> **Inlined screen spec — `docs/design/screens/03-auth.md`** (verification copy lives in the repo and on the canvas)

#### 03 · Auth — `/login`, `/signup`, `/forgot`, `/reset`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Auth.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | dark night lab (#14160F + grid) by default; light available |
| Roles | Public |
| Influences | Lando (split layout, contour lines) · Igloo (mono readouts) |
| Data | Better Auth client: `signIn.email`, `signUp.email`, `forgetPassword`, `resetPassword` (base `/api/auth`) |

##### 1. Layout (≥ 1024)
```
┌───────────────────────────────┬──────────────────────────────────────────┐
│ HERBPROOF●            ← Site   │                                          │
│                               │   (static specimen render, AVIF,         │
│  Sign in                      │    resin block with root, 70% height,    │
│  Welcome back to the lab.     │    contour lines behind, readouts:       │
│                               │    LOT-2026-000123 · VERIFIED)           │
│  EMAIL  [                  ]  │                                          │
│  PASSWORD [               👁]  │                                          │
│  Forgot password?             │                                          │
│  [ Sign in            →    ]  │                                          │
│  ─────── or ───────           │                                          │
│  [ Try the sandbox instead ]  │                                          │
│                               │   "Every gram accounted for."  (serif)   │
│  New here? Create a workspace │                                          │
└───────────────────────────────┴──────────────────────────────────────────┘
```
- Left panel: 480 px fixed, padding 48, bg `#14160F` with the 24 px grid. Right panel: fills the rest, bg `frost` dark #1D2420, with the contour pattern (§2.5) and a centred static image `public/auth/specimen.avif` (no WebGL on auth pages). A bottom-left caption in Instrument Serif italic 32 px `#B4B5AC`.
- < 1024: the right panel is hidden; the left panel is centred at max-w 420.

##### 2. Forms
| Page | Title (`text-xl`) | Sub (`text-sm #B4B5AC`) | Fields | Primary |
|---|---|---|---|---|
| `/login` | Sign in | Welcome back to the lab. | Email, Password (show/hide toggle) | Sign in → |
| `/signup` | Create a workspace | Your organisation gets its own private records. | Full name, Email, Password (meter), Organisation name, Org type (select: Collector group / Aggregator / Processor / Lab / Manufacturer) | Create workspace → |
| `/forgot` | Reset password | We'll email you a link. | Email | Send link |
| `/reset?token=` | Choose a new password | — | New password (meter), Confirm | Set password |

- Inputs use the dark variant (bg `#1C1F16`, border `#383D2E`, text #EDEBE3). Labels are mono 11 uppercase `#B4B5AC`.
- **Password meter**: 4 segments, 4 px tall, gap 4; colour fills stone → resin → lime by score (zxcvbn-ts is too heavy, so use the rule: length ≥ 12 + 3 classes = 4). Helper text: "12+ characters. Mix letters, numbers, symbols."
- The sandbox button is secondary full-width → `/sandbox`.
- Emails in dev/free tier: the reset link is logged to the server console AND shown in the sandbox mailbox (`/app/notifications` for the dev user). SDD §17 has the reasoning: no paid email provider.
- `/forgot` success state: a lime check icon + "If an account exists for that email, a link is on its way." (never reveal whether the account exists).

##### 3. Validation and errors (zod v4)
- Email: valid format → "Enter a valid email address."
- Password: ≥ 12 chars → "Use at least 12 characters."
- Wrong credentials: a form-level error banner (saffron light style on dark: bg `rgba(255,106,19,.14)`, border saffron 45%) reading "Email or password is incorrect." Focus moves to the banner.
- Rate-limited (429): "Too many attempts. Try again in 5 minutes."
- Cold API: the submit button shows loading and after 4 s the helper text under it reads "Waking the server… (free tier, up to a minute)".

##### 4. Verification checklist
- [ ] Split layout with static specimen image and serif caption; no WebGL loaded on auth routes.
- [ ] All four forms with exact titles/subtitles/labels above; dark inputs; password show/hide + meter.
- [ ] Error banner focus management; 429 copy; cold-start helper after 4 s.
- [ ] Forgot never leaks account existence.
- [ ] Redirect after login: `?next=` param else `/app`.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Page enter: left specimen poster crossfades in 400 ms; form card fades up 8 px.
- Inputs: MI-15 tick on valid email; MI-16 on error. Submit: button shows a 3-dot loader in place of the label (width fixed).
- Success: MI-19 wipe into `/app`. Magic-link sent: the envelope icon draws its stroke (500 ms), then the copy focuses in.


> **Inlined screen spec — `docs/design/screens/04-invite.md`** (verification copy lives in the repo and on the canvas)

#### 04 · Invite accept — `/invite/[token]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Invite.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | dark night lab by default for auth; light available |
| Roles | Public (invited user) |
| Data | `GET /api/public/invites/:token` → `{orgName, orgType, role, inviterName, email, expiresAt, status}` · `POST /api/cmd/membership.acceptInvite {token, name?, password?}` |

##### Layout
Same split shell as 03-auth. Left panel content:
- Kicker mono 11 lime "INVITATION".
- Title `text-xl`: "Join **Aggregator & Processing Co.**" (the org name in 600).
- A readout block (3 rows, design-system Readout `md`, dark): `ROLE · PROCESSOR`, `INVITED BY · Meera K.`, `EXPIRES · 18 DEC 2026`.
- If the user is signed in with the matching email: a single accent button "Accept and continue →".
- If not signed in: the email is fixed (read-only input showing the invite email), plus Name and Password (if new) or Password (if an existing account). Primary "Accept invitation →".
- Signed in as a **different** email: a resin warning: "You're signed in as a@x.com. This invite is for b@y.com." + [Sign out and continue].

##### States
- Expired → stone StatusBadge "EXPIRED" + "Ask {inviterName} to send a new invite." No form.
- Already accepted → "This invite was already used." + [Go to sign in].
- Invalid token → the 404-style message (no physics): "This invite link isn't valid."

##### Verification checklist
- [ ] Three readouts (role, inviter, expiry); email locked to the invite.
- [ ] Four states: valid-new, valid-existing, wrong-account, expired/used/invalid.
- [ ] On accept → `/app/onboarding` if first org, else `/app`.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Invite card: tenant name scrambles in (MI-01); the role chip pops (spring). Accept → button press (MI-07) → MI-19 wipe into onboarding.

**Acceptance:** Playwright `auth.spec.ts`: sign up → onboarding; wrong password banner; invite accept.
**Commit:** `feat(web): auth and invite screens [screens 03, 04]`

### P58 · Onboarding
**When:** 14 Dec · **Depends on:** P57, P20, P21 · **Artboard:** `Onboarding`
1. `(auth)/onboarding/page.tsx`: a 4-step stepper with each step persisted (`org.update`, `site.create`, `member.invite` ×n, a catalog seed of defaults via `catalog.seedDefaults`; add that command if missing: it copies the 5 default materials + the demo spec template into the org).
2. Resume at the first incomplete step (derive it from the `me` + `site.list` + `org.members` counts).
3. The role select is filtered by org type (SDD §4.2).

> **Inlined screen spec — `docs/design/screens/05-onboarding.md`** (verification copy lives in the repo and on the canvas)

#### 05 · Onboarding — `/app/onboarding`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Onboarding.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | light (first workspace screen) |
| Roles | ORG_ADMIN of a new org |
| Data | `org.update`, `site.create`, `membership.invite` (bulk), `catalog.seedDefaults` |

##### Layout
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

##### Verification checklist
- [ ] 4-step stepper with exact visual states; per-step commands; resumable.
- [ ] Role select filtered by org type; GSTIN optional and pattern-checked.
- [ ] Success state with two CTAs; "Skip for now" goes to `/app` and onboarding is reachable from Settings.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Steps slide horizontally (x 24 → 0, fade, 240 ms); the step rail's lime fill grows to the new step (MI-17 style).
- Finishing: the first lot code scrambles in at the centre, then the page wipes (MI-19) to My Work.

**Commit:** `feat(web): onboarding stepper [screen 05]`

### P59 · My Work
**When:** 15 Dec (needs P47 data later; build against the query with mocked sections until then) · **Artboards:** `MyWork`, `MyWorkDark`
1. `app/app/page.tsx` → `features/mywork/MyWorkPage.tsx`.
2. Greeting by local time; readout strip (4 role counts, click → scroll to section); investigation banner; sections (max 5 rows each) per the role table; empty state per role.
3. Rows: SpecimenChip (flag dot) · title · subtitle · StatusBadge · age (`2d`, `3h`).

> **Inlined screen spec — `docs/design/screens/06-my-work.md`** (verification copy lives in the repo and on the canvas)

#### 06 · My Work — `/app`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWork.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | All |
| Data | `GET /api/q/mywork.queue` → `{ sections: [{ key, count, items: [{ kind, code, title, subtitle, status, dueAt?, href }] }] }` |

##### 1. Layout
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

##### 2. Empty state
EmptyState with sketch: "Nothing needs you right now." + a role-specific action (Collector: "Record a harvest"; Lab: "View all orders").

##### 3. Loading
Skeleton: the readout strip (4 blocks) + 2 section cards with 3 skeleton rows each.

##### 4. Verification checklist
- [ ] Header has thumbnail, bracket kicker and tick rule; rows show the common name first, botanical italic second; dates never wrap.
- [ ] Greeting by time; readout strip with role counts.
- [ ] Sections exactly per role table; max 5 rows; View all links.
- [ ] Investigation banner logic; empty and skeleton states.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Enter: greeting focuses in (MI-03 app); KPI tiles fade up with 30 ms stagger; each KPI number rolls from 0 (MI-02) on the first visit of the session only.
- Task rows: MI-09 hover; completing a task strikes through (line draws 240 ms), then the row collapses with opacity + translateY (not height) and the list reflows with Motion `layout` (the only allowed layout animation, 240 ms).
- Header specimen thumbnail tilts on hover (MI-10).

**Commit:** `feat(web): my work queues [screen 06]`

### P60 · Lots list
**When:** 14 Dec · **Depends on:** P22 · **Artboard:** `Lots`
1. `app/app/lots/page.tsx`: filter bar (search with 250 ms debounce, status multi-select default "not depleted", material combobox, site select, Investigation and Recalled toggles); URL-synced via `nuqs` or a small `useSearchParamsState`.
2. DataTable with 7 columns + selection; floating bulk bar (Merge selected → `/app/operations/new?type=merge&lots=…`, Request test).
3. CSV export of the loaded rows (max 500), client-side.

> **Inlined screen spec — `docs/design/screens/07-lots-list.md`** (verification copy lives in the repo and on the canvas)

#### 07 · Lots list — `/app/lots`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Lots.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | COLLECTOR, PROCESSOR, QA_MANAGER, ORG_ADMIN |
| Data | `GET /api/q/lot.list?status=&material=&site=&alert=&q=&cursor=&sort=` → `{items: LotRowDTO[], nextCursor}` |

##### 1. Header
Shell §5 header with kicker `[ INVENTORY ]` and tick rule. Title "Lots" · description "Everything your organisation holds or has held." · actions: primary "New lot" (`plus`) → `/app/lots/new`; secondary "Export CSV" (current filters, client-side from loaded pages; max 500 rows).

##### 2. Filter bar (sticky under the header, 48 px)
- Search input 280 px ("Code, material or site").
- Status: a multi-select popover with checkboxes for DRAFT, ACTIVE, IN_TRANSIT, QUARANTINED, REJECTED, DEPLETED. Default: everything except DEPLETED.
- Material: a combobox (`material.search`).
- Site: a select.
- Alert: a toggle chip "Under investigation" (saffron outline when on) and "Recalled".
- Active filters show as removable chips below (text-xs, `x` 12). A "Clear all" link.
- Filters sync to the URL query string.

##### 3. Table (DataTable, design system §9.12)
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

##### 3b. Density (v1.4)
- **Summary strip** between the header and the filter bar: 4 readouts for the whole org, not the current page: ON HAND (kg), ACTIVE, IN TRANSIT, FLAGGED (saffron value when > 0). Clicking a count applies that filter.
- **Master-detail** at ≥ 1280 px: the table (flex 3) with a sticky **preview rail** (320-360 px) on the right. The first row is selected by default; click or ↑/↓ selects (MI-09), Enter or a double-click opens the lot. The rail shows: thumbnail 48 + code mono 20 + StatusBadge, a one-line provenance sentence, 5 mono key/value rows (quantity, form, origin, holder, updated), the last 3 timeline events, and "Open lot →". With the rail open, hide Holder and Origin from the table.
- < 1280 px: no rail; a row click opens the lot.
- The full botanical name must be readable (no truncation at 1440): it wraps under the common name, and the part/form chip goes on its own line or into the rail.

##### 4. States
- Empty (no lots at all): sketch + "No lots yet. Record your first harvest." [New lot].
- Empty (filters): "No lots match these filters." [Clear filters].
- Loading: 8 skeleton rows with the column layout.

##### 5. Mobile (< 768)
Rows become cards: SpecimenChip + StatusBadge on row 1, material on row 2, qty + holder on row 3.

##### 6. Verification checklist
- [ ] Filters exactly as listed, URL-synced, DEPLETED hidden by default.
- [ ] Summary strip, preview rail with keyboard selection, tick rule and kicker.
- [ ] Seven columns (five with the rail open) with formats above; investigation dot and RECALLED badge.
- [ ] Bulk bar rules; CSV export; empty/filtered/loading states; mobile cards.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- First 12 rows fade up (20 ms stagger); the rest render instantly.
- MI-09 row hover + preview rail cross-fade; lot codes scramble only when they first enter the viewport.
- Filter chips: toggle = press + fill wipe from left (180 ms); result count rolls (MI-02).
- Sorting: rows re-order instantly; the sorted column header's arrow rotates 180° (180 ms).

**Commit:** `feat(web): lots list with filters, selection, export [screen 07]`

### P61 · Lot create (draft)
**When:** 14 Dec · **Depends on:** P22, P23 · **Artboard:** `LotNew`
1. `app/app/lots/new/page.tsx` and `app/app/lots/[code]/edit/page.tsx` (DRAFT only; others redirect to detail).
2. Autosave 800 ms after the last change: the first change → `lot.createDraft`, then `router.replace` to `/edit`; later changes → `lot.updateDraft` with `row_version`; status readout `SAVED · 10:42 | SAVING… | NOT SAVED · RETRY`.
3. Sticky preview card + submit checklist; footer bar (Discard → confirm; Save and close; Submit → readback dialog with the kg spelled out using `spellKg(grams, locale)` from `packages/shared/src/spell.ts`; write it now for en/hi/mr up to 999,999.999 kg with tests).
4. On success: toast + navigate to detail + Scramble on the code.

> **Inlined screen spec — `docs/design/screens/08-lot-create.md`** (verification copy lives in the repo and on the canvas)

#### 08 · Lot create (draft) — `/app/lots/new` and `/app/lots/[code]/edit` (DRAFT only)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LotNew.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Roles | COLLECTOR, PROCESSOR, QA_MANAGER |
| Data | `lot.createDraft` / `lot.updateDraft` (DRAFT tier, autosave) · `lot.submit` (WRITE) · `material.search`, `site.list` · `evidence.upload` |

##### 1. Layout: two columns (form 7 cols, preview 5 cols)
**Form (card, sections separated by dividers):**
1. **What** — Material (combobox: common name + botanical italic; recently used first), Plant part (select from the material's allowed parts), Form (select, exactly the API's `Form` enum: Fresh · Dried, whole · Cut · Powder · Other; labels from `lots.form.*`. No "Extract": an extract is a manufactured product, not a raw-material form), Cultivation (segmented: Wild-collected · Cultivated).
2. **How much** — QtyInput (kg, 3 decimals, unit switch kg/quintal; helper `= 120,000 g`), Package count (optional int), Package type (Bag / Sack / Drum / Box).
3. **Where and when** — Site (select + "Add site" inline dialog), Collection date (date picker, default today, not in the future), Collector name(s) (text, optional, for collector groups: "Recorded for women collectors' attribution", tooltip).
4. **Evidence** — a drop zone (dashed hairline 1.5 px, radius 6, 120 px tall, `upload-cloud` 24, "Drop photos or PDFs, or browse"; max 5 MB each, JPEG/PNG/WebP/PDF). Uploaded files list as rows: type icon, name, size mono, EvidenceBadge `Declared`, remove.
5. **Notes** — textarea (max 1000 chars, counter mono 11).

**Preview (sticky, top 80):** a "label preview" card: a large SpecimenChip `DRAFT` placeholder code ("Code assigned on submit"), material, qty in `text-num-lg`, site, date, and an EvidenceBadge row. Below it, a checklist of submit requirements (each with check/circle icons): Material ✓ · Quantity > 0 ✓ · Site ✓ · Date ✓.

##### 2. Behaviour
- **Autosave** the draft 800 ms after the last change (`lot.updateDraft`; the first change calls `createDraft` and replaces the URL with `/app/lots/[code]/edit`). Status text next to the title: mono 11 "SAVED · 10:42" / "SAVING…" / "NOT SAVED · RETRY".
- Footer bar (sticky bottom, 64 px, bg card, top hairline): left "Discard draft" (ghost danger-text → confirm dialog); right secondary "Save and close", primary "Submit lot".
- **Submit** opens a confirm dialog with a readback list (material, part, form, `120.000 kg (one hundred twenty kilograms)`, site, date) and the warning: "After submitting, quantity can only change through operations." Buttons [Back] [Submit]. On success: toast "LOT-2026-000123 submitted." → lot detail page; Scramble animation on the new code in the header.
- Validation: zod schema from `@herbproof/shared` (`LotDraftInput`); errors shown inline + an error summary at the top on submit.

##### 3. Verification checklist
- [ ] Five sections with exact fields; QtyInput with gram helper and kg/quintal switch.
- [ ] Autosave with status readout; URL replaced after first save.
- [ ] Sticky preview card with requirement checklist.
- [ ] Submit dialog readback (structured + spelled out); success toast + Scramble.
- [ ] Evidence limits enforced client- and server-side.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sections reveal step by step as fields complete (fade up 8 px). Autosave MI-14; field ticks MI-15; errors MI-16.
- Grams input: the formatted kg preview under it rolls (MI-02).
- Create success: the new lot code scrambles in on a lime toast (MI-20), then navigation to the lot detail (MI-18).

**Commit:** `feat(web): lot draft form with autosave and readback submit [screen 08]`

### P62 · Lot detail
**When:** 17 Dec (Day 8) · **Depends on:** P31, P46 for the lineage tab (render "available after P46" until then) · **Artboard:** `LotDetail`
1. `app/app/lots/[code]/page.tsx` with tabs via `?tab=`; header, alert banner, readout strip, lot MassBalanceBar, tab panels as specified.
2. Partner read-only view: hide every action, show a neutral ribbon "Shared with you through an open investigation".
3. History tab uses Timeline with expandable JSON.

> **Inlined screen spec — `docs/design/screens/09-lot-detail.md`** (verification copy lives in the repo and on the canvas)

#### 09 · Lot detail — `/app/lots/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LotDetail.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LotDetail). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all members of the holder org; partners in an open investigation see the read-only partner view |
| Data | `lot.get`, `lot.history`, `lineage.trace(depth=2)`, `qa.list?lot=`, `testOrder.list?lot=` |

##### Layout
1. **Header**: kicker = material (common · botanical · part · form, mono 11 uppercase); the 64 px specimen thumbnail (shell §5, with flag dot when flagged) + code in Geist Mono 28/500 + StatusBadge (a decided lot shows its disposition summary, e.g. "Rejected 150 kg · quarantined 29.5 kg"); a one-line holder + provenance sentence. Actions on the right: Trace, Request test, Publish passport, ⋯ (Recall [RESERVED, holder QA only], Amend declaration, Copy link).
2. **Alert banner** when an investigation flag is OPEN: inv tokens, dashed saffron, pulse dot, text "Investigation open. Raised by {org/you} on {date} after {reason}. {n} lots in {m} organisations flagged." + "Open trace →". Recalled lots show a solid saffron banner "Recalled on {date} by {org}" instead.
3. **Readout strip** (card, 5 readouts): On hand, Received (or Declared), Damaged in transit, Sampled, Origin (`SOURCE · site` or `DERIVED · n inputs`).
4. **MassBalanceBar** for the lot's own ledger: IN = received/declared; segments = children by disposition, damage, samples; status pill.
5. **Tabs** (URL `?tab=`): Overview, Lineage, Custody (n), Lab (n), QA (n), Evidence (n), History.
6. **Overview tab**: two columns — Lineage mini-graph (ancestors 2 levels left, focus, children right; focus node 2 px ink border + lime top bar; reject child saffron top bar) with "Open full graph →"; History card (Timeline component, 5 latest).

##### Tabs content
- **Lineage**: full LineageGraph (component spec) limited to depth 3 both ways, contribution share on hover ("≈ 40% of this lot came from Collector A").
- **Custody**: transfers table (TR code, from → to, qty, status, dates) + holder history.
- **Lab**: test orders with pinned spec version, latest result set status, SpecEvalTable summary per order.
- **QA**: reviews with decision, allocation, reason, decider.
- **Evidence**: grid of evidence items (thumbnail or file icon, EvidenceBadge, uploaded by/at, supersede action).
- **History**: full Timeline with expandable before/after JSON.

##### States
Loading: header skeleton + strip skeleton + tab skeleton. Not found → in-app 404 state. Foreign org without share → 403 state. DRAFT lots redirect to `/app/lots/[code]/edit`.

##### Verification checklist
- [ ] Lineage mini-graph text is at least 11 px at every width (show fewer nodes instead of zooming out); the minimap appears only on the full Trace page.
- [ ] Header with 64 px thumbnail, mono code 28 px, disposition-aware StatusBadge and the 4 actions
- [ ] Investigation banner logic (open flag) and recalled banner
- [ ] 5-readout strip and lot-level MassBalanceBar
- [ ] 7 URL-synced tabs with counts
- [ ] Overview: mini lineage + 5-event timeline with VIA COPILOT badge
- [ ] Partner read-only view hides actions
- [ ] Dark mode via tokens only

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Header: specimen render fades in, lot code scrambles (MI-01), status badge pops; HUD leader lines draw to the 3 key readouts (MI-28, app variant 200 ms).
- MassBalanceBar MI-12; quantity numbers MI-02; status changes MI-11.
- Tabs MI-17. Timeline items fade up with 30 ms stagger on first open of the tab.
- Flag/investigation dots MI-22.

**Commit:** `feat(web): lot detail with tabs, alerts, mass balance [screen 09]`

### P63 · Operations (merge, split, process)
**When:** 17 Dec · **Depends on:** P30 · **Artboard:** `Operations`
1. `app/app/operations/new/page.tsx?type=merge|split|process` renders one card; lot pickers query `lot.list` with `status=ACTIVE` and the holder = current org.
2. MassBalanceBar above submit; submit disabled until BALANCED; exact warn copy; errors from the server map to fields (`E_MASS_BALANCE` → the balance bar; `E_LOT_NOT_USABLE` → the picker row).
3. Success → toast + navigate.

> **Inlined screen spec — `docs/design/screens/10-12-operations.md`** (verification copy lives in the repo and on the canvas)

#### 10–12 · Operations — `/app/operations/new?type=merge|split|process`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Operations.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Operations). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | merge: PROCESSOR, QA_MANAGER · split: COLLECTOR, PROCESSOR, QA_MANAGER · process: PROCESSOR |
| Commands | `operation.merge`, `operation.split`, `operation.process` (WRITE, idempotency key per form mount) |

##### Shared rules
- Each operation is its own route with a single card form (canvas shows the three side by side). Inputs must be ACTIVE and held by the actor's org (R1, R6); pickers only list usable lots.
- The **MassBalanceBar** sits directly above the submit button and recomputes 100 ms after typing stops. Submit stays disabled until it reads BALANCED; the warn helper copy is: "Inputs and outputs differ by {x} kg. Record it as a loss or fix the quantities."
- All quantities are QtyInput (kg, 3 decimals, sent as integer grams). On success: toast "{CODE} created" and navigate to the new lot (merge/process) or the parent (split).

##### Merge
Rows of selected input lots (SpecimenChip + holder + qty mono). Same material only (picker filters). Whole inputs only. Output preview line `OUTPUT AGG-01 · 300.000 kg`. Button: "Merge {n} lots".

##### Split
Parent summary; output rows (label + QtyInput) with + Add output (max 10); remainder row (stays in parent; lime when 0). Button: "Split into {n} lots".

##### Process
Step chips (Clean, Dry, Grind, Sieve, Wash — toggle, ok style when on); output form select; output QtyInput; losses by category (Foreign matter, Moisture, Dust, Spillage, Other + note) with + Add loss. Button "Process".

##### Verification checklist
- [ ] Each route renders one card; three panels match the canvas
- [ ] MassBalanceBar gates submit; exact warn copy
- [ ] Pickers only show usable lots
- [ ] Integer-gram payloads; idempotency key
- [ ] Success toast + navigation

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Operation form: input → output split lines animate their segment widths with transform (MI-12). Yield % rolls (MI-02); a yield outside spec flips the readout to saffron with MI-16 shake once.
- Submitted operation: the new child lot chips pop in one by one (spring, 60 ms apart).

**Commit:** `feat(web): merge/split/process forms gated by mass balance [screens 10–12]`

### P64 · Transfers + receive
**When:** 17 Dec · **Depends on:** P31 · **Artboard:** `Transfers`

> **Inlined screen spec — `docs/design/screens/13-14-transfers.md`** (verification copy lives in the repo and on the canvas)

#### 13–14 · Transfers + receive — `/app/transfers`, `/app/transfers/[id]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Transfers.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Transfers). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | holder roles dispatch; receiver roles receive |
| Commands | `transfer.list`, `transfer.get`, `transfer.dispatch`, `transfer.cancel`, `transfer.receive` |

##### List
Tabs Incoming (count) / Outgoing. Table: Transfer (mono), Lot (SpecimenChip), Direction, Quantity, Status, Date. Primary action "Dispatch a lot" (dialog: lot picker of ACTIVE held lots, partner org select limited to ACTIVE partner links, readback confirm). Whole-lot transfers only.

##### Receive
Card with code + status; 3 readouts (Lot, From, Dispatched). Two QtyInputs: Received in good condition, Damaged. Computed Shortage row (warn tokens). Discrepancy note required if damaged or shortage > 0. Evidence upload. Buttons Cancel / "Receive" or "Receive with discrepancy" (label switches). Rule text: received + damaged ≤ dispatched.

##### Verification checklist
- [ ] Incoming/Outgoing tabs with counts
- [ ] Dispatch dialog filters partners
- [ ] Receive form computes shortage live and requires the note
- [ ] Button label switches on discrepancy

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Transfer route line: dashed line draws origin → destination (MI-23 style, 500 ms); the truck/parcel icon travels along it once on status change to IN_TRANSIT.
- Receive: the received quantity rolls; a mismatch triggers MI-16 on the variance field.

- Dispatch dialog: lot picker (ACTIVE, held) → partner select (ACTIVE partner links) → readback confirm.
- Receive page `app/app/transfers/[id]`: live shortage; the note is required when damaged or shortage > 0; the button label switches.
**Commit:** `feat(web): transfers list, dispatch, receive with discrepancy [screens 13–14]`

### P65 · Samples
**When:** 18 Dec · **Depends on:** P40 · **Artboard:** `Samples`

> **Inlined screen spec — `docs/design/screens/15-samples.md`** (verification copy lives in the repo and on the canvas)

#### 15 · Samples — `/app/samples`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Samples.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Samples). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | PROCESSOR, QA_MANAGER |
| Commands | `sample.list`, `sample.create`, `sample.send`, `testOrder.request` |

##### Layout
Table: Sample code, From lot, Mass, Test order, Status, action (View order / Send to lab). Primary "Take a sample" opens a dialog: lot picker, sample mass QtyInput with live helper "Lot after sampling: x kg", checkbox "Request a test now" (chains into the test-order form: lab org, spec version select showing only APPROVED versions).

##### Verification checklist
- [ ] Dialog helper updates live
- [ ] Chained test request uses approved spec versions only
- [ ] Sample mass leaves the lot balance

##### Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sample tiles fade up (30 ms stagger); the sample ID scrambles in. Printing a label: the label card slides up 12 px and a "printed" stamp scales 1.4 → 1 (300 ms).
- Chain-of-custody steps fill sequentially (MI-17 style).

**Commit:** `feat(web): samples and chained test request [screen 15]`

### P66 · Lab orders queue
**When:** 18 Dec · **Depends on:** P40 · **Artboard:** `LabOrders`

> **Inlined screen spec — `docs/design/screens/16-lab-orders.md`** (verification copy lives in the repo and on the canvas)

#### 16 · Lab orders queue — `/app/lab/orders`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LabOrders.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LabOrders). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_TECH, LAB_SIGNATORY |
| Commands | `testOrder.list`, `testOrder.accept`, `testOrder.reject` |

##### Layout
Tabs New / In progress / Returned / Signed with counts. Table: Order, Lot (SpecimenChip), Panel + pinned spec version, From org, Status, Date, actions (Accept / Reject on New; Open / Continue otherwise). Reject opens a reason dialog (≥ 10 chars).

##### Verification checklist
- [ ] Four tabs with counts
- [ ] Inline accept/reject on New
- [ ] Reject reason enforced

##### Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Kanban-like status columns: a moved card travels with Motion `layoutId` between columns (300 ms `--ease-in-out`); the column counters roll (MI-02).
- SLA timers tick each second without animation; under 2 h left, the timer gets the MI-22 pulse.

**Commit:** `feat(web): lab orders queue [screen 16]`

### P67 · Results entry
**When:** 20 Dec · **Depends on:** P41, P42 · **Artboard:** `LabResults`
1. A grid built from the pinned spec parameters (never hard-coded); a `< LOQ` parser (`<0.2` → `{ loq: 0.2, value: null }`); a Not tested checkbox + reason popover.
2. Live verdict: debounce 300 ms → `resultSet.evaluate({ draft })`.
3. Autosave (DRAFT tier), version switcher, CoA upload (P23), the "Before you submit" card.

> **Inlined screen spec — `docs/design/screens/17-lab-results.md`** (verification copy lives in the repo and on the canvas)

#### 17 · Results entry — `/app/lab/orders/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `LabResults.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-LabResults). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_TECH |
| Commands | `resultSet.saveDraft` (autosave 800 ms), `resultSet.submit`, `resultSet.evaluate` (preview), `evidence.upload` |

##### Layout
Header: kicker `TO-… · LOT · org`, title "Results entry", "Spec vN pinned on this order · demo values". Right: save status readout, version switcher (v1 · draft / v2 …), Save draft, Submit for signing.
Parameter grid (one row per spec parameter): Parameter + code, Limit (mono), Result input (mono right-aligned; accepts `< LOQ` syntax `<0.2`), Unit, Method, Not tested checkbox (+ reason popover), Live verdict (StatusBadge from `resultSet.evaluate` on the draft). NON_CONFORMING rows: inv background + 3 px saffron inset; MISSING rows: 3 px resin inset.
Below: CoA upload card; "Before you submit" card summarising missing required parameters and the line "You entered these results, so someone else must sign them."

##### Verification checklist
- [ ] Grid mirrors spec parameters exactly
- [ ] Live verdict per row
- [ ] < LOQ input handling
- [ ] Autosave + version switcher
- [ ] Submit warns about MISSING

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Result rows: entering a value shows the spec band bar; the value marker slides to its position (240 ms). In-spec → MI-15 tick; out-of-spec → marker turns saffron + MI-16.
- Overall verdict chip flips (rotateX) when the last result is entered.

**Commit:** `feat(web): results entry grid with live evaluation [screen 17]`

### P68 · Sign-off review
**When:** 20 Dec · **Depends on:** P41, P42 · **Artboard:** `SignOff`
1. Add route `app/app/lab/signoff/[code]/page.tsx` (queue stays at `/app/lab/signoff`).
2. SoD: if `me.id === resultSet.submitted_by`, disable Sign with the tooltip text from the spec.
3. The amendment diff compares v(n-1) and v(n) per parameter.

> **Inlined screen spec — `docs/design/screens/18-signoff.md`** (verification copy lives in the repo and on the canvas)

#### 18 · Sign-off review — `/app/lab/signoff/[code]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `SignOff.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-SignOff). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | LAB_SIGNATORY |
| Commands | `resultSet.sign` (RESERVED), `resultSet.return`, `resultSet.startAmendment` |

##### Layout
Header with submitter line; actions Return to technician (reason dialog) and Sign result set. A lime "Two keys" banner explains SoD. If the viewer is the submitter, the Sign button is disabled with tooltip "You submitted this result set; another signatory must sign (E_SOD_SIGNER_IS_SUBMITTER)".
Left: SpecEvalTable with overall verdict chip. Right: Amendment diff (v(n-1) vs v(n), changed cells in ok-bg, "changed" mono tag). Sign dialog: statement + required checkbox "I reviewed every parameter and the attached CoA." + Sign.

##### Verification checklist
- [ ] Two-keys banner and SoD-disabled state
- [ ] SpecEvalTable + amendment diff
- [ ] Sign dialog requires the checkbox
- [ ] Copilot can only open this screen (prepare card)

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- After signing: MI-33 verdict stamp (signature line, then SIGNED).
- No press-and-hold (decided 24 Dec): the dialog with its required checkbox is the gate. Holding would repeat it and is harder for keyboard and motor-impaired users.
- Phones: evaluation rows stack (parameter + result vs limit + verdict chip on one card), so every verdict is visible without sideways scrolling.

**Commit:** `feat(web): sign-off review with SoD and amendment diff [screen 18]`

### P69 · QA reviews + dossier + decision
**When:** 22 Dec (Day 13) · **Depends on:** P45 · **Artboards:** `QaReviews`, `QaDossier`

> **Inlined screen spec — `docs/design/screens/19-qa-reviews.md`** (verification copy lives in the repo and on the canvas)

#### 19 · QA reviews — `/app/qa/reviews`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `QaReviews.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-QaReviews). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER |
| Commands | `qa.list`, `qa.openReview` |

##### Layout
Table: Review code (or — when none), Lot, Under review qty, Verdict (PASS/FAIL/INCOMPLETE text in ok/bad/warn fg), Status, action (Open dossier / Open review). Note under table about R13 and the disabled-button tooltip.

##### Verification checklist
- [ ] Lists signed-results-without-review too
- [ ] R13 explanation on disabled actions

##### Density (v1.3)
- **Summary strip** under the header: 5 readouts (counts by status + one volume/turnaround figure), mono 24 px values, status-coloured where meaningful.
- **Master–detail**: the table on the left (flex 3), a sticky **preview rail** on the right (320–380 px): code (mono 20), a one-line context, 5–7 mono key/value rows, a guidance note where useful, and 1–2 actions. The first row is selected by default (`ok-bg` highlight); ↑/↓ moves the selection; Enter opens.
- Realistic volume in the sandbox seed: 10–14 rows on first load, with "Showing 12 of 38" + Load more.
- No decorative charts. Density comes from data and context.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Queue rows MI-09; a newly arrived review slides in at the top (y −8 → 0, 240 ms) with a lime left bar flash once.
- Decision buttons: MI-07; after a decision the row exits right (x 24, opacity 0, 200 ms).


> **Inlined screen spec — `docs/design/screens/20-qa-dossier.md`** (verification copy lives in the repo and on the canvas)

#### 20 · QA dossier + decision — `/app/qa/reviews/[id]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `QaDossier.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-QaDossier). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER (not the lot creator — R13) |
| Commands | `qa.dossier`, `qa.decide` (RESERVED), `investigation.raise` |

##### Layout
""Header with actions Trace lineage, Raise investigation (danger). Three evidence summary cards (Evidence, Lab, Origin with contribution shares). Verdict card (overall chip + only failing/missing rows + "Full evaluation →"). **DispositionAllocator** card: Accept / Quarantine / Reject rows, footer readouts, reason textarea (≥ 10 chars), effect note ("Creates three child lots…; this lot becomes DEPLETED. Human-only action."), Decide button disabled until remaining = 0.000 and the reason is valid.

##### Verification checklist
- [ ] Three summary cards
- [ ] Verdict card shows only failing rows
- [ ] DispositionAllocator rules (R5)
- [ ] Decide is RESERVED; Copilot gets a prepare card

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sections: standard fade-up (MI-18), no clip-path reveal (dropped 24 Dec).
- Evidence thumbnails tilt on hover (MI-10); opening one is a plain dialog.

- Decide uses a dialog that repeats the allocation (structured + spelled out) and the reason; on success, navigate to the parent lot (now DEPLETED) and show its children.
**Commit:** `feat(web): QA list, dossier, disposition decision [screens 19–20]`

### P70 · Trace / recall (loud moment 5)
**When:** 23 Dec (Day 14) · **Depends on:** P46 · **Artboard:** `Trace`
1. `app/app/trace/[code]/page.tsx`: LineageGraph in a HUD frame (four 16 px brackets in `--hud`, label top-left), dot grid + contour SVG background (generate 3–5 smooth iso-lines with `d3-contour` over seeded simplex noise, cached per code).
2. The recall path animation sequence is exactly as specified; under reduced motion it is static dashed.
3. Impact table + side card with the Kalam aside (load Kalam here).
4. Raise dialog lists the orgs to notify; R15 copy; Recall shown only for held lots.

> **Inlined screen spec — `docs/design/screens/21-trace.md`** (verification copy lives in the repo and on the canvas)

#### 21 · Trace / recall — `/app/trace/[code]` (loud moment 5)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Trace.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Trace). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | QA_MANAGER (any org in the lineage) |
| Commands | `lineage.trace`, `lineage.recallImpact`, `investigation.raise`, `lot.recall` (RESERVED, holder only) |

##### Graph
""React Flow canvas 520 px tall inside an Igloo HUD (corner brackets, label "Upstream ← focus → downstream · depth n"), dot grid + contour lines. Nodes per LineageNode component. The recall path (focus → ancestors → sister lots) draws as animated saffron dashes (stroke 2, dash 6/6, offset animation 1 s linear) when the page loads: edges animate in sequence 120 ms apart (off under reduced motion). Segmented control Upstream / Downstream / Both; minimap bottom-right 160 × 100.

##### Impact
Card "Impact · {n} lots · {m} organisations": table Lot, Holder, On hand, Alert, Contribution. Side card "What happens on raise" + Kalam aside "flags, not edits ↑". Actions: Export impact CSV, Raise investigation on {n} lots (danger, confirm dialog listing orgs to be notified). Recall appears only for lots the viewer's org holds.

##### Verification checklist
- [ ] HUD frame + contour canvas
- [ ] Recall path animation sequence
- [ ] Impact table with contribution shares
- [ ] Raise dialog lists notified orgs; R15 copy
- [ ] Recall only for holder

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Graph enter: MI-23 (nodes and edges from the focus outward).
- Node text is at least 11 px at the default zoom. If the whole graph can't fit at that size, centre the focus lot and let the user pan; the graph fills at least 70% of the frame height or the frame shrinks to it. Node line 2 is the common name. Quantities always carry their unit.
- Dark theme: canvas background is the night-lab `bg-canvas` token (never React Flow's default near-black), with the contour lines visible; edge labels use dark chips.
- Recall simulation: impacted path draws in saffron, impacted nodes flash; the impacted-quantity total rolls (MI-02).
- Pan/zoom is direct (no easing); "fit view" eases 400 ms. MI-31 dwell sketch in the sandbox only.

**Commit:** `feat(web): trace and recall graph with impact and investigations [screen 21]`

### P71 · Catalog, specs, sites
**When:** 13 Dec backend; UI 21 Dec (buffer day) · **Depends on:** P20, P21 · **Artboard:** `CatalogSpecs`

> **Inlined screen spec — `docs/design/screens/22-24-catalog-specs-sites.md`** (verification copy lives in the repo and on the canvas)

#### 22–24 · Catalog, specs, sites — `/app/catalog/materials`, `/app/catalog/specs/[id]`, `/app/sites`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `CatalogSpecs.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-CatalogSpecs). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | ORG_ADMIN, QA_MANAGER (specs approve: QA_MANAGER) |
| Commands | `material.search/create`, `spec.*`, `specVersion.createDraft/updateDraft/approve(RESERVED)/retire`, `spec.compare`, `site.list/create/update` |

##### Materials
Table Material (common + botanical italic), Part, Lots count; + Material dialog.

##### Specs
Version chips (draft / approved / retired), Compare v(n) ↔ v(n+1) (side-by-side diff), Approve (RESERVED). A warn banner "DEMO VALUES — not official pharmacopoeial limits" whenever `is_demo`. Parameter editor rows: Parameter, Code, Rule (MAX/MIN/RANGE/REPORT), Limit, Unit, Required. Note: approving retires the previous version; orders keep their pinned version.

##### Sites
Table Site, Type, District/State; no map (privacy).

##### Verification checklist
- [ ] Demo banner on demo specs
- [ ] Compare diff view
- [ ] Approve is RESERVED
- [ ] Sites without a map

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Tables MI-09. No band growth or pin drop (dropped 24 Dec).

**Commit:** `feat(web): materials, spec versions with compare/approve, sites [screens 22–24]`

### P72 · Records (notifications, Copilot log, audit) + Settings
**When:** 24 Dec for notifications/audit/settings; the Copilot log is filled in P81 · **Artboards:** `Records`, `Settings`

> **Inlined screen spec — `docs/design/screens/25-27-records.md`** (verification copy lives in the repo and on the canvas)

#### 25–27 · Notifications, Copilot log, audit — `/app/notifications`, `/app/copilot`, `/app/audit`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Records.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Records). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all; audit: ORG_ADMIN |
| Commands | `notification.list`, `copilot` task/step queries, `audit.list` |

##### Notifications
List rows: coloured dot by kind, title 13/500, subtitle, age; unread rows inv-bg; Mark all read.

##### Copilot log
Per task: steps with time (mono), what happened (heard / plan / confirm shown / confirmed + receipt / refused or prepared) and a badge. The confirmation token is never displayed.

##### Audit
Filters Actor, Command, Via (APP / COPILOT / SYSTEM), Date range; table Time, Actor, Command, Entity, Via. Rows expand to before/after JSON.

##### Verification checklist
- [ ] Unread styling
- [ ] Copilot steps never show the token
- [ ] Audit filters incl. Via

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Audit log rows appear instantly (no stagger: records are evidence, not show). No hash scramble (dropped 24 Dec).
- Export: button loading state, then the MI-15 tick.


> **Inlined screen spec — `docs/design/screens/28-settings.md`** (verification copy lives in the repo and on the canvas)

#### 28 · Settings — `/app/settings/{org,members,partners,profile}`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Settings.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Settings). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | ORG_ADMIN (org, members, partners); all (profile) |
| Commands | `org.update`, `member.*`, `partner.*`, profile update |

##### Layout
Tabs Organisation / Members / Partners / Profile. Members table with roles and Edit roles; Invite member. Partners: requests in/out, Accept / Revoke. Profile: **Appearance (Light / Dark / System)** saved to `hp.theme` and the profile, Language, Copilot voice replies toggle, Restart the Follow-the-lot tour, and the voice privacy note ("Voice uses your browser's speech engine. Where on-device recognition isn't available, audio is processed by the browser vendor.").

##### Verification checklist
- [ ] Appearance switch drives both modes app-wide
- [ ] Tour restart
- [ ] Voice privacy note verbatim

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Toggles: thumb slides 180 ms with spring; track colour `--dur-1`. Saved settings MI-14.
- Danger zone: confirming requires typing the name; the confirm button fills left→right as characters match.

**Commit:** `feat(web): notifications, audit, settings incl. appearance [screens 25–28]`

### P73 · Public passport
**When:** 24 Dec (Day 15) · **Depends on:** P47 · **Artboard:** `Passport`
1. `app/p/[slug]/page.tsx`: a server component, dynamic; fetch the public API server-side; `export const revalidate = 0`; set headers `Cache-Control: s-maxage=30, stale-while-revalidate=60` via `headers()` in a route segment config or middleware.
2. QR: server-side SVG via `qrcode` (`toString(url, { type: 'svg', margin: 0 })`), coloured with the `--fg` token, on `bg-card`.
3. The only client JS is the "Copy link" button (a small client component).
4. Light by default; dark respects `hp.theme`.

> **Inlined screen spec — `docs/design/screens/29-passport.md`** (verification copy lives in the repo and on the canvas)

#### 29 · Public passport — `/p/[slug]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Passport.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Passport). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light body + olive header band (dark mode: night-lab body) |
| Roles | public |
| Data | `GET /api/public/passport/:slug` (SDD §12.7 whitelist; dynamic SSR, CDN cache 60 s) |

##### Layout
""Olive band: logo + "Lot passport", synthetic badge (sandbox), material kicker, lot code in Unbounded 600 64 px, holder/issuer/published line, QR (links to this URL). Status banner overlapping the band: investigation (inv dashed), recalled (bad solid), verified (ok light) or none. Two cards: Origin (state/district, wild vs cultivated bar, collector-lot count), Process (ordered steps). Tests summary table per parameter group with result badge and evidence badge — **never raw values**. Disclaimer paragraph verbatim from the canvas. Actions: What is HerbProof?, Copy link.

##### Verification checklist
- [ ] Whitelist fields only; no raw values
- [ ] Three banner variants
- [ ] QR + copy link
- [ ] Disclaimer verbatim

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- MI-34 passport reveal.
- The 64 px specimen thumbnail (shell §5) sits left of the lot code in the band; 48 px on phones.
- Process: consecutive identical steps collapse into one line, e.g. "Received (3 lots) · by Aggregator & Processing Co."

**Acceptance:** Lighthouse on `/p/<sandbox slug>` ≥ 90 performance, ≥ 95 accessibility.
**Commit:** `feat(web): public passport page with QR [screen 29]`
