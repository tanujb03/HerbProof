# HerbProof: report for chapter 09b (P63–P68), operations and lab screens

> Period: 24 Dec 2026, one session. Written so the owner can check direction and decisions against `docs/SDD.md`, the screen specs (`docs/design/screens/10-12…18`) and the promptbook, alone or with another Claude chat. Every claim is backed by the repo (`docs/progress.md`, commits) or by a run I did: tests, and the browser through the Playwright plugin.

## 1. Summary
- **Done:** six prompts, nine routes. Each was built from its prompt, checked against its Screens-canvas artboard (pulled from the canvas) and the spec checklist at 1440 and 390 px in both themes, then committed:

  | Prompt | Screen | Routes | Commit |
  |---|---|---|---|
  | — | API: sample / test-order / transfer summaries, sample stage + order link | — | `0c68887` |
  | P63 | Operations: merge, split, process (10–12) | `/app/operations`, `/app/operations/new?type=` | `f5d57ed` |
  | P64 | Transfers + receive (13–14) | `/app/transfers`, `/app/transfers/[id]` | `6c4442c` |
  | P65 | Samples + chained test request (15) | `/app/samples` | `64b194f` |
  | P66 | Lab orders queue (16) | `/app/lab/orders` | `2e473ea` |
  | P67 | Results entry (17) | `/app/lab/orders/[code]` | `fd8cf3a` |
  | P68 | Sign-off review (18) | `/app/lab/signoff`, `/app/lab/signoff/[code]` | `91d171b` |
  | Review | 6 code-review findings fixed | — | `bd7d780` |

- **Tests: 866, all passing** (eslint-config 12, shared 91 (+1), web 164 (+18), api 599 (+9)), up from 838. `pnpm lint && pnpm typecheck && pnpm test` exits 0. The sandbox reset took 3.9 / 3.1 / 2.3 / 2.9 s in that run (see §7 on the local timing check).
- **New API surface** (each with an isolation-matrix entry and tests): queries `sample.summary`, `testOrder.summary` and `transfer.summary`. `SampleDTO` gains `testOrder` + `stage`, and `TestOrderDTO` gains `requestedAt`. The `testOrder.list` tab `submitted` now also matches submitted amendments.
- **Sandbox seed:** Manufacturer Y now has a lab history (11 samples across every stage, signed by Shree Labs), so the density screens show real volume. It stays inside the SDD budget "story reproducible in < 5 s".
- **Owner attention:**
  1. **Press-and-hold to sign + verdict stamp (screen 18 motion):** these are not in the motion catalogue (MI-01…32), and the web rules say not to hand-roll new animations. Signing is gated by the required-checkbox dialog instead. Decide: add a catalogue entry, or keep the dialog (§3.6).
  2. **`frontend-design` skill:** not installed in this environment. The screens follow the spec, the artboards and the 09a patterns.
  3. **Translations:** 185 new or changed Hindi and Marathi strings each, listed in `apps/web/src/messages/REVIEW.md` → "Chapter 09b additions" (`reviewed: no`).
  4. **Local reset timing check** (`< 5 s`) is noisy on this machine (§7). CI's limit is 15 s.
- **Disk:** C: 24 → 17 GB free, D: 16 → 16 GB free (dipped to 11 GB mid-session and came back after the dev server stopped). Dev server and browser are stopped; Docker databases are still running.

## 2. What each screen does
### P63 · Operations (screens 10–12)
One card per type, with tabs only for the types the user's roles allow. Pickers list only usable lots (ACTIVE, held by the org, not recalled: R1, R6) through the new `LotPicker`. The MassBalanceBar sits right above submit and gates it (R2, shared `checkBalance`), with the exact warn copy. Payloads are kg strings the API turns into integer grams, with one Idempotency-Key per form mount. `E_MASS_BALANCE` errors map to the balance bar, and `E_LOT_NOT_USABLE` / `E_NOT_HOLDER` to the lot's row. Success shows "{CODE} created" and navigates. Verified live: merge → LOT-2026-000460; split 40 + 20.75 kg leaving 5 kg in the parent; an OVER state disables submit; process UNDER 0.300 kg → fixed → LOT-2026-000463.

