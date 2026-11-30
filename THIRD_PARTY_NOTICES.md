# Third-party notices

This is a short, incomplete inventory for this prototype, not a complete dependency SBOM. Check each upstream license at the version being redistributed.

- **Faster Whisper 1.1.1** — MIT, upstream: <https://github.com/SYSTRAN/faster-whisper/blob/master/LICENSE>.
- **Whisper model weights** — `Systran/faster-whisper-small` are fetched separately at runtime; model-weight licensing and redistribution terms must be checked at the pinned model revision before mirroring.
- **Piper TTS** — engine GPL-3.0-or-later per upstream: <https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md>. Removed from release requirements; not included in release container.
- **Hindi Rohan voice** — model card references IIT Madras IndicTTS terms. Voice and six prompt WAV files are not included in release container/source candidate pending provenance and permission review.
- **Project source** — no project-wide LICENSE is supplied. Public reuse rights remain unassigned; ask the project owner to select a license before publication.
- **Web framework and Python packages** — review `package-lock.json` and `services/speech-service/requirements.txt`; obtain a full package notice/SBOM before a public production distribution.

See [`docs/ASSET_LICENSE_AUDIT.md`](docs/ASSET_LICENSE_AUDIT.md) for the decision and limitations.
