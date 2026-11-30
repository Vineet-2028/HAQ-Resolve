import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { MediaRecorderCaptureAdapter } from "@/lib/speech/mediaRecorder";
import { checkSpeechServiceHealth, transcribeAudioWithService } from "@/lib/speech/serviceClient";
import { speechUiReducer } from "@/lib/speech/stateMachine";
import { UnifiedTtsManager } from "@/lib/speech/tts";

const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");

describe("Phase 1.5 — MediaRecorder, Speech Service Client, TTS, and Confirmation UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as unknown as Record<string, unknown>).MediaRecorder;
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (originalMediaDevices) Object.defineProperty(navigator, "mediaDevices", originalMediaDevices);
    else delete (navigator as unknown as { mediaDevices?: MediaDevices }).mediaDevices;
  });

  it("reports unsupported when MediaRecorder/getUserMedia is absent", async () => {
    let errorCode: string | undefined;
    const adapter = new MediaRecorderCaptureAdapter({
      onError: (err) => {
        errorCode = err.code;
      },
    });
    expect(adapter.isSupported()).toBe(false);
    expect(adapter.getStatus()).toBe("unsupported");
    const started = await adapter.start();
    expect(started).toBe(false);
    expect(errorCode).toBe("unsupported");
    adapter.dispose();
  });

  it("handles permission-denied errors and cleans up safely", async () => {
    Object.defineProperty(window, "MediaRecorder", {
      writable: true,
      configurable: true,
      value: class {},
    });
    Object.defineProperty(navigator, "mediaDevices", {
      writable: true,
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(
          Object.assign(new Error("Denied"), { name: "NotAllowedError" })
        ),
      },
    });

    let errorCode: string | undefined;
    const adapter = new MediaRecorderCaptureAdapter({
      onError: (err) => {
        errorCode = err.code;
      },
    });

    const started = await adapter.start();
    expect(started).toBe(false);
    expect(errorCode).toBe("permission-denied");
    expect(adapter.getStatus()).toBe("error");
    adapter.dispose();
  });

  it.each([
    ["NotFoundError", "no-microphone"],
    ["NotReadableError", "device-busy"],
    ["OverconstrainedError", "constraints"],
    ["SecurityError", "security"],
  ])("gives a distinct recovery code for %s", async (errorName, expectedCode) => {
    Object.defineProperty(window, "MediaRecorder", { writable: true, configurable: true, value: class {} });
    Object.defineProperty(navigator, "mediaDevices", {
      writable: true, configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(Object.assign(new Error(errorName), { name: errorName })) },
    });
    let code: string | undefined;
    const adapter = new MediaRecorderCaptureAdapter({ onError: (err) => { code = err.code; } });
    expect(await adapter.start()).toBe(false);
    expect(code).toBe(expectedCode);
    adapter.dispose();
  });

  it("handles speech service silence and server-unavailable responses without fabricating transcripts", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            text: "",
            is_silence: true,
            backend: "faster_whisper",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ serverUnavailable: true }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        })
      );

    const blob = new Blob([new Uint8Array(1024)], { type: "audio/webm" });

    const silenceRes = await transcribeAudioWithService(blob);
    expect(silenceRes.ok).toBe(true);
    expect(silenceRes.isSilence).toBe(true);
    expect(silenceRes.text).toBe("");

    const unavailableRes = await transcribeAudioWithService(blob);
    expect(unavailableRes.ok).toBe(false);
    expect(unavailableRes.serverUnavailable).toBe(true);
    expect(unavailableRes.text).toBe("");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstForm = fetchMock.mock.calls[0]?.[1]?.body as FormData;
    expect(firstForm.get("language_hint")).toBe("auto");
  });

  it.each([
    [{ status: "ok", model_status: "ready", model_id: "small" }, "ready", true],
    [{ status: "ok", model_status: "loading", model_id: "small" }, "loading", false],
    [{ status: "ok", model_status: "error", model_error: "model download failed" }, "error", false],
  ] as const)("reports speech service readiness as %s", async (payload, readiness, available) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }));
    await expect(checkSpeechServiceHealth()).resolves.toMatchObject({ readiness, available });
  });

  it("blocks TTS playback while microphone capture is active", async () => {
    const tts = new UnifiedTtsManager({
      isMicActive: () => true,
    });
    const res = await tts.speak("नमस्ते", "complaint");
    expect(res.started).toBe(false);
    expect(res.reason).toBe("mic-active");
    tts.dispose();
  });

  it("aborts a speech request when the caller stops during ASR processing", async () => {
    const caller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" })), { once: true });
      })
    );
    const request = transcribeAudioWithService(new Blob(["audio"], { type: "audio/webm" }), { signal: caller.signal });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    caller.abort();

    await expect(request).resolves.toMatchObject({
      ok: false,
      serverUnavailable: false,
      errorHindi: expect.stringContaining("समय सीमा"),
    });
  });

  it("does not send English-only text to Piper or a Hindi-only browser voice", async () => {
    const hindiVoice = { lang: "hi-IN", name: "Hindi voice" } as SpeechSynthesisVoice;
    const speech = { getVoices: () => [hindiVoice], addEventListener: vi.fn(), removeEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn() };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: speech });
    vi.stubGlobal("SpeechSynthesisUtterance", class { lang = ""; voice: SpeechSynthesisVoice | null = null; rate = 1; pitch = 1; onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(public text: string) {} });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("unused", { status: 200 }));
    const tts = new UnifiedTtsManager();
    const result = await tts.speak("Payment is pending");
    expect(result).toMatchObject({ started: false, reason: "no-compatible-voice" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(speech.speak).not.toHaveBeenCalled();
    tts.dispose();
  });

  it("does not start stale Piper audio after TTS is stopped", async () => {
    let resolveFetch!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { resolveFetch = resolve; }));
    const tts = new UnifiedTtsManager();
    const speaking = tts.speak("नमस्ते");
    await waitFor(() => expect(resolveFetch).toBeTypeOf("function"));
    tts.stop();
    resolveFetch(new Response(new Blob(["wav"]), { status: 200 }));
    expect(await speaking).toMatchObject({ started: false, reason: "cancelled" });
    expect(tts.getStatus()).not.toBe("speaking");
    tts.dispose();
  });

  it("speaks changed Hindi prompts through Google Hindi before trying the local fallback", async () => {
    const utterances: Array<{ text: string; voice: SpeechSynthesisVoice | null; onend: (() => void) | null }> = [];
    const googleHindi = { name: "Google हिन्दी", lang: "hi-IN" } as SpeechSynthesisVoice;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [googleHindi],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        cancel: vi.fn(),
        speak: (utterance: { text: string; voice: SpeechSynthesisVoice | null; onstart: (() => void) | null; onend: (() => void) | null }) => {
          utterances.push(utterance);
          utterance.onstart?.();
        },
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      pitch = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
      constructor(public text: string) {}
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const tts = new UnifiedTtsManager();
    const response = "क्या आपने गया जिला कहा?";

    expect(await tts.speak(response, "district")).toMatchObject({ started: true });
    expect(utterances[0]).toMatchObject({ text: response, voice: googleHindi });
    expect(fetchMock).not.toHaveBeenCalled();
    utterances[0]?.onend?.();
    tts.dispose();
  });

  it("runs the welcome voice preflight through dynamic browser Hindi and records the user's hearing confirmation", async () => {
    const spoken: Array<{ text: string; voice: SpeechSynthesisVoice | null; onend: (() => void) | null }> = [];
    const googleHindi = { name: "Google हिन्दी", lang: "hi-IN" } as SpeechSynthesisVoice;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [googleHindi],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        cancel: vi.fn(),
        speak: (utterance: { text: string; voice: SpeechSynthesisVoice | null; onstart: (() => void) | null; onend: (() => void) | null }) => {
          spoken.push(utterance);
          utterance.onstart?.();
        },
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      pitch = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
      constructor(public text: string) {}
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/speech/health")) {
        return new Response(JSON.stringify({ status: "ok", model_status: "ready", backend: "faster_whisper" }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 503 });
    });
    const user = userEvent.setup();
    render(<HomePage />);

    await user.click(await screen.findByRole("button", { name: "आवाज़ जाँचें" }));
    await waitFor(() => expect(spoken).toHaveLength(1));
    expect(spoken[0]).toMatchObject({
      text: "यह HAQ Resolve की आवाज़ जाँच है। अगर आप यह सुन पा रहे हैं, तो हिंदी आवाज़ काम कर रही है।",
      voice: googleHindi,
    });
    expect(screen.getByText("जाँच का वाक्य चल रहा है।")).toBeInTheDocument();

    act(() => spoken[0]?.onend?.());
    expect(await screen.findByText("क्या आपको हिंदी आवाज़ सुनाई दी?")).toBeInTheDocument();
    const technicalDetails = screen.getByText("तकनीकी जानकारी (समस्या ठीक करने के लिए)").closest("details");
    expect(technicalDetails).not.toHaveAttribute("open");
    await user.click(screen.getByRole("button", { name: "हाँ, सुनाई दी" }));
    expect(screen.getByText("धन्यवाद। आपने इस डिवाइस पर HAQ की हिंदी आवाज़ सुनने की पुष्टि की।")).toBeInTheDocument();
    await user.click(screen.getByText("तकनीकी जानकारी (समस्या ठीक करने के लिए)"));
    expect(technicalDetails).toHaveAttribute("open");
    expect(screen.getByText("Google हिन्दी (hi-IN)")).toBeInTheDocument();
    expect(screen.getByText("तैयार", { selector: "dd" })).toBeInTheDocument();
  });

  it("reports fixed-prompt playback completion and cancellation exactly once", async () => {
    const completions: string[] = [];
    const instances: Array<{ onended: (() => void) | null; currentTime: number; preload: string; src: string; play: () => Promise<void>; pause: () => void }> = [];
    class MockAudio {
      onended: (() => void) | null = null;
      currentTime = 0;
      preload = "";
      src = "";
      constructor() { instances.push(this); }
      play = vi.fn(async () => {});
      pause = vi.fn();
    }
    vi.stubGlobal("Audio", MockAudio);
    const tts = new UnifiedTtsManager({ onPlaybackComplete: (result) => completions.push(result) });
    tts.preloadAllPrompts();

    const welcome = "नमस्ते। बोलकर अपनी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।";
    expect(await tts.speak(welcome, "welcome")).toMatchObject({ started: true });
    instances[0]?.onended?.();
    expect(completions).toEqual(["completed"]);

    expect(await tts.speak(welcome, "welcome")).toMatchObject({ started: true });
    tts.stop();
    instances[0]?.onended?.();
    expect(completions).toEqual(["completed", "cancelled"]);
    tts.dispose();
  });

  it("does not report bundled playback as speaking until the audio play promise resolves", async () => {
    let resolvePlay!: () => void;
    const instances: Array<{ onended: (() => void) | null; currentTime: number; preload: string; src: string; play: () => Promise<void>; pause: () => void }> = [];
    class DelayedAudio {
      onended: (() => void) | null = null;
      currentTime = 0;
      preload = "";
      src = "";
      constructor() { instances.push(this); }
      play = vi.fn(() => new Promise<void>((resolve) => { resolvePlay = resolve; }));
      pause = vi.fn();
    }
    vi.stubGlobal("Audio", DelayedAudio);
    const statuses: string[] = [];
    const tts = new UnifiedTtsManager({ onStatusChange: (status) => statuses.push(status) });
    tts.preloadAllPrompts();
    const speaking = tts.speak("नमस्ते। बोलकर अपनी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।", "welcome");
    await waitFor(() => expect(resolvePlay).toBeTypeOf("function"));

    expect(statuses).not.toContain("speaking");
    resolvePlay();
    expect(await speaking).toMatchObject({ started: true });
    expect(statuses).toContain("speaking");
    tts.dispose();
  });

  it("commits a clear browser speech fallback answer without an unnecessary transcript confirmation", async () => {
    const user = userEvent.setup();
    const capturedCallbacks: {
      onFinalResult?: (t: string) => void;
      onStatusChange?: (s: string) => void;
    } = {};

    class MockSpeechRecognition {
      lang = "hi-IN";
      continuous = false;
      interimResults = true;
      maxAlternatives = 1;
      onstart: (() => void) | null = null;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        capturedCallbacks.onStatusChange = () => {};
        this.onstart?.();
        capturedCallbacks.onFinalResult = (text: string) => {
          this.onresult?.({
            resultIndex: 0,
            results: {
              length: 1,
              0: {
                isFinal: true,
                length: 1,
                0: { transcript: text, confidence: 0.95 },
              },
            },
          });
          this.onend?.();
        };
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }

    (window as unknown as Record<string, unknown>).SpeechRecognition =
      MockSpeechRecognition;

    render(<HomePage />);

    const micBtn = await screen.findByRole("button", { name: "बोलना शुरू करें" });
    await user.click(micBtn);

    act(() => {
      capturedCallbacks.onFinalResult?.("मेरी पेंशन तीन महीने से नहीं आई");
    });

    expect(
      screen.getByRole("heading", { name: "आप बिहार के किस जिले में रहते हैं?" })
    ).toBeInTheDocument();
    expect(screen.queryByText("क्या आपने यह कहा?")).not.toBeInTheDocument();

    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
  });

  it("switches to local ASR when the model becomes ready after the UI opens", async () => {
    let healthCalls = 0;
    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: class { static isTypeSupported() { return false; } },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: class {},
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/speech/health")) {
        healthCalls += 1;
        return new Response(JSON.stringify({
          status: "ok",
          model_status: healthCalls === 1 ? "loading" : "ready",
          backend: "faster_whisper",
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(new Blob(["prompt"]), { status: 200 });
    });

    render(<HomePage />);
    expect(await screen.findByText("ब्राउज़र माइक (फ़ॉलबैक) तैयार है")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("तैयार — बोलने के लिए माइक दबाएं")).toBeInTheDocument();
    }, { timeout: 8000, interval: 100 });
    expect(healthCalls).toBeGreaterThanOrEqual(2);
  }, 10000);

  it("enforces deterministic speech UI state machine transitions", () => {
    expect(speechUiReducer("unsupported", { type: "INIT_READY" })).toBe("ready");
    let s = speechUiReducer("initializing", { type: "INIT_READY" });
    expect(s).toBe("ready");
    s = speechUiReducer(s, { type: "MIC_START" });
    expect(s).toBe("listening");
    s = speechUiReducer(s, { type: "AUDIO_CAPTURED" });
    expect(s).toBe("processing");
    s = speechUiReducer(s, { type: "TRANSCRIPT_RECEIVED" });
    expect(s).toBe("confirming");
    s = speechUiReducer(s, { type: "CONFIRM_OR_REJECT" });
    expect(s).toBe("ready");
    s = speechUiReducer(s, { type: "SPEAK_START" });
    expect(s).toBe("speaking");
    s = speechUiReducer(s, { type: "SPEAK_END" });
    expect(s).toBe("ready");
  });
});
