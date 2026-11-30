import { describe, expect, it } from "vitest";
import { caseReducer, initialCaseState } from "@/lib/workflow/reducer";
import { parseAssistanceSignals, parseContextualAssistanceAnswer } from "@/lib/intent/parser";
import { planAssistance } from "@/lib/sahayatasetu/engine";
import { resolveCase } from "@/lib/guidance/resolution";

function reachCapability() {
  let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन तीन महीने से नहीं आई" });
  state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "भागलपुर" });
  state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
  return state;
}

describe("Phase 4B unified HAQ assistance conversation", () => {
  it("parses direct ability, inability, uncertainty and preference statements", () => {
    expect(parseAssistanceSignals("मैं खुद कर सकता हूँ").digitalCapability).toBe("yes");
    expect(parseAssistanceSignals("मुझे मोबाइल चलाना नहीं आता").digitalCapability).toBe("no");
    expect(parseAssistanceSignals("पता नहीं वेबसाइट कैसे चलानी है").digitalCapability).toBe("unsure");
    expect(parseAssistanceSignals("मुझे सहायता केंद्र जाना है").preference).toBe("official");
    expect(parseContextualAssistanceAnswer("जी")).toBe("yes");
    expect(parseContextualAssistanceAnswer("नहीं")).toBe("no");
    expect(parseContextualAssistanceAnswer("पता नहीं")).toBe("unsure");
  });

  it("guides an independent user in the same conversation and preserves confirmed facts", () => {
    let state = reachCapability();
    expect(state.step).toBe("assistance_capability");
    expect(state.guidancePath).toBe("check_elabharthi_status");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ, मैं खुद कर सकता हूँ" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.digitalCapability).toBe("yes");
    expect(state.assistance.provenance?.digitalCapability?.source).toBe("user_utterance");
    expect(state.facts.district.value?.english).toBe("Bhagalpur");
  });

  it("captures nearby website help in one assistance answer", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "मैं मोबाइल नहीं चला पाता, मेरा बेटा पास में वेबसाइट चलाकर मदद करेगा" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.digitalCapability).toBe("no");
    expect(state.assistance.trustedHelperAvailable).toBe("yes");
    expect(state.assistance.preference).toBe("helper");
    expect(state.currentPromptHindi).not.toContain("भरोसेमंद व्यक्ति आपकी मदद");
  });

  it("routes an explicit official or offline help choice in one answer", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "मुझे सरकारी सेवा या ऑफलाइन सहायता चाहिए" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.preference).toBe("official");
  });

  it("recommends official assistance when the user is unsure without claiming a helper is absent", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "मुझे निश्चित नहीं है, HAQ उचित तरीका सुझाए" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.preference).toBe("official");
    expect(state.assistance.trustedHelperAvailable).toBe("unsure");
    expect(state.assistance.provenance?.preference?.source).toBe("default");
  });

  it("reuses a helper volunteered in the first complaint without asking the helper question again", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन नहीं आई, मेरा बेटा मदद कर सकता है" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.trustedHelperAvailable).toBe("yes");
    expect(state.currentPromptHindi).not.toContain("भरोसेमंद व्यक्ति");
  });

  it("retains early digital inability and avoids asking the capability question later", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन नहीं आई, मुझे मोबाइल चलाना नहीं आता" });
    expect(state.assistance.digitalCapability).toBe("no");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "पटना" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
    expect(state.step).toBe("assistance_capability");
  });

  it("keeps ambiguous capability as unsure and asks one focused helper question", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "शायद" });
    expect(state.assistance.digitalCapability).toBe("unsure");
    expect(state.step).toBe("guidance" === state.view ? "complete" : "assistance_capability");
  });

  it("lets the user skip assistance assessment without selecting a strategy", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "रहने दें" });
    expect(state.view).toBe("guidance");
    expect(state.assistance.preference).toBe("declined");
    expect(planAssistance(state.guidancePath!, "unselected", "unsure", null).mode).toBe("unselected");
  });

  it("routes a card preference correction through the authoritative case reducer", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "हाँ" });
    const corrected = caseReducer(state, { type: "SET_ASSISTANCE_PREFERENCE", preference: "helper" });
    expect(corrected.assistance.preference).toBe("helper");
    expect(corrected.assistance.provenance?.preference?.source).toBe("user_confirmation");
    expect(planAssistance(corrected.guidancePath!, "helper", "yes", true).mode).toBe("helper");
  });

  it("updates the selected resolution path after a correction during an assistance question", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "जीवन प्रमाण में समस्या" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    expect(state.guidancePath).toBe("life_certificate_jeevan_pramaan");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "DBT rejected" });
    expect(state.guidancePath).toBe("bank_aadhaar_dbt_seeding");
  });

  it("supports repeat, back, stop and restart during assistance turns", () => {
    let state = reachCapability();
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "दोबारा बताइए" });
    expect(state.step).toBe("assistance_capability");
    state = caseReducer(state, { type: "GO_BACK" });
    expect(state.step).toBe("status_check");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "रोकिए" });
    expect(state.statusFeedbackHindi).toContain("रोक");
    state = caseReducer(state, { type: "RESTART" });
    expect(state.step).toBe("complaint");
    expect(state.assistance.digitalCapability).toBeNull();
  });

  it("keeps the resolved outcome user-reported and exposes existing official sources", () => {
    const state = caseReducer(reachCapability(), { type: "SUBMIT_INPUT", transcript: "हाँ" });
    const resolution = resolveCase(state);
    expect(resolution.sourceIds).toContain("bihar_elabharthi_payment_status");
    expect(resolution.evidenceStatementHindi).toContain("बताई");
    expect(state.facts.district.value?.english).toBe("Bhagalpur");
  });
});
