# 00 · App shell — every `/app/**` route

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWork.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | light canvas + olive sidebar |
| Roles | All signed-in |
| Influences | Lando (dark olive band, two-zone nav) · Igloo (mono readouts in the top bar) |
| Data | `GET /api/q/me` → `{user, memberships:[{orgId, orgName, orgType, roles, isSandbox}]}` · `mywork.queue` counts · `notification.list?unread=1&count=1` |

## 1. Layout
```
┌──────────┬──────────────────────────────────────────────────────────────┬──────────┐
│ SIDEBAR  │ TOP BAR 56px: breadcrumb · ⌘K search · lang · 🔔 · avatar               │ FULL VIEW│
│ 248px    ├──────────────────────────────────────────────────────────────┤ 400px    │
│ olive    │ [SANDBOX ribbon 28px, only if isSandbox]                      │ (docked, │
│          │                                                              │  toggled)│
│          │   page content (max 1440, padding 24)                        │ (⤢, 520) │
│          │        [ ◉  Ask HerbProof, or say what you did…  ⌘J ⤢ ]       │          │
└──────────┴──────────────────────────────────────────────────────────────┴──────────┘
```

## 2. Sidebar (bg `#2D3126`, text `#F4F3F0`)
- Top 56 px: the **org switcher**. Shows the org name (text-sm 600, truncate) + org type in mono 11 `#B4B5AC` + `chevrons-up-down` 16. It opens a popover listing memberships (sandbox orgs get a `flask-conical` icon) + "Create organisation".
- Nav groups with mono 11 uppercase labels `#B4B5AC` at 24 px top margin. Lando two-zone naming:

| Group | Items (lucide icon) | Visible to |
|---|---|---|
| — | My Work (`inbox`) with count pill | all |
| **IN THE FIELD** | Lots (`boxes`), Operations (`git-merge`), Transfers (`truck`), Samples (`test-tube`), Sites (`map-pin`) | COLLECTOR, PROCESSOR, QA_MANAGER, ORG_ADMIN |
| **IN THE LAB** | Lab orders (`flask-conical`), Sign-off (`badge-check`) | LAB_TECH, LAB_SIGNATORY |
| **QUALITY** | QA reviews (`gavel`), Trace (`waypoints`), Specs (`ruler`), Catalog (`leaf`) | QA_MANAGER, ORG_ADMIN (Catalog + Specs) |
| **RECORDS** | Copilot log (`sparkles`), Audit (`scroll-text`, ORG_ADMIN only), Notifications (`bell`) | all |
| bottom | Settings (`settings`), Help (`life-buoy`) | all |

- Item: 36 px tall, padding 0 12, radius 6, icon 18 + label text-sm 500. Hover bg `rgba(244,243,240,.06)`. **Active**: bg `rgba(244,243,240,.10)` + a 3 px lime bar on the left edge (inset 6 px vertically) + text cream 100%. Inactive text is cream at 78%.
- Count pill: mono 11, bg `#D2FF00`, text ink, height 18, min-width 18, radius pill.
- Collapsed (64 px): icons only, tooltips on the right; the org switcher becomes a 32 px monogram square (Unbounded 600 14, bg lime, ink).
- Footer: a "SANDBOX · SYNTHETIC DATA" mono 11 chip (striped) when in a sandbox org + a collapse toggle (`panel-left`).

## 3. Top bar (56 px, bg `#F4F3F0`, bottom hairline)
- Left: breadcrumb text-sm (`Lots / LOT-2026-000123 / Lab`), with the last item 500 `#111112` and earlier items `#55574F` links; separators `/` in `#B4B5AC`.
- Centre-right: a **search trigger** 280 px button styled as an input: `search` icon + "Search lots, orders…" + `⌘K` keycap. Opens the command palette (design system §9.17).
- Language switch: segmented `EN | हि | म` (mono 12, 28 px tall). It switches the `next-intl` locale (cookie `NEXT_LOCALE`).
- Notifications: ghost icon button `bell` with a 8 px saffron dot when unread > 0 → popover with the 5 latest + "View all".
- **Copilot**: there is no topbar button (v1.3). The Copilot is the **floating bar** at the bottom-centre of every screen (⌘J focuses it); see screen 30.
- Avatar: 32 px circle, initials (Geist 600 12), bg `#E0DDD4`. Menu: Profile, Switch role (sandbox only → `/sandbox`), Sign out.

