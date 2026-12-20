# HerbProof: report for chapter 08 (P50–P56): UI foundation

> Period: 7–20 Dec 2026 (planned 14 Dec). Written so the owner can check direction and decisions against `docs/SDD.md`, the design system and the promptbook, alone or with another Claude chat. It also covers the owner's requests A–D made before the chapter. Every claim is backed by the repo (`docs/progress.md`, commits) or by a run I did: tests, the browser, production. As asked, I stopped before **P56b (motion kit)**.

## 1. Summary
- **Done:**
  - **Owner requests A–D:**
    - A: the Docker disk script;
    - B: smoke accounts moved to the P95 checklist;
    - C: the raiser's own stock in My Work;
    - D: the background sandbox reset.
  - **P50–P56: the whole UI foundation.**
    - Tokens, themes and the lint guard.
    - Restyled primitives.
    - Domain components.
    - API client and i18n catalogues.
    - The app shell.
    - System states.

  Nine commits. CI passed on every commit through P55; P56's run was in progress when I wrote this (§9). Vercel deployed every commit (**READY**).
- **Tests: 714 passing**, up from 617:

  | Package | Tests |
  |---|---|
  | eslint-config (new) | 12 |
  | shared | 49 |
  | web (new) | 81 |
  | api | 572 |

  Also a Playwright smoke test, **2/2**, run locally against the full stack.
- **Live in production** (`https://herbproof.vercel.app`):

  | Request | Answer |
  |---|---|
  | `/app`, `/hi/app` | 200 (sign-in state when signed out) |
  | an unknown URL | 404 |
  | `/api/ready` | 200 |
  | live-lot | still **PWD-01B, UNDER_INVESTIGATION** |
  | `/api/public/sandbox/status` | READY |
- **Owner attention:**
  - **Run the Docker compaction script.** It has never run: the session's safety check blocked me from launching an elevating script. `docker_data.vhdx` has grown to **33.1 GB**, and D: is down to **7.0 GB** free (§2).
  - **Check the Hindi and Marathi strings** in `apps/web/src/messages/REVIEW.md`: 588 each, all marked `reviewed: no` (§4.6).
  - **P56b is next.** You said you'd switch me to high effort for it.

## 2. Owner requests before the chapter
| | Request | Result |
|---|---|---|
| A | Docker disk script | `scripts/compact-docker-disk.ps1` written as specified: self-elevates, quits Docker Desktop, `wsl --shutdown`, diskpart attach read-only / compact / detach, restarts Docker, logs D: before and after to `D:\Tools\tmp\compact-docker-disk.log`. **Not run:** the permission classifier refused to launch an elevating script, and I didn't work around it. You run it: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\compact-docker-disk.ps1`. Docker's "Clean / Purge data" was never used |
| B | Smoke accounts deferred | Moved to "P95 production checklist (collected)" in `docs/progress.md`, item 3, with the exact commands |
| C | Raiser's own stock | `lineage.recallImpact` already listed the raiser's own lots. My Work lacked them, so QA managers gain the section **`affected_own_stock`** ("Affected — own stock") after open investigations. Tested on the story: Meera sees PWD-01A-R and PWD-01A-Q; Farah sees none (her lot is flagged instead). Design drift logged for screen 06 |
| D | Background reset | `sandbox.reset` answers at once (`state: RESETTING`, `joined`, `retryAfterS`); concurrent resets join one rebuild. While rebuilding, sandbox calls answer `E_SANDBOX_RESETTING` (503), live-lot returns `{state:'RESETTING', lot:null}`, and the new `GET /api/public/sandbox/status` reports `{state, since, lastMs, lastTo, error}`. Rebuild time is logged. Start-up seeding is also in the background |

**Disk now:** C: **12 GB** free; D: **7.0 GB** free (it was 8.3 GB at the start). Chapter 08 added Playwright's Chromium to D: (**744 MB**, deliberately not C:) plus web dependencies.

