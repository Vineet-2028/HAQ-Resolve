export const ELABHARTHI_PAYMENT_STATUS_URL = "https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx";

/** Exact public target only. No redirects, query parameters, scripts, or identifier data are added by HAQ. */
export function isAllowedPortalNavigation(input: string): boolean {
  try {
    const target = new URL(input);
    return target.protocol === "https:" && target.hostname === "elabharthi.bihar.gov.in" && target.pathname === "/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx" && target.search === "" && target.hash === "";
  } catch {
    return false;
  }
}

export const PORTAL_CAPABILITIES = {
  guidedNavigation: "implemented_manual_user_controlled",
  supervisedAutomation: "not_verified_disabled",
  officialResultExtraction: "not_verified_disabled",
} as const;

export function isSensitivePortalText(input: string): boolean {
  return /\b\d{9,}\b|(?:aadhaar|aadhar|आधार|otp|ओटीपी|beneficiary\s*(?:id|number)|लाभार्थी\s*(?:आईडी|संख्या)|account\s*(?:number|no)|खाता\s*संख्या|pin|पिन|password|पासवर्ड)/i.test(input);
}
