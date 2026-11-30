from dataclasses import dataclass
from typing import Protocol


class BackendUnavailableError(RuntimeError):
    """Raised when an optional ASR backend cannot be initialized."""


class AudioValidationError(ValueError):
    """Raised when uploaded audio violates size, duration, or format limits."""


@dataclass(frozen=True)
class TranscriptionResult:
    text: str
    language: str
    duration_seconds: float
    latency_ms: float
    backend: str
    model_id: str
    is_silence: bool
    avg_logprob: float | None = None
    timing_breakdown: dict[str, float] | None = None


class AsrBackend(Protocol):
    name: str
    model_id: str

    def is_loaded(self) -> bool: ...

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        language_hint: str = "auto",
    ) -> TranscriptionResult: ...
