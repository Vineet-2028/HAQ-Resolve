from __future__ import annotations

from app.backends.base import BackendUnavailableError, TranscriptionResult
from app.config import SpeechServiceConfig


class SraVaaniBackend:
    """
    Optional gated backend for ARTPARK-IISc/SraVaani-1.0.

    Note: ARTPARK-IISc/SraVaani-1.0 is MIT-licensed but gated on Hugging Face
    (requires HF_TOKEN and accepting model card terms) and does not ship an
    official un-gated ONNX distribution. Therefore it is NEVER enabled as the
    mandatory default backend in Phase 1.5.
    """

    name = "sravaani"

    def __init__(self, cfg: SpeechServiceConfig) -> None:
        self.cfg = cfg
        self.model_id = cfg.sravaani_model_id

    def is_loaded(self) -> bool:
        return False

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        language_hint: str = "hi",
    ) -> TranscriptionResult:
        if not self.cfg.hf_token:
            raise BackendUnavailableError(
                "ARTPARK-IISc/SraVaani-1.0 requires a gated Hugging Face token (HF_TOKEN). "
                "Use ASR_BACKEND=faster_whisper for credential-free operation."
            )
        raise BackendUnavailableError(
            "SraVaani-1.0 runtime dependencies (torch/transformers) are not bundled in the "
            "CPU-lightweight Phase 1.5 container. Use faster_whisper or install optional extras."
        )
