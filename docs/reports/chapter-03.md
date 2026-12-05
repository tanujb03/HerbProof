# HerbProof: report for chapter 03 (P20–P23): catalog, sites, lots, evidence

> Period: 5 Dec 2026 (planned 13–14 Dec). Written for the owner to verify direction and decisions against `docs/SDD.md` and the promptbook, by itself or with another Claude chat. Also covers the five owner-requested changes made before the chapter started. Every claim is backed by the repo (`docs/progress.md`, ADRs, commits) or a run I did.

## 1. Summary
- **Done:** P20 catalog, P21 sites, P22 lots, P23 evidence. Each has its own commit; CI green on every one; each auto-deployed to Render (migrations applied on Neon) and Vercel.
- **Tests:** **235 passing** (shared 43, api 192), up from 158 at the end of chapter 02. All run against real Postgres.
- **New database guards:** trigram search index; "only a DRAFT lot may lack its code"; `package_count ≥ 0`; evidence MIME allow-list and 5 MB cap enforced in the database, not only in code.
- **Rules advanced:** R3 (submitted lots never edited in place; approved spec versions frozen), R11 (Copilot can't approve a spec version, tested), R12 (every new command and query is automatically in the non-member 403 matrix; other orgs get not-found; public site view can't carry coordinates).
- **No owner decisions needed in this chapter.** One owner action remains open from earlier: none (the Gemini cap item was closed before the chapter).

## 2. Owner-requested changes done first (5 Dec)
| # | Change | Commit | Verified |
|---|---|---|---|
| 1 | `.claude/settings.local.json` ignored | `31492bc` | — |
| 2 | Everything in Singapore: Vercel functions `sin1` (`apps/web/vercel.json`), Render `singapore`, Neon `aws-ap-southeast-1`; ADR-0006 updated; open item removed | `5125140` | Live deploy reports `regions: ["sin1"]`; Copilot still streams (`RUN_STARTED` 0.5 s vs 0.9 s before) |
| 3 | Model `gemini-3.5-flash-lite` (RPD 500), `COPILOT_GLOBAL_DAILY_CAP` default 400, thinking level `low` (never `minimal`) in one model config; ADR-0004/0006, progress, report updated | `a02f240` | Live probe: plain 1.6–1.9 s, tool call 3.1 s; deployed tool call + streamed answer 3.7 s |
| 4 | Owner's SDD + `.env.example` edits reviewed and committed | `63e14ea` | Consistent with the code |
| 5 | P95 note: least-privilege app role (no TRUNCATE/DDL on `audit_event`), migrations via `DIRECT_URL` | `ba859df` | — |

## 3. What was built
**P20 Catalog** (`modules/catalog`): `material.create` ("Genus species" regex; duplicate pair → `E_ALREADY_EXISTS`), `spec.create`, `specVersion.createDraft` (copies the latest parameters; one draft at a time), `specVersion.updateDraft` (whole parameter list replaced; MAX/MIN/RANGE/REPORT_ONLY rules; unique codes; optimistic `row_version`), **`specVersion.approve` (RESERVED, QA)** (≥ 1 REQUIRED parameter; retires the previous APPROVED in the same transaction), `specVersion.retire`; queries `material.search` (botanical, common, Hindi/Marathi names; trigram ranking catches typos), `spec.list`, `spec.get`, `spec.compare` (added/removed/changed). Demo versions carry "DEMO VALUES — not official pharmacopoeial limits".

**P21 Sites** (`modules/sites`): `site.create`, `site.update`, `site.list`; state from the 28 states + 8 UTs list; coordinates in pairs, ≤ 6 decimals. **`toPublicSite()` / strict `PublicSiteDTO`** is the only shape any public or cross-org output may use: district (if allowed) and state, never coordinates; a stray `lat`/`lng` makes it fail.

