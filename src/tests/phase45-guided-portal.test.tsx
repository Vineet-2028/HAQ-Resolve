import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { caseReducer, initialCaseState, takeSnapshot } from "@/lib/workflow/reducer";
import type { CaseState, PortalGuideStep } from "@/lib/workflow/types";
import { ELABHARTHI_PAYMENT_STATUS_URL, isAllowedPortalNavigation, isSensitivePortalText, PORTAL_CAPABILITIES } from "@/lib/portal/guidedPortal";
import { loadSavedCase, saveCaseWithConsent } from "@/lib/persistence/caseStore";
import { PortalGuide } from "@/components/PortalGuide";
import type { VoiceControlsProps } from "@/components/VoiceControls";

const voiceControls: VoiceControlsProps = {
  voiceMode: "unsupported", recognitionStatus: "idle", synthesisStatus: "idle", isTranscribing: false,
  pendingTranscript: null, interimTranscript: "", speechError: null, micButtonLabel: "इस कदम का जवाब बोलें",
  textPlaceholder: "उत्तर लिखें", onStartListening: vi.fn(), onStopListening: vi.fn(), onCancelListening: vi.fn(),
  onRetryListening: vi.fn(), onConfirmTranscript: vi.fn(), onRejectTranscript: vi.fn(), onSubmitText: vi.fn(),
};

function reachPaymentGuidance(): CaseState {
  let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन तीन महीने से नहीं आई" });
  state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "भागलपुर" });
  state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
  state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ, मैं खुद कर सकता हूँ" });
  return state;
}

function startGuide(state = reachPaymentGuidance()): CaseState {
  return caseReducer(state, { type: "START_PORTAL_GUIDANCE" });
}

function advanceTo(state: CaseState, step: PortalGuideStep): CaseState {
  const order: PortalGuideStep[] = ["select_year", "select_filter", "enter_filter", "review_result"];
  while (state.portalAssistance.currentStep !== step) {
    const current = state.portalAssistance.currentStep;
    if (!current) break;
    const next = order[order.indexOf(current) + 1];
    if (!next) break;
    state = caseReducer(state, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: state.portalAssistance.sessionId, step: next });
  }
  return state;
}

