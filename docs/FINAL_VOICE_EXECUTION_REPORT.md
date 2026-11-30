# HAQ Resolve Final Voice Execution Report

**Verdict: CONDITIONAL PASS.** The software path, regression suite, production build, and isolated Docker health checks are the acceptance target. Real microphone and speaker playback were not tested on a physical device in this run.

## Root causes and changes

- Clear speech was routed through a manual transcript confirmation screen for every answer. It now advances directly; the existing reducer still confirms grouped consequential facts and supports correction.
- Short answers could remain recording until manual stop because the old endpoint rule required a long recording and long silence. A stateful Web Audio RMS endpoint detector now handles short speech, deliberate brief pauses, 1.5 seconds of end silence, and 10 seconds of initial silence. Recordings remain bounded by the existing maximum duration and size.
- Web Speech delivered its final transcript before its `onend` status change. The callback now runs after the recognizer becomes idle, allowing TTS to respond.
- Auto language detection could return Urdu/Arabic script for Hindi. The client detects this case, makes one bounded Hindi retry for `auto`, never submits a remaining mismatch, and explains the provider/language result.
- The explicit voice session now loops capture → ASR → workflow → TTS → capture, with a user-controlled pause, per-request abort/invalidation, no automatic microphone start, and a hard microphone stop at portal identifier entry.
- Global short control phrases cover stop, end, repeat, back, next, help, and alternate route. Exact phrase matching keeps “मेरी पेंशन बंद हो गई” as case content rather than a stop command.

## Speech architecture and evidence

Credential-free local Faster Whisper Small remains the default ASR. The configured `hi`, `en`, and `auto` hints are retained; auto-detected Urdu script gets one Hindi retry. No cloud provider receives audio and no credentials were added. Sarvam Saaras v4 official docs list Maithili (`mai-IN`), Hindi (`hi-IN`), and English (`en-IN`), but do not separately list Bhojpuri. Its streaming support is documented, but it was not benchmarked or integrated because no authorized key/audio consent was available. [Language codes](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes), [Saaras overview](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview).

Speech output stays on the existing permission-cleared bundled prompts and local/browser fallbacks. Playback completion/failure is now observable to the session controller; it does not claim audio played when a provider fails. Sarvam Bulbul v4 Flash is a documented optional streaming TTS path, but was not integrated or benchmarked without consent and credentials. [Bulbul best practices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices).

## Validation

- Baseline before sprint changes: 297 frontend tests passed (13 files).
- Updated suite: 302 tests passed in 14 files. Deterministic fixtures cover short-turn endpointing, initial silence, Hindi/Urdu-script mismatch, command false-positive protection, and latency percentile calculation.
- Speech-service backend suite: 7 tests passed in Docker (read-only mounted tests; pytest emitted only cache permission and dependency deprecation warnings).
- `npm run typecheck`: passed.
- `npm run lint`: passed with no ESLint warnings/errors (Next.js notes that `next lint` is deprecated).
- Production Docker build: passed. Candidate web returned HTTP 200 and is healthy at `http://127.0.0.1:3001`; speech service at `http://127.0.0.1:8001/health` reports Faster Whisper Small ready, no model error, and `retains_audio: false`.
- Physical speech, real-speaker ASR quality, regional fluency, and audible speaker output: not tested. No latency p50/p95 is claimed without real session samples. Development instrumentation reports stage timings with sample counts when actual sessions run.
- The user-provided brief ends at Phase 10 after test items 1–2; this execution follows all visible requirements and does not invent missing acceptance text.

## Rollback

Before editing, a verified ZIP and SHA-256 were created at `checkpoints/pre-voice-sprint-2026-11-29.zip` and `.zip.sha256`. Verify with `Get-FileHash checkpoints/pre-voice-sprint-2026-11-29.zip -Algorithm SHA256`, compare against the sidecar, and inspect the archive before selectively restoring files. Do not extract over the active workspace: it contained pre-existing uncommitted changes.

See [speech provider benchmark](SPEECH_PROVIDER_BENCHMARK.md), [conversation acceptance](CONVERSATION_ACCEPTANCE.md), and [voice latency results](VOICE_LATENCY_RESULTS.md).
