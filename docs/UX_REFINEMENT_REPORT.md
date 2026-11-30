# UX refinement report

Date: 2026-11-29 (Asia/Kolkata)

## Result

Implemented “simple by default, detailed on request, voice-controllable throughout” on the existing result view. The three-screen workflow remains three screens; details open as in-page panels on the existing guidance card. Every panel uses the existing `CaseState`, `resolveCase`, source registry, grievance builder and SahayataSetu planner.

The result now starts with the user's problem, one recommended step, a large action, a prominent listen button, an always explicit voice/text input, a short government-record limitation and a private-information warning. “और सहायता चाहिए” opens three large choices: full information; complaint draft; documents and official help. Hindi and Hinglish commands select the same panels. An unrecognized command shows a recovery hint and does not submit or change case facts. Returning to the simple result changes only the local panel selection.

## Rollback checkpoint

The pre-change archive and checksum are documented in [`PRE_UX_ROLLBACK.md`](PRE_UX_ROLLBACK.md). The archive was made before UI changes and verified with ZIP CRC and a SHA-256 check. It includes the dirty worktree versions captured at that moment. No reset or automatic rollback was performed.

The current sanitized source candidate is `checkpoints/HAQ_Resolve_Source_Candidate.zip` (136 project files). Its ZIP CRC passed, and the archive scan found no environment-secret files, bytecode, or audio recordings. The matching SHA-256 sidecar is included next to the archive.

## Preserved capabilities and safety

- Speech recognition, transcript review/correction, deterministic questions, fact confirmation and consent-based save/resume remain wired to the reducer-owned state.
- User-reported status remains explicitly user-reported. Government record results remain unknown unless the user reports a general result; HAQ does not verify it.
- The complaint draft remains editable and retains copy/print/download controls when the grievance pathway is applicable.
- Official sources, document guidance, the assistance plan, preference changes, offline slip, read-aloud, print/copy/download/share and consent controls remain available in the requested details areas.
- The official e-Labharthi guide remains under “दस्तावेज़ और सरकारी सहायता.” The user chooses the consent link to open it; ordered steps, listen/repeat, previous/next and stop remain under user control. No form filling, CAPTCHA solving or result extraction was added.
- At the personal-identifier entry step, all HAQ microphone/text capture controls are hidden. The page tells the user to enter private information only on the official site.
- No case facts or duplicate interpretation are stored in the UI-only detail panel state.

## Verification

- `npm test -- --reporter=dot`: PASS, 13 files, 297 tests.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS, no ESLint warnings/errors. Next 15 still prints its existing `next lint` deprecation notice.
- `git diff --check`: PASS (Git reports its normal LF/CRLF normalization notices separately).
- A browser text journey reached the simplified result, menu, full information, official sources and the existing portal's first and second steps. The “और मदद” text command opened the same details as touch. An earlier capture showed the dense pre-change result; after captures showed the simple result and choice menu. Those screenshots were captured inline in the browser review; the CUA screenshot surface did not create separate PNG files.
- After rebuilding the production candidate, the live browser journey was repeated. At 360px and 390px viewport widths, document widths were 345px and 375px respectively (no horizontal overflow). The portal's visible “पिछला कदम” control returned from step 2 to step 1 and retained the reported district fact. At identifier-entry step 3, HAQ's mic and text inputs were absent and the safety notice was visible. The simple result screen was captured inline after the rebuild.
- Production Docker image build and container startup passed with the documented isolated ports 3001/8001. The earlier default-port attempt collided with the original 8000 service; it was rerun with `HAQ_WEB_PORT=3001` and `HAQ_SPEECH_PORT=8001`, leaving the original Phase 6 instance untouched.
- Physical microphone/audio acceptance was NOT TESTED. This in-app browser reported that microphone voice input is unavailable and no microphone permission or real audio was used. Text fallback and its command routing were tested.

## Visual comparison

| Before | After |
| --- | --- |
| Facts, multiple steps, documents, warnings, sources, SahayataSetu, slip and consent controls appeared together in one long result. | One recommended action and explicit safety information appear first; full details and existing tools open only when requested. |
| Official portal guide was far down the long card. | “सरकारी पृष्ठ पर मदद लें” opens the official-help panel, where the existing consent link and step guide remain available. |
| Voice help was not discoverable on the result card. | The result has a visible, user-activated mic/text control and printed example commands; no microphone starts automatically. |

## UX-sprint file list

Application, tests and documentation changed in this UX refinement:

- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/PRE_UX_ROLLBACK.md`
- `docs/UX_REFINEMENT_REPORT.md`
- `src/app/page.tsx`
- `src/components/ActionCard.tsx`
- `src/components/PortalGuide.tsx`
- `src/components/SahayataSetu.tsx`
- `src/components/VoiceControls.tsx`
- `src/lib/workflow/detailCommands.ts`
- `src/lib/workflow/reducer.ts`
- `src/lib/workflow/types.ts`
- `src/tests/detailCommands.test.ts`
- `src/tests/phase45-guided-portal.test.tsx`
- `src/tests/speech-and-ui.test.tsx`
- `checkpoints/pre-ux-rollback-2026-11-29.zip`
- `checkpoints/pre-ux-rollback-2026-11-29.zip.sha256`

Other dirty Phase 1–6 work from before this mission was preserved, not removed or re-authored by this UX list.

## Remaining limits

No physical-microphone test or human comprehension study was performed. Browser voice input and spoken Hindi output still depend on the target device/browser. The result remains guidance only; users complete official-site steps themselves and report only non-sensitive outcomes.
