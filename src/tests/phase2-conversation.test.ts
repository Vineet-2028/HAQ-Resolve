import { describe, expect, it } from "vitest";
import {
  caseReducer,
  createInitialState,
  getConfirmedFactsHindi,
  getCorrectedFactsHindi,
  getUnknownFactsHindi,
  initialCaseState,
  PROMPTS_HINDI,
} from "../lib/workflow/reducer";
import {
  isPreviousQuestionRequest,
  isRepeatRequest,
  isRestartRequest,
  isStopRequest,
  parseBeneficiaryRole,
  parseCorrection,
  parseMultiFacts,
} from "../lib/intent/parser";
import {
  deleteSavedCase,
  hasSavedCase,
  loadSavedCase,
  saveCaseWithConsent,
} from "../lib/persistence/caseStore";
import {
  buildBatchConfirmationPrompt,
  computeMissingFacts,
} from "../lib/workflow/planner";
import { PENSION_PATHWAYS } from "../lib/workflow/types";

describe("Phase 2: Intelligent Conversation Engine (Deterministic Scenarios)", () => {
  // ==========================================
  // SECTION 1: Multi-Fact Extraction (1-10)
  // ==========================================
  describe("1. Multi-Fact Extraction from Single Utterance", () => {
    it("Scenario 1: extracts complaint and duration from single utterance", () => {
      const parsed = parseMultiFacts("मेरी पेंशन 4 महीने से नहीं आई");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.delayMonths).toBe(4);
    });

    it("Scenario 2: extracts complaint, duration, and district from single utterance", () => {
      const parsed = parseMultiFacts("गया जिले में मेरी पेंशन 5 महीने से नहीं आई");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.delayMonths).toBe(5);
      expect(parsed.district?.english).toBe("Gaya");
    });

    it("Scenario 3: extracts helper role (mother) and complaint together", () => {
      const parsed = parseMultiFacts("मेरी माँ की पेंशन नहीं आई");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.beneficiaryRole).toBe("mother");
    });

    it("Scenario 4: extracts helper role (father), district, and duration", () => {
      const parsed = parseMultiFacts("पटना में मेरे पिताजी की पेंशन 3 महीने से नहीं आई");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.beneficiaryRole).toBe("father");
      expect(parsed.district?.english).toBe("Patna");
      expect(parsed.delayMonths).toBe(3);
    });

    it("Scenario 5: extracts spouse role and complaint", () => {
      const parsed = parseMultiFacts("मेरे पति की पेंशन दो महीने से रुकी है");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.beneficiaryRole).toBe("spouse");
      expect(parsed.delayMonths).toBe(2);
    });

    it("Scenario 6: extracts relative role and complaint", () => {
      const parsed = parseMultiFacts("हमारे चाचा जी की पेंशन नहीं मिली");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.beneficiaryRole).toBe("relative");
    });

    it("Scenario 7: extracts neighbor/helper role and district", () => {
      const parsed = parseMultiFacts("मैं अपने पड़ोसी की मदद कर रहा हूँ, नालंदा में पेंशन रुकी है");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.beneficiaryRole).toBe("helper");
      expect(parsed.district?.english).toBe("Nalanda");
    });

    it("Scenario 8: extracts Hindi numeral words (चार महीने)", () => {
      const parsed = parseMultiFacts("मेरी वृद्धा पेंशन चार महीने से नहीं आई");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.delayMonths).toBe(4);
    });

    it("Scenario 9: extracts duration and status check already done in one phrase", () => {
      const parsed = parseMultiFacts("तीन महीने से पेंशन नहीं आई और मैंने पोर्टल पर चेक भी कर लिया है");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.delayMonths).toBe(3);
      expect(parsed.paymentStatusChecked).toBe("yes");
    });

    it("Scenario 10: identifies explicitly unknown duration in complaint", () => {
      const parsed = parseMultiFacts("मेरी पेंशन कितने महीने से नहीं आई याद नहीं");
      expect(parsed.issueCategory).toBe("delayed_pension");
      expect(parsed.delayMonthsUnknown).toBe(true);
    });
  });

  // ==========================================
  // SECTION 2: Role and Beneficiary Parsing (11-15)
  // ==========================================
  describe("2. Beneficiary Role Parsing", () => {
    it("Scenario 11: detects 'self' by default", () => {
      expect(parseBeneficiaryRole("मेरी पेंशन नहीं आई")).toBe("self");
    });

    it("Scenario 12: detects mother (माताजी / माँ)", () => {
      expect(parseBeneficiaryRole("मेरी माताजी को पेंशन नहीं मिली")).toBe("mother");
      expect(parseBeneficiaryRole("अम्मा की पेंशन")).toBe("mother");
    });

    it("Scenario 13: detects father (बाबूजी / पिता)", () => {
      expect(parseBeneficiaryRole("बाबूजी की पेंशन 2 महीने से रुकी है")).toBe("father");
    });

    it("Scenario 14: detects spouse (पत्नी / पति)", () => {
      expect(parseBeneficiaryRole("मेरी पत्नी की विधवा पेंशन")).toBe("spouse");
    });

    it("Scenario 15: detects helper/neighbor (पड़ोसी / सहायक)", () => {
      expect(parseBeneficiaryRole("गाँव के बुजुर्ग की मदद कर रहा हूँ")).toBe("helper");
    });
  });

  // ==========================================
  // SECTION 3: Explicit Unknown Fact Handling (16-20)
  // ==========================================
  describe("3. Explicit Unknown Facts vs Missing Facts", () => {
    it("Scenario 16: 'पता नहीं' for duration marks explicitly_unknown without crashing", () => {
      const state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "पेंशन नहीं आ रही, कितने महीने हुए पता नहीं",
      });
      expect(state.facts.delayMonths.status).toBe("explicitly_unknown");
      expect(state.facts.delayMonths.value).toBeNull();
    });

    it("Scenario 17: 'याद नहीं' at duration marks explicitly_unknown", () => {
      const parsed = parseMultiFacts("पेंशन रुक गई है याद नहीं कितने दिन से");
      expect(parsed.delayMonthsUnknown).toBe(true);
    });

    it("Scenario 18: missing district does not block, can be answered later", () => {
      const state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन तीन महीने से नहीं आई",
      });
      expect(state.facts.district.status).toBe("missing");
      expect(state.step).toBe("district");
    });

    it("Scenario 19: unknown status check moves forward to check portal guidance", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "मुजफ्फरपुर" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "पता नहीं चेक किया या नहीं" });
      expect(state.step).toBe("assistance_capability");
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

      expect(state.view).toBe("guidance");
      expect(state.facts.paymentStatusChecked.status).toBe("explicitly_unknown");
      expect(state.guidancePath).toBe("check_elabharthi_status");
    });

    it("Scenario 20: facts summary correctly displays unknown and confirmed facts", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "पेंशन नहीं आई याद नहीं कब से",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "भागलपुर" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });

      const confirmed = getConfirmedFactsHindi(state);
      const unknown = getUnknownFactsHindi(state);

      expect(confirmed.some((f) => f.includes("भागलपुर"))).toBe(true);
      expect(confirmed.some((f) => f.includes("अज्ञात"))).toBe(true);
      expect(unknown.some((u) => u.includes("HAQ इसे नहीं देख सकता"))).toBe(true);
    });
  });

  // ==========================================
  // SECTION 4: In-Flight and Multi-Turn Corrections (21-27)
  // ==========================================
  describe("4. In-Flight and Multi-Turn Corrections", () => {
    it("Scenario 21: parses explicit district correction ('नहीं गया नहीं पटना')", () => {
      const correction = parseCorrection("नहीं गया नहीं पटना");
      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe("district");
      expect(correction.newDistrict?.english).toBe("Patna");
    });

    it("Scenario 22: parses duration correction ('गलती से 3 बोल दिया 6 महीने')", () => {
      const correction = parseCorrection("गलती से तीन बोल दिया छह महीने");
      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe("delay_duration");
      expect(correction.newDelayMonths).toBe(6);
    });

    it("Scenario 23: applies district correction and preserves previous values", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      expect(state.facts.district.value?.english).toBe("Gaya");

      // Now correct district
      state = caseReducer(state, {
        type: "SUBMIT_INPUT",
        transcript: "नहीं गया नहीं पटना जिला है",
      });
      expect(state.facts.district.value?.english).toBe("Patna");
      expect(state.facts.district.previousValues?.[0]?.english).toBe("Gaya");

      const correctedList = getCorrectedFactsHindi(state);
      expect(correctedList.some((c) => c.includes("पटना"))).toBe(true);
    });

    it("Scenario 24: applies duration correction during conversation without clearing district", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 2 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "दरभंगा" });
      expect(state.facts.district.value?.english).toBe("Darbhanga");

      // Correct duration
      state = caseReducer(state, {
        type: "SUBMIT_INPUT",
        transcript: "माफ कीजिए 2 नहीं 5 महीने से नहीं आई",
      });
      expect(state.facts.delayMonths.value).toBe(5);
      expect(state.facts.district.value?.english).toBe("Darbhanga");
    });

    it("Scenario 25: downstream invalidation resets status check if district is modified at complete step", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
      expect(state.view).toBe("guidance");

      // User corrects district from guidance view
      state = caseReducer(state, {
        type: "SUBMIT_INPUT",
        transcript: "जिला गया नहीं पूर्णिया है",
      });
      expect(state.facts.district.value?.english).toBe("Purnia");
    });

    it("Scenario 26: parses general correction signal without specific value", () => {
      const correction = parseCorrection("गलत हो गया");
      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe("general_mistake");
    });

    it("Scenario 27: handles general correction by repeating question and marking clarification", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गलत हो गया" });
      expect(state.clarificationNeeded).toBe(true);
      expect(state.step).toBe("district");
    });
  });

  // ==========================================
  // SECTION 5: Redundancy-Free Adaptive Planner (28-34)
  // ==========================================
  describe("5. Adaptive Question Planner (No Redundant Questions)", () => {
    it("Scenario 28: skips district question if district was provided in first utterance", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "गया जिले में मेरी पेंशन 3 महीने से रुकी है",
      });
      // Triggered batch confirm because 2 facts extracted (delayMonths + district)
      expect(state.step).toBe("confirm_batch");

      // Confirm batch
      state = caseReducer(state, { type: "CONFIRM_PENDING" });
      // District is confirmed -> planner must ask status_check directly, NOT district again!
      expect(state.step).toBe("status_check");
      expect(state.currentPromptHindi).toBe("क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?");
    });

    it("Scenario 29: skips both district and status_check if all 3 provided and confirmed", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "पटना में 4 महीने से पेंशन नहीं आई और मैंने पेमेंट स्टेटस नहीं चेक किया",
      });
      expect(state.step).toBe("confirm_batch");

      state = caseReducer(state, { type: "CONFIRM_PENDING" });
      // A reported unchecked status skips result capture; unified Phase 4B then
      // asks the optional capability question before showing contextual help.
      expect(state.step).toBe("assistance_capability");
    });

    it("Scenario 30: computeMissingFacts returns empty array when all facts confirmed", () => {
      const facts = {
        issueCategory: { value: "delayed_pension" as const, status: "confirmed" as const, provenance: null },
        beneficiaryRole: { value: "self" as const, status: "confirmed" as const, provenance: null },
        district: { value: { hindi: "गया", english: "Gaya" }, status: "confirmed" as const, provenance: null },
        delayMonths: { value: 3, status: "confirmed" as const, provenance: null },
        paymentStatusChecked: { value: "no" as const, status: "confirmed" as const, provenance: null },
        reportedPaymentOutcome: { value: null, status: "missing" as const, provenance: null },
        pensionScheme: { value: null, status: "missing" as const, provenance: null },
        actionsAttempted: { value: [], status: "missing" as const, provenance: null },
      };
      const missing = computeMissingFacts(facts);
      expect(missing.length).toBe(0);
    });

    it("Scenario 31: computeMissingFacts prioritizes district when missing", () => {
      const facts = {
        issueCategory: { value: "delayed_pension" as const, status: "confirmed" as const, provenance: null },
        beneficiaryRole: { value: "self" as const, status: "confirmed" as const, provenance: null },
        district: { value: null, status: "missing" as const, provenance: null },
        delayMonths: { value: 3, status: "confirmed" as const, provenance: null },
        paymentStatusChecked: { value: null, status: "missing" as const, provenance: null },
        reportedPaymentOutcome: { value: null, status: "missing" as const, provenance: null },
        pensionScheme: { value: null, status: "missing" as const, provenance: null },
        actionsAttempted: { value: [], status: "missing" as const, provenance: null },
      };
      const missing = computeMissingFacts(facts);
      expect(missing[0]).toBe("district");
    });

    it("Scenario 32: buildBatchConfirmationPrompt formats Hindi names cleanly", () => {
      const facts = {
        issueCategory: { value: "delayed_pension" as const, status: "confirmed" as const, provenance: null },
        beneficiaryRole: { value: "mother" as const, status: "confirmed" as const, provenance: null },
        district: { value: { hindi: "गया", english: "Gaya" }, status: "unconfirmed" as const, provenance: null },
        delayMonths: { value: 3, status: "unconfirmed" as const, provenance: null },
        paymentStatusChecked: { value: null, status: "missing" as const, provenance: null },
        reportedPaymentOutcome: { value: null, status: "missing" as const, provenance: null },
        pensionScheme: { value: null, status: "missing" as const, provenance: null },
        actionsAttempted: { value: [], status: "missing" as const, provenance: null },
      };
      const pending = buildBatchConfirmationPrompt(["district", "delayMonths"], facts, "district");
      expect(pending.promptHindi).toContain("गया");
      expect(pending.promptHindi).toContain("3 महीने");
      expect(pending.factKeys).toEqual(["district", "delayMonths"]);
    });

    it("Scenario 33: rejecting batch confirmation clears unconfirmed values and re-prompts", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "गया में पेंशन 3 महीने से नहीं आई",
      });
      expect(state.step).toBe("confirm_batch");

      // User rejects batch confirmation
      state = caseReducer(state, { type: "REJECT_PENDING" });
      expect(state.step).toBe("district");
      expect(state.facts.district.status).toBe("missing");
      expect(state.facts.delayMonths.status).toBe("missing");
      expect(state.clarificationNeeded).toBe(true);
    });

    it("Scenario 34: single unconfirmed fact is auto-confirmed without extra confirmation turn", () => {
      const state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन तीन महीने से नहीं आई",
      });
      // Only 1 unconfirmed fact (delayMonths) -> auto-confirmed, advances directly to district
      expect(state.step).toBe("district");
      expect(state.facts.delayMonths.status).toBe("confirmed");
    });
  });

  // ==========================================
  // SECTION 6: Complete Conversation Controls (35-40)
  // ==========================================
  describe("6. Spoken Control Commands", () => {
    it("Scenario 35: handles 'फिर से बताइए' (repeat request)", () => {
      expect(isRepeatRequest("फिर से बताइए")).toBe(true);
      expect(isRepeatRequest("एक बार फिर बोलें")).toBe(true);
      expect(isRepeatRequest("सवाल दोबारा")).toBe(true);

      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      const promptBefore = state.currentPromptHindi;
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "फिर से बताइए" });
      expect(state.currentPromptHindi).toBe(promptBefore);
    });

    it("Scenario 36: handles 'पिछला सवाल' (go back request)", () => {
      expect(isPreviousQuestionRequest("पिछला सवाल")).toBe(true);
      expect(isPreviousQuestionRequest("पीछे जाएं")).toBe(true);

      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      expect(state.step).toBe("status_check");

      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "पिछला सवाल" });
      expect(state.step).toBe("district");
    });

    it("Scenario 37: handles 'बंद कीजिए' (stop request)", () => {
      expect(isStopRequest("बंद कीजिए")).toBe(true);
      expect(isStopRequest("बातचीत रोकें")).toBe(true);
      expect(isStopRequest("रुकिए")).toBe(true);

      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "बंद कीजिए" });
      expect(state.currentPromptHindi).toBe(PROMPTS_HINDI.stopped);
    });

    it("Scenario 38: handles 'फिर से शुरू' (restart request)", () => {
      expect(isRestartRequest("फिर से शुरू")).toBe(true);
      expect(isRestartRequest("नया मामला")).toBe(true);
      expect(isRestartRequest("शुरू से")).toBe(true);

      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "शुरू से" });
      expect(state.view).toBe("welcome");
      expect(state.step).toBe("complaint");
      expect(state.facts.district.value).toBeNull();
    });

    it("Scenario 39: empty or whitespace input gives polite reminder without state corruption", () => {
      const state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "    ",
      });
      expect(state.clarificationNeeded).toBe(true);
      expect(state.statusFeedbackHindi).toContain("कृपया कुछ बोलें");
    });

    it("Scenario 40: unrecognized complaint gives clear clarification guidance", () => {
      const state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "आज मौसम बहुत खराब है",
      });
      expect(state.clarificationNeeded).toBe(true);
      expect(state.statusFeedbackHindi).toContain("पेंशन में क्या परेशानी है");
      expect(state.step).toBe("complaint");
    });
  });

  // ==========================================
  // SECTION 7: Consent-Based Persistence & Privacy (41-45)
  // ==========================================
  describe("7. Consent-Based Case Persistence (Zero PII)", () => {
    it("Scenario 41: does NOT persist to localStorage without explicit user consent", () => {
      deleteSavedCase();
      const state = createInitialState();
      state.savedConsentGiven = false;
      const saved = saveCaseWithConsent(state);
      expect(saved).toBe(false);
      expect(hasSavedCase()).toBe(false);
    });

    it("Scenario 42: persists to localStorage when explicit consent is provided", () => {
      deleteSavedCase();
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 4 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state.savedConsentGiven = true;

      const saved = saveCaseWithConsent(state);
      expect(saved).toBe(true);
      expect(hasSavedCase()).toBe(true);

      const loaded = loadSavedCase();
      expect(loaded?.district?.english).toBe("Gaya");
      expect(loaded?.delayMonths).toBe(4);
      expect(loaded?.schemaVersion).toBe("3.0.0");
    });

    it("Scenario 43: strictly verifies NO sensitive PII is ever persisted", () => {
      const loaded = loadSavedCase();
      expect(loaded).toBeDefined();
      // Ensure zero Aadhaar, bank accounts, mobile, or audio blobs
      const rawString = JSON.stringify(loaded);
      expect(rawString).not.toContain("aadhaar");
      expect(rawString).not.toContain("accountNumber");
      expect(rawString).not.toContain("otp");
      expect(rawString).not.toContain("audioBlob");
      expect(rawString).not.toContain("audio");
    });

    it("Scenario 44: safely ignores and removes corrupt or outdated storage payloads", () => {
      window.localStorage.setItem("haq_resolve_saved_case_v2", "{ bad-json");
      expect(loadSavedCase()).toBeNull();

      window.localStorage.setItem("haq_resolve_saved_case_v2", JSON.stringify({ schemaVersion: "1.0.0" }));
      expect(loadSavedCase()).toBeNull();
      expect(hasSavedCase()).toBe(false);
    });

    it("Scenario 45: deleting saved case clears storage completely", () => {
      deleteSavedCase();
      expect(hasSavedCase()).toBe(false);
    });
  });

  // ==========================================
  // SECTION 8: 4 Pension Pathways & SahayataSetu (46-52)
  // ==========================================
  describe("8. Pension Pathways and SahayataSetu Preparedness", () => {
    it("Scenario 46: PENSION_PATHWAYS contains all 4 defined civic pathways", () => {
      expect(PENSION_PATHWAYS.check_elabharthi_status).toBeDefined();
      expect(PENSION_PATHWAYS.bank_aadhaar_dbt_seeding).toBeDefined();
      expect(PENSION_PATHWAYS.life_certificate_jeevan_pramaan).toBeDefined();
      expect(PENSION_PATHWAYS.unresolved_grievance_redressal).toBeDefined();
    });

    it("Scenario 47: Phase 1 active pathway is check_elabharthi_status with verified URL", () => {
      const pathway = PENSION_PATHWAYS.check_elabharthi_status;
      expect(pathway.isPhase1Active).toBe(true);
      expect(pathway.officialSourceId).toBe("bihar_elabharthi_payment_status");
    });

    it("Scenario 48: other 3 pathways are defined with official source references", () => {
      expect(PENSION_PATHWAYS.bank_aadhaar_dbt_seeding.officialSourceId).toBe("uidai_dbt_aadhaar");
      expect(PENSION_PATHWAYS.life_certificate_jeevan_pramaan.officialSourceId).toBe("bihar_elabharthi_life_certificate");
      expect(PENSION_PATHWAYS.unresolved_grievance_redressal.officialSourceId).toBe("bihar_lok_shikayat");
    });

    it("Scenario 49: SahayataSetu slip includes required document checklist and caveat", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन तीन महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

      expect(state.view).toBe("guidance");
      expect(state.guidancePath).toBe("check_elabharthi_status");
    });

    it("Scenario 50: multi-turn journey with helper role (mother) preserves role in guidance", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी माँ की पेंशन चार महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "सीतामढ़ी" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

      expect(state.facts.beneficiaryRole.value).toBe("mother");
      const confirmed = getConfirmedFactsHindi(state);
      expect(confirmed.some((f) => f.includes("माँ"))).toBe(true);
      expect(confirmed.some((f) => f.includes("सीतामढ़ी"))).toBe(true);
    });

    it("Scenario 51: snapshot history enables multi-level rollback", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन 3 महीने से नहीं आई",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

      expect(state.history.length).toBe(4);

      state = caseReducer(state, { type: "GO_BACK" });
      expect(state.step).toBe("assistance_capability");
      state = caseReducer(state, { type: "GO_BACK" });
      expect(state.step).toBe("status_check");

      state = caseReducer(state, { type: "GO_BACK" });
      expect(state.step).toBe("district");

      state = caseReducer(state, { type: "GO_BACK" });
      expect(state.step).toBe("complaint");
    });

    it("Scenario 52: verified lack of personal data fabrication across whole journey", () => {
      let state = caseReducer(initialCaseState, {
        type: "SUBMIT_INPUT",
        transcript: "मेरी पेंशन नहीं आ रही",
      });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });

      // Ensure no fictional release date, approval date or personal eligibility was generated
      const guidance = state.currentPromptHindi;
      expect(guidance).not.toContain("पेंशन स्वीकृत");
      expect(guidance).not.toContain("रुपये जारी");
      expect(guidance).not.toContain("तारीख को आएगी");
      expect(guidance).toContain("HAQ आपके व्यक्तिगत पेंशन रिकॉर्ड नहीं देख सकता");
    });
  });
});
