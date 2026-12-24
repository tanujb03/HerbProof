# HerbProof: report for chapter 09a (P57–P62), the first six UI screens

> Period: 23–24 Dec 2026, one session with two pauses: the owner's "halt and save state", and a stretch where Docker Desktop and the dev server stopped outside the session. Written so the owner can check direction and decisions against `docs/SDD.md`, the screen specs (`docs/design/screens/03…09`) and the promptbook, alone or with another Claude chat. Every claim is backed by the repo (`docs/progress.md`, commits) or by a run I did: tests, the browser through the Playwright plugin.

## 1. Summary
- **Done:** six screens (seven routes), each built from its prompt, checked in the browser at 1440 and 390 px in both themes, then committed:

  | Prompt | Screen | Commit |
  |---|---|---|
  | P57 | Auth (`/login`, `/signup`, `/forgot`, `/reset`) + invite accept (`/invite/[token]`) | `e53e49a` |
  | P58 | Onboarding (`/app/onboarding`) | `a23eb1b` |
  | P59 | My Work (`/app`) | `4a604a6` |
  | P60 | Lots list (`/app/lots`) | `a7e1745` |
  | P61 | Lot create / edit draft (`/app/lots/new`, `/app/lots/[id]/edit`) | `7a4d8c8` |
  | P62 | Lot detail (`/app/lots/[code]`) | `aece11b` |
  | Review | 11 code-review findings fixed | `6cae104` |

- **Commits:** 7 so far, plus this report, all authored by the owner with no trailers. **None are pushed**, so CI hasn't seen this chapter yet (§8).
- **Tests: 831 at the end of P62 + review (830 passing, 1 local timing flake)**, up from 744. Corrected 24 Dec: this line first said 845, but the table adds up to 831. **Current total after fix passes 1 and 2: 838, all passing** (eslint-config 12, shared 90, web 146, api 590).

  | Package | Tests |
  |---|---|
  | eslint-config | 12 |
  | shared | **90** (+41) |
  | web | **143** (+32) |
  | api | **586** (+14), with one local timing flake (§7) |

  Playwright `auth.spec.ts`: 4/4. It's a new desktop suite: sign up → onboarding, a focused wrong-password banner plus `?next=`, invite accept with a single-use link, and an invalid token.
- **New API surface** (each with an isolation-matrix entry and tests): `catalog.seedDefaults` (command), and three queries, `evidence.list`, `lot.records`, `lot.list.inputCounts`. Migration `org_gstin` adds a nullable column with a CHECK.
- **Owner attention:**
  1. **Push** the 8 commits when ready, then check CI.
  2. **Sandbox reset timing test** fails locally at 4–6.5 s against its 5 s budget. It's environmental (§7); CI allows 15 s.
  3. **C: is at 13 GB free** (it was 19 GB at the start), most likely the pagefile again. D: has 29 GB.
  4. **Review the new hi/mr strings.** They're listed in `apps/web/src/messages/REVIEW.md` → "Chapter 09a additions", all marked `reviewed: no`.

## 2. What each screen does

### P57 · Auth + invite (screens 03, 04)
- Split shell: a 480 px form panel on the night-lab grid, and a `frost` panel with contour lines, the specimen placeholder (a resin block with the root sketch, LOT-2026-000123 · VERIFIED) and the Instrument Serif caption. It's dark by default; light applies only when `hp.theme` is explicitly `light`.
- Forms run on react-hook-form + zod, using shared schemas whose error messages are message keys, so one schema serves en/hi/mr.
- Password meter: 4 segments, using the spec's rule (12+ characters and 3 classes = 4).
- The wrong-credentials banner takes focus. A 429 shows "Too many attempts…". After 4 s pending, the submit shows "Waking the server…".
- Forgot password never reveals whether the account exists.
- `?next=` accepts only same-site paths. The code review found a tab-character bypass; it's fixed and tested.
- Signup = Better Auth `signUp.email`, then `org.create`, then the MI-19 wipe into onboarding.
- Invite accept handles valid + signed in, valid + signed out (new or existing account), signed in as the wrong account, expired, used, and invalid.

