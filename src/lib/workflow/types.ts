import type {
  BeneficiaryRole,
  District,
  FactProvenance,
  CaseActionAttempt,
  IssueCategory,
  PensionScheme,
  PaymentStatusKnowledge,
  ReportedPaymentOutcome,
  SavedCase,
} from "../intent/schema";

export type AppView = "welcome" | "conversation" | "guidance";
export type ConversationLanguage = "hindi" | "hinglish" | "english" | "regional";

export type WorkflowStep =
  | "complaint"
  | "confirm_batch"
  | "district"
  | "status_check"
  | "payment_result"
  | "assistance_capability"
  | "assistance_helper"
  | "complete";

export type DigitalCapability = "yes" | "no" | "unsure" | "unknown";
export type AssistancePreference = "self" | "helper" | "official" | "declined";
export type UserActionProgress = "not_started" | "planning" | "attempted" | "needs_help" | "user_reports_resolved";

export interface AssistanceState {
  digitalCapability: DigitalCapability | null;
  trustedHelperAvailable: "yes" | "no" | "unsure" | null;
  preference: AssistancePreference | null;
  progress: UserActionProgress | null;
  provenance?: {
    digitalCapability: FactProvenance | null;
    trustedHelperAvailable: FactProvenance | null;
    preference: FactProvenance | null;
    progress: FactProvenance | null;
  };
}

export type PortalGuideStep = "select_year" | "select_filter" | "enter_filter" | "review_result";
export type PortalFailureReason = "portal_unavailable" | "unexpected_page" | "authentication_required" | "captcha_required" | "other";
export interface PortalAssistanceState {
  eligible: boolean;
  service: "elabharthi_payment_status" | null;
  consent: "granted" | "declined" | null;
  sessionStatus: "not_started" | "guided" | "cancelled" | "unavailable";
  sessionId: number;
  currentStep: PortalGuideStep | null;
  manualActionRequired: boolean;
  resultAvailability: "not_reported" | "user_reported" | "unknown";
  resultProvenance: FactProvenance | null;
  cancelled: boolean;
  failureReason: PortalFailureReason | null;
}

export type GuidancePath =
  | "check_elabharthi_status"
  | "bank_aadhaar_dbt_seeding"
  | "life_certificate_jeevan_pramaan"
  | "unresolved_grievance_redressal"
  | "already_checked_phase1_limit";

export type FactKey =
  | "issueCategory"
  | "beneficiaryRole"
  | "district"
  | "delayMonths"
  | "paymentStatusChecked"
  | "reportedPaymentOutcome"
  | "pensionScheme";

export type FactStatus =
  | "missing"
  | "unconfirmed"
  | "confirmed"
  | "explicitly_unknown";

export interface FactState<T> {
  value: T;
  status: FactStatus;
  provenance: FactProvenance | null;
  previousValues?: T[];
}

export interface CaseFacts {
  issueCategory: FactState<IssueCategory | null>;
  beneficiaryRole: FactState<BeneficiaryRole>;
  district: FactState<District | null>;
  delayMonths: FactState<number | null>;
  paymentStatusChecked: FactState<PaymentStatusKnowledge | null>;
  reportedPaymentOutcome: FactState<ReportedPaymentOutcome | null>;
  pensionScheme: FactState<PensionScheme | null>;
  actionsAttempted: FactState<CaseActionAttempt[]>;
}

/**
 * HAQ SahayataSetu typed handoff data for Phase 4.
 * Phase 3 emits source-backed requirements only; it does not discover centers or route cases.
 */
export type AssistanceChannel =
  | "guided_self_service"
  | "trusted_helper"
  | "csc_vasudha"
  | "block_office"
  | "bank_branch"
  | "post_office"
  | "uidai_npci_status"
  | "bihar_grievance_portal"
  | "grievance_toll_free"
  | "grievance_receiving_counter"
  | "rbi_cms";

export interface SahayataSetuAssessment {
  canCompleteDigitally: boolean | null;
  hasTrustedHelper: boolean | null;
  preferredChannel: AssistanceChannel | null;
  recommendedServiceType?: AssistanceChannel | null;
  digitalRequirementsHindi?: string[];
  personalAttendanceRequired?: boolean | null;
}

export interface SahayataSetuNextActionRequirements {
  serviceType: AssistanceChannel;
  digitalRequirementsHindi: string[];
  officialChannels: AssistanceChannel[];
  confirmedPreparationFactsHindi: string[];
  attendanceRequirement: "verified_required" | "verified_not_required" | "unknown";
  sourceIds: string[];
}

export interface SahayataSetuSlip {
  caseId: string;
  issueCategory: IssueCategory;
  district: District | null;
  confirmedFactsHindi: string[];
  requiredDocumentsChecklistHindi: string[];
  channelInfoHindi: {
    title: string;
    description: string;
    caveat: string;
  };
}

export interface PendingConfirmation {
  factKeys: FactKey[];
  promptHindi: string;
  rejectionTargetStep: WorkflowStep;
}

export interface CaseSnapshot {
  caseId: string;
  view: AppView;
  step: WorkflowStep;
  facts: CaseFacts;
  pendingConfirmation: PendingConfirmation | null;
  currentPromptHindi: string;
  currentPromptKey: string;
  lastUserTranscript: string | null;
  statusFeedbackHindi: string | null;
  clarificationNeeded: boolean;
  guidancePath: GuidancePath | null;
  assistance: AssistanceState;
  portalAssistance: PortalAssistanceState;
  savedConsentGiven: boolean;
  responseLanguage?: ConversationLanguage;
}

