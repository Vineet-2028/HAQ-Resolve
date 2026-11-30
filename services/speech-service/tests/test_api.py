from __future__ import annotations

import io
import wave

import numpy as np
from fastapi.testclient import TestClient

from app.backends.base import TranscriptionResult
from app.backends.faster_whisper_backend import (
    FasterWhisperBackend,
    decode_audio_to_mono_16k,
)
from app.backends.sravaani_backend import SraVaaniBackend
from app.config import SpeechServiceConfig
from app.main import create_app


class FakeAsrBackend:
    name = "fake"
    model_id = "fake-model"

    def __init__(self, result: TranscriptionResult) -> None:
        self._result = result
        self.language_hint: str | None = None

    def is_loaded(self) -> bool:
        return True

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        language_hint: str = "auto",
    ) -> TranscriptionResult:
        self.language_hint = language_hint
        return self._result


def _make_silence_wav(duration_sec: float = 0.5, sample_rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    num_samples = int(duration_sec * sample_rate)
    samples = np.zeros(num_samples, dtype=np.int16)
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())
    return buf.getvalue()


def test_health_endpoint_reports_non_retention() -> None:
    fake = FakeAsrBackend(
        TranscriptionResult(
            text="गया",
            language="hi",
            duration_seconds=1.0,
            latency_ms=10.0,
            backend="fake",
            model_id="fake-model",
            is_silence=False,
        )
    )
    app = create_app(backend_override=fake)
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["retains_audio"] is False
    assert body["backend"] == "fake"


def test_transcribe_rejects_empty_and_oversized_and_unsupported_uploads() -> None:
    fake = FakeAsrBackend(
        TranscriptionResult(
            text="",
            language="hi",
            duration_seconds=0.0,
            latency_ms=1.0,
            backend="fake",
            model_id="fake-model",
            is_silence=True,
        )
    )
    cfg = SpeechServiceConfig(max_audio_bytes=128)
    app = create_app(cfg=cfg, backend_override=fake)
    client = TestClient(app)

    empty_res = client.post(
        "/v1/transcribe",
        files={"file": ("empty.wav", b"", "audio/wav")},
    )
    assert empty_res.status_code == 400

    oversized_res = client.post(
        "/v1/transcribe",
        files={"file": ("big.wav", b"x" * 256, "audio/wav")},
    )
    assert oversized_res.status_code == 413

    bad_ext = client.post(
        "/v1/transcribe",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert bad_ext.status_code == 415


def test_faster_whisper_backend_detects_silence_without_fabricating_transcript() -> None:
    cfg = SpeechServiceConfig()
    backend = FasterWhisperBackend(cfg)
    silence_wav = _make_silence_wav(duration_sec=0.6)
    result = backend.transcribe(silence_wav, "silence.wav", "hi")
    assert result.is_silence is True
    assert result.text == ""
    assert result.backend == "faster_whisper"


def test_sravaani_backend_requires_hf_token_explicitly() -> None:
    cfg = SpeechServiceConfig(asr_backend="sravaani", hf_token=None)
    backend = SraVaaniBackend(cfg)
    app = create_app(cfg=cfg, backend_override=backend)
    client = TestClient(app)
    res = client.post(
        "/v1/transcribe",
        files={"file": ("sample.wav", _make_silence_wav(), "audio/wav")},
    )
    assert res.status_code == 503
    assert "HF_TOKEN" in res.json()["detail"]


def test_regression_decode_non_silent_wav_and_webm_without_pyav_500(tmp_path) -> None:
    """
    Regression test for HTTP 500 caused by faster_whisper.audio.decode_audio passing
    removed `metadata_errors='ignore'` to PyAV >= 19.
    """
    import av

    sample_rate = 16000
    t = np.arange(sample_rate, dtype=np.float32) / sample_rate
    tone = (np.sin(2 * np.pi * 440.0 * t) * 8000).astype(np.int16)

    wav_path = tmp_path / "tone.wav"
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(tone.tobytes())

    samples, duration = decode_audio_to_mono_16k(str(wav_path))
    assert samples.dtype == np.float32
    assert abs(duration - 1.0) < 0.05

    webm_path = tmp_path / "tone.webm"
    with av.open(str(webm_path), mode="w", format="webm") as out:
        stream = out.add_stream("libopus", rate=48000)
        frame = av.AudioFrame.from_ndarray(
            np.zeros((1, 960), dtype=np.int16), format="s16", layout="mono"
        )
        frame.sample_rate = 48000
        for pkt in stream.encode(frame):
            out.mux(pkt)
        for pkt in stream.encode(None):
            out.mux(pkt)

    webm_samples, webm_dur = decode_audio_to_mono_16k(str(webm_path))
    assert webm_samples.dtype == np.float32
    assert webm_dur > 0.0


def test_request_id_and_piper_tts_endpoint() -> None:
    fake = FakeAsrBackend(
        TranscriptionResult(
            text="गया",
            language="hi",
            duration_seconds=1.0,
            latency_ms=10.0,
            backend="fake",
            model_id="fake-model",
            is_silence=False,
        )
    )
    app = create_app(backend_override=fake, warmup_on_startup=False)
    client = TestClient(app)

    res = client.get("/health", headers={"X-Request-ID": "req-test-123"})
    assert res.status_code == 200
    assert res.headers["X-Request-ID"] == "req-test-123"

    if res.json()["piper_tts_available"]:
        tts_res = client.post("/v1/tts", json={"text": "नमस्ते"})
        assert tts_res.status_code == 200
        assert tts_res.headers["content-type"] == "audio/wav"
        assert tts_res.content[:4] == b"RIFF"


def test_transcribe_defaults_to_auto_and_rejects_unadvertised_dialect_codes() -> None:
    fake = FakeAsrBackend(
        TranscriptionResult(
            text="",
            language="unknown",
            duration_seconds=0.0,
            latency_ms=1.0,
            backend="fake",
            model_id="fake-model",
            is_silence=True,
        )
    )
    client = TestClient(create_app(backend_override=fake, warmup_on_startup=False))
    audio = _make_silence_wav()
    res = client.post("/v1/transcribe", files={"file": ("silence.wav", audio, "audio/wav")})
    assert res.status_code == 200
    assert fake.language_hint == "auto"

    unsupported = client.post(
        "/v1/transcribe",
        data={"language_hint": "bho"},
        files={"file": ("silence.wav", audio, "audio/wav")},
    )
    assert unsupported.status_code == 400
