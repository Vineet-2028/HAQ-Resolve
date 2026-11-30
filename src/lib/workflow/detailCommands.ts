export type GuidanceDetailPanel = "menu" | "full" | "complaint" | "support" | "slip" | null;

export type GuidanceDetailCommand =
  | { type: "open"; panel: Exclude<GuidanceDetailPanel, null | "menu"> }
  | { type: "menu" }
  | { type: "close" }
  | { type: "repeat" };

function normalize(text: string): string {
  return text
    .toLocaleLowerCase("hi-IN")
    .replace(/[.,!?।"'“”‘’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Deterministic, read-only commands for the completed guidance view. */
export function parseGuidanceDetailCommand(text: string): GuidanceDetailCommand | null {
  const value = normalize(text);
  if (!value) return null;

  if (/^(वापस जाओ|वापस|बंद करो|बंद कर दो|मदद बंद करो|wapas jao|wapas|band karo|close|go back|back)$/.test(value)) {
    return { type: "close" };
  }
  if (/^(दोबारा बताओ|फिर से बताओ|फिर से सुनाओ|दोबारा सुनाओ|dobara batao|phir se batao|repeat|say again)$/.test(value)) {
    return { type: "repeat" };
  }
  if (/(और ज़्यादा सहायता|और ज्यादा सहायता|और मदद|और सहायता|aur zyada sahayata|aur jyada madad|aur madad|madad chahiye|more help|more assistance)/.test(value)) {
    return { type: "menu" };
  }
  if (/(शिकायत पत्र|शिकायत का मसौदा|shikayat patra|complaint draft|grievance letter)/.test(value)) {
    return { type: "open", panel: "complaint" };
  }
  if (/(सहायता पर्ची|मदद की पर्ची|sahayata parchi|madad ki parchi|assistance slip|help slip)/.test(value)) {
    return { type: "open", panel: "slip" };
  }
  if (/(सरकारी स्रोत|सरकारी वेबसाइट|सरकारी सहायता|दस्तावेज़|दस्तावेज|कागज़|कागज|वेबसाइट पर मदद|वेबसाइट पर मेरी मदद|मेरी मदद वेबसाइट पर|ऑनलाइन करना|sarkari srot|dastavez|website par madad|online karna|official source|government help|documents|website help)/.test(value)) {
    return { type: "open", panel: "support" };
  }
  if (/(पूरी जानकारी|विस्तार से|विस्तार में|सब जानकारी|poori jankari|vistaar se|full details|explain in detail)/.test(value)) {
    return { type: "open", panel: "full" };
  }
  return null;
}
