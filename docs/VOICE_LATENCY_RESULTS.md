# Voice Latency Results

## Instrumentation

The app records per-turn recording duration, ASR round-trip time, workflow interpretation time, speech-end to TTS-start time, and speech-end to next listening state. A bounded rolling window (up to 100 samples) reports nearest-rank p50/p95 in development logs with its sample count.

## Results for this sprint

No real microphone session was run, so this report has **0 real voice-turn samples** and makes no p50/p95 latency claim. Utility tests exercise percentile calculation with labeled synthetic numbers; those values are not product performance measurements. Hosted streaming alternatives were not timed because no provider key or audio consent was available.

## Follow-up measurement protocol

On a consented device, run at least 20 ordinary Hindi turns, including short yes/no replies and slower speech. Preserve anonymized timing values only; do not retain recordings or user transcripts. Report sample count and p50/p95 separately for each stage and whole speech-end-to-first-audible-response time. Repeat with a warmed local model and note device/browser/network conditions.
