import {
  type BeneficiaryRole,
  type CaseActionAttempt,
  type CorrectionParseResult,
  type District,
  type MultiFactParseResult,
  MultiFactParseResultSchema,
  type PaymentStatusKnowledge,
  type PensionScheme,
  type ReportedPaymentOutcome,
  type PensionComplaintParse,
  PensionComplaintParseSchema,
  type StatusCheckParse,
  StatusCheckParseSchema,
} from "./schema";
import { hasRegionalMeaning } from "../language/registry";
import { interpretLanguageInput } from "../language/interpret";
import { normalizeRegionalText } from "../language/normalize";
import { hasComposedDurationUnknown, hasComposedPensionDelay, interpretDigitalCapabilityComposition, interpretHelperAvailabilityComposition, interpretStatusCheckComposition } from "./semantic";

interface DistrictEntry {
  hindi: string;
  english: string;
  aliases: string[];
}

export const BIHAR_DISTRICTS: DistrictEntry[] = [
  { hindi: "अररिया", english: "Araria", aliases: ["अररिया", "araria", "arariya"] },
  { hindi: "अरवल", english: "Arwal", aliases: ["अरवल", "arwal"] },
  { hindi: "औरंगाबाद", english: "Aurangabad", aliases: ["औरंगाबाद", "aurangabad"] },
  { hindi: "बांका", english: "Banka", aliases: ["बांका", "बाँका", "banka"] },
  { hindi: "बेगूसराय", english: "Begusarai", aliases: ["बेगूसराय", "begusarai"] },
  { hindi: "भागलपुर", english: "Bhagalpur", aliases: ["भागलपुर", "bhagalpur"] },
  { hindi: "भोजपुर", english: "Bhojpur", aliases: ["भोजपुर", "bhojpur", "ara", "arrah", "आरा"] },
  { hindi: "बक्सर", english: "Buxar", aliases: ["बक्सर", "buxar"] },
  { hindi: "दरभंगा", english: "Darbhanga", aliases: ["दरभंगा", "दर भंगा", "darbhanga"] },
  {
    hindi: "पूर्वी चंपारण",
    english: "East Champaran",
    aliases: ["पूर्वी चंपारण", "east champaran", "purvi champaran", "motihari", "मोतिहारी"],
  },
  { hindi: "गया", english: "Gaya", aliases: ["गया", "गेया", "gaya"] },
  { hindi: "गोपालगंज", english: "Gopalganj", aliases: ["गोपालगंज", "gopalganj"] },
  { hindi: "जमुई", english: "Jamui", aliases: ["जमुई", "jamui"] },
  { hindi: "जहानाबाद", english: "Jehanabad", aliases: ["जहानाबाद", "jehanabad", "jahanabad"] },
  { hindi: "कैमूर", english: "Kaimur", aliases: ["कैमूर", "kaimur", "bhabua", "भभुआ"] },
  { hindi: "कटिहार", english: "Katihar", aliases: ["कटिहार", "katihar"] },
  { hindi: "खगड़िया", english: "Khagaria", aliases: ["खगड़िया", "खगडिया", "khagaria"] },
  { hindi: "किशनगंज", english: "Kishanganj", aliases: ["किशनगंज", "kishanganj"] },
  { hindi: "लखीसराय", english: "Lakhisarai", aliases: ["लखीसराय", "lakhisarai"] },
  { hindi: "मधेपुरा", english: "Madhepura", aliases: ["मधेपुरा", "madhepura"] },
  { hindi: "मधुबनी", english: "Madhubani", aliases: ["मधुबनी", "madhubani"] },
  { hindi: "मुंगेर", english: "Munger", aliases: ["मुंगेर", "munger", "monghyr"] },
  { hindi: "मुजफ्फरपुर", english: "Muzaffarpur", aliases: ["मुजफ्फरपुर", "मुज़फ्फरपुर", "मुज़ाव", "muzaffarpur"] },
  { hindi: "नालंदा", english: "Nalanda", aliases: ["नालंदा", "नालन्दा", "nalanda", "bihar sharif"] },
  { hindi: "नवादा", english: "Nawada", aliases: ["नवादा", "nawada"] },
  { hindi: "पटना", english: "Patna", aliases: ["पटना", "पट्ना", "patna"] },
  { hindi: "पूर्णिया", english: "Purnia", aliases: ["पूर्णिया", "पूर्णियां", "purnia", "purnea"] },
  { hindi: "रोहतास", english: "Rohtas", aliases: ["रोहतास", "rohtas", "sasaram", "सासाराम"] },
  { hindi: "सहरसा", english: "Saharsa", aliases: ["सहरसा", "saharsa"] },
  { hindi: "समस्तीपुर", english: "Samastipur", aliases: ["समस्तीपुर", "samastipur"] },
  { hindi: "सारण", english: "Saran", aliases: ["सारण", "saran", "chhapra", "छपरा"] },
  { hindi: "शेखपुरा", english: "Sheikhpura", aliases: ["शेखपुरा", "sheikhpura"] },
  { hindi: "शिवहर", english: "Sheohar", aliases: ["शिवहर", "sheohar"] },
  { hindi: "सीतामढ़ी", english: "Sitamarhi", aliases: ["सीतामढ़ी", "सीतामढी", "sitamarhi"] },
  { hindi: "सीवान", english: "Siwan", aliases: ["सीवान", "सिवान", "siwan"] },
  { hindi: "सुपौल", english: "Supaul", aliases: ["सुपौल", "supaul"] },
  { hindi: "वैशाली", english: "Vaishali", aliases: ["वैशाली", "vaishali", "hajipur", "हाजीपुर"] },
  {
    hindi: "पश्चिमी चंपारण",
    english: "West Champaran",
    aliases: ["पश्चिमी चंपारण", "west champaran", "pashchimi champaran", "bettiah", "बेतिया"],
  },
];

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const WORD_NUMBERS: Record<string, number> = {
  एक: 1,
  दो: 2,
  दू: 2,
  तीन: 3,
  चार: 4,
  चारि: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  छः: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  ek: 1,
  eak: 1,
  do: 2,
  du: 2,
  dhoo: 2,
  teen: 3,
  tin: 3,
  theen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhah: 6,
  che: 6,
  chhe: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

export function normalizeText(input: string): string {
  return normalizeRegionalText(input).replace(/'/g, "");
}

export function extractDelayMonths(normalized: string): number | undefined {
  const monthUnitPattern = "(?:महीने|महीना|महीनों|माह|मास|mahine|mahina|mahino|maas|mas|month|months)(?:\\s*(?:से|सँ|स))?";

  const digitMatch = normalized.match(new RegExp(`(\\d{1,2})\\s*${monthUnitPattern}`, "i"));
  if (digitMatch?.[1]) {
    const parsed = Number.parseInt(digitMatch[1], 10);
    if (parsed >= 1 && parsed <= 60) {
      return parsed;
    }
  }

  const numberPattern = Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const wordMatch = normalized.match(new RegExp(`(?:^|\\s)(${numberPattern})\\s+${monthUnitPattern}(?=\\s|[.,!?;:]|$)`, "i"));
  if (wordMatch?.[1]) {
    const parsed = WORD_NUMBERS[wordMatch[1].toLowerCase()];
    if (parsed !== undefined && parsed >= 1 && parsed <= 60) return parsed;
  }

  return undefined;
}

export function parsePensionComplaint(rawInput: string): PensionComplaintParse {
  const normalized = normalizeText(rawInput);
  const language = interpretLanguageInput(rawInput);
  if (!normalized) {
    return PensionComplaintParseSchema.parse({
      recognized: false,
      issueCategory: "unknown",
      ambiguous: false,
    });
  }

  const hasPensionKeyword =
    /(पेंशन|पेन्शन|पैंशन|पैंशिन|पन्शन|पन्चन|पंचन|वृद्धा|वृद्धावस्था|विद्धा|विधवा|दिव्यांग|पैसा|पैसे|रुपया|रुपये|रुपिया|old age|benefit|pension|pention|vridha|vidhwa|divyang|paisa|paise)/i.test(
      normalized
    );

  const hasDelayKeyword =
    /(नहीं आई|नही आई|नहीं आयी|नहीं आ रही|नही आ रही|नहीं आरही|आ नहीं रही|आ नही रही|नहीं मिला|नही मिला|नहीं मिली|नही मिली|नहीं पहुँची|नहीं पहुंची|नहीं पहुँचा|नहीं पहुंचा|रुकी पड़ी|रुका हुआ|रुकी|सिरुकी|रुक गई|बंद|बन्द|अटकी|देरी|लेट|आ ही नहीं|नइखे आइल|नै भेटल|नय मिलल|नै मिललै|नै मिलल|नहि भेटल|nahi aai|nahi aayi|nahi aa rahi|nahi mili|nahi mila|nahi pahuncha|nahi pahunchi|nahi pahunche|nhi aai|nhi aayi|ruki|ruk gayi|band|bandh|ataki|atki|delay|delayed|stuck|late|pending|not received|haven t received|didn t receive|not reached|never reached|on hold|missed installments?)/i.test(
      normalized
    );

  if (hasRegionalMeaning(rawInput, "life_verification_problem") || /((जीवन|जीवन का|life)\s*(प्रमाण|certificate|प्रमाणीकरण)|jeevan\s*pramaan|सत्यापन|verification)/i.test(normalized)) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "life_certificate_jeevan_pramaan", ambiguous: false });
  }

  if (hasRegionalMeaning(rawInput, "bank_problem") ||
    /(dbt|डीबीटी|सीडिंग|seeding|npci|आधार.*(लिंक|सीड|समस्या|दिक्कत)|बैंक.*(रिजेक्ट|reject|अस्वीकार|समस्या|दिक्कत|error|issue)|bank.*(issue|problem|reject|error)|पैसा खाते में.*नहीं)/i.test(normalized) ||
    /(सफल|जमा|credited|successful|success|paid).*(पैसा|राशि|खाते|money|account).*(नहीं मिला|नहीं आया|नहीं पहुंचा|not received|did not receive)/i.test(normalized)
  ) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "bank_aadhaar_dbt_seeding", ambiguous: false });
  }

  if (hasRegionalMeaning(rawInput, "unresolved_grievance")) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "unresolved_grievance_redressal", ambiguous: false });
  }

  if (hasComposedPensionDelay(rawInput)) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "delayed_pension", delayMonths: extractDelayMonths(normalized), ambiguous: false });
  }

  if (language.ambiguous) {
    return PensionComplaintParseSchema.parse({ recognized: false, issueCategory: "unknown", ambiguous: true });
  }

  if (hasRegionalMeaning(rawInput, "pension_delay") || hasRegionalMeaning(rawInput, "payment_stopped") || hasRegionalMeaning(rawInput, "partial_payment")) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "delayed_pension", delayMonths: extractDelayMonths(normalized), ambiguous: false });
  }

  if (
    /(शिकायत|परिवाद|grievance|complaint).*(जवाब नहीं|निवारण नहीं|हल नहीं|नहीं सुलझा|कोई जवाब|no response|unresolved|not resolved|बार बार)/i.test(normalized) ||
    /(बार बार.*पेंशन|कई बार.*शिकायत|unresolved grievance)/i.test(normalized)
  ) {
    return PensionComplaintParseSchema.parse({ recognized: true, issueCategory: "unresolved_grievance_redressal", ambiguous: false });
  }

  if (hasPensionKeyword && hasDelayKeyword) {
    const delayMonths = extractDelayMonths(normalized);
    return PensionComplaintParseSchema.parse({
      recognized: true,
      issueCategory: "delayed_pension",
      delayMonths,
      ambiguous: false,
    });
  }

  if (hasPensionKeyword) {
    return PensionComplaintParseSchema.parse({
      recognized: false,
      issueCategory: "unknown",
      ambiguous: true,
    });
  }

  return PensionComplaintParseSchema.parse({
    recognized: false,
    issueCategory: "unknown",
    ambiguous: false,
  });
}