## 3. What was built
**P50: tokens, fonts, themes, lint guard** (`5c70a12`)
- `tokens.css` copied byte-for-byte from the design system; Tailwind v4 aliases.
- next/font for the workspace families on `<html>`; the showcase families only in `(marketing)`.
- Light and dark themes via `data-theme`, with a pre-paint script (no flash).
- `/dev/tokens`.
- API `profile.update` (theme, locale, voice, tour step); `me` returns them.
- Lint rule **`herbproof/no-raw-colors`** (hex, rgb, hsl, arbitrary colours, and since P51 also Tailwind palette classes), tested with RuleTester.

**P51: primitives** (`981b2ff`)
- shadcn components restyled to Specimen tokens:
  - Button (5 variants, loading, arrow);
  - Input/Textarea/Label + FieldMessage;
  - Tabs with a lime underline;
  - Dialog 520 / Sheet 480;
  - Command palette 640 at 20vh;
  - sonner toasts with status bars.
- Tailwind's default palette is switched off, so only token colours exist.
- `/dev/ui` shows every variant in both themes.

**P52: domain components I** (`59246e2`)
- Readout and SpecimenChip.
- StatusBadge (DS §2.3 families, labels from messages) and EvidenceBadge.
- **QtyInput**: string parsing through the shared `kgToGrams`/`quintalToGrams`, `= 1,20,500 g` helper.
- **MassBalanceBar**: uses the **same `checkBalance` as the server**; exact status to `onStatusChange`, visuals debounced 100 ms.
- **DispositionAllocator**: Decide only at exactly 0 g remaining plus a reason of 10 or more characters.

