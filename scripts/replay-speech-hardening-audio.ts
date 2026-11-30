import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { parseAssistanceSignals, parseDistrict, parseMultiFacts, parseStatusCheckAnswer } from "../src/lib/intent/parser";
import { caseReducer, initialCaseState } from "../src/lib/workflow/reducer";

const fixture = JSON.parse(readFileSync(resolve("data/voice-evaluation/speech-hardening-synthetic-en.json"), "utf8")) as {
  runs: Array<{ id: string; transcript: string; client_round_trip_ms: number; service_total_ms: number; inference_ms: number }>;
};
const nearestRank = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * p) - 1)];

function makeReplayState(id: string) {
  const state = structuredClone(initialCaseState);
  state.view = "conversation";
  if (id === "complaint-duration-negation") {
    state.step = "complaint";
    return state;
  }

  // Context is supplied to replay each distinct clip at the point where that
  // spoken answer is expected. It is not ASR evidence from these clips.
  state.facts.issueCategory = { value: "delayed_pension", status: "confirmed", provenance: null };
  state.facts.district = { value: { hindi: "गया", english: "Gaya" }, status: "confirmed", provenance: null };
  if (id === "payment-status-negation") {
    state.step = "status_check";
    return state;
  }
  state.facts.paymentStatusChecked = { value: "no", status: "confirmed", provenance: null };
  state.step = "assistance_capability";
  return state;
}

const results = fixture.runs.map((run) => {
  const interpreted = parseMultiFacts(run.transcript);
  const assistance = parseAssistanceSignals(run.transcript);
  const status = parseStatusCheckAnswer(run.transcript);
  const replayState = makeReplayState(run.id);
  const state = caseReducer(replayState, { type: "SUBMIT_INPUT", transcript: run.transcript });
  const plannerRuns: number[] = [];
  for (let i = 0; i < 100; i += 1) {
    const started = performance.now();
    caseReducer(replayState, { type: "SUBMIT_INPUT", transcript: run.transcript });
    plannerRuns.push(performance.now() - started);
  }
  return {
    id: run.id,
    transcript: run.transcript,
    semantic_facts: {
      issue: interpreted.issueCategory,
      delay_months: interpreted.delayMonths,
      district_candidate: parseDistrict(run.transcript),
      payment_status_checked: status.answer,
      status_recognized: status.recognized,
      helper_available: assistance.trustedHelperAvailable,
      preference: assistance.preference,
      own_digital_capability: assistance.digitalCapability,
    },
    workflow_transition: {
      view: state.view,
      step: state.step,
      prompt: state.currentPromptHindi,
      district_fact_status: state.facts.district.status,
      duration_fact_status: state.facts.delayMonths.status,
    },
    replay_context: run.id === "complaint-duration-negation"
      ? "initial complaint; all state from ASR transcript"
      : "answer replayed at the matching workflow step; confirmed Gaya and other prerequisite facts were seeded only for contextual transition testing",
    planner_replay_100_ms: {
      sample_count: plannerRuns.length,
      p50: nearestRank(plannerRuns, 0.5),
      p95: nearestRank(plannerRuns, 0.95),
    },
  };
});

const percentiles = (field: "client_round_trip_ms" | "service_total_ms" | "inference_ms") => ({
  sample_count: fixture.runs.length,
  p50: nearestRank(fixture.runs.map((run) => run[field]), 0.5),
  p95: nearestRank(fixture.runs.map((run) => run[field]), 0.95),
});

console.log(JSON.stringify({
  stages: {
    asr_client_round_trip_ms: percentiles("client_round_trip_ms"),
    asr_service_total_ms: percentiles("service_total_ms"),
    asr_inference_ms: percentiles("inference_ms"),
    browser_capture_endpoint_ms: "not measured from physical microphone; app threshold configured at 1500 ms sustained silence",
    first_response_audio_ms: "not measured; no Hindi TTS provider/voice available",
    total_turn_ms: "not measured; no complete audible Hindi turn",
  },
  audio_replays: results,
}, null, 2));