export function parseReportedPaymentOutcome(rawInput: string): ReportedPaymentOutcome | undefined {
  const text = normalizeText(rawInput);
  if (!text) return undefined;
  const language = interpretLanguageInput(rawInput);
  if (language.ambiguous) return undefined;
  if (/(?:सफल|successful|success|credited|paid|जमा हो गया).{0,100}(?:never\s+(?:arriv\w*|reach\w*|deposit\w*)|didn\s+t\s+(?:arriv\w*|reach\w*|deposit\w*|receiv\w*)|not\s+(?:arriv\w*|reach\w*|deposit\w*|receiv\w*)|(?:nahi|nahin).{0,20}(?:आया|आई|मिला|पहुंचा|पहुँचा|credit|deposit|received)|credit(?:ed)?\s+(?:nahi|nahin)\s+(?:hua|hui)|नहीं\s+(?:मिला|आया|आई|पहुंचा|पहुँचा))/i.test(text)) return "paid_not_received";
  if (hasRegionalMeaning(rawInput, "payment_pending")) return "pending";
  if (hasRegionalMeaning(rawInput, "payment_paid")) return "paid";
  if (hasRegionalMeaning(rawInput, "payment_failed")) return "failed";
  if (hasRegionalMeaning(rawInput, "payment_rejected")) return "rejected";
  if (hasRegionalMeaning(rawInput, "bank_problem")) return "error";
  if (/(dbt|डीबीटी).*(reject|रिजेक्ट|अस्वीकार|failed|फेल)/i.test(text)) return "dbt_rejected";
  if (/(सीडिंग|seeding).*(नहीं|नही|समस्या|issue|error|गलत)/i.test(text)) return "seeding_issue";
  if (/(लंबित|pending|प्रतीक्षा में)/i.test(text)) return "pending";
  if (/(अस्वीकार|रिजेक्ट|rejected)/i.test(text)) return "rejected";
  if (/(असफल|विफल|failed|failure)/i.test(text)) return "failed";
  if (/(त्रुटि|एरर|error|समस्या दिखी)/i.test(text)) return "error";
  if (/(सफल|भुगतान हो गया|credited|जमा हो गया|paid|success)/i.test(text)) return "paid";
  if (isUnknownResponse(text)) return "unknown";
  return undefined;
}

