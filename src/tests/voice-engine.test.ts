import { describe, expect, it } from "vitest";
import { isLikelyUrduScriptMismatch, SpeechEndpointDetector } from "@/lib/speech/endpointing";
import { summarizeVoiceLatency } from "@/lib/speech/latency";
import { parseVoiceControlCommand } from "@/lib/speech/voiceCommands";
import { parseAssistanceSignals, parseDistrict, parseMultiFacts } from "@/lib/intent/parser";
import { caseReducer, initialCaseState } from "@/lib/workflow/reducer";

describe("voice conversation engine", () => {
  it("ends a short spoken answer after sustained silence and tolerates a brief pause", () => {
    const detector = new SpeechEndpointDetector();
    expect(detector.observe(0.02, 100)).toBe("speech");
    expect(detector.observe(0.001, 300)).toBe("continue");
    expect(detector.observe(0.02, 500)).toBe("continue");
    expect(detector.observe(0.001, 800)).toBe("continue");
    expect(detector.observe(0.001, 2_400)).toBe("end");
  });

  it("stops an unanswered recording after the initial-silence limit", () => {
    const detector = new SpeechEndpointDetector();
    expect(detector.observe(0, 9_999)).toBe("continue");
    expect(detector.observe(0, 10_000)).toBe("no-speech");
  });

  it("detects Urdu or Arabic script without mistaking Devanagari for it", () => {
    expect(isLikelyUrduScriptMismatch("میری پنشن نہیں آئی")).toBe(true);
    expect(isLikelyUrduScriptMismatch("मेरी पेंशन नहीं आई")).toBe(false);
  });

  it("parses short control phrases without treating pension complaints as stop commands", () => {
    expect(parseVoiceControlCommand("रुकिए")).toBe("stop");
    expect(parseVoiceControlCommand("फिर से बोलो")).toBe("repeat");
    expect(parseVoiceControlCommand("अगला कदम")).toBe("next");
    expect(parseVoiceControlCommand("फिर से शुरू करो")).toBe("resume");
    expect(parseVoiceControlCommand("सुधार करना है")).toBe("correct");
    expect(parseVoiceControlCommand("मेरी पेंशन बंद हो गई")).toBeNull();
  });

  it("summarizes only measured latency samples using nearest-rank percentiles", () => {
    expect(summarizeVoiceLatency([
      { asrRoundTripMs: 100, recordingMs: 600 },
      { asrRoundTripMs: 200, recordingMs: 800 },
      { asrRoundTripMs: 300, recordingMs: 1_000 },
    ])).toEqual({
      sampleCount: 3,
      p50: { recordingMs: 800, asrRoundTripMs: 200, interpretationMs: undefined, speechEndToFirstAudioMs: undefined, speechEndToNextListenMs: undefined },
      p95: { recordingMs: 1_000, asrRoundTripMs: 300, interpretationMs: undefined, speechEndToFirstAudioMs: undefined, speechEndToNextListenMs: undefined },
    });
  });

  it("checks that a stored synthetic ASR transcript keeps its facts through the workflow", () => {
    const asrTranscript = "My pension has not arrived for three months. I live in Gaia. I have not checked the payment status. My son nearby can help me use the official website.";
    const parsed = parseMultiFacts(asrTranscript);
    const assistance = parseAssistanceSignals(asrTranscript);
    const unconfirmedState = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: asrTranscript });
    const resultingState = caseReducer(unconfirmedState, { type: "CONFIRM_PENDING" });

    expect(parsed.issueCategory).toBe("delayed_pension");
    expect(parsed.delayMonths).toBe(3);
    expect(parsed.paymentStatusChecked).toBe("no");
    expect(parseDistrict(asrTranscript)).toBeNull();
    expect(assistance.trustedHelperAvailable).toBe("yes");
    expect(assistance.digitalCapability).toBeUndefined();
    expect(resultingState.facts.issueCategory.value).toBe("delayed_pension");
    expect(resultingState.facts.delayMonths.value).toBe(3);
    expect(resultingState.facts.district.status).toBe("missing");
    expect(resultingState.facts.paymentStatusChecked.value).toBe("no");
    expect(resultingState.assistance.trustedHelperAvailable).toBe("yes");
    expect(unconfirmedState.step).toBe("confirm_batch");
    expect(unconfirmedState.pendingConfirmation?.factKeys).toEqual(expect.arrayContaining(["delayMonths", "paymentStatusChecked"]));
    expect(resultingState.step).toBe("district");
    expect(resultingState.facts.delayMonths.status).toBe("confirmed");
  });

  it("suggests Gaya only in the district question and requires spoken confirmation", () => {
    const districtState = {
      ...initialCaseState,
      view: "conversation" as const,
      step: "district" as const,
    };
    const suggestion = caseReducer(districtState, {
      type: "SUBMIT_INPUT",
      transcript: "I live in Gaia district.",
    });

    expect(suggestion.currentPromptHindi).toBe("क्या आपने गया जिला कहा?");
    expect(suggestion.facts.district.value).toEqual({ hindi: "गया", english: "Gaya" });
    expect(suggestion.facts.district.status).toBe("unconfirmed");
    expect(suggestion.pendingConfirmation?.factKeys).toEqual(["district"]);

    const confirmed = caseReducer(suggestion, { type: "SUBMIT_INPUT", transcript: "हाँ" });
    expect(confirmed.facts.district.status).toBe("confirmed");
    expect(confirmed.facts.district.value?.english).toBe("Gaya");

    const rejected = caseReducer(suggestion, { type: "SUBMIT_INPUT", transcript: "नहीं" });
    expect(rejected.step).toBe("district");
    expect(rejected.facts.district.status).toBe("missing");
    expect(rejected.facts.district.value).toBeNull();
  });
});
