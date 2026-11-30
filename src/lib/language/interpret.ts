import { normalizeRegionalText } from "./normalize";
import { matchRegionalPhrases } from "./registry";
import type { LanguageInterpretation, LanguageMeaning, RegionalPhrase } from "./types";

const CONFLICTS: readonly (readonly LanguageMeaning[])[] = [
  ["status_checked", "status_not_checked"], ["payment_paid", "payment_pending", "payment_failed", "payment_rejected"],
  ["yes", "no"], ["mobile_yes", "mobile_no", "mobile_unsure"], ["helper_yes", "helper_no"],
  ["preference_declined", "preference_official", "preference_helper", "preference_self"], ["portal_consent", "portal_refusal"],
];

export function interpretLanguageInput(originalTranscript: string): LanguageInterpretation {
  const matchedPhrases = matchRegionalPhrases(originalTranscript);
  const meanings = [...new Set(matchedPhrases.map((phrase) => phrase.meaning))];
  const ambiguous = CONFLICTS.some((group) => group.filter((meaning) => meanings.includes(meaning)).length > 1);
  return {
    originalTranscript,
    normalizedCandidate: normalizeRegionalText(originalTranscript),
    meanings: ambiguous ? meanings.filter((meaning) => !CONFLICTS.some((group) => group.includes(meaning) && group.some((other) => other !== meaning && meanings.includes(other)))) : meanings,
    matchedPhrases,
    ambiguous,
    clarificationNeeded: ambiguous,
    // These are packs whose authored phrases matched, not an inferred identity or language decision.
    languageCandidates: [...new Set(matchedPhrases.map((phrase) => phrase.language))],
  };
}

export function findRegionalMeaning(input: string, meaning: LanguageMeaning): RegionalPhrase | undefined {
  return matchRegionalPhrases(input).find((phrase) => phrase.meaning === meaning);
}
