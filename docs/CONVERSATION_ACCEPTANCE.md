# Conversation Acceptance

## Implemented and covered with deterministic checks

- Explicit “Start voice conversation” consent button; capture never starts automatically.
- A capable local-service session reopens capture after each completed response and can be paused using the visible pause control.
- Clear recognized input advances without an extra transcript confirmation. Existing grouped high-risk confirmation and correction remain in the reducer.
- A brief in-sentence pause resets the endpoint silence timer; a short utterance ends after sustained silence. Initial silence returns a recovery message.
- STOP phrases are exact and do not consume ordinary statements such as “मेरी पेंशन बंद हो गई”.
- Urdu/Arabic-script output is detected and not committed; auto mode retries once with Hindi.
- Each active transcription can be aborted/invalidated when the user pauses, changes state, or reaches sensitive portal entry.
- Sensitive portal identifier entry pauses voice capture. The beneficiary enters private information directly on the official service.
- Existing portal guide and SahayataSetu components remain in the application.

## Not established by this automated suite

- Audio barge-in while TTS is speaking. The visible pause control is available; reliable full-duplex echo-resistant barge-in needs device testing.
- Real Hindi, Hinglish, Bhojpuri, or Maithili speaker accuracy, including numbers and negation.
- Audible speaker output on a physical browser/device.
- Every Phase 10–12 scenario in the supplied brief; full voice integration depends on mocked browser audio and is not equivalent to human audio evaluation.

The attached mission is visibly truncated after Phase 10 test items 1 and 2. This document records only verified acceptance behavior, not missing requirements.