export function parsePensionScheme(rawInput: string): PensionScheme | undefined {
  const text = normalizeText(rawInput);
  if (/(मुख्यमंत्री वृद्धजन|मुख्यमंत्री वृद्धा|mukhyamantri vridhjan|mvp y|mvy)/i.test(text)) return "mukhyamantri_vridhjan";
  if (/(इंदिरा गांधी.*(वृद्ध|वृध्द)|indira gandhi.*old age|ignoap)/i.test(text)) return "indira_gandhi_old_age";
  if (/(लक्ष्मी बाई|लक्ष्मीबाई|laxmi bai|lakshmi bai)/i.test(text)) return "laxmi_bai_widow";
  if (/(इंदिरा गांधी.*विधवा|indira gandhi.*widow|ignwp)/i.test(text)) return "indira_gandhi_widow";
  if (/(दिव्यांग पेंशन|विकलांग पेंशन|disability pension|ign d p)/i.test(text)) return "disability_pension";
  return undefined;
}

export function parseCaseActionAttempts(rawInput: string): CaseActionAttempt[] {
  const text = normalizeText(rawInput);
  const attempts: CaseActionAttempt[] = [];
  if (hasRegionalMeaning(rawInput, "status_checked") || interpretStatusCheckComposition(rawInput).polarity === "positive" || /(पोर्टल.*(देखा|देखी|चेक|जांचा)|स्टेटस.*(देखा|देखी|चेक)|स्थिति.*(देखा|देखी|चेक)|portal.*(checked|check)|status.*(checked|check|देखा|देखी))/i.test(text)) attempts.push("portal_checked");
  if (/(बैंक.*(गया|संपर्क|बात|शिकायत|पूछ)|bank.*(visited|contacted|complained|asked|spoke|called)|(?:asked|called|visited) (?:the )?bank|spoke to (?:the )?bank|bank se baat)/i.test(text)) attempts.push("bank_contacted");
  if (/(जीवन.*(प्रमाण|प्रमाणीकरण).*(कराया|हुआ)|verification.*(done|complete)|सत्यापन.*(कराया|पूरा))/i.test(text)) attempts.push("verification_attempted");
  if (/(शिकायत.*(दर्ज|की)|परिवाद.*दर्ज|filed.*(grievance|complaint))/i.test(text)) attempts.push("grievance_filed");
  if (/(परिवार.*(मदद|पूछा)|किसी.*मदद|helper|सहायता ली)/i.test(text)) attempts.push("helper_consulted");
  return attempts;
}

export function containsSensitiveIdentifier(rawInput: string): boolean {
  const text = rawInput.replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit);
  return /\b\d{12}\b|\b\d{9,18}\b/.test(text) ||
    /(आधार|aadhaar|aadhar).{0,16}(?:\d[\s-]*){8,}/i.test(text) ||
    /(otp|ओटीपी|पिन|pin|खाता संख्या|account number).{0,20}(?:\d[\s-]*){4,}/i.test(text);
}

export function parseBeneficiaryRole(rawInput: string): BeneficiaryRole {
  const normalized = normalizeText(rawInput);
  if (/(माँ|माता|अम्मा|अम्मी|mother|mummy|mom|maa|mataji)/i.test(normalized)) {
    return "mother";
  }
  if (/(पिता|बाबूजी|पापा|पिताजी|father|papa|pitaji|babuji)/i.test(normalized)) {
    return "father";
  }
  if (/(पति|पत्नी|वाइफ|हसबैंड|घरवाला|घरवाली|husband|wife)/i.test(normalized)) {
    return "spouse";
  }
  if (/(दादी|दादा|नानी|नाना|चाचा|चाची|मामा|मौसी)/i.test(normalized)) {
    return "relative";
  }
  if (/(मदद|सहायक|सहायता|पड़ोसी|helper|neighbor)/i.test(normalized)) {
    return "helper";
  }
  return "self";
}

