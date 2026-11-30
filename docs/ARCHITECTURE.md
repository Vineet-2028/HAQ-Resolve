# HAQ Resolve — Architecture and Phase 3 Guidance

## Product boundary

HAQ Resolve is an independent Hindi voice-first assistance prototype for social-security pension problems in Bihar. It organizes only information the user shares and provides source-backed next steps. It is not a government service, does not access pension or bank records, and never claims a reported status is verified. It does not submit government or bank forms.

## Application structure

- `src/app/page.tsx` coordinates the welcome, conversation, and guidance screens, speech adapters, consent-based case saving, and spoken guidance.
- `src/components/WelcomeScreen.tsx`, `ConversationScreen.tsx`, `VoiceControls.tsx`, and `ActionCard.tsx` render accessible Hindi text/voice flows and the final source-backed action card. The grievance draft can be edited, copied, printed, or downloaded.
- The result uses a simple default presentation with local progressive-detail panels. `src/lib/workflow/detailCommands.ts` maps explicit Hindi/Hinglish help requests to the same panels as touch buttons; these UI-only requests do not dispatch case-fact transitions.
- `src/lib/speech/` implements explicit push-to-talk capture, browser fallback, local speech-service proxy calls, TTS, and cancellation. `services/speech-service/` runs Faster Whisper Small on CPU and local Piper Hindi TTS. Audio is processed in memory and is not retained by default.
- `src/lib/intent/schema.ts` defines typed facts, provenance, reported payment outcomes, pension schemes, action attempts, and persistence schemas. `parser.ts` uses deterministic Hindi/Hinglish patterns and rejects likely sensitive identifiers before state updates.
- `src/lib/workflow/reducer.ts` owns one conversation state, corrections, navigation, fact provenance, assistance answers and consent transitions. `planner.ts` asks for missing pension facts and inserts contextual assistance questions only for relevant digital actions or volunteered assistance needs. Typed and recognized speech share the same `SUBMIT_INPUT` action. It selects a pathway using reported evidence; no LLM chooses or diagnoses a cause.
- `src/lib/guidance/sources.ts` is the official-source registry. `resolution.ts` maps case facts to action steps, caveats, source references, SahayataSetu requirements, and a reviewable grievance draft.
- `src/lib/sahayatasetu/engine.ts` is an internal deterministic planner for assistance strategy, pathway-specific instructions, source IDs and an offline slip. `src/components/SahayataSetu.tsx` presents the outcome, preference correction controls, and read-aloud/copy/print/download/user-initiated share. It does not run a separate assessment or conversation.
- `src/lib/persistence/caseStore.ts` stores structured facts locally only after explicit consent. Schema 3.0.0 includes assistance facts/provenance and migrates consented 2.0.0 cases with empty assistance state. Raw audio is never saved; sensitive identifiers are rejected before parsing/persistence.

### Unified conversation transitions

```mermaid
stateDiagram-v2
  [*] --> Complaint
  Complaint --> District: issue understood
  District --> StatusCheck: district confirmed
  StatusCheck --> PaymentResult: checked
  StatusCheck --> Resolution: not checked / unknown
  PaymentResult --> Resolution: result captured
  Resolution --> Capability: digital step or assistance volunteered
  Resolution --> Guidance: no assistance clarification needed
  Capability --> Helper: no / unsure; helper unknown
  Capability --> Guidance: yes / preference / skip
  Helper --> Guidance: helper response
  Guidance --> Guidance: correction or preference change
```

Assistance is asked only when context requires it. Known digital ability, helper availability, and preference are captured from earlier utterances and reused. An unsure response remains explicit; no unsupported choice is forced. See [Phase 4B closure report](PHASE_4B_REPORT.md) for acceptance evidence and remaining real-audio/microphone checks.

## Deterministic pathway rules

