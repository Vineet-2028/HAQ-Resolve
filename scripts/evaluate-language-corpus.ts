import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildDevelopmentCorpus, evaluateHeldoutCorpus, type LanguageCorpusCase } from "../src/lib/language/evaluation";
import { normalizeRegionalText } from "../src/lib/language/normalize";

const root = process.cwd();
const dataDir = resolve(root, "data/language-evaluation/v1");
const development = buildDevelopmentCorpus();
const heldout = readFileSync(resolve(dataDir, "heldout.jsonl"), "utf8").trim().split(/\r?\n/).map((line) => JSON.parse(line) as LanguageCorpusCase);

const developmentKeys = new Set(development.map((item) => `${item.language}:${normalizeRegionalText(item.text)}`));
const duplicate = heldout.find((item) => developmentKeys.has(`${item.language}:${normalizeRegionalText(item.text)}`));
if (duplicate) throw new Error(`Held-out exact duplicate leaked from development: ${duplicate.id}`);
const tokenSet = (text: string) => new Set(normalizeRegionalText(text).split(/\s+/).filter(Boolean));
const nearDuplicatePairs = heldout.flatMap((item) => development
  .filter((dev) => dev.language === item.language)
  .filter((dev) => {
    const a = tokenSet(item.text); const b = tokenSet(dev.text);
    const intersection = [...a].filter((token) => b.has(token)).length;
    const union = new Set([...a, ...b]).size;
    return union > 0 && intersection / union >= 0.8;
  }).map((dev) => ({ heldoutId: item.id, developmentId: dev.id })));
if (nearDuplicatePairs.length) throw new Error(`Held-out near duplicate leaked: ${JSON.stringify(nearDuplicatePairs[0])}`);
if (new Set(heldout.map((item) => item.id)).size !== heldout.length) throw new Error("Held-out case IDs must be unique.");
if (heldout.some((item) => item.split !== "heldout" || item.nativeSpeakerReviewed || item.sourceType !== "synthetic")) throw new Error("Unexpected held-out provenance or split metadata.");

mkdirSync(dataDir, { recursive: true });
writeFileSync(resolve(dataDir, "development.jsonl"), development.map((item) => JSON.stringify(item)).join("\n") + "\n", "utf8");
const report = {
  corpusVersion: "1.0.0",
  generatedAt: new Date().toISOString(),
  provenance: "All development and held-out examples are synthetic, internally authored, and not native-speaker reviewed. No speech or generalization claim is made from the dictionary development split.",
  developmentCounts: Object.fromEntries([...new Set(development.map((item) => item.language))].map((language) => [language, development.filter((item) => item.language === language).length])),
  heldout: evaluateHeldoutCorpus(heldout),
  heldoutCases: heldout.length,
  exactSplitDuplicates: 0,
  nearDuplicatePairs: nearDuplicatePairs.length,
  speechRecordings: 0,
  perLanguageSpeechMetrics: null,
};
writeFileSync(resolve(root, "docs/PHASE_5_EVALUATION_RESULTS.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report, null, 2));