export function parseDistrict(rawInput: string): District | null {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return null;
  }

  // Common Hindi verb phrase exclusions where 'गया' means 'went/happened/done' rather than the Gaya district:
  // e.g. "हो गया", "चला गया", "रुक गया", "आ गया", "मिल गया", "गलत हो गया", "पता चल गया"
  const sanitized = normalized.replace(/\b(हो|चला|रुक|आ|मिल|गलत|पता चल)\s+गया\b/gi, " ");

  const matches: DistrictEntry[] = [];
  for (const district of BIHAR_DISTRICTS) {
    const matched = district.aliases.some((alias) => {
      const escaped = alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, "i").test(sanitized);
    });
    if (matched) {
      matches.push(district);
    }
  }

  if (matches.length === 1 && matches[0]) {
    return {
      hindi: matches[0].hindi,
      english: matches[0].english,
    };
  }

  return null;
}

export function isUnknownResponse(rawInput: string): boolean {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return false;
  }
  return hasRegionalMeaning(rawInput, "unknown") || hasRegionalMeaning(rawInput, "uncertain") || /(पता नहीं|पता नही|मालूम नहीं|मालूम नही|नहीं पता|नही पता|याद नहीं|याद नही|समझ नहीं|pata nahi|pata nhi|malum nahi|maloom nahi|nahi pata|nhi pata|yaad nahi|don t know|dont know|idk|unknown)/i.test(
    normalized
  );
}

export function parseStatusCheckAnswer(rawInput: string): StatusCheckParse {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return StatusCheckParseSchema.parse({
      recognized: false,
      answer: null,
      ambiguous: false,
    });
  }

  const regional = interpretLanguageInput(rawInput);
  const composedCheck = interpretStatusCheckComposition(rawInput);
  if (composedCheck.polarity === "mixed") return StatusCheckParseSchema.parse({ recognized: false, answer: null, ambiguous: true });
  if (composedCheck.polarity === "negative") return StatusCheckParseSchema.parse({ recognized: true, answer: "no", ambiguous: false });
  if (composedCheck.polarity === "positive") return StatusCheckParseSchema.parse({ recognized: true, answer: "yes", ambiguous: false });
  if (composedCheck.polarity === "uncertain") return StatusCheckParseSchema.parse({ recognized: true, answer: "unknown", ambiguous: false });
  if (regional.ambiguous) return StatusCheckParseSchema.parse({ recognized: false, answer: null, ambiguous: true });
  if (hasRegionalMeaning(rawInput, "status_checked")) return StatusCheckParseSchema.parse({ recognized: true, answer: "yes", ambiguous: false });
  if (hasRegionalMeaning(rawInput, "status_not_checked")) return StatusCheckParseSchema.parse({ recognized: true, answer: "no", ambiguous: false });
  if (/\b(?:status|payment status)\b.*\b(?:checked|check|saw|seen)\b.*\b(?:but|although)\b.*\b(?:don t know|dont know|do not know|unknown|not sure)\b/i.test(normalized) || /\b(?:i )?checked\b.*\b(?:status|result)\b.*\b(?:but|although)?\s*(?:i )?(?:don t know|dont know|do not know|unknown|not sure)\b/i.test(normalized) || /स्टेटस.*(?:चेक|देख).*(?:लेकिन|पर).*(?:पता नहीं|मालूम नहीं|नहीं पता)/i.test(normalized)) {
    return StatusCheckParseSchema.parse({ recognized: true, answer: "yes", ambiguous: false });
  }
  const hasSubstantiveMeaning = ["pension_delay", "payment_stopped", "partial_payment", "payment_paid", "payment_pending", "payment_failed", "payment_rejected", "bank_problem", "life_verification_problem", "unresolved_grievance"]
    .some((meaning) => regional.meanings.includes(meaning as never)) || parsePensionComplaint(rawInput).recognized;
  const hasUnknown = !hasSubstantiveMeaning && (hasRegionalMeaning(rawInput, "status_unknown") || hasRegionalMeaning(rawInput, "unknown") || (isUnknownResponse(normalized) && /^(?:मुझे |हमरा |हम |i )?(?:पता नहीं|पता नही|मालूम नहीं|नहीं पता|हमरा नय पता|हमरा नै पता|pata nahi|not sure|don t know|dont know|idk|unknown)(?: [\s\S]*)?$/i.test(normalized)));

  const hasNo =
    !hasUnknown && !hasSubstantiveMeaning && (hasRegionalMeaning(rawInput, "no") || /^(?:नहीं|नही|ना|न|no|nahi|nhi|nahin|नय|नइ|नै)(?: [\s\S]*)?$/i.test(normalized)) &&
    /(?:^|\s)(नहीं|नही|ना|नहीं किया|नहीं देखा|चेक नहीं किया|ऐसा नहीं है|गलत|nahi|nhi|nahin|na|no|nahi kiya|not checked)(?:$|\s)/i.test(
      normalized
    );

  const hasYes =
    !hasUnknown && !hasSubstantiveMeaning && (/\b(?:status|payment status)\b.*\b(?:checked|check|saw|seen)\b.*\b(?:but|although)\b.*\b(?:don t know|dont know|unknown|not sure)\b/i.test(normalized) || /\b(?:i )?checked\b.*\b(?:status|result)\b.*\b(?:but|although)?\s*(?:i )?(?:don t know|dont know|do not know|unknown|not sure)\b/i.test(normalized) || /स्टेटस.*(?:चेक|देख).*(?:लेकिन|पर).*(?:पता नहीं|मालूम नहीं|नहीं पता)/i.test(normalized) || hasRegionalMeaning(rawInput, "yes") || /^(?:हाँ|हां|हा|जी|जी हाँ|सही है|ठीक है|हाँ जी|हँ|yes|yeah|haan|han|ji|sahi hai|theek hai|checked)(?: [\s\S]*)?$/i.test(normalized)) &&
    /(?:^|\s)(हाँ|हां|हा|जी|जी हाँ|सही है|ठीक है|चेक किया|देखा है|haan|ha|han|yes|ji|sahi hai|theek hai|check kiya|dekha hai|checked)(?:$|\s)/i.test(
      normalized
    );

  const matchCount = [hasUnknown, hasNo, hasYes].filter(Boolean).length;

  if (matchCount > 1) {
    return StatusCheckParseSchema.parse({
      recognized: false,
      answer: null,
      ambiguous: true,
    });
  }

  if (hasUnknown) {
    return StatusCheckParseSchema.parse({
      recognized: true,
      answer: "unknown",
      ambiguous: false,
    });
  }

  if (hasNo) {
    return StatusCheckParseSchema.parse({
      recognized: true,
      answer: "no",
      ambiguous: false,
    });
  }

  if (hasYes) {
    return StatusCheckParseSchema.parse({
      recognized: true,
      answer: "yes",
      ambiguous: false,
    });
  }

  return StatusCheckParseSchema.parse({
    recognized: false,
    answer: null,
    ambiguous: true,
  });
}

