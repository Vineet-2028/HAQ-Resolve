# Third-Party Notices

This file records known direct components; it is not a complete software bill of materials and does not grant a license to the HAQ project itself. `package-lock.json` and `services/speech-service/requirements.txt` are the dependency-version sources.

| Component / asset | Use | Known license / source | Follow-up |
| --- | --- | --- | --- |
| Next.js, React, Lucide, Zod, Vitest and other npm dependencies | Web application and tests | See each dependency's published license and the lockfile | Generate and review a complete dependency SBOM before public release. |
| Faster Whisper | Speech recognition runtime | MIT, [upstream license](https://github.com/SYSTRAN/faster-whisper/blob/master/LICENSE) | Preserve notice in redistributed binaries. |
| `Systran/faster-whisper-small` model weights | Downloaded ASR model | Model repository indicates MIT; [model repository](https://huggingface.co/Systran/faster-whisper-small) | Pin an immutable model revision and archive its exact model card/terms for release. |
| CTranslate2, PyAV/FFmpeg, ONNX Runtime, FastAPI and other Python requirements | Speech service | Multiple upstream licenses; see each project's license | Generate a full Python dependency notice/SBOM; system FFmpeg package has its own license set. |
| Piper TTS runtime | Optional speech output | Upstream Python package metadata identifies MIT; [upstream](https://github.com/rhasspy/piper) | Preserve upstream notice if redistributed. |
| Hindi Rohan medium voice and derived prompt WAVs | Optional Hindi speech output / bundled prompts | Voice model card points to IIT Madras IndicTTS terms: [model card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/rohan/medium/MODEL_CARD), [license](https://www.iitm.ac.in/donlab/indictts/downloads/license.pdf) | Confirm distribution rights for model files and generated WAVs; include required attribution/terms. |

No project-wide `LICENSE` file was added. The repository owner must select a source-code license and resolve voice/audio distribution rights before public release.
