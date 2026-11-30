import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseAssistanceSignals, parseCorrection, parseMultiFacts, parsePensionComplaint, parseReportedPaymentOutcome, parseStatusCheckAnswer, isRepeatRequest, isPreviousQuestionRequest, isStopRequest, isRestartRequest } from "../src/lib/intent/parser";
import type { LanguageCorpusCase } from "../src/lib/language/evaluation";
import { normalizeRegionalText } from "../src/lib/language/normalize";

const root = process.cwd();
const dir = resolve(root, "data/language-evaluation/v2");
const source = resolve(dir, "independent-synthetic.jsonl");
const cases = readFileSync(source, "utf8").trim().split(/\r?\n/).map((line) => JSON.parse(line) as LanguageCorpusCase);
const v1 = resolve(root, "data/language-evaluation/v1");
const prior = ["development.jsonl", "heldout.jsonl"].flatMap((name) => readFileSync(resolve(v1, name), "utf8").trim().split(/\r?\n/).map((line) => JSON.parse(line) as LanguageCorpusCase));
const tokenSet = (text: string) => new Set(normalizeRegionalText(text).split(/\s+/).filter(Boolean));
const similarity = (aText: string, bText: string) => {
  const a = tokenSet(aText); const b = tokenSet(bText);
  const intersection = [...a].filter((token) => b.has(token)).length;
  return intersection / new Set([...a, ...b]).size;
};
if (new Set(cases.map((item) => item.id)).size !== cases.length) throw new Error("Independent evaluation IDs must be unique.");
if (cases.some((item) => item.split !== "heldout" || item.sourceType !== "synthetic" || item.nativeSpeakerReviewed)) throw new Error("Independent split/provenance metadata is invalid.");
const overlaps = cases.flatMap((item) => prior.filter((old) => old.language === item.language && similarity(item.text, old.text) >= 0.8).map((old) => `${item.id} overlaps ${old.id}`));
const intraSet = cases.flatMap((item, index) => cases.slice(index + 1).filter((other) => other.language === item.language && similarity(item.text, other.text) >= 0.8).map((other) => `${item.id} overlaps ${other.id}`));
if (overlaps.length || intraSet.length) throw new Error(`Exact/near-duplicate leakage: ${[...overlaps, ...intraSet][0]}`);

const rows = cases.map((item) => {
  let actual: string;
  switch (item.task) {
    case "complaint": { const parsed = parsePensionComplaint(item.text); actual = parsed.recognized ? parsed.issueCategory : "unknown"; break; }
    case "status": actual = parseStatusCheckAnswer(item.text).answer ?? "ambiguous"; break;
    case "digital": actual = parseAssistanceSignals(item.text).digitalCapability ?? "unrecognized"; break;
    case "helper": actual = parseAssistanceSignals(item.text).trustedHelperAvailable ?? "unrecognized"; break;
    case "outcome": actual = parseReportedPaymentOutcome(item.text) ?? "unrecognized"; break;
    case "control": actual = isRepeatRequest(item.text) ? "repeat" : isPreviousQuestionRequest(item.text) ? "back" : isStopRequest(item.text) ? "stop" : isRestartRequest(item.text) ? "restart" : "unrecognized"; break;
    case "correction": actual = parseCorrection(item.text).isCorrection ? "correction" : "unrecognized"; break;
    case "unrelated": actual = parseMultiFacts(item.text).unrelated ? "unrelated" : "recognized"; break;
    default: actual = "unsupported_task";
  }
  return { id: item.id, language: item.language, task: item.task, expected: item.expected, actual, correct: actual === item.expected };
});
const languages = [...new Set(cases.map((item) => item.language))];
const byLanguage = languages.map((language) => {
  const selected = rows.filter((row) => row.language === language);
  return { language, total: selected.length, correct: selected.filter((row) => row.correct).length, accuracy: selected.filter((row) => row.correct).length / selected.length,
    byTask: Object.fromEntries([...new Set(selected.map((row) => row.task))].map((task) => [task, { total: selected.filter((row) => row.task === task).length, correct: selected.filter((row) => row.task === task && row.correct).length }])) };
});
const sha256 = createHash("sha256").update(readFileSync(source)).digest("hex");
const report = { corpusVersion: "2.0.0", frozenDataset: "independent-synthetic.jsonl", sha256, authoredIndependentlyFromV1: true,
  provenance: "Internally authored synthetic English, Hindi, and Hinglish text cases; not native-speaker reviewed. This is a frozen parser diagnostic split, not evidence of independent native-language generalization or speech accuracy.",
  heldoutCases: cases.length, casesPerLanguage: Object.fromEntries(languages.map((language) => [language, cases.filter((item) => item.language === language).length])), exactNearDuplicatePairs: 0,
  byLanguage, errors: rows.filter((row) => !row.correct) };
mkdirSync(resolve(root, "docs"), { recursive: true });
writeFileSync(resolve(root, "docs/PHASE_5_INDEPENDENT_EVALUATION_RESULTS.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report, null, 2));
