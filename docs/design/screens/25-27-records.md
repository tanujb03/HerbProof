# 25–27 · Notifications, Copilot log, audit — `/app/notifications`, `/app/copilot`, `/app/audit`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Records.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Records). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all; audit: ORG_ADMIN |
| Commands | `notification.list`, `copilot` task/step queries, `audit.list` |

## Notifications
List rows: coloured dot by kind, title 13/500, subtitle, age; unread rows inv-bg; Mark all read.

## Copilot log
Per task: steps with time (mono), what happened (heard / plan / confirm shown / confirmed + receipt / refused or prepared) and a badge. The confirmation token is never displayed.

## Audit
Filters Actor, Command, Via (APP / COPILOT / SYSTEM), Date range; table Time, Actor, Command, Entity, Via. Rows expand to before/after JSON.

## Verification checklist
- [ ] Unread styling
- [ ] Copilot steps never show the token
- [ ] Audit filters incl. Via

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Audit log rows appear instantly (no stagger: records are evidence, not show). Hash values scramble in once on hover (MI-01) to show they are verifiable.
- Export: the button becomes a progress bar inside itself (width via scaleX), then a MI-15 tick.
