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
{{EMBED:screen:03-auth.md}}
{{EMBED:screen:04-invite.md}}
**Acceptance:** Playwright `auth.spec.ts`: sign up → onboarding; wrong password banner; invite accept.
**Commit:** `feat(web): auth and invite screens [screens 03, 04]`

### P58 · Onboarding
**When:** 14 Dec · **Depends on:** P57, P20, P21 · **Artboard:** `Onboarding`
1. `(auth)/onboarding/page.tsx`: a 4-step stepper with each step persisted (`org.update`, `site.create`, `member.invite` ×n, a catalog seed of defaults via `catalog.seedDefaults`; add that command if missing: it copies the 5 default materials + the demo spec template into the org).
2. Resume at the first incomplete step (derive it from the `me` + `site.list` + `org.members` counts).
3. The role select is filtered by org type (SDD §4.2).
{{EMBED:screen:05-onboarding.md}}
**Commit:** `feat(web): onboarding stepper [screen 05]`

### P59 · My Work
**When:** 15 Dec (needs P47 data later; build against the query with mocked sections until then) · **Artboards:** `MyWork`, `MyWorkDark`
1. `app/app/page.tsx` → `features/mywork/MyWorkPage.tsx`.
2. Greeting by local time; readout strip (4 role counts, click → scroll to section); investigation banner; sections (max 5 rows each) per the role table; empty state per role.
3. Rows: SpecimenChip (flag dot) · title · subtitle · StatusBadge · age (`2d`, `3h`).
{{EMBED:screen:06-my-work.md}}
**Commit:** `feat(web): my work queues [screen 06]`

### P60 · Lots list
**When:** 14 Dec · **Depends on:** P22 · **Artboard:** `Lots`
1. `app/app/lots/page.tsx`: filter bar (search with 250 ms debounce, status multi-select default "not depleted", material combobox, site select, Investigation and Recalled toggles); URL-synced via `nuqs` or a small `useSearchParamsState`.
2. DataTable with 7 columns + selection; floating bulk bar (Merge selected → `/app/operations/new?type=merge&lots=…`, Request test).
3. CSV export of the loaded rows (max 500), client-side.
{{EMBED:screen:07-lots-list.md}}
**Commit:** `feat(web): lots list with filters, selection, export [screen 07]`

### P61 · Lot create (draft)
**When:** 14 Dec · **Depends on:** P22, P23 · **Artboard:** `LotNew`
1. `app/app/lots/new/page.tsx` and `app/app/lots/[code]/edit/page.tsx` (DRAFT only; others redirect to detail).
2. Autosave 800 ms after the last change: the first change → `lot.createDraft`, then `router.replace` to `/edit`; later changes → `lot.updateDraft` with `row_version`; status readout `SAVED · 10:42 | SAVING… | NOT SAVED · RETRY`.
3. Sticky preview card + submit checklist; footer bar (Discard → confirm; Save and close; Submit → readback dialog with the kg spelled out using `spellKg(grams, locale)` from `packages/shared/src/spell.ts`; write it now for en/hi/mr up to 999,999.999 kg with tests).
4. On success: toast + navigate to detail + Scramble on the code.
{{EMBED:screen:08-lot-create.md}}
**Commit:** `feat(web): lot draft form with autosave and readback submit [screen 08]`

### P62 · Lot detail
**When:** 17 Dec (Day 8) · **Depends on:** P31, P46 for the lineage tab (render "available after P46" until then) · **Artboard:** `LotDetail`
1. `app/app/lots/[code]/page.tsx` with tabs via `?tab=`; header, alert banner, readout strip, lot MassBalanceBar, tab panels as specified.
2. Partner read-only view: hide every action, show a neutral ribbon "Shared with you through an open investigation".
3. History tab uses Timeline with expandable JSON.
{{EMBED:screen:09-lot-detail.md}}
**Commit:** `feat(web): lot detail with tabs, alerts, mass balance [screen 09]`

### P63 · Operations (merge, split, process)
**When:** 17 Dec · **Depends on:** P30 · **Artboard:** `Operations`
1. `app/app/operations/new/page.tsx?type=merge|split|process` renders one card; lot pickers query `lot.list` with `status=ACTIVE` and the holder = current org.
2. MassBalanceBar above submit; submit disabled until BALANCED; exact warn copy; errors from the server map to fields (`E_MASS_BALANCE` → the balance bar; `E_LOT_NOT_USABLE` → the picker row).
3. Success → toast + navigate.
{{EMBED:screen:10-12-operations.md}}
**Commit:** `feat(web): merge/split/process forms gated by mass balance [screens 10–12]`

### P64 · Transfers + receive
**When:** 17 Dec · **Depends on:** P31 · **Artboard:** `Transfers`
{{EMBED:screen:13-14-transfers.md}}
- Dispatch dialog: lot picker (ACTIVE, held) → partner select (ACTIVE partner links) → readback confirm.
- Receive page `app/app/transfers/[id]`: live shortage; the note is required when damaged or shortage > 0; the button label switches.
**Commit:** `feat(web): transfers list, dispatch, receive with discrepancy [screens 13–14]`