1. **Payment status:** If the user has not checked, or does not know whether they checked, offer the official e-Labharthi status page. If they report checking, ask what appeared. A forgotten result returns to safe status-check guidance.
2. **Bank/DBT:** Select for an explicitly reported bank/DBT/seeding problem, a DBT rejection, or payment shown successful but not received. Delay alone never selects this cause. Explain that Aadhaar-based DBT applies only where the pension scheme requires it.
3. **Life certificate/verification:** Select only when the user explicitly reports a life-certificate or verification issue. Explain that scheme rules must be confirmed; the Bihar e-Labharthi portal links Jeevan Pramaan and reports a nearby CSC route for incomplete life authentication.
4. **Unresolved grievance:** Select for a reported unresolved grievance or pending/failed/rejected/error payment result. The card provides an editable draft and Bihar Lok Shikayat channels; submission is always the user's action.

Overlapping clues use a fixed priority: explicit bank/DBT or successful-but-not-received → life verification → unresolved grievance/status error → status check. The chosen route describes the user's report, not an official finding. Unknown facts remain unknown. Corrections replan from current facts and preserve unrelated confirmed facts.

## Source evidence registry

All entries were reviewed on 2026-11-28. `requiredDocumentsHindi` is empty when the reviewed public source does not state a general requirement. Service-specific documents must be confirmed directly with that service.

| Source ID | Official body and jurisdiction | Guidance supported | Limits |
| --- | --- | --- | --- |
| `bihar_elabharthi_payment_status` | Bihar e-Labharthi | Payment-status page; financial year, filter type and text fields | HAQ cannot enter identifiers or fetch personal results; the public page does not provide a universal document checklist. |
| `bihar_elabharthi_home` | Bihar e-Labharthi | Links payment status, Digital Seva Connect/Jeevan Pramaan and certificate printing | Does not establish which process applies to every pension scheme. |
| `bihar_elabharthi_life_certificate` | Bihar e-Labharthi | Life service links; June 23, 2026 notice directs incomplete life-authentication cases to nearby CSC | Scheme-specific procedure and documents must be confirmed with the service provider. |
| `bihar_sspmis_scheme_list` | Bihar Social Welfare Department / SSPMIS | Listed Bihar social-security pension schemes and status/report services | User-reported scheme is not independently verified. |
| `uidai_dbt_aadhaar` | UIDAI, India; conditional on scheme rules | DBT bank seeding and NPCI status-link explanation | Does not prove DBT/seeding is required for a specific Bihar pension or cause of delay. |
| `dbt_bharat_seeding` | Government of India DBT Mission | Signed bank mandate/consent and bank/NPCI mapper steps | General DBT guide; extra documents depend on the bank. |
| `bihar_lok_shikayat` | Bihar Lok Shikayat | State-benefit delay/failure grievance; free filing and online, toll-free, and receiving-counter channels | Hearing/decision information within 60 working days is not a pension-payment guarantee; HAQ only drafts. |
| `rbi_ombudsman_2026` | RBI, India | Bank-first complaint route and RBI CMS escalation where eligible | Coverage/maintainability rules apply; not a pension-tracking service. |

The registry stores each source's agency, URL, jurisdiction, applicable schemes, supported claims, review date, caveats, document evidence, and verified contact information where available. The action card links every source used by its selected pathway.

## Fact and privacy lifecycle

Facts carry `missing`, `unconfirmed`, `confirmed`, or `explicitly_unknown` state and source provenance. Voice transcripts are reviewed before submission. Likely Aadhaar, account, OTP, and PIN strings are rejected without being echoed back. The app does not require an account or API key. Saving is off by default; delete is available. Do not add unauthorized portal automation or submit data on the user's behalf.

## SahayataSetu assistance flow (Phase 4B)

The ActionCard asks whether the user can act digitally, and conditionally asks about a trusted helper. The user can select and change among independent, helper, and official-service modes. A deterministic planner uses the already selected Phase 3 pathway: payment status → e-Labharthi; bank/DBT report → bank-first and conditional DBT checks; life-authentication report → the e-Labharthi life guidance/CSC notice; unresolved state grievance → Bihar Lok Shikayat. If independent digital action is infeasible, the plan defaults to the available helper or official-service mode. Scheme applicability is never inferred from demographics. Existing scheme names are retained and official SSPMIS spellings for Laxmi Bai Social Security and Bihar State Disability are also represented.

