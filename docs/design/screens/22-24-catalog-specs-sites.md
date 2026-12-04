# 22–24 · Catalog, specs, sites — `/app/catalog/materials`, `/app/catalog/specs/[id]`, `/app/sites`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `CatalogSpecs.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-CatalogSpecs). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | ORG_ADMIN, QA_MANAGER (specs approve: QA_MANAGER) |
| Commands | `material.search/create`, `spec.*`, `specVersion.createDraft/updateDraft/approve(RESERVED)/retire`, `spec.compare`, `site.list/create/update` |

## Materials
Table Material (common + botanical italic), Part, Lots count; + Material dialog.

## Specs
Version chips (draft / approved / retired), Compare v(n) ↔ v(n+1) (side-by-side diff), Approve (RESERVED). A warn banner "DEMO VALUES — not official pharmacopoeial limits" whenever `is_demo`. Parameter editor rows: Parameter, Code, Rule (MAX/MIN/RANGE/REPORT), Limit, Unit, Required. Note: approving retires the previous version; orders keep their pinned version.

## Sites
Table Site, Type, District/State; no map (privacy).

## Verification checklist
- [ ] Demo banner on demo specs
- [ ] Compare diff view
- [ ] Approve is RESERVED
- [ ] Sites without a map

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Tables MI-09; spec ranges render as band bars that grow from the centre (240 ms) on first view.
- Site cards: the small map pin drops (y −8 → 0 + bounce, spring) on enter.