export interface CaseState extends CaseSnapshot {
  history: CaseSnapshot[];
  // Phase 1 Backward Compatibility Getters
  issueCategory?: IssueCategory | null;
  beneficiaryRole?: BeneficiaryRole;
  district?: District | null;
  delayMonths?: number | null;
  paymentStatusChecked?: PaymentStatusKnowledge | null;
  reportedPaymentOutcome?: ReportedPaymentOutcome | null;
  pensionScheme?: PensionScheme | null;
}

export type CaseAction =
  | { type: "START_CONVERSATION" }
  | { type: "SUBMIT_INPUT"; transcript: string }
  | { type: "CONFIRM_PENDING" }
  | { type: "REJECT_PENDING" }
  | { type: "GO_BACK" }
  | { type: "RESTART" }
  | { type: "STOP_CONVERSATION" }
  | { type: "RESUME_SAVED_CASE"; state: CaseSnapshot }
  | { type: "RESUME_SAVED_CASE_PAYLOAD"; saved: SavedCase }
  | { type: "SET_SAVE_CONSENT"; consent: boolean }
  | { type: "SET_RESPONSE_LANGUAGE"; language: ConversationLanguage }
  | { type: "SET_ASSISTANCE_PREFERENCE"; preference: AssistancePreference | null }
  | { type: "SET_ASSISTANCE_PROGRESS"; progress: UserActionProgress | null }
  | { type: "START_PORTAL_GUIDANCE" }
  | { type: "DECLINE_PORTAL_GUIDANCE" }
  | { type: "ADVANCE_PORTAL_GUIDANCE"; sessionId: number; step: PortalGuideStep }
    | { type: "GO_BACK_PORTAL_GUIDANCE"; sessionId: number }
  | { type: "CANCEL_PORTAL_GUIDANCE" }
  | { type: "PORTAL_GUIDANCE_UNAVAILABLE"; reason: PortalFailureReason }
  | { type: "REPORT_PORTAL_PAYMENT_RESULT"; sessionId: number; outcome: ReportedPaymentOutcome | "unknown" };

/**
 * 4 Pension Pathways Supported by HAQ Resolve (Phases 1-3)
 */
export interface PensionPathwayDefinition {
  id: GuidancePath;
  nameHindi: string;
  nameEnglish: string;
  descriptionHindi: string;
  officialSourceId: string;
  isPhase1Active: boolean;
}

export const PENSION_PATHWAYS: Record<GuidancePath, PensionPathwayDefinition> = {
  check_elabharthi_status: {
    id: "check_elabharthi_status",
    nameHindi: "ई-लाभार्थी पेमेंट स्टेटस जांच",
    nameEnglish: "e-Labharthi Payment Status Check",
    descriptionHindi: "बिहार सरकार के ई-लाभार्थी पोर्टल पर लाभार्थी का भुगतान स्टेटस देखना।",
    officialSourceId: "bihar_elabharthi_payment_status",
    isPhase1Active: true,
  },
  bank_aadhaar_dbt_seeding: {
    id: "bank_aadhaar_dbt_seeding",
    nameHindi: "बैंक खाता आधार/DBT सीडिंग सहायता",
    nameEnglish: "Bank Account Aadhaar/DBT Seeding Assistance",
    descriptionHindi: "उपयोगकर्ता द्वारा बताई बैंक/DBT समस्या की सुरक्षित जाँच; कारण का अनुमान नहीं।",
    officialSourceId: "uidai_dbt_aadhaar",
    isPhase1Active: true,
  },
  life_certificate_jeevan_pramaan: {
    id: "life_certificate_jeevan_pramaan",
    nameHindi: "जीवन प्रमाणीकरण (Life Certificate) सत्यापन",
    nameEnglish: "Life Certificate / Jeevan Pramaan Verification",
    descriptionHindi: "बिहार e-Labharthi से लागू योजना की जीवन प्रमाण प्रक्रिया सत्यापित करना।",
    officialSourceId: "bihar_elabharthi_life_certificate",
    isPhase1Active: true,
  },
  unresolved_grievance_redressal: {
    id: "unresolved_grievance_redressal",
    nameHindi: "शिकायत निवारण (Grievance Redressal)",
    nameEnglish: "Unresolved Payment Grievance Redressal",
    descriptionHindi: "बताई लंबित भुगतान समस्या के लिए समीक्षा-योग्य मसौदा और बिहार लोक शिकायत माध्यम।",
    officialSourceId: "bihar_lok_shikayat",
    isPhase1Active: true,
  },
  already_checked_phase1_limit: {
    id: "already_checked_phase1_limit",
    nameHindi: "पहले से स्टेटस देखा हुआ (प्रथम चरण)",
    nameEnglish: "Already Checked Status (Phase 1 Baseline)",
    descriptionHindi: "प्रथम चरण में सीधे पोर्टल पुनः देखने की सुरक्षित सलाह।",
    officialSourceId: "bihar_elabharthi_payment_status",
    isPhase1Active: true,
  },
};
