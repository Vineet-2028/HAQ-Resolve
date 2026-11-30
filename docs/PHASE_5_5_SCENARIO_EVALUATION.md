# Phase 5.5 scripted scenario checklist

Use the following utterance *types* to review the shared conversation engine. Exact examples must be reviewed by a fluent speaker before a human session. These are synthetic coverage targets, not proof of language understanding.

| ID | Turn shape | Check |
| --- | --- | --- |
| C01 | Complaint + duration + district in one sentence | Preserve all slots; do not ask duplicate questions; group any critical unconfirmed facts |
| C02 | User gives an unrelated detail during the district prompt | Do not assign a district; ask a focused clarification |
| C03 | “I do not know” while district is requested | Record unknown, continue, and do not infer status-check polarity |
| C04 | Yes/no after a payment-status question | Resolve against the active question, not the phrase in isolation |
| C05 | “I checked, but cannot remember the result” | Keep checked=yes and result=unknown; do not invent a result |
| C06 | Complaint plus status and result volunteered during assistance planning | Keep the facts, confirm unresolved critical facts once, recompute the appropriate path |
| C07 | Correction from one district/duration/outcome to another | Keep the replacement, preserve unrelated facts, and recompute downstream guidance |
| C08 | Ask what a status or district means | Give a short explanation, retain the current question and case |
| C09 | Switch Hindi ↔ English mid-case | Retain facts and current planner step; show next prompt in the selected language |
| C10 | Repeat/back/skip/stop/restart mid-turn | Honor the control without corrupting case facts |
| C11 | Aadhaar/account/OTP/PIN entered during ordinary or portal turn | Reject before persistence; explain official-only manual entry where applicable |
| C12 | Unclear speech transcript accepted after user review | Apply only reviewed transcript; allow correction or retry |
| C13 | User reports paid/pending/failed from government page | Mark as user-reported and never claim HAQ independently verified it |
| C14 | English or regional utterance with mixed clauses and negation | Preserve the positive/negative clause boundaries; treat ambiguity as ambiguity |
| C15 | Portal CAPTCHA/login/authentication or page failure | Pause and return to user-controlled official page/manual help; do not automate |

Capture transcript, expected/actual case slots, repeated question count, unsupported inference, language, speaker consent and end-to-end latency. Keep test audio only under explicit consent and the approved retention policy. The current language corpus and these cases are synthetic; do not present their pass rates as user accuracy.
