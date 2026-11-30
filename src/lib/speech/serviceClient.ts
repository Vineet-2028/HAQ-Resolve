export interface ServiceTranscriptionResult {
  ok: boolean;
  text: string;
  isSilence: boolean;
  serverUnavailable: boolean;
  latencyMs?: number;
  backend?: string;
  modelId?: string;
  timingBreakdown?: Record<string, number>;
  errorHindi?: string;
}

export type SpeechServiceReadiness = "ready" | "loading" | "error" | "unavailable";

export interface SpeechServiceHealth {
  available: boolean;
  readiness: SpeechServiceReadiness;
  backend?: string;
  modelId?: string;
  modelError?: string;
  retainsAudio?: boolean;
}

export async function checkSpeechServiceHealth(
  timeoutMs = 2500
): Promise<SpeechServiceHealth> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("/api/speech/health", {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      status?: string;
      backend?: string;
      model_id?: string;
      model_status?: string;
      model_error?: string | null;
      retains_audio?: boolean;
    };
    const readiness: SpeechServiceHealth["readiness"] = data.model_status === "error"
      ? "error"
      : data.model_status === "loading"
        ? "loading"
        : res.ok && data.status === "ok" && data.model_status === "ready"
          ? "ready"
          : "unavailable";
    return {
      available: readiness === "ready",
      readiness,
      backend: data.backend,
      modelId: data.model_id,
      modelError: data.model_error ?? undefined,
      retainsAudio: data.retains_audio,
    };
  } catch {
    return { available: false, readiness: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

function extensionForMime(mimeType: string): string {
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mp4")) return "mp4";
  return "webm";
}

export async function transcribeAudioWithService(
  blob: Blob,
  options: { timeoutMs?: number; languageHint?: string; signal?: AbortSignal } = {}
): Promise<ServiceTranscriptionResult> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const languageHint = options.languageHint ?? "auto";

  const formData = new FormData();
  const ext = extensionForMime(blob.type);
  formData.append("file", blob, `recording.${ext}`);
  formData.append("language_hint", languageHint);

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const requestStarted = performance.now();

  try {
    const res = await fetch("/api/speech/transcribe", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      is_silence?: boolean;
      latency_ms?: number;
      backend?: string;
      model_id?: string;
      serverUnavailable?: boolean;
      detail?: string;
      timing_breakdown?: Record<string, number>;
    };

    if (res.status === 503 || data.serverUnavailable) {
      return {
        ok: false,
        text: "",
        isSilence: false,
        serverUnavailable: true,
        errorHindi:
          "स्पीच सेवा अभी उपलब्ध नहीं है। आप नीचे लिखकर या ब्राउज़र माइक से जवाब दे सकते हैं।",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        text: "",
        isSilence: false,
        serverUnavailable: false,
        errorHindi:
          "आवाज़ प्रोसेस करने में समस्या हुई। कृपया दोबारा बोलें या नीचे लिखें।",
      };
    }

    const text = (data.text ?? "").trim();
    const isSilence = Boolean(data.is_silence) || text.length === 0;

    return {
      ok: true,
      text,
      isSilence,
      serverUnavailable: false,
      latencyMs: data.latency_ms,
      backend: data.backend,
      modelId: data.model_id,
      timingBreakdown: {
        ...(data.timing_breakdown ?? {}),
        client_round_trip_ms: Number((performance.now() - requestStarted).toFixed(2)),
      },
      errorHindi: isSilence
        ? "कोई आवाज़ सुनाई नहीं दी। कृपया फिर से साफ बोलें या नीचे लिखें।"
        : undefined,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      text: "",
      isSilence: false,
      serverUnavailable: !isAbort,
      errorHindi: isAbort
        ? "आवाज़ समझने में समय सीमा पूरी हो गई। कृपया छोटा संदेश बोलें या नीचे लिखें।"
        : "स्पीच सेवा से संपर्क नहीं हो सका। कृपया नीचे लिखकर भेजें।",
    };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }
}
