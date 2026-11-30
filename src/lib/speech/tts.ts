import {
  type SelectedSpeechVoice,
  type SpeakResult,
  type SynthesisCallbacks,
  type SynthesisStatus,
  WebSpeechSynthesisAdapter,
} from "./synthesis";

export interface TtsProvider {
  speak(text: string, promptKey?: string): Promise<SpeakResult>;
  stop(): void;
  getStatus(): SynthesisStatus;
  dispose(): void;
}

export const BUNDLED_PROMPT_AUDIO: Record<string, string> = {
  welcome: "/audio/prompts/welcome.wav",
  complaint: "/audio/prompts/complaint.wav",
  district: "/audio/prompts/district.wav",
  statusCheck: "/audio/prompts/status_check.wav",
  guidanceCheckPortal: "/audio/prompts/guidance_check_portal.wav",
  guidanceAlreadyChecked: "/audio/prompts/guidance_already_checked.wav",
};

const BUNDLED_PROMPT_TEXT: Record<string, string> = {
  welcome: "नमस्ते। बोलकर अपनी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।",
  complaint: "अपनी पेंशन से जुड़ी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।",
  district: "आप बिहार के किस जिले में रहते हैं?",
  statusCheck: "क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?",
  guidanceCheckPortal: "HAQ आपके व्यक्तिगत पेंशन रिकॉर्ड नहीं देख सकता। अगला सही कदम यह है कि आप बिहार सरकार के आधिकारिक ई-लाभार्थी पोर्टल पर अपना पेमेंट स्टेटस देखें।",
  guidanceAlreadyChecked: "अगर आप पहले ही स्टेटस देख चुके हैं, तो विस्तृत सलाह अभी इस चरण में उपलब्ध नहीं है। आप आधिकारिक ई-लाभार्थी पोर्टल दोबारा देख सकते हैं या नई जानकारी के साथ फिर से शुरू कर सकते हैं।",
};

function isEnglishOnlyText(text: string): boolean {
  return /[A-Za-z]/.test(text) && !/[\u0900-\u097F]/.test(text);
}

export class UnifiedTtsManager implements TtsProvider {
  private readonly browserTts: WebSpeechSynthesisAdapter;
  private readonly callbacks: SynthesisCallbacks;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioEpoch: number | null = null;
  private currentObjectUrl: string | null = null;
  private activeFetchController: AbortController | null = null;
  private readonly preloadedAudios: Map<string, HTMLAudioElement> = new Map();
  private status: SynthesisStatus = "idle";
  private isDisposed = false;
  private playbackEpoch = 0;

  constructor(callbacks: SynthesisCallbacks = {}) {
    this.callbacks = callbacks;
    this.browserTts = new WebSpeechSynthesisAdapter({
      ...callbacks,
      onStatusChange: (next) => {
        this.status = next;
        callbacks.onStatusChange?.(next);
      },
      onVoiceSelected: (voice: SelectedSpeechVoice) => callbacks.onVoiceSelected?.(voice),
      onPlaybackError: (reason) => callbacks.onPlaybackError?.(reason),
    });
  }

  getStatus(): SynthesisStatus {
    return this.status;
  }

  private setStatus(next: SynthesisStatus): void {
    this.status = next;
    if (!this.isDisposed) {
      this.callbacks.onStatusChange?.(next);
    }
  }

  private revokeObjectUrl(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  private playAudioUrl(url: string, isObjectUrl = false, epoch = this.playbackEpoch): Promise<boolean> {
    if (typeof window === "undefined" || typeof Audio === "undefined") {
      if (isObjectUrl) URL.revokeObjectURL(url);
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      if (this.isDisposed || epoch !== this.playbackEpoch || this.callbacks.isMicActive?.()) {
        if (isObjectUrl) URL.revokeObjectURL(url);
        resolve(false);
        return;
      }

      if (this.currentAudio) this.currentAudio.pause();
      if (isObjectUrl) {
        this.currentObjectUrl = url;
      }

      const audio = new Audio(url);
      let playbackStarted = false;
      this.currentAudio = audio;
      this.currentAudioEpoch = epoch;

      audio.onended = () => {
        if (epoch !== this.playbackEpoch) return;
        this.currentAudio = null;
        this.currentAudioEpoch = null;
        this.revokeObjectUrl();
        this.setStatus("idle");
        this.callbacks.onPlaybackComplete?.("completed");
      };

      audio.onerror = () => {
        if (epoch !== this.playbackEpoch) return;
        if (!playbackStarted) return;
        this.currentAudio = null;
        this.currentAudioEpoch = null;
        this.revokeObjectUrl();
        this.setStatus("idle");
        this.callbacks.onPlaybackComplete?.("failed");
        resolve(false);
      };

      audio
        .play()
        .then(() => {
          playbackStarted = true;
          if (epoch === this.playbackEpoch && !this.isDisposed) this.setStatus("speaking");
          resolve(true);
        })
        .catch(() => {
          if (epoch !== this.playbackEpoch) return;
          this.currentAudio = null;
          this.currentAudioEpoch = null;
          this.revokeObjectUrl();
          this.setStatus("idle");
          resolve(false);
        });
    });
  }

  preloadAllPrompts(): void {
    if (typeof window === "undefined" || typeof Audio === "undefined") return;
    for (const [key, url] of Object.entries(BUNDLED_PROMPT_AUDIO)) {
      if (!this.preloadedAudios.has(key)) {
        try {
          const a = new Audio();
          a.preload = "auto";
          a.src = url;
          this.preloadedAudios.set(key, a);
        } catch {
          // Ignore audio preloading errors
        }
      }
    }
  }

