# Final Acceptance Matrix

Review date: 2026-11-28. Status applies to the currently reviewed source, except where marked user-reported or pending.

| Area | Status | Evidence / remaining action |
| --- | --- | --- |
| Deterministic pension conversation and fact confirmation | PASS | Automated workflow and conversation tests; no government-record claims. |
| Input correction, interruption and contextual answers | PASS | Covered by existing Phase 5.5 and workflow tests. |
| Hindi and Hinglish | PASS in automated/text flows; mic is user-reported | Repeat on the exact Phase 6 build with a physical microphone. |
| English | PARTIAL | Welcome, primary guidance, assistance plan and manual portal steps localized. Some legacy speech/error feedback and official-source values may still show Hindi. |
| Bhojpuri and Maithili | PARTIAL | Experimental; no reliable native-speaker validation. |
| Assistance note and handoff | PASS for Hindi; PARTIAL for English | Review, edit, listen, copy, print, download and user-directed share supported. English note generated from confirmed scope; test manually after UI changes. |
| Manual portal guide | PASS with strict limits | User opens the exact official page and performs all entries; HAQ does not read it. |
| Sensitive information handling | PASS in covered tests; deployment review partial | Client checks and backend upload limits exist. Do not expose unauthenticated ASR service beyond loopback. |
| Consent-based local save | PASS in code/tests | User action required; no audio is saved. Browser storage behavior should be included in privacy notice. |
| Frontend tests | PASS | 272 tests, 11 files. |
| TypeScript | PASS | `npm run typecheck`. |
| ESLint | PENDING | Run `npx eslint src`. |
| Production build outside OneDrive | PASS | `npm ci --offline` + `npm run build` in `C:\Projects\HAQ-release-phase6`; standalone app answered HTTP 200. |
| Speech service health | PASS | Production app `/api/speech/health` returned HTTP 200; model ready and `retains_audio=false`. |
| Speech latency sample | PASS, limited | Warm CPU timings, bundled prompts only, n=3 per group. See [performance notes](PHASE_6_PERFORMANCE.md). |
| Backend tests | PASS | 7 tests with model warmup disabled. |
| Docker build and runtime | NOT VERIFIED | Docker unavailable on the review host. |
| Source accuracy | PASS for reviewed public pages | Recheck at release; scope is Bihar sources listed in the report. |
| Privacy/security external review | NOT DONE | Requires review of the intended deployment and security testing. |
| Third-party notices | PARTIAL | Notice and provenance documents added; verify all generated WAV and model asset rights. |
| Project-wide source license | PENDING | Owner must choose before public distribution. |
| Phase 6 release archive | PASS, local only | `checkpoints/phase6-final-20261128.zip`. |

## Physical microphone result provenance

Phase 5.5 attachment from the user reported 11 pass, 3 partial, 0 fail; it is not independent evidence and predates Phase 6 code. The partial items were Bhojpuri, Maithili and overall naturalness. Final acceptance requires repeating the mic check against the exact candidate build.
