# HAQ Resolve — Final Voice Execution Closure

**Status: CONDITIONAL PASS**
Evidence date: 2026-11-29

The local release candidate builds and runs, the measured synthetic English audio traverses the local ASR service, the fact workflow, and the assistance-selection/portal UI checks pass. This is a conditional result because the available audio generated a wrong district homophone (“Gaia” for Gaya), this machine has no Hindi speech voice or configured Piper TTS, no human-speaker or regional-language audio was available, and a complete physical browser/microphone/TTS session was not verified.

## 1. Rollback snapshot and baseline

- Created `checkpoints/pre-closure-2026-11-29.zip` before closure edits and verified archive integrity (`ok`, 146 entries including its manifest).
- SHA-256: `a5f77a8620fad9debce9663d3b86f33384f4fd46fb4a86570d9764207a1b788d` (also recorded in the adjacent `.sha256` file).
- Frontend baseline before closure additions: 302 tests passed across 14 files.
- Backend baseline entering this closure: 7 pytest tests passed.
- Existing dirty work was preserved; nothing was reset or reverted. The snapshot is a pre-closure rollback point, so it does not include changes made during this closure.

## 2. Bugs found and fixed

- The previous assistance flow split “can use a website” and “does someone nearby help?” into separate turns. It now asks one combined question and presents the three routes together: website help from the user or someone nearby, official/offline assistance, and unsure/recommendation.
- Nearby-helper speech could be recorded as the beneficiary’s own digital ability. The parser now keeps helper availability separate from the user’s device ability.
- Choosing website help did not always open the guide directly. Typed and recognized speech selection now starts the existing portal guide, and its guide panel remains visible on the result screen.
- A correction spoken from result details could be swallowed by the detail-command handler. Unrecognized detail phrases now continue to normal case correction handling.
- English ASR transcripts ending a duration with punctuation could miss the month count. The duration matcher now accepts punctuation after the duration.
- Command parsing regression covers STOP/RESUME/REPEAT/BACK/NEXT/CORRECT and confirms “पेंशन बंद हो गई” is not parsed as STOP.

## 3. End-to-end journey and outcomes

Audio was generated locally with Windows `System.Speech.Synthesis` (Microsoft Zira Desktop, `en-US`) and posted only to the local service at port 8001; the temporary audio was deleted. This is synthetic speech and is not human-speaker evidence.

The prompt described a pension delayed for three months, Gaya district, payment status not checked, and a nearby son able to use the official website. Faster-Whisper (`Systran/faster-whisper-small`, language hint `en`, detected `en`) returned: “My pension has not arrived for three months. I live in Gaia. I have not checked the payment status. My son nearby can help me use the official website.”

Semantic replay correctly identified delayed pension, three months, status unchecked, and a nearby helper. It did **not** silently convert “Gaia” to Gaya. It confirmed the supported facts and asked for the missing district. That means the raw-audio journey did not reach portal selection on this run; a wrong district guess would be unsafe. The subsequent touch/UI journey is covered by frontend integration tests: all three options are visible, selecting website assistance opens the portal guide directly, guide next/back and sensitive-field capture stop are exercised, and the user can return/cancel to HAQ. The tests do not establish a full physical microphone-to-portal voice journey.

## 4. Voice output coverage

| Response class | Current path | Evidence on this host |
|---|---|---|
| Welcome, complaint, district, status-check, two fixed guidance prompts | Six bundled WAV prompts in `public/audio/prompts/` | Assets exist; playback is attempted, but the host/browser audio output was not physically verified. |
| Dynamic Hindi and portal instructions | Piper TTS when configured; otherwise browser Web Speech Hindi voice | Health reports Piper unavailable; no Hindi system voice was installed. Dynamic Hindi audible output is therefore not established here. |
| English-only dynamic messages | Browser Web Speech English voice | English Zira voice exists on the host; playback was not physically verified. |
| Unsupported voice/output | Visible text and explicit status message | UI retains text fallback. |

Speech synthesis completion/error and cancellation are covered by unit tests. No actual “first audio” timing sample was collected. No claim of full voice output is made.

## 5. Interruption and recovery

