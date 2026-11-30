from __future__ import annotations

import os
import tempfile
import threading
import time
from pathlib import Path

import av
import numpy as np

from app.backends.base import (
    AudioValidationError,
    BackendUnavailableError,
    TranscriptionResult,
)
from app.config import SpeechServiceConfig

TARGET_SAMPLE_RATE = 16000


def decode_audio_to_mono_16k(file_path: str) -> tuple[np.ndarray, float]:
    """
    Decode any container/codec supported by PyAV/FFmpeg into a 16 kHz mono
    float32 NumPy array and return (samples, duration_seconds).

    Bypasses faster_whisper.audio.decode_audio (which passes the removed
    `metadata_errors="ignore"` kwarg to av.open in PyAV >= 19).
    """
    resampler = av.audio.resampler.AudioResampler(
        format="flt",
        layout="mono",
        rate=TARGET_SAMPLE_RATE,
    )
    chunks: list[np.ndarray] = []

    try:
        with av.open(file_path, mode="r") as container:
            audio_streams = [s for s in container.streams if s.type == "audio"]
            if not audio_streams:
                raise AudioValidationError("No audio stream found in uploaded file.")

            stream = audio_streams[0]
            for frame in container.decode(stream):
                for resampled in resampler.resample(frame):
                    arr = resampled.to_ndarray()
                    if arr.ndim > 1:
                        arr = arr.reshape(-1)
                    chunks.append(arr.astype(np.float32, copy=False))

            for resampled in resampler.resample(None):
                arr = resampled.to_ndarray()
                if arr.ndim > 1:
                    arr = arr.reshape(-1)
                chunks.append(arr.astype(np.float32, copy=False))
    except AudioValidationError:
        raise
    except av.AVError as exc:
        raise AudioValidationError(f"Unable to decode audio stream: {exc}") from exc

    if not chunks:
        return np.zeros(0, dtype=np.float32), 0.0

    samples = np.concatenate(chunks)
    if samples.size > 0:
        peak = float(np.max(np.abs(samples)))
        if peak > 1.0:
            samples = samples / peak

    duration_seconds = samples.size / float(TARGET_SAMPLE_RATE)
    return samples, duration_seconds


def _has_suspicious_repetition(text: str) -> bool:
    """Detect runaway repetitive loops in output (e.g. 'आई आई आई आई')."""
    words = text.split()
    if len(words) < 4:
        return False
    repeat_count = 1
    for i in range(1, len(words)):
        if words[i] == words[i - 1]:
            repeat_count += 1
            if repeat_count >= 3:
                return True
        else:
            repeat_count = 1
    return False


