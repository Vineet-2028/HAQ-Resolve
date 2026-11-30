import type { CaseState, ConversationLanguage, WorkflowStep } from "./types";
import { interpretLanguageInput } from "../language/interpret";

const ROMAN_HINDI = /\b(?:mera|meri|mere|hamara|hamari|pension|paisa|paise|nahi|nahin|nhi|hai|hain|hoon|hun|kya|kaise|kitne|mahine|beta|beti|pahunchi|aayi|aai|ruki|atki)\b/i;

export function detectConversationLanguage(input: string, current: ConversationLanguage = "hindi"): ConversationLanguage {
  const text = input.trim();
  if (!text) return current;
  if (/(?:\b(?:speak|reply|continue|talk)\s+(?:in\s+)?english\b|अंग्रेज़ी में|अंग्रेजी में)/i.test(text)) return "english";
  if (/(?:\b(?:speak|reply|continue|talk)\s+(?:in\s+)?hindi\b|हिंदी में|हिन्दी में)/i.test(text)) return "hindi";
  if (/(?:\bhinglish\b|हिंग्लिश में)/i.test(text)) return "hinglish";
  if (/(?:\bbhojpuri\b|भोजपुरी में|मैथिली में|\bmaithili\b)/i.test(text)) return "regional";
  const candidates = interpretLanguageInput(text).languageCandidates;
  const regionalCue = /\b(?:hamar|humar|naikhe|naikhal|bani|baani|chhi|achhi|chhai|rahal|rahela|karai|ba)\b|(?:हमार|हमर|नइखे|नइखऽ|बानी|अछि|छै|रहल|करै)/i.test(text);
  if (regionalCue && (candidates.includes("bhojpuri") || candidates.includes("maithili"))) return "regional";
  if (/[\u0900-\u097f]/.test(text)) return "hindi";
  const words = text.match(/[a-z]+/gi) ?? [];
  if (words.length >= 3) return ROMAN_HINDI.test(text) ? "hinglish" : "english";
  if (words.length >= 2 && ROMAN_HINDI.test(text)) return "hinglish";
  return current;
}

const QUESTIONS: Record<string, Record<ConversationLanguage, string[]>> = {
  complaint: {
    hindi: ["अपनी पेंशन से जुड़ी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।"],
    hinglish: ["पेंशन में क्या problem आ रही है? आप अपने शब्दों में बताइए।"],
    english: ["Hello. What is happening with the pension? Please explain it in your own words."],
    regional: ["पेंशन के बारे में क्या परेशानी है? अपने शब्दों में बताइए।"],
  },
  district: {
    hindi: ["आप बिहार के किस जिले में रहते हैं?"],
    hinglish: ["Bihar में आपका district कौन-सा है?", "आप Bihar के किस district में रहते हैं?"],
    english: ["Which district in Bihar are you in? You can say if you do not know."],
    regional: ["बिहार में आपका जिला कौन-सा है?"],
  },
  statusCheck: {
    hindi: ["क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?"],
    hinglish: ["क्या आपने pension का payment status check किया है?", "आपने portal पर payment status देखा है?"],
    english: ["Have you checked the pension payment status on the official portal?"],
    regional: ["क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?"],
  },
  paymentResult: {
    hindi: ["पोर्टल पर कौन-सा नतीजा दिखा था—भुगतान सफल, लंबित, असफल, बैंक/DBT त्रुटि, या याद नहीं?"],
    hinglish: ["Portal पर क्या result दिखा था—paid, pending, failed, bank/DBT error, या याद नहीं?"],
    english: ["What did the portal show: paid, pending, failed, a bank/DBT error, or do you not remember?"],
    regional: ["पोर्टल पर कौन-सा नतीजा दिखा था—भुगतान सफल, लंबित, असफल, बैंक/DBT त्रुटि, या याद नहीं?"],
  },
  assistanceCapability: {
    hindi: ["अगले कदम के लिए कौन-सा तरीका ठीक रहेगा: आप या पास का कोई व्यक्ति वेबसाइट चला सकता है, सरकारी/ऑफलाइन सहायता चाहिए, या आप निश्चित नहीं हैं और HAQ तरीका सुझाए?"],
    hinglish: ["अगले step में कौन-सा तरीका ठीक रहेगा: आप या nearby कोई व्यक्ति website चला सकता है, official/offline help चाहिए, या sure नहीं हैं और HAQ तरीका सुझाए?"],
    english: ["Which would work best for the next step: you or someone nearby can use the website, you need official or offline help, or you are unsure and want HAQ to recommend a suitable method?"],
    regional: ["अगले कदम में कौन-सा रास्ता ठीक रहेगा: आप या पास का कोई व्यक्ति सरकारी वेबसाइट चलाए, सरकारी सहायता लें, या HAQ से तरीका सुझाने को कहें?"],
  },
  assistanceHelper: {
    hindi: ["क्या कोई भरोसेमंद व्यक्ति आपकी मदद कर सकता है? हाँ, नहीं, या पता नहीं कहें।"],
    hinglish: ["क्या कोई trusted person इस अगले step में आपकी मदद कर सकता है?"],
    english: ["Is someone you trust available to help with this next step?"],
    regional: ["क्या कोई भरोसेमंद व्यक्ति इस अगले कदम में आपकी मदद कर सकता है?"],
  },
};