### P58 · Onboarding (screen 05)
- A 4-step stepper: done = lime, current = ink, future = outline, with a sliding lime bar.
- Each step saves through its own command: `org.update` (or `org.create` for a user with no org), `site.create`, `member.invite` per row, and `catalog.seedDefaults`.
- A refresh resumes at the first incomplete step. That step is worked out from server data, plus local marks for the two steps that leave no trace when skipped.
- The role select is filtered by org kind through the shared `rolesForKinds` (moved from the API so web and API agree).
- GSTIN is optional and pattern-checked, both in zod and by a DB CHECK.
- The success card offers "Record your first lot" and "Go to My Work".
- Invite links are shown with Copy buttons, because the free tier sends no email.

### P59 · My Work (screen 06)
- Built on the real `mywork.queue`: greeting by IST hour, a readout strip of the role's first four sections (click scrolls to the section), the investigation banner, then section cards with up to 5 rows each and "View all".
- Empty state per role, and a skeleton shaped like the page.
- Counts roll from 0 on the first visit of the session only.

### P60 · Lots list (screen 07)
- Filter bar synced to the URL: search with a 250 ms debounce, a status multi-select whose default is "not depleted", a material combobox, a site select, and alert chips.
- Table with 7 columns, including DERIVED · *n* inputs from the new `inputCounts`.
- Selection drives a floating bulk bar. Merge is enabled only for 2+ ACTIVE lots of the same material.
- CSV export (RFC 4180, formula-defused, max 500 rows).
- Filtered-empty and no-lots states; cards under 768 px.

### P61 · Lot create (screen 08)
- Five sections and a sticky label preview with the submit checklist.
- Autosave runs 800 ms after the last change. It starts once material, form and quantity exist, which `createDraft` requires.
- After the first save, the URL becomes `/app/lots/<id>/edit` through `history.replaceState`, so the form doesn't remount mid-typing. Checked live: focus stayed in the quantity field.
- Submit read-back spells the quantity out through the new shared `spellKg` (en/hi/mr, up to 999,999.999 kg). Live: "120.500 kg (one hundred twenty kilograms and five hundred grams)", then LOT-2026-000381.
- Evidence uploads through the existing multipart endpoint once the draft exists.
- Discard asks for confirmation. Save and close flushes the autosave first.

### P62 · Lot detail (screen 09)
- **Header:** kicker, resin swatch with the flag pulse, a mono 28 code that scrambles in, a disposition-aware status badge, and a provenance line.
- **Actions:** Trace, Request test, Publish passport, and a ⋯ menu with Recall (goes to the trace page), Amend (dialog) and Copy link.
- **Banners:** investigation or recall. Live on PWD-01B: "Investigation open. Raised by Manufacturer X on 06 Dec 2026 after Lead 14.2 ppm in PWD-01A; checking related lots. 6 lots in 2 organisations flagged."
- **Body:** a 5-readout strip, the lot's own MassBalanceBar, and 7 URL-synced tabs.
- **Other orgs** get a read-only ribbon and no actions.

## 3. Decisions worth checking (with reasons)
1. **One `lot.records` query rather than three filter changes.** The spec's `qa.list?lot=` and `testOrder.list?lot=` don't exist, and nothing returned a lot's own ledger or its investigation details. One read query serves the banner, the readout strip, the MassBalanceBar and four tabs.
   - Every list in it is filtered to rows the viewer's org is party to (R12).
   - The ledger goes to the **current holder only**. The review caught a leak to a past origin org; that's fixed and tested.
2. **The ledger is the holder's book since the lot arrived.** IN = the latest receipt into the holder, or the declared quantity if there's none. Outputs come from the holder's own operations; QA dispositions are named by the child lot's status; samples are listed separately; damage comes from the receipt. On-hand is drawn as an output, so a healthy lot reads BALANCED.
3. **`catalog.seedDefaults` creates the demo spec as a DRAFT, not APPROVED.** Approving a spec is RESERVED to a QA manager (R11), so seeding must never get around it. Materials are a global catalog: the command only creates missing rows and never edits existing ones.
4. **GSTIN is a real column** (with a matching DB CHECK), not a note field. The spec stores and validates it.
5. **Signup's five org types map onto the four API org kinds** (Aggregator → PROCESSOR). Onboarding step 1 uses the four kinds directly, and keeps an org's other kinds when saving; the review caught a bug there.
6. **The lot form's plant part and cultivation follow the API.** Plant part comes from the material, and cultivation from the site's type. Cultivation is a filter on the site list, not a separate saved field.
7. **Idempotency keys are one per form or row,** reused on retry and rotated after success. For autosave, it's one key per payload. The review found I had used fresh random keys.

