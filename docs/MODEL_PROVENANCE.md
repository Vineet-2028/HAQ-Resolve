# Model and Audio Provenance

| Item | Role | Source / configuration | Data handling |
| --- | --- | --- | --- |
| Faster Whisper small | Local speech-to-text model | `Systran/faster-whisper-small`, CPU, int8 by default; cached by Hugging Face under configured `HF_HOME` | Uploaded audio is processed by the local speech service and is not intentionally retained. Fresh installations need to download weights. The configured model revision is not immutable yet. |
| Piper `hi_IN-rohan-medium` | Optional Hindi text-to-speech voice | Retrieved from Piper voice repository/cache when available | Voice files are not guaranteed in a clean installation. The output is generated audio; review IndicTTS terms for the model and bundled prompt WAVs. |
| Browser speech synthesis | Fallback speech output where supported | Browser-provided engine | Voice availability and pronunciation depend on the browser and operating system. |
| Public prompt WAVs | Pre-recorded Hindi prompt playback | `public/audio/prompts/` | Included application audio. Record and preserve exact speaker/production and license provenance before external distribution. |

No raw beneficiary audio corpus was used for this Phase 6 validation. The physical microphone results in the report are user-reported from Phase 5.5. The bundled prompt WAVs are not an ASR accuracy benchmark.