function factSummaryEnglish(state: CaseState): string {
  const facts: string[] = [];
  const district = state.facts.district;
  if (district.value && district.status === "unconfirmed") facts.push(`you are in ${district.value.english}`);
  const delay = state.facts.delayMonths;
  if (delay.value && delay.status === "unconfirmed") facts.push(`the pension has not arrived for ${delay.value} months`);
  if (state.facts.paymentStatusChecked.status === "unconfirmed") {
    facts.push(state.facts.paymentStatusChecked.value === "yes" ? "you have checked the payment status" : "you have not checked the payment status");
  }
  if (state.facts.reportedPaymentOutcome.status === "unconfirmed" && state.facts.reportedPaymentOutcome.value) {
    const outcomes = { paid: "the portal showed paid", paid_not_received: "the portal showed paid but the money did not reach the account", pending: "the portal showed pending", failed: "the portal showed failed", rejected: "the portal showed rejected", dbt_rejected: "the portal showed a DBT rejection", seeding_issue: "the portal showed a seeding issue", error: "the portal showed an error", unknown: "you do not remember the portal result" };
    facts.push(outcomes[state.facts.reportedPaymentOutcome.value]);
  }
  return facts.join("; ");
}

export function localizePrompt(state: CaseState, language: ConversationLanguage): string {
  if ((language === "hindi" || language === "regional") && state.step === "confirm_batch") return state.currentPromptHindi;
  if (state.step === "confirm_batch" && state.pendingConfirmation) {
    const summary = factSummaryEnglish(state);
    if (language === "english") return summary ? `I understood: ${summary}. Is that right?` : "Is the information I understood correct?";
    return summary ? `मैंने समझा: ${summary}. क्या सही है?` : "क्या मैंने सही समझा?";
  }
  if (state.portalAssistance.sessionStatus === "guided" && state.portalAssistance.currentStep) {
    const portalQuestions = {
      hi: { select_year: "सरकारी पृष्ठ पर सही वित्तीय वर्ष चुनें। हो जाए तो हाँ कहें।", select_filter: "पृष्ठ पर फ़िल्टर का प्रकार खुद चुनें। हो जाए तो हाँ कहें।", enter_filter: "रुकें: निजी जानकारी केवल सरकारी पृष्ठ पर स्वयं भरें। इस चरण में HAQ का माइक्रोफ़ोन बंद है।", review_result: "परिणाम स्वयं पढ़ें। फिर सामान्य रूप से बताएं कि भुगतान सफल, लंबित, असफल, या समझ नहीं आया।" },
      en: { select_year: "On the official page, choose the financial year. Say when you are ready.", select_filter: "Choose the filter type on the official page yourself. Say when you are ready.", enter_filter: "Pause: enter private information yourself, only on the official page. HAQ input is disabled here.", review_result: "Read the result yourself, then report whether it says paid, pending, failed, or is unclear." },
    };
    return portalQuestions[language === "english" ? "en" : "hi"][state.portalAssistance.currentStep];
  }
  const bankAlreadyAsked = state.facts.actionsAttempted.value.includes("bank_contacted");
  if (state.currentPromptKey === "statusCheck" && bankAlreadyAsked) {
    if (language === "english") return "You have already asked the bank. Have you also checked the payment status on the official portal?";
    if (language === "hinglish") return "आपने bank में पूछ लिया है। क्या official portal पर payment status भी check किया है?";
    return "आपने बैंक में पूछ लिया है। क्या सरकारी पोर्टल पर भुगतान की स्थिति भी देखी है?";
  }
  const localized = QUESTIONS[state.currentPromptKey]?.[language];
  if (localized?.length) return localized[Math.max(0, state.history.length - 1) % localized.length]!;
  if (language === "hindi" || language === "regional") return state.currentPromptHindi;
  if (language === "english") {
    if (state.view === "guidance") return "Your next steps are below. HAQ cannot access your personal pension records.";
    return state.currentPromptHindi;
  }
  return state.currentPromptHindi;
}

