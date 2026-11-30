import { z } from "zod";

export const IssueCategorySchema = z.enum([
  "delayed_pension",
  "bank_aadhaar_dbt_seeding",
  "life_certificate_jeevan_pramaan",
  "unresolved_grievance_redressal",
  "unknown",
]);
export type IssueCategory = z.infer<typeof IssueCategorySchema>;

export const BeneficiaryRoleSchema = z.enum([
  "self",
  "mother",
  "father",
  "spouse",
  "relative",
  "helper",
]);
export type BeneficiaryRole = z.infer<typeof BeneficiaryRoleSchema>;

export const PaymentStatusKnowledgeSchema = z.enum(["yes", "no", "unknown"]);
export type PaymentStatusKnowledge = z.infer<typeof PaymentStatusKnowledgeSchema>;

export const PensionSchemeSchema = z.enum([
  "mukhyamantri_vridhjan",
  "indira_gandhi_old_age",
  "indira_gandhi_widow",
  "laxmi_bai_widow",
  "laxmi_bai_social_security",
  "disability_pension",
  "bihar_state_disability",
  "other",
  "unknown",
]);
export type PensionScheme = z.infer<typeof PensionSchemeSchema>;

export const ReportedPaymentOutcomeSchema = z.enum([
  "paid",
  "paid_not_received",
  "pending",
  "failed",
  "rejected",
  "dbt_rejected",
  "seeding_issue",
  "error",
  "unknown",
]);
export type ReportedPaymentOutcome = z.infer<typeof ReportedPaymentOutcomeSchema>;

export const CaseActionAttemptSchema = z.enum([
  "portal_checked",
  "bank_contacted",
  "verification_attempted",
  "grievance_filed",
  "helper_consulted",
]);
export type CaseActionAttempt = z.infer<typeof CaseActionAttemptSchema>;

export const DistrictSchema = z.object({
  hindi: z.string().min(1),
  english: z.string().min(1),
});
export type District = z.infer<typeof DistrictSchema>;

export const FactSourceSchema = z.enum([
  "user_utterance",
  "user_confirmation",
  "user_correction",
  "default",
]);
export type FactSource = z.infer<typeof FactSourceSchema>;

export const FactProvenanceSchema = z.object({
  source: FactSourceSchema,
  utteranceText: z.string(),
  timestamp: z.number(),
});
export type FactProvenance = z.infer<typeof FactProvenanceSchema>;

export const MultiFactParseResultSchema = z.object({
  issueCategory: IssueCategorySchema.optional(),
  beneficiaryRole: BeneficiaryRoleSchema.optional(),
  district: DistrictSchema.optional(),
  delayMonths: z.number().int().min(1).max(60).optional(),
  delayMonthsUnknown: z.boolean().default(false),
  paymentStatusChecked: PaymentStatusKnowledgeSchema.optional(),
  reportedPaymentOutcome: ReportedPaymentOutcomeSchema.optional(),
  pensionScheme: PensionSchemeSchema.optional(),
  actionsAttempted: z.array(CaseActionAttemptSchema).optional(),
  rawUtterance: z.string(),
  ambiguous: z.boolean().default(false),
  unrelated: z.boolean().default(false),
});
export type MultiFactParseResult = z.infer<typeof MultiFactParseResultSchema>;

export const CorrectionTypeSchema = z.enum([
  "district",
  "delay_duration",
  "payment_status",
  "beneficiary_role",
  "general_mistake",
  "none",
]);
export type CorrectionType = z.infer<typeof CorrectionTypeSchema>;

export const CorrectionParseResultSchema = z.object({
  isCorrection: z.boolean(),
  correctionType: CorrectionTypeSchema,
  newDistrict: DistrictSchema.optional(),
  newDelayMonths: z.number().int().min(1).max(60).optional(),
  newPaymentStatus: PaymentStatusKnowledgeSchema.optional(),
  correctedText: z.string().optional(),
});
export type CorrectionParseResult = z.infer<typeof CorrectionParseResultSchema>;

export const PensionComplaintParseSchema = z.object({
  recognized: z.boolean(),
  issueCategory: IssueCategorySchema,
  delayMonths: z.number().int().min(1).max(60).optional(),
  ambiguous: z.boolean(),
});
export type PensionComplaintParse = z.infer<typeof PensionComplaintParseSchema>;

export const StatusCheckParseSchema = z.object({
  recognized: z.boolean(),
  answer: PaymentStatusKnowledgeSchema.nullable(),
  ambiguous: z.boolean(),
});
export type StatusCheckParse = z.infer<typeof StatusCheckParseSchema>;

export const GuidancePathSchema = z.enum([
  "check_elabharthi_status",
  "bank_aadhaar_dbt_seeding",
  "life_certificate_jeevan_pramaan",
  "unresolved_grievance_redressal",
  "already_checked_phase1_limit",
]);
export type GuidancePath = z.infer<typeof GuidancePathSchema>;

// Persistence Schema for consent-based storage
export const SavedCaseSchema = z.object({
  schemaVersion: z.union([z.literal("2.0.0"), z.literal("3.0.0")]),
  caseId: z.string().min(1),
  createdAt: z.number(),
  updatedAt: z.number(),
  issueCategory: IssueCategorySchema.nullable(),
  beneficiaryRole: BeneficiaryRoleSchema.nullable(),
  district: DistrictSchema.nullable(),
  delayMonths: z.number().nullable(),
  delayMonthsUnknown: z.boolean().default(false),
  paymentStatusChecked: PaymentStatusKnowledgeSchema.nullable(),
  reportedPaymentOutcome: ReportedPaymentOutcomeSchema.nullable().optional(),
  pensionScheme: PensionSchemeSchema.nullable().optional(),
  actionsAttempted: z.array(CaseActionAttemptSchema).optional(),
  confirmedFactKeys: z.array(z.string()),
  guidancePath: GuidancePathSchema.nullable(),
  step: z.string(),
  responseLanguage: z.enum(["hindi", "hinglish", "english", "regional"]).optional(),
  assistance: z.object({
    digitalCapability: z.enum(["yes", "no", "unsure", "unknown"]).nullable().optional(),
    trustedHelperAvailable: z.enum(["yes", "no", "unsure"]).nullable().optional(),
    preference: z.enum(["self", "helper", "official", "declined"]).nullable().optional(),
    progress: z.enum(["not_started", "planning", "attempted", "needs_help", "user_reports_resolved"]).nullable().optional(),
  }).optional(),
});
export type SavedCase = z.infer<typeof SavedCaseSchema>;
