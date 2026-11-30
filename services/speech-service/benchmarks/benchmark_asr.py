"""
Reproducible speech benchmark script for HAQ Resolve (Phase 1.5).

Reports:
- WER (Word Error Rate)
- Intent accuracy & Slot accuracy
- Latency (mean, p50, p95, max ms)
- Peak RSS memory (MB)
- Clearly distinguishes REAL recorded samples from SYNTHETIC Piper Hindi TTS fixtures.
"""
from __future__ import annotations

import json
import os
import re
import statistics
import sys
import tempfile
import time
import wave
from pathlib import Path

import numpy as np
import psutil

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVICE_ROOT.parents[1]
sys.path.insert(0, str(SERVICE_ROOT))

from app.backends.faster_whisper_backend import FasterWhisperBackend  # noqa: E402
from app.config import SpeechServiceConfig  # noqa: E402
from app.tts import is_piper_available, synthesize_with_piper  # noqa: E402


def normalize_for_wer(text: str) -> list[str]:
    cleaned = re.sub(r"[।.,!?\"'()\[\]{}:;\-]", " ", text.lower())
    return [w for w in cleaned.split() if w]


def compute_wer(reference: str, hypothesis: str) -> float:
    ref = normalize_for_wer(reference)
    hyp = normalize_for_wer(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0

    dp = [[0] * (len(hyp) + 1) for _ in range(len(ref) + 1)]
    for i in range(len(ref) + 1):
        dp[i][0] = i
    for j in range(len(hyp) + 1):
        dp[0][j] = j
    for i in range(1, len(ref) + 1):
        for j in range(1, len(hyp) + 1):
            cost = 0 if ref[i - 1] == hyp[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
    return dp[len(ref)][len(hyp)] / float(len(ref))


def evaluate_utterance(text: str, category: str, expected_token: str | None) -> tuple[bool, bool]:
    norm = text.lower()
    if category == "complaint":
        intent_ok = any(k in norm for k in ["पेंशन", "पेन्शन", "पैसा", "pension"]) and any(
            k in norm for k in ["नहीं", "नही", "रुकी", "बंद", "महीने", "मिला", "मिली", "आई", "आ रही"]
        )
        slot_ok = expected_token is None or (expected_token in norm)
        return intent_ok, slot_ok
    if category == "district":
        intent_ok = len(norm.strip()) > 0
        slot_ok = expected_token is not None and (expected_token in norm)
        return intent_ok, slot_ok
    if category == "status":
        intent_ok = any(k in norm for k in ["हाँ", "हां", "नहीं", "पता नहीं", "नही"])
        slot_ok = expected_token is None or (expected_token in norm)
        return intent_ok, slot_ok
    if category == "silence":
        return len(norm.strip()) == 0, True
    return False, False


def make_silence_wav(out_path: str, duration_sec: float = 0.8, sample_rate: int = 16000) -> None:
    samples = np.zeros(int(duration_sec * sample_rate), dtype=np.int16)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    sorted_vals = sorted(values)
    idx = int(round((len(sorted_vals) - 1) * p))
    return sorted_vals[max(0, min(len(sorted_vals) - 1, idx))]


def main() -> None:
    cfg = SpeechServiceConfig()
    backend = FasterWhisperBackend(cfg)
    piper_ready = is_piper_available(cfg)

    process = psutil.Process(os.getpid())
    mem_before_mb = process.memory_info().rss / (1024 * 1024)

    t_load0 = time.perf_counter()
    backend.warmup()
    model_load_ms = (time.perf_counter() - t_load0) * 1000.0
    mem_after_load_mb = process.memory_info().rss / (1024 * 1024)

    fixtures = [
        {"id": "syn_01", "reference_text": "मेरी पेंशन तीन महीने से नहीं आई", "category": "complaint", "expected_token": "तीन"},
        {"id": "syn_02", "reference_text": "मेरी पेंशन नहीं आ रही है", "category": "complaint", "expected_token": None},
        {"id": "syn_03", "reference_text": "तीन महीने हो गए पैसा नहीं मिला", "category": "complaint", "expected_token": "तीन"},
        {"id": "syn_04", "reference_text": "पेंशन का पैसा बंद हो गया है", "category": "complaint", "expected_token": None},
        {"id": "syn_05", "reference_text": "मुझे चार महीने से पेंशन नहीं मिली", "category": "complaint", "expected_token": "चार"},
        {"id": "syn_06", "reference_text": "मेरी वृद्धा पेंशन दो महीने से रुकी है", "category": "complaint", "expected_token": "दो"},
        {"id": "syn_07", "reference_text": "पांच महीने से पेंशन नहीं मिली है", "category": "complaint", "expected_token": "पांच"},
        {"id": "syn_08", "reference_text": "गया", "category": "district", "expected_token": "गया"},
        {"id": "syn_09", "reference_text": "मैं पटना जिले से हूँ", "category": "district", "expected_token": "पटना"},
        {"id": "syn_10", "reference_text": "भागलपुर से हूँ", "category": "district", "expected_token": "भागलपुर"},
        {"id": "syn_11", "reference_text": "दरभंगा जिला", "category": "district", "expected_token": "दरभंगा"},
        {"id": "syn_12", "reference_text": "मुजफ्फरपुर", "category": "district", "expected_token": "मुजफ्फरपुर"},
        {"id": "syn_13", "reference_text": "नालंदा", "category": "district", "expected_token": "नालंदा"},
        {"id": "syn_14", "reference_text": "पूर्णिया", "category": "district", "expected_token": "पूर्णिया"},
        {"id": "syn_15", "reference_text": "हाँ", "category": "status", "expected_token": None},
        {"id": "syn_16", "reference_text": "नहीं", "category": "status", "expected_token": None},
        {"id": "syn_17", "reference_text": "पता नहीं", "category": "status", "expected_token": "पता"},
        {"id": "syn_18", "reference_text": "मुझे पता नहीं", "category": "status", "expected_token": "पता"},
        {"id": "syn_19", "reference_text": "नहीं चेक किया", "category": "status", "expected_token": "नहीं"},
        {"id": "syn_20", "reference_text": "हाँ सही है", "category": "status", "expected_token": None},
    ]

    results = []
    latencies: list[float] = []
    wers: list[float] = []
    intent_hits: list[int] = []
    slot_hits: list[int] = []

    with tempfile.TemporaryDirectory() as tmpdir:
        silence_wav = os.path.join(tmpdir, "silence.wav")
        make_silence_wav(silence_wav)
        s_res = backend.transcribe(Path(silence_wav).read_bytes(), "silence.wav", "hi")
        latencies.append(s_res.latency_ms)
        results.append(
            {
                "id": "syn_silence",
                "source_type": "synthetic_silence",
                "language": "hi",
                "reference_text": "",
                "hypothesis_text": s_res.text,
                "is_silence": s_res.is_silence,
                "wer": 0.0,
                "intent_correct": s_res.is_silence,
                "slot_correct": True,
                "latency_ms": s_res.latency_ms,
            }
        )

        for fx in fixtures:
            if not piper_ready:
                results.append(
                    {
                        "id": fx["id"],
                        "source_type": "synthetic_piper_hindi",
                        "language": "hi",
                        "skipped": True,
                        "reason": "Piper Hindi TTS unavailable",
                    }
                )
                continue

            wav_bytes = synthesize_with_piper(fx["reference_text"], cfg)
            res = backend.transcribe(wav_bytes, f"{fx['id']}.wav", "hi")
            wer = compute_wer(fx["reference_text"], res.text)
            intent_ok, slot_ok = evaluate_utterance(
                res.text, fx["category"], fx["expected_token"]
            )
            latencies.append(res.latency_ms)
            wers.append(wer)
            intent_hits.append(1 if intent_ok else 0)
            slot_hits.append(1 if slot_ok else 0)

            results.append(
                {
                    "id": fx["id"],
                    "source_type": "synthetic_piper_hindi",
                    "language": "hi",
                    "reference_text": fx["reference_text"],
                    "hypothesis_text": res.text,
                    "is_silence": res.is_silence,
                    "wer": round(wer, 4),
                    "intent_correct": intent_ok,
                    "slot_correct": slot_ok,
                    "latency_ms": res.latency_ms,
                }
            )

    peak_mem_mb = process.memory_info().rss / (1024 * 1024)
    summary = {
        "backend": backend.name,
        "model_id": cfg.whisper_model_id,
        "compute_type": cfg.whisper_compute_type,
        "device": cfg.whisper_device,
        "model_load_ms": round(model_load_ms, 2),
        "memory_before_mb": round(mem_before_mb, 2),
        "memory_after_load_mb": round(mem_after_load_mb, 2),
        "peak_memory_mb": round(peak_mem_mb, 2),
        "real_human_sample_count": 0,
        "synthetic_piper_hindi_count": len(wers),
        "mean_wer_non_silence": round(statistics.mean(wers), 4) if wers else None,
        "intent_accuracy": round(statistics.mean(intent_hits), 4) if intent_hits else None,
        "slot_accuracy": round(statistics.mean(slot_hits), 4) if slot_hits else None,
        "mean_latency_ms": round(statistics.mean(latencies), 2) if latencies else None,
        "p50_latency_ms": round(percentile(latencies, 0.50), 2) if latencies else None,
        "p95_latency_ms": round(percentile(latencies, 0.95), 2) if latencies else None,
        "max_latency_ms": round(max(latencies), 2) if latencies else None,
        "samples": results,
    }

    out_path = REPO_ROOT / "docs" / "BENCHMARK_RESULTS.json"
    out_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
