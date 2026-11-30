import { angikaPack } from "./packs/angika";
import { bajjikaPack } from "./packs/bajjika";
import { bhojpuriPack } from "./packs/bhojpuri";
import { englishPack } from "./packs/english";
import { hindiPack } from "./packs/hindi";
import { hinglishPack } from "./packs/hinglish";
import { magahiPack } from "./packs/magahi";
import { maithiliPack } from "./packs/maithili";
import { normalizeRegionalText } from "./normalize";
import type { LanguageId, LanguageMeaning, LanguagePack, RegionalPhrase } from "./types";

export const LANGUAGE_PACKS: Readonly<Record<LanguageId, LanguagePack>> = {
  hindi: hindiPack,
  hinglish: hinglishPack,
  bhojpuri: bhojpuriPack,
  maithili: maithiliPack,
  magahi: magahiPack,
  angika: angikaPack,
  bajjika: bajjikaPack,
  english: englishPack,
};

export const LANGUAGE_IDS = Object.keys(LANGUAGE_PACKS) as LanguageId[];

export function matchRegionalPhrases(input: string): RegionalPhrase[] {
  const text = ` ${normalizeRegionalText(input)} `;
  if (!text.trim()) return [];
  const matches: RegionalPhrase[] = [];
  for (const pack of Object.values(LANGUAGE_PACKS)) {
    for (const phrase of pack.phrases) {
      const candidate = ` ${normalizeRegionalText(phrase.expression)} `;
      if (candidate.trim() && text.includes(candidate)) matches.push(phrase);
    }
  }
  return matches;
}

export function hasRegionalMeaning(input: string, meaning: LanguageMeaning): boolean {
  return matchRegionalPhrases(input).some((phrase) => phrase.meaning === meaning);
}
