# HerbProof: report for chapter 07 (P48): sandbox

> Period: 6 Dec 2026 (planned 25 Dec). Written so the owner can check direction and decisions against `docs/SDD.md` and the promptbook, alone or with another Claude chat. It also covers the owner's checks made before the chapter. Every claim is backed by the repo (`docs/progress.md`, SDD v1.4.3, commits) or by a run I did, including live checks against production.

## 1. Summary
- **Done:**
  - **The quarantine-release check.** It found a gap: release was one-click. It is now fixed and the rule is in the SDD.
  - **P48 sandbox:** the story seed through the real commands, checkpoints, story progress, switch user, reset, start-up seeding in production.
  - **Open item 5** (sandbox materials) is decided and closed.
  - **Open item 7** (smoke accounts): the cleanup tool is built and tested. You run it once, because it needs the production database URL.

  CI passed on both commits; both are deployed.
- **Tests: 617 passing** (shared 49, api 568), up from 586. The isolation matrix covers **81/81** registry entries.
- **Acceptance, verified in production:** `GET https://herbproof.vercel.app/api/public/live-lot` returns **PWD-01B, UNDER_INVESTIGATION**. "Enter as" also works live: the session cookie passes through the Vercel rewrite.
- **Reset time:**

  | Where | Time | Target < 5 s |
  |---|---|---|
  | Local dev database (3 runs) | **4.3 s** | met |
  | Test database | **1.9–3.8 s** | met |
  | **Production** (Render free plan + Neon, first start-up seed) | **23.6 s** | not met |

  Production is slower because every query is a network round trip on a small CPU. §8, item 3 proposes the fix.
- **Owner attention:**
  - **D: is still at 8.9 GB free.** The compaction didn't reach `docker_data.vhdx` (§2).
  - **Run the smoke-account cleanup once** (§8, item 2).

## 2. Owner checks before the chapter
**D: free space: 8.9 GB, unchanged.**
- `D:\DockerDesktopWSL\disk\docker_data.vhdx` is still **30.8 GB**; that's the file that holds Docker's data.
- The other disk, `D:\DockerDesktopWSL\main\ext4.vhdx`, is only 0.1 GB, and it was modified around the time of your compaction. So the compaction probably targeted that file.
- To reclaim space, quit Docker Desktop, run `wsl --shutdown`, then in an admin `diskpart`:

  ```
  select vdisk file="D:\DockerDesktopWSL\disk\docker_data.vhdx"
  attach vdisk readonly
  compact vdisk
  detach vdisk
  ```

**`connect_timeout=30` on Render's `DIRECT_URL`:** both deploys since then (each runs `prisma migrate deploy`; the second applied `sandbox_reset_delete`) succeeded first time.

**R13 quarantine-release check (commit `369960d`, SDD §13.3 v1.4.3).** Your rule was **not** met: P45 shipped a one-click release (lot id plus reason). It is now fixed:
- **Release and reject are decisions of a new QA review** opened on the quarantined lot. The review covers the whole lot and is judged on the signed results of the lot, or of the lot it is a portion of.
- **Each decision requires** the review's row version, a reason of at least 10 characters, and the **dossier hash** the decider saw. A changed dossier is refused, and the review stores its own snapshot and hash.
- **Release additionally needs something new since the quarantine decision:** an evidence item attached to the lot or the review, or a result set signed after the disposition. Otherwise it is refused with `E_VALIDATION`. Rejecting needs no new proof.
- **Tests:**
  - the one-click shape, a partial review, and "nothing new" are all refused, with the lot and review unchanged;
  - a stale hash is refused, and the new hash after new evidence releases the lot;
  - a newly signed retest also allows release;
  - reject works without new proof;
  - the Copilot, a stranger, and R13 for the declarer are refused.
- ADR-0009 is updated to match.

## 3. What was built (P48)
**Catalog** (`modules/sandbox/seed/catalog.ts`): 11 materials (Guduchi is an alias of Giloy).
- **Every name checked on 6 Dec.** POWO (Kew) **refuses automated requests** (HTTP 403 on every name), so I checked each one against Kew's **IPNI** and the **GBIF backbone**. GBIF is built on Kew's World Checklist (WCVP). All 11 are exact matches and **ACCEPTED**.
- **Recorded per material:** the IPNI id, the GBIF key and the POWO taxon URL (POWO URLs use the IPNI id). A quick browser spot-check of those URLs is worthwhile, since POWO itself couldn't be read.

