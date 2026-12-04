# 03 · Auth — `/login`, `/signup`, `/forgot`, `/reset`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Auth.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | dark night lab (#14160F + grid) by default; light available |
| Roles | Public |
| Influences | Lando (split layout, contour lines) · Igloo (mono readouts) |
| Data | Better Auth client: `signIn.email`, `signUp.email`, `forgetPassword`, `resetPassword` (base `/api/auth`) |

## 1. Layout (≥ 1024)
```
┌───────────────────────────────┬──────────────────────────────────────────┐
│ HERBPROOF●            ← Site   │                                          │
│                               │   (static specimen render, AVIF,         │
│  Sign in                      │    resin block with root, 70% height,    │
│  Welcome back to the lab.     │    contour lines behind, readouts:       │
│                               │    LOT-2026-000123 · VERIFIED)           │
│  EMAIL  [                  ]  │                                          │
│  PASSWORD [               👁]  │                                          │
│  Forgot password?             │                                          │
│  [ Sign in            →    ]  │                                          │
│  ─────── or ───────           │                                          │
│  [ Try the sandbox instead ]  │                                          │
│                               │   "Every gram accounted for."  (serif)   │
│  New here? Create a workspace │                                          │
└───────────────────────────────┴──────────────────────────────────────────┘
```
- Left panel: 480 px fixed, padding 48, bg `#14160F` with the 24 px grid. Right panel: fills the rest, bg `frost` dark #1D2420, with the contour pattern (§2.5) and a centred static image `public/auth/specimen.avif` (no WebGL on auth pages). A bottom-left caption in Instrument Serif italic 32 px `#B4B5AC`.
- < 1024: the right panel is hidden; the left panel is centred at max-w 420.

## 2. Forms
| Page | Title (`text-xl`) | Sub (`text-sm #B4B5AC`) | Fields | Primary |
|---|---|---|---|---|
| `/login` | Sign in | Welcome back to the lab. | Email, Password (show/hide toggle) | Sign in → |
| `/signup` | Create a workspace | Your organisation gets its own private records. | Full name, Email, Password (meter), Organisation name, Org type (select: Collector group / Aggregator / Processor / Lab / Manufacturer) | Create workspace → |
| `/forgot` | Reset password | We'll email you a link. | Email | Send link |
| `/reset?token=` | Choose a new password | — | New password (meter), Confirm | Set password |

- Inputs use the dark variant (bg `#1C1F16`, border `#383D2E`, text #EDEBE3). Labels are mono 11 uppercase `#B4B5AC`.
- **Password meter**: 4 segments, 4 px tall, gap 4; colour fills stone → resin → lime by score (zxcvbn-ts is too heavy, so use the rule: length ≥ 12 + 3 classes = 4). Helper text: "12+ characters. Mix letters, numbers, symbols."
- The sandbox button is secondary full-width → `/sandbox`.
- Emails in dev/free tier: the reset link is logged to the server console AND shown in the sandbox mailbox (`/app/notifications` for the dev user). SDD §17 has the reasoning: no paid email provider.
- `/forgot` success state: a lime check icon + "If an account exists for that email, a link is on its way." (never reveal whether the account exists).

## 3. Validation and errors (zod v4)
- Email: valid format → "Enter a valid email address."
- Password: ≥ 12 chars → "Use at least 12 characters."
- Wrong credentials: a form-level error banner (saffron light style on dark: bg `rgba(255,106,19,.14)`, border saffron 45%) reading "Email or password is incorrect." Focus moves to the banner.
- Rate-limited (429): "Too many attempts. Try again in 5 minutes."
- Cold API: the submit button shows loading and after 4 s the helper text under it reads "Waking the server… (free tier, up to a minute)".

## 4. Verification checklist
- [ ] Split layout with static specimen image and serif caption; no WebGL loaded on auth routes.
- [ ] All four forms with exact titles/subtitles/labels above; dark inputs; password show/hide + meter.
- [ ] Error banner focus management; 429 copy; cold-start helper after 4 s.
- [ ] Forgot never leaks account existence.
- [ ] Redirect after login: `?next=` param else `/app`.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Page enter: left specimen poster crossfades in 400 ms; form card fades up 8 px.
- Inputs: MI-15 tick on valid email; MI-16 on error. Submit: button shows a 3-dot loader in place of the label (width fixed).
- Success: MI-19 wipe into `/app`. Magic-link sent: the envelope icon draws its stroke (500 ms), then the copy focuses in.
