import { describe, expect, it } from "vitest";
import { getOfficialSource } from "@/lib/guidance/sources";
import {
  caseReducer,
  getConfirmedFactsHindi,
  getUnknownFactsHindi,
  initialCaseState,
} from "@/lib/workflow/reducer";

describe("Phase 1 Conversation Workflow", () => {
  it("requests missing district after a supported pension-delay complaint", () => {
    const afterComplaint = caseReducer(initialCaseState, {
      type: "SUBMIT_INPUT",
      transcript: "मेरी पेंशन तीन महीने से नहीं आई",
    });

    expect(afterComplaint.view).toBe("conversation");
    expect(afterComplaint.step).toBe("district");
    expect(afterComplaint.issueCategory).toBe("delayed_pension");
    expect(afterComplaint.delayMonths).toBe(3);
    expect(afterComplaint.district).toBeNull();
    expect(afterComplaint.currentPromptHindi).toBe("आप बिहार के किस जिले में रहते हैं?");
  });

  it("completes the Phase 1 journey to official payment-status guidance without fabricating status", () => {
    let state = caseReducer(initialCaseState, {
      type: "SUBMIT_INPUT",
      transcript: "मेरी पेंशन तीन महीने से नहीं आई",
    });

    state = caseReducer(state, {
      type: "SUBMIT_INPUT",
      transcript: "गया",
    });

    expect(state.district).toEqual({ hindi: "गया", english: "Gaya" });
    expect(state.step).toBe("status_check");
    expect(state.currentPromptHindi).toBe("क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?");

    state = caseReducer(state, {
      type: "SUBMIT_INPUT",
      transcript: "नहीं",
    });

    expect(state.step).toBe("assistance_capability");
    expect(state.paymentStatusChecked).toBe("no");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ, मैं खुद कर सकता हूँ" });
    expect(state.view).toBe("guidance");
    expect(state.step).toBe("complete");
    expect(state.paymentStatusChecked).toBe("no");
    expect(state.guidancePath).toBe("check_elabharthi_status");

    const source = getOfficialSource("bihar_elabharthi_payment_status");
    expect(source.url).toBe(
      "https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx"
    );

    const confirmed = getConfirmedFactsHindi(state);
    const unknown = getUnknownFactsHindi(state);
    expect(confirmed.some((f) => f.includes("3 महीने"))).toBe(true);
    expect(confirmed.some((f) => f.includes("गया"))).toBe(true);
    expect(
      unknown.some((u) => u.includes("HAQ इसे नहीं देख सकता"))
    ).toBe(true);
  });

  it("handles 'पता नहीं' without crashing at both district and status_check steps", () => {
    let state = caseReducer(initialCaseState, {
      type: "SUBMIT_INPUT",
      transcript: "मेरी पेंशन तीन महीने से नहीं आई",
    });

    // An explicit unknown is retained as unknown so the user is not trapped on the district question.
    state = caseReducer(state, {
      type: "SUBMIT_INPUT",
      transcript: "पता नहीं",
    });
    expect(state.facts.district.status).toBe("explicitly_unknown");
    expect(state.step).toBe("status_check");

    // Answer 'पता नहीं' at status_check after the unknown district is skipped.
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "पता नहीं" });

    expect(state.step).toBe("assistance_capability");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
    expect(state.view).toBe("guidance");
    expect(state.paymentStatusChecked).toBe("unknown");
    expect(state.guidancePath).toBe("check_elabharthi_status");
    expect(state.currentPromptHindi).toContain("अगला कदम");
  });

  it("asks which result appeared after the user says they checked status", () => {
    let state = caseReducer(initialCaseState, {
      type: "SUBMIT_INPUT",
      transcript: "मेरी पेंशन तीन महीने से नहीं आई",
    });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

    expect(state.view).toBe("conversation");
    expect(state.paymentStatusChecked).toBe("yes");
    expect(state.step).toBe("payment_result");
    expect(state.currentPromptHindi).toContain("कौन-सा नतीजा");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "लंबित" });
    expect(state.view).toBe("guidance");
    expect(state.guidancePath).toBe("unresolved_grievance_redressal");
  });

  it("supports going back and resetting conversation state cleanly", () => {
    let state = caseReducer(initialCaseState, {
      type: "SUBMIT_INPUT",
      transcript: "मेरी पेंशन तीन महीने से नहीं आई",
    });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    expect(state.step).toBe("status_check");

    state = caseReducer(state, { type: "GO_BACK" });
    expect(state.step).toBe("district");
    expect(state.district).toBeNull();

    const reset = caseReducer(state, { type: "RESTART" });
    expect(reset.view).toBe("welcome");
    expect(reset.step).toBe("complaint");
    expect(reset.district).toBeNull();
    expect(reset.delayMonths).toBeNull();
    expect(reset.paymentStatusChecked).toBeNull();
  });
});