### P65 · Samples
**When:** 18 Dec · **Depends on:** P40 · **Artboard:** `Samples`
{{EMBED:screen:15-samples.md}}
**Commit:** `feat(web): samples and chained test request [screen 15]`

### P66 · Lab orders queue
**When:** 18 Dec · **Depends on:** P40 · **Artboard:** `LabOrders`
{{EMBED:screen:16-lab-orders.md}}
**Commit:** `feat(web): lab orders queue [screen 16]`

### P67 · Results entry
**When:** 20 Dec · **Depends on:** P41, P42 · **Artboard:** `LabResults`
1. A grid built from the pinned spec parameters (never hard-coded); a `< LOQ` parser (`<0.2` → `{ loq: 0.2, value: null }`); a Not tested checkbox + reason popover.
2. Live verdict: debounce 300 ms → `resultSet.evaluate({ draft })`.
3. Autosave (DRAFT tier), version switcher, CoA upload (P23), the "Before you submit" card.
{{EMBED:screen:17-lab-results.md}}
**Commit:** `feat(web): results entry grid with live evaluation [screen 17]`

### P68 · Sign-off review
**When:** 20 Dec · **Depends on:** P41, P42 · **Artboard:** `SignOff`
1. Add route `app/app/lab/signoff/[code]/page.tsx` (queue stays at `/app/lab/signoff`).
2. SoD: if `me.id === resultSet.submitted_by`, disable Sign with the tooltip text from the spec.
3. The amendment diff compares v(n-1) and v(n) per parameter.
{{EMBED:screen:18-signoff.md}}
**Commit:** `feat(web): sign-off review with SoD and amendment diff [screen 18]`

### P69 · QA reviews + dossier + decision
**When:** 22 Dec (Day 13) · **Depends on:** P45 · **Artboards:** `QaReviews`, `QaDossier`
{{EMBED:screen:19-qa-reviews.md}}
{{EMBED:screen:20-qa-dossier.md}}
- Decide uses a dialog that repeats the allocation (structured + spelled out) and the reason; on success, navigate to the parent lot (now DEPLETED) and show its children.
**Commit:** `feat(web): QA list, dossier, disposition decision [screens 19–20]`

### P70 · Trace / recall (loud moment 5)
**When:** 23 Dec (Day 14) · **Depends on:** P46 · **Artboard:** `Trace`
1. `app/app/trace/[code]/page.tsx`: LineageGraph in a HUD frame (four 16 px brackets in `--hud`, label top-left), dot grid + contour SVG background (generate 3–5 smooth iso-lines with `d3-contour` over seeded simplex noise, cached per code).
2. The recall path animation sequence is exactly as specified; under reduced motion it is static dashed.
3. Impact table + side card with the Kalam aside (load Kalam here).
4. Raise dialog lists the orgs to notify; R15 copy; Recall shown only for held lots.
{{EMBED:screen:21-trace.md}}
**Commit:** `feat(web): trace and recall graph with impact and investigations [screen 21]`

### P71 · Catalog, specs, sites
**When:** 13 Dec backend; UI 21 Dec (buffer day) · **Depends on:** P20, P21 · **Artboard:** `CatalogSpecs`
{{EMBED:screen:22-24-catalog-specs-sites.md}}
**Commit:** `feat(web): materials, spec versions with compare/approve, sites [screens 22–24]`

### P72 · Records (notifications, Copilot log, audit) + Settings
**When:** 24 Dec for notifications/audit/settings; the Copilot log is filled in P81 · **Artboards:** `Records`, `Settings`
{{EMBED:screen:25-27-records.md}}
{{EMBED:screen:28-settings.md}}
**Commit:** `feat(web): notifications, audit, settings incl. appearance [screens 25–28]`

### P73 · Public passport
**When:** 24 Dec (Day 15) · **Depends on:** P47 · **Artboard:** `Passport`
1. `app/p/[slug]/page.tsx`: a server component, dynamic; fetch the public API server-side; `export const revalidate = 0`; set headers `Cache-Control: s-maxage=30, stale-while-revalidate=60` via `headers()` in a route segment config or middleware.
2. QR: server-side SVG via `qrcode` (`toString(url, { type: 'svg', margin: 0 })`), coloured with the `--fg` token, on `bg-card`.
3. The only client JS is the "Copy link" button (a small client component).
4. Light by default; dark respects `hp.theme`.
{{EMBED:screen:29-passport.md}}
**Acceptance:** Lighthouse on `/p/<sandbox slug>` ≥ 90 performance, ≥ 95 accessibility.
**Commit:** `feat(web): public passport page with QR [screen 29]`
