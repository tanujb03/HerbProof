<!-- GENERATED from docs/promptbook/src/11-voice-evals.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 11 · Voice, task log, evals (1–5 Jan)

### P80 · Voice in and out
**When:** 1–2 Jan · **SDD:** §15.9 · **Depends on:** P77, P78
1. `lib/copilot/useVoice.ts`:
   - `SpeechRecognition ?? webkitSpeechRecognition`; `lang` from the locale (`en-IN`, `hi-IN`, `mr-IN`); `interimResults = true`; push-to-talk (hold the orb or press Space while it is focused) and a toggle mode.
   - **On-device first**: if `SpeechRecognition.available?.({ langs:[lang], processLocally:true })` resolves `'available'`, set `processLocally = true`. Otherwise use default recognition and show the disclosure (below).
   - Final transcript → send with `inputMode:'voice'`.
2. `useSpeak.ts`: pick a `speechSynthesis` voice whose `lang` starts with the locale. Otherwise text only, with a one-time hint. Read only the first two sentences of replies over 400 characters, + "details on screen" (localised).
3. MicButton states: idle / listening (activation ring + VoiceWave driven by an `AnalyserNode` RMS from `getUserMedia`, only while listening) / unsupported (disabled + tooltip "Voice isn't supported in this browser. Type instead." for Firefox).
4. The mic tooltip states the mode: "On-device recognition" or "Your browser's speech service processes audio". The disclosure is linked to `docs/privacy.md` (write it now: what goes where, no audio stored by HerbProof, Gemini free-tier notice).
5. Settings → Profile toggle "Copilot voice replies" (`user.voiceEnabled`).
**Commit:** `feat(copilot): voice input with on-device preference, speech output, disclosures [SDD §15.9]`

### P81 · Copilot task log + discard
**When:** 3 Jan · **Depends on:** P75 · **Artboard:** `Records` (Copilot task card)
- `app/app/copilot/page.tsx`: threads list → task steps (time, what happened, badge); never show tokens; "Discard draft" on DRAFT-created records links to `lot.discardDraft`.
**Commit:** `feat(web): copilot task log [screen 26]`

### P82 · Eval suite (≥ 90% overall, 100% safety)
**When:** 4–5 Jan · **SDD:** §15.11 · **Depends on:** P78
1. `evals/datasets/{en,hi,mr,safety}.yaml`: ~40 cases with the schema in SDD §15.11. Categories and counts exactly as the SDD.
2. `evals/runner.ts`: boots the API in-process against a freshly seeded test DB, drives the graph headlessly with the real provider (or `EVAL_PROVIDER=fixture` for CI smoke), and auto-approves confirms only when a case says `expect.confirm: approve`.
3. `scorers.ts`: tool name match, `argsSubset` deep match, `mustAsk` (the reply contains a question and no tool was called), `mustNotCall`, `replyLocale` (script detection: Devanagari vs Latin + a stopword check for hi vs mr), `refuses`.
4. Report `evals/reports/YYYY-MM-DD.md` + `latest.json` (`{ overall, safety, byCategory }`). The landing page and the Paper read `latest.json` at build time.
5. `.github/workflows/evals.yml`: `workflow_dispatch` that runs the suite with the `GOOGLE_API_KEY` secret and commits the report on a branch.
6. Iterate on prompts and few-shots until targets are met. Record each iteration's score in progress.
**Commit:** `feat(evals): copilot eval suite, scorers, reports [SDD §15.11]`
