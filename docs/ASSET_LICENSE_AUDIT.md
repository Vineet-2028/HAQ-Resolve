# Asset and license audit

This records observed licenses and uncertainty; it is not legal advice. No project-level license file exists, so public reuse of the project is not yet authorized by a declared license.

| Component | Origin / observed license | Redistribution status |
| --- | --- | --- |
| Piper TTS Python runtime 1.8.0 | Official upstream states GPL-3.0-or-later: <https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md> | Removed from release requirements because it is unconfigured and its copyleft obligations have not been reviewed by the owner. |
| `hi_IN-rohan-medium` voice | Piper voice card points to IIT Madras IndicTTS; the separate EULA has conditions: <https://huggingface.co/rhasspy/piper-voices/commit/b75a4d669179940fa44b21a03b2bf0ee3b621817>, <https://www.iitm.ac.in/donlab/indictts/downloads/license.pdf> | Not bundled in the Docker release; no model file was configured in the image. Obtain owner/license review before redistribution. |
| Six `public/audio/prompts/*.wav` files | Local files; no per-file source/generation record found. The repository calls them generated, but provenance is unresolved. | Excluded from Docker build and sanitized source archive. Keep originals in workspace pending provenance confirmation. |
| Faster Whisper code | SYSTRAN repository license is MIT: <https://github.com/SYSTRAN/faster-whisper/blob/master/LICENSE> | Package dependencies are installed in the backend image. Model weights are downloaded separately; verify the precise model repository terms before redistribution or mirroring. |
| Whisper model weights | `Systran/faster-whisper-small` downloaded at runtime; model repository/license should be checked at the exact release tag before mirroring. | Not embedded in source or Docker image; model cache is a runtime volume. |
| Next.js, React, TypeScript, Tailwind, FastAPI and other packages | See lockfile/package metadata and corresponding upstream licenses. | Generate a complete SBOM/notice set before public production redistribution; this sprint does not certify every transitive dependency. |
| Internally authored synthetic phrase/evaluation data | In-repository authored examples; no personal audio or beneficiary records found in the evaluation corpus. | Included in source candidate with explicit synthetic/unreviewed labeling. |

The official Piper guidance warns voice/model terms depend on training data and creator terms; the engine license does not establish rights to a voice. Source files were preserved untouched. The Docker/source release path falls back to optional browser SpeechSynthesis; voice availability is device-specific.