### P64 · Transfers + receive (13–14)
- List: Incoming / Outgoing tabs with open counts.
- Dispatch dialog: usable lots, ACTIVE partners only, an optional carrier and condition note, then a read-back.
- Receive page: a route line, the readouts, and Received + Damaged fields with a live Shortage (warn colours, MI-16). The note is required when anything is damaged or short. Evidence upload is listed as DECLARED. The button reads "Receive" or "Receive with discrepancy" to match.
- The same page shows the outcome read-only, and the sender can cancel while the transfer is in transit.

### P65 · Samples (15)
- Summary strip, then a table with a preview rail (v1.3 density) showing the derived stage (Not sent / At the lab / Returned / Signed).
- Row actions: Send to lab, Request test, View order (→ the lot's Lab tab).
- "Take a sample" has the live "Lot after sampling" helper. It chains into the test request: partner labs, and approved spec versions only for the same material and form. Then it requests and sends.
- `?request=CODE` from the lots bulk bar preselects the lot.

### P66 · Lab orders queue (16)
- Summary strip: New, In progress, Returned, Signed this week, and median turnaround.
- Tabs All / New / In progress / Returned / Signed, with counts from the same filters as the lists.
- Accept / Reject inline and in the rail. Reject needs a reason of 10 characters or more (`ReasonDialog`).
- Continue / Open go to results entry, or to sign-off for a signatory.

### P67 · Results entry (17)
- The grid is built from the pinned spec parameters: limit, result (`<0.2` → below the LOQ), unit, method, not tested + reason, and the live verdict (`resultSet.evaluate` on the draft after 300 ms). NON_CONFORMING rows get the saffron inset and MISSING rows the resin inset. A spec band marker slides on transform.
- Autosave is single-flight after 800 ms. The editor stays mounted through the first save.
- CoA (PDF) upload and supersede.
- The "Before you submit" card counts MISSING the way the evaluator does (R9), and submit confirms when parameters are missing.
- Version switcher. Phones get stacked parameter cards.

### P68 · Sign-off (18)
- Queue, then review: the submitter line, the "Two keys." banner, and Sign disabled with the spec tooltip when the viewer submitted the set (`signState`, R4; the API enforces it too).
- SpecEvalTable, plus the amendment diff v(n−1) vs v(n) with CHANGED tags.
- The sign dialog needs the checkbox. Return to technician needs a reason.
- Signatories can start an amendment, and the signature line draws after signing.
- Verified live, end to end: sign v1 → amendment → the technician edits v2 → resubmit → the queue shows v2 → the diff marks Pb and Salmonella.

## 3. Decisions worth checking (with reasons)
1. **Three new summary queries instead of counting loaded rows.** The 09a lesson was "count summaries must match what their click-through lists". Each count uses the same `where` as its list.
2. **Sample stage is derived server-side** (`sampleStage` in shared, tested) from the sample status plus its newest order and result set. The raw sample status (CREATED/SENT/RECEIVED) doesn't tell the user what they need to know.
3. **A required parameter marked "not tested" is MISSING** (the evaluator's R9 rule). The canvas sentence "unless you mark it not tested with a reason" contradicted it, so the UI copy follows the rule. That sentence was canvas-only, not in the spec.
4. **`startAmendment` is LAB_SIGNATORY** (SDD §12.4). The action lives with signatories, and the technician edits the new draft. Editability on the results page now copies `resultSet.saveDraft`'s rule exactly.
5. **Submitted amendments in the sign-off queue:** an amended order stays SIGNED, so the `submitted` tab also matches orders whose newest result set is SUBMITTED. Without this, v2 never reached a signatory.
6. **No press-and-hold or stamp:** these were left out under the motion rule, not for lack of time. `resultSet.sign` is RESERVED server-side either way, so the Copilot can't press it.
7. **Seed volume vs. reset budget:** the lab history works on 3 powders and has 11 samples, and the Shatavari chain runs beside `history()`. That keeps resets around 3–4 s here.

## 4. Code review (`/code-review medium` on `b745275..HEAD`)
6 findings, all confirmed and fixed in `bd7d780`:
1. **Seed LOQ:** the seeded history CD used `<0.2` instead of `< LOQ`, so the "conforming" signed samples evaluated INCOMPLETE. Now they PASS (checked live).
2. **Stale submit:** a failed save followed by Submit could send the previous set. Submit now refuses unless the last save holds the on-screen draft.
3. **Editor remount:** the first autosave on a new order unmounted the editor and dropped typing. The query key now carries only a version the user picked, with placeholder data. Checked live: values and focus are kept, and the second value is saved.
4. **Request/send retry:** if `sample.send` failed after `testOrder.request`, a retry requested again. The created order is now kept and only the send is retried.
5. **Median turnaround:** it counted every signed version. Now it counts one per order (version 1).
6. **Sign-off routing:** a submitted amendment opened the results page for a signatory. Now it opens sign-off.

**`/security-review`** (the chapter touches uploads): no findings at confidence ≥ 8. Checked: all three summaries scope every count to `ctx.orgId`, including the relation filters; the `submitted` OR stays inside the side scope; `SampleDTO.testOrder` is owner-only and labs never get `stage` (`toTestOrderDTO` builds its own sample object); `requestedAt` comes from an id both parties already have; the seed adds synthetic data only.

## 5. All deviations in this chapter (details in `docs/progress.md` → Deviations)
- **09b new read queries:** see §3.1.
- **P63 ×5:** process steps follow the API enum (no WASH); split outputs have no labels (the API stores none); `/app/operations` redirects to the form; the empty balance shows a hint, not BALANCED; process supports several partial inputs.
- **P64 ×3:** the route takes a code or an id; dispatch has optional carrier/condition fields; the outcome view and cancel live on the same page.
- **P65 ×3:** sandbox lab history; stage statuses and row actions; spec picker rules.
- **P66 ×2:** the All tab and summary counts; the Open/Continue rules and the parameters line.
- **P67 ×5:** the `< LOQ` payload; missing count follows R9; when live evaluation runs; CoA and amendment rules; the phone layout.
- **P68 ×4:** amendment role; queue includes amendments (API); submitter name from `org.members`; SoD via `signState`.

## 6. Design drift (details in `docs/progress.md` → Design drift)
- **Screens 10–12:** kicker `[ PROCESSING ]`; output preview text; no yield band or child-chip pop (navigation on success).
- **Screens 13–14:** page header added; the route line is masked to draw.
- **Screen 15:** no filter row; rail rows differ (no "By" or "Spec" in the DTO).
- **Screen 16:** a table, not kanban; no SLA timers or "Due" row (the model has no due date).
- **Screen 17:** the order context moves to the description; the version switcher appears from v2.
- **Screen 18:** no press-and-hold or stamp (owner decision); the signature line uses the 300 ms MI-23 draw; the single-column layout for v1.
- **Copilot context** (`useCopilotContext`) waits for P77, as in 09a.

## 7. Incidents
- **Sandbox reset timing (local `< 5 s` check):** noisy on this machine. Today it took 3.9 s in one isolated run and 5.3–6.3 s on cold first resets in others. Measured the same way right after, the **pre-chapter seed also failed once (7.1 s) before passing**, so the check is load-sensitive here independent of this chapter. My seed adds roughly 0.5–1 s on a cold first reset. The final full run passed (max 3.9 s). CI's limit is 15 s.
- One web test run failed once under load and passed on the rerun with no change (not reproduced).
- Disk D: dipped to 11 GB during the session (dev caches) and came back to 16 GB. It never got near the 2 GB stop line.

## 8. Next
- Push and check CI (done at the end of this session; see the progress note).
- Chapter **09c = P69–P73**: QA reviews + dossier + decision (P69) onward. The handoff is at the bottom of `docs/progress.md`.

## 9. Screenshots
53 files in `docs/reports/assets/chapter-09b/`, 1440 and 390 px, light and dark, taken after animations finished:
- `p63-merge-*`, `p63-process-*`, `p63-split-1440-light.png`, `p63-split-over-1440-light.png`, `p63-process-under-1440-light.png`
- `p64-list-*`, `p64-receive-*`, `p64-dispatch-*`, `p64-sender-1440-light.png`, `p64-received-1440-light.png`
- `p65-samples-*`, `p65-take-1440-light.png`, `p65-request-1440-light.png`
- `p66-orders-*`, `p66-reject-1440-light.png`
- `p67-results-*`, `p67-entry-1440-light.png`, `p67-coa-1440-light.png`, `p67-submit-missing-1440-light.png`, `p67-amendment-v2-1440-light.png`
- `p68-review-*`, `p68-queue-*`, `p68-sign-dialog-1440-light.png`, `p68-signed-1440-light.png`, `p68-diff-1440-light.png`
