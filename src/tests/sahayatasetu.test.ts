import { describe, expect, it } from "vitest";
import { buildAssistanceSlip, planAssistance, type AssistanceMode } from "@/lib/sahayatasetu/engine";
import { OFFICIAL_SOURCES } from "@/lib/guidance/sources";
import type { CaseSnapshot, GuidancePath } from "@/lib/workflow/types";
import type { ResolutionResult } from "@/lib/guidance/resolution";

const paths: GuidancePath[] = ["check_elabharthi_status", "already_checked_phase1_limit", "bank_aadhaar_dbt_seeding", "life_certificate_jeevan_pramaan", "unresolved_grievance_redressal"];
const modes: AssistanceMode[] = ["self", "helper", "official"];

describe("SahayataSetu deterministic planner", () => {
  for (const path of paths) for (const mode of modes) for (const digital of ["yes", "no", "unsure"] as const) {
    it(`${path} supports ${mode} with digital capability ${digital}`, () => {
      const plan = planAssistance(path, mode, digital, true);
      expect(plan.stepsHindi.length).toBeGreaterThanOrEqual(3);
      expect(plan.sourceIds.length).toBeGreaterThan(0);
      expect(plan.sourceIds.every((id) => Boolean(OFFICIAL_SOURCES[id]))).toBe(true);
      expect(plan.titleHindi).toBeTruthy();
      expect(plan.limitsHindi.join(" ")).toContain("सरकारी रिकॉर्ड");
      expect(plan.mode).toBe(mode === "self" && digital !== "yes" ? "helper" : mode);
    });
  }

  it("reroutes a person unable to work digitally and without a helper to official assistance", () => {
    expect(planAssistance("check_elabharthi_status", "self", "no", false).mode).toBe("official");
  });
  it("preserves a chosen self-service route when the user says digital work is feasible", () => {
    expect(planAssistance("check_elabharthi_status", "self", "yes", null).mode).toBe("self");
  });
  it("does not overrule an explicit helper preference", () => {
    expect(planAssistance("bank_aadhaar_dbt_seeding", "helper", "yes", true).mode).toBe("helper");
  });
  it("uses a bank route for explicit bank or DBT pathway", () => {
    expect(planAssistance("bank_aadhaar_dbt_seeding", "official", "no", false).serviceHindi).toContain("बैंक");
  });
  it("uses the official life-authentication guidance for that pathway", () => {
    expect(planAssistance("life_certificate_jeevan_pramaan", "official", "no", false).stepsHindi.join(" ")).toContain("CSC");
  });
  it("routes unresolved state grievance to Bihar Lok Shikayat", () => {
    expect(planAssistance("unresolved_grievance_redressal", "official", "no", false).sourceIds).toContain("bihar_lok_shikayat");
  });
});

const state = {
  caseId: "test", view: "guidance", step: "complete", pendingConfirmation: null, currentPromptHindi: "", currentPromptKey: "", lastUserTranscript: null,
  statusFeedbackHindi: null, clarificationNeeded: false, guidancePath: "check_elabharthi_status", assistance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null }, savedConsentGiven: false,
  facts: { issueCategory: {value:"delayed_pension",status:"confirmed",provenance:"user"}, beneficiaryRole:{value:"self",status:"confirmed",provenance:null}, district:{value:null,status:"missing",provenance:null}, delayMonths:{value:3,status:"confirmed",provenance:"user"}, paymentStatusChecked:{value:null,status:"missing",provenance:null}, reportedPaymentOutcome:{value:null,status:"missing",provenance:null}, pensionScheme:{value:"unknown",status:"explicitly_unknown",provenance:"user"}, actionsAttempted:{value:[],status:"missing",provenance:null} },
} as unknown as CaseSnapshot;
const resolution = { confirmedFactsHindi: ["पेंशन 3 महीने से रुकी हुई बताई गई है"] } as ResolutionResult;

describe("offline assistance slip privacy and disclosure", () => {
  for (const path of paths) for (const mode of modes) {
    it(`builds reviewable ${mode} slip for ${path}`, () => {
      const plan = planAssistance(path, mode, "yes", null);
      const slip = buildAssistanceSlip(state, resolution, plan);
      expect(slip).toContain("सरकारी प्रमाणपत्र");
      expect(slip).toContain("पुष्टि की गई समस्या");
      expect(slip).toContain("आधिकारिक स्रोत");
      expect(slip).toContain("यह उपयोगकर्ता द्वारा बताई जानकारी");
      expect(slip).not.toMatch(/\b(?:\d{12}|\d{10,18})\b/);
    });
  }
  it("clearly marks unknown pension scheme rather than inferring it", () => {
    expect(buildAssistanceSlip(state, resolution, planAssistance("check_elabharthi_status", "self", "yes", null))).toContain("योजना की पुष्टि नहीं हुई");
  });
  it("includes no beneficiary identifiers or helper contact details", () => {
    const slip = buildAssistanceSlip(state, resolution, planAssistance("check_elabharthi_status", "helper", "yes", true));
    expect(slip).not.toMatch(/आधार संख्या\s*[:：]|खाता संख्या\s*[:：]|मोबाइल नंबर\s*[:：]/);
  });
});
