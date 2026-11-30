# HAQ Resolve — Final Prototype Acceptance and Freeze

**Verdict: CONDITIONAL READY**
**Feature recommendation: FREEZE the current Bihar prototype; make no feature expansion before hackathon judging.**
**Acceptance date:** 2026-11-29 (IST)

This report distinguishes automated UI/state tests, real service processing of synthetic recordings, live-source checks, and physical-device behavior. A source component or a successful browser playback event is not treated as proof that a person heard audio.

## 1. Rollback, source state, and running services

- Pre-freeze snapshot: `checkpoints/pre-freeze-20261129-171341.zip`.
- Archive integrity: all **168 entries** opened and read successfully.
- SHA-256: `61cf886853cd2e90af35cdfe02b40da0f54fbd6bc475f94a2b5c6d3afb7299cf`.
- Git commit at start: `2bf99ec35c5bc19da7a8933c94e489677c27ebe5`. The workspace had a large pre-existing modified/untracked tree. No reset or commit was made; all source changes were preserved.
- Services observed at start and left running: `haq-release-phase6` on 3000/8000, `haq-final` on 3001/8001, and the prior isolated judge candidate on 3002/8002. The first two were not modified.

The reproducible archive digest is also in `checkpoints/pre-freeze-20261129-171341.zip.manifest.txt`.

## 2. Baseline and final regression

Baseline was run before freeze edits:

- Frontend: **319 passed**, 15 test files.
- Backend speech service: **7 passed**.
- TypeScript: passed.
- Lint: passed with no ESLint warnings/errors; Next.js reports that `next lint` is deprecated.

Freeze changes correct README claims, correct one misleading test description, and add a test that replays transcripts returned by actual production-service audio submissions. The application workflow code was not changed.

Final checks after these changes:

- Frontend: **320 passed**, 16 test files.
- Backend: **7 passed** in the isolated service image.
- TypeScript: pass.
- Lint: pass (same Next.js deprecation notice).
- Production Docker build: **PASS** from the current workspace using `docker compose -p haq-final-freeze build`. Next.js production compilation and both image builds completed. The uniquely tagged build did not launch or restart containers. Runtime application source remains the same as the healthy clean-source candidate on 3002/8002.

## 3. Feature acceptance matrix

