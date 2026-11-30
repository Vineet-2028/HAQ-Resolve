# HAQ Resolve — Phase 4.5 Feasibility and Acceptance Report

Date: 2026-11-28 (Asia/Kolkata)
Scope: Supervised e-Labharthi payment-status assistance. Phase 5 and automated portal operations are not implemented.

## 1. Portal feasibility and authorization

The public [Bihar e-Labharthi payment-status page](https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx) was opened read-only over HTTPS. It is under `elabharthi.bihar.gov.in`, linked from the [official e-Labharthi portal](https://elabharthi.bihar.gov.in/). The rendered page visibly asks for a financial year, filter type and filter text. No values were selected and no form was submitted.

| Review question | Evidence/findings | Status |
| --- | --- | --- |
| Official domain and HTTPS | Public target loads at the HTTPS Bihar e-Labharthi host and is linked from the official home page. | VERIFIED for public page |
| Public navigation | Status form renders without an apparent login at initial page load. | VERIFIED for initial page only |
| Form fields | Financial Year selector, Filter Type selector, Filter Text input; extra controls are present but their purpose is not clear in the text-rendered view. | PARTIALLY VERIFIED |
| Exact identifier required | Filter Text is generic; exact accepted identifiers are not described by the visible page rendering. | UNKNOWN |
| Authentication/CAPTCHA | Not visible before submission. Later page behavior was not probed because that would require data submission. | UNKNOWN |
| Applicable terms/restrictions | No applicable terms authorizing third-party supervised automation were located. | NOT ESTABLISHED |
| Published public API | No official public API was located in the reviewed pages/search. This does not prove that no private or documented integration exists. | NOT VERIFIED |
| Supervised third-party navigation allowed | No permission evidence found; public availability is not authorization. | NOT ESTABLISHED |
| Result extraction allowed | No permission evidence found. No portal result was retrieved or read. | NOT ESTABLISHED |

**Decision:** implement only Level A guided navigation. Levels B and C are disabled. No actual beneficiary identifier, portal lookup, account, hidden endpoint or government record was used. No page automation, CAPTCHA handling, authentication handling, result extraction or fixture-as-record behavior is present.

## 2. Implemented capability levels

### Level A — VERIFIED GUIDED NAVIGATION

An inline guide appears in HAQ's existing assistance outcome only for the e-Labharthi payment-status pathway. The beneficiary explicitly clicks a consent link to open the exact allowlisted HTTPS page in a separate tab. HAQ then explains four manual steps in simple Hindi: select the financial year, select a filter type, enter any requested text directly on the official page, and review the result. Each stage needs the beneficiary's manual confirmation. The guide can be read aloud through the existing TTS path.

At identifier entry, HAQ warns the user not to say or type identifiers into HAQ and to use only the official page. CAPTCHA, login, OTP, an unexpected page, or service unavailability stops HAQ's guide and keeps the existing source link, assistance slip, helper and official-service alternatives available. Cancellation does not change previously confirmed pension facts.

After manual review, the beneficiary may report only a broad payment category. That category enters the existing case as `user_confirmation` provenance and is always described as user-reported. HAQ does not read the external result page or represent it as genuine evidence. Unknown results remain unknown.

### Level B — NOT VERIFIED / DISABLED

There is no browser-control adapter, DOM selection, form filling or supervised page inspection in this implementation. The user performs each page action. No permission for third-party page automation was established.

### Level C — NOT VERIFIED / DISABLED

HAQ cannot access or extract an official result. The user must return and choose a general result category. Result source is labeled user-reported, not portal-verified.

## 3. Unified state and privacy

The existing case state carries portal eligibility, supported service, consent, session status/id, current step, manual-action requirement, result availability/provenance, cancellation and a fixed failure reason. It uses the existing confirmed pension facts and case reducer; there is no second case or portal dashboard.

Portal target validation accepts only the exact HTTPS e-Labharthi payment-status URL without query or fragment. The guide sends no case information to that URL. HAQ does not collect identifiers or store portal page text, screenshots, cookies, credentials or tokens. Portal sessions are transient and omitted from saved-case persistence; resuming a case resets portal guidance to `not_started` while preserving the existing pension facts. The application microphone is never started automatically.

No demonstration fixture is shown to users. Automated tests use synthetic case state only, reject fixture-like result values, and verify that accepted broad results have user-confirmation provenance.

## 4. Changed files

```text
src/lib/portal/guidedPortal.ts             exact URL allowlist and capability boundary
src/lib/workflow/types.ts                  transient unified portal-assistance state/actions
src/lib/workflow/reducer.ts                 consent, ordered checkpoints, cancellation, result provenance
src/components/PortalGuide.tsx              inline Hindi step guide and fallback controls
src/components/SahayataSetu.tsx             connects guide to unified case/actions/TTS
src/components/ActionCard.tsx                passes existing action callbacks
src/app/page.tsx                            dispatches portal actions through the main reducer
src/tests/phase45-guided-portal.test.tsx    19 safety, UI and state regression tests
scripts/start-local.ps1                     defaults Next dev to a OneDrive-safe output directory
README.md; docs/ARCHITECTURE.md; docs/PHASE_4B_REPORT.md; docs/PHASE_4_5_REPORT.md
```

## 5. Verification

| Check | Result | Evidence/limits |
| --- | --- | --- |
| Public portal | PARTIAL PASS | Read-only official page rendering verified the HTTPS target and visible high-level form fields. No lookup or submission. |
| Local browser integration | NOT VERIFIED | Local browser access was unavailable in this chat. Component and reducer tests cover the inline flow; manual browser check remains recommended. |
| Local services | PASS | Frontend returned HTTP 200 at `http://127.0.0.1:3003`; speech health returned `ok`, `faster_whisper`, model `ready` at `http://127.0.0.1:8000/health`. |
| Frontend regression | PASS | 251 tests across 9 files, including 19 Phase 4.5 consent, Hindi voice-command, UI, privacy and state tests. |
| Speech service | Phase 4B PASS retained | Six backend tests passed in the previous phase. No backend changes in Phase 4.5. |
| TypeScript / ESLint | PASS | `npm run typecheck`; `npx eslint src`. |
| Production compilation | PASS | `HAQ_NEXT_STANDALONE=false`; all routes compiled and static pages generated in the normal `.next` output. Isolated output directories require permission to create files in this OneDrive workspace; startup now defaults to `.next-local` to avoid the cloud-backed `.next` reparse point. |
| External result evidence | NONE | No real portal record or result was accessed. All stored result values are user-reported. |

## 6. Recovery and startup

If the public portal is unavailable, changes structure, asks for authentication/CAPTCHA, or the user stops, HAQ retains the pension case and returns to its existing official link, manual guidance, assistance strategy and editable slip. It never retries a lookup or guesses a filter.

Run from the project root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1
```

The launcher prints the frontend URL. The currently running app is at `http://127.0.0.1:3003`; a future launch may choose another free port. It uses `.next-local` by default to avoid the OneDrive-backed `.next` reparse point. Phase 5 was not started.

## 7. Phase 5 readiness

**NO-GO for live portal automation or official-result extraction.** Consider it only after written authorization or an official integration specification is obtained, the site's terms and anti-bot requirements are understood, and privacy/security review proves how identifiers remain outside HAQ. The currently implemented manual Level A route remains useful without any automation.
