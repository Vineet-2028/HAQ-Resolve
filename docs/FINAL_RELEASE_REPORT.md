# HAQ Resolve - final quality and release report

Date: 2026-11-29 (IST). This report separates current automated evidence, user-reported acceptance, and items not tested.

## Repository and release artifacts

- Workspace: `C:\Users\vinee\OneDrive\Desktop\HAQ`.
- Branch: `codex/haq-final-quality-release`; base commit `2bf99ec`; one-commit history; no Git remote. Worktree remains dirty to preserve all pre-existing Phase 1-6 work plus this sprint.
- The current Git history tracks a Python virtual environment and is not suitable to publish as-is. A sanitized source-only candidate archive is generated at `checkpoints/HAQ_Resolve_Source_Candidate.zip`; its `.sha256` sidecar is the integrity reference. The candidate excludes Git history, dependencies, caches, generated builds, logs, private env files, and WAV/media files whose provenance is unresolved. It is not published.
- No project-wide LICENSE is present. The source candidate is not ready for public redistribution until the owner selects and approves a license and verifies full third-party/model terms.
- The previous `C:\Projects\HAQ-release-phase6` folder is a matching runtime copy without Git, not the authoritative source. A generated `next-env.d.ts` differs between those copies.

## Exact verification results

| Check | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; no ESLint warnings/errors. Next 15 emits a `next lint` deprecation notice. |
| `npm test -- --reporter=dot` | PASS; 12 test files, 276 tests |
| Speech service `.venv\Scripts\python.exe -m pytest -q` | PASS; 7 tests, 1 Starlette/AnyIO deprecation warning |
| `npm run language:evaluate` | PASS; 40/40 synthetic text cases; 0 audio recordings |
| `npm run language:evaluate:independent` | PASS; 60/60 internally authored synthetic text cases; 0 errors after the two fixes |
| `docker compose config --quiet` | PASS, default and smoke-port configuration |
| `docker compose ... up --build -d` | PASS; both images built and containers healthy |
| Candidate web / speech health / web health proxy | PASS; HTTP 200 on `127.0.0.1:3001`, `:8001/health`, and `/api/speech/health` |
| Speech model | PASS; `model_status=ready`, `model_loaded=true`, no paid API key |
| Piper TTS endpoint | LIMITED; expected 501 because Piper/model are not shipped. Browser voice fallback is device-dependent. |
| Local `npm run build` in OneDrive | FAIL; Next trace/build folder creation returns Windows `EPERM`, including a separate output directory. Docker's clean production builder runs `next build` successfully. |
| Physical microphone / audible Hindi on target phone | NOT TESTED in this sprint |

Vitest prints jsdom `HTMLMediaElement.play/pause not implemented` messages during one fallback UI test; all assertions pass. This is a jsdom media limitation, not a browser playback result.

## Defects fixed

1. **ASR readiness got stuck in fallback.** The browser checked health only at mount, so speech service readiness after a model download was never noticed. The UI now polls every five seconds, waits until an active browser capture ends, then switches to the ready local ASR service. The speech UI state can recover from `unsupported` when readiness changes. The local launcher now starts the text-capable frontend as soon as the speech API responds instead of blocking up to four minutes for model weights. A regression test simulates `loading` followed by `ready` and confirms the mode switch without reload.
2. **Two English intent misses.** The parser now recognizes a checked previous installment status and absence of a helper expressed with a relative clause. Targeted regressions and the 60-case synthetic suite pass.
3. **Startup blocked by old ports.** Existing Phase 6 containers own 3000/8000. The candidate runs safely on 3001/8001; old containers were not stopped or changed.
4. **Release context and asset licensing.** `.dockerignore` excludes build/cache directories and the release Docker/source candidate excludes six WAV files without provenance plus Piper, which was unconfigured and has GPL-3.0-or-later terms. Visible text and optional browser SpeechSynthesis are retained.
5. **Outdated RBI endpoint.** Corrected the source link to the current official RBI FAQ and updated the review date; source registry tests now assert the verified URL/date.

See [`FINAL_DEFECT_REGISTER.md`](FINAL_DEFECT_REGISTER.md) for reproductions and limits.

## Release gates

| Gate | Result | Evidence / limit |
| --- | --- | --- |
| G1 Production build and core tests | PASS | Docker production build; 276 frontend tests; 7 backend tests |
| G2 Docker starts from current source | PASS | Candidate is healthy on 3001/8001; original Phase 6 instance remains on 3000/8000 |
| G3 Genuine supported-browser voice interaction | NOT TESTED | No microphone permission/device test. This in-app browser has no Hindi SpeechSynthesis voice; app showed a text message instead of fake playback. |
| G4 Critical facts ask/retain uncertainty | PASS (automated scope) | Parser regressions, workflow tests, and synthetic case preserved “status unknown”; no human speech test |
| G5 ActionPaths checked or marked limited | PASS (limited) | General official guidance only; matrix explicitly avoids scheme-specific eligibility/requirements claims |
| G6 SahayataSetu reaches action/handoff | PASS (synthetic browser flow) | No-helper case reached official e-Labharthi self-service path, with user-controlled link and no record claim |
| G7 Claims match evidence | PASS | README labels regional cues experimental and synthetic scores as text-only diagnostics |
| G8 Privacy and licensing release checks | BLOCKED for public release | Defensive privacy review done; project license absent and asset/model terms need owner review |
| G9 README, pitch, demo agree | PASS | Docs use the same scope, evidence, limitations, and manual flow |
| G10 Submission artifacts ready for external release | BLOCKED | Artifacts prepared; owner license decision, account-specific rubric check, human audio/device acceptance, and manual submission remain |

