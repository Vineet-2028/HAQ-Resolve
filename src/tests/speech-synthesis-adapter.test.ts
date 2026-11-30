import { afterEach, describe, expect, it, vi } from "vitest";
import { WebSpeechSynthesisAdapter } from "@/lib/speech/synthesis";

class MockUtterance {
  lang = "";
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
  constructor(public text: string) {}
}

function installSpeechSynthesis(initialVoices: SpeechSynthesisVoice[] = []) {
  let voices = initialVoices;
  const listeners = new Set<() => void>();
  const spoken: MockUtterance[] = [];
  const speech = {
    getVoices: () => voices,
    addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
    cancel: vi.fn(),
    speak: (utterance: MockUtterance) => {
      spoken.push(utterance);
      utterance.onstart?.();
    },
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: speech });
  vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  return {
    speech,
    spoken,
    setVoices(next: SpeechSynthesisVoice[]) {
      voices = next;
      for (const listener of [...listeners]) listener();
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Web Speech Hindi fallback", () => {
  it("waits briefly for the browser voice list and speaks dynamic Hindi with the Hindi voice", async () => {
    const host = installSpeechSynthesis();
    const completions: string[] = [];
    const availability: boolean[] = [];
    const adapter = new WebSpeechSynthesisAdapter({
      onPlaybackComplete: (result) => completions.push(result),
      onVoiceAvailabilityChange: (available) => availability.push(available),
    });
    const speaking = adapter.speak("क्या आपने गया जिला कहा?");

    host.setVoices([{ name: "Hindi voice", lang: "hi-IN" } as SpeechSynthesisVoice]);
    expect(await speaking).toMatchObject({ started: true });
    expect(host.spoken).toHaveLength(1);
    expect(host.spoken[0]).toMatchObject({ text: "क्या आपने गया जिला कहा?", lang: "hi-IN" });
    expect(host.spoken[0]?.voice?.lang).toBe("hi-IN");
    host.spoken[0]?.onend?.();
    expect(completions).toEqual(["completed"]);
    expect(availability).toEqual([false, true]);
    adapter.dispose();
  });

  it("returns an honest text-fallback result when no Hindi voice becomes available", async () => {
    vi.useFakeTimers();
    installSpeechSynthesis([{ name: "English voice", lang: "en-US" } as SpeechSynthesisVoice]);
    const adapter = new WebSpeechSynthesisAdapter();
    const speaking = adapter.speak("पेंशन का पेमेंट स्टेटस चेक करें।");
    await vi.advanceTimersByTimeAsync(1_501);

    expect(await speaking).toMatchObject({ started: false, reason: "no-hindi-voice" });
    adapter.dispose();
  });

  it("cancels while waiting for browser voice initialization", async () => {
    vi.useFakeTimers();
    const host = installSpeechSynthesis();
    const adapter = new WebSpeechSynthesisAdapter();
    const speaking = adapter.speak("जारी रखने के लिए हाँ कहें।");
    adapter.stop();
    host.setVoices([{ name: "Hindi voice", lang: "hi-IN" } as SpeechSynthesisVoice]);

    expect(await speaking).toMatchObject({ started: false, reason: "cancelled" });
    expect(host.spoken).toHaveLength(0);
    adapter.dispose();
  });

  it("prefers Chrome's Google हिन्दी voice when it is available", async () => {
    const host = installSpeechSynthesis([
      { name: "Hindi voice", lang: "hi-IN" },
      { name: "Google हिन्दी", lang: "hi-IN" },
    ] as SpeechSynthesisVoice[]);
    const selected: string[] = [];
    const adapter = new WebSpeechSynthesisAdapter({ onVoiceSelected: (voice) => selected.push(voice.name) });
    expect(await adapter.speak("आपका आवेदन लंबित है।")).toMatchObject({ started: true });
    expect(host.spoken[0]?.voice?.name).toBe("Google हिन्दी");
    expect(selected).toEqual(["Google हिन्दी"]);
    host.spoken[0]?.onend?.();
    adapter.dispose();
  });

  it("waits for a Hindi voice when the first inventory contains only English", async () => {
    vi.useFakeTimers();
    const host = installSpeechSynthesis([{ name: "English", lang: "en-US" } as SpeechSynthesisVoice]);
    const adapter = new WebSpeechSynthesisAdapter();
    const speaking = adapter.speak("मेरी पेंशन नहीं आई।");
    host.setVoices([{ name: "Google हिन्दी", lang: "hi-IN" } as SpeechSynthesisVoice]);
    expect(await speaking).toMatchObject({ started: true });
    host.spoken[0]?.onend?.();
    adapter.dispose();
  });
});
