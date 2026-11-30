export type SynthesisStatus = "idle" | "speaking" | "unsupported";
export type PlaybackCompletion = "completed" | "cancelled" | "interrupted" | "failed" | "unavailable";
export type SpeechLanguage = "hi" | "en";

export interface SelectedSpeechVoice {
  name: string;
  lang: string;
}

export interface SynthesisCallbacks {
  onStatusChange?: (status: SynthesisStatus) => void;
  onVoiceAvailabilityChange?: (hasHindiVoice: boolean) => void;
  onVoiceSelected?: (voice: SelectedSpeechVoice) => void;
  onPlaybackError?: (reason: string) => void;
  isMicActive?: () => boolean;
  onPlaybackComplete?: (result: PlaybackCompletion) => void;
}

export interface SpeakResult {
  /** True only after the synthesis engine fires the utterance onstart event. */
  started: boolean;
  reason?:
    | "unsupported"
    | "mic-active"
    | "no-hindi-voice"
    | "no-compatible-voice"
    | "empty-text"
    | "cancelled"
    | "start-timeout"
    | "speech-failed";
  messageHindi?: string;
}

const VOICE_DISCOVERY_TIMEOUT_MS = 1_500;
const SPEECH_START_TIMEOUT_MS = 5_000;
const SPEECH_WATCHDOG_MIN_MS = 15_000;
const SPEECH_WATCHDOG_MAX_MS = 120_000;
const GOOGLE_HINDI_VOICE_NAME = "Google हिन्दी";

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function voiceMatchesLanguage(voice: SpeechSynthesisVoice, language: SpeechLanguage): boolean {
  return voice.lang.toLowerCase().startsWith(language === "hi" ? "hi" : "en");
}

export class WebSpeechSynthesisAdapter {
  private lastMessage = "";
  private lastLanguage: SpeechLanguage = "hi";
  private status: SynthesisStatus = "idle";
  private isDisposed = false;
  private readonly callbacks: SynthesisCallbacks;
  private voicesChangedHandler: (() => void) | null = null;
  private voiceInventory: SpeechSynthesisVoice[] = [];
  private readonly selectedVoices = new Map<SpeechLanguage, SpeechSynthesisVoice>();
  private operationId = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeUtteranceId: number | null = null;
  private activePlaybackStarted = false;
  private activeStartTimer: ReturnType<typeof setTimeout> | null = null;
  private activeWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private activeStartResolver: ((result: SpeakResult) => void) | null = null;
  private voiceDiscoveryController: AbortController | null = null;

