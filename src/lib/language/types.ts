export type LanguageId = "hindi" | "hinglish" | "bhojpuri" | "maithili" | "magahi" | "angika" | "bajjika" | "english";

export type LanguageMeaning =
  | "pension_delay" | "payment_stopped" | "partial_payment"
  | "status_checked" | "status_not_checked" | "status_unknown"
  | "payment_paid" | "payment_pending" | "payment_failed" | "payment_rejected"
  | "bank_problem" | "life_verification_problem" | "unresolved_grievance"
  | "yes" | "no" | "unknown" | "uncertain"
  | "mobile_yes" | "mobile_no" | "mobile_unsure"
  | "helper_yes" | "helper_no"
  | "preference_official" | "preference_declined" | "preference_helper" | "preference_self"
  | "portal_consent" | "portal_refusal" | "progress_done"
  | "correction" | "repeat" | "back" | "stop" | "restart";

export type PhraseReviewStatus = "internally_authored_unreviewed" | "source_reviewed" | "native_speaker_reviewed";

export interface RegionalPhrase {
  /** Original authored spelling retained for audit; matching is done on a separate normalized copy. */
  expression: string;
  language: LanguageId;
  meaning: LanguageMeaning;
  context: string;
  provenance: string;
  reviewStatus: PhraseReviewStatus;
  knownAmbiguity: string | null;
  nativeSpeakerValidated: boolean;
}

export interface LanguagePack {
  id: LanguageId;
  displayName: string;
  inputSupport: "legacy_hindi_hinglish_plus_authored_cues" | "experimental_authored_text_cues" | "english_text_cues";
  speechRecognition: "supported_unmeasured" | "unverified";
  spokenResponse: "hindi_fallback" | "english_voice_if_installed_otherwise_text";
  phrases: readonly RegionalPhrase[];
}

export interface LanguageInterpretation {
  originalTranscript: string;
  normalizedCandidate: string;
  meanings: LanguageMeaning[];
  matchedPhrases: RegionalPhrase[];
  ambiguous: boolean;
  clarificationNeeded: boolean;
  languageCandidates: LanguageId[];
}