**Demo specs** (`seed/demoSpecs.ts`):
- Ashwagandha root powder for Manufacturer X and Y, plus a Shatavari spec at Y for the healthy chain.
- All 13 parameters at the prompt's limits; every version `is_demo`, labelled "DEMO VALUES — not official pharmacopoeial limits".
- Salmonella "absent" is modelled as **MAX 0 per 25 g**, because the evaluator has no text limits. It stays enforced rather than merely reported.

**Orgs and characters** (`ids.ts`):
- 7 sandbox orgs and the 7 characters. **Asha also belongs to Collector groups B and C**, so COL-B-01 and COL-C-01 can be declared through real commands.
- Users, orgs and sites have fixed ids, so a reset keeps everyone's sessions. Partner links follow the chain.

**Story** (`seed/story.ts`): replayed **only through `runCommand`**, as each character, with `via: SYSTEM`:
1. Collectors: COL-A-01 120, COL-B-01 100 and COL-C-01 80 kg.
2. Merge → AGG-01 300 kg.
3. Process → PWD-01 285 kg (foreign matter 12, moisture 3).
4. Split → PWD-01A 185 and PWD-01B 100.
5. X receives 180 + 5 damaged; Y receives 100.
6. Sample 0.5 kg → **TO-2026-000041**. Ravi enters Pb 14.2, Cd < LOQ 0.2, As 1.1, Hg 0.3 and withanolides 0.38 % (TAMC missing). Dr Iyer signs.
7. Meera decides 150 reject + 29.5 quarantine → **PWD-01A-R / PWD-01A-Q**.
8. Meera raises the investigation → **exactly 6 flags**, and Y is notified.

**Fixed codes:** they come from a seed-only `codeOverride`, which the runner refuses unless the call is `via SYSTEM` in a sandbox org. TO-2026-000041 can never be issued to a real org: the 2026 counter is kept at 41 or above.

**Base world**, deterministic with PRNG seed 42:
- a healthy **Shatavari chain**: tested, accepted, with a **published "verified" passport**;
- **60 historical lots**: 15 of them shipped and merged in threes, 3 left as drafts.

**Story mode:**
- **Checkpoints:** `sandbox.storyCheckpoint` (seed only) records S0…S9 as audit markers.
- **Reset:** `sandbox.reset({ to: 'S0' | 'FULL' })` is for sandbox users only, once per 2 minutes globally (`retryAfterS`). It re-seeds after commit.
- **Progress:** `sandbox.storyProgress` derives the stops from audit events since the latest S0, plus this visitor's skips. `sandbox.storyAdvance` records "Next" skips, and stop 9 (a read) as done.

**Switch user:**
- **`POST /api/cmd/sandbox.switchUser`** opens a normal Better Auth session for the chosen character through a **server-only** plugin endpoint, which is never reachable over HTTP.
- It works only when `SANDBOX_ENABLED`, only for users whose every membership is a sandbox org, and at most 20 per hour per IP.
- **`GET /api/public/sandbox/roles`** serves the 7 role cards.

**Seeding:** `pnpm --filter @herbproof/api seed` (or `-- --s0` for the walkthrough start). **The API also seeds itself at start-up** if the sandbox was never seeded, because Render's free plan has no shell.

## 4. Decisions worth checking (with reasons)
1. **Investigations no longer flag the raiser's own lots** (a change to P46). SDD §4.4 makes flags advisory to *other* holders, and the raiser deals with its own lots through QA. This is what gives the story its 6 flags.
2. **A narrow R3 exception for the reset** (migration `sandbox_reset_delete`). The reset must delete the sandbox's signed results, so DELETE is allowed only inside a reset transaction (a transaction-local flag) **and** only for sandbox orgs' orders. Updates stay forbidden everywhere. Tests show a signed set can't be deleted without the flag, and a real org's signed set can't be deleted even with it.
3. **Audit events survive a reset**, since the log is append-only. Story progress uses them, starting from the latest S0 marker.
4. **The seed lives in `src/`, not `prisma/seed/`.** The production build compiles only `src/`, and the server must rebuild the sandbox itself.
5. **Switch user is an auth exception** to the registry. No session exists yet when it runs, and it must never be a Copilot tool.
6. **Open item 5 decided:** the material catalog stays global and verified. `material.create` is refused for sandbox orgs, so the public demo can't pollute real organisations' catalog.
7. **Open item 7:** the cleanup removes only the P14 test addresses (`p14-deploy-check-*@test.local`, `deploy-smoke@test.local`), and only orgs with no other members and no domain data. The default is a dry run.

