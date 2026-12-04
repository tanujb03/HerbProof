# 29 · Public passport — `/p/[slug]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Passport.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Passport). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light body + olive header band (dark mode: night-lab body) |
| Roles | public |
| Data | `GET /api/public/passport/:slug` (SDD §12.7 whitelist; dynamic SSR, CDN cache 60 s) |

## Layout
""Olive band: logo + "Lot passport", synthetic badge (sandbox), material kicker, lot code in Unbounded 600 64 px, holder/issuer/published line, QR (links to this URL). Status banner overlapping the band: investigation (inv dashed), recalled (bad solid), verified (ok light) or none. Two cards: Origin (state/district, wild vs cultivated bar, collector-lot count), Process (ordered steps). Tests summary table per parameter group with result badge and evidence badge — **never raw values**. Disclaimer paragraph verbatim from the canvas. Actions: What is HerbProof?, Copy link.

## Verification checklist
- [ ] Whitelist fields only; no raw values
- [ ] Three banner variants
- [ ] QR + copy link
- [ ] Disclaimer verbatim

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Public passport: the specimen render rotates in once (y-rotation 20° → 0, 900 ms); the passport fields scramble in top to bottom (80 ms apart).
- QR code: modules fade in in a diagonal sweep (500 ms). The verification badge draws its check (MI-15, larger).
