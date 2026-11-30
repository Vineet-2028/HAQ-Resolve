export interface VoiceLatencySample {
  recordingMs?: number;
  asrRoundTripMs?: number;
  interpretationMs?: number;
  speechEndToFirstAudioMs?: number;
  speechEndToNextListenMs?: number;
}

export interface VoiceLatencySummary {
  sampleCount: number;
  p50: VoiceLatencySample;
  p95: VoiceLatencySample;
}

export function summarizeVoiceLatency(samples: VoiceLatencySample[]): VoiceLatencySummary {
  const percentile = (key: keyof VoiceLatencySample, p: number): number | undefined => {
    const values = samples.map((sample) => sample[key]).filter((value): value is number => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
    if (!values.length) return undefined;
    return values[Math.max(0, Math.ceil(values.length * p) - 1)];
  };
  const summarizeAt = (p: number): VoiceLatencySample => ({
    recordingMs: percentile("recordingMs", p),
    asrRoundTripMs: percentile("asrRoundTripMs", p),
    interpretationMs: percentile("interpretationMs", p),
    speechEndToFirstAudioMs: percentile("speechEndToFirstAudioMs", p),
    speechEndToNextListenMs: percentile("speechEndToNextListenMs", p),
  });
  return { sampleCount: samples.length, p50: summarizeAt(0.5), p95: summarizeAt(0.95) };
}
