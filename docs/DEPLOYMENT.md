# Deployment guide

## Docker Compose

Requirements: Docker Engine/Desktop and Compose. From the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Open `http://localhost:3000`. Defaults bind to loopback. The frontend starts as soon as the speech service process starts; it does not wait for the model download. During model loading, text guidance remains available and the interface reports speech readiness separately. First startup needs internet to download Faster Whisper Small; time depends on network and CPU. A local Hugging Face cache volume is reused on later starts.

The speech API has no authentication and must not be exposed directly to a public network. A network deployment needs a reviewed access-control, TLS, request-limiting, and monitoring design.

The release Docker image excludes Piper and prompt WAVs pending license/provenance review. The speech TTS API returns 501 when Piper is not available. The browser may use SpeechSynthesis if the device supplies a Hindi voice; otherwise visible text remains the supported fallback.

## Current release acceptance

On 2026-11-29, a clean Docker image build from this workspace passed. The running release candidate is `haq-final` on `127.0.0.1:3001` / `8001`, because the prior Phase 6 instance still occupies ports 3000 / 8000. Set `HAQ_WEB_PORT=3001` and `HAQ_SPEECH_PORT=8001` before Compose startup to reproduce. See [`DOCKER_RELEASE_ACCEPTANCE.md`](DOCKER_RELEASE_ACCEPTANCE.md). This is local prototype validation, not internet-facing deployment approval.

The ordinary `npm run build` from the OneDrive directory failed in Next.js trace copying with Windows `EPERM`. The Docker builder completed `next build` successfully. For direct Windows builds, use a clean non-synced checkout and `npm ci`.

## Local development

Use the Windows launcher:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1
```

It starts or reuses a local speech service and starts Next.js. Open the URL it prints. Speech sends microphone audio to the local speech service; manual text remains available.

## Privacy operations

- Audio is not retained by default. The speech service temporarily decodes audio and removes the temporary file after inference.
- Do not log transcript/audio content or beneficiary identifiers.
- Local save is optional and requires consent; it stores case facts in browser local storage. Avoid saving on shared devices.
- HAQ does not log in to official portals, solve CAPTCHAs, use OTP, or submit forms.