export function composeAcknowledgment(transcript: string, state: CaseState, language: ConversationLanguage): string {
  const text = transcript.toLowerCase();
  const changed = state.facts.district.previousValues?.length || state.facts.delayMonths.previousValues?.length;
  if (changed) return language === "english" ? "Thanks for correcting that. I’ve kept the other confirmed details." : language === "hinglish" ? "ठीक है, correction कर दिया। बाकी confirmed जानकारी बनी हुई है।" : "ठीक है, सुधार कर दिया है। बाकी पुष्टि की गई जानकारी बनी हुई है।";
  if (/(bank|बैंक).{0,35}(asked|visited|पूछ|गए|गया|बात)/i.test(text)) return language === "english" ? "You have already checked with the bank. I’ll keep that in mind." : language === "hinglish" ? "अच्छा, आपने bank में पहले ही पूछ लिया है।" : "अच्छा, आपने बैंक में पहले ही पूछ लिया है।";
  if (state.pendingConfirmation) return language === "english" ? "I’ll confirm the important details together." : language === "hinglish" ? "मैं जरूरी जानकारी एक साथ confirm करूँगा।" : "मैं जरूरी जानकारी एक साथ पुष्टि करूँगा।";
  if (state.clarificationNeeded) return "";
  if (/^(?:yes|yeah|haan|हाँ|हां|ji|जी|no|nahi|nahin|नहीं|नही|maybe|shayad|शायद)\b/i.test(text)) {
    return language === "english" ? "Okay, noted." : language === "hinglish" ? "ठीक है, note कर लिया।" : "ठीक है, यह बात ध्यान में रखी है।";
  }
  if (state.step === "complete" || state.view === "guidance") return language === "english" ? "I’ve prepared the next steps from what you confirmed." : "आपकी पुष्टि की गई जानकारी के आधार पर अगला कदम तैयार है।";
  const variant = state.history.length % 2;
  if (language === "english") return variant ? "I’ve noted that. Let’s take the next useful step." : "Understood. I’ll use what you’ve shared.";
  if (language === "hinglish") return variant ? "ठीक है, इसे ध्यान में रखकर आगे बढ़ते हैं।" : "समझ गया। अब जरूरी अगली बात देखते हैं।";
  return variant ? "ठीक है, अब अगली जरूरी बात देखते हैं।" : "समझ गया। आपने जो बताया है, उसी के आधार पर आगे बढ़ते हैं।";
}

export function composeClarification(step: WorkflowStep, language: ConversationLanguage): string {
  const english: Partial<Record<WorkflowStep, string>> = {
    complaint: "I couldn’t identify what happened with the pension. What is the main problem?",
    district: "I couldn’t identify the district. Which district are you in? You can say if you do not know.",
    status_check: "I’m not sure whether you checked the payment status. Have you checked it, or not?",
    payment_result: "Do you remember the result: paid, pending, failed, a bank/DBT error, or not sure?",
    assistance_capability: "Would you be able to use a phone or computer for this step, or would you prefer help?",
    assistance_helper: "Is someone you trust available to help, or not?",
  };
  const hinglish: Partial<Record<WorkflowStep, string>> = {
    complaint: "पेंशन में क्या issue है, यह अभी साफ़ नहीं हुआ। मुख्य परेशानी बताइए।",
    district: "आपका district समझ नहीं आया। बिहार का कौन-सा district है? पता न हो तो बता दें।",
    status_check: "मैं समझ नहीं पाया कि आपने payment status check किया है या नहीं।",
    payment_result: "Portal पर paid, pending, failed, bank/DBT error में से क्या दिखा? याद न हो तो कहें।",
    assistance_capability: "अगला step phone या computer से कर पाएँगे, या मदद चाहिए?",
    assistance_helper: "कोई trusted person मदद कर पाएगा?",
  };
  const hindi: Partial<Record<WorkflowStep, string>> = {
    complaint: "पेंशन में क्या परेशानी है, यह अभी स्पष्ट नहीं हुआ। मुख्य समस्या बताइए।",
    district: "जिला समझ नहीं आया। बिहार का कौन-सा जिला है? याद न हो तो बता दें।",
    status_check: "मैं समझ नहीं पाया कि आपने भुगतान की स्थिति देखी है या नहीं।",
    payment_result: "पोर्टल पर सफल, लंबित, असफल, बैंक/DBT त्रुटि में से क्या दिखा? याद न हो तो बताएं।",
    assistance_capability: "अगला कदम मोबाइल या कंप्यूटर से कर पाएँगे, या मदद चाहेंगे?",
    assistance_helper: "क्या कोई भरोसेमंद व्यक्ति मदद कर पाएगा?",
  };
  return (language === "english" ? english : language === "hinglish" ? hinglish : hindi)[step] ?? "कृपया इसे थोड़ा और स्पष्ट बताएं।";
}