/**
 * Multi-Fact Understanding Engine (Phase 2)
 * Extracts complaint category, beneficiary role, district, duration, and status check from a single utterance.
 */
export function parseMultiFacts(rawInput: string): MultiFactParseResult {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return MultiFactParseResultSchema.parse({
      rawUtterance: rawInput,
      ambiguous: false,
      unrelated: false,
    });
  }

  const complaint = parsePensionComplaint(normalized);
  const district = parseDistrict(normalized);
  const beneficiaryRole = parseBeneficiaryRole(normalized);
  const delayMonths = extractDelayMonths(normalized);
  const reportedPaymentOutcome = parseReportedPaymentOutcome(normalized);
  const pensionScheme = parsePensionScheme(normalized);
  const actionsAttempted = parseCaseActionAttempts(normalized);
  const delayMonthsUnknown = hasRegionalMeaning(rawInput, "unknown") && /(कितना|कितने|महीने|मास|समय|how long)/i.test(normalized) || /(महीने|महीना|मास|समय|कब से|दिन से|कितने).*(पता नहीं|याद नहीं|मालूम नहीं)|(पता नहीं|याद नहीं|मालूम नहीं).*(कितने|महीने|कब से)/i.test(
    normalized
  ) || hasComposedDurationUnknown(rawInput);

  let paymentStatus: PaymentStatusKnowledge | undefined = undefined;
  const statusComposition = interpretStatusCheckComposition(rawInput);
  if (hasRegionalMeaning(rawInput, "status_not_checked") || statusComposition.polarity === "negative" || /(पेमेंट|स्टेटस|status|payment|पोर्टल).*(नहीं देखा|नहीं किया|चेक नहीं)/i.test(normalized)) {
    paymentStatus = "no";
  } else if (hasRegionalMeaning(rawInput, "status_checked") || statusComposition.polarity === "positive" || /(पेमेंट|स्टेटस|status|payment|पोर्टल).*(देखा|चेक किया|चेक भी कर लिया|जांच की)/i.test(normalized)) {
    paymentStatus = "yes";
  } else if (hasRegionalMeaning(rawInput, "status_unknown") || /(पेमेंट|स्टेटस|status|payment|पोर्टल).*(पता नहीं|मालूम नहीं)/i.test(normalized)) {
    paymentStatus = "unknown";
  }
  if (reportedPaymentOutcome !== undefined && paymentStatus === undefined) paymentStatus = "yes";

  const hasAnyFact =
    complaint.recognized ||
    district !== null ||
    delayMonths !== undefined ||
    delayMonthsUnknown ||
    beneficiaryRole !== "self" ||
    paymentStatus !== undefined ||
    reportedPaymentOutcome !== undefined ||
    pensionScheme !== undefined ||
    actionsAttempted.length > 0;

  return MultiFactParseResultSchema.parse({
    issueCategory: complaint.recognized ? complaint.issueCategory : undefined,
    beneficiaryRole: beneficiaryRole !== "self" ? beneficiaryRole : undefined,
    district: district ?? undefined,
    delayMonths,
    delayMonthsUnknown,
    paymentStatusChecked: paymentStatus,
    reportedPaymentOutcome,
    pensionScheme,
    actionsAttempted,
    rawUtterance: rawInput,
    ambiguous: complaint.ambiguous,
    unrelated: !hasAnyFact && !complaint.ambiguous,
  });
}

/**
 * Correction Engine (Phase 2)
 * Detects whether the user is correcting a previously stated fact.
 */
function extractCorrectionTarget(normalized: string): number | undefined {
  const numberWords = Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const marker = "(?:नहीं|नही|ना|नय|नै|not|but rather|rather than|बल्कि)";
  const match = normalized.match(new RegExp(`${marker}\\s*(\\d{1,2}|${numberWords})(?=\\s|$)`, "i"));
  if (!match?.[1]) return undefined;
  return /^\\d+$/.test(match[1]) ? Number.parseInt(match[1], 10) : WORD_NUMBERS[match[1].toLowerCase()];
}

