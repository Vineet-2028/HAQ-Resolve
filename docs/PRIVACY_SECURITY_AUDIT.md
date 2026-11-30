# Privacy and security audit

Audit date: 2026-11-29. This is a prototype review, not a security certification.

## Observed protections

- Speech endpoint reads at most the configured audio limit plus one byte, rejects uploads over 5 MiB, and backend decoding enforces a 25-second maximum. Temporary decode files are deleted after processing.
- Health reports `retains_audio: false`. Request logs use request IDs and aggregate timing/status; the code does not intentionally log transcript or audio content.
- Browser persistence is opt-in. The conversation export/save is user initiated; audio is not stored in local storage.
- Portal entry is user-controlled. HAQ does not automate CAPTCHA, OTP, login, or submission and warns users not to share identity/bank secrets.
- CORS uses configured allowed origins; Compose binds the web app and speech service to `127.0.0.1`.

## Limits and required care

- The speech API has no authentication. Loopback binding is essential for local use. A network deployment requires a separate security design, TLS, request limits, monitoring, and access control.
- Audio is transmitted to the configured speech service. The default model downloads from the model host at startup; this is not offline ASR.
- Browser local storage is readable by scripts on the same origin and may remain on shared devices. Do not save a case on a shared/public device; clear browser data after use.
- No automated penetration test, dependency vulnerability review, screen-reader device test, or hostile-input fuzz run is claimed.
- The current tracked history contains a virtual environment and runtime artifacts. Use the sanitized source candidate, never the original Git history, for any future public repository.

## Checks performed

Code inspection covered transcript/audio logging, temporary files, size/duration limits, local storage consent, URL construction, CORS, loopback ports, and user-controlled portal paths. Review exact current endpoints in `services/speech-service/app/main.py`, `app/config.py`, and `src/lib/persistence/`. Docker image file scan is pending final image build completion.
