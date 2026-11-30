import { SpeechEndpointDetector } from "./endpointing";

export type CaptureStatus =
  | "idle"
  | "requesting-permission"
  | "recording"
  | "processing"
  | "error"
  | "unsupported";

export type CaptureErrorCode =
  | "unsupported"
  | "insecure-context"
  | "permission-denied"
  | "no-microphone"
  | "device-busy"
  | "constraints"
  | "security"
  | "timeout"
  | "oversized"
  | "silence"
  | "aborted"
  | "unknown";

export interface CaptureError {
  code: CaptureErrorCode;
  messageHindi: string;
}

export interface MediaCaptureCallbacks {
  onStatusChange?: (status: CaptureStatus) => void;
  onAudioLevel?: (level: number) => void;
  onAudioCaptured?: (blob: Blob, durationMs: number) => void;
  onError?: (error: CaptureError) => void;
}

export interface MediaCaptureOptions {
  maxDurationMs?: number;
  maxBytes?: number;
  minBytes?: number;
}

const DEFAULT_MAX_DURATION_MS = 20_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MIN_BYTES = 350;

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined" &&
    (window.isSecureContext !== false)
  );
}

export function getMicrophoneCapability(): "available" | "insecure-context" | "unsupported" {
  if (typeof window === "undefined" || typeof navigator === "undefined") return "unsupported";
  if (window.isSecureContext === false) return "insecure-context";
  return isMediaRecorderSupported() ? "available" : "unsupported";
}

function selectPreferredMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

function mapMediaError(err: unknown): CaptureError {
  const name = err instanceof Error ? err.name : "";
  if (name === "NotSupportedError") return {
    code: "unsupported",
    messageHindi: "यह ब्राउज़र या ऑडियो डिवाइस रिकॉर्डिंग का समर्थन नहीं करता। Chrome/Edge में कोशिश करें या नीचे लिखें।",
  };
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      code: "permission-denied",
      messageHindi:
        "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक की अनुमति दें या नीचे लिखकर भेजें।",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return {
      code: "no-microphone",
      messageHindi:
        "माइक्रोफ़ोन उपलब्ध नहीं है। कृपया माइक जांचें या नीचे लिखकर भेजें।",
    };
  }
  if (name === "NotReadableError" || name === "TrackStartError") return {
    code: "device-busy",
    messageHindi: "माइक मिल गया, लेकिन वह अभी किसी दूसरे ऐप में इस्तेमाल हो रहा है। दूसरे ऐप बंद करके फिर कोशिश करें।",
  };
  if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") return {
    code: "constraints",
    messageHindi: "माइक की सेटिंग मेल नहीं खाई। कृपया डिफ़ॉल्ट माइक चुनें और फिर कोशिश करें।",
  };
  if (name === "SecurityError") return {
    code: "security",
    messageHindi: "ब्राउज़र ने सुरक्षा कारण से माइक रोका है। सुरक्षित localhost पते और साइट की माइक अनुमति जांचें।",
  };
  return {
    code: "unknown",
    messageHindi: "माइक्रोफ़ोन शुरू नहीं हो सका। कृपया दोबारा कोशिश करें या नीचे लिखें।",
  };
}

export class MediaRecorderCaptureAdapter {
  private readonly callbacks: MediaCaptureCallbacks;
  private readonly maxDurationMs: number;
  private readonly maxBytes: number;
  private readonly minBytes: number;

  private status: CaptureStatus = "idle";
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timeoutId: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  private isCancelled = false;
  private isDisposed = false;
  private peakRms = 0;
  private audioContext: AudioContext | null = null;
  private rmsIntervalId: ReturnType<typeof setInterval> | null = null;
  private endpointDetector = new SpeechEndpointDetector();
  private noSpeechTimeoutReached = false;

  constructor(callbacks: MediaCaptureCallbacks, options: MediaCaptureOptions = {}) {
    this.callbacks = callbacks;
    this.maxDurationMs = options.maxDurationMs ?? DEFAULT_MAX_DURATION_MS;
    this.maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    this.minBytes = options.minBytes ?? DEFAULT_MIN_BYTES;
    if (!this.isSupported()) {
      this.status = "unsupported";
    }
  }

  isSupported(): boolean {
    return isMediaRecorderSupported();
  }

  getStatus(): CaptureStatus {
    return this.status;
  }

  private setStatus(next: CaptureStatus): void {
    this.status = next;
    if (!this.isDisposed) {
      this.callbacks.onStatusChange?.(next);
    }
  }