export function parseCorrection(rawInput: string): CorrectionParseResult {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return { isCorrection: false, correctionType: "none" };
  }

  const englishDistrictCorrection = rawInput.match(/\bnot\s+[^,;]+[,;]\s*([^,;]+)/i);
  if (englishDistrictCorrection?.[1]) {
    const district = parseDistrict(englishDistrictCorrection[1]);
    if (district) return { isCorrection: true, correctionType: "district", newDistrict: district, correctedText: district.hindi };
  }

  if (hasRegionalMeaning(rawInput, "correction")) {
    const values = [...normalized.matchAll(/(?:^|\s)(\d{1,2}|एक|दो|तीन|चारि?|पांच|पाँच|छह|छः|tin|teen|char|chaar|four|three)(?=\s*(?:महीने|महीना|माह|मास|mahine|mahina|month|months))/gi)]
      .map((match) => match[1] ? WORD_NUMBERS[match[1]] : undefined)
      .filter((value): value is number => value !== undefined);
    const duration = extractCorrectionTarget(normalized) ?? (values.length > 1 ? values[values.length - 1] : extractDelayMonths(normalized));
    if (duration !== undefined) return { isCorrection: true, correctionType: "delay_duration", newDelayMonths: duration, correctedText: `${duration} महीने` };
    const district = parseDistrict(rawInput);
    if (district) return { isCorrection: true, correctionType: "district", newDistrict: district, correctedText: district.hindi };
  }

  // 1. General mistake acknowledgment first (so "हो गया" doesn't match district "गया")
  if (/(गलत बताया|गलती हो गई|गलत हो गया|गलत था|गलत हो|गलती से|mistake)/i.test(normalized)) {
    // If it does not contain a specific district or duration number
    const hasDist = parseDistrict(normalized);
    const hasDur = extractDelayMonths(normalized);
    if (!hasDist && hasDur === undefined) {
      return {
        isCorrection: true,
        correctionType: "general_mistake",
        correctedText: rawInput,
      };
    }
  }

  // 2. Explicit correction prefix or pattern required for district/duration correction:
  // e.g. "नहीं X नहीं Y", "X नहीं Y", "बल्कि Y", "बदलो Y", "गलती से Y"
  const hasCorrectionMarker = /(?:नहीं|नही|nahi|nahin|not|correction|बदलो|बल्कि|गलती से|सुधार|माफ)/i.test(normalized);

  if (hasCorrectionMarker) {
    const distParts = normalized.split(/(?:नहीं|नही|nahi|nahin|not|rather than|instead of|बदलो|बल्कि)/i).map((s) => s.trim()).filter(Boolean);
    if (distParts.length >= 2) {
      for (let i = distParts.length - 1; i >= 0; i--) {
        const part = distParts[i];
        if (part) {
          const dist = parseDistrict(part);
          if (dist) {
            return {
              isCorrection: true,
              correctionType: "district",
              newDistrict: dist,
              correctedText: dist.hindi,
            };
          }
        }
      }
    }

    // Check district correction when utterance explicitly starts with negative marker or correction marker
    if (/^(?:नहीं|नही|गलत)\s+/i.test(normalized) || /(?:नहीं|नही|बल्कि)\s+[^\s]+\s+जिला/i.test(normalized)) {
      const dist = parseDistrict(normalized);
      if (dist) {
        return {
          isCorrection: true,
          correctionType: "district",
          newDistrict: dist,
          correctedText: dist.hindi,
        };
      }

      // Duration correction: e.g. "नहीं, तीन नहीं चार महीने हुए हैं" or "नहीं, चार महीने"
      const duration = extractDelayMonths(normalized);
      if (duration !== undefined) {
        return {
          isCorrection: true,
          correctionType: "delay_duration",
          newDelayMonths: duration,
          correctedText: `${duration} महीने`,
        };
      }
    }
  }

  // Duration correction with "गलती से": e.g. "गलती से तीन बोल दिया छह महीने"
  if (/(गलती|माफ|नहीं).*?(?:महीने|महीना)/i.test(normalized)) {
    const dur = extractDelayMonths(normalized);
    if (dur !== undefined) {
      return {
        isCorrection: true,
        correctionType: "delay_duration",
        newDelayMonths: dur,
        correctedText: `${dur} महीने`,
      };
    }
  }

  // Duration correction with "नहीं": e.g. "तीन नहीं चार महीने"
  const durationMatch = normalized.match(
    /(?:\d+|एक|दो|तीन|चार|पांच|छह)\s*(?:नहीं|नही)\s*(\d+|एक|दो|तीन|चार|पांच|छह)\s*महीने/i
  );
  if (durationMatch) {
    const dur = extractDelayMonths(normalized);
    if (dur !== undefined) {
      return {
        isCorrection: true,
        correctionType: "delay_duration",
        newDelayMonths: dur,
        correctedText: `${dur} महीने`,
      };
    }
  }

  // General mistake acknowledgment: e.g. "मैंने गलत बताया था", "गलती हो गई"
  if (/(गलत बताया|गलती हो गई|गलत हो गया|गलत था|mistake)/i.test(normalized)) {
    return {
      isCorrection: true,
      correctionType: "general_mistake",
      correctedText: rawInput,
    };
  }

  return { isCorrection: false, correctionType: "none" };
}

/** Apply a recognized correction to the unconfirmed sentence without discarding its other facts. */
export function applyTranscriptCorrection(original: string, correctionInput: string): string {
  const correction = parseCorrection(correctionInput);
  if (correction.correctionType === "delay_duration" && correction.newDelayMonths !== undefined) {
    const numberWords = Object.keys(WORD_NUMBERS)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|");
    const durationPattern = new RegExp(
      `(?:\\d{1,2}|${numberWords})\\s*(?:महीने|महीना|महीनों|माह|mahine|mahina|mahino|months?)`,
      "i"
    );
    const replacement = `${correction.newDelayMonths} महीने`;
    return durationPattern.test(original)
      ? original.replace(durationPattern, replacement)
      : `${original.trim()} ${replacement}`.trim();
  }

  if (correction.correctionType === "district" && correction.newDistrict) {
    const previousDistrict = parseDistrict(original);
    if (!previousDistrict) {
      return `${original.trim()} जिला ${correction.newDistrict.hindi}`.trim();
    }
    const previousRecord = BIHAR_DISTRICTS.find(
      (district) => district.hindi === previousDistrict.hindi
    );
    const aliases = [
      previousDistrict.hindi,
      previousDistrict.english,
      ...(previousRecord?.aliases ?? []),
    ].filter((alias) => new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(original));
    const replaced = aliases.reduce((text, alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return text.replace(new RegExp(escaped, "i"), correction.newDistrict!.hindi);
    }, original);
    return replaced === original
      ? `${original.trim()} जिला ${correction.newDistrict.hindi}`.trim()
      : replaced;
  }

  return correction.correctedText?.trim() || correctionInput.trim();
}