  private async tryPlayBundledAudio(url: string, promptKey?: string, epoch = this.playbackEpoch): Promise<boolean> {
    if (typeof window === "undefined" || typeof Audio === "undefined") {
      return false;
    }
    const preloaded = promptKey ? this.preloadedAudios.get(promptKey) : null;
    if (preloaded) {
      if (epoch !== this.playbackEpoch || this.isDisposed) return false;
      if (this.currentAudio) this.currentAudio.pause();
      this.currentAudio = preloaded;
      this.currentAudioEpoch = epoch;
      let playbackStarted = false;
      preloaded.currentTime = 0;
      preloaded.onended = () => {
        if (epoch !== this.playbackEpoch) return;
        this.currentAudio = null;
        this.currentAudioEpoch = null;
        this.setStatus("idle");
        this.callbacks.onPlaybackComplete?.("completed");
      };
      preloaded.onerror = () => {
        if (epoch !== this.playbackEpoch) return;
        if (!playbackStarted) return;
        this.currentAudio = null;
        this.currentAudioEpoch = null;
        this.setStatus("idle");
        this.callbacks.onPlaybackComplete?.("failed");
      };
      try {
        await preloaded.play();
        playbackStarted = true;
        if (epoch !== this.playbackEpoch) {
          if (this.currentAudio === preloaded && this.currentAudioEpoch === epoch) {
            preloaded.pause();
            this.currentAudio = null;
            this.currentAudioEpoch = null;
          }
          return false;
        }
        this.setStatus("speaking");
        return true;
      } catch {
        if (epoch !== this.playbackEpoch) return false;
        this.currentAudio = null;
        this.currentAudioEpoch = null;
        this.setStatus("idle");
        return false;
      }
    }

    try {
      const headRes = await fetch(url, { method: "HEAD" });
      if (!headRes.ok || epoch !== this.playbackEpoch) {
        return false;
      }
      return await this.playAudioUrl(url, false, epoch);
    } catch {
      return false;
    }
  }

  private async tryPlayPiperTts(text: string, epoch = this.playbackEpoch): Promise<boolean> {
    if (typeof window === "undefined" || typeof fetch === "undefined") {
      return false;
    }
    const controller = new AbortController();
    this.activeFetchController = controller;
    const timer = setTimeout(() => controller.abort(), 10_000);

    try {
      const res = await fetch("/api/speech/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!res.ok || this.isDisposed || epoch !== this.playbackEpoch || this.callbacks.isMicActive?.()) {
        return false;
      }
      const blob = await res.blob();
      if (blob.size === 0 || this.isDisposed || epoch !== this.playbackEpoch) {
        return false;
      }
      const objectUrl = URL.createObjectURL(blob);
      return await this.playAudioUrl(objectUrl, true, epoch);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      if (this.activeFetchController === controller) {
        this.activeFetchController = null;
      }
    }
  }

  async speak(text: string, promptKey?: string): Promise<SpeakResult> {
    const trimmed = text.trim();
    if (!trimmed) {
      return { started: false, reason: "empty-text" };
    }

    if (this.callbacks.isMicActive?.()) {
      return {
        started: false,
        reason: "mic-active",
        messageHindi: "माइक्रोफ़ोन चालू होने पर बोलकर सुनाना रोका गया है।",
      };
    }

    // Never route English-only text through the Hindi Piper model or a Hindi browser voice.
    if (isEnglishOnlyText(trimmed)) {
      this.stopCurrentPlayback(false);
      return this.browserTts.speak(trimmed, "en");
    }

    this.stopCurrentPlayback(false);
    const epoch = this.playbackEpoch;

    // Fixed clips are used only when they say exactly what the app generated.
    // Personalized prompts and follow-ups must be synthesized from their actual text.
    if (promptKey && BUNDLED_PROMPT_AUDIO[promptKey] && BUNDLED_PROMPT_TEXT[promptKey] === trimmed) {
      const playedBundled = await this.tryPlayBundledAudio(
        BUNDLED_PROMPT_AUDIO[promptKey],
        promptKey,
        epoch
      );
      if (epoch !== this.playbackEpoch || this.isDisposed) {
        return { started: false, reason: "cancelled" };
      }
      if (playedBundled) {
        return { started: true };
      }
    }

    if (epoch !== this.playbackEpoch || this.isDisposed) {
      return { started: false, reason: "cancelled" };
    }

    // Prefer an available browser Hindi voice. Piper is an optional local fallback;
    // a missing/unavailable Piper endpoint must not delay a working Chrome voice.
    const browserResult = await this.browserTts.speak(trimmed, "hi");
    if (epoch !== this.playbackEpoch || this.isDisposed) return { started: false, reason: "cancelled" };
    if (browserResult.started || browserResult.reason === "cancelled") return browserResult;

    const playedPiper = await this.tryPlayPiperTts(trimmed, epoch);
    if (epoch !== this.playbackEpoch || this.isDisposed) return { started: false, reason: "cancelled" };
    if (playedPiper) return { started: true };
    return browserResult;
  }

  private stopCurrentPlayback(notify: boolean): void {
    this.playbackEpoch += 1;
    const browserWasSpeaking = this.browserTts.getStatus() === "speaking";
    const audioWasSpeaking = this.status === "speaking" && !browserWasSpeaking;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore audio pause errors
      }
      this.currentAudio = null;
      this.currentAudioEpoch = null;
      this.revokeObjectUrl();
      this.setStatus("idle");
    }
    this.browserTts.stop(notify);
    if (notify && audioWasSpeaking) this.callbacks.onPlaybackComplete?.("cancelled");
  }

  stop(): void {
    this.stopCurrentPlayback(true);
  }

  dispose(): void {
    this.isDisposed = true;
    this.stop();
    this.browserTts.dispose();
  }
}
