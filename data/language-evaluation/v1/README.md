# Phase 5 language evaluation corpus v1

This directory contains 240 internally authored development cues (30 per configured language pack) and 40 synthetic held-out cases (5 per pack). The held-out cases cover complaint, status, digital capability, helper availability and unrelated input. `npm run language:evaluate` regenerates `development.jsonl` and `docs/PHASE_5_EVALUATION_RESULTS.json` from the parser and the checked-in held-out file.

Every item is marked synthetic and not native-speaker reviewed. The phrases are test fixtures, not validated translations, speech-recognition references, or evidence of dialect fluency. The harness rejects exact normalized duplicates and same-language token-set Jaccard overlap >= 0.8 between development and held-out cases. The current held-out size is only five items per language; results are diagnostic, not population estimates.

No real speech recordings are included. WER, CER, semantic audio accuracy, speaker diversity, and noise-condition metrics are therefore pending for all eight varieties. Do not create or report fabricated audio scores. Add recordings only with consent, documented source/license and demographics at a privacy-safe aggregate level, verified references, and a separately held-out speaker cohort.

The pack names are product-facing coverage goals. Language classification from these phrase matches is only a cue for intent parsing, never a reliable identification of a user's language or identity. See [the Phase 5 report](../../../docs/PHASE_5_REPORT.md).
