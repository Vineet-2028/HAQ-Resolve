# HAQ Resolve — Phase 4A Acceptance Report

Date: 2026-11-28
Scope: stabilization of the existing Phase 1–3 app. Phase 4B and Phase 4.5 were not implemented.

Addendum for Phase 4B (2026-11-28): the user subsequently reported completing the physical microphone acceptance set, 8/8 checks passed, including genuine Hindi complaint, duration, spoken yes, Bhagalpur district, negative/unknown responses, correction and repeat. This is a user-reported result, not independently observed by the automated environment.

## Repository and baseline

- Existing recoverable checkpoint: `2bf99ec` (`Checkpoint: Phase 1 & 1.5 completion`).
- At the start of this sprint, Phase 2/3 work already existed as uncommitted edits and untracked files. Those changes were preserved; no reset, stash, or commit was made.
- The actual frontend baseline was 146 passing tests. The earlier 152-test estimate did not match this checkout.
- The baseline speech-service suite contains 6 tests.

## Root causes identified

- The screenshot's generic “mic unavailable” state came from UI capability detection that did not distinguish secure-context/API support, device/permission errors, or an unavailable ASR service. The screenshot alone cannot identify whether the user's Windows device or browser permission is the remaining physical cause.
- After speech recognition, the app waits for transcript confirmation. The prompt did not clearly tell the user to press the mic again before saying “हाँ”; a state-to-ref update delay could also miss a quick confirmation.
- The TTS manager aborted active fetches but had no generation guard against stale asynchronous responses or audio callbacks.
- ASR timing exposed only backend latency and did not separate proxy, queue, and request overhead. The launcher also assumed fixed ports and could remove previous logs.

## Files touched in Phase 4A

`.gitignore`, `README.md`, `docs/ARCHITECTURE.md`, `docs/SPEECH_MODEL_EVALUATION.md`, `docs/PHASE_4A_REPORT.md`, `scripts/start-local.ps1`, `services/speech-service/app/main.py`, `src/app/api/speech/transcribe/route.ts`, `src/app/page.tsx`, `src/components/VoiceControls.tsx`, `src/lib/intent/parser.ts`, `src/lib/speech/mediaRecorder.ts`, `src/lib/speech/serviceClient.ts`, `src/lib/speech/synthesis.ts`, `src/lib/speech/tts.ts`, `src/tests/parser.test.ts`, `src/tests/phase15-speech.test.tsx`, and `tsconfig.json`. Other Phase 2/3 dirty files were present before this sprint and preserved.

## Stabilization changes

- Microphone capability now checks secure context, `getUserMedia`, and `MediaRecorder` without prompting on page load. Capture permission is requested only after an explicit mic press.
- Capture failures distinguish permission denial, missing device, busy device, rejected constraints, insecure context, browser unsupported, and security errors. Over-constrained microphone requests retry once with browser defaults.
- If the mic API exists but the local ASR backend is not ready and browser speech recognition is unavailable, the UI reports a speech-service problem and offers text entry instead of falsely labeling the mic unsupported.
- Transcript confirmation instructions are both spoken and visible, including the instruction to press the mic again before speaking “हाँ” or “नहीं”. “हाँ” commits only the pending utterance and advances once; “नहीं” rejects it; “शायद” keeps the transcript uncommitted and asks for a clear choice. Parsed duration/district corrections revise that fact while preserving the rest of the pending sentence. Pending state refs update synchronously, and navigation/restart invalidates pending requests.
- TTS stop/restart invalidates in-flight Piper responses and stale audio callbacks so canceled speech cannot begin later or affect a newer utterance.
- ASR timing is split into decode, RMS, inference, service upload-read, queue wait, service total, proxy multipart parse, proxy upstream round trip, proxy total, and client round trip. Development console timing contains metrics only, never audio or transcript text.
- The Windows launcher validates dependencies, reuses only a ready Faster Whisper service, selects available ports, points Next.js to the chosen service URL, preserves timestamped logs, and stops only a service process it started.
- The Piper Rohan voice note was corrected: the voice card points to IIT Madras IndicTTS terms. See the source links in [Speech Model Evaluation](SPEECH_MODEL_EVALUATION.md).

## Verification results