export function buildEnglishGuidance(state: CaseState): { summary: string; facts: string[]; unknown: string[]; steps: string[]; limitations: string[] } {
  const f = state.facts;
  const category = f.issueCategory.value;
  const summary = category === "bank_aadhaar_dbt_seeding" ? "You reported a bank or DBT-related pension issue."
    : category === "life_certificate_jeevan_pramaan" ? "You reported a life-certificate or pension-verification issue."
      : category === "unresolved_grievance_redressal" ? "You reported that an earlier pension complaint remains unresolved."
        : "You reported a pension payment delay or missing payment.";
  const facts: string[] = [];
  if (f.beneficiaryRole.status === "confirmed" && f.beneficiaryRole.value !== "self") {
    facts.push(`This is about the pension of your ${f.beneficiaryRole.value}.`);
  }
  if (f.district.status === "confirmed" && f.district.value) facts.push(`District: ${f.district.value.english}.`);
  if (f.delayMonths.status === "confirmed" && f.delayMonths.value) facts.push(`Reported delay: ${f.delayMonths.value} months.`);
  if (f.delayMonths.status === "explicitly_unknown") facts.push("The delay duration is not known yet.");
  if (f.paymentStatusChecked.status === "confirmed") facts.push(`Payment status checked: ${f.paymentStatusChecked.value === "yes" ? "yes" : "no"}.`);
  const outcome = f.reportedPaymentOutcome.value;
  if (f.reportedPaymentOutcome.status === "confirmed" && outcome) {
    const labels = { paid: "The user reports that the portal showed paid.", paid_not_received: "The user reports that the portal showed paid but the money did not arrive.", pending: "The user reports that the portal showed pending.", failed: "The user reports that the portal showed failed.", rejected: "The user reports that the portal showed rejected.", dbt_rejected: "The user reports a DBT rejection.", seeding_issue: "The user reports a seeding issue.", error: "The user reports an error.", unknown: "The portal result is not remembered." };
    facts.push(labels[outcome]);
  }
  const unknown: string[] = [];
  if (f.district.status === "missing" || f.district.status === "explicitly_unknown") unknown.push("District not provided; the next official step can still be followed.");
  if (f.delayMonths.status === "missing" || f.delayMonths.status === "explicitly_unknown") unknown.push("The exact delay duration is not known.");
  if (f.paymentStatusChecked.status === "missing" || f.paymentStatusChecked.status === "explicitly_unknown") unknown.push("Whether the payment status was checked is not known.");
  if (f.reportedPaymentOutcome.status === "missing" || f.reportedPaymentOutcome.status === "explicitly_unknown") unknown.push("The exact portal result is not known.");
  let steps: string[];
  if (category === "bank_aadhaar_dbt_seeding") {
    steps = ["Ask your bank whether a pension payment or DBT issue is recorded.", "Ask which checks apply to your pension scheme. Aadhaar-based DBT or NPCI seeding is not assumed to apply to every scheme.", "Confirm any required documents or next steps with the bank or official service."];
  } else if (category === "life_certificate_jeevan_pramaan") {
    steps = ["Check the official e-Labharthi life-certificate information or ask a service provider.", "Confirm the rule for your specific pension scheme before taking action.", "Ask the official service what documents, if any, are needed."];
  } else if (category === "unresolved_grievance_redressal") {
    steps = ["Review the draft carefully and correct anything that is wrong.", "If you agree, submit it yourself through the official Bihar Public Grievance service; HAQ does not submit complaints.", "Keep any receipt or reference number the service gives you. A complaint does not guarantee that payment will resume."];
  } else {
    steps = ["Check the payment status on the official Bihar e-Labharthi portal.", "Enter any personal details yourself, only on the official government page.", "If the page is difficult to use, ask a trusted person or the official service for help."];
  }
  return { summary, facts, unknown, steps, limitations: ["HAQ is an independent assistance prototype, not a government service.", "HAQ cannot access or verify your personal pension, bank, or Aadhaar records.", "Do not share Aadhaar numbers, full bank-account numbers, beneficiary IDs, OTPs, PINs, or passwords with HAQ."] };
}

