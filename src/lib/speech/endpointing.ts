/** Conservative VAD thresholds for short replies and slower speech. */
export const SPEECH_ENDPOINTING = {
  speechStartRms: 0.008,
  speechEndRms: 0.0055,
  silenceMs: 1_500,
  minimumSpeechMs: 350,
  initialSilenceMs: 10_000,
} as const;

export type EndpointDecision = "continue" | "speech" | "end" | "no-speech";

/** Stateful RMS endpoint detector, separated for deterministic fixture testing. */
export class SpeechEndpointDetector {
  private hasSpeech = false;
  private firstSpeechAt: number | null = null;
  private silenceStartedAt: number | null = null;

  constructor(private readonly options = SPEECH_ENDPOINTING) {}

  observe(rms: number, elapsedMs: number): EndpointDecision {
    if (!this.hasSpeech && rms >= this.options.speechStartRms) {
      this.hasSpeech = true;
      this.firstSpeechAt = elapsedMs;
      this.silenceStartedAt = null;
      return "speech";
    }

    if (!this.hasSpeech) {
      return elapsedMs >= this.options.initialSilenceMs ? "no-speech" : "continue";
    }

    if (rms <= this.options.speechEndRms) {
      this.silenceStartedAt ??= elapsedMs;
      const spokeFor = elapsedMs - (this.firstSpeechAt ?? elapsedMs);
      if (
        spokeFor >= this.options.minimumSpeechMs &&
        elapsedMs - this.silenceStartedAt >= this.options.silenceMs
      ) {
        return "end";
      }
    } else {
      this.silenceStartedAt = null;
    }
    return "continue";
  }
}

export function isLikelyUrduScriptMismatch(text: string): boolean {
  const arabicLetters = text.match(/[\u0600-\u06FF\u0750-\u077F]/g)?.length ?? 0;
  const devanagariLetters = text.match(/[\u0900-\u097F]/g)?.length ?? 0;
  return arabicLetters >= 2 && arabicLetters > devanagariLetters;
}
