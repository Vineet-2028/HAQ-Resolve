# Docker release acceptance

Date: 2026-11-29 (IST). Tested from the current OneDrive workspace. The previous Phase 6 application was left running on ports 3000/8000; this build used project `haq-final` on 3001/8001.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Compose syntax | PASS | `docker compose config --quiet` and smoke override both exit 0 |
| Clean image build | PASS | `docker compose build`; frontend Docker build completed Next production build; backend image installed requirements without Piper |
| Context hygiene | PASS | App context 29.73 KB, speech context 1.01 KB; `.dockerignore` excludes dependencies, `.next`/phase outputs, logs, synthetic corpora, and uncertain WAV files |
| Frontend | PASS | Candidate `haq-final-haq-resolve-1` healthy; `http://127.0.0.1:3001/` returned 200 |
| Speech health | PASS | `/health` returned 200; container health became healthy, which requires model status `ready` |
| Frontend health proxy | PASS | `/api/speech/health` returned 200 |
| ASR/TTS runtime | LIMITED | Model loaded without paid API credentials. TTS `/v1/tts` returned 501 as expected because no licensed/configured Piper voice is shipped; text and compatible browser voice fallback remain |
| App during model loading | PASS | At startup, frontend became healthy while speech health reported `loading`; Compose now depends on `service_started`, not model readiness |
| Audio retention | PASS | Health response says `retains_audio: false`; implementation uses temporary decoded audio and deletes it after inference |
| Physical voice | NOT TESTED | No microphone permission/device test was performed in this browser run. Prior 8/8 physical acceptance is user-reported for the older copy and is not carried over |

Recent container logs showed startup/readiness, health checks, and expected 501 TTS requests. No stack traces were observed in the sampled tail. Browser text flow succeeded. Exact image tags are `haq-final-haq-resolve` and `haq-final-speech-service`; images were built locally and not pushed.

## Starting the candidate

The original ports remain occupied by the prior Phase 6 containers. For this test instance:

```powershell
$env:HAQ_WEB_PORT = "3001"
$env:HAQ_SPEECH_PORT = "8001"
docker compose -p haq-final up --build -d
docker compose -p haq-final ps
```

Open `http://127.0.0.1:3001`. To stop only this candidate later, run `docker compose -p haq-final down`. The old Phase 6 containers are untouched. The new model volume is local and can make later startup faster.
