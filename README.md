# HAQ Resolve

**Voice-first pension assistance for Bihar, India.**
*बोलिए अपनी परेशानी। जानिए अगला सही कदम।*

> **Hackathon prototype — Scaler × Wispr · India Runs on Voice**
> HAQ helps people explain a pension-payment problem in everyday language, understand the next appropriate step, and navigate an official government service or obtain offline assistance. It does **not** retrieve private pension records, file a government grievance automatically, or represent the Government of Bihar.

## Why HAQ?

For an elderly beneficiary, figuring out why a pension has not arrived can mean navigating unfamiliar web forms, unfamiliar terminology, and multiple government touchpoints. HAQ turns the first part of that process into a guided conversation and a concrete next action.

**The core experience:** **speak → clarify → choose assistance → follow verified steps → leave with an actionable result.**

## What you can do

| Capability | Prototype behavior |
| --- | --- |
| Voice-first intake | Describe a pension problem in spoken language; receive context-aware follow-up questions. |
| Natural corrections | Correct the district, duration, or previously supplied information without starting over. |
| Four assistance pathways | Payment-status checks, bank/DBT issues, life-certificate issues, and unresolved grievances. |
| Three assistance choices | Website guidance (for the user **or** a nearby helper), official/offline help, or an HAQ recommendation. |
| Guided official portal | Consent-based, **manual** step-by-step navigation with next, previous, repeat, and return controls. |
| Integrated SahayataSetu | Contextual offline handoff, assistance slip, and editable grievance draft within the same conversation. |
| Simple results | One suggested next action, with optional details, sources, printing, copying and downloading where supported. |
| Safety boundaries | Uncertain facts are clarified; sensitive identifiers stay on official sites, not in HAQ's conversation. |

### An example journey

1. A beneficiary says, “मेरी पेंशन तीन महीने से नहीं आई।”
2. HAQ asks only for relevant missing details and clarifies uncertain answers.
3. HAQ asks whether the beneficiary or someone nearby can use a government website.
4. With consent, HAQ explains the applicable official page one step at a time; otherwise it offers an offline next step.
5. The beneficiary receives a short result and can request additional guidance or an editable draft.

This is a **guided assistance** tool, not an autonomous government-portal operator.

## Architecture

```mermaid
flowchart TD
    A[User: speech or text] --> B[Next.js web interface]
    B --> C[FastAPI speech service]
    C --> D[Faster Whisper Small ASR]
    D --> E[Contextual interpretation and case state]
    B --> E
    E --> F[Verified pension assistance pathways]
    F --> G[Guided official website steps]
    F --> H[Offline assistance / SahayataSetu]
    G --> I[Actionable next-step card]
    H --> I
    E --> J[Browser Hindi/English TTS when available]
    J --> B
```

**Stack:** Next.js 15, TypeScript, Tailwind CSS, FastAPI, Faster Whisper (`Systran/faster-whisper-small`), browser Web Speech synthesis, Docker Compose, Vitest and pytest.

## Run locally with Docker

### Prerequisites

- Docker Desktop (with Docker Compose) running
- Internet access on first startup to download the speech recognition model
- A modern browser and a microphone for voice input
- A suitable browser-provided Hindi voice for dynamic Hindi speech output (where supported)

```bash
git clone https://github.com/Vineet-2028/HAQ-Resolve.git
cd HAQ-Resolve
docker compose up --build -d
docker compose ps
```

Open **http://localhost:3000** with the default web-port configuration. If you override the Compose port variables, use the chosen web port. Wait until the speech service has downloaded and loaded the ASR model; the interface can show readiness/recovery status.

For speech service diagnostics, the web app also exposes **`/api/speech/health`**. To stop the stack:

```bash
docker compose down
```

The documented prototype runs **without mandatory paid API keys**. Its browser Hindi voice depends on the browser/device; the voice preflight (`आवाज़ जाँचें`) lets users check audible output. If voice support is unavailable, HAQ provides an explicit fallback rather than silently asserting that audio works.

> **Troubleshooting:** On a first run, allow time for model download and Docker memory/CPU initialization. For microphone access, use `localhost` or a suitable HTTPS origin; plain-HTTP access from a different device may not permit browser microphone capture.

## Testing and verification

As of the **29 November 2026 prototype freeze**, the development workspace reported:

| Check | Result |
| --- | --- |
| Frontend Vitest | **320 passing tests** |
| Backend pytest | **7 passing tests** |
| TypeScript and lint | Passed |
| Production Docker build | Passed |
| Clean-source Docker startup | Passed; web and speech containers healthy |
| User journey | A complete flow was user-tested successfully |

From the web project root:

```bash
npm ci
npm run typecheck
npm run lint
npm test -- --reporter=dot
```

The source also contains Python speech-service tests. Results above describe the reported freeze candidate; they are **not** claims of production-grade or multi-device reliability.

## Official website guidance and privacy

The manual pension-payment guide uses the official Bihar e-Labharthi service:

- [e-Labharthi — Check Beneficiary Payment Status](https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx)

HAQ asks before opening an external page. Users enter any sensitive details **directly on the government website**; HAQ pauses its capture at sensitive-entry steps. HAQ does not bypass CAPTCHAs, scrape personal government records, submit forms on the user's behalf, or claim to have independently verified a beneficiary's payment status. Any non-sensitive outcome is treated as **user-reported**.

Speech recognition runs through the local Docker speech service. The tested service reports no audio retention. Browser-provided speech synthesis may rely on the browser vendor's voice service; do not assume all speech processing is offline. Optional case save/resume is consent-based.

## Language scope and known limits

- **Hindi, Hinglish and English** are supported by the prototype's conversational workflows, with recognition quality dependent on accent, recording quality, and ASR output.
- **Bhojpuri and Maithili** phrase handling is experimental. Native-speaker audio accuracy and regional fluency have **not** been independently validated.
- Hindi dynamic speech uses a matching browser voice, such as Chrome's `Google हिन्दी (hi-IN)`, when the browser offers it. Not every device has such a voice; the local Piper Hindi model is **not** bundled in this release.
- Full-duplex spoken barge-in during TTS playback is not established. The visible stop/pause control remains available.
- This is a Bihar pension-assistance **hackathon prototype**, not a government service, financial adviser, production emergency channel, or substitute for official verification.

## Demo and project status

**Status:** Feature-frozen Round 2 prototype. The working voice-and-portal journey has been manually demonstrated by its developer; broader real-user and cross-device validation remains future work.

A short demonstration video and pitch PDF are separate hackathon submission artifacts. Add their public links here once uploaded and verified.

## License and third-party assets

This repository is publicly shared for hackathon evaluation. **No general permission to reuse or redistribute the source is granted until the maintainer adds an explicit project license.** Dependencies, models, browser voices, and any bundled audio each retain their own applicable terms. Do not assume model or voice licenses match the application source license.

---

**Built to make the next civic-service step easier to understand — with voice as the first interface, and safe manual fallbacks where needed.**