## 5. Rules R1–R15 after chapter 07
| Rule | Change in this chapter |
|---|---|
| R3 | Unchanged for real organisations. A tested, narrow DELETE-only exception applies to sandbox orgs inside a reset transaction |
| R11 | The quarantine release/reject decisions stay RESERVED, now with a required dossier read-back |
| R12 | Matrix covers 81/81 entries. Sandbox commands are refused for real orgs; switch-user is refused for anyone in a real org |
| R13 | A quarantine release needs a new review and new evidence, so the QA-child exception can't become a one-click release |
| R15 | Flags go only to other holders' lots; still no status or quantity changes |
| Others | Unchanged from chapter 06 |

## 6. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- **Quarantine release:** the review-based rule (v1.4.3).
- **P48:**
  - name verification through IPNI and GBIF; the seed's location; Salmonella as MAX 0;
  - Asha in groups B and C; codeOverride and the TO counter guard;
  - investigation own-lot exclusion;
  - reset design, the R3 exception and the timing;
  - checkpoints and progress, switch user, start-up seeding, live-lot via flags;
  - open items 5 and 7.
- **Smaller fixes found on the way:**
  - queries inside transactions are now sequential (`inOrder`);
  - stale "ADR-0007" comments corrected to ADR-0011;
  - a latent flake in the P30 database property test fixed;
  - tests that searched for short numbers now search for values that can't occur inside timestamps.

## 7. Incidents
- **The quarantine check found a real gap** in my own P45 work (one-click release). It was fixed before chapter 07 started.
- **A full test run caught a pre-existing flaky test** from P30. A random seed made an output of exactly 0.000 kg. The validation error was correct, but the test counted it as a crash. I fixed the test and replayed that seed, which passes.
- **POWO blocks automated reads**, so name verification used Kew's IPNI and GBIF instead (§3).

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | **Compact `D:\DockerDesktopWSL\disk\docker_data.vhdx`** (30.8 GB); the steps are in §2 | **Owner** | Soon (D: at 8.9 GB) |
| 2 | **Remove the smoke accounts (open item 7):** run `pnpm --filter @herbproof/api cleanup:smoke` with `DATABASE_URL` set to Neon production. It's a dry run that lists what it would remove; add `-- --apply` to delete. Expect one user `p14-deploy-check-…@test.local` with "P14 Deploy Check Org", and `deploy-smoke@test.local` | **Owner** | Once, ~2 min |
| 3 | **Production reset takes ~24 s.** Proposal: answer the reset at once and rebuild in the background ("resetting…" on screen), and send the history lots in fewer, larger commands | Agent | With the sandbox UI (P5x), or earlier if you prefer |
| 4 | Spot-check the 11 POWO URLs in a browser (POWO refuses automated reads) | Owner (optional) | Any time |
| 5 | Prisma 7.10 issues concurrent queries inside transactions (a pg deprecation warning; harmless on pg 8). Re-check when upgrading Prisma or before pg 9 | Agent | At each Prisma upgrade |
| 6 | The least-privilege app role (P95) needs `jit = off` | Agent | P95 |
| 7 | Lock-hold tail is client round trips (ADR-0011) | Agent | P9x |
| 8 | `/app` is still the Copilot spike page | Agent | P5x/P6x |
| 9 | Remove the ignored zod advisory when CopilotKit moves to zod 4 | Agent | At each CopilotKit upgrade |

Closed this chapter: **5** (sandbox materials: decided, enforced, tested) and the code part of **7** (cleanup tool; running it is item 2).

## 9. How to verify
- `git log --oneline 1c688b1..HEAD`: 2 commits plus this report, all authored by the owner, with no trailers.
- `pnpm lint && pnpm typecheck && pnpm test` (with Docker running): 617 tests. Then `pnpm --filter @herbproof/api seed`, and `/api/public/live-lot` returns PWD-01B under investigation.
- **Live checks:**
  - `https://herbproof.vercel.app/api/public/live-lot` → `{"code":"PWD-01B","statusLabel":"UNDER_INVESTIGATION"}`;
  - `/api/public/sandbox/roles` → 7 roles;
  - `POST /api/cmd/sandbox.switchUser {"roleKey":"qa_y"}` → Farah's session.
- **Code most worth a second opinion:**
  - `apps/api/src/modules/sandbox/seed/story.ts` (the story);
  - `apps/api/prisma/migrations/*_sandbox_reset_delete` (the R3 exception);
  - `apps/api/src/auth/sandboxSession.ts` with `apps/api/src/routes/sandbox.ts` (switch user);
  - `apps/api/src/modules/qa/commands.ts` (`quarantineCommand`).

## 10. Next
Chapter 08 (P5x): the UI foundation.
