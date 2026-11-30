# HAQ Resolve — Phase 1.5 Speech Model Evaluation

## 1. ARTPARK-IISc/SraVaani-1.0 Investigation

- **Repository:** `ARTPARK-IISc/SraVaani-1.0` (Hugging Face)
- **License:** MIT License
- **Gated Access:** Yes — the Hugging Face model repository is gated and requires logging in, accepting model-card access conditions, and authenticating with an `HF_TOKEN`.
- **Official ONNX Distribution:** The official upstream repository distributes PyTorch/TorchScript weights rather than an un-gated official ONNX runtime package (community ONNX exports exist separately).
- **Target Languages (Hindi, Bhojpuri, Maithili, Magahi, Angika, Bajjika):** While SraVaani-1.0 targets Indian languages, requiring gated credentials violates the Phase 1.5 requirement: *"Do not make gated model credentials mandatory."*
- **Decision:** Implemented an explicit, opt-in `SraVaaniBackend` (`ASR_BACKEND=sravaani` + `HF_TOKEN`) that never loads by default and fails cleanly with an actionable message if `HF_TOKEN` is absent.

## 2. Default Credential-Free Baseline: Faster Whisper Small (CPU INT8)

- **Model:** `Systran/faster-whisper-small` (`compute_type="int8"`, `device="cpu"`, `faster-whisper==1.1.1`)
- **Credentials Required:** None (public Hugging Face download, cached in `hf_model_cache` Docker volume).
- **Single-Model Memory Policy:** Only one ASR backend is instantiated per process (`build_backend()` in `app/main.py`). Both heavy models are never loaded simultaneously.
- **Privacy & Non-Retention:** Uploaded audio is written only to a short-lived temporary file for decoding and immediately deleted in a `finally:` block (`retains_audio: false`). No transcripts or audio files are persisted.

## 3. TTS Investigation (Bundled Prompts + Piper Hindi TTS + Browser Fallback)

- **Bundled Static Prompts:** `UnifiedTtsManager` checks `public/audio/prompts/` for pre-recorded/bundled Hindi prompts first (zero runtime latency).
- **Piper Hindi TTS (`hi_IN-rohan-medium`):** The [voice model card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/rohan/medium/MODEL_CARD) identifies the Hindi Mono Male IndicTTS database and links the [IIT Madras IndicTTS license](https://www.iitm.ac.in/donlab/indictts/downloads/license.pdf). The IITM license permits copying, modification, and distribution of derivative works, requires retaining the stated copyright notice, and sets conditions when selling a derivative work to a third party. The Piper repository itself reports MIT metadata, but that does not replace the dataset license linked by this voice card. The earlier `CC BY-NC-SA` / non-commercial summary was not supported by the linked IITM license and is corrected here. Before distributing the model or generated voice assets, include the IITM notice and review the source terms. Optional `/v1/tts` endpoint is provided in `services/speech-service/app/tts.py` when `PIPER_MODEL_PATH` is explicitly configured.
- **Browser `SpeechSynthesis` Fallback:** Used automatically when bundled audio or Piper TTS is not configured, with honest disclosure when no `hi-IN` voice is installed on the user's device.

## 4. Reproducible Benchmark Results

Run via:
```bash
services/speech-service/.venv/Scripts/python.exe services/speech-service/benchmarks/benchmark_asr.py
```
Results are written to `docs/BENCHMARK_RESULTS.json` with `source_type` explicitly distinguishing `real_recorded_sample` from `synthetic_fixture`.