The offline slip contains confirmed facts, pathway guidance, preparation suggestions, official source URLs, caveats, and unknown scheme status. It excludes direct identifiers and helper contact details. Users can inspect it, read it aloud, copy, print, download, or explicitly invoke native sharing. No share occurs automatically. An optional action status is held only in component memory after consent; it is not persisted and is labeled user-reported. Facility-level address, proximity, fee, hours and availability are not verified, so the app offers the official service source as fallback and does not claim discovery or statewide center coverage.

## Simple result and progressive details

The default result shows a short case summary, one recommended step, the evidence limitation, a private-information warning, a large primary action, a read-aloud control and an explicit, user-activated voice/text control. “More help” opens three choices: full case information, the complaint draft, and documents/official help. Detail views are derived from the same `CaseState`, resolver output, source registry and assistance plan; only the panel selection is local UI state. Corrections, user-reported outcomes and unknown values continue to come from the reducer-owned facts.

The official portal guide remains inside documents/official help. Its source link still requires the user to choose the consent link. Portal actions do not automate entry or read results. Previous/next/repeat/stop remain user-controlled; during identifier entry all HAQ microphone and text capture controls are hidden, with only the official-page safety instruction shown.

## Verification and limits

`src/tests/phase3-resolution.test.ts` adds deterministic checks for parser outcomes, schemes, privacy rejection, route selection, source metadata, action-attempt extraction, and grievance safeguards. The existing Phase 1/2 and speech/UI tests remain in the suite. These tests are rule-based; they do not establish real-person recognition accuracy. Speech-service tests, real inference/proxy checks, physical microphone testing, genuine-speaker evaluation, standalone packaging, and Docker verification must be reported separately from deterministic tests.

## Phase 4A stabilization scope

The capture adapter checks secure-context, `getUserMedia`, and `MediaRecorder` availability without prompting on page load. Capture begins only after the user presses the microphone control. Device permission denial, missing device, busy device, rejected constraints, and browser security errors have separate recovery messages; over-constrained requests retry once using browser defaults. Local audio is stopped and released after capture, cancellation, and errors. The user reviews recognized speech before case facts are committed. Confirmation explains both the spoken “हाँ/नहीं” path and the visible controls; pending transcript refs update synchronously so a quick spoken confirmation cannot race the next render.

TTS cancellation advances a playback generation token, preventing a late Piper response or an old audio event from starting/stopping playback after a new utterance, microphone activation, navigation, or cancellation. Transcription timing separates decode, RMS, model inference, backend upload read, semaphore queue wait, service total, proxy multipart parsing, upstream round trip, proxy total, and browser round trip. These timings do not include the time a user spends speaking or audio playback duration. Transcript content and audio are not added to logs.

`scripts/start-local.ps1` validates dependencies, reuses only a ready Faster Whisper service, selects free ports safely, exports its chosen service URL to Next.js, writes timestamped logs without deleting prior logs, and stops only the speech process it launched. Running a browser or synthetic fixture verifies software paths; physical device acceptance must still be done manually in Chrome or Edge as described in the README.

The user reported 8/8 Phase 4A and 9/9 Phase 4B physical microphone checks passed; these are attributed as user-reported, not independently observed in this run. Phase 4.5 adds only Level A user-controlled guidance for e-Labharthi payment status. Levels B and C remain disabled because portal authorization and result-extraction permission could not be established.

## Phase 4.5 guided portal assistance

The guide appears inline in the existing SahayataSetu outcome only when the current resolution is e-Labharthi payment-status guidance. The public page is opened in a new tab only after the beneficiary clicks the consent link. HAQ offers four manual checkpoints (financial year, filter type, direct entry on the official page, review the result); the user must affirm each checkpoint. HAQ never drives the page controls. The beneficiary can stop at any point; unavailable, changed, login, CAPTCHA, or other security gates stop HAQ's guide and preserve the ordinary source-backed guidance and assistance slip.

If the beneficiary chooses to report a broad result, the reducer records only the enum category (paid, pending, failed, rejected, unknown) with `user_confirmation` provenance. This is a user-reported result; HAQ does not read the official result page. No identifier or portal content is collected. Active session and consent state are memory-only and are omitted from the consented saved-case schema; resuming a case returns portal guidance to `not_started`.

