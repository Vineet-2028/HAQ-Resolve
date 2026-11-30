# HAQ Resolve — Phase 5 final closure

**Date:** 2026-11-28
**Recommendation:** **NO-GO for public multilingual voice or regional fluency claims.** Keep the supported-language phrase rules experimental/limited until native review and speaker-separated testing are complete. The existing unified pension conversation and manual portal assistance remain usable.

## Architecture and semantic changes

Regional phrase packs still feed one deterministic parser, planner, reducer, case state and microphone path. No language selector, assistant fork, external action, or government portal automation was added. The parser composes subject, payment event, duration, status polarity, digital ability and helper availability cues; the original utterance and fact provenance remain attached to case facts. Negation is preserved during normalization. Helper polarity is evaluated only in helper-bearing clauses, so a separate negative pension clause does not erase a willing helper. Conflicting answers remain ambiguous.

The eight existing phrase packs remain available. Each cue stays marked internally authored and unreviewed. Regional number words, aliases and spellings remain candidates, not verified translations. There is no native review evidence for any pack in this repository.

## Frozen Phase 5 baseline and failure audit

The original 40-case file is preserved byte-for-byte at `data/language-evaluation/v1/heldout.jsonl` (SHA-256 `84EA58C786579AE3C34201CA6892E56947D23ABC04D478743A78A4DCA6719F55`). Its original baseline is **15/40 (37.5%)** in [`baseline-results.json`](../data/language-evaluation/v1/baseline-results.json). All 25 failed cases are recorded individually in [`PHASE_5_BASELINE_FAILURE_AUDIT.json`](PHASE_5_BASELINE_FAILURE_AUDIT.json): original text, language/task, standalone context, expected and actual interpretation, affected semantics, negation, root-cause category and a general correction. Every row and expected label is synthetic and unreviewed; one questionable expectation is explicitly flagged for manual review.

The principal observed causes were status-action/negation scope (4 cases), capability vocabulary (4), helper entity/availability scope and syntax (5), number/unit plus negated-event coverage (4), false-positive unrelated interpretation (1), with the remaining cases spread across transliteration, regional lexicon, and composition. These are diagnostic categories, not independently adjudicated linguistic findings.

After the semantic corrections, the same 40 cases score **40/40**. This is a tuned regression result on the inspected set, not held-out generalization accuracy. It must not replace or overwrite the frozen 15/40 baseline. The score only shows that the audited examples now pass the deterministic parser’s limited target checks.

## Separate synthetic diagnostic set

A separately authored and frozen set contains 20 Hindi, 20 Hinglish and 20 English text cases, covering complaint, status, digital ability, helper availability, payment outcome, conversation control, correction and unrelated input. The v2 file has SHA-256 `aa1953373a65ec7747e5443e55edb3d8ee19d22fc0a68f2dcbd0dc8b12b37462`, zero exact/near-duplicate pairs against v1 and zero within-v2 pairs at same-language token-set Jaccard >=0.8. Results are in [`PHASE_5_INDEPENDENT_EVALUATION_RESULTS.json`](PHASE_5_INDEPENDENT_EVALUATION_RESULTS.json); reproduce using `npm run language:evaluate:independent`.

| Language | Correct / N | Parser result | Interpretation |
| --- | ---: | ---: | --- |
| Hindi | 20/20 | 100% | synthetic diagnostic only |
| Hinglish | 20/20 | 100% | experimental; synthetic diagnostic only |
| English | 18/20 | 90% | partial text paths only; complete English workflow not verified |
| Bhojpuri | 0 new cases | Not measured | insufficient native-reviewed examples |
| Maithili | 0 new cases | Not measured | insufficient native-reviewed examples |
| Magahi | 0 new cases | Not measured | insufficient native-reviewed examples |
| Angika | 0 new cases | Not measured | insufficient native-reviewed examples |
| Bajjika | 0 new cases | Not measured | insufficient native-reviewed examples |

All 60 v2 items are internal synthetic examples and not native-speaker reviewed. This is a parser diagnostic split from the same authoring effort, not a blind benchmark, native-language evaluation, field study or speech test. It was not used to claim the 90% target has been met in production. No v2 regional-dialect set was fabricated to fill a table. A wording draft that said a payment took four months was changed to an `unknown` complaint label before the final frozen measurement because that standalone sentence did not establish an ongoing delay. Its final label and language still need human review.

## Language and speech support matrix

| Language | Text support | ASR | TTS |
| --- | --- | --- | --- |
| Hindi | Limited domain rules; synthetic regression only | Configurable Hindi hint; synthetic Piper smoke only; physical mic pending | Bundled Hindi Piper/static prompts |
| Hinglish | Experimental, mixed-script cases weak | Unmeasured | Hindi fallback; no Hinglish voice claim |
| Bhojpuri | Experimental authored cues, not validated | Unverified; automatic detection not benchmarked | Hindi fallback only |
| Maithili | Experimental authored cues, not validated | Unverified | Hindi fallback only |
| Magahi | Experimental authored cues, not validated | Unverified | Hindi fallback only |
| Angika | Experimental authored cues, not validated | Unverified | Hindi fallback only |
| Bajjika | Experimental authored cues, not validated | Unverified | Hindi fallback only |
| English | Partial text interpretation; full workflow not verified | `en` hint accepted; accuracy unmeasured | Installed English browser voice if present; otherwise visible text |

No language has native-speaker-verified quality in this project. No public regional fluency claim is supported. Critical-slot accuracy, WER/CER, human semantic accuracy, clarification and false-accept rates, speaker coverage, and conversation completion on human speech are pending (human audio N=0). Targeted deterministic tests show the coded negation regressions pass; they are not a zero-error claim for new utterances or audio.

## ASR and TTS

