import { parseAssistanceSignals, parseCorrection, parseMultiFacts, parsePensionComplaint, parseReportedPaymentOutcome, parseStatusCheckAnswer, isRepeatRequest, isPreviousQuestionRequest, isStopRequest, isRestartRequest } from "../intent/parser";
import { LANGUAGE_IDS, LANGUAGE_PACKS } from "./registry";
import type { LanguageId, LanguageMeaning } from "./types";

export interface LanguageCorpusCase {
  id: string;
  language: LanguageId;
  split: "development" | "heldout";
  text: string;
  sourceType: "synthetic" | "sourced" | "recorded";
  nativeSpeakerReviewed: boolean;
  task: "meaning" | "complaint" | "status" | "digital" | "helper" | "outcome" | "control" | "correction" | "unrelated";
  expected: string;
}

export interface LanguageEvaluationRow {
  language: LanguageId;
  total: number;
  correct: number;
  accuracy: number | null;
  byTask: Record<string, { total: number; correct: number }>;
}

export function buildDevelopmentCorpus(): LanguageCorpusCase[] {
  return LANGUAGE_IDS.flatMap((language) => LANGUAGE_PACKS[language].phrases.slice(0, 30).map((phrase, index) => ({
    id: `${language}-dev-${String(index + 1).padStart(2, "0")}`,
    language,
    split: "development" as const,
    text: phrase.expression,
    sourceType: "synthetic" as const,
    nativeSpeakerReviewed: false,
    task: "meaning" as const,
    expected: phrase.meaning,
  })));
}

export function evaluateHeldoutCorpus(cases: readonly LanguageCorpusCase[]): LanguageEvaluationRow[] {
  return LANGUAGE_IDS.map((language) => {
    const rows = cases.filter((item) => item.language === language && item.split === "heldout");
    const byTask: Record<string, { total: number; correct: number }> = {};
    let correct = 0;
    for (const row of rows) {
      let actual: string | undefined;
      switch (row.task) {
        case "meaning": actual = undefined; break;
        case "complaint": actual = parsePensionComplaint(row.text).recognized ? parsePensionComplaint(row.text).issueCategory : "unknown"; break;
        case "status": actual = parseStatusCheckAnswer(row.text).answer ?? "ambiguous"; break;
        case "digital": actual = parseAssistanceSignals(row.text).digitalCapability ?? "unrecognized"; break;
        case "helper": actual = parseAssistanceSignals(row.text).trustedHelperAvailable ?? "unrecognized"; break;
        case "outcome": actual = parseReportedPaymentOutcome(row.text) ?? "unrecognized"; break;
        case "control": actual = isRepeatRequest(row.text) ? "repeat" : isPreviousQuestionRequest(row.text) ? "back" : isStopRequest(row.text) ? "stop" : isRestartRequest(row.text) ? "restart" : "unrecognized"; break;
        case "correction": actual = parseCorrection(row.text).isCorrection ? "correction" : "unrecognized"; break;
        case "unrelated": actual = parseMultiFacts(row.text).unrelated ? "unrelated" : "recognized"; break;
      }
      const task = byTask[row.task] ?? { total: 0, correct: 0 };
      task.total += 1;
      if (actual === row.expected) { correct += 1; task.correct += 1; }
      byTask[row.task] = task;
    }
    return { language, total: rows.length, correct, accuracy: rows.length ? correct / rows.length : null, byTask };
  });
}

export function isDevelopmentPhraseMeaning(language: LanguageId, text: string, expected: string): boolean {
  return LANGUAGE_PACKS[language].phrases.some((phrase) => phrase.expression === text && phrase.meaning === expected as LanguageMeaning);
}