**P22 Lots** (`modules/lots`): `lot.createDraft` / `updateDraft` / `discardDraft` (DRAFT tier), **`lot.submit`** (assigns `LOT-YYYY-NNNNNN`, ACTIVE, `initial_qty_g`, writes a CREATE operation as the lineage root), **`lot.amend`** (declaration fields only, one `lot_amendment` row + audit per changed field; quantity → "Quantity changes only through operations"); queries `lot.list` (filters, stable cursor, DEPLETED hidden by default), `lot.get` (derived alert, counts per tab), `lot.history` (newest first; other orgs' events without their data). DTOs always give `qtyG` (string) and `qtyKg` (3 decimals).

**P23 Evidence** (`modules/evidence`, `routes/evidence.ts`, `core/storage`): streamed multipart upload (busboy), 5 MB hard cap, type decided by magic bytes (PDF/PNG/JPEG/WebP only), SHA-256 stored, blob + row + audit in one transaction (`StoragePort` with the Postgres blob adapter; S3 stub), supersede keeps the old file, sandbox cap 50 with the exact reset message, download as `attachment` + `nosniff`, foreign org → 403.

## 4. Decisions worth checking (with reasons)
1. **`lot.submit` confirms what was seen.** The client sends back quantity, material, site and harvest date; any difference from the stored draft is refused. A stale screen or a Copilot misreading can't submit something other than what the person confirmed, and the prompt's `criticalFields` have real inputs for the read-back.
2. **Lot table additions** (beyond SDD §9.2, required by P22): nullable `code` until submit (+ DB check that only drafts lack it), `package_count`, `package_type`, `collector_names`, `notes`, `updated_at` (cursor), and a list index.
3. **Approve is race-safe.** Every state change is conditional on the state read; two different drafts approved at once hit the partial unique index → `E_CONFLICT_VERSION`; the same draft approved twice → exactly one succeeds. Tested with a forced overlap, not timing luck.
4. **Spec limits are exact decimals** (lab values, `numeric`), compared with integer arithmetic. "2.00" equals "2"; no floats anywhere.
5. **Materials are a global catalog** (SDD §9.2): any org's admin/QA can add one; sandbox orgs share it (flagged for P48).
6. **Evidence routes are a prompt-mandated exception** to "generated routes only"; the routes only parse/stream, and every rule lives in registry commands (same runner, idempotency, audit). File bytes appear in hashes/audits only as `{ sha256, size }`.
7. **Transactions wait up to 10 s / run up to 15 s** (Prisma's 2 s / 5 s defaults failed a 10-way concurrency test under full load; Render's free CPU is slower).

## 5. Rules R1–R15 after chapter 03
| Rule | Change in this chapter |
|---|---|
| R3 | Submitted lots can't be edited/discarded (`E_LOT_NOT_USABLE`) + DB check on the code; approved spec versions not editable |
| R6 | Drafts can't be used (they can't be submitted without site/date and aren't `ACTIVE`); full input checks arrive with operations (P30) |
| R7 | Every new command audits each entity (approve audits both versions; amend audits the lot + each amendment; discard keeps the removed draft in the audit) |
| R8 | Evidence uploads are idempotent (replay tested) |
| R11 | `specVersion.approve` is RESERVED; Copilot attempt refused (tested) |
| R12 | Matrix now covers catalog, sites, lots, evidence; other orgs' specs/sites/lots/drafts → not found; foreign download → 403; lot history hides other orgs' data |
| Others | Unchanged from chapter 02 (R1, R2, R4, R5, R9, R13–R15 come with operations, lab and QA) |

## 6. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- P20: trigram search + index declared in the schema (otherwise Prisma treats it as drift); exact decimals; one draft per spec + optimistic concurrency; conditional approve; global materials; deterministic race test; fresh app per test (the 60/min limiter).
- P21: strict public site view contract; coordinate rules; labels in web messages (en/hi/mr).
- P22: lot table additions; submit confirmation; draft rules; amend rules; visibility; transaction limits.
- P23: route exception; bytes → digest; `evidence_blob.mime` + CHECKs; 5 MB boundary handling; access rules; supersede; S3 stub.

## 7. Incidents during the chapter (and fixes)
- **Hung Prisma command / stale migration lock:** an interrupted `migrate dev` left a session holding Prisma's advisory lock for 48 min; I ended only my two stale dev-DB sessions. Prisma commands now run with stdin closed so they can't wait on a prompt.
- **C: drive filled (owner-reported):** paused; removed unused Docker containers/images (on D:); caches and temp now on D: via the launchers. My own C: use was small; the largest growth was the Claude desktop VM disk.
- **Edits that silently didn't apply** (formatter had reflowed text) were caught by assertions or re-reads; one test file got control bytes from an escaping mistake and was repaired byte-exactly. No incorrect code was committed.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | Sandbox orgs share the global material catalog; decide whether sandbox materials are isolated | Agent | P48 (sandbox) |
| 2 | `/app` is still the Copilot spike page | Agent | P5x/P6x |
| 3 | Production DB has smoke-test accounts (`p14-deploy-check-…`, `deploy-smoke@test.local`) | Agent | P48 tooling or keep as smoke tests |
| 4 | Least-privilege production DB role | Agent | P95 |
| 5 | Remove the ignored zod advisory when CopilotKit moves to zod 4 | Agent | Each CopilotKit upgrade |

## 9. How to verify
- `git log --oneline 31492bc^..HEAD`: 9 commits (5 owner changes + 4 prompts), all authored by the owner, no trailers.
- `pnpm lint && pnpm typecheck && pnpm test` (Docker running): 235 tests.
- Live: https://herbproof.vercel.app/api/ready → `{"ok":true}`; `/api/q/lot.list` without a session → 401.
- Read `apps/api/src/modules/lots/commands.ts` (`lot.submit`) and `packages/shared/src/schemas/sites.ts` (`toPublicSite`) for the two decisions most worth a second opinion.

## 10. Next
Chapter 04 (P30–P32): operations (merge/split/process with row locks and exact mass balance, R1/R2/R6 + the property test), transfers (dispatch/receive/cancel with discrepancy), and the tenant-isolation matrix.
