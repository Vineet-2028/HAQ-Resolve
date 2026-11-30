# HAQ Resolve — Final Judge Runtime Acceptance

**Verdict: CONDITIONAL PASS**
**Date:** 2026-11-29
**Scope:** TTS preflight, missing-voice disclosure, self-hosted voice review, clean-source Docker startup, and regression checks.

## Rollback checkpoint

- Created before edits: `checkpoints/pre-judge-runtime-20261129-164559.zip`.
- Verified 274 archived files are readable.
- SHA-256: `c67c33cc014413d1bb7b4374b28784ba603c0e0c1439e1213b44f59c48505374`.
- Existing uncommitted changes were preserved. Existing Docker instances on ports 3000/8000 and 3001/8001 were left running and unchanged.

## Hindi voice preflight

- **PASS (implementation/UI):** The welcome screen has a user-initiated **“आवाज़ जाँचें”** control. It sends a dynamic Hindi sentence through the same `UnifiedTtsManager` used for conversation and portal guidance.
- **PASS (automated):** The UI test verifies that playback completion asks the person whether they heard the voice. The app records audibility only after an explicit Yes/No selection.
- **PASS (fallback behavior):** If no Hindi browser voice is available, the app explains that Hindi voice output is unavailable and retains text guidance. It does not silently imply voice-first operation is available.
- **PASS (diagnostic privacy):** Selected voice, playback state, microphone capture capability, and speech-service/model readiness are placed behind a closed “तकनीकी जानकारी” disclosure. Microphone permission is not requested by the voice check.
- **NOT TESTED (physical audio):** The separate Chrome tab opened the fresh runtime and exposed the control, but the UI automation guard detected user interaction and blocked the click. No person confirmed hearing the test sentence during this run. A browser playback event or WAV file is not treated as proof of audible sound.

The UI status names microphone capture capability, not permission or guaranteed device input; permission still depends on a user-started recording.

## Dynamic response coverage

The complaint follow-up, district clarification, assistance-choice response, portal instructions, and final/detail guidance all call the shared `speakText` path, which delegates to `UnifiedTtsManager`. Automated tests exercise dynamic Hindi with a `hi-IN` browser voice, selection of `Google हिन्दी`, playback completion/cancellation, and district clarification. The preflight UI test exercises the user confirmation step.

| Response type | Shared dynamic TTS route | Audible on a real speaker in this run |
|---|---|---|
| Pension follow-up | PASS (code path) | NOT TESTED |
| District clarification | PASS (automated dynamic Hindi adapter test) | NOT TESTED |
| Assistance choice | PASS (code path) | NOT TESTED |
| Portal instruction | PASS (code path) | NOT TESTED |
| Final guidance | PASS (code path) | NOT TESTED |

The already reported user experience of Chrome `Google हिन्दी (hi-IN)` is useful evidence, but this runtime run did not independently verify sound from the app. Bundled audio remains available for its existing prompts; its presence alone does not count as playback evidence. Browser synthesis is the dynamic Hindi path. If synthesis is unavailable, the UI keeps the response in text. No cloud TTS provider or credential is configured.

## Self-hosted Hindi TTS and licensing review

**PASS (review); NOT INTEGRATED.** No candidate met the clean-start, license-confidence, and current resource constraints together.

- [AI4Bharat Indic-Speak release notes](https://ai4bharat.iitm.ac.in/static-blogs/bodhan-tts/indic-speak.html) and the [official model card](https://huggingface.co/bodhan-ai/indic-speak) describe gated access requiring an HF account/details and agreement; the model card lists a 3.78B bf16 model (~6.6 GB), an Indic Open Model License, upstream component license obligations, and additional hosted/commercial conditions. This is not a judge-independent no-key cold start, and the weights alone exceed the current speech container's practical resource budget.
- The [AI4Bharat Indic Parler-TTS model card](https://huggingface.co/ai4bharat/indic-parler-tts) describes Apache-2.0 code/model terms, but the Hindi model is gated and 0.9B parameters; it has not been validated under the current CPU-only container limits or fresh no-key startup. No compatibility claim is made.
- The [Piper Hindi Rohan model card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/rohan/medium/MODEL_CARD) points to an IndicTTS license document rather than a clearly permissive model grant. The existing speech service reports `piper_tts_available=false`.

These are technical suitability findings, not legal advice. No restricted or unverified voice was added. Existing Chrome Hindi synthesis and text fallback remain available without secrets.

## Fresh-source Docker startup

- Prepared a source copy at `.judge-runtime-source-20261129` excluding `.git`, environment files, prior build outputs, caches, and `node_modules`; it contains no `.env*` secret files.
- Ran the documented command `docker compose up --build -d` from that clean copy, with `HAQ_WEB_PORT=3002` and `HAQ_SPEECH_PORT=8002` set only to isolate these containers from the older instances.
- **PASS:** Both Compose containers report healthy. Frontend `http://127.0.0.1:3002/` returned HTTP 200. Speech health at `http://127.0.0.1:8002/health` reported `status=ok`, Faster-Whisper `Systran/faster-whisper-small`, `model_status=ready`, `model_loaded=true`, `model_error=null`, and `retains_audio=false`.
- The model downloaded to a new named Docker cache volume without an HF token; the log noted a token is optional for higher rate limits. The only speech-model startup warning observed was that optional token notice; no model-download error remained. The web container has no host-workspace bind mount.
- The separate Chrome tab visibly loaded the fresh runtime and showed the preflight control. Physical audio confirmation remains pending as noted above.
- **PASS:** The repository's existing backend file ran inside the isolated image after copying the test file into the container: **7 passed**. The production image intentionally does not include repository test sources; the test file was not added to the running app image.

## Regression checks

- Frontend: **319 passed**, 15 test files.
- Backend: **7 passed**.
- TypeScript: **PASS** (`npm run typecheck`).
- Lint: **PASS** (`npm run lint`, no warnings or errors).
- Production Docker build from clean source: **PASS**.
- Production health: **PASS** (web HTTP 200; speech model ready).
- Voice preflight browser UI: **PASS** (visible on fresh runtime); actual speaker audibility: **NOT TESTED**.

The preflight added four frontend assertions/cases against the stated 315-test baseline. No test-count padding was used.

## Remaining acceptance gap

Have a person operate **“आवाज़ जाँचें”** in Chrome at `http://127.0.0.1:3002/` and confirm **“हाँ, सुनाई दी”** or **“नहीं सुनाई दी”** based on actual speaker/headphone output. Until that is recorded, real-world audibility of HAQ's dynamic Hindi preflight and dynamic response categories remains **NOT TESTED**, so the overall verdict stays **CONDITIONAL PASS**.
