import { isPreviousQuestionRequest, isRepeatRequest, isRestartRequest, isStopRequest, parseAssistanceSignals, parseCorrection, parseMultiFacts } from "../intent/parser";
import type { FactKey } from "./types";

export type InterpretationEvidence = "rule_supported" | "conflicting" | "unsupported" | "explicit_control" | "explicit_correction";

export interface SourceSpan {
  fact: FactKey;
  start: number;
  end: number;
  text: string;
}

export interface UserTurnInterpretation {
  intent: "stop" | "restart" | "repeat" | "back" | "correction" | "case_facts" | "assistance" | "question" | "unsupported";
  evidence: InterpretationEvidence;
  multiFacts: ReturnType<typeof parseMultiFacts>;
  assistance: ReturnType<typeof parseAssistanceSignals>;
  correction: ReturnType<typeof parseCorrection>;
  sourceSpans: SourceSpan[];
}

function findSpan(input: string, fact: FactKey, candidates: string[]): SourceSpan | undefined {
  for (const candidate of candidates.filter(Boolean).sort((a, b) => b.length - a.length)) {
    const start = input.toLocaleLowerCase("en-IN").indexOf(candidate.toLocaleLowerCase("en-IN"));
    if (start >= 0) return { fact, start, end: start + candidate.length, text: input.slice(start, start + candidate.length) };
  }
  return undefined;
}

export function interpretUserTurn(input: string): UserTurnInterpretation {
  const multiFacts = parseMultiFacts(input);
  const assistance = parseAssistanceSignals(input);
  const correction = parseCorrection(input);
  const spans: SourceSpan[] = [];
  if (multiFacts.district) {
    const span = findSpan(input, "district", [multiFacts.district.hindi, multiFacts.district.english]);
    if (span) spans.push(span);
  }
  if (multiFacts.delayMonths !== undefined) {
    const duration = input.match(/(?:\d{1,2}|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|ek|do|teen|char|chaar|paanch|chhah)\s*(?:महीने|महीना|माह|मास|months?|mahine|mahina|mahino)/i);
    if (duration?.index !== undefined) spans.push({ fact: "delayMonths", start: duration.index, end: duration.index + duration[0].length, text: duration[0] });
  }
  if (multiFacts.paymentStatusChecked !== undefined) {
    const span = findSpan(input, "paymentStatusChecked", ["status", "स्टेटस", "स्थिति", "पेमेंट स्टेटस", "भुगतान की स्थिति"]);
    if (span) spans.push(span);
  }

  const intent: UserTurnInterpretation["intent"] = isStopRequest(input) ? "stop"
    : isRestartRequest(input) ? "restart"
      : isRepeatRequest(input) ? "repeat"
        : isPreviousQuestionRequest(input) ? "back"
          : correction.isCorrection ? "correction"
            : multiFacts.ambiguous ? "question"
              : multiFacts.unrelated && !assistance.digitalCapability && !assistance.trustedHelperAvailable ? "unsupported"
                : multiFacts.issueCategory || multiFacts.district || multiFacts.delayMonths !== undefined || multiFacts.paymentStatusChecked || multiFacts.reportedPaymentOutcome || multiFacts.actionsAttempted?.length ? "case_facts"
                  : assistance.digitalCapability || assistance.trustedHelperAvailable || assistance.preference ? "assistance" : "unsupported";
  const evidence: InterpretationEvidence = intent === "stop" || intent === "restart" || intent === "repeat" || intent === "back" ? "explicit_control"
    : correction.isCorrection ? "explicit_correction"
      : multiFacts.ambiguous ? "conflicting"
        : intent === "unsupported" ? "unsupported" : "rule_supported";

  return { intent, evidence, multiFacts, assistance, correction, sourceSpans: spans };
}
