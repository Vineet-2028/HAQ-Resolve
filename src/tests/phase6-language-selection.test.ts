import { describe, expect, it } from "vitest";
import { caseReducer, createInitialState } from "@/lib/workflow/reducer";

describe("Phase 6 welcome language choice", () => {
  it("keeps the selected language and starts the shared conversation in English", () => {
    const chosen = caseReducer(createInitialState(), { type: "SET_RESPONSE_LANGUAGE", language: "english" });
    const started = caseReducer(chosen, { type: "START_CONVERSATION" });

    expect(started.responseLanguage).toBe("english");
    expect(started.view).toBe("conversation");
    expect(started.currentPromptHindi).toMatch(/English|pension/i);
  });

  it("can switch back to Hindi without creating a separate conversation", () => {
    const chosen = caseReducer(createInitialState(), { type: "SET_RESPONSE_LANGUAGE", language: "hindi" });
    const started = caseReducer(chosen, { type: "START_CONVERSATION" });

    expect(started.responseLanguage).toBe("hindi");
    expect(started.currentPromptHindi).toContain("पेंशन");
  });
});
