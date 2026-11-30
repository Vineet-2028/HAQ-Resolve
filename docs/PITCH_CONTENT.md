# Pitch content

## HAQ Resolve

**A voice-first guide to the next step for a pension problem.**

### The need

People who face a delayed pension can be unsure which official channel to use and what to ask. This prototype focuses on helping a person describe the problem and understand a next step, without claiming access to their pension record.

### The approach

One deterministic conversation captures a small set of facts, preserves uncertainty, asks for clarification, and connects the issue to official guidance. The same conversation includes a choice of self-help, trusted-helper support, official assistance, or waiting to decide. A transcript is shown for review before it is applied.

### What is built

- Next.js/React/TypeScript interface and FastAPI self-hosted Faster Whisper speech service.
- Four general pathways: payment status, bank/DBT, life-certificate question, and unresolved grievance.
- Source-linked manual assistance; no automatic portal operation or filing.
- Hindi-first experience, limited Hinglish/English text support, and experimental regional phrase cues.

### Honest evidence

The current synthetic parser diagnostics are 40/40 tuned cases and 60/60 separate synthetic cases after two fixes. These are text-only internal tests, not speech accuracy, human study outcomes, or regional-language validation. Docker release acceptance is recorded separately and must distinguish automated checks from physical-device testing.

### Safety and next work

HAQ cannot verify payment, eligibility, or records. The user enters data on official services themselves. Next validation is consented human speech testing, unfamiliar-user task testing, target-device accessibility review, and an owner-approved source license.

### 30-second close

“HAQ Resolve helps a person turn a pension concern into a clear, source-linked next step. It keeps the person in control, checks what they meant, and never pretends to know a government record. Our current evidence is automated and synthetic; human speech and usability validation are the next release gates.”