| Check | Result | Evidence / limits |
| --- | --- | --- |
| Frontend regression suite | PASS | 6 files / 152 passed. Includes Phase 2/3 scenarios plus capture errors, spoken confirmation, uncertain confirmation, targeted voice correction, and TTS cancellation. Existing jsdom media-play warnings are expected because jsdom does not implement actual audio playback. |
| Speech-service suite | PASS | 6 passed; one upstream Starlette deprecation warning. |
| TypeScript | PASS | `npm run typecheck`. |
| ESLint | PASS | `npx eslint src`. |
| Local service health | PASS | Faster Whisper Small CPU INT8 ready; Piper available; `retains_audio: false`. |
| Direct ASR and Next.js proxy | PASS | Synthetic Piper Hindi audio returned HTTP 200 through both paths with nonempty speech transcripts and timing fields. This is not a human-speaker accuracy test. |
| Browser HTTP route | PASS | Production page and speech health returned HTTP 200 at `http://127.0.0.1:3002`; the dev server also runs at `http://127.0.0.1:3000`. This is HTTP verification, not a manual visual or microphone run. |
| Production build | PASS (non-standalone) | `HAQ_NEXT_DIST_DIR='.next-phase4a-final'`, `HAQ_NEXT_STANDALONE='false'`, `npm run build`; production `next start` returned HTTP 200 on port 3002. A separate standalone packaging attempt hit OneDrive `EPERM` during file tracing. |
| Production proxy transcription | PASS | Final production build returned HTTP 200 for a synthetic 2.94-second Piper Hindi clip with Faster Whisper and the timing breakdown. This is not a physical-mic check. |
| Confirmation and TTS | PASS (automated/backend) | Spoken yes/no/correction/uncertain flows and stale-TTS cancellation are tested. Piper returned a WAV fixture; real browser speaker playback was not manually assessed. |
| Four Phase 3 pathways | PASS (deterministic) | Existing tests cover payment status, bank/DBT, life verification, and grievance guidance. No government record was accessed and no portal submission was attempted. |
| Privacy and safety | PASS (code/runtime checks) | Health reports `retains_audio: false`; temporary audio cleanup is preserved; metrics/logs omit transcript and audio; identifiers are still rejected before case state. |
| Startup script | PASS | The one-command launcher started/reused the ready service and ran Next.js; production was subsequently verified on port 3002. |
| Real Chrome/Edge microphone capture | USER-REPORTED PASS (8/8) | User reports genuine Hindi complaint, duration, spoken yes, Bhagalpur district, negative/unknown responses, correction and repeat. Not independently observed by the automated environment. |
| Standalone packaging | BLOCKED | Next.js file tracing hit OneDrive `EPERM` while creating nested standalone `node_modules`; the successful production build used `HAQ_NEXT_STANDALONE=false`. |
| Human Hindi recognition quality | NOT EXECUTED | The only measured speech was generated by local Piper. Its transcript included phonetic errors and a repeated final word, so it cannot establish real-speaker accuracy. |
| Live government record or portal verification | NOT EXECUTED | The prototype has no access to personal pension records and does not automate or submit portal forms. |

## Synthetic latency smoke measurement

One Piper-generated Hindi phrase was fixed at 2.68 seconds / 118,316 bytes. Faster Whisper Small was already warm. Ten sequential requests were made through each path; p95 is nearest-rank (the maximum for this small sample).

| Metric | Median | p95 | Range |
| --- | ---: | ---: | ---: |
| Direct backend ASR latency | 6,476 ms | 8,623 ms | 6,082–8,623 ms |
| Direct HTTP round trip | 6,489 ms | 8,635 ms | 6,095–8,635 ms |
| Proxy backend ASR latency | 3,218 ms | 6,896 ms | 2,321–6,896 ms |
| Proxy total | 3,234 ms | 6,917 ms | 2,344–6,917 ms |
| Proxy HTTP round trip | 3,262 ms | 7,390 ms | 2,367–7,390 ms |

The direct and proxy groups ran sequentially and show CPU/run-order variance; do not interpret the lower proxy numbers as a proxy speedup. The service reports decoder, queue, and inference timings individually on each response. These figures are not a multi-model comparison, a real-world latency guarantee, or an accuracy benchmark.

## Manual microphone acceptance

1. Run `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1` and open the frontend URL printed by the script in Chrome or Edge.
2. Press the mic button. Allow the browser to access the microphone when it asks; HAQ does not request access on page load.
3. Say “मेरी पेंशन तीन महीने से नहीं आई”. Confirm the transcript is shown for review and has not yet advanced the case.
4. Press the mic again and say “हाँ”. Confirm the Bihar district question appears once. Repeat with “शायद” and confirm the original transcript remains pending. Say “नहीं” to reject, then try **सुधारें** and edit the words.
5. If capture fails, check the browser site permission, Windows Settings → Privacy & security → Microphone (including desktop-app access), the selected Windows input device, and whether another app is holding the microphone. Retry on the secure localhost URL; the text box remains available.

The user reports this procedure was completed with 8/8 checks passing. The details above are not an independent device observation by Codex.

## Phase boundary and recommendation

The four existing pension pathways and Phase 2 conversation behavior remain covered by deterministic automated scenarios. Those scenarios do not establish current government-site behavior or real speech accuracy. Phase 4B remains a separate SahayataSetu phase; Phase 4.5 remains conditional supervised portal navigation.

**Recommendation at Phase 4A close: GO to Phase 4B based on the user-reported 8/8 physical-mic checks.** Broader human Hindi recognition quality remains unmeasured and is still a Phase 6 requirement; that limitation does not invalidate the reported stabilization journey.
