# Human speech test protocol

Status: NOT TESTED in this sprint. The existing evaluation sets are synthetic text, not human speech.

## Consent and setup

Recruit adult volunteers only; explain that this is a prototype, audio is sent to the local/configured transcription service, no service/payment record is checked, and participation is optional. Do not collect names, benefit IDs, bank/Aadhaar details, or real case records. Use a quiet room, a test device, and a synthetic scenario. Ask permission before recording; if permission is not given, do not record.

## Trial steps

1. Record only the minimum utterance needed; assign a random speaker code and language/variety.
2. Have the speaker or a qualified reviewer write the exact intended words/facts. Store transcript and audio separately from identity; delete audio after adjudication unless renewed consent covers retention.
3. Run the app without editing the transcript; capture ASR text, parsed fact, clarification decision, critical false acceptance, and task outcome.
4. Record end-to-end latency and recovery after a deliberate service outage, mic denial, and TTS unavailability.
5. Have a second reviewer label disagreements. Report by language and speaker, with speaker-separated splits; never put personal content in public fixtures.

## Required metrics

Speaker count; language/variety; exact utterance; ASR transcript; intended fact; parsed fact; clarification needed; critical false acceptance; task completion; correction count; service/model; device/browser; median and p95 latency. Report denominators and exclusions. Keep untested cells labeled NOT TESTED.
