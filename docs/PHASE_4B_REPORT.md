# HAQ Resolve — Phase 4B Final Closure Report

Date: 2026-11-28 (Asia/Kolkata)
Scope: Unified HAQ conversation and internal SahayataSetu engine. Phase 4.5 was not started.

User acceptance update: the user reports 8/8 Phase 4A and 9/9 Phase 4B physical microphone acceptance passes. These are user-reported results, not independently observed in this development run.

## Outcome and architecture

The initial Phase 4B implementation asked assistance questions and let users choose strategies inside the final ActionCard. The existing microphone/transcript reducer never owned those answers, so TTS could read the question but spoken replies could not advance it. This closure moves digital capability, trusted-helper availability, preference and optional progress into the authoritative case state. The deterministic planner inserts a short assistance turn after pension facts are sufficient, only when the next action calls for digital work or the user volunteers an assistance need. The same `SUBMIT_INPUT` reducer processes typed and recognized speech. No second case, conversation, or assistant is created.

```mermaid
stateDiagram-v2
  [*] --> Complaint
  Complaint --> District: issue understood
  District --> StatusCheck: district confirmed
  StatusCheck --> PaymentResult: status checked
  StatusCheck --> Resolution: not checked / unknown
  PaymentResult --> Resolution: result captured
  Resolution --> Capability: digital action or volunteered assistance
  Resolution --> Guidance: no assistance assessment needed
  Capability --> Helper: no / unsure and helper not known
  Capability --> Guidance: yes, preference, or declined
  Helper --> Guidance: helper yes / no / unsure
  Guidance --> Guidance: correction or preference change
  Guidance --> [*]
```

Facts retain provenance; assistance fields record user-utterance or user-confirmation provenance. Case persistence is schema 3.0.0; existing consented 2.0.0 saved cases resume with empty assistance fields. Guidance and slips keep reported facts distinct from verified government records. Preferences only affect internal planning. Sharing remains an explicit user action, and HAQ does not submit forms or contact agencies.

## Contextual activation and examples

- The e-Labharthi status and life-certificate paths trigger capability clarification when the user has not already supplied it. Bank/DBT and grievance pathways do not ask a generic digital-skills question unless the user expresses difficulty or requests help.
- “मेरी पेंशन नहीं आई, मुझे मोबाइल चलाना नहीं आता” stores both facts and skips the later capability question.
- “मेरा बेटा मदद कर सकता है” stores helper availability and helper preference; it is reused in the generated assistance plan.
- A “नहीं” or “शायद” answer to capability leads to one helper question. No helper leads to official-service guidance. An explicit “रहने दें” skips this assessment.
- A user can change the strategy in the guidance card, or say a correction during an assistance turn. The reducer re-evaluates the pathway without restarting the case.
- “दोबारा बताइए”, back, stop and restart remain part of the main conversation controls.

Assistance strategy examples: self-service gives simple official-site steps; helper mode prepares a reviewable summary and keeps sharing under user control; official mode gives the appropriate verified service category and source links. Facility addresses, fees, hours, proximity and live availability are not fabricated. The offline slip can be edited, read aloud, copied, printed, downloaded, or shared after the user presses Share. Optional progress is session/case state only after explicit consent, and is labeled user-reported.

## Changed file tree

```text
src/app/page.tsx                         shared speech/text submission and prompt playback
src/components/ActionCard.tsx            unified outcome plus reducer callbacks
src/components/SahayataSetu.tsx          personalized assistance outcome and slip (no questionnaire)
src/lib/workflow/{types,reducer,planner}.ts one case state, planner turns, provenance
src/lib/intent/{parser,schema}.ts         contextual Hindi answers and v2-to-v3 saved-case support
src/lib/persistence/caseStore.ts         schema 3 consented save/resume
src/lib/sahayatasetu/engine.ts            deterministic internal routing and slip generation
src/tests/phase4b-conversation.test.ts    integrated conversation regressions
src/tests/{phase2-conversation,phase3-resolution,workflow,speech-and-ui}.test.* updated regressions
README.md; docs/ARCHITECTURE.md; docs/PHASE_4B_REPORT.md
```

## Verification results

