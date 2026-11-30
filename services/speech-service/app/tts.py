from __future__ import annotations

import io
import threading
import wave
from pathlib import Path

from app.config import SpeechServiceConfig


class TtsUnavailableError(RuntimeError):
    """Raised when optional Piper TTS is not installed or configured."""


_VOICE_LOCK = threading.Lock()
_CACHED_VOICE = None


def _resolve_piper_model_paths(cfg: SpeechServiceConfig) -> tuple[str, str] | None:
    if cfg.piper_model_path:
        onnx_path = Path(cfg.piper_model_path)
        json_path = Path(f"{cfg.piper_model_path}.json")
        if onnx_path.exists() and json_path.exists():
            return (str(onnx_path), str(json_path))
        if onnx_path.exists():
            return (str(onnx_path), str(onnx_path.with_suffix(".onnx.json")))

    try:
        from huggingface_hub import hf_hub_download

        onnx_file = hf_hub_download(
            "rhasspy/piper-voices",
            "hi/hi_IN/rohan/medium/hi_IN-rohan-medium.onnx",
            local_files_only=True,
        )
        cfg_file = hf_hub_download(
            "rhasspy/piper-voices",
            "hi/hi_IN/rohan/medium/hi_IN-rohan-medium.onnx.json",
            local_files_only=True,
        )
        return (onnx_file, cfg_file)
    except Exception:
        return None


def is_piper_available(cfg: SpeechServiceConfig) -> bool:
    try:
        import piper.voice  # noqa: F401
    except ImportError:
        return False
    return _resolve_piper_model_paths(cfg) is not None


def _get_voice(cfg: SpeechServiceConfig):
    global _CACHED_VOICE
    if _CACHED_VOICE is not None:
        return _CACHED_VOICE

    with _VOICE_LOCK:
        if _CACHED_VOICE is not None:
            return _CACHED_VOICE

        paths = _resolve_piper_model_paths(cfg)
        if paths is None:
            raise TtsUnavailableError(
                "Piper Hindi TTS model is not cached or configured."
            )

        try:
            from piper.voice import PiperVoice
        except ImportError as exc:
            raise TtsUnavailableError("piper-tts package is not installed.") from exc

        onnx_path, cfg_path = paths
        _CACHED_VOICE = PiperVoice.load(onnx_path, config_path=cfg_path)
        return _CACHED_VOICE


def synthesize_with_piper(text: str, cfg: SpeechServiceConfig) -> bytes:
    """
    Synthesize Hindi speech using Piper (`hi_IN-rohan-medium`) in-process.
    Uses slightly slower speaking rate (length_scale=1.12) for elderly clarity.
    """
    voice = _get_voice(cfg)
    from piper.config import SynthesisConfig

    syn_config = SynthesisConfig(length_scale=1.12)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=syn_config)
    return buf.getvalue()
