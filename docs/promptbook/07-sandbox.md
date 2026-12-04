<!-- GENERATED from docs/promptbook/src/07-sandbox.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 07 · Sandbox (Day 16, 25 Dec)

### P48 · Seed, story, role switching, reset, story progress
**When:** Day 16 · **SDD:** §14, §23, screen 02 · **Depends on:** P47

**Do exactly this:**
1. `prisma/seed/catalog.ts`: 12 materials from SDD §23. **Verify every botanical name** against a reliable source (POWO / Kew, `powo.science.kew.org`) and record the source URL in a comment per material: Withania somnifera, Asparagus racemosus, Tinospora cordifolia, Ocimum tenuiflorum, Bacopa monnieri, Phyllanthus emblica, Terminalia chebula, Azadirachta indica, Curcuma longa, Terminalia arjuna, Chlorophytum borivilianum (Guduchi is an alias of Tinospora cordifolia).
2. `prisma/seed/demoSpecs.ts`: the parameters from SDD §23, `is_demo=true`, two specs (Manufacturer X, Manufacturer Y). Demo limits: Pb ≤ 10.0 ppm, Cd ≤ 0.3, As ≤ 3.0, Hg ≤ 1.0, TAMC ≤ 10⁵ cfu/g, Salmonella absent (text), total ash ≤ 7.0 %, acid-insoluble ash ≤ 1.0 %, LOD ≤ 12 %, foreign matter ≤ 2 %, alcohol-soluble extractive ≥ 15 %, water-soluble extractive ≥ 10 %, withanolides REPORT_ONLY. Label the source as "DEMO VALUES — not official pharmacopoeial limits".
3. `modules/sandbox/seedStory.ts`: create the sandbox orgs (Collector group A/B/C, Aggregator & Processing Co., Shree Labs, Manufacturer X, Manufacturer Y) and **7 users** with characters:
   - Asha P. (COLLECTOR, A);
   - Sunil D. (PROCESSOR, Aggregator);
   - Ravi K. (LAB_TECH, Shree);
   - Dr R. Iyer (LAB_SIGNATORY, Shree);
   - Meera K. (QA_MANAGER + ORG_ADMIN, X);
   - Farah S. (QA_MANAGER, Y);
   - Joseph M. (ORG_ADMIN, Aggregator).
   Add partner links along the chain. Then **replay the story through the real commands** (never direct inserts), with fixed story codes injected through a seed-only `codeOverride` option the runner honours only when `ctx.isSandbox && ctx.via==='SYSTEM'`: COL-A-01 120 kg, COL-B-01 100 kg, COL-C-01 80 kg → merge AGG-01 300 → process PWD-01 285 (foreign matter 12, moisture 3) → split PWD-01A 185, PWD-01B 100 → dispatch both → X receives 180 + 5 damaged, Y receives 100 → sample 0.5 from PWD-01A → TO-2026-000041 → results (Pb 14.2, Cd < 0.2 LOQ, As 1.1, Hg 0.3, TAMC missing, withanolides 0.38 %) entered by Ravi, signed by Dr Iyer → QA decide 150 reject + 29.5 quarantine → investigation raised by Meera → flags on 6 lots, Y notified. Add the healthy Shatavari chain and ~60 historical lots (deterministic PRNG seed 42).
4. **Story mode support** (screen 02):
   - `sandbox.storyCheckpoint` records seed checkpoints `S0…S9`, the state *before* each of the nine story steps.
   - `sandbox.reset({ to: 'S0'|'FULL' })` resets the shared sandbox. `FULL` is the default story-complete state; `S0` is "before stop 1" for walkthroughs. Global limit once per 2 min (`E_RATE_LIMITED` with `details.retryAfterS`).
   - `sandbox.storyProgress` (query): for this browser session (cookie `hp_story`, uuid), which of the 9 steps are done (derived from audit events by sandbox users since the session's reset marker) and which stop is current.
   - `sandbox.storyAdvance`: no-op command used by the web to mark "Next" skips.
5. `sandbox.switchUser(roleKey)`: only when `SANDBOX_ENABLED`; creates a Better Auth session for the seeded user (use Better Auth's server API, not a password); 20/hour/IP.
6. `GET /api/public/sandbox/roles` → 7 roles `{ key, label, orgName, station, hint, character }`.
7. `pnpm --filter @herbproof/api seed` runs catalog + specs + the story. `reset` must finish in < 5 s (measure it; log it in progress).
8. Tests: the story replay leaves the exact quantities above; reset idempotency; switchUser refuses non-sandbox users.

**Acceptance:** `pnpm seed` then `curl /api/public/live-lot` → PWD-01B under investigation.
**Commit:** `feat(sandbox): story seed via real commands, checkpoints, switch user, reset [SDD §14, §23]`