| Feature | Expected | Test method / evidence | Result | Bug found | Fix | Remaining limit |
|---|---|---|---|---|---|---|
| Welcome and consent | Three-screen experience; voice starts only after user action; Hindi preflight and text fallback remain visible | `phase15-speech.test.tsx`; separate Chrome tab at port 3002 showed welcome and voice check | PASS for UI and consent | README did not describe voice-first loop or preflight | Updated README | No physical browser speaker confirmation in this run |
| Voice capture and local ASR | Capture with permission, endpoint, upload, model transcription, error recovery | Endpointing/permission/ASR tests; three synthetic WAV recordings posted to actual 8002 service | PASS for service/audio path; PARTIAL end-to-end | Synthetic English “Gaya” rendered as “Gaia” | Keep district unconfirmed and ask contextual clarification; no silent model correction | No real microphone, background-noise, Hindi-accent, or device endpoint sample |
| Semantic facts and correction | Preserve negation/duration; clarify uncertain district; retain provenance | `phase2-conversation`, `phase5-language`, `voice-engine`, plus new recorded-transcript replay | PASS for tested Hindi/Hinglish/English text and synthetic English ASR | Previous test name overstated a hard-coded transcript as an audio fixture | Renamed it and added a test loading the saved production ASR transcripts | No native-speaker evaluation |
| Four pension pathways | Delayed payment, bank/DBT, life-certificate, unresolved grievance; no fabricated government result | `phase3-resolution.test.ts` (74 cases), parser/workflow tests | PASS for automated cases | None reproduced | No product code change | External agency policy changes require fresh review |
| Assistance choices | A website for user or nearby helper; B official/offline; C unsure/recommended route; visible together | Full text fallback integration journey; `phase4b-conversation.test.ts`; actual three options verified in rendered test | PASS | README described helper as a separate route | Combined wording in README | Spoken selection on physical microphone not tested |
| Official website route | Relevant e-Labharthi link, explicit consent, ordered manual steps, next/previous/repeat/stop/return | `phase45-guided-portal.test.tsx` (21 cases); `speech-and-ui.test.tsx`; live official page spot-check | PASS in UI/state tests; live page fields match year/filter/input | None reproduced | None required | Not a real beneficiary session; site can change |
| Sensitive portal entry and outcome | Stop HAQ capture for private entry; user enters directly; only user-reported general results are stored | Portal integration tests cover hidden HAQ input, no sensitive payload, manual review, stale/invalid outcome rejection | PASS in automated coverage | None reproduced | None required | No actual beneficiary credentials or portal account used |
| SahayataSetu and result tools | Offline help, documents/slip, spoken help, detailed result, editable draft, copy/print/download, consent-based save | `sahayatasetu.test.ts` (68 cases), phase 2/3 and text UI integration tests | PASS for automated interactions | None reproduced | None required | Physical printing/sharing not tested |
| Global speech controls | Stop/pause/resume/repeat/back/next/correct/help/route change; preserve case facts | Voice engine, phase 2, phase 4B, phase 4.5 tests; contextual “पेंशन बंद हो गई” is not STOP | PASS for tested text/state controls | No reliable full-duplex barge-in evidence | Visible stop/pause remains the truthful control | Spoken interruption while TTS is playing is NOT TESTED and not claimed |
| Reliability and persistence | Handle unsupported mic, permission denial, ASR/TTS unavailable, cancellation/stale results; save only by consent | `phase15-speech`, portal stale-session, workflow persistence tests | PASS for mocked/component state and storage behavior | None reproduced | None required | OS/browser permissions and network-loss behavior not tested on hardware |
| Accessibility and mobile | Legible Hindi, large controls, 360/390px usable flow, screen-reader access | Source/layout inspection only; no device or screen-reader session | NOT TESTED | None demonstrated | No redesign made without reproduced defect | Must verify 360px/390px and assistive technology on a device |
| Fresh Docker runtime | Clean-source build, no secrets, frontend and speech readiness | Isolated clean-source Docker candidate on 3002/8002; `/` returned 200; `/health` reported Faster Whisper ready and `retains_audio=false` | PASS | None reproduced | None required | Cold-start time was observed once, not statistically measured |

## 4. Forty-scenario checklist

| # | Scenario | Evidence / result |
|---:|---|---|
| 1 | Normal Hindi complaint | PASS in text/parser workflow tests; Hindi microphone audio NOT TESTED |
| 2 | English complaint | PASS; current synthetic English service audio and transcript replay |
| 3 | Mixed Hindi-English complaint | PASS in parser/workflow text tests; speech NOT TESTED |
| 4 | Regional phrase where supported | PARTIAL: experimental text cases only; regional audio NOT TESTED |
| 5 | Incorrect ASR transcript | PASS for safe clarification; current synthetic Gaya→Gaia output remains unconfirmed |
| 6 | Transcript correction | PASS in workflow tests |
| 7 | Duration correction | PASS in Phase 2 workflow tests |
| 8 | District confirmation | PASS in contextual district tests and actual synthetic transcript replay |
| 9 | Unknown payment status | PASS in workflow tests |
| 10 | Bank/DBT issue | PASS in pathway tests |
| 11 | Life-certificate issue | PASS in pathway and correction tests |
| 12 | Unresolved grievance | PASS in resolution and draft tests |
| 13 | User can use website | PASS in Phase 4B and UI journey tests |
| 14 | Nearby person can use website | PASS in Phase 4B and synthetic ASR replay |
| 15 | User cannot use website | PASS in official/offline route tests |
| 16 | User unsure | PASS in recommendation and route tests |
| 17 | Direct portal guide entry | PASS in UI/portal integration tests |
| 18 | Consent before official link | PASS in portal tests |
| 19 | Portal next | PASS in UI and state tests |
| 20 | Portal previous | PASS in portal UI tests |
| 21 | Repeat portal step | PASS in portal command tests |
| 22 | Stop portal guidance | PASS in portal tests |
| 23 | Sensitive identifier entry | PASS: HAQ capture hidden/paused and identifier omitted from guide payload |
| 24 | Return to HAQ | PASS in portal and UI tests |
| 25 | Change assistance route | PASS in Phase 4B reducer/UI journey tests |
| 26 | SahayataSetu offline help | PASS in SahayataSetu and pathway tests |
| 27 | Assistance slip | PASS in SahayataSetu and UI tests |
| 28 | Complaint draft | PASS in resolution/UI tests |
| 29 | Copy/print/download/share | PASS in assistance UI checks; physical print/share NOT TESTED |
| 30 | Detailed information on request | PASS in typed command and detail-command tests |
| 31 | Save/resume | PASS for consent-based browser storage/reload state tests |
| 32 | Permission denied | PASS in mocked microphone-permission error test; physical prompt NOT TESTED |
| 33 | ASR unavailable | PASS in service unavailable/text fallback tests |
| 34 | TTS unavailable | PASS in honest text fallback/preflight adapter tests |
| 35 | Voice session pause/resume | PASS for component/state paths; physical microphone loop NOT TESTED |
| 36 | Duplicate recording prevention | PARTIAL: active-state guards exist; dedicated overlapping physical capture test NOT FOUND |
| 37 | Stale request cancellation | PASS for ASR abort, portal stale-session and stale TTS cancellation tests |
| 38 | Device viewport responsiveness | NOT TESTED at 360px/390px |
| 39 | Cold Docker startup | PASS for clean source and ready model; no secret required |
| 40 | Voice preflight | PASS in automated UI/adapter; actual HAQ speaker audibility NOT TESTED |