**Verdict: NO-GO for public source redistribution or unsupervised production. Conditional GO for a supervised local prototype demo using text or a confirmed supported browser voice.** This is a readiness statement, not a prediction of hackathon results.

## P0 and P1 status

| Work area | Status |
| --- | --- |
| Startup/text fallback while model loads | PASS; Compose and Windows launcher no longer block the app on model readiness |
| Fact safety and parser regression | PASS for automated cases; human speech generalization remains open |
| Docker production images and health | PASS; model ready, no credential required; TTS 501 disclosed |
| Privacy review | PASS as code/configuration review; not a penetration test |
| Licensing | BLOCKED for public distribution; source media omitted from release artifacts |
| Regional language evidence | 40/40 tuned and 60/60 independent synthetic text diagnostics only; native speech review NOT TESTED |
| Mobile/accessibility | Partial browser review at 360x800: no horizontal overflow, tap targets at least 44 px, visible keyboard skip link/focus. Screen-reader and physical-device review NOT TESTED |
| Human speech evaluation (P1-A) | NOT TESTED; protocol prepared |
| Unfamiliar-user study (P1-B) | NOT TESTED; 3-5 user protocol prepared |
| Performance (P1-C) | Model reached ready during this Docker run; no real-speaker p50/p95 or end-to-end human task time is claimed |
| Failure recovery (P1-D) | Unit coverage exists for permission, aborted/stale work, unsupported browser, and TTS cancellation; full live outage matrix NOT TESTED |
| Guidance quality (P1-E) | Synthetic case and text card reviewed; native-speaker and elderly-user review NOT TESTED |
| Automated release smoke (P1-F) | PASS for current Docker health and browser text journey; no automated physical audio test |

## Language and source coverage

Hindi is the primary guided text journey. Hinglish and English text handling are limited. Bhojpuri, Maithili, Magahi, Angika, and Bajjika phrase cues are experimental and unreviewed; no native-speaker-reviewed speech samples exist. Never read synthetic text scores as speech accuracy.

The source registry links SSPMIS, e-Labharthi, UIDAI/DBT, Bihar Lok Shikayat, and RBI pages. The six SSPMIS names are used as labels; scheme-specific rule advice remains explicitly limited. The e-Labharthi payment form and Lok Shikayat scope/timeline caveat are documented in [`SCHEME_ACTIONPATH_MATRIX.md`](SCHEME_ACTIONPATH_MATRIX.md). Government pages can change; users should confirm on the official page.

## Browser and run state

The current candidate is running at **http://127.0.0.1:3001**. The original Phase 6 app remains at `http://127.0.0.1:3000`. On a 360x800 viewport, the candidate had 345 px document width and no horizontal overflow. A synthetic Hindi text case reached the e-Labharthi guidance card, retained the unknown status as unknown, and displayed user-controlled next steps. Keyboard Tab reached the skip-to-content link. No browser microphone permission was granted; no actual speech was sent.

The six-image speech fallback experience differs by device. This browser had no Hindi speech voice, and the UI correctly displayed a readable text message instead of claiming playback. Use a browser/device with a Hindi voice or present the demo as text-first.

## Remaining owner and human tasks

1. Select/approve the project license and review the complete dependency/model SBOM.
2. Run a consenting physical Android/Chrome or Edge mic test, including permission denial, Hindi capture, transcript review/correction, audible response, and retry after ASR becomes ready.
3. Complete the speech and usability protocols with synthetic scenarios and adult volunteers; publish no participant data without consent.
4. Recheck logged-in hackathon submission rules, obtain owner signoff, then manually submit/publish if desired. No remote publication was made by this sprint.

## Useful artifacts

- [`README.md`](../README.md)
- [`DOCKER_RELEASE_ACCEPTANCE.md`](DOCKER_RELEASE_ACCEPTANCE.md)
- [`SCHEME_ACTIONPATH_MATRIX.md`](SCHEME_ACTIONPATH_MATRIX.md)
- [`PRIVACY_SECURITY_AUDIT.md`](PRIVACY_SECURITY_AUDIT.md)
- [`ASSET_LICENSE_AUDIT.md`](ASSET_LICENSE_AUDIT.md)
- [`HUMAN_SPEECH_TEST_PROTOCOL.md`](HUMAN_SPEECH_TEST_PROTOCOL.md)
- [`USABILITY_TEST_PROTOCOL.md`](USABILITY_TEST_PROTOCOL.md)
- [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md)
- [`PITCH_CONTENT.md`](PITCH_CONTENT.md) and [`HAQ_Resolve_Pitch.pdf`](HAQ_Resolve_Pitch.pdf)
- [`SUBMISSION_CHECKLIST.md`](SUBMISSION_CHECKLIST.md)
- [`SOURCE_CODE_COUNT.md`](SOURCE_CODE_COUNT.md)
