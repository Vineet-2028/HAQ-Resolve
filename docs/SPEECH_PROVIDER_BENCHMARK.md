# Speech Provider Benchmark

## Decision

Keep local Faster Whisper Small as the no-key ASR path, with explicit Hindi and English hints and `auto` for mixed-language turns. Keep current bundled/local/browser TTS. Do not send audio to hosted providers by default.

| Option | Evidence and trade-off | Sprint result |
|---|---|---|
| Faster Whisper Small, local CPU INT8 | Existing privacy-preserving, no-key path. Hindi retry is available after an Urdu-script mismatch. Model cold start and turn latency depend on the user's hardware. | Retained; no reproducible real-audio provider benchmark was available. |
| Sarvam Saaras v4 | Official docs list Hindi, English, and Maithili, and document real-time streaming. Bhojpuri is not listed as a separate language code. Hosted audio use requires explicit user disclosure/consent and credentials. | Researched only; no key, audio transfer, or latency claim. |
| Existing bundled prompts and optional local TTS | Avoids external audio transfer; bundled prompts can respond immediately. Dynamic output depends on available local Piper/browser Hindi voice. | Retained; physical playback not verified. |
| Sarvam Bulbul v4 Flash | Official docs describe Hindi, English, code-mixed Hinglish, and streaming options. Requires hosted provider setup and consent. | Researched only; not integrated or timed. |

Sources: [Saaras language codes](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes), [Saaras overview](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview), [Bulbul best practices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices).

## Coverage limits

Hindi and Hinglish are supported through the configured local recognition and intent paths. English has an explicit ASR hint. Maithili has an official Saaras language code, but no human or real-audio evaluation was performed here. Bhojpuri has phrase handling in the existing app, but no claim of independent ASR fluency is made. A remaining Urdu-script result is rejected rather than blindly transliterated or interpreted.