  constructor(callbacks: SynthesisCallbacks = {}) {
    this.callbacks = callbacks;
    if (!isSpeechSynthesisSupported()) {
      this.status = "unsupported";
      this.callbacks.onVoiceAvailabilityChange?.(false);
      return;
    }

    // Voice enumeration is safe here because this adapter is created from a client effect.
    this.refreshVoiceInventory(true);
    this.voicesChangedHandler = () => {
      if (this.isDisposed) return;
      this.refreshVoiceInventory(true);
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", this.voicesChangedHandler);
  }

  isSupported(): boolean {
    return isSpeechSynthesisSupported();
  }

  getStatus(): SynthesisStatus {
    return this.status;
  }

  private refreshVoiceInventory(notify: boolean): SpeechSynthesisVoice[] {
    if (!isSpeechSynthesisSupported()) return [];
    try {
      this.voiceInventory = window.speechSynthesis.getVoices();
    } catch {
      this.voiceInventory = [];
    }
    // Re-rank after inventory changes so a newly loaded Google हिन्दी voice wins.
    this.selectedVoices.clear();
    if (notify) {
      this.callbacks.onVoiceAvailabilityChange?.(
        this.voiceInventory.some((voice) => voiceMatchesLanguage(voice, "hi"))
      );
    }
    return this.voiceInventory;
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.refreshVoiceInventory(false);
  }

  private selectVoice(language: SpeechLanguage, voices = this.getAvailableVoices()): SpeechSynthesisVoice | null {
    const cached = this.selectedVoices.get(language);
    if (cached && voices.includes(cached) && voiceMatchesLanguage(cached, language)) return cached;

    const candidates = voices.filter((voice) => voiceMatchesLanguage(voice, language));
    let selected: SpeechSynthesisVoice | undefined;
    if (language === "hi") {
      selected =
        candidates.find((voice) => voice.name.trim() === GOOGLE_HINDI_VOICE_NAME && voice.lang.toLowerCase() === "hi-in") ??
        candidates.find((voice) => voice.lang.toLowerCase() === "hi-in") ??
        candidates.find((voice) => voice.lang.toLowerCase().startsWith("hi-")) ??
        candidates[0];
    } else {
      selected =
        candidates.find((voice) => voice.lang.toLowerCase() === "en-in") ??
        candidates.find((voice) => voice.default) ??
        candidates.find((voice) => voice.lang.toLowerCase() === "en-us") ??
        candidates.find((voice) => voice.lang.toLowerCase().startsWith("en-")) ??
        candidates[0];
    }
    if (selected) this.selectedVoices.set(language, selected);
    return selected ?? null;
  }

  getHindiVoices(): SpeechSynthesisVoice[] {
    return this.getAvailableVoices().filter((voice) => voiceMatchesLanguage(voice, "hi"));
  }

  getEnglishVoices(): SpeechSynthesisVoice[] {
    return this.getAvailableVoices().filter((voice) => voiceMatchesLanguage(voice, "en"));
  }

  hasHindiVoice(): boolean {
    return this.selectVoice("hi") !== null;
  }

  private async waitForVoice(
    language: SpeechLanguage,
    signal: AbortSignal,
    timeoutMs = VOICE_DISCOVERY_TIMEOUT_MS
  ): Promise<SpeechSynthesisVoice | null> {
    const immediate = this.selectVoice(language);
    if (immediate || !isSpeechSynthesisSupported() || signal.aborted) return immediate;

    return new Promise((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = (voice: SpeechSynthesisVoice | null) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        window.speechSynthesis.removeEventListener?.("voiceschanged", onVoicesChanged);
        signal.removeEventListener("abort", onAbort);
        resolve(voice);
      };
      const onVoicesChanged = () => {
        const voice = this.selectVoice(language, this.refreshVoiceInventory(false));
        if (voice) finish(voice);
      };
      const onAbort = () => finish(null);

      window.speechSynthesis.addEventListener?.("voiceschanged", onVoicesChanged);
      signal.addEventListener("abort", onAbort, { once: true });
      // Check once more after registering to avoid missing a voiceschanged race.
      const afterSubscribe = this.selectVoice(language);
      if (afterSubscribe) {
        finish(afterSubscribe);
        return;
      }
      timer = setTimeout(() => finish(this.selectVoice(language)), timeoutMs);
    });
  }

  private setStatus(next: SynthesisStatus): void {
    this.status = next;
    if (!this.isDisposed) this.callbacks.onStatusChange?.(next);
  }

  private clearPlaybackTimers(): void {
    if (this.activeStartTimer) clearTimeout(this.activeStartTimer);
    if (this.activeWatchdogTimer) clearTimeout(this.activeWatchdogTimer);
    this.activeStartTimer = null;
    this.activeWatchdogTimer = null;
  }

  private finishUtterance(operationId: number, completion: PlaybackCompletion): void {
    if (operationId !== this.operationId || this.activeUtteranceId !== operationId) return;
    const started = this.activePlaybackStarted;
    const resolveStart = this.activeStartResolver;
    this.clearPlaybackTimers();
    this.activeUtterance = null;
    this.activeUtteranceId = null;
    this.activePlaybackStarted = false;
    this.activeStartResolver = null;
    this.setStatus("idle");

    if (started) {
      this.callbacks.onPlaybackComplete?.(completion);
    } else {
      resolveStart?.({
        started: false,
        reason: completion === "cancelled" ? "cancelled" : "speech-failed",
        messageHindi: "संदेश आवाज़ में शुरू नहीं हो सका। कृपया स्क्रीन पर लिखा संदेश पढ़ें।",
      });
    }
  }

