import { describe, expect, it } from "vitest";
import {
  answerBeneficiaryQuestion,
  buildEnglishGuidance,
  composeClarification,
  detectConversationLanguage,
  localizePrompt,
} from "@/lib/workflow/conversation";
import { caseReducer, createInitialState, initialCaseState } from "@/lib/workflow/reducer";

describe("Phase 5.5 adaptive conversation", () => {
  it("detects a clear language preference while preserving the current language for short answers", () => {
    expect(detectConversationLanguage("Please reply in English", "hindi")).toBe("english");
    expect(detectConversationLanguage("meri pension nahi aayi", "english")).toBe("hinglish");
    expect(detectConversationLanguage("haan", "english")).toBe("english");
    expect(detectConversationLanguage("हाँ", "hindi")).toBe("hindi");
    expect(detectConversationLanguage("हमार पेंशन नइखे आइल", "hindi")).toBe("regional");
  });

  it("keeps targeted questions short and localizes an answer without resetting the case", () => {
    const state = createInitialState();
    state.step = "district";
    state.currentPromptKey = "district";
    expect(localizePrompt(state, "english")).toMatch(/Which district/);
    expect(composeClarification("district", "english")).toMatch(/district/);
    expect(answerBeneficiaryQuestion("Why do you need my district?", "english")).toMatch(/cannot verify your personal record/);
  });

  it("limits English case summaries to confirmed facts and does not promise a payment date", () => {
    const state = createInitialState();
    state.facts.issueCategory = { value: "delayed_pension", status: "confirmed", provenance: null };
    state.facts.delayMonths = { value: 3, status: "confirmed", provenance: null };
    const guidance = buildEnglishGuidance(state);
    expect(guidance.facts.join(" ")).toContain("3 months");
    expect(guidance.steps.join(" ")).toContain("official Bihar e-Labharthi portal");
    expect(guidance.limitations.join(" ")).toContain("cannot access or verify");
  });

  it("answers a question and switches language without losing the active planner step", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन तीन महीने से नहीं आई" });
    expect(state.step).toBe("district");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "Why do you need my district?" });
    expect(state.step).toBe("district");
    expect(state.facts.issueCategory.value).toBe("delayed_pension");
    expect(state.statusFeedbackHindi).toContain("Your district helps");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "Please reply in Hindi" });
    expect(state.step).toBe("district");
    expect(state.responseLanguage).toBe("hindi");
    expect(state.currentPromptHindi).toContain("जिले");
  });

  it("keeps facts volunteered while answering the current payment-status question", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन तीन महीने से नहीं आई" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    expect(state.step).toBe("status_check");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "I have not checked the status; I already asked the bank" });
    expect(state.facts.paymentStatusChecked.value).toBe("no");
    expect(state.facts.actionsAttempted.value).toContain("bank_contacted");
    expect(state.step).not.toBe("status_check");
  });
});