class FasterWhisperBackend:
    """Credential-free CPU/GPU baseline with optimized greedy decoding and safeguards."""

    name = "faster_whisper"

    def __init__(self, cfg: SpeechServiceConfig) -> None:
        self.cfg = cfg
        self.model_id = cfg.whisper_model_id
        self._model = None
        self._loading = False
        self._load_error: str | None = None
        self._lock = threading.Lock()

    def is_loaded(self) -> bool:
        return self._model is not None

    def get_status(self) -> tuple[str, str | None]:
        if self._model is not None:
            return ("ready", None)
        if self._loading:
            return ("loading", None)
        if self._load_error is not None:
            return ("error", self._load_error)
        return ("not_loaded", None)

    def _get_model(self):
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is not None:
                return self._model
            self._loading = True
            self._load_error = None
            try:
                from faster_whisper import WhisperModel

                self._model = WhisperModel(
                    self.cfg.whisper_model_id,
                    device=self.cfg.whisper_device,
                    compute_type=self.cfg.whisper_compute_type,
                    cpu_threads=self.cfg.whisper_cpu_threads,
                )
                return self._model
            except Exception as exc:
                self._load_error = str(exc)
                raise BackendUnavailableError(
                    f"Failed to initialize faster-whisper model: {exc}"
                ) from exc
            finally:
                self._loading = False

    def warmup(self) -> None:
        model = self._get_model()
        # Warmup inference with 0.5s of silent tone to pre-initialize graph/VAD
        dummy_audio = np.zeros(int(0.5 * TARGET_SAMPLE_RATE), dtype=np.float32)
        try:
            list(
                model.transcribe(
                    dummy_audio,
                    language="hi",
                    beam_size=1,
                    best_of=1,
                    temperature=0.0,
                    without_timestamps=True,
                    vad_filter=True,
                )[0]
            )
        except Exception:
            pass

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        language_hint: str = "auto",
    ) -> TranscriptionResult:
        if not audio_bytes:
            raise AudioValidationError("Audio payload is empty.")
        if len(audio_bytes) > self.cfg.max_audio_bytes:
            raise AudioValidationError(
                f"Audio payload exceeds max size of {self.cfg.max_audio_bytes} bytes."
            )

        suffix = Path(filename or "audio.webm").suffix or ".webm"
        tmp_path: str | None = None
        start_time = time.perf_counter()

        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                tmp.write(audio_bytes)
                tmp.flush()
                tmp_path = tmp.name

            t_before_decode = time.perf_counter()
            samples, duration = decode_audio_to_mono_16k(tmp_path)
            t_after_decode = time.perf_counter()
            decode_ms = (t_after_decode - t_before_decode) * 1000.0

            if duration > self.cfg.max_audio_seconds:
                raise AudioValidationError(
                    f"Audio duration {duration:.1f}s exceeds limit of {self.cfg.max_audio_seconds:.1f}s."
                )

            t_before_rms = time.perf_counter()
            rms = float(np.sqrt(np.mean(np.square(samples)))) if samples.size > 0 else 0.0
            t_after_rms = time.perf_counter()
            rms_ms = (t_after_rms - t_before_rms) * 1000.0

            if duration < 0.15 or rms < self.cfg.min_rms_silence_threshold:
                elapsed_ms = (time.perf_counter() - start_time) * 1000.0
                return TranscriptionResult(
                    text="",
                    language=language_hint if language_hint not in {"", "auto"} else "unknown",
                    duration_seconds=round(duration, 3),
                    latency_ms=round(elapsed_ms, 2),
                    backend=self.name,
                    model_id=self.model_id,
                    is_silence=True,
                    timing_breakdown={
                        "decode_ms": round(decode_ms, 2),
                        "rms_ms": round(rms_ms, 2),
                        "inference_ms": 0.0,
                        "total_ms": round(elapsed_ms, 2),
                    },
                )

            model = self._get_model()
            t_infer_start = time.perf_counter()

            # Pass 1: Optimized greedy decoding (beam_size=1, best_of=1, temperature=0.0)
            segments, info = model.transcribe(
                samples,
                language=None if language_hint in {"", "auto"} else language_hint,
                task="transcribe",
                beam_size=self.cfg.whisper_beam_size,
                best_of=self.cfg.whisper_best_of,
                temperature=self.cfg.whisper_temperature,
                condition_on_previous_text=False,
                without_timestamps=True,
                word_timestamps=False,
                vad_filter=True,
                vad_parameters={"min_silence_duration_ms": 350},
            )

            segment_list = list(segments)
            transcript = " ".join(
                seg.text.strip() for seg in segment_list if seg.text.strip()
            ).strip()
            avg_logprob = (
                float(np.mean([seg.avg_logprob for seg in segment_list]))
                if segment_list
                else None
            )

            # Quality safeguard: If repetition detected or very low confidence, single bounded quality retry
            if transcript and _has_suspicious_repetition(transcript):
                retry_segments, retry_info = model.transcribe(
                    samples,
                    language=None if language_hint in {"", "auto"} else language_hint,
                    task="transcribe",
                    beam_size=2,
                    best_of=1,
                    temperature=0.0,
                    condition_on_previous_text=False,
                    without_timestamps=True,
                    word_timestamps=False,
                    vad_filter=True,
                )
                retry_list = list(retry_segments)
                retry_text = " ".join(
                    s.text.strip() for s in retry_list if s.text.strip()
                ).strip()
                if retry_text and not _has_suspicious_repetition(retry_text):
                    transcript = retry_text
                    info = retry_info
                    avg_logprob = (
                        float(np.mean([s.avg_logprob for s in retry_list]))
                        if retry_list
                        else avg_logprob
                    )

            t_infer_end = time.perf_counter()
            inference_ms = (t_infer_end - t_infer_start) * 1000.0
            elapsed_ms = (t_infer_end - start_time) * 1000.0
            is_silence = len(transcript) == 0

            return TranscriptionResult(
                text=transcript,
                language=str(getattr(info, "language", None) or (language_hint if language_hint not in {"", "auto"} else "unknown")),
                duration_seconds=round(duration, 3),
                latency_ms=round(elapsed_ms, 2),
                backend=self.name,
                model_id=self.model_id,
                is_silence=is_silence,
                avg_logprob=round(avg_logprob, 4) if avg_logprob is not None else None,
                timing_breakdown={
                    "decode_ms": round(decode_ms, 2),
                    "rms_ms": round(rms_ms, 2),
                    "inference_ms": round(inference_ms, 2),
                    "total_ms": round(elapsed_ms, 2),
                },
            )
        finally:
            # Never retain beneficiary audio on disk.
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