| Check | Result | Evidence and limits |
| --- | --- | --- |
| Frontend regression | PASS | 232 tests across 8 files, including 12 unified Phase 4B scenarios and all four pathways. |
| TypeScript | PASS | `npm run typecheck`. |
| ESLint | PASS | `npx eslint src`. A repo-wide lint attempt traversed ignored generated `.next-*` folders and reported generated output; source-scoped lint passes. |
| Production compilation | PASS | `HAQ_NEXT_DIST_DIR=.next-phase4b-close`, `HAQ_NEXT_STANDALONE=false`; all routes compiled and static pages generated. |
| Browser | PASS (text integration) | Existing local app at `http://127.0.0.1:3000`: complaint → Bhagalpur → status not checked → mobile difficulty → son can help. Guidance retained the three-month/district facts and showed helper strategy plus assistance slip. No microphone input was simulated. |
| Physical microphone | PENDING user acceptance | Prior 8/8 result was user-reported for Phase 4A only. Closure run used Piper-generated audio, not a physical microphone; browser microphone permission was not granted for automation. |
| Real ASR / Piper TTS | PASS (local generated speech) | Piper generated “मुझे मोबाइल चलाना नहीं आता”; loaded Faster Whisper Small transcribed this non-silent WAV through direct FastAPI (Hindi transcript, 7.54 s service total), dev proxy (6.77 s upstream round trip), and the built production proxy (6.29 s upstream round trip). Production output included “नहीं, मुझे मोबाइल चलाना नहीं आता.” TTS returned a WAV and health reported Piper available. This verifies the audio pipeline with generated speech, not human microphone accuracy. |
| Backend pytest | PASS | All six speech-service tests passed in 10.41 s. A bounded faulthandler trace confirmed that inside the restricted shell the first `TestClient` test blocks before FastAPI request handling: AnyIO `start_blocking_portal` → Windows Python 3.12 Proactor `_make_self_pipe` → `socket._fallback_socketpair`, blocked in `socket.accept`. All six pass when run outside the restricted shell; there is no reproduced FastAPI lifespan/model deadlock. |

The verified frontend URL is `http://127.0.0.1:3000`. Port 3000 was already serving the app, so a second dev server could not bind there; the managed shell denied binding port 3001. The existing app remained available and its live UI reflected the final code. The launcher continues to print its selected URL when run in a normal local terminal.

## Checkpoint, startup and remaining acceptance

- Pre-development archive: `checkpoints/phase4b-precheckpoint-20261128-033457.zip` (2,099,118 bytes), retained.
- Reviewed final source archive: `checkpoints/phase4b-final-closure-20261128.zip` (78 entries). It excludes `.git`, dependencies, virtual environments, generated build output, secrets, model weights, logs, Python caches, and non-prompt audio recordings. Archive verification found no excluded artifacts. Git index is read-only in this workspace, so this is a local source checkpoint, not a commit.
- Launch: `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1`. It starts/reuses the local speech service and starts Next.js; the terminal reports the actual URL. App start and service health depend on local Python model availability.
- The closure version passed direct real ASR, development and production proxy ASR, and Piper TTS with locally generated non-silent Hindi speech. Physical microphone acceptance remains pending. Browser text interaction and generated speech do not establish real-world human recognition accuracy.
- Phase 4.5 recommendation: **NO-GO**. Complete physical microphone acceptance and a separate portal safety review before considering portal automation; that work is outside this closure.

## Manual microphone acceptance

Open the exact URL printed by the launcher in Chrome/Edge and allow microphone permission. Complete one uninterrupted HAQ conversation, reviewing transcripts before confirming:

1. “मेरी पेंशन तीन महीने से नहीं आई।”
2. Confirm any fact prompt with “हाँ”.
3. “मैं भागलपुर से हूँ।”
4. Answer the payment-status question with “नहीं, मैंने स्टेटस नहीं देखा।”
5. Answer capability with “नहीं, मुझे मोबाइल चलाना नहीं आता।”
6. Answer helper with “मेरा बेटा मेरी मदद कर सकता है।”
7. At the outcome, open/listen to the prepared assistance slip using its read-aloud control.

Expected: a single HAQ conversation; confirmed district and complaint retained; status route selected; capability and helper turns handled by the same mic and reducer; helper strategy and personalized slip shown without repeating known facts. Repeat with “मेरे पास कोई नहीं है” for official assistance, then change the preference using the card and verify the case updates without restart. Physical completion remains pending until a user performs this test.