export function answerBeneficiaryQuestion(input: string, language: ConversationLanguage): string | null {
  const text = input.toLowerCase();
  const english = language === "english";
  if (/(why.*district|जिला.*क्यों|क्यों.*जिला|मेरा जिला.*क्यों)/i.test(text)) return english ? "Your district helps identify the relevant Bihar service. If you do not know it or would rather not share it, say so; HAQ cannot verify your personal record." : "जिला बताने से बिहार की संबंधित सेवा समझने में मदद मिलती है। याद न हो या न बताना चाहें तो कह दें; HAQ आपका निजी रिकॉर्ड नहीं देख सकता।";
  if (/(what.*(?:payment )?status|status.*(?:mean|मतलब|क्या)|स्टेटस.*(?:क्या|मतलब)|पेमेंट स्टेटस.*क्या)/i.test(text)) return english ? "Payment status is the result shown by the official portal. HAQ cannot see that result; please share only the broad category, not an ID or account number." : "पेमेंट स्टेटस सरकारी पोर्टल पर दिखने वाला नतीजा है। HAQ वह नतीजा नहीं देख सकता; केवल सामान्य स्थिति बताएं, कोई पहचान या खाता नंबर नहीं।";
  if (/(what.*tell.*bank|bank.*(?:what|say)|बैंक.*क्या बोल|बैंक में.*क्या कह)/i.test(text)) return english ? "You can ask the bank whether a pension payment or DBT issue is recorded. Ask which steps apply to your scheme; HAQ cannot see your bank record." : "बैंक से पूछें कि पेंशन भुगतान या DBT में कोई समस्या दर्ज है या नहीं, और आपकी योजना पर कौन-सा कदम लागू है। HAQ बैंक रिकॉर्ड नहीं देख सकता।";
  if (/(what.*life certificate|life certificate.*what|जीवन प्रमाण.*क्या|जीवन प्रमाणपत्र.*क्या)/i.test(text)) return english ? "A life certificate is used by some pension schemes to confirm that the beneficiary is living. The exact rule depends on the scheme; check with e-Labharthi or the service provider." : "कुछ पेंशन योजनाओं में लाभार्थी के जीवित होने की पुष्टि के लिए जीवन प्रमाण लिया जाता है। नियम योजना के अनुसार पूछें; ई-लाभार्थी या सेवा प्रदाता से पुष्टि करें।";
  if (/(when.*pension|पेंशन.*कब.*आए|मेरी पेंशन कब)/i.test(text)) return english ? "I can’t see your payment record or predict a deposit date. The official portal or your bank can confirm the current status." : "मैं आपका भुगतान रिकॉर्ड नहीं देख सकता और आने की तारीख नहीं बता सकता। मौजूदा स्थिति सरकारी पोर्टल या बैंक से पूछें।";
  if (/(website.*(?:not open|fails|down)|if.*website|वेबसाइट.*नहीं खुल|पोर्टल.*नहीं खुल)/i.test(text)) return english ? "If the official page does not open, try again later or use the contact option listed by the official service. Do not share credentials with anyone; HAQ will keep the manual guide available." : "सरकारी पृष्ठ न खुले तो कुछ समय बाद फिर कोशिश करें या उसी सेवा का आधिकारिक संपर्क देखें। किसी को पासवर्ड या OTP न दें; HAQ में मैनुअल मार्गदर्शन उपलब्ध रहेगा।";
  return null;
}

export function isLanguageSwitchRequest(input: string): boolean {
  return /(?:\b(?:please\s+)?(?:speak|reply|continue|talk)\s+(?:in\s+)?(?:english|hindi|hinglish)\b|\b(?:continue|switch)\s+to\s+(?:english|hindi|hinglish)\b|(?:अंग्रेज़ी|अंग्रेजी|हिंदी|हिन्दी|हिंग्लिश) में (?:बोलें|बात करें|जारी रखें))/i.test(input);
}

export function languageSwitchAcknowledgment(language: ConversationLanguage): string {
  if (language === "english") return "Sure. I’ll continue in English.";
  if (language === "hinglish") return "ठीक है, आगे Hinglish में बात करते हैं।";
  if (language === "regional") return "ठीक है, मैं सरल हिंदी में आगे बताऊँगा।";
  return "ठीक है, हिंदी में आगे बात करते हैं।";
}
