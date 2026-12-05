# ADR-0006: Free-tier hosting and their limits (verified numbers)

- **Status:** Accepted
- **Date:** 2026-12-05
- **SDD refs:** §7 (free-tier caveats), §15.10, §22, §26, S8

## Context
HerbProof must cost ₹0/month (G6, S8): no card-required or metered plans. The SDD asked P14 to verify each provider's limits and record them with dates and sources, because they shape the architecture (cold starts, pool sizes, Copilot quota, evidence size caps).

## Decision
Web on **Vercel Hobby**, API on **Render free** (Singapore), Postgres on **Neon free** (Singapore, `aws-ap-southeast-1`), LLM **Gemini API free tier** with `gemini-3.5-flash`. Deployed 5 Dec 2026:
- Web: Vercel project `herbproof` (root `apps/web`, Node 24, pnpm 11 via corepack).
- API: Render `herbproof-api` → https://herbproof-api.onrender.com
- DB: Neon project `herbproof` (`icy-waterfall-24792829`, Postgres 18), branches `main` (production) and `dev`. The app uses the pooled URL; migrations use the direct URL (`DIRECT_URL`).

**Region: all hosting in Singapore.** Vercel functions run in `sin1` (`apps/web/vercel.json`), Render in `singapore` (`infra/render.yaml`), Neon in `aws-ap-southeast-1` (Singapore), so a request from India stays in one region end to end. The Gemini API region is not selectable on the free tier.

## Verified limits (read 5 Dec 2026)
### Render free web service ([docs](https://render.com/docs/free))
- Spins down after **15 minutes** without inbound traffic; spin-up takes **about one minute**.
- **750 free instance hours** per workspace per month (one always-on service uses ~744).
- **0.1 CPU / 512 MB RAM**; **ephemeral filesystem** (never store files on disk); Render may restart a free service at any time.
- Bandwidth and build minutes: counted, amounts not stated on the page (see the dashboard's Included Usage).
- Keep-alive pinging: not addressed on the page. We still run **no pinger** (SDD §7): warm-up on landing + "waking the server" state.
- Free Render Postgres (1 GB, expires after 30 days) is **not** used; Neon is the DB.

### Neon free ([pricing](https://neon.com/pricing), [plans](https://neon.com/docs/introduction/plans), both updated 2026-12-01)
- $0, permanent, no card. **100 projects**, **10 branches per project**.
- **100 CU-hours per project per month**; autoscaling up to 2 CU (8 GB); **scale to zero after 5 minutes** (can't disable). Free projects are not paused for inactivity.
- **1 GB storage per project** (20 GB across all free projects); **5 GB egress per project per month**.
- 6-hour history (instant restore), 1 manual snapshot, 1-day monitoring.
- Over-limit: exceeding CU-hours or egress suspends compute until the next period; storage over cap blocks writes.
- Implications: evidence blobs stay capped (5 MB/file, ~50 sandbox files); LangGraph checkpoints share the 1 GB; Prisma pool `max: 5` (SDD §18).

### Gemini API free tier ([rate limits](https://aistudio.google.com/docs/rate-limits), [pricing](https://aistudio.google.com/docs/pricing))
- Limits are **per project, not per API key**; RPD resets at **midnight Pacific**.
- Per-model free-tier **RPM/TPM/RPD are no longer published on the docs pages**: they appear only on the signed-in AI Studio rate-limit page (https://aistudio.google.com/rate-limit). **Owner to read the numbers for `gemini-3.5-flash` there and set `COPILOT_GLOBAL_DAILY_CAP` ≈ 80% of RPD (SDD §15.10).** Until then the cap stays unset (Copilot quota is built in P78).
- Free-tier content **is used to improve Google's products** (pricing tables: "Used to improve our products: Yes" on free tiers). Real workspaces show the "don't enter confidential data" notice (`docs/privacy.md`); the sandbox is synthetic.
- Model probe on 5 Dec 2026 (one "reply ok" call each): `gemini-3.5-flash` ~4 s, `gemini-3.1-flash-lite` ~1.3 s, `gemini-flash-lite-latest` ~7 s, `gemini-3.7-flash` ~28 s, `gemini-3.8-flash` ~46 s, `gemini-2.5-flash` closed to new users. Chosen: **`gemini-3.5-flash`** (speed + tool calling); fallback candidate `gemini-3.1-flash-lite`.

### Vercel Hobby ([hobby](https://vercel.com/docs/plans/hobby) updated 2026-11-12, [limits](https://vercel.com/docs/limits) updated 2026-09-16)
- Functions: **300 s** max duration, 2 GB / 1 vCPU; **1,000,000** invocations; 4 active CPU-hours; 360 GB-hrs memory.
- **100 GB** Fast Data Transfer, 10 GB Fast Origin Transfer, 1,000,000 CDN requests.
- Builds: 45 min per build, **1 concurrent build**, 100 deployments/day.
- **Proxied requests (rewrites to an external origin) time out after 120 s**: bounds a streamed Copilot turn (SDD's 60 s turn limit fits).
- Over-limit features pause for 30 days (no billing).
- "Non-commercial only": not stated on these pages; HerbProof is a non-commercial portfolio project.

## Alternatives considered
| Option | Pros | Cons | Why not |
|---|---|---|---|
| Render free Postgres | Same vendor | 1 GB, expires after 30 days | Data loss after a month |
| Supabase free | DB + storage | Projects pause after a week of low activity (SDD v1.1) | Pausing |
| Railway / Fly | Always-on | Credits or card | Not free |

## Consequences
- First request after 15 min idle takes ~1 min (Render). The landing warm-up + waking state are mandatory UX (P86, P5x).
- 750 hours/month is enough for one always-running service only; no second Render service (another reason ADR-0004 keeps LangGraph in-process).
- Revisit when: Gemini RPD turns out too low for the eval suite (then `gemini-3.1-flash-lite` for evals), Neon storage passes 700 MB, or Vercel/Render change their free plans.

## Verification
- Pages read on 2026-12-05 (URLs above). Render, Neon and Vercel numbers quoted from those pages; Gemini per-model limits pending the owner's AI Studio check.
- Deployed services verified 2026-12-05: `GET https://herbproof-api.onrender.com/api/health` → `{"ok":true}`, `/api/ready` → `{"ok":true}` (Neon reachable), `/api/copilotkit/info` without a session → 401.
