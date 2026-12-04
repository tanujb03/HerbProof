# Deploying HerbProof (SDD §22)

Everything runs on free tiers (₹0, no card): Vercel Hobby (web), Render free (API), Neon free (Postgres). Verified limits go in `docs/adr/0006-free-tier.md`.

## Web: Vercel (Git integration)
| Setting | Value |
|---|---|
| Framework preset | Next.js |
| Root directory | `apps/web` (enable "Include files outside the root directory", since it's a monorepo) |
| Install command | `pnpm install` |
| Build command | `pnpm --filter @herbproof/web build` |
| Node.js version | 24.x |
| Environment variables | `API_ORIGIN` = the Render service URL (e.g. `https://herbproof-api.onrender.com`), `NEXT_PUBLIC_APP_NAME=HerbProof` |

Preview deployments run per pull request; production deploys from `main`. The browser only talks to the Vercel domain: `/api/*` is rewritten to `API_ORIGIN` (SDD §6.2, ADR-0007).

## API: Render (blueprint)
- Blueprint: `infra/render.yaml` (service `herbproof-api`, free plan, Node 24 from `.nvmrc`, health check `/api/health`).
- The build runs `prisma migrate deploy`, so migrations apply before the new version starts.
- Fill every `sync: false` variable in the Render dashboard (secrets are never committed). `.env.example` documents each one.

## Database: Neon
- Project `herbproof` with branches `main` (production) and `dev`.
- `DATABASE_URL` on Render is the **pooled** connection string with `sslmode=require`. CI uses its own Postgres service, never Neon.

## Free-tier behaviour: no keep-alive pinger
The Render free service spins down after 15 minutes without traffic, and waking takes about a minute. **There is no keep-alive pinger, by design (SDD §7)**: Render staff describe 24/7 pinging of free services as abuse. Instead:
- the landing page calls `GET /api/health` on load, so the server warms while the visitor reads;
- the app shows a branded "Waking the server (≈1 min on the free tier)" state on its first call;
- the README says so up front.