  private cleanupResources(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    if (this.rmsIntervalId) {
      clearInterval(this.rmsIntervalId);
      this.rmsIntervalId = null;
    }
    if (this.audioContext) {
      try {
        void this.audioContext.close();
      } catch {
        // Ignore AudioContext close errors
      }
      this.audioContext = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.recorder = null;
    this.chunks = [];
  }

  private startSilenceMonitor(stream: MediaStream): void {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.audioContext = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);

      this.peakRms = 0;
      this.rmsIntervalId = setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        let sumSquares = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const val = buffer[i] ?? 0;
          sumSquares += val * val;
        }
        const rms = Math.sqrt(sumSquares / buffer.length);
        if (rms > this.peakRms) {
          this.peakRms = rms;
        }
        if (!this.isDisposed) {
          this.callbacks.onAudioLevel?.(Math.min(1, rms * 8));
        }
        const elapsedSinceStart = Date.now() - this.startedAt;
        const endpoint = this.endpointDetector.observe(rms, elapsedSinceStart);
        if (endpoint === "end" && this.recorder?.state === "recording") {
          this.stop();
        } else if (endpoint === "no-speech" && this.recorder?.state === "recording") {
          this.noSpeechTimeoutReached = true;
          this.stop();
        }
      }, 100);
    } catch {
      // Silence monitoring is best-effort; server-side VAD/RMS also checks audio.
    }
  }

  async start(): Promise<boolean> {
    if (this.isDisposed) return false;

    if (!this.isSupported()) {
      this.setStatus("unsupported");
      const capability = getMicrophoneCapability();
      this.callbacks.onError?.({
        code: capability === "insecure-context" ? "insecure-context" : "unsupported",
        messageHindi: capability === "insecure-context"
          ? "माइक के लिए सुरक्षित localhost या HTTPS पते पर खोलें। अभी नीचे लिखकर जवाब दे सकते हैं।"
          : "इस ब्राउज़र में ऑडियो रिकॉर्डिंग उपलब्ध नहीं है। कृपया Chrome/Edge में खोलें या नीचे लिखें।",
      });
      return false;
    }

    if (this.status === "recording" || this.status === "requesting-permission") {
      return false;
    }

    this.isCancelled = false;
    this.chunks = [];
    this.endpointDetector = new SpeechEndpointDetector();
    this.noSpeechTimeoutReached = false;
    this.setStatus("requesting-permission");

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
          },
        });
      } catch (err) {
        // Some drivers reject optional processing constraints; retry once with the browser default.
        if ((err as { name?: string })?.name !== "OverconstrainedError") throw err;
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      if (this.isDisposed || this.isCancelled) {
        for (const track of stream.getTracks()) track.stop();
        return false;
      }

      this.stream = stream;
      const mimeType = selectPreferredMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.recorder = recorder;
      this.startedAt = Date.now();
      this.startSilenceMonitor(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        this.cleanupResources();
        if (!this.isDisposed) {
          this.setStatus("error");
          this.callbacks.onError?.({
            code: "unknown",
            messageHindi: "ऑडियो रिकॉर्ड करने में समस्या हुई। कृपया दोबारा कोशिश करें।",
          });
        }
      };

      recorder.onstop = () => {
        const durationMs = Date.now() - this.startedAt;
        const recordedChunks = [...this.chunks];
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const observedPeakRms = this.peakRms;
        const hadAudioContext = this.audioContext !== null;

        this.cleanupResources();

        if (this.isDisposed || this.isCancelled) {
          if (!this.isDisposed) this.setStatus("idle");
          return;
        }

        const blob = new Blob(recordedChunks, { type: finalType });

        if (this.noSpeechTimeoutReached || blob.size < this.minBytes || (hadAudioContext && observedPeakRms < 0.002)) {
          this.setStatus("error");
          this.callbacks.onError?.({
            code: "silence",
            messageHindi: "कोई आवाज़ सुनाई नहीं दी। कृपया माइक के पास साफ बोलें या नीचे लिखें।",
          });
          return;
        }

        if (blob.size > this.maxBytes) {
          this.setStatus("error");
          this.callbacks.onError?.({
            code: "oversized",
            messageHindi: "रिकॉर्डिंग बहुत बड़ी है। कृपया छोटा संदेश बोलें।",
          });
          return;
        }

        this.setStatus("idle");
        this.callbacks.onAudioCaptured?.(blob, durationMs);
      };

      recorder.start(250);
      this.setStatus("recording");

      this.timeoutId = setTimeout(() => {
        if (this.recorder && this.recorder.state === "recording") {
          this.stop();
        }
      }, this.maxDurationMs);

      return true;
    } catch (err) {
      this.cleanupResources();
      if (!this.isDisposed) {
        this.setStatus("error");
        this.callbacks.onError?.(mapMediaError(err));
      }
      return false;
    }
  }

  stop(): void {
    if (this.recorder && this.recorder.state === "recording") {
      try {
        this.recorder.stop();
      } catch {
        this.cleanupResources();
        if (!this.isDisposed) this.setStatus("idle");
      }
    }
  }

  cancel(): void {
    this.isCancelled = true;
    if (this.recorder && this.recorder.state === "recording") {
      try {
        this.recorder.stop();
      } catch {
        // Ignore stop error on cancel
      }
    }
    this.cleanupResources();
    if (!this.isDisposed) {
      this.setStatus("idle");
    }
  }

  dispose(): void {
    this.isDisposed = true;
    this.cancel();
  }
}