| Capability | Finding | Decision |
| --- | --- | --- |
| Official HTTPS target | `https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx` is reachable on the official Bihar e-Labharthi domain. | Exact URL allowlisted; query/hash variants rejected. |
| Visible page/form | Public page renders financial-year selection, filter-type selection and filter-text input. | Explain only these visible fields; beneficiary controls the page. |
| Exact identifier requirement | Generic filter text is shown; the specific accepted value is not identified in the rendered public form. | Unknown; HAQ gives no identifier-specific instruction. |
| Authentication/CAPTCHA | Not shown in public-page rendering before lookup; later behavior cannot be checked without submitting data. | Unknown; any such gate stops HAQ and requires user control. |
| Terms/third-party automation permission | No applicable authorization evidence was located. | Not established; no automation. |
| Published public API | No official public API or integration mechanism was located in reviewed pages/search. This is not proof none exists. | No API calls. |
| Result-reading permission | No evidence authorizing third-party access/extraction was found. | Disabled. Only user-reported broad result is stored. |

The public [payment-status page](https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx) and [official e-Labharthi portal](https://elabharthi.bihar.gov.in/) support the service identity and visible workflow. Public availability is not treated as permission to automate a personal-record lookup.

## Phase 4B geographic coverage and limits

The planner supports Bihar statewide **at the service/jurisdiction level** through the linked Bihar government portals and Lok Shikayat channel, plus India-wide UIDAI/DBT guidance when relevant. This is not a verified facility directory. No district/block CSC or bank branch address, route, nearest-center result, local hours, fee, appointment or live availability is supplied. The confirmed district remains in the existing case summary; no GPS is requested. Users should call/consult the linked official channel to confirm service and required documents before traveling.

## Phase 4B verification

`src/tests/sahayatasetu.test.ts` covers a 45-combination pathway/mode/capability matrix, privacy and slip provenance, rerouting, and safe source references. `src/tests/phase45-guided-portal.test.ts` covers consent/refusal, exact URL allowlisting, manual checkpoints, stale sessions, cancellation, failure/security gates, result validation/provenance and persistence exclusion. These deterministic tests are not field validation. Full Phase 4.5 findings are in [the report](PHASE_4_5_REPORT.md).

## Phase 5 regional and multilingual voice support

Eight separately named phrase packs (Hindi, Hinglish, Bhojpuri, Maithili, Magahi, Angika, Bajjika and English) feed one normalized deterministic interpreter and the existing pension parser, fact model and conversation reducer. Original user text remains the stored utterance. A match creates intent cues only; it does not declare the speaker's language. Conflicts and unknown meanings remain ambiguous and trigger clarification. Devanagari digits are normalized only in matching, not in the user-visible original. This is limited phrase-based text capability, not a language model or validated translation layer.

All pack phrases and v1 corpus examples are internally authored and not native-speaker reviewed. The original 40-case set remains frozen at 15/40; the same, audited cases now pass 40/40 as a diagnostic regression only. The separate v2 file has 20 cases per Hindi, Hinglish and English, scored 20/20, 20/20 and 18/20 respectively. It is internally authored synthetic text, with 0 exact/near-duplicate pairs against v1; it is not a blind or native-reviewed benchmark. Five regional packs have no v2 sample because reliable native-reviewed examples were unavailable. See [corpus README](../data/language-evaluation/v1/README.md), [v2 evaluation results](PHASE_5_INDEPENDENT_EVALUATION_RESULTS.json) and [Phase 5 report](PHASE_5_REPORT.md). Real speech metrics remain unavailable (zero human recordings); do not infer dialect ASR support from the multilingual model alone.

Speech uploads request automatic Faster Whisper language detection rather than forcing Hindi. Only `auto`, `hi` and `en` hints are accepted; unsupported dialect codes are not invented. Automatic detection and transcription quality across varieties have not been compared on controlled recordings. Existing model, CPU configuration and decoder are unchanged. TTS remains the local Hindi Piper voice/static Hindi prompts; English-only text is sent only to an installed English browser voice, otherwise presented as text. Regional pronunciations/voices are not supplied or evaluated. UI discloses that the browser recognition fallback is Hindi-biased and asks users to review the transcript.

The Phase 4.5 guide remains manual and user-controlled. During filter entry, recognized speech and typed case content are blocked; only stop, restart, repeat and back controls are accepted. No portal automation or result extraction was added.

### Phase 5 text capability matrix

| Language pack | Text phrase rules | Original audited set (N=5) | New synthetic diagnostic (N=20 where available) | Human speech |
| --- | --- | ---: | --- | --- |
| Hindi | Limited synthetic diagnostics | 5/5 post-fix diagnostic (not independent) | 20/20 (100%) | Pending; N=0 human audio |
| Hinglish | Experimental | 5/5 post-fix diagnostic (not independent) | 20/20 (100%) | Pending; N=0 human audio |
| Bhojpuri | Experimental; native review needed | 5/5 post-fix diagnostic (not independent) | Not measured | Pending; N=0 human audio |
| Maithili | Experimental; native review needed | 5/5 post-fix diagnostic (not independent) | Not measured | Pending; N=0 human audio |
| Magahi | Experimental; native review needed | 5/5 post-fix diagnostic (not independent) | Not measured | Pending; N=0 human audio |
| Angika | Experimental; native review needed | 5/5 post-fix diagnostic (not independent) | Not measured | Pending; N=0 human audio |
| Bajjika | Experimental; native review needed | 5/5 post-fix diagnostic (not independent) | Not measured | Pending; N=0 human audio |
| English | Limited text paths; full workflow unverified | 5/5 post-fix diagnostic (not independent) | 18/20 (90%) | Pending; N=0 human audio |

These scores are synthetic parser fixture results, not ASR accuracy, human comprehension or dialect quality. The original v1 score before fixes was Hindi 4/5, Hinglish 2/5, Bhojpuri 3/5, Maithili 1/5, Magahi 1/5, Angika 2/5, Bajjika 1/5, English 1/5. The Census C-16 mother-tongue tables offer administrative naming context but do not establish local phrase correctness ([Census of India C-16 catalog](https://censusindia.mha.gov.in/nada/index.php/catalog/10196)). Reviewed possible corpora are documented in the [Phase 5 report](PHASE_5_REPORT.md); none was integrated. The release Docker image uses optional browser SpeechSynthesis for spoken output when an appropriate voice is installed; Piper and prompt WAVs are excluded pending license/provenance review. No regional TTS is claimed.

## Phase 5.5 conversational layer

`src/lib/workflow/interpret.ts` converts one utterance into a typed interpretation, source spans and qualitative evidence categories. `src/lib/workflow/reducer.ts` remains the sole owner of case transitions; it applies corrections, preserves volunteered facts, asks for combined confirmation when needed and bounds in-memory turn history. `src/lib/workflow/conversation.ts` chooses the response language from explicit utterance cues, localizes the next prompt, composes deterministic acknowledgements/clarifications, answers a small grounded FAQ set and builds English guidance from confirmed facts. There is no remote model call or required local LLM. Language detection is intentionally conservative and regional speech output falls back to simple Hindi.

English rendering is partial: conversational prompt/controls and the main resolution summary are localized, while the assistance planner, portal guide, some evidence labels and the offline SahayataSetu slip remain Hindi-first. This is not a fully bilingual application. One-word answers inherit the current language preference; users can explicitly switch languages without restarting the case. Questions preserve the current workflow step.
# Phase 6 language and release readiness

The welcome screen can select Hindi or English before the first case turn. The choice is stored in the existing `CaseState.responseLanguage` field and continues through the same reducer and screens; it does not fork the case workflow. The document language is updated for accessibility tools. English source descriptions use the English source registry fields, and the assistance plan/portal guide use localized copy while preserving the same deterministic pathway and user-controlled actions.

Release evidence and open gates are maintained in [the Phase 6 report](PHASE_6_REPORT.md) and [final acceptance matrix](FINAL_ACCEPTANCE_MATRIX.md). The checked-in Compose defaults bind to loopback and its speech health check waits for model readiness. Docker execution and the clean-path production build remain pending until validated on a capable host.
