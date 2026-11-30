import { describe, expect, it } from "vitest";
import { buildGrievanceDraft, resolveCase } from "@/lib/guidance/resolution";
import { OFFICIAL_SOURCES } from "@/lib/guidance/sources";
import {
  containsSensitiveIdentifier,
  parseCaseActionAttempts,
  parsePensionComplaint,
  parsePensionScheme,
  parseReportedPaymentOutcome,
} from "@/lib/intent/parser";
import { caseReducer, initialCaseState, takeSnapshot } from "@/lib/workflow/reducer";

describe("Phase 3: verified resolution scenarios", () => {
  it.each([
    ["लंबित", "pending"], ["भुगतान लंबित है", "pending"], ["payment pending", "pending"],
    ["असफल", "failed"], ["failed payment", "failed"], ["भुगतान विफल", "failed"],
    ["अस्वीकार", "rejected"], ["payment rejected", "rejected"],
    ["DBT rejected", "dbt_rejected"], ["DBT अस्वीकार", "dbt_rejected"],
    ["seeding issue", "seeding_issue"], ["सीडिंग में समस्या", "seeding_issue"],
    ["पोर्टल पर त्रुटि", "error"], ["error", "error"],
    ["भुगतान सफल", "paid"], ["payment successful", "paid"],
    ["भुगतान सफल पर खाते में नहीं मिला", "paid_not_received"],
    ["paid but money not received", "paid_not_received"],
    ["पता नहीं", "unknown"], ["याद नहीं", "unknown"],
  ] as const)("payment outcome: %s → %s", (utterance, expected) => {
    expect(parseReportedPaymentOutcome(utterance)).toBe(expected);
  });

  it.each([
    ["मुख्यमंत्री वृद्धजन पेंशन", "mukhyamantri_vridhjan"],
    ["मुख्यमंत्री वृद्धा योजना", "mukhyamantri_vridhjan"],
    ["Indira Gandhi old age pension", "indira_gandhi_old_age"],
    ["लक्ष्मी बाई पेंशन", "laxmi_bai_widow"],
    ["Indira Gandhi widow pension", "indira_gandhi_widow"],
    ["दिव्यांग पेंशन", "disability_pension"],
  ] as const)("scheme alias: %s", (utterance, expected) => {
    expect(parsePensionScheme(utterance)).toBe(expected);
  });

  it.each([
    "123456789012", "०१२३४५६७८९०१", "123456789", "123456789012345678",
    "Aadhaar 1234 5678 9012", "आधार १२३४ ५६७८ ९०१२", "OTP 4582",
    "ओटीपी 4582", "PIN 1234", "पिन 1234", "account number 12345678",
    "खाता संख्या 12345678", "मेरा Aadhaar: 1234-5678-9012", "OTP: १२३४",
    "PIN: ७७८८",
  ])("sensitive identifier is rejected: %s", (utterance) => {
    expect(containsSensitiveIdentifier(utterance)).toBe(true);
  });

  it.each([
    ["मेरी पेंशन नहीं आई", "delayed_pension"],
    ["मेरी pension तीन महीने से pending", "delayed_pension"],
    ["बैंक ने payment reject किया", "bank_aadhaar_dbt_seeding"],
    ["DBT rejected", "bank_aadhaar_dbt_seeding"],
    ["आधार seeding में समस्या", "bank_aadhaar_dbt_seeding"],
    ["जीवन प्रमाण नहीं हो रहा", "life_certificate_jeevan_pramaan"],
    ["Jeevan Pramaan problem", "life_certificate_jeevan_pramaan"],
    ["मेरी शिकायत का जवाब नहीं मिला", "unresolved_grievance_redressal"],
    ["pension grievance unresolved", "unresolved_grievance_redressal"],
    ["नमस्ते", "unknown"],
  ] as const)("complaint category: %s", (utterance, expected) => {
    expect(parsePensionComplaint(utterance).issueCategory).toBe(expected);
  });

  it.each([
    ["मेरी पेंशन 3 महीने से नहीं आई", "गया", "check_elabharthi_status"],
    ["बैंक ने DBT reject किया", "पटना", "bank_aadhaar_dbt_seeding"],
    ["जीवन प्रमाण में समस्या", "नालंदा", "life_certificate_jeevan_pramaan"],
    ["मेरी शिकायत का जवाब नहीं मिला", "गया", "unresolved_grievance_redressal"],
    ["मेरी पेंशन नहीं आई", "पटना", "check_elabharthi_status"],
  ] as const)("conversation selects %s pathway", (complaint, district, expected) => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: complaint });
    for (let turn = 0; turn < 8 && state.view !== "guidance"; turn += 1) {
      if (state.step === "confirm_batch") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
      else if (state.step === "district") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: district });
      else if (state.step === "status_check") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      else if (state.step === "payment_result") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "लंबित" });
      else if (state.step === "assistance_capability") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
      else if (state.step === "assistance_helper") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
      else break;
    }
    expect(state.guidancePath).toBe(expected);
    expect(state.view).toBe("guidance");
    const resolution = resolveCase(takeSnapshot(state));
    expect(resolution.spokenGuidanceHindi.length).toBeGreaterThan(40);
    expect(resolution.spokenGuidanceHindi.length).toBeLessThan(500);
  });

  it.each([
    ["bihar_elabharthi_payment_status", "https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx"],
    ["bihar_elabharthi_home", "https://elabharthi.bihar.gov.in/"],
    ["bihar_elabharthi_life_certificate", "https://elabharthi.bihar.gov.in/Link1/Public/ViewMore.aspx"],
    ["bihar_sspmis_scheme_list", "https://www.sspmis.bihar.gov.in/"],
    ["uidai_dbt_aadhaar", "https://uidai.gov.in/en/direct-benefit-transfer"],
    ["dbt_bharat_seeding", "https://dbtbharat.gov.in/data/dbt_payments/Step-by-Step-guide-for-getting-Aadhaar-Seeding.pdf"],
    ["bihar_lok_shikayat", "https://lokshikayat.bihar.gov.in/"],
    ["rbi_ombudsman_2026", "https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153"],
  ] as const)("source registry link is official: %s", (id, url) => {
    expect(OFFICIAL_SOURCES[id].url).toBe(url);
    expect(OFFICIAL_SOURCES[id].reviewDate).toBe("2026-11-29");
    expect(OFFICIAL_SOURCES[id].caveatsHindi.length).toBeGreaterThan(0);
  });

  it.each([
    "पोर्टल पर स्थिति देखी", "मैंने status check किया", "बैंक से संपर्क किया",
    "शिकायत दर्ज की", "परिवार से मदद ली",
  ])("records only recognized action attempt: %s", (utterance) => {
    expect(parseCaseActionAttempts(utterance).length).toBeGreaterThan(0);
  });

  it("creates a reviewable grievance draft from a completed delayed-payment case", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन 3 महीने से नहीं आई" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं" });
    const draft = buildGrievanceDraft(takeSnapshot(state));
    expect(draft).toContain("जिला: गया");
    expect(draft).toContain("3 महीने");
    expect(draft).toContain("केवल लाभार्थी द्वारा बताई जानकारी");
    expect(draft).not.toMatch(/\d{4,}/);
  });

  it("labels every portal result as user-reported and routes typed SahayataSetu channels", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन 3 महीने से नहीं आई" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "लंबित" });
    const result = resolveCase(takeSnapshot(state));
    expect(result.evidenceStatementHindi).toContain("HAQ ने पोर्टल नहीं देखा");
    expect(result.sahayataSetu.officialChannels).toContain("bihar_grievance_portal");
    expect(result.sahayataSetu.attendanceRequirement).toBe("unknown");
  });

  it("recomputes the pathway after the user corrects a life-certificate report to a bank issue", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "जीवन प्रमाण में समस्या" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    expect(state.guidancePath).toBe("life_certificate_jeevan_pramaan");
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "नहीं, बैंक की समस्या है" });
    expect(state.guidancePath).toBe("bank_aadhaar_dbt_seeding");
    expect(state.facts.district.value?.hindi).toBe("गया");
  });

  it("keeps scheme clarification explicit for a reported bank problem", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "बैंक ने DBT reject किया" });
    if (state.step === "confirm_batch") state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    const result = resolveCase(takeSnapshot(state));
    expect(result.candidatePathways).toContain("bank_aadhaar_dbt_seeding");
    expect(result.requiredClarificationHindi.join(" ")).toContain("लागू पेंशन योजना");
    expect(result.safetyWarningsHindi.join(" ")).toContain("केवल भुगतान देर");
  });

  it("does not prescribe an Aadhaar mandate for a portal success report", () => {
    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: "मेरी पेंशन 3 महीने से नहीं आई" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "गया" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "हाँ" });
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: "भुगतान सफल" });
    const result = resolveCase(takeSnapshot(state));
    expect(result.pathway).toBe("bank_aadhaar_dbt_seeding");
    expect(result.requiredDocumentsHindi).toEqual([]);
    expect(result.sourceIds).not.toContain("uidai_dbt_aadhaar");
    expect(result.evidenceStatementHindi).toContain("HAQ ने पोर्टल नहीं देखा");
  });
});
