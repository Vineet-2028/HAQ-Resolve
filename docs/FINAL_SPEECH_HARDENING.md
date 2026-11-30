# HAQ Resolve — Final Speech Experience Hardening

**Acceptance verdict: CONDITIONAL PASS.**
**Implementation and regression status: PASS. Audible playback on a real browser/device remains unverified by this run.**
Evidence date: 2026-11-29

The production candidate builds and runs, three distinct synthetic English audio clips reached the production ASR service, and the full frontend suite passes. The user reports that Chrome exposes and audibly plays `Google हिन्दी` (`hi-IN`) on their machine. The app now explicitly selects that voice when present and starts dynamic Hindi through browser speech before attempting local Piper. This run could not access an interactive browser/audio device to independently verify the app's audible playback, so the user's evidence is recorded as user-reported, not an app acceptance pass. No cloud TTS was used or configured.

## Rollback snapshot

- Created before source edits: `checkpoints/pre-speech-hardening-20261129-153747.zip`.
- Verified all 154 ZIP entries could be read and decompressed (153 workspace files plus manifest); SHA-256 sidecar matches.
- SHA-256: `f7fefc20e0a0af30e353d66a89bed52c0809e657603f5bf41cce1a1622d8a77f`.
- Excluded VCS metadata, `.venv`, `node_modules`, build/cache outputs, and prior checkpoints. Existing uncommitted source and docs were included; no prior checkpoint or service instance was reset.

## TTS provider status and changes

- **Local Piper:** unavailable. Production `/health` reports `piper_tts_available=false`; production `/v1/tts` returns HTTP 501 with “Piper Hindi TTS model is not cached or configured.”
- **Installed Windows voice:** Microsoft Zira Desktop (`en-US`) only. It is not a Hindi voice and is not used to speak Hindi.
- **Browser Web Speech:** preferred dynamic Hindi path when a `hi*` voice is available. The adapter ranks exact `Google हिन्दी` / `hi-IN` first, waits up to 1.5 seconds for late voice discovery, and reports playback as started only after `onstart`. It waits for completion/error events, has a start watchdog and duration watchdog, and ignores stale events after cancellation. User reports audibly testing this voice in Chrome; this run had no accessible browser tab/audio output, so that report was not independently reproduced in HAQ.
- **Fixed bundled audio:** six prompt assets remain available for welcome, complaint, district, payment-status and two guidance prompts. Their presence is not counted as proof of playback.
- The audio manager now reports “speaking” for bundled playback only after the browser's `audio.play()` promise resolves. Its resolved state still does not prove sound reached a physical speaker.
- Dynamic follow-up questions, corrections, portal instructions, and detailed/final guidance are spoken from the actual generated text. A prompt key no longer substitutes a fixed clip unless its text exactly matches that clip. Browser Hindi is tried before the optional local Piper fallback, avoiding a dead-endpoint delay when Chrome already has Hindi. If neither starts, the response stays visible as text. The UI discloses that spoken output depends on browser/device voice settings.
- Production speech health reports `piper_tts_available=false`; the app does not call Piper before browser Hindi synthesis and makes no cloud request. English-only output selects a compatible browser English voice and does not go to Hindi Piper.
- No cloud/streaming TTS provider was used.

## Production audio inputs and workflow replay

Three distinct clips were generated locally with Microsoft Zira Desktop (`en-US`), sent to `http://127.0.0.1:8001/v1/transcribe`, and deleted after transcription. They are synthetic English speech, not human microphone evidence. Provider was `faster_whisper`, model `Systran/faster-whisper-small`, language hint `en`, detected language `en` for all three. Exact prompts, returned transcripts, request IDs, and timings are in `data/voice-evaluation/speech-hardening-synthetic-en.json`.

| Clip | Exact transcript from production ASR | Semantic/workflow result |
|---|---|---|
| Complaint, duration, district | “My pension has not arrived for two months. I live in Putna.” | `delayed_pension`, 2 months retained; district candidate is null. Workflow asks for district instead of guessing Patna from “Putna.” |
| Payment-status answer | “I have not checked the payment status” | In a replay at the status question, negation parses as `no`; workflow advances to combined assistance choice. Confirmed prerequisite facts were explicitly seeded for this contextual replay; they did not come from this clip. |
| Helper and route answer | “My son nearby can help me use the official website.” | In a replay at the combined assistance question, helper availability and helper preference parse; workflow enters guidance. This clip does not prove a preceding mic turn or audible response. |