- Spoken command parser recognizes exact supported phrases for STOP, END, RESUME, REPEAT, BACK, NEXT, CORRECT, HELP, and CHANGE ROUTE. An ordinary pension complaint is protected from the STOP false trigger.
- These are parser and selected UI/workflow checks, not an end-to-end audio command matrix across listening, ASR, TTS playback, portal navigation, and final-result detail contexts.
- Full-duplex spoken barge-in while TTS is playing is **not verified**. The app prevents microphone listening during TTS and supplies a visible accessible pause/stop control. This is the supported interruption path on this build.
- Portal sensitive identifier entry stops HAQ microphone capture; users enter sensitive values themselves on the official website.

## 6. Assistance-flow status

The three choices remain visible together and can be selected by touch. The parser accepts spoken sentences describing website help, offline assistance, or uncertainty. Website selection enters the portal guide directly. Helper availability is retained separately from the beneficiary’s own device ability. These behaviors pass component/workflow integration tests; selection by actual human speech was not verified in this run because the synthetic transcript needed district clarification first.

## 7. Measured latency

### Local synthetic audio through ASR

Five local transcriptions of the same 12.508-second synthetic clip, warm service runs:

| Metric | Samples | p50 | p95 |
|---|---:|---:|---:|
| Client upload-to-response | 5 | 2,955.51 ms | 4,261.53 ms |
| Service total | 5 | 2,914 ms | 3,917 ms |
| Model inference | 5 | 2,875.42 ms | 3,830.19 ms |

The service health check reported the model already loaded before these samples, so model cold-start latency was not measured. The first observed request was the slowest (3,917 ms service total, 4,261.53 ms client round trip); later observations were faster. Only five runs were collected, so p95 is the maximum observed sample and should not be treated as a stable population estimate.

### Planner and other stages

- 100 local replays of transcript interpretation, reducer planning, and fact confirmation: p50 27.93 ms, p95 32.64 ms on this machine. This excludes ASR, browser rendering, user response time, and TTS.
- Endpointing uses a configured 1,500 ms silence threshold. It is configuration, not a measured physical pause distribution.
- TTS first-audio latency: no samples. Complete voice-turn latency: no samples. No microphone capture-to-next-listen sample was collected.

Reproduction: `npx vite-node scripts/voice-closure-replay.ts`; raw synthetic sample metadata and ASR timings are in `data/voice-evaluation/closure-synthetic-en.json`.

## 8. Language evidence

- English: one locally generated synthetic voice clip, repeated five times. It preserved negation, duration, and helper ability, but misrecognized Gaya as “Gaia.” The workflow asks again rather than assuming a district.
- Hindi, Hindi-English mixed speech, Bhojpuri, and Maithili: no reviewed audio fixtures were available for this closure. No ASR accuracy or fluency claims are made for these languages.
- Hindi-script clarification behavior and Urdu-script safety retry have regression tests, but those tests are not real audio evidence.

## 9. Checks and production container

- Frontend: **306 passed**, 14 test files (baseline 302; four closure tests added).
- Backend: **7 passed** (`pytest` in the speech-service image).
- TypeScript: `npm run typecheck` passed.
- Lint: `npm run lint` passed (Next.js reports the command is deprecated, with no lint warnings/errors).
- Production Docker build: passed for both web and speech-service images.
- Web container: healthy; local HTTP response `200` at `http://127.0.0.1:3001`.
- Speech service: healthy; `/health` reports `status=ok`, `model_loaded=true`, Faster-Whisper ready, `piper_tts_available=false`, and `retains_audio=false`.
- Browser integration: React/jsdom integration tests passed. A separate interactive browser check was unavailable because the desktop Computer Use session was stopped, so no claim of physical-browser rendering/audio acceptance is made.

## 10. Remaining physical-device checks

- Test microphone permissions, input-level calibration, recording cancellation, and automatic re-listening on actual supported phones and desktop browsers.
- Collect consented human Hindi, mixed Hindi-English, Bhojpuri, and Maithili recordings before reporting those language results.
- Verify the six bundled prompts and dynamic browser/Piper speech audibly, including cancellation and completion timing, on each supported device/browser.
- Verify spoken interruption and command handling during live listening and portal/result states. Until then, use the visible pause control during playback.
- Collect enough real complete-turn samples to report meaningful ASR p95, endpoint-to-first-audio, and total response latency.