## 4. Sandbox ribbon
28 px, full content width, striped background (`.synthetic-stripes`), mono 11 `#55574F`: "SANDBOX · You are **Processor** at Aggregator & Processing Co. · Synthetic data" + right-aligned links "Switch role" · "Reset". Not dismissible.

## 5. Page header pattern (every app page)
- **Kicker** (every page, v1.4): a 6 px lime-dark dot with a 3 px lime halo, then the label in square brackets, mono 11 uppercase `fg-muted`: `[ INVENTORY ]`. Lots = INVENTORY, Samples / Lab orders / Results / Sign-off = IN THE LAB, Transfers = MOVEMENT, Operations = PROCESSING, QA = QUALITY, Trace = QUALITY · RECALL, Settings = ORGANISATION. Lot detail keeps its material line instead.
- Then title 24/30 600 (-0.02em), then a description text-sm `fg-muted` (max 1 line).
- **Specimen thumbnail** (My Work, Lot detail, Trace, Passport only): a 64 px resin block, radius 10, left of the title: resin gradient, dark root strokes, a 2 px lime scanner line at 38%, a soft top-left highlight and a warm drop shadow. Flag dot (10 px saffron + pulse) at the top-right when the lot is flagged. MI-10 tilt on hover. 48 px on mobile.
- **Header readouts** (My Work, Trace): up to 3 inline mono readouts (label 10, value 15/500) at the right, before the actions. Real data only; hide a readout whose query doesn't exist.
- **Tick rule** (every page): 14 px under the header, a 1 px `border` line with 5 px ticks every 48 px and a 56 × 3 px lime segment at the left end.
- Right side: page actions (max 1 primary + 2 secondary; overflow into a `more-horizontal` menu).
- 24 px below the tick rule: content.
- **Copilot bar clearance:** the bar is centred on the *content area* (not the window), and every page ends with 112 px of bottom padding (mobile: bar + bottom nav + 16 px), so nothing can end up unreachable behind it. A page's own sticky action bar sits above the Copilot bar, never under it.
- **One card level:** never put a bordered card directly inside another bordered card.

## 6. Keyboard
`⌘K` palette · `⌘J` Copilot · `g l` Lots · `g w` My Work · `g t` Trace · `?` shortcuts dialog · `[` collapse sidebar.

## 7. Responsive
- < 1280: sidebar collapsed by default; Copilot overlays.
- < 768: sidebar becomes a left drawer (hamburger in the top bar); search collapses to an icon; Copilot is a full-screen sheet; a bottom nav (56 px) shows My Work, Lots, Copilot (centre orb), Notifications, More.

## 8. Verification checklist
- [ ] Olive sidebar with lime active bar; nav groups filtered by roles exactly as the table.
- [ ] Org switcher popover; collapsed monogram.
- [ ] Top bar: breadcrumb, ⌘K trigger, EN/हि/म switch, bell dot, avatar menu; the floating Copilot bar at the bottom-centre (⌘J).
- [ ] Sandbox ribbon only for sandbox orgs.
- [ ] Mobile drawer + bottom nav with centre orb.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sidebar and top bar are **static** during route changes (MI-18). Active nav item: the 2 px lime left bar slides between items (180 ms `--ease-in-out`), icon tints with `--dur-1`.
- Sidebar collapse: width snaps (no tween), labels fade 120 ms; the logo mark rotates 90° once.
- Tenant switcher: menu MI-27 variant; on switch, the whole `<main>` resin-wipes (MI-19, 500 ms app variant) because every number changes.
- Notifications bell: new item → bell rotates ±12° twice (400 ms) and the count rolls (MI-02).
- Copilot floating bar: idle bar floats with a 1 px shadow breath (4 s); focus expands width 420 → 560 px (240 ms) with the activation ring (MI-25).
- Theme toggle: MI-32.