describe("Phase 4.5 — safe e-Labharthi guided assistance", () => {
  it("activates inline eligibility only for the payment-status pathway", () => {
    const state = reachPaymentGuidance();
    expect(state.portalAssistance.eligible).toBe(true);
    let other = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "जीवन प्रमाण में समस्या" });
    other = caseReducer(other, { type: "SUBMIT_INPUT", transcript: "भागलपुर" });
    expect(other.portalAssistance.eligible).toBe(false);
  });

  it("allows only the exact official HTTPS payment page", () => {
    expect(isAllowedPortalNavigation(ELABHARTHI_PAYMENT_STATUS_URL)).toBe(true);
    for (const url of ["http://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx", "https://evil.example/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx", "https://elabharthi.bihar.gov.in.evil.example/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx", `${ELABHARTHI_PAYMENT_STATUS_URL}?id=123`, "javascript:alert(1)"]) {
      expect(isAllowedPortalNavigation(url)).toBe(false);
    }
  });

  it("does not open or modify the portal before explicit user consent", () => {
    const declined = caseReducer(reachPaymentGuidance(), { type: "DECLINE_PORTAL_GUIDANCE" });
    expect(declined.portalAssistance.consent).toBe("declined");
    expect(declined.portalAssistance.sessionStatus).toBe("cancelled");
    expect(declined.portalAssistance.currentStep).toBeNull();
    expect(declined.facts.district.value?.english).toBe("Bhagalpur");
    expect(declined.guidancePath).toBe("check_elabharthi_status");
  });

  it("renders the consent link only for eligible guidance and exposes a refusal control", async () => {
    const user = userEvent.setup();
    const base = reachPaymentGuidance();
    const state = { ...base.portalAssistance, eligible: true };
    const onAction = vi.fn();
    render(<PortalGuide portal={state} onAction={onAction} onStopSpeech={vi.fn()} onSpeak={vi.fn()} voiceControls={voiceControls} />);
    expect(screen.getByRole("link", { name: /हाँ, सरकारी पृष्ठ खोलें/ })).toHaveAttribute("href", ELABHARTHI_PAYMENT_STATUS_URL);
    await user.click(screen.getByRole("button", { name: "अभी नहीं" }));
    expect(onAction).toHaveBeenCalledWith({ type: "DECLINE_PORTAL_GUIDANCE" });
  });

  it("starts a supervised manual session with no identifier payload", () => {
    const state = startGuide();
    expect(state.portalAssistance.consent).toBe("granted");
    expect(state.portalAssistance.sessionStatus).toBe("guided");
    expect(state.portalAssistance.currentStep).toBe("select_year");
    expect(state.portalAssistance.manualActionRequired).toBe(true);
    expect(state.portalAssistance.resultAvailability).toBe("not_reported");
    expect(state.portalAssistance.service).toBe("elabharthi_payment_status");
  });

  it("keeps the official page link visible after direct portal-guide entry", () => {
    const state = startGuide();
    render(<PortalGuide portal={state.portalAssistance} onAction={vi.fn()} onStopSpeech={vi.fn()} onSpeak={vi.fn()} voiceControls={voiceControls} />);
    expect(screen.getByRole("link", { name: "आधिकारिक भुगतान पृष्ठ खोलें" })).toHaveAttribute("href", ELABHARTHI_PAYMENT_STATUS_URL);
    expect(screen.getByRole("heading", { name: /1\. वित्तीय वर्ष चुनें/ })).toBeInTheDocument();
  });

  it("requires ordered manual checkpoints and rejects skipped/unsupported operations", () => {
    const started = startGuide();
    const skipped = caseReducer(started, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: started.portalAssistance.sessionId, step: "enter_filter" });
    expect(skipped.portalAssistance.currentStep).toBe("select_year");
    const advanced = caseReducer(started, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: started.portalAssistance.sessionId, step: "select_filter" });
    expect(advanced.portalAssistance.currentStep).toBe("select_filter");
    expect(PORTAL_CAPABILITIES.supervisedAutomation).toBe("not_verified_disabled");
    expect(PORTAL_CAPABILITIES.officialResultExtraction).toBe("not_verified_disabled");
  });

  it("supports a visible previous-step control without changing confirmed facts", async () => {
    const user = userEvent.setup();
    const state = advanceTo(startGuide(), "select_filter");
    const onAction = vi.fn();
    render(<PortalGuide portal={state.portalAssistance} onAction={onAction} onStopSpeech={vi.fn()} onSpeak={vi.fn()} voiceControls={voiceControls} />);
    await user.click(screen.getByRole("button", { name: "पिछला कदम" }));
    const backAction = { type: "GO_BACK_PORTAL_GUIDANCE", sessionId: state.portalAssistance.sessionId } as const;
    expect(onAction).toHaveBeenCalledWith(backAction);
    const returned = caseReducer(state, backAction);
    expect(returned.portalAssistance.currentStep).toBe("select_year");
    expect(returned.facts.district.value?.english).toBe("Bhagalpur");
    expect(returned.facts.delayMonths.value).toBe(3);
  });

  it("warns and keeps sensitive values out of HAQ state at the filter-entry checkpoint", () => {
    const state = advanceTo(startGuide(), "enter_filter");
    expect(state.portalAssistance.currentStep).toBe("enter_filter");
    expect(isSensitivePortalText("मेरा आधार 123456789012" )).toBe(true);
    expect(isSensitivePortalText("लाभार्थी ID 123456789" )).toBe(true);
    expect(isSensitivePortalText("मेरा OTP 1234" )).toBe(true);
    expect(isSensitivePortalText("भागलपुर" )).toBe(false);
    expect(state.lastUserTranscript).toBe("हाँ, मैं खुद कर सकता हूँ");
  });

  it("guides existing voice commands through ordered steps and hides all HAQ input for personal filter entry", () => {
    let state = startGuide();
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "दोबारा बताइए" });
    expect(state.portalAssistance.currentStep).toBe("select_year");
    expect(state.currentPromptHindi).toMatch(/वित्तीय वर्ष/);
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ, हो गया" });
    expect(state.portalAssistance.currentStep).toBe("select_filter");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "अगला" });
    expect(state.portalAssistance.currentStep).toBe("enter_filter");
    const blocked = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "कुछ व्यक्तिगत विवरण" });
    expect(blocked.portalAssistance.currentStep).toBe("enter_filter");
    const onAction = vi.fn();
    render(<PortalGuide portal={state.portalAssistance} onAction={onAction} onStopSpeech={vi.fn()} onSpeak={vi.fn()} voiceControls={voiceControls} />);
    expect(screen.queryByRole("button", { name: /इस कदम का जवाब बोलें/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/यहाँ लिखकर भेजें/)).not.toBeInTheDocument();
    state = caseReducer(state, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: state.portalAssistance.sessionId, step: "review_result" });
    expect(state.portalAssistance.currentStep).toBe("review_result");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "भुगतान लंबित दिखा" });
    expect(state.portalAssistance.resultAvailability).toBe("user_reported");
    expect(state.portalAssistance.resultProvenance?.source).toBe("user_confirmation");
  });

  it("cancels cleanly and preserves confirmed pension facts and the existing guidance route", () => {
    const started = startGuide();
    const cancelled = caseReducer(started, { type: "CANCEL_PORTAL_GUIDANCE" });
    expect(cancelled.portalAssistance.sessionStatus).toBe("cancelled");
    expect(cancelled.portalAssistance.cancelled).toBe(true);
    expect(cancelled.facts.district.value?.english).toBe("Bhagalpur");
    expect(cancelled.facts.delayMonths.value).toBe(3);
    expect(cancelled.guidancePath).toBe("check_elabharthi_status");
  });

  it.each(["authentication_required", "captcha_required"] as const)("pauses safely when %s appears", (reason) => {
    const state = caseReducer(startGuide(), { type: "PORTAL_GUIDANCE_UNAVAILABLE", reason });
    expect(state.portalAssistance.sessionStatus).toBe("unavailable");
    expect(state.portalAssistance.failureReason).toBe(reason);
    expect(state.portalAssistance.currentStep).toBeNull();
    expect(state.guidancePath).toBe("check_elabharthi_status");
  });

  it.each(["portal_unavailable", "unexpected_page", "other"] as const)("returns to manual guidance after %s", (reason) => {
    const state = caseReducer(startGuide(), { type: "PORTAL_GUIDANCE_UNAVAILABLE", reason });
    expect(state.portalAssistance.sessionStatus).toBe("unavailable");
    expect(state.portalAssistance.resultAvailability).toBe("not_reported");
    expect(state.facts.district.value?.english).toBe("Bhagalpur");
  });

  it("ignores stale responses from an older portal session", () => {
    let state = startGuide();
    const staleId = state.portalAssistance.sessionId;
    state = caseReducer(state, { type: "CANCEL_PORTAL_GUIDANCE" });
    state = caseReducer(state, { type: "START_PORTAL_GUIDANCE" });
    const next = caseReducer(state, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: staleId, step: "select_filter" });
    expect(next.portalAssistance.currentStep).toBe("select_year");
  });

  it("accepts a broad outcome only after manual review and records user-reported provenance", () => {
    const state = advanceTo(startGuide(), "review_result");
    const result = caseReducer(state, { type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId: state.portalAssistance.sessionId, outcome: "pending" });
    expect(result.facts.reportedPaymentOutcome.value).toBe("pending");
    expect(result.facts.reportedPaymentOutcome.provenance?.source).toBe("user_confirmation");
    expect(result.portalAssistance.resultAvailability).toBe("user_reported");
    expect(result.portalAssistance.resultProvenance?.source).toBe("user_confirmation");
    expect(result.guidancePath).toBe("unresolved_grievance_redressal");
  });

  it("rejects invalid, fixture-like, and stale results instead of presenting them as genuine", () => {
    const state = advanceTo(startGuide(), "review_result");
    const invalid = caseReducer(state, { type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId: state.portalAssistance.sessionId, outcome: "fixture-paid" as never });
    expect(invalid.portalAssistance.resultAvailability).toBe("not_reported");
    expect(invalid.facts.reportedPaymentOutcome.value).toBeNull();
    const stale = caseReducer(state, { type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId: state.portalAssistance.sessionId + 99, outcome: "paid" });
    expect(stale.portalAssistance.resultAvailability).toBe("not_reported");
  });

  it("records an unclear outcome without repeatedly offering automated access", () => {
    const state = advanceTo(startGuide(), "review_result");
    const result = caseReducer(state, { type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId: state.portalAssistance.sessionId, outcome: "unknown" });
    expect(result.portalAssistance.resultAvailability).toBe("unknown");
    expect(result.portalAssistance.eligible).toBe(false);
    expect(result.facts.reportedPaymentOutcome.status).toBe("explicitly_unknown");
  });

  it("does not persist active portal sessions or sensitive browser state in saved cases", () => {
    localStorage.clear();
    const saved = startGuide({ ...reachPaymentGuidance(), savedConsentGiven: true });
    expect(saved.portalAssistance.sessionStatus).toBe("guided");
    expect(saveCaseWithConsent(takeSnapshot(saved))).toBe(true);
    const raw = JSON.parse(localStorage.getItem("haq_resolve_saved_case_v2") ?? "{}");
    expect(raw.schemaVersion).toBe("3.0.0");
    expect(raw.portalAssistance).toBeUndefined();
    const loaded = loadSavedCase();
    expect(loaded).not.toBeNull();
    const resumed = caseReducer(initialCaseState, { type: "RESUME_SAVED_CASE_PAYLOAD", saved: loaded! });
    expect(resumed.portalAssistance.sessionStatus).toBe("not_started");
    expect(resumed.facts.district.value?.english).toBe("Bhagalpur");
  });
});
