import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initialCaseState, caseReducer } from "../src/lib/workflow/reducer";
import { interpretUserTurn } from "../src/lib/workflow/interpret";
import { parseDistrict, parseReportedPaymentOutcome, parseStatusCheckAnswer } from "../src/lib/intent/parser";
import { performance } from "node:perf_hooks";

const fixture = JSON.parse(readFileSync(resolve("data/voice-evaluation/closure-synthetic-en.json"), "utf8")) as {
  source_type: string;
  asr_provider: string;
  model_id: string;
  language_hint: string;
  detected_language: string;
  transcript: string;
  audio_duration_seconds: number;
  warm_asr_runs: Array<{ client_round_trip_ms: number; service_total_ms: number; inference_ms: number }>;
};

const interpreted = interpretUserTurn(fixture.transcript);
let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: fixture.transcript });
const plannerSamples: number[] = [];
for (let i = 0; i < 100; i += 1) {
  const started = performance.now();
  let sampleState = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: fixture.transcript });
  if (sampleState.pendingConfirmation) sampleState = caseReducer(sampleState, { type: "CONFIRM_PENDING" });
  plannerSamples.push(performance.now() - started);
}
if (state.pendingConfirmation) state = caseReducer(state, { type: "CONFIRM_PENDING" });
const districtCandidate = parseDistrict(fixture.transcript);
const sorted = (values: number[]) => [...values].sort((a, b) => a - b);
const nearestRank = (values: number[], p: number) => sorted(values)[Math.max(0, Math.ceil(values.length * p) - 1)];

console.log(JSON.stringify({
  source_type: fixture.source_type,
  asr: {
    provider: fixture.asr_provider,
    model: fixture.model_id,
    language_hint: fixture.language_hint,
    detected_language: fixture.detected_language,
    transcript: fixture.transcript,
  },
  semantic_interpretation: {
    intent: interpreted.intent,
    evidence: interpreted.evidence,
    issue: interpreted.multiFacts.issueCategory,
    delay_months: interpreted.multiFacts.delayMonths,
    district_candidate: districtCandidate,
    status_answer: parseStatusCheckAnswer(fixture.transcript),
    reported_outcome: parseReportedPaymentOutcome(fixture.transcript),
    assistance: interpreted.assistance,
  },
  resulting_workflow: {
    view: state.view,
    step: state.step,
    prompt: state.currentPromptHindi,
    issue: state.facts.issueCategory,
    district: state.facts.district,
    delay_months: state.facts.delayMonths,
    status_checked: state.facts.paymentStatusChecked,
    assistance: state.assistance,
  },
  planner_replay: {
    sample_count: plannerSamples.length,
    p50_ms: nearestRank(plannerSamples, 0.5),
    p95_ms: nearestRank(plannerSamples, 0.95),
    includes_synthetic_transcript_interpretation_and_confirmation: true,
  },
  warm_asr: {
    sample_count: fixture.warm_asr_runs.length,
    client_round_trip_ms_p50: nearestRank(fixture.warm_asr_runs.map(run => run.client_round_trip_ms), 0.5),
    client_round_trip_ms_p95: nearestRank(fixture.warm_asr_runs.map(run => run.client_round_trip_ms), 0.95),
    service_total_ms_p50: nearestRank(fixture.warm_asr_runs.map(run => run.service_total_ms), 0.5),
    service_total_ms_p95: nearestRank(fixture.warm_asr_runs.map(run => run.service_total_ms), 0.95),
    inference_ms_p50: nearestRank(fixture.warm_asr_runs.map(run => run.inference_ms), 0.5),
    inference_ms_p95: nearestRank(fixture.warm_asr_runs.map(run => run.inference_ms), 0.95),
  },
}, null, 2));
