import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { caseReducer, initialCaseState } from "@/lib/workflow/reducer";

interface RecordedRun {
  id: string;
  prompt: string;
  transcript: string;
  provider: string;
  detected_language: string;
}

const recordedRuns = (JSON.parse(readFileSync(
  resolve(process.cwd(), "data/voice-evaluation/freeze-acceptance-synthetic-en.json"),
  "utf8",
)) as { human_speaker: boolean; runs: RecordedRun[] });

describe("production ASR synthetic recording replay", () => {
  it("routes three real service transcripts through case facts, clarification and assistance", () => {
    expect(recordedRuns.human_speaker).toBe(false);
    expect(recordedRuns.runs).toHaveLength(3);
    expect(recordedRuns.runs.every((run) => run.provider === "faster_whisper" && run.detected_language === "en")).toBe(true);

    const complaint = recordedRuns.runs.find((run) => run.id === "complaint-duration-district");
    const status = recordedRuns.runs.find((run) => run.id === "payment-status-negation");
    const helper = recordedRuns.runs.find((run) => run.id === "nearby-helper-website");
    expect(complaint && status && helper).toBeTruthy();
    if (!complaint || !status || !helper) return;

    let state = caseReducer(initialCaseState, { type: "SUBMIT_INPUT", transcript: complaint.transcript });
    expect(state.facts.issueCategory.value).toBe("delayed_pension");
    expect(state.facts.delayMonths.value).toBe(3);
    expect(state.facts.district.status).not.toBe("confirmed");
    if (state.pendingConfirmation) state = caseReducer(state, { type: "CONFIRM_PENDING" });

    state = { ...state, view: "conversation", step: "district" };
    const districtClarification = caseReducer(state, { type: "SUBMIT_INPUT", transcript: complaint.transcript });
    expect(districtClarification.currentPromptHindi).toBe("क्या आपने गया जिला कहा?");
    expect(districtClarification.facts.district.status).toBe("unconfirmed");
    state = caseReducer(districtClarification, { type: "SUBMIT_INPUT", transcript: "yes" });
    expect(state.facts.district.status).toBe("confirmed");

    state = { ...state, view: "conversation", step: "status_check" };
    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: status.transcript });
    expect(state.facts.paymentStatusChecked.value).toBe("no");
    expect(state.step).toBe("assistance_capability");

    state = caseReducer(state, { type: "SUBMIT_INPUT", transcript: helper.transcript });
    expect(state.assistance.trustedHelperAvailable).toBe("yes");
    expect(state.assistance.preference).toBe("helper");
    expect(state.view).toBe("guidance");
  });
});