Faster Whisper accepts only `auto`, `hi` and `en`; the default is `auto`. Regional ISO codes are not fabricated and no second large model was introduced. The ASR comparison on a single existing `complaint.wav` is a synthetic-audio smoke comparison only; it has no independent transcript ground-truth set and cannot establish an accuracy winner. See the final smoke details below after verification. Until consented comparable human samples exist, Hindi compatibility remains configurable, and auto-vs-Hindi quality selection is **pending**.

Hindi Piper (`hi_IN-rohan-medium`) remains the bundled speech voice. English text is not sent to the Hindi voice; it uses a system English browser voice only if one is available, otherwise remains text. That routing behavior does not prove all prompts or a complete conversation are English-ready. The existing speech-model document records the voice-card and IIT Madras IndicTTS notice/terms; redistribution must retain the notice and receive a separate license review.

### Dataset/resource review

The AI4Bharat [SRUTI repository](https://github.com/AI4Bharat/Sruti) describes Bhojpuri rural women’s speech with community engagement and informed consent; its Hugging Face card lists Bhojpuri/Hindi and CC BY-SA 4.0 ([dataset card](https://huggingface.co/datasets/ai4bharat/Rural_Women_Bhojpuri)). It samples UP districts, not Bihar varieties; its dataset includes sensitive domains. It was not downloaded or used. Its share-alike, privacy, consent scope and task fit need review before adoption. AI4Bharat [IndicVoices-R](https://github.com/AI4Bharat/IndicVoices-R) reports a 22-official-language speech corpus, and its repository [license](https://github.com/AI4Bharat/IndicVoices-R/blob/master/LICENSE.md) is CC BY 4.0. This is a candidate for language-specific availability/provenance review, not evidence that a particular Bihar regional variety or pension domain is represented. No corpus has been integrated.

## Phase 4.5 visual acceptance

The live app was exercised in Chrome at localhost using only synthetic facts: a Hindi typed complaint was recognized as pension delay for three months in Bhagalpur; the no-status, cannot-self-serve and no-helper answers reached the payment-status guidance card. The inline guide showed its explicit “open government page” consent, ordered first manual step, and stop control. The official HTTPS e-Labharthi payment-status page opened and visually displayed financial-year selection, filter-type selection and filter-text input. No identifier was typed, and Search/Reset were not activated. Stopping the guide returned to HAQ with confirmed facts retained and a visible stopped message.

The separate sensitive-filter-entry screen was **not** advanced to during this visual visit, so its microphone/text lockout and broad result input were not independently witnessed in the browser. Those safeguards remain covered by the Phase 4.5 automated tests, including ordered checkpoints, no sensitive entry, cancellation, broad user-reported outcomes and fact preservation. No government form was submitted and no portal result was read or extracted.

## Human microphone acceptance and reproducible instructions

There are **zero independently performed human microphone journeys in this closure**. The local app and speech service are running, but a physical microphone, permission prompt, spoken transcript, review/confirmation, and recognized response were not demonstrated in this acceptance session. Prior user-reported Phase 4A/4B tests remain attributed as user reports only. Use [`PHASE_5_MANUAL_ACCEPTANCE.md`](PHASE_5_MANUAL_ACCEPTANCE.md) with fluent speakers before closing this gate. It includes a scenario for all eight language targets without inventing unreviewed regional translations.

For a repeatable non-silent software smoke, submit `public/audio/prompts/complaint.wav` to `/v1/transcribe` first with `language_hint=auto`, then with `language_hint=hi`, using the same warmed local service. Record the exact response, transcript, latency and `is_silence`. This bundled Piper prompt is synthetic speech, not a human speaker; without a verified reference transcript these runs do not yield WER/CER or semantic-accuracy scores. Empty/silent audio does not count as a speech acceptance pass.

## Verification and gate status

- Frozen 40-case regression: **40/40**, explicitly tuned diagnostic data.
- Independent synthetic v2: **58/60 overall** (Hindi 20/20, Hinglish 20/20, English 18/20; 0 exact/near-duplicate pairs). The report preserves every miss.
- Native-reviewed language examples: **0**. Genuine human speech: **0**.
- Portal visual: official page and manual interaction verified; no private data or search submitted. The sensitive-entry lockout was automated-test verified, not visually reached.
- Frontend tests: **267/267 passed** (10 files); speech-service tests: **7/7 passed**. TypeScript typecheck, ESLint (`src` and `scripts`), `git diff --check`, and production build passed. The successful build used `HAQ_NEXT_DIST_DIR=.next-closure` and `HAQ_NEXT_STANDALONE=false` because the default `.next` output under OneDrive failed with a Windows `EPERM`.
- Non-silent synthetic Piper prompt smoke: auto hint returned HTTP 200, detected Hindi, 6.734s audio, `is_silence=false`, 7.15s latency. Forced `hi` returned HTTP 200 and Hindi, `is_silence=false`, 4.82s latency. Both produced the same transcript, with a minor recognition/spelling error and duplicated phrase tail. This is a service-path smoke only, not an accuracy comparison; no human reference recording was tested.
- Web app HTTP 200 at `http://localhost:3001/`; Faster Whisper health at `http://127.0.0.1:8000/health` reported `ready`, Piper available and `retains_audio=false`.
- Checkpoint archive: [`phase5-final-closure-20261128.zip`](../checkpoints/phase5-final-closure-20261128.zip).

## Phase 6 recommendation

Proceed with Phase 6 only for product integration/usability work behind **Experimental** language labels. Do not promote regional text or any regional ASR/TTS. Make native-speaker review, fixed consented prompts, speaker-separated evaluation, critical-slot and negation scoring, and physical Chrome/Edge mic journeys exit criteria before an accuracy/fluency claim. Preserve the single assistant and manual-only portal boundary.
