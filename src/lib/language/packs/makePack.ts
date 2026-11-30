import type { LanguageId, LanguageMeaning, LanguagePack, RegionalPhrase } from "../types";

export type PhraseSeed = readonly [LanguageMeaning, string, string?, string?];

export function makePack(
  id: LanguageId,
  displayName: string,
  inputSupport: LanguagePack["inputSupport"],
  phrases: readonly PhraseSeed[],
): LanguagePack {
  const records: RegionalPhrase[] = phrases.map(([meaning, expression, context, ambiguity]) => ({
    expression,
    language: id,
    meaning,
    context: context ?? "Pension-resolution conversation; interpret only when consistent with the active question.",
    provenance: "HAQ Phase 5 internally authored development cue; not copied from a corpus and not validated by a native speaker.",
    reviewStatus: "internally_authored_unreviewed",
    knownAmbiguity: ambiguity ?? null,
    nativeSpeakerValidated: false,
  }));
  return {
    id,
    displayName,
    inputSupport,
    speechRecognition: "unverified",
    spokenResponse: id === "english" ? "english_voice_if_installed_otherwise_text" : "hindi_fallback",
    phrases: records,
  };
}
