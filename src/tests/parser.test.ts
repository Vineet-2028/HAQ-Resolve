import { describe, expect, it } from "vitest";
import {
  applyTranscriptCorrection,
  getSupportedDistrictCount,
  isRepeatRequest,
  parseConfirmationOrCorrection,
  parseDistrict,
  parsePensionComplaint,
  parseStatusCheckAnswer,
} from "@/lib/intent/parser";

describe("Intent Parser (Phase 1)", () => {
  it("recognizes a supported Hindi pension-delay phrase and extracts delayMonths", () => {
    const result = parsePensionComplaint("मेरी पेंशन तीन महीने से नहीं आई");
    expect(result.recognized).toBe(true);
    expect(result.issueCategory).toBe("delayed_pension");
    expect(result.delayMonths).toBe(3);
    expect(result.ambiguous).toBe(false);
  });

  it("applies a voice correction to the relevant fact without losing the rest of the pending sentence", () => {
    expect(applyTranscriptCorrection(
      "मेरी पेंशन तीन महीने से नहीं आई",
      "नहीं, चार महीने हुए हैं"
    )).toBe("मेरी पेंशन 4 महीने से नहीं आई");
    expect(applyTranscriptCorrection(
      "मैं पटना से हूँ और मेरी पेंशन नहीं आई",
      "नहीं, गया से हूँ"
    )).toBe("मैं गया से हूँ और मेरी पेंशन नहीं आई");
  });

  it("extracts delay duration from digits and Romanized Hindi", () => {
    const devanagariDigit = parsePensionComplaint("मेरी वृद्धा पेंशन ४ महीने से रुकी है");
    expect(devanagariDigit.recognized).toBe(true);
    expect(devanagariDigit.delayMonths).toBe(4);

    const hinglish = parsePensionComplaint("meri pension 5 mahine se nahi aayi");
    expect(hinglish.recognized).toBe(true);
    expect(hinglish.issueCategory).toBe("delayed_pension");
    expect(hinglish.delayMonths).toBe(5);
  });

  it("does not fabricate delayMonths when duration is omitted", () => {
    const result = parsePensionComplaint("मेरी पेंशन नहीं आई");
    expect(result.recognized).toBe(true);
    expect(result.issueCategory).toBe("delayed_pension");
    expect(result.delayMonths).toBeUndefined();
  });

  it("marks ambiguous or unrelated inputs as unrecognized without guessing", () => {
    const vague = parsePensionComplaint("पेंशन");
    expect(vague.recognized).toBe(false);
    expect(vague.ambiguous).toBe(true);

    const unrelated = parsePensionComplaint("आज मौसम कैसा है");
    expect(unrelated.recognized).toBe(false);
    expect(unrelated.issueCategory).toBe("unknown");
  });

  it("recognizes Bihar districts in Devanagari and Romanized Hindi", () => {
    expect(getSupportedDistrictCount()).toBe(38);
    expect(parseDistrict("गया")).toEqual({ hindi: "गया", english: "Gaya" });
    expect(parseDistrict("patna")).toEqual({ hindi: "पटना", english: "Patna" });
    expect(parseDistrict("मेरा जिला मुजफ्फरपुर है")).toEqual({
      hindi: "मुजफ्फरपुर",
      english: "Muzaffarpur",
    });
    expect(parseDistrict("कोई अनजान जगह")).toBeNull();
  });

  it("parses yes, no, and पता नहीं (plus Hinglish) for status check", () => {
    expect(parseStatusCheckAnswer("हाँ")).toEqual({
      recognized: true,
      answer: "yes",
      ambiguous: false,
    });
    expect(parseStatusCheckAnswer("नहीं")).toEqual({
      recognized: true,
      answer: "no",
      ambiguous: false,
    });
    expect(parseStatusCheckAnswer("पता नहीं")).toEqual({
      recognized: true,
      answer: "unknown",
      ambiguous: false,
    });
    expect(parseStatusCheckAnswer("pata nahi")).toEqual({
      recognized: true,
      answer: "unknown",
      ambiguous: false,
    });
    expect(parseStatusCheckAnswer("haan")).toEqual({
      recognized: true,
      answer: "yes",
      ambiguous: false,
    });
    expect(parseStatusCheckAnswer("nahi")).toEqual({
      recognized: true,
      answer: "no",
      ambiguous: false,
    });
  });

  it("handles natural Hindi phrasing variations, corrections, and repeat requests", () => {
    expect(parsePensionComplaint("मेरी पेंशन नहीं आ रही है।").recognized).toBe(true);

    const threeMonths = parsePensionComplaint("तीन महीने हो गए, पैसा नहीं मिला।");
    expect(threeMonths.recognized).toBe(true);
    expect(threeMonths.delayMonths).toBe(3);

    expect(parsePensionComplaint("पेंशन का पैसा बंद हो गया है।").recognized).toBe(true);

    const fourMonths = parsePensionComplaint("मुझे चार महीने से पेंशन नहीं मिली।");
    expect(fourMonths.recognized).toBe(true);
    expect(fourMonths.delayMonths).toBe(4);

    expect(parseDistrict("मैं पटना जिले से हूँ।")).toEqual({
      hindi: "पटना",
      english: "Patna",
    });
    expect(parseDistrict("भागलपुर से हूँ।")).toEqual({
      hindi: "भागलपुर",
      english: "Bhagalpur",
    });

    expect(parseConfirmationOrCorrection("हाँ, सही है।")).toEqual({ action: "confirm" });
    expect(parseConfirmationOrCorrection("नहीं, ऐसा नहीं है।")).toEqual({
      action: "reject",
    });
    expect(parseConfirmationOrCorrection("नहीं, चार महीने हुए हैं।")).toEqual({
      action: "correction",
      correctedText: "चार महीने हुए हैं",
    });

    expect(parseStatusCheckAnswer("मुझे पता नहीं।").answer).toBe("unknown");
    expect(isRepeatRequest("फिर से बताइए।")).toBe(true);
  });
});