export function isRepeatRequest(rawInput: string): boolean {
  const normalized = normalizeText(rawInput);
  if (!normalized) return false;
  return hasRegionalMeaning(rawInput, "repeat") || /(फिर से|दोबारा|एक बार और|एक बार फिर|समझ नहीं आया|क्या कहा|दोबारा बताइए|सवाल दोबारा|phir se|fir se|dobara|repeat|again|wahi question.*aur bolo)/i.test(
    normalized
  );
}

export function isPreviousQuestionRequest(rawInput: string): boolean {
  const normalized = normalizeText(rawInput);
  if (!normalized) return false;
  return hasRegionalMeaning(rawInput, "back") || /(पिछला सवाल|एक सवाल पीछे|पीछे चल|पीछे जाओ|पीछे जाइए|पीछे जाएं|वापस|back|previous|step peeche)/i.test(normalized);
}

export function isStopRequest(rawInput: string): boolean {
  const normalized = normalizeText(rawInput);
  if (!normalized) return false;
  return hasRegionalMeaning(rawInput, "stop") || /(बंद कीजिए|रोकिए|रोक दें|रोकें|रोकनी है|बातचीत.*रोक|रुकिए|रुको|बंद करो|समाप्त|रद्द करें|stop|cancel|exit|quit|pause this conversation)/i.test(
    normalized
  );
}

export function isRestartRequest(rawInput: string): boolean {
  const normalized = normalizeText(rawInput);
  if (!normalized) return false;
  return hasRegionalMeaning(rawInput, "restart") || /(फिर से शुरू|शुरू से|नया शुरू|नया मामला|restart|start over|reset)/i.test(normalized);
}

export interface ConfirmationParseResult {
  action: "confirm" | "reject" | "correction" | "unknown";
  correctedText?: string;
}

export function parseConfirmationOrCorrection(rawInput: string): ConfirmationParseResult {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return { action: "unknown" };
  }

  const startsWithNo = /^(नहीं|नही|ना|गलत|nahi|nhi|nahin|no)(?:$|\s)/i.test(normalized);
  if (startsWithNo) {
    const remainder = normalized
      .replace(/^(नहीं|नही|ना|गलत|nahi|nhi|nahin|no)\s*/i, "")
      .trim();
    if (
      remainder &&
      !/^(ऐसा नहीं है|सही नहीं है|गलत है|aisa nahi hai|galat hai)$/i.test(remainder)
    ) {
      return { action: "correction", correctedText: remainder };
    }
    return { action: "reject" };
  }

  if (
    /(हाँ|हां|जी|सही है|ठीक है|आगे बढ़ें|haan|ha|yes|ji|sahi hai|theek hai|correct)/i.test(
      normalized
    )
  ) {
    return { action: "confirm" };
  }

  return { action: "unknown" };
}

export type AssistanceAnswer = "yes" | "no" | "unsure";

