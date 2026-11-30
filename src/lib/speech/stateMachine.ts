export type SpeechUiState =
  | "initializing"
  | "ready"
  | "listening"
  | "processing"
  | "confirming"
  | "speaking"
  | "error"
  | "unsupported";

export type SpeechUiEvent =
  | { type: "INIT_READY" }
  | { type: "INIT_UNSUPPORTED" }
  | { type: "MIC_START" }
  | { type: "AUDIO_CAPTURED" }
  | { type: "TRANSCRIPT_RECEIVED" }
  | { type: "CONFIRM_OR_REJECT" }
  | { type: "SPEAK_START" }
  | { type: "SPEAK_END" }
  | { type: "ERROR" }
  | { type: "RESET" };

export function speechUiReducer(
  state: SpeechUiState,
  event: SpeechUiEvent
): SpeechUiState {
  switch (event.type) {
    case "INIT_READY":
      return "ready";
    case "INIT_UNSUPPORTED":
      return "unsupported";
    case "MIC_START":
      if (state === "unsupported" || state === "processing") return state;
      return "listening";
    case "AUDIO_CAPTURED":
      return state === "listening" ? "processing" : state;
    case "TRANSCRIPT_RECEIVED":
      return "confirming";
    case "CONFIRM_OR_REJECT":
      return state === "unsupported" ? "unsupported" : "ready";
    case "SPEAK_START":
      if (state === "listening" || state === "processing") return state;
      return "speaking";
    case "SPEAK_END":
      if (state === "speaking") return "ready";
      return state;
    case "ERROR":
      return state === "unsupported" ? "unsupported" : "error";
    case "RESET":
      return state === "unsupported" ? "unsupported" : "ready";
    default:
      return state;
  }
}
