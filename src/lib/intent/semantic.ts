import { normalizeRegionalText } from "../language/normalize";

export type CompositionalPolarity = "positive" | "negative" | "uncertain" | "mixed" | "none";

export interface SemanticCueResult {
  polarity: CompositionalPolarity;
  evidence: string[];
}

const STATUS_TOPIC = /(?:payment\s+status|pension\s+status|status|payment|installments?|instalments?|पेमेंट|भुगतानक?|किस्त|स्थिति|स्टेटस|हाल)/i;
const CHECK_ACTION = /(?:check(?:ed|ing)?|view(?:ed|ing)?|look(?:ed|ing)?|look\s+up|open(?:ed|ing)?|visit(?:ed|ing)?|review(?:ed|ing)?|inspect(?:ed|ing)?|see|saw|seen|dekha|dekhi|dekhe|देख\w*|चेक\w*|जांच\w*|तक\w*|तकल\w*|देखल\w*)/i;
const NEGATIVE = /(?:\bnot\b|\bnever\b|\bno\b|\bnahi\b|\bnahin\b|\bnhi\b|\bhaven\s+t\b|\bhavent\b|\bhasn\s+t\b|\bhasnt\b|\bdidn\s+t\b|\bdidnt\b|\bcannot\b|\bcan\s+t\b|\bcant\b|नहीं|नही|ना|नय|नै|नहि|नइखे|नइ|नयि|नहि)/i;