/** Parses only explicit assistance statements; a bare yes/no is handled by the active workflow step. */
export function parseAssistanceSignals(rawInput: string): {
  digitalCapability?: AssistanceAnswer;
  trustedHelperAvailable?: AssistanceAnswer;
  preference?: "self" | "helper" | "official" | "declined";
} {
  const text = normalizeText(rawInput);
  const result: {
    digitalCapability?: AssistanceAnswer;
    trustedHelperAvailable?: AssistanceAnswer;
    preference?: "self" | "helper" | "official" | "declined";
  } = {};
  const interpretation = interpretLanguageInput(rawInput);
  const composedDigital = interpretDigitalCapabilityComposition(rawInput);
  const composedHelper = interpretHelperAvailabilityComposition(rawInput);
  if (!interpretation.ambiguous) {
    if (hasRegionalMeaning(rawInput, "mobile_no")) result.digitalCapability = "no";
    else if (hasRegionalMeaning(rawInput, "mobile_unsure")) result.digitalCapability = "unsure";
    else if (hasRegionalMeaning(rawInput, "mobile_yes")) result.digitalCapability = "yes";
    if (hasRegionalMeaning(rawInput, "helper_no")) result.trustedHelperAvailable = "no";
    else if (hasRegionalMeaning(rawInput, "helper_yes")) result.trustedHelperAvailable = "yes";
    if (hasRegionalMeaning(rawInput, "preference_declined")) result.preference = "declined";
    else if (hasRegionalMeaning(rawInput, "preference_official")) result.preference = "official";
    else if (hasRegionalMeaning(rawInput, "preference_helper")) result.preference = "helper";
    else if (hasRegionalMeaning(rawInput, "preference_self")) result.preference = "self";
  }
  const negativeCapability = /(मोबाइल|फोन|इंटरनेट|वेबसाइट|कंप्यूटर|कम्प्यूटर|digital|phone|mobile|internet|website).{0,28}(नहीं आता|नहीं चला|नहीं कर|मुश्किल|दिक्कत|नही आता|can't|can t|cannot|unable|difficulty)/i.test(text) || /(?:can't|can t|cannot|unable).{0,28}(?:mobile|phone|internet|website)/i.test(text) || /(मुझे.*(मदद|सहायता).*(चाहिए|जरूरत)|help chahiye|need help)/i.test(text);
  const positiveCapability = /(खुद|स्वयं|अपने आप|मैं कर सकता|मैं कर सकती|आता है|कर लूंगा|कर लूँगा|कर लूंगी|कर लूँगी|can do it|myself|i can use)/i.test(text) || /(मैं|हम).{0,28}(मोबाइल|फोन|इंटरनेट|वेबसाइट|कंप्यूटर).{0,30}(कर सकता|कर सकती|चला सकता|चला सकती|कर लूँ|can|able to)/i.test(text);
  if (/(पता नहीं.*(कैसे|करना|चलाना|इंटरनेट|मोबाइल|फोन|वेबसाइट)|निश्चित नहीं.*(कर|चलाना|मोबाइल|फोन)|समझ नहीं आता.*(चलाना|करना)|not sure.*(phone|mobile|internet|website)|unsure.*(phone|mobile|internet|website)|don't know how)/i.test(text)) result.digitalCapability = "unsure";
  else if (composedDigital.polarity === "mixed") delete result.digitalCapability;
  else if (composedDigital.polarity === "negative") result.digitalCapability = "no";
  else if (composedDigital.polarity === "positive") result.digitalCapability = "yes";
  else if (composedDigital.polarity === "uncertain") result.digitalCapability = "unsure";
  else if (negativeCapability && positiveCapability) delete result.digitalCapability;
  else if (negativeCapability) result.digitalCapability = "no";
  else if (positiveCapability) result.digitalCapability = "yes";

  const noHelper = /(कोई मदद.*(नहीं|नही)|कोई.*मदद करने वाला.*नहीं|मेरे पास कोई नहीं|कोई भरोसेमंद.*नहीं|किसी की मदद नहीं|help.*(नहीं|नही)|no helper|nobody.*help|no one.*help)/i.test(text) || /(बेटा|बेटी|पति|पत्नी|भाई|बहन|रिश्तेदार|पड़ोसी|दोस्त|son|daughter|husband|wife|brother|sister|relative|friend).{0,35}(नहीं कर सकता|नहीं कर सकती|नहीं है|नहीं मिलेगा|नही कर|can't|can t|cannot|no longer.*help|cannot help anymore|can t help anymore)/i.test(text);
  const yesHelper = /(मदद कर सकता|मदद कर सकती|(?:कोई|पास में|घर में).{0,32}(?:व्यक्ति|सहायक|पड़ोसी).{0,30}(?:वेबसाइट|मोबाइल|मदद|चला सकता|कर सकता)|(?:बेटा|बेटी|पति|पत्नी|भाई|बहन|रिश्तेदार|पड़ोसी|दोस्त|सहायक|भरोसेमंद व्यक्ति).{0,30}(?:मदद करेगा|मदद करेगी|मदद कर सकता|मदद कर सकती|वेबसाइट चला सकता)|(?:son|daughter|husband|wife|brother|sister|relative|friend|someone nearby).{0,30}(?:can|will)(?: help| use the website)?\b|help me)/i.test(text);
  const explicitSelfCapability = /(मैं|हम).{0,35}(?:खुद|स्वयं|मोबाइल|फोन|वेबसाइट|कंप्यूटर).{0,35}(?:कर सकता|कर सकती|चला सकता|चला सकती|कर लूँ|आता है)/i.test(text) || /\b(?:i|we)\s+(?:can|will|know how to)\s+(?:use|operate|do|check)/i.test(text) || /\bmyself\b/i.test(text);
  if (yesHelper && !explicitSelfCapability) delete result.digitalCapability;
  if (composedHelper.polarity === "mixed" || (noHelper && yesHelper)) delete result.trustedHelperAvailable;
  else if (composedHelper.polarity === "negative") result.trustedHelperAvailable = "no";
  else if (composedHelper.polarity === "positive") result.trustedHelperAvailable = "yes";
  else if (noHelper) result.trustedHelperAvailable = "no";
  else if (yesHelper) result.trustedHelperAvailable = "yes";

  if (/(मदद नहीं लेना|सहायता नहीं चाहिए|किसी की मदद नहीं चाहिए|don't want help)/i.test(text)) result.preference = "declined";
  else if (/(सहायता केंद्र|सेवा केंद्र|CSC|बैंक जाकर|बैंक में जाकर|कार्यालय जाकर|काउंटर|फोन से बात|helpline|official help|सरकारी सहायता)/i.test(text)) result.preference = "official";
  else if (!noHelper && /(भरोसेमंद|बेटा|बेटी|पति|पत्नी|भाई|बहन|रिश्तेदार|पड़ोसी|दोस्त|किसी की मदद|help me|helper)/i.test(text)) result.preference = "helper";
  else if (/(मुझे खुद करना|मैं खुद|अपने आप|स्वयं|खुद कोशिश|independent|myself)/i.test(text)) result.preference = "self";
  return result;
}

export function parseContextualAssistanceAnswer(rawInput: string): AssistanceAnswer | null {
  const text = normalizeText(rawInput);
  const interpretation = interpretLanguageInput(rawInput);
  if (interpretation.ambiguous) return null;
  if (/(पता नहीं|निश्चित नहीं|पता नही|समझ नहीं|शायद|shayad|maybe|not sure|unsure|don t know|dont know)/i.test(text)) return "unsure";
  const substantive = ["pension_delay", "payment_stopped", "partial_payment", "payment_paid", "payment_pending", "payment_failed", "payment_rejected", "bank_problem", "life_verification_problem", "unresolved_grievance"]
    .some((meaning) => interpretation.meanings.includes(meaning as never));
  if (!substantive && (hasRegionalMeaning(rawInput, "mobile_unsure") || hasRegionalMeaning(rawInput, "unknown") || hasRegionalMeaning(rawInput, "uncertain"))) return "unsure";
  if (hasRegionalMeaning(rawInput, "mobile_no") || hasRegionalMeaning(rawInput, "helper_no")) return "no";
  if (hasRegionalMeaning(rawInput, "mobile_yes") || hasRegionalMeaning(rawInput, "helper_yes")) return "yes";
  if (!substantive && hasRegionalMeaning(rawInput, "no")) return "no";
  if (!substantive && hasRegionalMeaning(rawInput, "yes")) return "yes";
  if (/(पता नहीं|निश्चित नहीं|पता नही|समझ नहीं|शायद|shayad|maybe|not sure|unsure|don't know)/i.test(text)) return "unsure";
  if (/^(नहीं|नही|ना|न|no|nahi|nhi|nahin)(?:\s|$)/i.test(text) || /(नहीं कर सकता|नहीं कर सकती|नहीं आता|कोई नहीं|नहीं है|नहीं मिलेगा|नहीं कर पाएगा)/i.test(text)) return "no";
  if (/^(हाँ|हां|जी|हाँ जी|हा|yes|yeah|haan|han|ji)(?:\s|$)/i.test(text) || /(कर सकता हूँ|कर सकती हूँ|मदद कर सकता|मदद कर सकती|can do|will help)/i.test(text)) return "yes";
  return null;
}

export function getSupportedDistrictCount(): number {
  return BIHAR_DISTRICTS.length;
}
