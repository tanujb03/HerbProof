# 04 · Invite accept — `/invite/[token]`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Invite.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | dark night lab by default for auth; light available |
| Roles | Public (invited user) |
| Data | `GET /api/public/invites/:token` → `{orgName, orgType, role, inviterName, email, expiresAt, status}` · `POST /api/cmd/membership.acceptInvite {token, name?, password?}` |

## Layout
Same split shell as 03-auth. Left panel content:
- Kicker mono 11 lime "INVITATION".
- Title `text-xl`: "Join **Aggregator & Processing Co.**" (the org name in 600).
- A readout block (3 rows, design-system Readout `md`, dark): `ROLE · PROCESSOR`, `INVITED BY · Meera K.`, `EXPIRES · 18 DEC 2026`.
- If the user is signed in with the matching email: a single accent button "Accept and continue →".
- If not signed in: the email is fixed (read-only input showing the invite email), plus Name and Password (if new) or Password (if an existing account). Primary "Accept invitation →".
- Signed in as a **different** email: a resin warning: "You're signed in as a@x.com. This invite is for b@y.com." + [Sign out and continue].

## States
- Expired → stone StatusBadge "EXPIRED" + "Ask {inviterName} to send a new invite." No form.
- Already accepted → "This invite was already used." + [Go to sign in].
- Invalid token → the 404-style message (no physics): "This invite link isn't valid."

## Verification checklist
- [ ] Three readouts (role, inviter, expiry); email locked to the invite.
- [ ] Four states: valid-new, valid-existing, wrong-account, expired/used/invalid.
- [ ] On accept → `/app/onboarding` if first org, else `/app`.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Invite card: tenant name scrambles in (MI-01); the role chip pops (spring). Accept → button press (MI-07) → MI-19 wipe into onboarding.