## 5. Website navigation audit

The guide is explicitly manual: HAQ does not fill the portal, read personal records, submit forms, solve CAPTCHAs, or collect private identifiers. UI tests verify consent, the exact HTTPS URL, ordered steps, previous/next, current-step speech, stopping, return to HAQ, and user-reported results.

On 2026-11-29, the official [e-Labharthi payment status page](https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx) was reachable in the official `elabharthi.bihar.gov.in` domain and exposed the expected financial-year selector, filter-type selector, and filter input. The official [e-Labharthi home page](https://elabharthi.bihar.gov.in/) also links to “Check Your Payment Status.” These field labels match the guide's four manual checkpoints. This is a current page-structure spot-check, not a full real-user portal session.

## 6. Natural language and language evidence

- Internal independent synthetic text diagnostic: **60/60** across 20 Hindi, 20 Hinglish, and 20 English examples. It is internally authored synthetic text, not native-speaker evidence, speech accuracy, or universal fluency.
- Current production ASR language evidence: **3 synthetic English recordings**, Microsoft Zira Desktop (`en-US`), Faster Whisper Small, language hint `en`, detected `en` for all three.
- Negation: “I have not checked the payment status” transcribed with “not” preserved and moved the replayed case to assistance selection.
- Helper ability: “My son nearby can help me use the official website” was transcribed correctly and selected the website/helper route.
- District: “I live in Gaya district” was transcribed as “I live in Gaia district.” In district context the workflow asks “क्या आपने गया जिला कहा?”; it does not silently accept the uncertain place.
- Recorded-transcript replay: complaint audio produced `delayed_pension` and 3 months, then the district stayed unconfirmed; the status recording preserved `no` and moved to assistance selection; the nearby-helper recording selected website guidance. The district confirmation between clips was simulated as a user answer in the reducer test, not captured from a fourth recording.
- Bhojpuri and Maithili have text phrase tests only. Human speech, native-speaker review, numbers/negation by accent, and regional fluency remain NOT TESTED.
- Audio artifact: `data/voice-evaluation/freeze-acceptance-synthetic-en.json` preserves exact prompt, transcript, provider/model, language, duration and timing. The temporary WAVs were removed after localhost transcription; the artifact contains no audio recording or human speech.

## 7. Latency and startup

Three distinct synthetic English WAVs were submitted to the already-warm production Faster Whisper service. Percentiles use nearest rank; `n=3` is too small to characterize real users.

| Stage | Samples | p50 | p95 | Interpretation |
|---|---:|---:|---:|---|
| Client upload-to-ASR response | 3 | 2,345.57 ms | 3,832.74 ms | Synthetic recordings to local container |
| Speech-service total | 3 | 2,232 ms | 3,601 ms | Includes decode/inference/response handling |
| Model inference | 3 | 2,222.38 ms | 3,444.57 ms | Warm Faster Whisper Small, CPU INT8 |
| Endpoint/silence detection | 0 physical samples | NOT MEASURED | NOT MEASURED | Test clips bypass browser microphone endpointing |
| Planner | 100 transcript replays | 25.56 ms | 97.71 ms | Deterministic synthetic transcript replay; not end-to-end user latency |
| TTS first audio / full response | 0 physical samples | NOT TESTED | NOT TESTED | Browser speech synthesis `onstart` in a test double is not audible output |
| Total audio-to-audio turn | 0 human turns | NOT TESTED | NOT TESTED | No human microphone journey recorded by this run |

The cold Docker candidate reached speech `ready` after downloading and loading the model, with no HF token. A precise startup duration was not instrumented, and no repeated cold-start percentile is claimed. The browser endpoint detector is configured for 1,500 ms sustained silence; this is a threshold, not a measured user silence interval.

## 8. Voice output and interruption status

- Dynamic Hindi conversation and portal text share `speakText` → `UnifiedTtsManager`; tests cover dynamic Hindi, `Google हिन्दी` selection when exposed, playback start/completion/cancellation, and text fallback.
- The welcome preflight uses a generated sentence and the same manager. The UI asks the user to report hearing; it never infers that speakers produced sound from `onend`.
- Bundled prompts remain in the existing source flow; their file presence is not claimed as sound playback. Current production image has `piper_tts_available=false`; no cloud TTS is configured. Browser SpeechSynthesis is the dynamic Hindi option when a suitable `hi-IN` voice exists.
- **HAQ output audibility: NOT TESTED in this run.** Chrome opened the 3002 welcome screen and displayed “आवाज़ जाँचें,” but UI automation detected user activity and blocked the test click. A person still needs to run the visible check and confirm actual speaker/headphone output.
- TTS speaking and microphone listening do not overlap. Visible stop/pause controls are the reliable interruption method. Full-duplex barge-in during playback is NOT TESTED and not claimed.

## 9. Production runtime and privacy

- Fresh source candidate: `.judge-runtime-source-20261129`, built with `docker compose up --build -d` and isolated port variables `HAQ_WEB_PORT=3002`, `HAQ_SPEECH_PORT=8002`.
- Web `http://127.0.0.1:3002/`: HTTP 200; Docker health `healthy`.
- Speech `http://127.0.0.1:8002/health`: Faster Whisper Small `model_status=ready`, `model_loaded=true`, `model_error=null`, `retains_audio=false`, Piper unavailable.
- No `.env*` file or API secret was needed. The speech model was fetched from Hugging Face into a new named Docker cache volume; the optional token notice was not an error. The web container does not bind-mount the older workspace.
- Other healthy instances on 3000/8000 and 3001/8001 remained untouched.
- ASR requires the service/model download and is not fully offline. The service is unauthenticated and must remain loopback-bound for local use.

## 10. Bugs found, fixes, known limits, and freeze recommendation

**Fixed in this freeze:**

1. README contradicted current behavior by describing routine transcript review and separate trusted-helper routing. It now accurately documents the voice session, no-extra-confirmation path for clear speech, three combined assistance choices, preflight, and language evidence.
2. A test title described a hard-coded transcript as if the test contained an audio fixture. It now says stored synthetic ASR transcript. A new regression test loads exact transcripts captured from production service audio and replays them through fact, district clarification, negation, and assistance transitions.

**Observed and safely handled, not corrected at the ASR model level:** synthetic “Gaya” → “Gaia” district recognition. The workflow asks for confirmation in district context and does not silently set the district. Avoid changing model settings without reviewed Hindi recordings and evidence that critical accuracy improves.

**Remaining limits:** no human mic or regional-language recording in this run; no real-speaker confirmation of HAQ dynamic Hindi; no verified speech barge-in during TTS; no 360/390px physical device or screen-reader check; no 40-scenario full human voice session; no repeated cold-start timing sample. The previous brief's “one real user journey completed” remains user-reported context, not independent evidence generated during this acceptance run.

No reproducible critical application-code defect was found in the baseline. **Freeze features now** and keep the prototype verdict **CONDITIONAL READY** until a person completes the actual Chrome voice check and device-specific checks. Do not describe this hackathon prototype as production-ready or universally fluent.
