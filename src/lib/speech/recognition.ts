export type RecognitionStatus = "idle" | "listening" | "error" | "unsupported";

export type RecognitionErrorCode =
  | "unsupported"
  | "permission-denied"
  | "no-microphone"
  | "no-speech"
  | "network"
  | "aborted"
  | "already-active"
  | "unknown";

export interface RecognitionError {
  code: RecognitionErrorCode;
  messageHindi: string;
}

export interface RecognitionCallbacks {
  onStatusChange?: (status: RecognitionStatus) => void;
  onInterimResult?: (transcript: string) => void;
  onFinalResult?: (transcript: string) => void;
  onError?: (error: RecognitionError) => void;
}

export interface SpeechRecognitionAdapter {
  isSupported(): boolean;
  getStatus(): RecognitionStatus;
  start(): boolean;
  stop(): void;
  cancel(): void;
  retry(): boolean;
  dispose(): void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

function mapRecognitionError(errorType: string): RecognitionError {
  switch (errorType) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        code: "permission-denied",
        messageHindi:
          "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक की अनुमति दें या नीचे लिखकर भेजें।",
      };
    case "audio-capture":
      return {
        code: "no-microphone",
        messageHindi:
          "माइक्रोफ़ोन उपलब्ध नहीं है। कृपया माइक जांचें या नीचे लिखकर भेजें।",
      };
    case "no-speech":
      return {
        code: "no-speech",
        messageHindi:
          "कोई आवाज़ सुनाई नहीं दी। कृपया माइक दबाकर फिर से साफ बोलें।",
      };
    case "network":
      return {
        code: "network",
        messageHindi:
          "आवाज़ पहचानने के लिए इंटरनेट कनेक्शन की आवश्यकता है। आप नीचे लिखकर भी जवाब दे सकते हैं।",
      };
    case "aborted":
      return {
        code: "aborted",
        messageHindi: "सुनना रोका गया।",
      };
    default:
      return {
        code: "unknown",
        messageHindi:
          "आवाज़ समझने में समस्या हुई। कृपया दोबारा कोशिश करें या नीचे लिखकर भेजें।",
      };
  }
}

export class WebSpeechRecognitionAdapter implements SpeechRecognitionAdapter {
  private recognition: BrowserSpeechRecognition | null = null;
  private status: RecognitionStatus = "idle";
  private isSessionActive = false;
  private isCancelled = false;
  private isDisposed = false;
  private finalTranscriptBuffer = "";
  private readonly callbacks: RecognitionCallbacks;
  private readonly lang: string;

  constructor(callbacks: RecognitionCallbacks, lang = "hi-IN") {
    this.callbacks = callbacks;
    this.lang = lang;
    if (!this.isSupported()) {
      this.status = "unsupported";
    }
  }

  isSupported(): boolean {
    return isSpeechRecognitionSupported();
  }

  getStatus(): RecognitionStatus {
    return this.status;
  }

  private setStatus(next: RecognitionStatus): void {
    this.status = next;
    if (!this.isDisposed) {
      this.callbacks.onStatusChange?.(next);
    }
  }

  start(): boolean {
    if (this.isDisposed) {
      return false;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      this.setStatus("unsupported");
      this.callbacks.onError?.({
        code: "unsupported",
        messageHindi:
          "इस ब्राउज़र में बोलकर इनपुट देने की सुविधा उपलब्ध नहीं है। कृपया नीचे लिखकर अपनी बात बताएं।",
      });
      return false;
    }

    if (this.isSessionActive) {
      this.callbacks.onError?.({
        code: "already-active",
        messageHindi: "माइक्रोफ़ोन पहले से सुन रहा है।",
      });
      return false;
    }

    this.isCancelled = false;
    this.finalTranscriptBuffer = "";

    const instance = new Ctor();
    instance.lang = this.lang;
    instance.continuous = false;
    instance.interimResults = true;
    instance.maxAlternatives = 1;

    instance.onstart = () => {
      if (this.isDisposed) return;
      this.isSessionActive = true;
      this.setStatus("listening");
    };

    instance.onresult = (event) => {
      if (this.isDisposed || this.isCancelled) return;

      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alt = result?.[0];
        if (!result || !alt) continue;
        if (result.isFinal) {
          this.finalTranscriptBuffer = `${this.finalTranscriptBuffer} ${alt.transcript}`.trim();
        } else {
          interim = `${interim} ${alt.transcript}`.trim();
        }
      }

      if (interim) {
        this.callbacks.onInterimResult?.(interim);
      }
    };

    instance.onerror = (event) => {
      if (this.isDisposed) return;
      this.isSessionActive = false;
      this.finalTranscriptBuffer = "";
      if (this.isCancelled && event.error === "aborted") {
        this.setStatus("idle");
        return;
      }
      const mapped = mapRecognitionError(event.error);
      this.setStatus("error");
      this.callbacks.onError?.(mapped);
    };

    instance.onend = () => {
      this.isSessionActive = false;
      this.recognition = null;
      if (!this.isDisposed && this.status === "listening") {
        this.setStatus("idle");
      }
      const completed = this.finalTranscriptBuffer.trim();
      this.finalTranscriptBuffer = "";
      if (completed && !this.isDisposed && !this.isCancelled) {
        this.callbacks.onFinalResult?.(completed);
      }
    };

    this.recognition = instance;
    try {
      this.isSessionActive = true;
      this.setStatus("listening");
      instance.start();
      return true;
    } catch {
      this.isSessionActive = false;
      this.recognition = null;
      this.setStatus("error");
      this.callbacks.onError?.({
        code: "unknown",
        messageHindi: "माइक्रोफ़ोन शुरू नहीं हो सका। कृपया दोबारा कोशिश करें।",
      });
      return false;
    }
  }

  stop(): void {
    if (!this.recognition || !this.isSessionActive) {
      return;
    }
    try {
      this.recognition.stop();
    } catch {
      this.isSessionActive = false;
      this.setStatus("idle");
    }
  }

  cancel(): void {
    this.isCancelled = true;
    this.finalTranscriptBuffer = "";
    if (this.recognition && this.isSessionActive) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore abort errors during cleanup
      }
    }
    this.isSessionActive = false;
    this.recognition = null;
    if (!this.isDisposed) {
      this.setStatus("idle");
    }
  }

  retry(): boolean {
    this.cancel();
    return this.start();
  }

  dispose(): void {
    this.isDisposed = true;
    this.cancel();
  }
}