function normalize(text: string): string {
  return normalizeRegionalText(text).replace(/'/g, "");
}

function mentions(text: string, expression: RegExp): boolean {
  return expression.test(text);
}

function hasNegatedAction(text: string, action: RegExp): boolean {
  // Negation before the action is the common construction across these cues.
  // A short window limits scope; we never delete the negative token.
  const negativeBefore = new RegExp(`${NEGATIVE.source}.{0,28}${action.source}`, "i");
  const immediateNegativeAfter = new RegExp(`${action.source}\\s+(?:${NEGATIVE.source})`, "i");
  return negativeBefore.test(text) || immediateNegativeAfter.test(text);
}

function hasPositiveAction(text: string, action: RegExp): boolean {
  return action.test(text) && !hasNegatedAction(text, action);
}

export function interpretStatusCheckComposition(input: string): SemanticCueResult {
  const text = normalize(input);
  if (!mentions(text, STATUS_TOPIC) || !mentions(text, CHECK_ACTION)) return { polarity: "none", evidence: [] };

  const uncertainResult = /(?:don\s+t\s+know|dont\s+know|not\s+sure|unknown|unsure|पता\s+नहीं|मालूम\s+नहीं|नहीं\s+पता)/i.test(text);
  const uncertainCheck = /(?:don\s+t\s+know|dont\s+know|not\s+sure|unsure|निश्चित\s+नहीं|पता\s+नहीं).{0,16}(?:if|whether|कि|क्या).{0,16}(?:check|देख|चेक)/i.test(text);
  if (uncertainCheck) return { polarity: "uncertain", evidence: ["uncertain whether the status was checked"] };
  const negative = hasNegatedAction(text, CHECK_ACTION);
  const positive = !negative && hasPositiveAction(text, CHECK_ACTION);
  if (negative && /(?:\bbut\b|\balthough\b|लेकिन|पर)/i.test(text) && /(?:check(?:ed|ing)?|देख\w*|चेक\w*)/i.test(text.split(/(?:\bbut\b|\balthough\b|लेकिन|पर)/i).slice(1).join(" "))) {
    return { polarity: "mixed", evidence: ["status action both before and after contrast"] };
  }
  if (negative) return { polarity: "negative", evidence: ["status topic", "negated check/view action"] };
  if (positive || uncertainResult) return { polarity: "positive", evidence: ["status topic", "checked/viewed action", ...(uncertainResult ? ["result unknown does not negate checking"] : [])] };
  return { polarity: "none", evidence: [] };
}

const PHONE_TOPIC = /(?:mobile|phone|फोन|मोबाइल|internet|इंटरनेट|website|वेबसाइट|smart\s*phone|smartphone|online\s+(?:task|process|work))/i;
const CAPABILITY_NEGATIVE = /(?:cannot|cant|can\s+t|unable|difficult|difficulty|hard\s+to|struggle|trouble|beyond\s+me|mere\s+bas\s+ka\s+nahi|mere\s+bas\s+ka\s+nahin|easy\s+n(?:ot|ahi)|mushkil|dikkat|pareshaani|mushkilat|मुश्किल|कठिन(?:ाई)?|दिक्कत|परेशानी|नहीं\s+आता|नहीं\s+कर\s+पाता|नहीं\s+चला\s+पाता|आसान\s+नहीं)/i;
const CAPABILITY_POSITIVE = /(?:\bcan\b|able\s+to|know\s+how\s+to|use\s+it|dekh\s+leta|dekh\s+leti|kar\s+paunga|kar\s+paungi|kar\s+leta|kar\s+leti|कर\s+सकता|कर\s+सकती|कर\s+लेता|कर\s+लेती|देख\s+लेता|देख\s+लेती|चला\s+सकता|चला\s+सकती|आता\s+है)/i;

export function interpretDigitalCapabilityComposition(input: string): SemanticCueResult {
  const text = normalize(input);
  if (!PHONE_TOPIC.test(text)) return { polarity: "none", evidence: [] };
  if (/(?:not\s+sure|unsure|maybe|might|don\s+t\s+know\s+whether|dont\s+know\s+whether|निश्चित\s+नहीं|पता\s+नहीं|शायद).{0,48}(?:can|able|manage|कर\s+सक|मोबाइल|फोन|वेबसाइट)/i.test(text) || /(?:sure\s+n(?:ahi|ahin|hi)|bharosa\s+nahi)/i.test(text)) return { polarity: "uncertain", evidence: ["uncertain capability statement"] };
  const negative = CAPABILITY_NEGATIVE.test(text);
  const positive = CAPABILITY_POSITIVE.test(text);
  if (negative && positive) return { polarity: "mixed", evidence: ["phone capability has both positive and negative clauses"] };
  if (negative) return { polarity: "negative", evidence: ["phone/online task", "difficulty or inability predicate"] };
  if (positive) return { polarity: "positive", evidence: ["phone/online task", "ability predicate"] };
  if (/not\s+sure|don\s+t\s+know\s+how|unsure|निश्चित\s+नहीं|पता\s+नहीं/i.test(text)) return { polarity: "uncertain", evidence: ["capability uncertainty"] };
  return { polarity: "none", evidence: [] };
}

const HELPER_TOPIC = /(?:helper|trusted\s+person|someone|somebody|anyone|nobody|no\s+one|no\s+one|koi\s+bhi|sister|brother|family|ghar\s+mein|beta|beti|baithkar|baith\w*|dekh\s+legi|family\s+member|assist(?:ance)?|help|friend|relative|son|daughter|भरोसेमंद|मददगार|मदद|सहारा|साथ\s+दे|परिवार|कोई|केहू|केओ|कियो|व्यक्ति|सहायक)/i;
const HELPER_NEGATIVE = /(?:\bno\b|\bnobody\b|\bno\s+one\b|\bdont\s+have\b|\bdon\s+t\s+have\b|\bdo\s+not\s+have\b|\bnahi\b|\bnahi\b|\nnhi\b|\nnahin\b|\bcannot\b|\bcant\b|\bcan\s+t\b|\bnot\s+available\b|\bunavailable\b|\bwithout\b|\bno\s+longer\b|नहीं|नही|ना|नय|नै|नहि|नइखे|नइ|नयि|कोई\s+नहीं|केहू\s+नइखे|केओ\s+नहि)/i;
const HELPER_POSITIVE = /(?:\bcan\s+help\b|\bwill\s+help\b|\bavailable\s+to\s+help\b|\bcan\s+(?:sit|stay)\s+(?:beside|with)\s+me\b|\b(?:my|her|his)\s+(?:son|daughter|friend|relative|sister|brother)\s+(?:can|will|is\s+able\s+to)(?:\s+(?:help|sit|stay))?\b|sister.{0,40}(?:baith\w*|dekh\s+legi)|(?:baith\w*|dekh\s+legi).{0,40}sister|मदद\s+कर\s+सकता|मदद\s+कर\s+सकती|साथ\s+बैठकर|उपलब्ध\s+है|साथ\s+देगा|साथ\s+देगी)/i;
const ASSISTANCE_REFUSAL = /(?:dont\s+want\s+help|don\s+t\s+want\s+help|do\s+not\s+want\s+help|dont\s+need\s+help|do\s+not\s+need\s+help|मदद\s+नहीं\s+लेना|सहायता\s+नहीं\s+चाहिए|मदद\s+नहीं\s+चाहिए)/i;

export function interpretHelperAvailabilityComposition(input: string): SemanticCueResult {
  // Evaluate polarity only inside clauses that mention support. A negated
  // pension statement in the same utterance must not cancel a willing helper.
  const clauses = input.split(/[,.!?;:।]|\bbut\b|\balthough\b|\bhowever\b|लेकिन|पर/i).map(normalize);
  const relevant = clauses.filter((clause) => HELPER_TOPIC.test(clause) && !ASSISTANCE_REFUSAL.test(clause));
  if (!relevant.length) return { polarity: "none", evidence: [] };
  const negative = relevant.some((clause) => HELPER_NEGATIVE.test(clause));
  // A relative clause such as "nobody ... who can sit with me" describes
  // unavailable support; its embedded "can" is not a second helper.
  const unavailableActor = relevant.some((clause) =>
    /\b(?:nobody|no\s+one)\b.{0,35}\b(?:who|that)\b.{0,35}\b(?:can|will)\b/i.test(clause),
  );
  const positive = !unavailableActor && relevant.some((clause) => HELPER_POSITIVE.test(clause));
  if (negative && positive) return { polarity: "mixed", evidence: ["helper availability has conflicting clauses"] };
  if (negative) return { polarity: "negative", evidence: ["helper/support concept", "absence or unavailable marker"] };
  if (positive) return { polarity: "positive", evidence: ["helper/support concept", "available-to-help predicate"] };
  return { polarity: "none", evidence: [] };
}

export function hasComposedPensionDelay(input: string): boolean {
  const text = normalize(input);
  const pensionSubject = /(?:पेंशन|पेन्शन|पैंशन|वृद्धा|वृद्धावस्था|दिव्यांग|pension|pention|benefit|old\s+age|installment|instalment|kist|किस्त|भुगतान)/i.test(text);
  if (!pensionSubject) return false;
  const delayedState = /(?:stuck|held\s+up|on\s+hold|delayed|late|pending|overdue|unpaid|missed\s+(?:an?\s+)?installments?|ruka\s+hua|ruki\s+hui|atka\s+hua|atki\s+hui|अटकी?|अटक\w*|रुक\w*|देरी|लेट|रुकी\s+पड़ी)/i.test(text);
  const receiptVerb = /(?:reach\w*|reached|deposit\w*|deposited|receive\w*|received|get\w*|got|come|came|arrive\w*|arrived|पहुंच\w*|पहुँच\w*|मिल\w*|आइल|आया|आयी|आए|भेटल|भेटलहुँ)/i;
  const negativeBeforeReceipt = new RegExp(`${NEGATIVE.source}.{0,22}${receiptVerb.source}`, "i");
  const negativeAfterReceipt = new RegExp(`${receiptVerb.source}\\s+(?:${NEGATIVE.source})`, "i");
  return delayedState || negativeBeforeReceipt.test(text) || negativeAfterReceipt.test(text);
}

export function hasComposedPaymentTopic(input: string): boolean {
  return /(?:पेंशन|पेन्शन|pension|pention|benefit|installment|instalment|kist|किस्त|पेमेंट|भुगतान|payment|money|पैसा|राशि)/i.test(normalize(input));
}

export function hasComposedDurationUnknown(input: string): boolean {
  const text = normalize(input);
  return /(?:कई|बहुत|अनेक|several|many|multiple)\s+(?:महीना|महीने|माह|मास|month)/i.test(text);
}
