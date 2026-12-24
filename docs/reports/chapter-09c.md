# HerbProof: report for chapter 09c (P69–P73), quality, trace, catalog, records, passport

Sessions: 24–25 Dec 2026. Commits `4116b64` … `0b7a717` (17). Tests at the end: **928 passing** (eslint-config 12, shared 93, web 191, api 632); `pnpm lint && pnpm typecheck && pnpm test` green.

## 1. Summary

- **Owner items before P69 (all done):** reviewer's hi/mr + glossary committed; SlidingIndicator fixed and tested at real 1 / 1.25 / 1.5 device scale; sandbox history spread over the last 4 weeks on a clock only the seed can set; MI-33 verdict stamp built (no press-and-hold) and used on sign-off, QA decisions and recall; sign-off rows stack on phones; sticky label preview + "To submit" on Operations from 1280 px; common name first on the Samples / Lab orders rails.
- **P69** QA reviews + dossier + decision; **P70** trace / recall with sister lots and contribution shares; **P71** materials, spec versions (draft → compare → approve / retire), sites; **P72** notifications, audit log, Copilot-log shell, settings (org, members, partners, profile); **P73** public passport with a server-drawn QR.
- **Translations:** every hi/mr string of the lab, QA, trace, catalog, records and settings screens is filled (215 P54 base strings had never been translated) and those namespaces are now enforced by `messages.test.ts`. 438 new strings per language are listed in `apps/web/src/messages/REVIEW.md` → "Chapter 09c additions" (reviewed: no).
- **Reviews:** `/code-review medium` found 5 issues, all fixed (§4); the full run also caught a lineage performance regression of mine, fixed. `/security-review`: no finding at or above the confidence bar (§5).
- **One acceptance not met:** passport Lighthouse performance 68–70 (target 90); accessibility 100. Cause and fix in §3 and the P95 checklist.

## 2. What each screen does

### Owner items
- **SlidingIndicator:** 100 px base bar, `scaleX(width/100)` and `scaleY(height/100)`. `e2e/indicator.spec.ts` launches Chromium with `--force-device-scale-factor` and counts the *painted* bar pixels. The old 1 px bar fails exactly as reported (125 %: 59.2 px for a 74.7 px tab), the new one passes at 1, 1.25 and 1.5.
- **Sandbox dates:** every command now writes at one pinned instant (`core/clock.ts`): app times `now()`, ids `newId()` (uuidv7 at that instant), DB defaults `app_now()` reading a transaction-local setting the runner sets. Real orgs get the API server's clock; only the seed (via SYSTEM in a sandbox org) may pass a past instant, never a future one (tested). History: harvest → transport → milling → sampling → 1–4 days at the lab → signature → QA over the last 28 days; the story runs 9 days ago → yesterday; reset stays under 5 s.
- **MI-33:** `VerdictStamp` + `SignatureStroke` + `soundThud`; plays only after the server confirms, at rest on reload; reduced motion = no movement.

