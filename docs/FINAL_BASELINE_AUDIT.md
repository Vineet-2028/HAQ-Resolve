# Final baseline audit

Audit date: 2026-11-29 (IST). This is the authoritative OneDrive workspace at `C:\Users\vinee\OneDrive\Desktop\HAQ`.

## Repository state

- Current branch: `codex/haq-final-quality-release` (created without staging, discarding, or committing existing work).
- Base commit: `2bf99ec` (`Checkpoint: Phase 1 & 1.5 completion`); repository history contains one commit and no configured remote.
- Worktree was already dirty before this sprint (75 status entries); later changes in this branch remain uncommitted. Do not publish the original Git history: the base history tracks the speech-service virtual environment (about 6,433 dependency paths).
- `C:\Projects\HAQ-release-phase6` is a matching runtime/build copy, not a Git checkout. The 116-file release-source comparison previously found one hash difference in generated `next-env.d.ts`; Docker runtime evidence from that copy is historical and is distinguished below.

## Commands and exact results

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS, exit 0 |
| `npm run lint` | PASS, no ESLint warnings/errors; Next 15 reports `next lint` deprecation |
| `npm test -- --reporter=dot` | PASS, 12 files / 276 tests |
| `npm run language:evaluate` | PASS, 40/40 internally-authored synthetic text cases; 0 audio recordings |
| `npm run language:evaluate:independent` before this sprint | 58/60 synthetic cases; two English parser misses |
| `npm run language:evaluate:independent` after fix | PASS, 60/60; errors array empty |
| `python -m pytest -q` (system Python) | NOT RUN: pytest is absent from system Python |
| `.venv\Scripts\python.exe -m pytest -vv` | Running at audit capture; see final report for terminal result |
| `npm run build` (default OneDrive `.next`) | FAIL: Windows EPERM copying traced files into `.next\standalone` |
| `HAQ_NEXT_DIST_DIR=.phase7a-build npm run build` | FAIL: OneDrive `EPERM` while creating traced app route output |
| Docker production `next build` | PASS inside the clean multi-stage image builder |
| `docker compose config --quiet` | PASS for default and 3001/8001 smoke configuration |
| `docker compose ps` | Current candidate healthy on 3001/8001; older Phase 6 copy remains on 3000/8000 |
| Speech-service pytest | PASS, 7 tests / 1 Starlette deprecation warning (bundled `.venv`) |

## Existing functionality found

The repository contains a Next.js/React/TypeScript client, deterministic fact and conversation parsing, guided pension resolution, integrated SahayataSetu modes, consent-based local resume, official source registry, a FastAPI transcription service using Faster Whisper, manual portal guidance, language packs, CI, and Docker Compose. These are code-presence findings; each is not proof of end-to-end acceptance.

## Evidence boundaries

- The old Phase 6 report is stale where it says Docker is unavailable. The current audit can reach Docker Desktop only with approved out-of-sandbox access; it is rebuilding from this workspace.
- The current candidate independently passes Docker HTTP/health smoke checks. Its physical microphone/audio acceptance is still not tested here; the prior 8/8 is user-reported for the older copy only.
- Browser-native voices and fixed prompt files were both present in earlier builds; the old “audible responses” report does not identify which voice route was heard.
- Synthetic parser scores are not ASR accuracy, native-speaker quality, user-study outcomes, or proof of language fluency. After two parser fixes, the frozen synthetic diagnostic corpus is 60/60.
- No physical microphone or external-beneficiary study is claimed by this audit.