The clips do **not** form a continuous audio-to-audio conversation. Each is a separate synthetic recording; contextual status/helper replays seed prior confirmed facts solely to check the respective reducer transitions. The independently measured earlier synthetic “Gaia” transcript likewise was not silently treated as Gaya.

### Contextual district confirmation

When the active question is the Bihar district and the transcript contains “Gaia,” the workflow now proposes the candidate with exactly **“क्या आपने गया जिला कहा?”**. Gaya remains `unconfirmed` until the user answers yes; no clears the candidate and repeats district collection. This suggestion is scoped to the district question, not a global `Gaia` alias. Gaya is listed among Bihar's districts by the [Chief Electoral Officer, Bihar district map](https://ceoelection.bihar.gov.in/District_Map.html).

## Latency measurements

Three distinct local audio clips, production service, warm model:

| Stage | n | p50 | p95 |
|---|---:|---:|---:|
| Client upload-to-ASR response | 3 | 2,716.69 ms | 3,810.39 ms |
| ASR service total | 3 | 2,682 ms | 3,507 ms |
| ASR model inference | 3 | 2,668.42 ms | 3,425.89 ms |
| Planner, transcript + reducer replay | 100 replays per clip | per-clip p50 28.60–234.71 ms | per-clip p95 98.26–295.07 ms |
| Physical mic endpoint detection | 0 physical samples | not measured | not measured |
| First Hindi response audio | 0 samples | not available | not available |
| Complete audio-to-audio turn | 0 turns | not measured | not measured |

The browser endpoint detector uses a configured 1,500 ms sustained-silence threshold, sampled every 100 ms. It is not a measured physical-user silence duration. The ASR model was already loaded; cold model startup was not measured. The slowest recorded sample was the clip containing the district name (`Patna` → `Putna`), an observed semantic error that remains surfaced for clarification rather than “optimized” away.

Reproduce semantic and latency replay with `npx vite-node scripts/replay-speech-hardening-audio.ts`. ASR timing data is the measured production service output in the JSON fixture above.

## Interruption evidence

- The accessible visible stop control calls TTS cancellation, stops/cancels recording, aborts an in-flight ASR request, and invalidates stale request results.
- Unit tests verify TTS stop/completion behavior, cancellation while browser voice initialization is pending, and aborting an in-flight ASR request when its caller stops.
- There is no verified spoken STOP during TTS playback: the microphone is deliberately not listening while TTS speaks. Full-duplex barge-in and echo-cancellation behavior are **not claimed**. Use the visible stop control while speech is playing.
- Actual STOP behavior on a physical mic during listening/processing was not exercised. A spoken command can only be handled once capture and transcription produce a transcript.

## Regression, build, and running app

- Frontend: **315 passed**, 15 test files (312 before this speech activation; three additional voice discovery/selection and dynamic prompt regressions).
- Backend: **7 passed** in the HAQ speech-service Docker image.
- TypeScript: passed.
- Lint: passed (Next's `next lint` command emitted its existing deprecation notice).
- Production Docker build: passed after these changes. The separate Windows host build failed because OneDrive reparse-point/permission errors prevented Next from copying `.next` standalone trace files, both in `.next` and the configured alternate output directory. The generated-only TypeScript include was removed afterward; prior project includes were preserved.
- Both isolated `haq-final` containers report healthy: web `127.0.0.1:3001`, speech `127.0.0.1:8001`; web returned HTTP 200, speech health is `ok`, Faster-Whisper model ready, and audio-retention disabled.
- Existing tests continue to cover the three-screen UI, combined website/helper route, ActionPaths, SahayataSetu, guide navigation, privacy protections, and detailed assistance. No workflow rewrite or cloud credential/provider was added.

## Remaining acceptance gaps

1. Open the running candidate in the user's Chrome/browser and verify actual speaker output for a dynamic follow-up, correction, portal step, detailed explanation, and final guidance. Confirm `Google हिन्दी` is selected and playback reaches `onstart`/`onend`. Current browser inventory and audio output could not be observed from this agent session.
2. Run the entire journey on a supported browser/device with a real microphone: complaint → clarification → audible response → automatic re-listening → route choice → portal next/back → result. No mic permission was granted or physical mic success claimed here.
3. Measure endpoint timing, TTS first-audio timing, and total turn latency over multiple human-consented recordings.
4. Exercise STOP from physical speech while listening, ASR processing, TTS, portal guidance, and final-result details. The visible stop control remains the reliable TTS fallback.
5. Evaluate Hindi and Hindi-English speech with reviewed audio. English-only synthetic clips do not establish Hindi ASR accuracy or speech naturalness.