  async speak(text: string, language: SpeechLanguage = "hi"): Promise<SpeakResult> {
    const trimmed = text.trim();
    if (!trimmed) return { started: false, reason: "empty-text" };
    this.lastMessage = trimmed;
    this.lastLanguage = language;

    if (!isSpeechSynthesisSupported()) {
      this.setStatus("unsupported");
      return { started: false, reason: "unsupported", messageHindi: "इस ब्राउज़र में आवाज़ में पढ़कर सुनाने की सुविधा उपलब्ध नहीं है।" };
    }
    if (this.callbacks.isMicActive?.()) {
      return { started: false, reason: "mic-active", messageHindi: "माइक्रोफ़ोन चालू होने पर बोलकर सुनाना रोका गया है।" };
    }

    this.stop(false);
    const operationId = this.operationId;
    const discovery = new AbortController();
    this.voiceDiscoveryController = discovery;
    const selectedVoice = await this.waitForVoice(language, discovery.signal);
    if (this.voiceDiscoveryController === discovery) this.voiceDiscoveryController = null;
    if (operationId !== this.operationId || this.isDisposed) return { started: false, reason: "cancelled" };

    if (!selectedVoice) {
      const reason = language === "hi" ? "no-hindi-voice" : "no-compatible-voice";
      return {
        started: false,
        reason,
        messageHindi: language === "hi"
          ? "इस ब्राउज़र में हिंदी आवाज़ उपलब्ध नहीं है। कृपया स्क्रीन पर लिखा संदेश पढ़ें।"
          : "इस डिवाइस में उपयुक्त अंग्रेज़ी आवाज़ उपलब्ध नहीं है। कृपया स्क्रीन पर लिखा संदेश पढ़ें।",
      };
    }

    this.callbacks.onVoiceSelected?.({ name: selectedVoice.name, lang: selectedVoice.lang });
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = language === "en" ? "en-IN" : "hi-IN";
    utterance.voice = selectedVoice;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    this.activeUtterance = utterance;
    this.activeUtteranceId = operationId;
    this.activePlaybackStarted = false;

    return new Promise<SpeakResult>((resolve) => {
      this.activeStartResolver = resolve;
      this.activeStartTimer = setTimeout(() => {
        if (operationId !== this.operationId || this.activeUtteranceId !== operationId) return;
        this.clearPlaybackTimers();
        this.activeUtterance = null;
        this.activeUtteranceId = null;
        this.activeStartResolver = null;
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore a browser cancellation failure; text remains visible.
        }
        this.setStatus("idle");
        resolve({ started: false, reason: "start-timeout", messageHindi: "आवाज़ शुरू होने में समय लगा। स्क्रीन पर लिखा संदेश देखें।" });
      }, SPEECH_START_TIMEOUT_MS);

      const watchdogMs = Math.max(SPEECH_WATCHDOG_MIN_MS, Math.min(SPEECH_WATCHDOG_MAX_MS, trimmed.length * 180));
      this.activeWatchdogTimer = setTimeout(() => {
        if (operationId !== this.operationId || this.activeUtteranceId !== operationId) return;
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore a browser cancellation failure.
        }
        this.finishUtterance(operationId, "failed");
      }, watchdogMs);

      utterance.onstart = () => {
        if (operationId !== this.operationId || this.activeUtteranceId !== operationId || this.isDisposed) return;
        this.activePlaybackStarted = true;
        if (this.activeStartTimer) clearTimeout(this.activeStartTimer);
        this.activeStartTimer = null;
        this.setStatus("speaking");
        this.activeStartResolver?.({ started: true });
        this.activeStartResolver = null;
      };
      utterance.onend = () => this.finishUtterance(operationId, "completed");
      utterance.onerror = (event) => {
        const completion: PlaybackCompletion = event.error === "canceled"
          ? "cancelled"
          : event.error === "interrupted"
            ? "interrupted"
            : "failed";
        this.finishUtterance(operationId, completion);
        this.callbacks.onPlaybackError?.(event.error || completion);
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        this.finishUtterance(operationId, "failed");
      }
    });
  }

  repeatLast(): Promise<SpeakResult> {
    return this.speak(this.lastMessage, this.lastLanguage);
  }

  stop(notify = true): void {
    const wasSpeaking = this.activePlaybackStarted && this.activeUtterance !== null;
    const wasWaitingToStart = this.activeUtterance !== null && !this.activePlaybackStarted;
    this.operationId += 1;
    this.voiceDiscoveryController?.abort();
    this.voiceDiscoveryController = null;

    const resolveStart = this.activeStartResolver;
    this.clearPlaybackTimers();
    this.activeUtterance = null;
    this.activeUtteranceId = null;
    this.activePlaybackStarted = false;
    this.activeStartResolver = null;

    if (wasSpeaking || wasWaitingToStart) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancellation failures.
      }
      this.setStatus("idle");
    }
    if (wasWaitingToStart) resolveStart?.({ started: false, reason: "cancelled" });
    if (notify && wasSpeaking) this.callbacks.onPlaybackComplete?.("cancelled");
  }

  dispose(): void {
    this.isDisposed = true;
    this.stop(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window && this.voicesChangedHandler) {
      window.speechSynthesis.removeEventListener?.("voiceschanged", this.voicesChangedHandler);
    }
    this.voicesChangedHandler = null;
  }
}
