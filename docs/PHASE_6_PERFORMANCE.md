# Phase 6 Speech Performance Notes

**Date:** 2026-11-28
**Environment:** Windows local demo; CPU Faster Whisper small, int8; model already loaded (warm). Exact CPU/RAM inventory was unavailable through the host API.
**Scope:** Three sequential requests per audio/hint pair to the local `/v1/transcribe` endpoint. Inputs are bundled public WAV prompts; transcript text was neither printed nor saved. This is a timing sample, not recognition-quality evidence. No cold start, browser microphone, external network, or production-host timing is represented.

| Bundled prompt | Duration | Hint | n | Median ASR service latency | p90 ASR latency | Median client wall time | p90 client wall time |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `complaint.wav` | 6.734 s | auto | 3 | 5,093 ms | 6,112 ms | 5,114 ms | 6,202 ms |
| `complaint.wav` | 6.734 s | hi | 3 | 3,224 ms | 3,284 ms | 3,232 ms | 3,293 ms |
| `guidance_check_portal.wav` | 13.886 s | auto | 3 | 6,064 ms | 7,262 ms | 6,095 ms | 7,321 ms |
| `guidance_check_portal.wav` | 13.886 s | hi | 3 | 4,279 ms | 4,627 ms | 4,286 ms | 4,639 ms |

The auto/hi comparison used the same bundled recording in each pair; it does not compare transcript correctness. With only three observations, nearest-rank p90 is the maximum, not a stable tail estimate. The prompts are application audio, not a representative beneficiary corpus. Validate with consented, realistic speech and cold/warm starts on the target host before making performance or quality claims.

Backend timing fields include `decode_ms`, `rms_ms`, `inference_ms`, `total_ms`, plus queue wait, upload-read and service-total timing. The timings above retain no audio or transcript contents.