## 4. Code review (`/code-review high` on `0c8daee..HEAD`)
11 findings: 10 important, 1 nit. **All fixed** in `6cae104`:

| # | Finding | Fix |
|---|---|---|
| 1 | `lot.records` ledger shown to a past origin org, built from other orgs' operations (R12) | Ledger for the current holder only, from its own operations; matrix test for the investigator |
| 2 | `?next=` bypass with a tab or newline (`/\t/evil.com`) | Control characters and backslashes refused; tests |
| 3 | Autosave race: two waiters could both save (duplicate draft or version conflict) | Re-check in a loop; clear the in-flight save only if it's the same run |
| 4 | Random Idempotency-Key per call (breaks retry dedup and the web CLAUDE.md rule) | Keys per form or row via `useIdempotencyKey`; per payload for autosave |
| 5 | Tab counts used all-org totals while the tabs list the viewer's part | Counts from `lot.records` and `evidence.list` |
| 6 | Discard during the first save left an orphan draft; errors swallowed | Wait for the in-flight save, then discard; error shown in the dialog |
| 7 | Onboarding step 1 dropped an org's other kinds | Other kinds kept |
| 8 | Read-back crashed above 999,999.999 kg (`spellKg` range) | Digits only above the limit (checked live with 1,200,000 kg) |
| 9 | Form values the schema refuses (package count > 100,000, long names, future date) made every autosave fail | Capped and trimmed; invalid dates left out of the payload; tests |
| 10 | One failed invite dropped the rows after it | Every row tried; failed rows stay with their error; sent rows leave |
| 11 (nit) | Marathi "material" was साहित्य, and "processor" was प्रोसेसर, against the reviewed terms | Changed to कच्चा माल / प्रक्रिया युनिट / प्रोसेसिंग यूनिट; new strings listed in REVIEW.md |

## 5. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- **P57 ×6:** org type mapping; signup as two calls; the invite flow (Better Auth + `invite.accept`); form library versions (resolvers 7.0.24 because 7.0.25 was younger than pnpm's release-age gate); the auth theme rule; the specimen placeholder until P87.
- **P58 ×6:** GSTIN column; `catalog.seedDefaults` semantics; step fields follow the API (site type WILD/CULTIVATED, no village/town); resume rule; invite links shown instead of email; FadeUp instead of a horizontal slide.
- **P59 ×2:** real queue, no mocks; motion beats that have no target yet (inline completion, header thumbnail).
- **P60 ×5:** `inputCounts`; client-side Quantity/Code sort; single alert filter; no row entrance animation (table layout rule); URL sync without `nuqs`.
- **P61 ×6:** autosave start condition and `replaceState`; draft URLs by id; plant part and cultivation from material and site; `evidence.list` and no evidence delete; `spellKg`; notes capped at 1000.
- **P62 ×5:** `lot.records`; Lab tab without SpecEvalTable (comes with P66–P68); Recall via the trace page; MI-28 leader lines not drawn; message keys without dots.

## 6. Design drift
- Screen 05: the "reachable from Settings" entry waits for P72.
- Screen 08 (from 20 Dec, unchanged): the canvas still shows Extract; the spec and the code follow the API's Form enum.
- Screen 09: MI-28 HUD leader lines not drawn (logged for the dark-mode pass).

## 7. Incidents
- **Docker Desktop and the dev server stopped twice outside the session** (23 and 24 Dec), and the first restart found the API's database unreachable. I asked before restarting the second time; the owner said yes.
- **I committed the review fixes before one API test had passed** (`6cae104`). That was a mistake in my command: the test run didn't gate the commit. The failing test is `sandbox.test.ts › rebuild time < 5000 ms`. Measured first-reset times since are 3.4–6.5 s. Nothing in this chapter touches the reset path; the only schema change is one nullable column with a CHECK. The same test passed in the full run after P61 earlier the same day. CI's budget is 15 s. I left the threshold alone; if it keeps failing locally once C: has room again, it's worth a look. All other API tests pass (585/586).
- **next-intl refuses message keys containing dots.** I found this in the browser on P62: event titles showed raw command names. Fixed, and a catalogue test now rejects dotted keys.
- **API dev-server restarts:** `node --watch` restarts when files in `node_modules` change. One signup in the browser hit the restart window, and the "server didn't answer" banner showed correctly.