### P69 · QA reviews (19) and dossier (20)
Queue: lots with signed results nobody reviewed yet, then open and decided reviews, with the verdict on the pinned spec, a summary strip, tabs whose counts match what they list, a preview rail, and the R13 rule (creators can't open or decide; tooltip + note). Dossier: Evidence / Lab / Origin cards, verdict card with only failing rows ("Full evaluation →" shows all), DispositionAllocator with a confirm dialog that repeats each allocation spelled out and the reason, quarantine release / reject, MI-33 stamp, then the parent lot.

### P70 · Trace / recall (21)
HUD brackets + label, seeded contour lines, the recall path (focus → ancestors → sister lots) in saffron dashes 120 ms apart, impacted nodes flash once, impact table with contribution shares, CSV export, raise dialog listing the organisations notified (R15), Recall only for the holder (MI-33 RECALLED).

### P71 · Catalog, specs, sites (22–24)
Materials with lot counts; spec list; spec page with version chips, demo banner, draft editor, Compare v(n−1) ↔ v(n), Approve (RESERVED, ticked check) and Retire; sites table (no map), cards on phones, create / edit dialog with optional coordinates and public precision.

### P72 · Records + Settings (25–28)
Notifications (kind dot, unread tint, mark read / all read, in-app links only); audit log for admins (actor / command / via / dates, expandable before/after JSON, CSV); Copilot log shell until P81; settings tabs: organisation (MI-14 save readout, `?new=1` creates an org), members (invite link shown once, roles, suspend with the typed-name fill), partners, profile (appearance, language, voice replies, tour restart in the sandbox, the voice note verbatim).

### P73 · Public passport (29)
Server component rendering only the strict `PassportDTO` (parsed again on the web side); olive band, three banner variants, origin / process cards, tests by parameter group without values, disclaimer verbatim, QR + copy link. The only client JS is the copy button.

## 3. Decisions worth checking (with reasons)

1. **One instant per command, for real orgs too.** The Docker Postgres clock runs ~1 s behind the host, so app-side times and DB defaults could disagree (it made a QA test flaky). Pinning removes that class of bug; only the seed may choose the instant.
2. **QR always dark on cream**, not `--fg` on `bg-card` as the prompt says: in dark mode that inverts the code, which many phone scanners can't read.
3. **Passport cache header from the proxy** (`public, s-maxage=30, stale-while-revalidate=60`, `Vary: Accept-Language, Cookie`, no `Set-Cookie`): Next gives dynamic pages `private, no-store`. Verified on `next start`. The QR / link origin comes from the new `PUBLIC_WEB_ORIGIN` (documented in `.env.example`, `docs/deploy.md`) — **set it on Vercel before the passport goes live.**
4. **Passport Lighthouse 68–70.** Observed LCP is 0.67 s; Lighthouse's simulated LCP / TBT come from hydrating the root `[locale]` layout's providers (shared by every route). I moved the passport into its own route group, stopped preloading the Devanagari fonts (11 → 7 font files) and tried `display: optional` — no gain, so the remaining fix (slim providers for public routes) is on the P95 checklist rather than an app-wide refactor here.
5. **`lineage.trace` scope IMPACT** (sister lots on the graph) and **recall contribution** = share from the root's source lots, computed in one pass.
6. **Danger zone = Suspend member** (no destructive org command exists); **MI-33 DECIDED** stamp for split dispositions.
7. **`audit.list`** is not a Copilot tool yet (before/after JSON).

## 4. Code review (`/code-review medium` on `9e2e7a0..HEAD`)

All five findings confirmed and fixed (`cb9363c`), each with a test:
1. Audit paging could skip events sharing a microsecond timestamp (JS Dates have ms) → the page is chosen in SQL with a `(created_at, id)` row comparison and a microsecond text cursor.
2. Passport QR / link built from `X-Forwarded-Host` on a CDN-cacheable page (cache poisoning) → `PUBLIC_WEB_ORIGIN`, and the proxy strips `Set-Cookie`.
3. QA summary counted a lot once per spec version → one awaiting row per lot.
4. Decided lots came back as "Awaiting review" → results signed before the latest decision are skipped.
5. CSV formula injection (nit) → cells starting with `= + - @` are prefixed with `'`.
Also from the full run: the recall contribution ran one query per source lot (lineage p95 test 36 s) → one propagation over the impact set (two queries); the perf test passes.

## 5. Security review (`/security-review`)

No vulnerability at or above the confidence bar. Checked: the replay time can't be reached from HTTP (only the seed passes it; the runner refuses it otherwise), `herbproof.now` is only set with parameterised, transaction-local SQL; `audit.list` is parameterised, org-scoped and admin-only; QA / lineage / material queries stay within the active org (others' lots show identity + alert only); the passport renders only the strict DTO and takes its origin from configuration; links stay in-app; CSV cells are neutralised. One correctness note (locale per cached copy) was fixed with `Vary`.

## 6. All deviations (details in `docs/progress.md` → Deviations)
09c canvas unreachable (first account only; verified against the canvas again on the owner's account for screens 25–29), sandbox dates / pinned clock, SampledLotDTO.commonName; P69 ×3 (new queue/summary queries, R13 in the queue, stamp then navigate); P70 ×5 (IMPACT scope, contribution, d3-contour + simplex-noise, /app/trace entry page, recall rules); P71 ×3 (material.usage, 32-character parameter codes — the demo specs' 26-character code made every draft unsavable, approve dialog check); P72 ×3 (audit.list, Copilot log shell, danger zone); P73 ×6 (strict view on both sides, QR, caching, route group + fonts, Lighthouse, verified rule).

## 7. Design drift (details in `docs/progress.md` → Design drift)
Owner decision needed on motions the specs ask for that the catalogue doesn't have: dossier section reveal / evidence zoom (20), graph node entry (21), spec band grow / pin drop (22–24), audit hash scramble / export progress bar (27), passport rotate-in / field scramble / QR sweep (29). Also: QA queue has 4 sandbox rows, not 10–14 (reset budget); pending invites are not rows in the members table (`org.members` lists memberships).

## 8. Incidents
- The owner switched Claude accounts mid-chapter: memory and the Screens canvas were unreachable on the first account; the canvas came back on the owner's account (memory still doesn't).
- A usage limit cut the first session in the middle of P72; the handoff note carried it over.
- D: free space fell from 16 GB to 9.6 GB over the chapter, mostly Docker's `docker_data.vhdx` growing under the test DB; `docker system df` shows ~1.4 GB of unused volumes (owner's call to prune). C: 17 GB free.

## 9. Next
Chapter 10 (Copilot). Before it: set `PUBLIC_WEB_ORIGIN` on Vercel; review `REVIEW.md` → "Chapter 09c additions"; decide on the uncatalogued motions.

## 10. Screenshots
`docs/reports/assets/chapter-09c/` (79 files): `mi33-*`, `p68fix-*`, `ops-preview-*`, `p65fix-*`, `p66fix-*`, `p69-*`, `p70-*`, `p71-*`, `p72-*`, `p73-*` — 1440 and 390 in light and dark for each screen, plus dialogs and animation frames.
