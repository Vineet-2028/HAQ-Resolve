# Phase 5 microphone and language acceptance

This is a field-test guide, not a claim that the prompts are valid regional translations. The tester should speak naturally in the language they fluently use. Do not collect Aadhaar, beneficiary IDs, bank details, passwords or OTPs. Obtain explicit permission before recording; provide a delete option and do not commit audio to Git.

## One speaker session

1. Run `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1`, open the exact localhost URL, allow the requested microphone permission, and verify the app says it is listening after pressing the mic button.
2. In the speaker’s natural language, ask for help with an old-age/social-security pension that has not arrived for about three months. Include Bhagalpur only for a synthetic test persona; do not use an actual beneficiary’s district or identifying story.
3. Check that the screen shows the spoken text for review. Confirm it only if the complaint, district and duration are right; otherwise correct/reject and repeat.
4. Answer that payment status has not been checked. Confirm the app keeps this separate from the payment-not-received complaint.
5. Say that online phone use is difficult and that no trusted person is available. Confirm the app asks the expected short follow-up, then offers the official/manual route without guessing payment or bank facts.
6. Correct the duration from three months to four months. Confirm only the duration changes and that the correction is shown for confirmation.
7. Say the result is unknown or that you want to stop. Confirm uncertainty does not become “paid,” the selected facts remain visible, and stop returns safely.
8. Record whether each expected element appeared, transcript text, ASR latency, language hint/detected language if exposed, errors, confirmation/clarification, and completed steps. Score each critical fact and each negation separately.

Ask each speaker to produce the following meaning in their own natural language; do not ask them to imitate a written dialect prompt.

| Target | Natural-language task |
| --- | --- |
| Hindi | Run the session in Hindi. |
| Hinglish | Run the session in the speaker’s usual Hindi-English code-switching. |
| Bhojpuri | A fluent Bhojpuri speaker creates and checks the natural wording, then runs the session. |
| Maithili | A fluent Maithili speaker creates and checks the natural wording, then runs the session. |
| Magahi | A fluent Magahi speaker creates and checks the natural wording, then runs the session. |
| Angika | A fluent Angika speaker creates and checks the natural wording, then runs the session. |
| Bajjika | A fluent Bajjika speaker creates and checks the natural wording, then runs the session. |
| English | Run the session in English and verify that the response is understandable text or a genuine English system voice. |

Repeat with at least three fluent speakers per language before reporting language-level results. Keep speakers disjoint between development and evaluation. Report failed/empty audio and misrecognized negation; do not exclude them. Preserve transcripts with consent or retain only aggregate results if consent does not cover text storage.

## Controlled ASR comparison

For each consenting recording, run the same file first with `language_hint=auto` and then with `language_hint=hi` (or `en` for English), after equivalent model warm-up. Do not compare different takes. Record transcript, detected language, duration, total and inference latency, silence/invalid status, human-checked WER/CER, task intent, district/duration/status/helper slots, critical negation inversions, clarification, false acceptance and completed conversation. The current UI default is `auto`; this guide does not authorize a default change without evidence.

## Result sheet fields

| Session ID | Language | Speaker group | Mic permission/capture | Transcript review | Intent | District/duration slots | Critical negation | Clarification | Conversation completed | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  | Pending | Pending | Pending | Pending | Pending | Pending | Pending |  |

The current sample count is N=0 genuine speaker recordings. The target table is an instruction for future acceptance, not evidence already collected.
