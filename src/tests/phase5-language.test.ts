import { describe, expect, it } from "vitest";
import { parseAssistanceSignals, parseContextualAssistanceAnswer, parseCorrection, parseMultiFacts, parsePensionComplaint, parseReportedPaymentOutcome, parseStatusCheckAnswer } from "@/lib/intent/parser";
import { interpretLanguageInput } from "@/lib/language/interpret";
import { LANGUAGE_IDS, LANGUAGE_PACKS, matchRegionalPhrases } from "@/lib/language/registry";

describe("Phase 5 language registry and conservative text support", () => {
  it("keeps eight named packs separate and marks all unreviewed examples honestly", () => {
    expect(LANGUAGE_IDS).toEqual(["hindi", "hinglish", "bhojpuri", "maithili", "magahi", "angika", "bajjika", "english"]);
    for (const pack of Object.values(LANGUAGE_PACKS)) {
      expect(pack.phrases.length).toBeGreaterThanOrEqual(30);
      expect(pack.phrases.every((phrase) => phrase.language === pack.id)).toBe(true);
      expect(pack.phrases.every((phrase) => phrase.nativeSpeakerValidated === false && phrase.reviewStatus === "internally_authored_unreviewed")).toBe(true);
    }
  });

  it.each(LANGUAGE_IDS)("matches authored %s cues without overwriting what the user said", (language) => {
    const phrase = LANGUAGE_PACKS[language].phrases.find((item) => item.meaning === "pension_delay")!;
    const result = interpretLanguageInput(phrase.expression);
    expect(result.originalTranscript).toBe(phrase.expression);
    expect(result.normalizedCandidate).not.toBe("");
    expect(result.meanings).toContain("pension_delay");
    expect(result.languageCandidates).toContain(language);
  });

  it("uses token boundaries, Unicode normalization and Devanagari digit normalization", () => {
    expect(matchRegionalPhrases("स्टेटसबैकअप")).toHaveLength(0);
    const result = interpretLanguageInput("पेंशन ३ महीने से नहीं आई");
    expect(result.normalizedCandidate).toContain("3");
    expect(result.originalTranscript).toBe("पेंशन ३ महीने से नहीं आई");
  });

  it("extracts several safe facts from one Bhojpuri text utterance", () => {
    const utterance = "हमार पेंशन तीन महीना से नइखे आइल, हम भागलपुर से बानी, मोबाइल चलावे ना आवेला";
    const facts = parseMultiFacts(utterance);
    const assistance = parseAssistanceSignals(utterance);
    expect(facts.issueCategory).toBe("delayed_pension");
    expect(facts.delayMonths).toBe(3);
    expect(facts.district?.english).toBe("Bhagalpur");
    expect(assistance.digitalCapability).toBe("no");
    expect(facts.rawUtterance).toBe(utterance);
  });

  it("does not invert payment, status, capability, or helper negation", () => {
    expect(parsePensionComplaint("पेंशन नहीं आई").issueCategory).toBe("delayed_pension");
    expect(parseStatusCheckAnswer("पता नहीं").answer).toBe("unknown");
    expect(parseStatusCheckAnswer("पेंशन नहीं आई").ambiguous).toBe(true);
    expect(parseAssistanceSignals("मुझे मोबाइल चलाना नहीं आता").digitalCapability).toBe("no");
    expect(parseAssistanceSignals("मैं मोबाइल से काम कर सकता हूँ").digitalCapability).toBe("yes");
    expect(parseAssistanceSignals("My son cannot help anymore").trustedHelperAvailable).toBe("no");
    expect(parseAssistanceSignals("मेरी पेंशन नहीं आई, मेरा बेटा मदद कर सकता है").trustedHelperAvailable).toBe("yes");
    expect(parseAssistanceSignals("I cannot use a mobile phone, but I can use one").digitalCapability).toBeUndefined();
    expect(parseAssistanceSignals("My son cannot help anymore, but my daughter can").trustedHelperAvailable).toBeUndefined();
    expect(parseStatusCheckAnswer("I checked the status, but I do not know the result").answer).toBe("yes");
  });

  it("recognizes common mixed Hindi-English status, capability, delay and payment phrases", () => {
    expect(parseStatusCheckAnswer("Payment wala page maine abhi open nahi kiya").answer).toBe("no");
    expect(parseStatusCheckAnswer("Status dekha tha but result yaad nahi aa raha").answer).toBe("yes");
    expect(parseAssistanceSignals("Maybe website use kar paunga, sure nahi hoon").digitalCapability).toBe("unsure");
    expect(parsePensionComplaint("Darbhanga se hoon, pension amount four months se ruka hua hai").issueCategory).toBe("delayed_pension");
    expect(parseReportedPaymentOutcome("Success aa raha tha, lekin paisa bank mein credit nahi hua")).toBe("paid_not_received");
    expect(parseStatusCheckAnswer("payment status maine abhi tak nahi dekha").answer).toBe("no");
  });

  it("recognizes portal checks and unavailable helpers expressed with relative clauses", () => {
    expect(parseMultiFacts("I looked up the previous installment on the portal").paymentStatusChecked).toBe("yes");
    expect(parseAssistanceSignals("There is nobody at home who can sit with me for this process").trustedHelperAvailable).toBe("no");
  });

  it("keeps unknown and unsure answers distinct from a confident yes", () => {
    expect(parseContextualAssistanceAnswer("निश्चित नहीं हूँ")).toBe("unsure");
    expect(parseContextualAssistanceAnswer("शायद")).toBe("unsure");
    expect(parseContextualAssistanceAnswer("हाँ")).toBe("yes");
    expect(parseContextualAssistanceAnswer("नहीं")).toBe("no");
  });

  it("uses the corrected later number for a supported explicit correction", () => {
    const correction = parseCorrection("तीन नहीं चार महीने");
    expect(correction.correctionType).toBe("delay_duration");
    expect(correction.newDelayMonths).toBe(4);
    expect(parseCorrection("three months, not four").newDelayMonths).toBe(4);
    expect(parseCorrection("not Patna, Bhagalpur").newDistrict?.english).toBe("Bhagalpur");
  });
});
