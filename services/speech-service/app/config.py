import os
from dataclasses import dataclass


@dataclass(frozen=True)
class SpeechServiceConfig:
    asr_backend: str = os.getenv("ASR_BACKEND", "faster_whisper")
    whisper_model_id: str = os.getenv("WHISPER_MODEL_ID", "Systran/faster-whisper-small")
    whisper_model_revision: str = os.getenv("WHISPER_MODEL_REVISION", "main")
    whisper_device: str = os.getenv("WHISPER_DEVICE", "cpu")
    whisper_compute_type: str = os.getenv("WHISPER_COMPUTE_TYPE", "int8")
    whisper_cpu_threads: int = int(os.getenv("WHISPER_CPU_THREADS", "6"))
    whisper_beam_size: int = int(os.getenv("WHISPER_BEAM_SIZE", "1"))
    whisper_best_of: int = int(os.getenv("WHISPER_BEST_OF", "1"))
    whisper_temperature: float = float(os.getenv("WHISPER_TEMPERATURE", "0.0"))
    max_inference_concurrency: int = int(os.getenv("MAX_INFERENCE_CONCURRENCY", "1"))
    sravaani_model_id: str = os.getenv("SRAVAANI_MODEL_ID", "ARTPARK-IISc/SraVaani-1.0")
    hf_token: str | None = os.getenv("HF_TOKEN")
    max_audio_bytes: int = int(os.getenv("MAX_AUDIO_BYTES", str(5 * 1024 * 1024)))
    max_audio_seconds: float = float(os.getenv("MAX_AUDIO_SECONDS", "25.0"))
    min_rms_silence_threshold: float = float(os.getenv("MIN_RMS_SILENCE_THRESHOLD", "0.003"))
    retain_audio: bool = False  # Never retain beneficiary audio or transcripts by default
    piper_model_path: str | None = os.getenv("PIPER_MODEL_PATH")
    allowed_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
        if origin.strip()
    )


config = SpeechServiceConfig()
