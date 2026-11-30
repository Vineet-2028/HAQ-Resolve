# HAQ Resolve — Phase 5.5 report

**Date:** 2026-11-28
**Status:** deterministic conversational improvements implemented; full acceptance is still limited to synthetic tests and the running local service.
**Recommendation:** keep the application experimental. Native-language and physical microphone acceptance remain required before public voice or regional-quality claims.

## What changed

The interaction layer now keeps one case and one planner/reducer while adapting its response language, prompt wording, acknowledgement and clarification. A compact deterministic interpretation record carries the parser's intent, qualitative evidence class and source spans. The reducer retains volunteered facts, combines critical confirmations, preserves corrections, and limits in-session history to 12 snapshots. Asking a supported FAQ does not clear the current question. Explicitly unknown district answers move forward safely. A regression was also fixed where “पता नहीं” at the district question could be misread by the multi-fact parser as a positive payment-status answer.

English prompt text, question controls and main resolution guidance are available. Confirmed facts are distinguished from unknown facts; English grievance drafts contain only confirmed details. Hindi and Hinglish remain the primary tested interfaces. Bhojpuri/Maithili/other regional language detection and parser cues remain experimental; spoken responses fall back to simple Hindi. SahayataSetu, portal guidance, some labels/source evidence and the editable assistance slip remain Hindi-first, so this is not a complete English UI.

No language model was added. No Ollama/llama-cli executable was found in the environment, and a remote model/API would be unnecessary for this bounded workflow. The rule-based parser, planner and response composer work offline with the existing app.

## Scenario coverage

| Scenario | Expected behavior | Implementation / evidence |
| --- | --- | --- |
| User describes multiple details at once | Keep captured facts and confirm critical unconfirmed facts together | Existing multi-fact extraction and reducer batch confirmation; Phase 2 tests |
| User volunteers an earlier bank check or status while asked another question | Keep it without repeating that question | Context-aware fact capture and planner; conversation workflow tests |
| User says they do not know their district | Mark explicitly unknown and ask the next necessary question | Reducer and updated workflow regression |
| User answers “yes/no” to the current question | Interpret in the current workflow context | Shared step-aware reducer, intent parser regressions |
| User asks why district/payment status is needed | Give a short grounded explanation and resume the same question | `answerBeneficiaryQuestion`; Phase 5.5 unit coverage |
| User changes a fact | Apply correction and recompute the path while retaining unrelated confirmed facts | Existing correction engine plus assistance-path regression |
| User interrupts, repeats, goes back, stops or restarts | Honor the control in the same conversation | Existing deterministic control scenarios |
| User switches to English | Keep case state and localize the next prompt/controls/main guidance | Language preference and screen localization |
| User reports a portal result | Label it user-reported; do not claim record verification | Existing Phase 3/4.5 privacy and provenance checks |
| User shares an identifier or credential | Reject it before it enters case state | Existing sensitive-input guard and portal filter-entry lockout |

Scenarios are internally authored test examples, not field observations or native-speaker validation. No confidence score is exposed to users. Rules keep qualitative support/conflict/unsupported/control/correction categories for internal interpretation only.

## Evidence and limitations

- New Phase 5.5 conversation tests: **3/3 passed**; targeted workflow regression tests: **5/5 passed** after the unknown-district fix.
- TypeScript check passed after the language-aware UI and conversation changes.
- Full frontend suite: **272/272 passed** across 11 test files. Targeted Phase 2/4B/5.5 conversation tests: **72/72 passed** before the final two reducer checks; final Phase 5.5 tests are **5/5 passed**. Speech-service backend tests: **7/7 passed** (one upstream deprecation warning).
- Existing language diagnostics remain synthetic: v1 regression 40/40 and v2 58/60 (Hindi 20/20, Hinglish 20/20, English 18/20). These are authored parser diagnostics, not accuracy or language-quality scores. No new native-reviewed speech corpus was available.
- The local web app responded HTTP 200 at `http://localhost:3001/`. The local speech service reported model `ready`, Faster Whisper loaded, Piper available and `retains_audio=false`. This verifies readiness only; a physical microphone was not exercised in this turn. TypeScript and ESLint passed. An earlier production build completed with the core Phase 5.5 implementation. The final source also compiled and generated static pages, but trace collection hit Windows/OneDrive EPERM/EBUSY locks; final production trace completion is not verified. `git diff --check` passed.
- English TTS still depends on an installed system English voice; the bundled voice is Hindi. Regional TTS/ASR quality, mic permission handling on a real device, human semantic accuracy, critical-slot rates and real end-to-end conversational latency are not measured here.
- No browser automation or government portal was used in this closure; local HTTP readiness was checked directly.

## Next acceptance gate

Run the written scenarios with consented speakers in Hindi/Hinglish/English and native speakers for each regional variety. Include real microphone permission, “बोलिए” prompt, capture, recognized transcript review, correction, multi-fact confirmation, interruption and end-to-end follow-up. Record transcript and timing only with consent. Do not promote regional fluency until independent native review and speaker-separated evaluation support it. Keep government portal assistance manual and user-controlled.