## 8. Next
- **09b = P63–P68:** operations (merge/split/process), transfers + receive, samples, lab orders queue, results entry, sign-off review.
- **Ready for those screens:** `FormField`, `MaterialCombobox`, `AlertBanner`, `ReadoutStrip`, `QueueRow`, `DataTable` (with multi-select), `lib/csv`, `features/evidence/upload` (including supersede), and `lot.records`.
- **Links already pointing at 09b routes:** `/app/operations/new?type=merge&lots=…`, `/app/samples?request=…`, `/app/lab/orders/<code>`, `/app/transfers/<id>`.
- **Before 09b:** push and check CI; free some space on C:.

## 9. Screenshots
39 files in `docs/reports/assets/chapter-09a/` (`p57-*` … `p62-*`), 1440 and 390 px, light and dark. Examples:
- `p57-login-1440-dark.png`, `p57-invite-1440-dark.png`
- `p58-step3-1440-light.png`, `p58-done-1440-dark.png`
- `p59-mywork-qa-1440-light.png` (investigation banner)
- `p60-lots-1440-light-bulk.png`
- `p61-submit-dialog-1440-light.png` (spelled read-back)
- `p62-detail-qa-flagged-1440-light.png`, `p62-detail-history-1440-dark.png`

## 10. Fix pass 2 (24 Dec, reviewer's list)
Screenshots: `docs/reports/assets/chapter-09a/fix-pass-2/`, each named after its item, all taken after animations finished.
1. **hi/mr label fixes:** the reviewer's 4 + 4 label fixes are committed as they were (`c4a497e`).
2. **Forgot password:** en/hi/mr now say plainly that reset emails aren't available on this free demo, and offer the sandbox. The page still never reveals whether an account exists. The reset URL is never logged in production (`resetLogFields`, with a test).
3. **Auth panel:** the caption renders in Instrument Serif. The cause was the token stacks resolving at `:root`, before next/font's variables exist; a `.font-stacks` class now re-declares them on each layout wrapper, which also fixes Unbounded in the wordmark. The rendered posters `public/posters/hero-{light,dark}.webp` fill the panel, switching with the theme.
4. **Lot detail:**
   - Tab underline: exactly as wide as its label (57/57 px) and 9–10 px below the text at 1440 and 390. Scrollbars are hidden in scrolling tab lists, and the bar is re-measured after fonts load and on scroll.
   - "Held by you" is lowercase.
   - Lineage node content starts below the lime top bar.
5. **390 px:** the BALANCED pill stays inside its card (the balance bar wraps onto its own row). The mini lineage stacks vertically. Only the bottom-nav mic button is shown.
6. **Lot edit breadcrumb:** reads "Lots / Draft".
7. **My Work header:** reads "1 lot" (plural message).
8. **Lots summary:** FLAGGED counts depleted lots too. Clicking it lists every status plus the investigation alert, so the count matches the list (5 → 5 rows). New API test: `onboarding.test.ts › lot.summary counts match lot.list`.
9. **Preview rail:** sticky between the filter bar and the Copilot bar at 1440×900 and 1440×640, at the top and the end of the scroll. It scrolls inside when taller and reaches opacity 1.
10. **This report:** the test count is corrected (above), and the empty `.git/stale-index-lock` and `-2` files are deleted.

### Gap checks after fix pass 2 (24 Dec)
- **Item 2:** Hindi and Marathi screens checked. The only reset-URL log line goes through the tested `resetLogFields`.
- **Item 3:** the caption renders in Instrument Serif on one line at 1440 (light and dark) and at 1024.
- **Item 4:** the underline matches its label and sits 10 px below the text at 768, 1024 and 1280, as well as 390 and 1440.
- **Item 6:** breadcrumb checked in the dark theme at 1440 and 390.
- **Item 9 at 1280:** with the sidebar expanded, the table next to the rail clipped its Updated column and wrapped its quantities. The rail now also requires a list area of at least 1060 px; this is logged as design drift. Checked at 1280 expanded (no rail, nothing clipped), 1280 collapsed and 1440 (rail within bounds, opacity 1).

Screenshots: `fix-pass-2/gap-*`.

