# HerbProof: report for chapter 06 (P45–P47): QA, lineage, recall, passport, My Work

> Period: 6 Dec 2026 (planned 22–24 Dec). Written so the owner can check direction and decisions against `docs/SDD.md` and the promptbook, alone or with another Claude chat. It also covers the two owner requests made before the chapter. Every claim is backed by the repo (`docs/progress.md`, ADR-0009, commits) or by a run I did.

## 1. Summary
- **Done:**
  - your two requests (SDD v1.4.2 additions; D: cleanup with a report);
  - P45 QA reviews and disposition;
  - P46 lineage, recall impact, investigations and recall;
  - P47 passport, notifications and My Work.

  CI passed on every commit. Render and Vercel deployed each one; P47 needed one manual retry (§7).
- **Tests: 586 passing** (shared 49, api 537), up from 502. The isolation matrix now covers **77/77** registry entries (134 cases).
- **Your passport rule is met:** the passport builds only on the strict public lot view. Every lot field comes from `toPublicLot`, and the passport DTO is strict at every level. A test snapshots the exact key set and checks that no private value, quantity or raw lab value appears.
- **Performance (prompt target < 200 ms):** on a 2,000-lot random DAG, `lineage.trace` p95 is **65–71 ms** and recall impact p95 is **40 ms**. Recall impact was 439 ms until I found that Postgres JIT compilation took 372 ms of it (§4).
- **Rules advanced:** R5 (partial disposition, exact sums), R13 (segregation of duties including sources and submitters), R15 (investigations never touch another org's lots; tested by snapshotting state), and R11 for `qa.decide`, quarantine release/reject and `lot.recall`.
- **Owner actions (§8):** compact Docker's WSL disk (about 25 GB back on D:), and add `connect_timeout=30` to `DIRECT_URL` on Render.

## 2. Owner requests done first
| # | Request | Commit | Result |
|---|---|---|---|
| 1 | SDD §12.6: "< LOQ" against a MIN limit (LOQ ≤ min → NON_CONFORMING, else INCONCLUSIVE), plus RANGE's lower bound and the INCONCLUSIVE fall-backs; §9.2: test-request rules including **spec must match the lot's form**; v1.4.2 change-log rows 2–3 | `e3bd494` | — |
| 2 | Disk cleanup, HerbProof only | `817b31b` | D: **8.8 → 9.2 GB free** (343 MB freed) |

**What the cleanup found:**
- **`docker system df`:** images 844 MB (`postgres:16-alpine` for HerbProof and `postgres:17-alpine` for spring-boot, both in use), 3 containers (49 kB), 15 volumes (1.3 GB; other projects' volumes untouched), build cache 0 B.
- **Removed:**
  - build cache (0 B) and dangling images (none);
  - HerbProof's two stopped containers (the data volume is kept, and they were recreated with `docker compose up -d`);
  - one unreferenced pnpm package;
  - `.turbo` (115 MB), `apps/web/.next` (229 MB) and the per-package `.turbo` / `test-results` folders.
- **Not touched:** the launcher's npm cache (648 MB, `D:\Tools\cache\npm`), and the pnpm store (1.6 GB, hard-linked with `node_modules`).
- **Where D: actually goes** (read-only survey): `D:\DockerDesktopWSL` takes **31 GB**, although Docker only uses about 2.2 GB. The WSL virtual disk grows but never shrinks on its own. Also `SteamLibrary` 59 GB and `D:\Projects` 9.2 GB.
- **A correction:** local and CI Postgres is **16**; only production (Neon) runs 18. The chapter 04/05 reports and ADR-0011 said "local Postgres 18", and they're fixed.

## 3. What was built
**P45 QA** (`modules/qa`, ADR-0009 now Accepted):
- **`qa.openReview`:** the spec version must be APPROVED and pinned on a signed test order of this lot's samples, so the review is judged on the pinned version (R9). One open review per lot; the quantity defaults to the whole lot; the review links the transfer that brought the lot in.
- **`qa.dossier`:**
  - declared vs received quantities, and the transfers your org took part in;
  - the sample, the order, and the signed set with signer and submitter;
  - a fresh evaluation, and the origins with their **share of this lot**;
  - the evidence;
  - a **sha256 hash** of the dossier.
- **`qa.decide` (RESERVED):**
  - R13; R5 through the ledger's `planDispose` (closes the last part of chapter 04's item 7);
  - one child lot per kind: ACCEPT → ACTIVE, QUARANTINE → QUARANTINED, REJECT → REJECTED;
  - a DISPOSE operation with lineage edges; the parent keeps any rest or becomes DEPLETED;
  - the evaluation snapshot and dossier hash are stored, and the sender is notified.
  - A decider may send the hash they saw; if the dossier changed in the meantime, the decision is refused.
- **`qa.releaseQuarantine` / `qa.rejectQuarantine`** (RESERVED, R13) and `qa.list`.

**P46 Lineage** (`modules/lineage`):
- **TypedSQL recursive CTEs:** upstream and downstream (depth ≤ 50), and recall impact = root ∪ ancestors ∪ all their descendants.
- **`lineage.trace`:** returns React Flow nodes and edges with levels and **contribution shares**. Shares are computed over the full lineage and then cut to the display depth. Another org's lots show identity, holder name and alert only.
- **`lineage.recallImpact`:** returns rows plus counts of lots and orgs. It is cached for 60 s and the cache is cleared **after commit** by any command touching those lots (a new after-commit hook in the runner).
- **`investigation.raise`:** only for an org that is part of the lineage. It flags every related lot that isn't recalled and that this org hasn't already flagged, and notifies holders and origin orgs with a `/app/trace/<root>` link. It changes **no** status or quantity (R15, asserted with a full before/after state snapshot).
- **`investigation.clear`** (the raiser or the holder; one flag, or all flags of a root) and **`lot.recall`** (RESERVED, holder's QA, terminal).

**P47 Passport, notifications, My Work:**
- **`passport.publish` / `passport.revoke`:** 10-character Crockford base32 slugs, and a new `passport.org_id` column for the issuing org.
- **`GET /api/public/passport/:slug`** (cached 60 s):
  - lot: status, alert and since when;
  - origin: public places, wild vs cultivated **by mass**, number of source lots, harvest years;
  - process steps in order, with org names;
  - test results per parameter group, with a LAB-SIGNED badge and no raw values;
  - the disclaimer, **verbatim from the Screens canvas**.
- **Notifications:** `notification.list` (unread first, cursor), `markRead`, `markAllRead`, with role-targeted notifications shown only to that role.
- **`mywork.queue`:** sections **exactly** as screen 06's role table, merged for multi-role users, each with at most 5 items, plus the investigation banner.
- **`GET /api/public/live-lot`:** sandbox lots only, cached 30 s.

## 4. Performance (P46 item 7)
**Setup:**
- 2,000 lots in a deterministic **layered** random DAG: 8 layers of 250 lots, each lot taking 1–3 parents from the layer below. About 3,400 edges; the largest impact set is 1,779 lots.
- 60 random lots queried, on local Postgres 16.

| Query | p50 | **p95** |
|---|---|---|
| `lineage.trace` (both directions, depth 3) | 15–16 ms | **65–71 ms** |
| `lineage.recallImpact` (cache bypassed) | 28–30 ms | **40 ms** |

**How it got there:**
1. **My first generator was unrealistic.** Parents were picked among the previous 40 lots, which built chains about 1,900 levels deep, and the test timed out. Real lineage is a few layers deep, so I replaced it.
2. **Exact fractions don't scale.** Shares were exact rationals, and their denominators grew to thousands of digits. They are now 18-decimal integer fixed point: still integers, no floats, with an error below 1e-15 % (the display shows 0.1 %).
3. **JIT was most of the recall-impact time.** p95 was 439 ms. `EXPLAIN ANALYZE` showed **372 ms of JIT compilation for a query that runs in about 15 ms**: the recursive CTE's estimate (230k rows vs about 950 actual) crosses the JIT cost threshold. A migration now sets `ALTER ROLE CURRENT_USER SET jit = off`. JIT only pays off for long analytical queries, and this app has none. An own-role setting needs no superuser, so it works on Neon, and it was applied there.
4. **Recursion on ids only.** Recall impact now recurses on lot ids alone. Each lot is visited once; the query also ends on a corrupt (cyclic) graph, and it covers the **whole** lineage, because a recall must not miss a far relative.

## 5. Decisions worth checking (with reasons)
1. **R13 has one exception.** Child lots of a QA disposition count the QA decider as their declarer, so without it a QA manager could never release a quarantine they set. Disposition children are therefore excluded from "creators", while their production ancestors still count. Everyone else is covered:
   - whoever declared the lot or any of its sources;
   - whoever submitted any of them (read from the audit trail);
   - whoever ran the operation that produced it (so a processor can't approve their own output).
2. **What the review is judged on.** The review uses the spec version pinned on a signed order of this lot's samples. Judging a supplier's results against a different spec would need parameters matched across versions; I left that out.
3. **Which tests a passport shows.** It uses the lot's own tests, then those of the lot it is a **portion** of (single-parent split or disposition). A merge or process makes new material, so tests don't carry through it. A signed retest replaces the order it retested.
4. **Passport issuer.** A new column, `passport.org_id`, because the lot's holder changes after a transfer. One live passport per lot; republishing after a revoke gives a **new** link.
5. **Investigations are per org.** Another org's open flag on a lot doesn't stop your own investigation of it, so each investigating org gets its own read access.
6. **Notifications are read per user** (`notification_read`). My Work items carry data only (names, codes, kg), and the web will build the sentences, following the no-hard-coded-strings rule.
7. **Two privacy catches made during the chapter:**
   - the quarantine and recall commands return the view-aware lot DTO, so a received lot never exposes the origin org's collector names;
   - the passport uses `toPublicLotView` only.

## 6. Rules R1–R15 after chapter 06
| Rule | Change in this chapter |
|---|---|
| R5 | Σ allocations = quantity under review, each > 0, each kind once; a partial review keeps the rest (tested) |
| R6 | Recalled lots are refused by every operation (tested after `lot.recall`) |
| R7 | One audit event per flag; disposition audits the review, the parent and every child |
| R11 | `qa.decide`, `qa.releaseQuarantine`, `qa.rejectQuarantine` and `lot.recall` are RESERVED; Copilot attempts give `E_RESERVED_HUMAN_ONLY` (tested) |
| R12 | Matrix covers 77/77 entries; traces and recall impact redact other orgs' lots; the passport is a strict whitelist |
| R13 | Declarer, submitter (from the audit trail) and source creators can't decide or release; tested for each |
| R15 | Investigations change no other org's status or quantity (state snapshot before and after); only flags and notifications cross orgs |
| Others | Unchanged from chapter 05 (R1–R4, R8–R10, R14) |

## 7. Incidents
- **The P47 Render build failed** at `prisma migrate deploy`: `P1001: can't reach the Neon server`. Neon's free tier suspends idle compute, and Prisma's default 5-second connect timeout likely ran out while it woke. Nothing was applied, and the previous version stayed live. One manual redeploy of the same commit succeeded; the live passport and live-lot endpoints answer correctly.
- **My own test mistakes, all caught by the tests themselves:**
  - an arithmetic slip in a shares expectation (75.1 %, not 75.0 %);
  - a slug test that wrongly called Q a non-Crockford character;
  - a quarantine test that tried to review a lot with no tests of its own.

  No incorrect code was committed.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | **Compact Docker's WSL disk** (`D:\DockerDesktopWSL`, 31 GB vs ~2.2 GB used), likely ~25 GB back. Don't use Docker Desktop's "Clean / Purge data": it deletes every project's data. On Windows 11 Home (no Hyper-V `Optimize-VHD`): quit Docker Desktop, run `wsl --shutdown`, then in an admin `diskpart`: `select vdisk file="<the .vhdx under D:\DockerDesktopWSL>"`, `attach vdisk readonly`, `compact vdisk`, `detach vdisk` | **Owner** | Soon (D: at 8.9 GB free) |
| 2 | Add `connect_timeout=30` to `DIRECT_URL` in Render's env, so a cold Neon doesn't fail migrations | **Owner** | Before the next schema change |
| 3 | The least-privilege app role (P95) also needs `jit = off` | Agent | P95 |
| 4 | Lock-hold tail is client round trips (ADR-0011); revisit above 250 ms in production | Agent | P9x |
| 5 | Sandbox orgs share the global material catalog | Agent | P48 |
| 6 | `/app` is still the Copilot spike page | Agent | P5x/P6x |
| 7 | Production DB has smoke-test accounts | Agent | P48 tooling |
| 8 | Remove the ignored zod advisory when CopilotKit moves to zod 4 | Agent | At each CopilotKit upgrade |

## 9. How to verify
- `git log --oneline 42890c9..HEAD`: 5 commits plus this report, all authored by the owner, with no trailers.
- `pnpm lint && pnpm typecheck && pnpm test` (with Docker running): 586 tests. To repeat the performance run: `pnpm --filter @herbproof/api exec vitest run test/lineage.perf.test.ts`, then read `apps/api/test-results/lineage-perf.json`.
- Live checks:
  - `https://herbproof.vercel.app/api/public/passport/0000000000` returns 404 `E_NOT_FOUND`;
  - `/api/public/live-lot` returns `{"lot":null}` (no sandbox data yet);
  - `/api/q/mywork.queue` without a session returns 401.
- Code most worth a second opinion:
  - `apps/api/src/modules/passport/service.ts` (the whitelist build on `toPublicLotView`);
  - `apps/api/test/passport.test.ts` (`WHITELIST`);
  - `apps/api/src/modules/lineage/service.ts` (`creatorsOf`, the R13 exception);
  - `apps/api/prisma/migrations/*_disable_jit`.

## 10. Next
Chapter 07 (P48): the sandbox seed (with the `<PARENT>-A|-Q|-R` disposition codes), story, role switching, reset and story progress.