**P53: domain components II** (`110c949`)
- **SpecEvalTable** (`< LOQ` with the evaluator's note; saffron and resin row bars).
- **Timeline** (IST mono stamps, `via COPILOT`, collapsible before/after).
- **LineageGraph**:
  - React Flow 13, loaded client-only; dagre layout LR;
  - focus, flagged and recalled nodes; animated recall path;
  - minimap, direction filter, node → Sheet.
- **DataTable** (TanStack v8): sticky header, selection, Load more.
- Card/SectionHeader, EmptyState with three original herbarium sketches (0.7–1.2 KB), shape-matched Skeletons.
- Motion utilities **Scramble** (one shared rAF loop), **NumberRoll** and **FadeUp**, all honouring reduced motion.

**P54: API client, query keys, command bus, catalogues** (`b8a0f95`)
- `apiQuery` / `apiCommand`:
  - X-Org-Id, uuidv7 Idempotency-Key per form mount, reused on retry;
  - `ApiError {code, field}`;
  - `apiCold`/`apiWarm` events.
- Typed names for all 26 queries and 54 JSON commands (the API has 56; the 2 evidence uploads are multipart). The types come from the same zod schemas the API validates with.
- Per-command invalidation lists in `features/*/hooks.ts`. A test fails if any API command lacks one.
- The command bus.
- Formatters: `formatKg`, `formatDate`, `formatStamp`, `formatAge`.
- **Message catalogues for every screen:**
  - en: **871** strings;
  - hi and mr: **588** each (shell, My Work, lots, operations, transfers, Copilot, passport, plus errors and states);
  - missing keys fall back to English;
  - `REVIEW.md` lists every Hindi and Marathi string.

**P55: app shell** (`f1f4e45`)
- **Sidebar:**
  - olive band, role-filtered groups exactly per screen 00, lime active bar, My Work count;
  - org switcher popover;
  - collapsed 64 px rail with monogram;
  - sandbox chip.
- **Top bar:**
  - breadcrumbs;
  - ⌘K trigger;
  - `EN | हि | म`;
  - bell with a saffron dot and the 5 latest;
  - avatar menu: Profile, Theme, Switch role, Sign out.
- **Sandbox ribbon** with Switch role and Reset.
- **⌘K palette:** lot search; recent orders and reviews; role-filtered actions labelled from the API's own command descriptions; navigation.
- **Shortcuts:** ⌘K, ⌘J, `g l/w/t`, `?`, `[`.
- **Copilot bar frame:** ⌘J focuses it; its behaviour comes in P77.
- **Mobile:** drawer and bottom nav with a centre orb.
- **TourHost + TourCoachMark:** Next unlocks only when the step's real command succeeds; progress in `user.tourStep`; the steps arrive in P85.
- A starter **My Work** page.
- **Playwright `shell.spec.ts`.**

**P56: system states** (`c1716f0`)
- ErrorState, ForbiddenState and NotFoundState (in-app and public).
- **ColdStart:** card and banner, `WAKING SERVER · 00:23`. It polls `/api/ready` every 3 s with jitter and refetches failed queries on wake.
- OfflineBanner.
- **QueryBoundary:** one rule for loading, cold, 403, 404 and error.
- Error and not-found boundaries; a global error page.
- Retry policy: a 4xx answer is never retried.

## 4. Decisions worth checking (with reasons)
1. **Hindi and Marathi never use ICU `#`.**
   - `Intl` formats Marathi numbers with Devanagari digits by default (`१२,३४५`), which breaks "Western digits everywhere".
   - Every count is passed as a pre-formatted `{n}`.
   - A test forbids `#` and checks that each translation keeps the English placeholders and tags.
2. **The web's MassBalanceBar and QtyInput call the shared functions** (`checkBalance`, `kgToGrams`), never their own maths. The submit gate gets the exact status, so typing debounce can never let an unbalanced form through.
3. **The shell's role filtering is cosmetic.**
   - The API still enforces every permission (R7/R12 untouched).
   - The QUALITY group reads the table literally: QA reviews and Trace for QA managers; Specs and Catalog for QA managers and admins.
4. **Cold start = an envelope-less 5xx or a network failure.** Our API always answers `{ok,…}`, so a bare 5xx came from a proxy or a sleeping Render instance. A 503 *with* our envelope (for example `E_SANDBOX_RESETTING`) is a normal error, not a cold start.
5. **Locale switch is a full page load.**
   - Each locale has its own root layout (`<html lang>`), so Next reloads anyway.
   - A soft navigation also made React warn about the pre-paint theme script.
   - I tried `next/script beforeInteractive` and rejected it: it runs after first paint and would bring back the theme flash.
6. **Translations are mine and unreviewed.** I wrote them carefully, in plain and common words; codes, units and botanical names stay English. Story-mode copy (verbatim, screen 02) stays English in hi/mr.
7. **The lot form's spec list differs from the API enum.** The spec says Fresh / Dried / Powder / Extract; the shared `Form` enum has FRESH, DRIED_WHOLE, CUT, POWDER, OTHER. The messages follow the enum, since the API is the source of truth. This is flagged for the lot-create prompt (§8).

## 5. Rules R1–R15 after chapter 08
| Rule | Change in this chapter |
|---|---|
| R2 | The web judges mass balance with the server's own `checkBalance` (shared package) |
| R14 | The Copilot bar is only a frame; no tool calls, no tokens. RESERVED handling starts in P77 |
| Others | Unchanged; no API rule code changed except the background reset (D) and the My Work section (C), both covered by tests |

## 6. All deviations in this chapter (details in `docs/progress.md`)
- **P50:** theme persistence via `profile.update`; lint rule location; font split; CRLF note for `build-tokens-css.py`.
- **P51:**
  - shadcn v4 has no "new-york", so the `radix-nova` preset, restyled;
  - our own `cn`: the `cn` package's merge treated `text-text-*` sizes as colours and dropped `text-bg-canvas`, which made primary labels invisible;
  - `next-themes` and the shadcn runtime were removed; all dependencies pinned.
- **P52:**
  - Readout animation wired in P53;
  - exact versus debounced balance status;
  - en-IN grouping (`1,20,500 g`).
- **P53:**
  - React Flow with `base.css` and our own controls, so every colour is a token;
  - the direction control filters client-side;
  - edge pills are cream in both themes;
  - motion frames couldn't be watched in the automated browser (Chrome throttled it to about 1 frame per 300 ms). jsdom tests cover the frame logic.
- **P54:** no ICU `#`; story copy stays English; the Form enum mismatch; evidence upload is multipart (outside the JSON command map).
- **P55:**
  - the shell lives at `app/[locale]/app/layout.tsx`;
  - locale switch is a full load;
  - Playwright isn't in CI yet (it needs the running stack; it goes with the P9x E2E suite);
  - local e2e must use the port in `APP_ORIGIN` (the API's CSRF check).
- **P56:**
  - the public physics tray is P92;
  - unknown `/app/…` answers 200 + `noindex` (Next streams the shell before the page's `notFound()`); public unknown URLs answer 404;
  - a known dev-only console warning about the pre-paint script on client-recreated root layouts.

## 7. Incidents
- **A real bug caught by looking, not by tests.** The `cn` merge removed the primary button's text colour, which no unit test would have shown. I found it in the browser on `/dev/ui`; the fix is in P51 with a regression test.
- **A shell stuck on its skeleton.** After a transient 500 (the API restarting), the shell never left its skeleton. P55 added an error state with retry; P56 turned it into the cold-start flow, verified live: API stopped → waking card with a ticking timer → API restarted → the page loaded by itself.
- **The local API lost its CSRF origin override** after `node --watch` restarts (dependency installs touched watched files). I moved local e2e to port 3000, the default `APP_ORIGIN`, rather than editing `.env`.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | **Run `scripts/compact-docker-disk.ps1`** (UAC prompt). `docker_data.vhdx` is 33.1 GB; D: has 7.0 GB free | **Owner** | Soon |
| 2 | **Review `apps/web/src/messages/REVIEW.md`** (588 hi + 588 mr strings) | **Owner** | Before field-role screens ship |
| 3 | **Smoke-account cleanup:** in the P95 checklist | Owner | P95 |
| 4 | **Lot form enum vs spec** (Fresh/Dried/Powder/Extract vs FRESH, DRIED_WHOLE, CUT, POWDER, OTHER). Decide which wins when the lot-create screen is built; the API enum is the current truth | Owner decision / Agent | Lot-create prompt |
| 5 | **Playwright in CI** (needs API + DB + seeded sandbox in the workflow) | Agent | P9x |
| 6 | **Motion catalogue MI-01…MI-32** (the palette bar slide, MI-12 sheen, MI-32 theme reveal and others) | Agent | **P56b, next** |
| 7 | Prisma concurrent-query warning; `jit=off` for the app role; lock-hold tail; CopilotKit zod advisory | Agent | As before (P95/P9x/upgrades) |

Closed this chapter: "`/app` is still the Copilot spike page" (the spike is now dev-only at `/dev/copilot`), and owner requests B, C and D.

## 9. How to verify
- `git log --oneline 2d814dc..HEAD`: 9 commits plus this report, all authored by the owner, with no trailers (checked: 0 matches).
- **Tests:** `pnpm lint && pnpm typecheck && pnpm test` (with Docker running) gives 714 tests.
- **E2E:** `docker compose -f infra/docker-compose.yml up -d`, then `pnpm dev` (web :3000 + api :4000). Then: `PLAYWRIGHT_BROWSERS_PATH=D:/Tools/ms-playwright pnpm --filter @herbproof/web e2e` gives 2 passed.
- **Look at it:**
  - `http://localhost:3000/dev/ui` shows every primitive, domain component and state, in light and dark;
  - `/app` after "Enter as" (sandbox) shows the shell;
  - stop the API to see the waking card.
- **Live:** `https://herbproof.vercel.app/app` (sign-in state), `/hi/app`, `/nowhere` (404), `/api/ready`.
- **CI:** green on every chapter commit through `f1f4e45`; `c1716f0` was still running at writing time.
- **Code most worth a second opinion:**
  - `apps/web/src/lib/api/client.ts`: envelope parsing, the cold rule;
  - `apps/web/src/components/domain/{MassBalanceBar,QtyInput,DispositionAllocator}.tsx`;
  - `apps/web/src/components/shell/{AppShell,tour}.tsx`;
  - `apps/web/src/lib/i18n/messages.test.ts`: the catalogue rules;
  - `apps/api/src/core/sandboxState.ts`: the background reset.

## 10. Next
**P56b: motion kit** (micro-interactions MI-01…MI-32). I stopped here as you asked, so you can switch to high effort.
