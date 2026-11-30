import { describe, expect, it } from "vitest";
import { parseGuidanceDetailCommand } from "@/lib/workflow/detailCommands";

describe("voice and touch commands for progressive guidance", () => {
  it.each([
    ["और ज़्यादा सहायता चाहिए", { type: "menu" }],
    ["aur madad karo", { type: "menu" }],
    ["पूरी जानकारी बताओ", { type: "open", panel: "full" }],
    ["poori jankari", { type: "open", panel: "full" }],
    ["शिकायत पत्र दिखाओ", { type: "open", panel: "complaint" }],
    ["shikayat patra dikhao", { type: "open", panel: "complaint" }],
    ["सरकारी स्रोत दिखाओ", { type: "open", panel: "support" }],
    ["dastavez batao", { type: "open", panel: "support" }],
    ["मेरी मदद वेबसाइट पर करो", { type: "open", panel: "support" }],
    ["सहायता पर्ची सुनाओ", { type: "open", panel: "slip" }],
    ["sahayata parchi sunao", { type: "open", panel: "slip" }],
    ["वापस जाओ", { type: "close" }],
    ["band karo", { type: "close" }],
    ["दोबारा बताओ", { type: "repeat" }],
    ["dobara batao", { type: "repeat" }],
  ] as const)("maps %s without changing case facts", (phrase, expected) => {
    expect(parseGuidanceDetailCommand(phrase)).toEqual(expected);
  });

  it.each(["पेंशन तीन महीने से रुकी है", "random unrelated words", "पहले की बात बदलो"]) (
    "does not treat ordinary or unclear text as a help command: %s",
    (phrase) => expect(parseGuidanceDetailCommand(phrase)).toBeNull(),
  );
});
