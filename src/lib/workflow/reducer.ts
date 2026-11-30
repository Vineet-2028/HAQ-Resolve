import {
  isPreviousQuestionRequest,
  isRepeatRequest,
  isRestartRequest,
  isStopRequest,
  isUnknownResponse,
  containsSensitiveIdentifier,
  parseConfirmationOrCorrection,
  parseCorrection,
  parseDistrict,
  parseMultiFacts,
  parsePensionComplaint,
  parseReportedPaymentOutcome,
  parseStatusCheckAnswer,
  parseAssistanceSignals,
  parseContextualAssistanceAnswer,
} from "../intent/parser";
import {
  buildBatchConfirmationPrompt,
  planNextQuestion,
  selectGuidancePath,
} from "./planner";
import type {
  CaseAction,
  CaseFacts,
  CaseSnapshot,
  CaseState,
  AssistanceState,
  FactKey,
  PortalAssistanceState,
  PortalGuideStep,
} from "./types";
import type { ReportedPaymentOutcome } from "../intent/schema";
import { answerBeneficiaryQuestion, composeAcknowledgment, composeClarification, detectConversationLanguage, isLanguageSwitchRequest, languageSwitchAcknowledgment, localizePrompt } from "./conversation";
import { interpretUserTurn } from "./interpret";

export const PROMPTS_HINDI = {
  welcome: "नमस्ते। बोलकर अपनी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।",
  complaint: "अपनी पेंशन से जुड़ी परेशानी बताइए। जैसे: मेरी पेंशन तीन महीने से नहीं आई।",
  district: "आप बिहार के किस जिले में रहते हैं?",
  statusCheck: "क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?",
  assistanceCapability: "क्या आप अगला कदम खुद मोबाइल या कंप्यूटर से कर सकते हैं?",
  assistanceHelper: "क्या कोई भरोसेमंद व्यक्ति आपकी मदद कर सकता है?",
  clarifyComplaint:
    "माफ कीजिए, मैं ठीक से समझ नहीं पाया। कृपया बताएं कि आपकी पेंशन कितने समय से नहीं आई है।",
  clarifyDistrict:
    "कृपया बिहार के अपने जिले का नाम स्पष्ट बोलें या लिखें। जैसे: गया, पटना, दरभंगा।",
  clarifyStatusCheck:
    "कृपया स्पष्ट बताएं: हाँ, नहीं, या पता नहीं।",
  stopped: "बातचीत रोक दी गई है। नया मामला शुरू करने के लिए 'फिर से शुरू' बटन दबाएं।",
  completeCheckPortal:
    "HAQ आपके व्यक्तिगत पेंशन रिकॉर्ड नहीं देख सकता। अगला सही कदम यह है कि आप बिहार सरकार के आधिकारिक ई-लाभार्थी पोर्टल पर अपना पेमेंट स्टेटस देखें।",
  completeAlreadyChecked:
    "अगर आप पहले ही स्टेटस देख चुके हैं, तो विस्तृत सलाह अभी इस चरण में उपलब्ध नहीं है। आप आधिकारिक ई-लाभार्थी पोर्टल दोबारा देख सकते हैं या नई जानकारी के साथ फिर से शुरू कर सकते हैं।",
} as const;

export function createInitialFacts(): CaseFacts {
  return {
    issueCategory: { value: null, status: "missing", provenance: null },
    beneficiaryRole: { value: "self", status: "confirmed", provenance: null },
    district: { value: null, status: "missing", provenance: null },
    delayMonths: { value: null, status: "missing", provenance: null },
    paymentStatusChecked: { value: null, status: "missing", provenance: null },
    reportedPaymentOutcome: { value: null, status: "missing", provenance: null },
    pensionScheme: { value: null, status: "missing", provenance: null },
    actionsAttempted: { value: [], status: "missing", provenance: null },
  };
}

export function createInitialPortalAssistance(): PortalAssistanceState {
  return { eligible: false, service: null, consent: null, sessionStatus: "not_started", sessionId: 0, currentStep: null, manualActionRequired: true, resultAvailability: "not_reported", resultProvenance: null, cancelled: false, failureReason: null };
}

const PORTAL_STEPS: PortalGuideStep[] = ["select_year", "select_filter", "enter_filter", "review_result"];
const PORTAL_STEP_PROMPTS: Record<PortalGuideStep, string> = {
  select_year: "सरकारी पृष्ठ पर सही वित्तीय वर्ष चुनें। हो जाए तो हाँ कहें; दोबारा सुनने के लिए बोलें: दोबारा बताइए।",
  select_filter: "पृष्ठ पर फ़िल्टर का प्रकार खुद चुनें। हो जाए तो हाँ कहें।",
  enter_filter: "पहचान जानकारी केवल सरकारी पृष्ठ पर स्वयं भरें। HAQ का माइक्रोफ़ोन यहां उपलब्ध नहीं है।",
  review_result: "सरकारी पृष्ठ पर परिणाम खुद देखें। फिर सामान्य रूप से बताएं: भुगतान सफल, लंबित, असफल, अस्वीकार, या समझ नहीं आया।",
};

export function createInitialState(customId?: string): CaseState {
  const initialFacts = createInitialFacts();
  return {
    caseId: customId ?? "case-" + Math.random().toString(36).substring(2, 10),
    view: "welcome",
    step: "complaint",
    facts: initialFacts,
    pendingConfirmation: null,
    currentPromptHindi: PROMPTS_HINDI.complaint,
    currentPromptKey: "complaint",
    lastUserTranscript: null,
    statusFeedbackHindi: null,
    clarificationNeeded: false,
    guidancePath: null,
    portalAssistance: createInitialPortalAssistance(),
    assistance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null, provenance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null } },
    savedConsentGiven: false,
    history: [],
    // Phase 1 Compatibility
    issueCategory: null,
    beneficiaryRole: "self",
    district: null,
    delayMonths: null,
    paymentStatusChecked: null,
    reportedPaymentOutcome: null,
    pensionScheme: null,
  };
}

export const initialCaseState: CaseState = createInitialState();

export function takeSnapshot(state: CaseState): CaseSnapshot {
  return {
    caseId: state.caseId,
    view: state.view,
    step: state.step,
    facts: JSON.parse(JSON.stringify(state.facts)),
    pendingConfirmation: state.pendingConfirmation
      ? { ...state.pendingConfirmation }
      : null,
    currentPromptHindi: state.currentPromptHindi,
    currentPromptKey: state.currentPromptKey,
    lastUserTranscript: state.lastUserTranscript,
    statusFeedbackHindi: state.statusFeedbackHindi,
    clarificationNeeded: state.clarificationNeeded,
    guidancePath: state.guidancePath,
    portalAssistance: { ...(state.portalAssistance ?? createInitialPortalAssistance()) },
    assistance: { ...(state.assistance ?? { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null }) },
    savedConsentGiven: state.savedConsentGiven,
    responseLanguage: state.responseLanguage ?? "hindi",
  };
}

export function getConfirmedFactsHindi(state: CaseSnapshot): string[] {
  const facts: string[] = [];
  const f = state.facts;

  if (f.beneficiaryRole.value !== "self") {
    const roleMap: Record<string, string> = {
      mother: "माँ",
      father: "पिताजी",
      spouse: "पति/पत्नी",
      relative: "रिश्तेदार",
      helper: "सहायक/पड़ोसी",
    };
    facts.push(`लाभार्थी: ${roleMap[f.beneficiaryRole.value] ?? "अन्य"} (आप सहायता कर रहे हैं)`);
  }

  if (f.issueCategory.status === "confirmed") {
    if (f.issueCategory.value === "delayed_pension" && f.delayMonths.status === "confirmed" && f.delayMonths.value) {
      facts.push(`पेंशन ${f.delayMonths.value} महीने से रुकी हुई बताई गई है`);
    } else if (f.issueCategory.value === "delayed_pension" && f.delayMonths.status === "explicitly_unknown") {
      facts.push("पेंशन देरी की शिकायत दर्ज है (महीनों की सटीक संख्या अज्ञात)");
    } else if (f.issueCategory.value === "delayed_pension") {
      facts.push("पेंशन मिलने में देरी की शिकायत दर्ज की गई है");
    } else if (f.issueCategory.value === "bank_aadhaar_dbt_seeding") {
      facts.push("बैंक/DBT से जुड़ी समस्या लाभार्थी ने बताई है; कारण सत्यापित नहीं है");
    } else if (f.issueCategory.value === "life_certificate_jeevan_pramaan") {
      facts.push("जीवन प्रमाण/सत्यापन संबंधी समस्या लाभार्थी ने बताई है");
    } else if (f.issueCategory.value === "unresolved_grievance_redressal") {
      facts.push("लंबित भुगतान/शिकायत की समस्या लाभार्थी ने बताई है");
    }
  }

  if (f.district.status === "confirmed" && f.district.value) {
    facts.push(`जिला: ${f.district.value.hindi} (${f.district.value.english}), बिहार`);
  }

  if (f.paymentStatusChecked.status === "confirmed") {
    if (f.paymentStatusChecked.value === "yes") {
      facts.push("आपने बताया कि आपने पहले पेमेंट स्टेटस चेक किया है");
    } else if (f.paymentStatusChecked.value === "no") {
      facts.push("आपने बताया कि अभी पेमेंट स्टेटस चेक नहीं किया है");
    }
  } else if (f.paymentStatusChecked.status === "explicitly_unknown") {
    facts.push("पेमेंट स्टेटस चेक हुआ है या नहीं, यह अभी अज्ञात है");
  }
  if (f.reportedPaymentOutcome.status === "confirmed" && f.reportedPaymentOutcome.value) {
    facts.push(`पोर्टल नतीजा, लाभार्थी के बताए अनुसार: ${f.reportedPaymentOutcome.value}`);
  } else if (f.reportedPaymentOutcome.status === "explicitly_unknown") {
    facts.push("पोर्टल नतीजा लाभार्थी को याद नहीं है");
  }
  if (f.pensionScheme.status === "confirmed" && f.pensionScheme.value) {
    facts.push(`योजना, लाभार्थी के बताए अनुसार: ${f.pensionScheme.value.replaceAll("_", " ")}`);
  }
  if (f.actionsAttempted.status === "confirmed" && f.actionsAttempted.value.length) {
    facts.push(`बताए गए प्रयास: ${f.actionsAttempted.value.join(", ")}`);
  }

  return facts;
}

export function getUnknownFactsHindi(state: CaseSnapshot): string[] {
  const unknown: string[] = [];
  const f = state.facts;

  if (f.delayMonths.status === "missing" || f.delayMonths.status === "explicitly_unknown") {
    unknown.push("पेंशन कितने महीनों से रुकी है, यह स्पष्ट नहीं है");
  }
  if (f.district.status === "missing" || f.district.status === "explicitly_unknown") {
    unknown.push("बिहार का जिला अभी दर्ज नहीं हुआ है");
  }
  if (f.pensionScheme.status === "missing" || f.pensionScheme.status === "explicitly_unknown") {
    unknown.push("लागू पेंशन योजना की पुष्टि नहीं हुई है");
  }
  if (f.paymentStatusChecked.value === "yes" && (f.reportedPaymentOutcome.status === "missing" || f.reportedPaymentOutcome.status === "explicitly_unknown")) {
    unknown.push("ई-लाभार्थी पृष्ठ पर दिखा सटीक नतीजा अज्ञात है");
  }
  unknown.push("व्यक्तिगत ई-लाभार्थी पेमेंट स्टेटस और बैंक खाता विवरण (HAQ इसे नहीं देख सकता)");
  unknown.push("पोर्टल कौन-सी लाभार्थी जानकारी मांगेगा, यह HAQ में नहीं जाना जाता; केवल आधिकारिक पृष्ठ पर देखें");

  return unknown;
}

export function getCorrectedFactsHindi(state: CaseSnapshot): string[] {
  const corrected: string[] = [];
  for (const [key, fact] of Object.entries(state.facts)) {
    if (fact.previousValues && fact.previousValues.length > 0) {
      if (key === "district") {
        corrected.push(`जिला सुधारा गया: वर्तमान में ${state.facts.district.value?.hindi}`);
      } else if (key === "delayMonths") {
        corrected.push(`अवधि सुधारी गई: वर्तमान में ${state.facts.delayMonths.value} महीने`);
      } else if (key === "issueCategory") {
        corrected.push("समस्या का प्रकार सुधारा गया; अगला सुझाव फिर से चुना गया");
      } else if (key === "reportedPaymentOutcome") {
        corrected.push("बताया गया पोर्टल नतीजा सुधारा गया");
      } else if (key === "pensionScheme") {
        corrected.push("बताई गई पेंशन योजना सुधारी गई");
      }
    }
  }
  return corrected;
}

export function caseReducer(state: CaseState, action: CaseAction): CaseState {
  let result = rawCaseReducer(state, action);
  if (action.type === "SUBMIT_INPUT") {
    const language = detectConversationLanguage(action.transcript, state.responseLanguage ?? "hindi");
    const portalTurn = state.portalAssistance.sessionStatus === "guided";
    const languageSwitch = !portalTurn && state.view === "conversation" && isLanguageSwitchRequest(action.transcript);
    const beneficiaryAnswer = !portalTurn && state.view === "conversation"
      ? languageSwitch ? languageSwitchAcknowledgment(language) : answerBeneficiaryQuestion(action.transcript, language)
      : null;
    if (beneficiaryAnswer) {
      result = { ...state, lastUserTranscript: action.transcript, statusFeedbackHindi: beneficiaryAnswer, clarificationNeeded: false };
    }
    result.responseLanguage = language;
    const isDistrictPhoneticConfirmation =
      result.step === "confirm_batch" &&
      result.pendingConfirmation?.factKeys.length === 1 &&
      result.pendingConfirmation.factKeys[0] === "district" &&
      state.step === "district" &&
      /\bgaia\b/i.test(action.transcript);
    if (!portalTurn && result.currentPromptHindi !== PROMPTS_HINDI.stopped && !isDistrictPhoneticConfirmation) {
      result.currentPromptHindi = localizePrompt(result, language);
      if (result.clarificationNeeded && result.view === "conversation") {
        result.statusFeedbackHindi = composeClarification(result.step, language);
      } else if (result.statusFeedbackHindi && result.lastUserTranscript === action.transcript && !beneficiaryAnswer) {
        result.statusFeedbackHindi = composeAcknowledgment(action.transcript, result, language) || result.statusFeedbackHindi;
      }
    }
  }
  result.history = result.history.slice(-12);
  // Synchronize backward-compatible top-level properties from facts
  result.issueCategory = result.facts.issueCategory.value;
  result.beneficiaryRole = result.facts.beneficiaryRole.value;
  result.district = result.facts.district.value;
  result.delayMonths = result.facts.delayMonths.value;
  result.paymentStatusChecked = result.facts.paymentStatusChecked.value;
  result.reportedPaymentOutcome = result.facts.reportedPaymentOutcome.value;
  result.pensionScheme = result.facts.pensionScheme.value;
  const portalState = result.portalAssistance ?? createInitialPortalAssistance();
  result.portalAssistance = { ...portalState, eligible: result.guidancePath === "check_elabharthi_status" && result.facts.paymentStatusChecked.value !== "yes" && portalState.resultAvailability === "not_reported", service: result.guidancePath === "check_elabharthi_status" ? "elabharthi_payment_status" : null };
  return result;
}

function rawCaseReducer(state: CaseState, action: CaseAction): CaseState {
  switch (action.type) {
    case "RESTART":
      return createInitialState();

    case "START_CONVERSATION":
      return {
        ...state,
        view: "conversation",
        step: "complaint",
        currentPromptHindi: localizePrompt({ ...state, step: "complaint" }, state.responseLanguage ?? "hindi"),
        currentPromptKey: "complaint",
        statusFeedbackHindi: null,
        clarificationNeeded: false,
        history: [...state.history, takeSnapshot(state)],
      };

    case "STOP_CONVERSATION":
      return {
        ...state,
        statusFeedbackHindi: PROMPTS_HINDI.stopped,
        currentPromptHindi: PROMPTS_HINDI.stopped,
        clarificationNeeded: false,
      };

    case "GO_BACK": {
      const previous = state.history[state.history.length - 1];
      if (!previous) {
        return createInitialState();
      }
      return {
        ...previous,
        history: state.history.slice(0, -1),
      };
    }

    case "SET_SAVE_CONSENT":
      return {
        ...state,
        savedConsentGiven: action.consent,
      };

    case "SET_RESPONSE_LANGUAGE":
      return { ...state, responseLanguage: action.language };

    case "SET_ASSISTANCE_PREFERENCE":
      return { ...state, assistance: { ...state.assistance, preference: action.preference, provenance: { digitalCapability: null, trustedHelperAvailable: null, progress: null, ...state.assistance.provenance, preference: { source: "user_confirmation", utteranceText: "सहायता की पसंद बदली", timestamp: Date.now() } } } };

    case "SET_ASSISTANCE_PROGRESS":
      return { ...state, assistance: { ...state.assistance, progress: action.progress, provenance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, ...state.assistance.provenance, progress: { source: "user_confirmation", utteranceText: "कार्य की स्थिति बदली", timestamp: Date.now() } } } };

    case "START_PORTAL_GUIDANCE":
      if (!state.portalAssistance.eligible) return state;
      return { ...state, portalAssistance: { ...createInitialPortalAssistance(), eligible: true, service: "elabharthi_payment_status", consent: "granted", sessionStatus: "guided", sessionId: state.portalAssistance.sessionId + 1, currentStep: "select_year" }, currentPromptHindi: PORTAL_STEP_PROMPTS.select_year, statusFeedbackHindi: "ठीक है। आधिकारिक वेबसाइट खुलेगी; निजी जानकारी आप केवल उसी सरकारी पृष्ठ पर स्वयं भरें।" };

    case "DECLINE_PORTAL_GUIDANCE":
      if (!state.portalAssistance.eligible) return state;
      return { ...state, portalAssistance: { ...createInitialPortalAssistance(), eligible: true, consent: "declined", sessionStatus: "cancelled", cancelled: true }, statusFeedbackHindi: "ठीक है। पोर्टल नहीं खोला गया; आपकी मौजूदा मार्गदर्शिका और सहायता विकल्प उपलब्ध हैं।" };

    case "ADVANCE_PORTAL_GUIDANCE": {
      const portal = state.portalAssistance;
      if (portal.sessionStatus !== "guided" || portal.sessionId !== action.sessionId || !portal.currentStep) return state;
      const currentIndex = PORTAL_STEPS.indexOf(portal.currentStep);
      if (PORTAL_STEPS[currentIndex + 1] !== action.step) return state;
      return { ...state, portalAssistance: { ...portal, currentStep: action.step }, currentPromptHindi: PORTAL_STEP_PROMPTS[action.step], statusFeedbackHindi: action.step === "enter_filter" ? "रुकें: यदि पोर्टल कोई पहचान संख्या मांगे, HAQ का माइक्रोफोन बंद रखें और उसे केवल आधिकारिक पोर्टल में स्वयं भरें।" : "अगला मार्गदर्शित कदम तैयार है।" };
    }

    case "GO_BACK_PORTAL_GUIDANCE": {
      const portal = state.portalAssistance;
      if (portal.sessionStatus !== "guided" || portal.sessionId !== action.sessionId || !portal.currentStep) return state;
      const previousStep = PORTAL_STEPS[PORTAL_STEPS.indexOf(portal.currentStep) - 1];
      if (!previousStep) return state;
      return { ...state, portalAssistance: { ...portal, currentStep: previousStep }, currentPromptHindi: PORTAL_STEP_PROMPTS[previousStep], statusFeedbackHindi: "पिछला कदम दिखाया गया है। आपकी पहले बताई जानकारी सुरक्षित है।" };
    }

    case "CANCEL_PORTAL_GUIDANCE":
      if (state.portalAssistance.sessionStatus !== "guided") return state;
      return { ...state, portalAssistance: { ...state.portalAssistance, sessionStatus: "cancelled", currentStep: null, cancelled: true }, currentPromptHindi: "पोर्टल सहायता रोक दी गई। आपकी पहले की पुष्टि की गई जानकारी सुरक्षित है।", statusFeedbackHindi: "पोर्टल सहायता रोक दी गई। आपकी पहले की पुष्टि की गई जानकारी सुरक्षित है।" };

    case "PORTAL_GUIDANCE_UNAVAILABLE":
      if (state.portalAssistance.sessionStatus !== "guided") return state;
      return { ...state, portalAssistance: { ...state.portalAssistance, sessionStatus: "unavailable", currentStep: null, failureReason: action.reason }, currentPromptHindi: "पोर्टल प्रक्रिया आगे नहीं बढ़ाई गई। आधिकारिक लिंक और मैनुअल सहायता उपलब्ध है।", statusFeedbackHindi: "पोर्टल प्रक्रिया आगे नहीं बढ़ाई गई। आधिकारिक लिंक, मैनुअल निर्देश और सहायता पर्ची उपलब्ध हैं।" };

    case "REPORT_PORTAL_PAYMENT_RESULT": {
      const portal = state.portalAssistance;
      const allowedOutcomes = ["paid", "pending", "failed", "rejected", "unknown"];
      if (portal.sessionStatus !== "guided" || portal.sessionId !== action.sessionId || portal.currentStep !== "review_result" || !allowedOutcomes.includes(action.outcome)) return state;
      const outcome: ReportedPaymentOutcome = action.outcome;
      const isUnknown = outcome === "unknown";
      const provenance = { source: "user_confirmation" as const, utteranceText: "उपयोगकर्ता ने पोर्टल का सामान्य परिणाम बताया", timestamp: Date.now() };
      const facts = { ...state.facts, reportedPaymentOutcome: { value: outcome, status: isUnknown ? "explicitly_unknown" as const : "confirmed" as const, provenance } };
      const nextPath = selectGuidancePath(facts);
      const message = isUnknown ? "नतीजा दर्ज नहीं हुआ। HAQ ने पेंशन रिकॉर्ड नहीं देखा; आधिकारिक सहायता से पूछें।" : "आपकी बताई जानकारी दर्ज हुई है; HAQ ने पोर्टल परिणाम स्वयं नहीं पढ़ा या सत्यापित नहीं किया।";
      return { ...state, facts, guidancePath: nextPath, portalAssistance: { ...portal, sessionStatus: "not_started", currentStep: null, resultAvailability: isUnknown ? "unknown" : "user_reported", resultProvenance: provenance }, currentPromptHindi: message, statusFeedbackHindi: message };
    }

    case "RESUME_SAVED_CASE":
      return {
        ...action.state,
        assistance: action.state.assistance ?? { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null, provenance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null } },
        portalAssistance: action.state.portalAssistance ?? createInitialPortalAssistance(),
        history: [...state.history, takeSnapshot(state)],
      };

    case "RESUME_SAVED_CASE_PAYLOAD": {
      const s = action.saved;
      const facts = createInitialFacts();
      if (s.issueCategory) {
        facts.issueCategory = {
          value: s.issueCategory,
          status: s.confirmedFactKeys?.includes("issueCategory") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.beneficiaryRole) {
        facts.beneficiaryRole = {
          value: s.beneficiaryRole,
          status: "confirmed",
          provenance: null,
        };
      }
      if (s.district) {
        facts.district = {
          value: s.district,
          status: s.confirmedFactKeys?.includes("district") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.delayMonthsUnknown) {
        facts.delayMonths = { value: null, status: "explicitly_unknown", provenance: null };
      } else if (s.delayMonths !== null && s.delayMonths !== undefined) {
        facts.delayMonths = {
          value: s.delayMonths,
          status: s.confirmedFactKeys?.includes("delayMonths") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.paymentStatusChecked) {
        facts.paymentStatusChecked = {
          value: s.paymentStatusChecked,
          status: s.confirmedFactKeys?.includes("paymentStatusChecked") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.reportedPaymentOutcome) {
        facts.reportedPaymentOutcome = {
          value: s.reportedPaymentOutcome,
          status: s.confirmedFactKeys?.includes("reportedPaymentOutcome") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.pensionScheme) {
        facts.pensionScheme = {
          value: s.pensionScheme,
          status: s.confirmedFactKeys?.includes("pensionScheme") ? "confirmed" : "unconfirmed",
          provenance: null,
        };
      }
      if (s.actionsAttempted?.length) {
        facts.actionsAttempted = { value: s.actionsAttempted, status: "confirmed", provenance: null };
      }

      const assistance: AssistanceState = {
        digitalCapability: s.assistance?.digitalCapability ?? null,
        trustedHelperAvailable: s.assistance?.trustedHelperAvailable ?? null,
        preference: s.assistance?.preference ?? null,
        progress: s.assistance?.progress ?? null,
        provenance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null },
      };
      const plan = planNextQuestion(facts, assistance);
      return {
        ...state,
        caseId: s.caseId ?? state.caseId,
        responseLanguage: s.responseLanguage ?? "hindi",
        view: plan.nextStep === "complete" ? "guidance" : "conversation",
        step: plan.nextStep,
        facts,
        assistance,
        portalAssistance: createInitialPortalAssistance(),
        currentPromptHindi: plan.promptHindi,
        currentPromptKey: plan.promptKey,
        statusFeedbackHindi: "सहेजा गया मामला सफलतापूर्वक लोड हो गया है।",
        clarificationNeeded: false,
        guidancePath: s.guidancePath ?? (plan.nextStep === "complete" ? selectGuidancePath(facts) : null),
        savedConsentGiven: true,
        history: [...state.history, takeSnapshot(state)],
      };
    }

    case "CONFIRM_PENDING": {
      if (!state.pendingConfirmation) return state;
      const prevSnapshot = takeSnapshot(state);
      const updatedFacts: CaseFacts = JSON.parse(JSON.stringify(state.facts));

      for (const key of state.pendingConfirmation.factKeys) {
        if (updatedFacts[key].status === "unconfirmed") {
          updatedFacts[key].status = "confirmed";
        }
      }

      const plan = planNextQuestion(updatedFacts, state.assistance);
      return {
        ...state,
        facts: updatedFacts,
        assistance: state.assistance,
        pendingConfirmation: null,
        view: plan.nextStep === "complete" ? "guidance" : "conversation",
        step: plan.nextStep,
        currentPromptHindi: plan.promptHindi,
        currentPromptKey: plan.promptKey,
        statusFeedbackHindi: "जानकारी की पुष्टि हो गई है।",
        clarificationNeeded: false,
        guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
        history: [...state.history, prevSnapshot],
      };
    }

    case "REJECT_PENDING": {
      if (!state.pendingConfirmation) return state;
      const prevSnapshot = takeSnapshot(state);
      const updatedFacts: CaseFacts = JSON.parse(JSON.stringify(state.facts));

      for (const key of state.pendingConfirmation.factKeys) {
        if (updatedFacts[key].status === "unconfirmed") {
          if (key === "beneficiaryRole") {
            updatedFacts[key].value = "self";
          } else {
            updatedFacts[key].value = null;
          }
          updatedFacts[key].status = "missing";
        }
      }

      const plan = planNextQuestion(updatedFacts, state.assistance);
      return {
        ...state,
        facts: updatedFacts,
        assistance: state.assistance,
        pendingConfirmation: null,
        step: state.pendingConfirmation.rejectionTargetStep,
        currentPromptHindi: plan.promptHindi,
        currentPromptKey: plan.promptKey,
        statusFeedbackHindi: "ठीक है, कृपया सही जानकारी बताएं।",
        clarificationNeeded: true,
        history: [...state.history, prevSnapshot],
      };
    }

    case "SUBMIT_INPUT": {
      const transcript = action.transcript.trim();
      if (!transcript) {
        return {
          ...state,
          clarificationNeeded: true,
          statusFeedbackHindi: "कृपया कुछ बोलें या लिखकर भेजें।",
        };
      }

      if (containsSensitiveIdentifier(transcript)) {
        return {
          ...state,
          statusFeedbackHindi: "कृपया आधार, बैंक खाता, OTP या PIN यहाँ न बताएं। इन्हें केवल संबंधित आधिकारिक सेवा में स्वयं दर्ज करें।",
          clarificationNeeded: true,
        };
      }

      if (state.portalAssistance.sessionStatus === "guided" && state.portalAssistance.currentStep === "enter_filter") {
        if (isRestartRequest(transcript)) return createInitialState();
        if (isStopRequest(transcript)) return rawCaseReducer(state, { type: "CANCEL_PORTAL_GUIDANCE" });
        if (isRepeatRequest(transcript)) {
          return { ...state, currentPromptHindi: PORTAL_STEP_PROMPTS.enter_filter, statusFeedbackHindi: "कृपया पोर्टल पर स्वयं काम करें। HAQ इस चरण में कोई बोली या लिखा हुआ विवरण स्वीकार नहीं करता।", clarificationNeeded: false };
        }
        if (isPreviousQuestionRequest(transcript)) {
          return { ...state, portalAssistance: { ...state.portalAssistance, currentStep: "select_filter" }, currentPromptHindi: PORTAL_STEP_PROMPTS.select_filter, statusFeedbackHindi: PORTAL_STEP_PROMPTS.select_filter, clarificationNeeded: false };
        }
        return { ...state, statusFeedbackHindi: "सुरक्षा के लिए इस चरण में HAQ बोली या लिखा हुआ विवरण स्वीकार नहीं करता। केवल सरकारी पृष्ठ पर स्वयं काम करें, या मार्गदर्शन रोकें।", clarificationNeeded: false };
      }

      if (state.portalAssistance.sessionStatus === "guided" && state.portalAssistance.currentStep) {
        const portal = state.portalAssistance;
        const step = portal.currentStep;
        if (!step) return state;
        if (isRestartRequest(transcript)) return createInitialState();
        if (isRepeatRequest(transcript)) return { ...state, currentPromptHindi: PORTAL_STEP_PROMPTS[step], statusFeedbackHindi: PORTAL_STEP_PROMPTS[step], clarificationNeeded: false };
        if (isPreviousQuestionRequest(transcript)) {
          const previous = PORTAL_STEPS[Math.max(0, PORTAL_STEPS.indexOf(step) - 1)] ?? step;
          return { ...state, portalAssistance: { ...portal, currentStep: previous }, currentPromptHindi: PORTAL_STEP_PROMPTS[previous], statusFeedbackHindi: PORTAL_STEP_PROMPTS[previous], clarificationNeeded: false };
        }
        if (/(captcha|कैप्चा)/i.test(transcript)) return rawCaseReducer(state, { type: "PORTAL_GUIDANCE_UNAVAILABLE", reason: "captcha_required" });
        if (/(लॉग.?इन|पासवर्ड|ओटीपी|otp|authentication|verification|सत्यापन)/i.test(transcript)) return rawCaseReducer(state, { type: "PORTAL_GUIDANCE_UNAVAILABLE", reason: "authentication_required" });
        if (/(पोर्टल.*(नहीं खुल|बंद)|website.*(down|unavailable)|site.*(down|not available))/i.test(transcript)) return rawCaseReducer(state, { type: "PORTAL_GUIDANCE_UNAVAILABLE", reason: "portal_unavailable" });
        const assistanceRequest = parseAssistanceSignals(transcript);
        if (assistanceRequest.preference === "helper" || /(मदद चाहिए|किसी की मदद|help me)/i.test(transcript)) {
          const provenance = { source: "user_utterance" as const, utteranceText: transcript, timestamp: Date.now() };
          return { ...state, assistance: { ...state.assistance, preference: "helper", provenance: { ...state.assistance.provenance, digitalCapability: state.assistance.provenance?.digitalCapability ?? null, trustedHelperAvailable: state.assistance.provenance?.trustedHelperAvailable ?? null, progress: state.assistance.provenance?.progress ?? null, preference: provenance } }, portalAssistance: { ...portal, sessionStatus: "cancelled", currentStep: null, cancelled: true }, currentPromptHindi: "पोर्टल मार्गदर्शन रोक दिया गया। भरोसेमंद सहायक की सहायता योजना अभी उपलब्ध है।", statusFeedbackHindi: "पोर्टल मार्गदर्शन रोक दिया गया। आपकी सहायता पसंद भरोसेमंद सहायक में बदली गई।", clarificationNeeded: false };
        }
        if (isStopRequest(transcript) || /(रहने दें|छोड़िए|बाद में|skip|later)/i.test(transcript)) return rawCaseReducer(state, { type: "CANCEL_PORTAL_GUIDANCE" });
        if (step === "review_result") {
          const reportedOutcome = parseReportedPaymentOutcome(transcript);
          if (reportedOutcome) return rawCaseReducer(state, { type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId: portal.sessionId, outcome: reportedOutcome });
        }
        if (/^(हाँ|हां|जी|haan|yes|हो गया|कर लिया|अगला|next)(?:[\s,।!]|$)/i.test(transcript)) {
          const next = PORTAL_STEPS[PORTAL_STEPS.indexOf(step) + 1];
          if (next) return rawCaseReducer(state, { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: portal.sessionId, step: next });
          return { ...state, statusFeedbackHindi: "केवल सामान्य परिणाम बताएं; कोई पहचान संख्या, OTP या पूरा पृष्ठ नहीं।", clarificationNeeded: false };
        }
        return { ...state, statusFeedbackHindi: step === "enter_filter" ? "पहचान जानकारी HAQ में न दें। आधिकारिक पृष्ठ पर स्वयं काम पूरा कर, अगला कदम बटन दबाएं।" : "यह कदम पूरा हो तो हाँ या अगला कहें। रुकने के लिए रहने दें कहें।", clarificationNeeded: true };
      }

      // 1. Navigation / Control Requests
      if (isRestartRequest(transcript)) {
        return createInitialState();
      }
      if (isStopRequest(transcript)) {
        return {
          ...state,
          statusFeedbackHindi: PROMPTS_HINDI.stopped,
          currentPromptHindi: PROMPTS_HINDI.stopped,
          clarificationNeeded: false,
        };
      }
      if (isPreviousQuestionRequest(transcript)) {
        const previous = state.history[state.history.length - 1];
        if (!previous) return createInitialState();
        return { ...previous, history: state.history.slice(0, -1) };
      }
      if (isRepeatRequest(transcript)) {
        return {
          ...state,
          lastUserTranscript: transcript,
          statusFeedbackHindi: "सवाल दोबारा बताया जा रहा है।",
          clarificationNeeded: false,
        };
      }

      const prevSnapshot = takeSnapshot(state);
      const updatedFacts: CaseFacts = JSON.parse(JSON.stringify(state.facts));
      const assistance: AssistanceState = { ...state.assistance, provenance: { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null, ...state.assistance.provenance } };
      const assistanceSignals = parseAssistanceSignals(transcript);
      const userProvenance = { source: "user_utterance" as const, utteranceText: transcript, timestamp: Date.now() };
      if (assistanceSignals.digitalCapability) { assistance.digitalCapability = assistanceSignals.digitalCapability; assistance.provenance!.digitalCapability = userProvenance; }
      if (assistanceSignals.trustedHelperAvailable) { assistance.trustedHelperAvailable = assistanceSignals.trustedHelperAvailable; assistance.provenance!.trustedHelperAvailable = userProvenance; }
      if (assistanceSignals.preference) { assistance.preference = assistanceSignals.preference; assistance.provenance!.preference = userProvenance; }

      // Preserve useful facts volunteered while HAQ is asking about another topic.
      // Never overwrite a confirmed fact here; corrections have their own path below.
      const assistanceIssueCorrection = (state.step === "assistance_capability" || state.step === "assistance_helper")
        && parsePensionComplaint(transcript).recognized
        && parsePensionComplaint(transcript).issueCategory !== updatedFacts.issueCategory.value;

      // “Gaia” is a common English ASR homophone for Gaya. Suggest only while
      // explicitly collecting a Bihar district; the fact stays unconfirmed
      // until the user says yes. Gaya is present in Bihar CEO's official
      // district gazetteer: https://ceoelection.bihar.gov.in/District_Map.html
      if (
        state.view === "conversation" &&
        state.step === "district" &&
        updatedFacts.district.status === "missing" &&
        /\bgaia\b/i.test(transcript) &&
        !parseDistrict(transcript)
      ) {
        updatedFacts.district = {
          value: { hindi: "गया", english: "Gaya" },
          status: "unconfirmed",
          provenance: userProvenance,
        };
        const promptHindi = "क्या आपने गया जिला कहा?";
        return {
          ...state,
          facts: updatedFacts,
          assistance,
          step: "confirm_batch",
          pendingConfirmation: { factKeys: ["district"], promptHindi, rejectionTargetStep: "district" },
          lastUserTranscript: transcript,
          currentPromptHindi: promptHindi,
          currentPromptKey: "confirmBatch",
          statusFeedbackHindi: "मैंने गया जिला समझा है। कृपया हाँ या नहीं कहकर पुष्टि करें।",
          clarificationNeeded: false,
          history: [...state.history, prevSnapshot],
        };
      }

      if (state.view === "conversation" && state.step !== "complaint" && state.step !== "confirm_batch" && state.portalAssistance.sessionStatus !== "guided" && !assistanceIssueCorrection) {
        const interpreted = interpretUserTurn(transcript);
        const volunteeredKeys: FactKey[] = [];
        const addCandidate = <K extends FactKey>(key: K, value: CaseFacts[K]["value"]): void => {
          const current = updatedFacts[key];
          if (current.status !== "missing") return;
          current.value = value as never;
          current.status = "unconfirmed";
          current.provenance = userProvenance;
          volunteeredKeys.push(key);
        };
        const spoken = interpreted.multiFacts;
        if (spoken.issueCategory) addCandidate("issueCategory", spoken.issueCategory);
        if (spoken.district) addCandidate("district", spoken.district);
        if (spoken.delayMonths !== undefined) addCandidate("delayMonths", spoken.delayMonths);
        const statusAnswer = parseStatusCheckAnswer(transcript);
        if (spoken.paymentStatusChecked !== undefined && statusAnswer.recognized && statusAnswer.answer !== "unknown") addCandidate("paymentStatusChecked", spoken.paymentStatusChecked);
        if (spoken.reportedPaymentOutcome !== undefined && spoken.reportedPaymentOutcome !== "unknown") addCandidate("reportedPaymentOutcome", spoken.reportedPaymentOutcome);
        if (spoken.pensionScheme !== undefined) addCandidate("pensionScheme", spoken.pensionScheme);
        if (spoken.delayMonthsUnknown && /(?:month|months|mahina|mahine|महीने|महीना|अवधि|duration)/i.test(transcript) && updatedFacts.delayMonths.status === "missing") {
          updatedFacts.delayMonths = { value: null, status: "explicitly_unknown", provenance: userProvenance };
        }
        if (spoken.actionsAttempted?.length) {
          updatedFacts.actionsAttempted = {
            value: [...new Set([...updatedFacts.actionsAttempted.value, ...spoken.actionsAttempted])],
            status: "confirmed",
            provenance: userProvenance,
          };
        }
        const activeAnswerKey: FactKey | undefined = state.step === "district" ? "district"
          : state.step === "status_check" ? "paymentStatusChecked"
            : state.step === "payment_result" ? "reportedPaymentOutcome" : undefined;
        if (activeAnswerKey && volunteeredKeys.includes(activeAnswerKey)) {
          if (activeAnswerKey === "district" || (activeAnswerKey === "paymentStatusChecked" && parseStatusCheckAnswer(transcript).recognized) || (activeAnswerKey === "reportedPaymentOutcome" && parseReportedPaymentOutcome(transcript))) {
            updatedFacts[activeAnswerKey].status = "confirmed";
            volunteeredKeys.splice(volunteeredKeys.indexOf(activeAnswerKey), 1);
          }
        }
        if (volunteeredKeys.length > 0) {
          const batch = buildBatchConfirmationPrompt([...new Set(volunteeredKeys)], updatedFacts, state.step);
          return {
            ...state,
            view: "conversation",
            step: "confirm_batch",
            facts: updatedFacts,
            assistance,
            pendingConfirmation: batch,
            lastUserTranscript: transcript,
            currentPromptHindi: batch.promptHindi,
            currentPromptKey: "confirmBatch",
            statusFeedbackHindi: "आपकी नई जानकारी को बाकी जरूरी बातों के साथ पुष्टि के लिए जोड़ा है।",
            clarificationNeeded: false,
            history: [...state.history, prevSnapshot],
          };
        }
      }

      if (state.step === "assistance_capability" || state.step === "assistance_helper") {
        const correctedComplaint = parsePensionComplaint(transcript);
        const correction = parseCorrection(transcript);
        let factsChanged = false;
        if (correctedComplaint.recognized && correctedComplaint.issueCategory !== updatedFacts.issueCategory.value) {
          updatedFacts.issueCategory = { value: correctedComplaint.issueCategory, status: "confirmed", provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() }, previousValues: updatedFacts.issueCategory.value ? [updatedFacts.issueCategory.value] : [] };
          factsChanged = true;
        }
        if (correction.correctionType === "district" && correction.newDistrict) {
          updatedFacts.district = { value: correction.newDistrict, status: "confirmed", provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() }, previousValues: updatedFacts.district.value ? [updatedFacts.district.value] : [] };
          factsChanged = true;
        }
        if (correction.correctionType === "delay_duration" && correction.newDelayMonths !== undefined) {
          updatedFacts.delayMonths = { value: correction.newDelayMonths, status: "confirmed", provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() }, previousValues: updatedFacts.delayMonths.value ? [updatedFacts.delayMonths.value] : [] };
          factsChanged = true;
        }
        if (factsChanged) {
          const plan = planNextQuestion(updatedFacts, assistance);
          return { ...state, facts: updatedFacts, assistance, view: plan.nextStep === "complete" ? "guidance" : "conversation", step: plan.nextStep, guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: "आपकी सुधारी हुई जानकारी के आधार पर अगला कदम फिर से तय किया गया।", clarificationNeeded: false, history: [...state.history, prevSnapshot] };
        }
      }

      if (state.step === "assistance_capability") {
        const skip = /(रहने दें|छोड़िए|बाद में|skip|later|cancel assistance)/i.test(transcript);
        const answer = parseContextualAssistanceAnswer(transcript) ?? assistanceSignals.digitalCapability ?? (assistanceSignals.trustedHelperAvailable === "yes" ? "yes" : assistanceSignals.preference === "official" ? "no" : null);
        if (skip) { assistance.preference = "declined"; assistance.provenance!.preference = userProvenance; }
        else if (!answer) return { ...state, lastUserTranscript: transcript, statusFeedbackHindi: "कृपया हाँ, नहीं, पता नहीं, या रहने दें कहें।", clarificationNeeded: true };
        else {
          if (assistanceSignals.digitalCapability) {
            assistance.digitalCapability = assistanceSignals.digitalCapability;
            assistance.provenance!.digitalCapability = userProvenance;
          } else if (answer) {
            assistance.digitalCapability = answer;
            assistance.provenance!.digitalCapability = userProvenance;
          }
          if (assistanceSignals.trustedHelperAvailable) {
            assistance.trustedHelperAvailable = assistanceSignals.trustedHelperAvailable;
            assistance.provenance!.trustedHelperAvailable = userProvenance;
          } else if (answer === "unsure") {
            assistance.trustedHelperAvailable = "unsure";
            assistance.provenance!.trustedHelperAvailable = userProvenance;
          }

          if (assistanceSignals.preference) {
            assistance.preference = assistanceSignals.preference;
            assistance.provenance!.preference = userProvenance;
          } else if (assistance.trustedHelperAvailable === "yes") {
            assistance.preference = "helper";
            assistance.provenance!.preference = userProvenance;
          } else if (answer === "yes") {
            assistance.preference = "self";
            assistance.provenance!.preference = userProvenance;
          } else {
            // When the user is unable or unsure, recommend the listed official route without
            // claiming that no helper exists or that the user explicitly chose it.
            assistance.preference = "official";
            assistance.provenance!.preference = { source: "default", utteranceText: "अनिश्चितता पर सुरक्षित आधिकारिक रास्ता सुझाया", timestamp: Date.now() };
          }
        }
        const plan = planNextQuestion(updatedFacts, assistance);
        const selectedRoute = assistance.preference === "helper" ? "किसी पास के व्यक्ति की मदद से वेबसाइट मार्गदर्शन चुना गया।" : assistance.preference === "self" ? "वेबसाइट मार्गदर्शन चुना गया।" : assistance.preference === "official" ? "सरकारी या ऑफलाइन सहायता का रास्ता सुझाया गया।" : "ठीक है, सहायता आकलन छोड़ दिया गया।";
        return { ...state, assistance, view: plan.nextStep === "complete" ? "guidance" : "conversation", step: plan.nextStep, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: skip ? "ठीक है, सहायता आकलन छोड़ दिया गया।" : selectedRoute, clarificationNeeded: false, guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null, history: [...state.history, prevSnapshot] };
      }

      if (state.step === "assistance_helper") {
        const answer = parseContextualAssistanceAnswer(transcript) ?? assistanceSignals.trustedHelperAvailable ?? null;
        if (!answer) return { ...state, assistance, lastUserTranscript: transcript, statusFeedbackHindi: "कृपया हाँ, नहीं, या पता नहीं कहें।", clarificationNeeded: true };
        assistance.trustedHelperAvailable = answer;
        assistance.provenance!.trustedHelperAvailable = userProvenance;
        if (answer === "no" && (assistance.preference === null || assistance.preference === "helper")) { assistance.preference = "official"; assistance.provenance!.preference = userProvenance; }
        if (answer === "yes" && assistance.preference === null) { assistance.preference = "helper"; assistance.provenance!.preference = userProvenance; }
        const plan = planNextQuestion(updatedFacts, assistance);
        return { ...state, assistance, view: plan.nextStep === "complete" ? "guidance" : "conversation", step: plan.nextStep, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: "आपकी सहायता की जानकारी दर्ज हो गई।", clarificationNeeded: false, guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null, history: [...state.history, prevSnapshot] };
      }

      if (state.view !== "welcome" && /(?:नहीं|गलत|दरअसल|मेरा मतलब|actually|correction|सुधार)/i.test(transcript)) {
        const correctedIssue = parsePensionComplaint(transcript);
        if (correctedIssue.recognized && correctedIssue.issueCategory !== updatedFacts.issueCategory.value) {
          updatedFacts.issueCategory = {
            value: correctedIssue.issueCategory,
            status: "confirmed",
            provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() },
            previousValues: updatedFacts.issueCategory.value ? [updatedFacts.issueCategory.value] : [],
          };
          const plan = planNextQuestion(updatedFacts, assistance);
          return {
            ...state,
            facts: updatedFacts,
            assistance,
            view: plan.nextStep === "complete" ? "guidance" : "conversation",
            step: plan.nextStep,
            lastUserTranscript: transcript,
            currentPromptHindi: plan.promptHindi,
            currentPromptKey: plan.promptKey,
            statusFeedbackHindi: "समस्या का प्रकार सुधारा गया है; अगला कदम फिर से तय किया गया।",
            clarificationNeeded: false,
            guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
            history: [...state.history, prevSnapshot],
          };
        }
      }

      // 2. Pending Confirmation Step
      if (state.step === "confirm_batch" && state.pendingConfirmation) {
        const confirmation = parseConfirmationOrCorrection(transcript);
        if (confirmation.action === "confirm") {
          for (const key of state.pendingConfirmation.factKeys) {
            if (updatedFacts[key].status === "unconfirmed") {
              updatedFacts[key].status = "confirmed";
            }
          }
          const plan = planNextQuestion(updatedFacts, assistance);
          return {
            ...state,
            facts: updatedFacts,
            assistance,
            pendingConfirmation: null,
            view: plan.nextStep === "complete" ? "guidance" : "conversation",
            step: plan.nextStep,
            lastUserTranscript: transcript,
            currentPromptHindi: plan.promptHindi,
            currentPromptKey: plan.promptKey,
            statusFeedbackHindi: "जानकारी की पुष्टि हो गई है।",
            clarificationNeeded: false,
            guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
            history: [...state.history, prevSnapshot],
          };
        }

        if (confirmation.action === "reject") {
          for (const key of state.pendingConfirmation.factKeys) {
            if (updatedFacts[key].status === "unconfirmed") {
              if (key === "beneficiaryRole") {
                updatedFacts[key].value = "self";
              } else {
                updatedFacts[key].value = null;
              }
              updatedFacts[key].status = "missing";
            }
          }
          const plan = planNextQuestion(updatedFacts, assistance);
          return {
            ...state,
            facts: updatedFacts,
            assistance,
            pendingConfirmation: null,
            step: state.pendingConfirmation.rejectionTargetStep,
            lastUserTranscript: transcript,
            currentPromptHindi: plan.promptHindi,
            currentPromptKey: plan.promptKey,
            statusFeedbackHindi: "ठीक है, कृपया सही जानकारी बताएं।",
            clarificationNeeded: true,
            history: [...state.history, prevSnapshot],
          };
        }

        if (confirmation.action === "correction") {
          // In-line correction during confirmation
          const corr = parseCorrection(transcript);
          if (corr.isCorrection && corr.newDelayMonths !== undefined) {
            updatedFacts.delayMonths = {
              value: corr.newDelayMonths,
              status: "confirmed",
              provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() },
              previousValues: updatedFacts.delayMonths.value ? [updatedFacts.delayMonths.value] : [],
            };
          }
          if (corr.isCorrection && corr.newDistrict) {
            updatedFacts.district = {
              value: corr.newDistrict,
              status: "confirmed",
              provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() },
              previousValues: updatedFacts.district.value ? [updatedFacts.district.value] : [],
            };
          }
          if (corr.isCorrection && corr.newPaymentStatus) {
            updatedFacts.paymentStatusChecked = { value: corr.newPaymentStatus, status: corr.newPaymentStatus === "unknown" ? "explicitly_unknown" : "confirmed", provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() }, previousValues: updatedFacts.paymentStatusChecked.value ? [updatedFacts.paymentStatusChecked.value] : [] };
          }
          const remainingKeys = state.pendingConfirmation.factKeys.filter((key) => updatedFacts[key].status === "unconfirmed");
          if (remainingKeys.length > 0) {
            const remaining = buildBatchConfirmationPrompt(remainingKeys, updatedFacts, state.pendingConfirmation.rejectionTargetStep);
            return { ...state, facts: updatedFacts, assistance, pendingConfirmation: remaining, step: "confirm_batch", currentPromptHindi: remaining.promptHindi, currentPromptKey: "confirmBatch", lastUserTranscript: transcript, statusFeedbackHindi: "सुधार कर दिया है। बाकी नई जानकारी की पुष्टि भी कर दें।", clarificationNeeded: false, history: [...state.history, prevSnapshot] };
          }
          const plan = planNextQuestion(updatedFacts, assistance);
          return {
            ...state,
            facts: updatedFacts,
            assistance,
            pendingConfirmation: null,
            view: plan.nextStep === "complete" ? "guidance" : "conversation",
            step: plan.nextStep,
            lastUserTranscript: transcript,
            currentPromptHindi: plan.promptHindi,
            currentPromptKey: plan.promptKey,
            statusFeedbackHindi: "सुधार दर्ज कर लिया गया है।",
            clarificationNeeded: false,
            history: [...state.history, prevSnapshot],
          };
        }
      }

      // 3. General Correction Engine: check if user is correcting an established fact
      // (Only check when we are already in an active conversation, not at initial welcome step)
      if (state.view !== "welcome" && state.step !== "complaint") {
        const correction = parseCorrection(transcript);
        if (correction.isCorrection) {
          if (correction.correctionType === "district" && correction.newDistrict) {
            const prevDist = updatedFacts.district.value;
            updatedFacts.district = {
              value: correction.newDistrict,
              status: "confirmed",
              provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() },
              previousValues: prevDist ? [prevDist] : [],
            };
            const plan = planNextQuestion(updatedFacts, assistance);
            return {
              ...state,
              facts: updatedFacts,
            assistance,
              lastUserTranscript: transcript,
              currentPromptHindi: plan.promptHindi,
              currentPromptKey: plan.promptKey,
              statusFeedbackHindi: `जिला बदलकर ${correction.newDistrict.hindi} किया गया।`,
              clarificationNeeded: false,
              history: [...state.history, prevSnapshot],
            };
          }

          if (correction.correctionType === "delay_duration" && correction.newDelayMonths !== undefined) {
            const prevDur = updatedFacts.delayMonths.value;
            updatedFacts.delayMonths = {
              value: correction.newDelayMonths,
              status: "confirmed",
              provenance: { source: "user_correction", utteranceText: transcript, timestamp: Date.now() },
              previousValues: prevDur ? [prevDur] : [],
            };
            const plan = planNextQuestion(updatedFacts, assistance);
            return {
              ...state,
              facts: updatedFacts,
            assistance,
              lastUserTranscript: transcript,
              currentPromptHindi: plan.promptHindi,
              currentPromptKey: plan.promptKey,
              statusFeedbackHindi: `अवधि बदलकर ${correction.newDelayMonths} महीने की गई।`,
              clarificationNeeded: false,
              history: [...state.history, prevSnapshot],
            };
          }

          if (correction.correctionType === "general_mistake") {
            return {
              ...state,
              lastUserTranscript: transcript,
              statusFeedbackHindi: "कोई बात नहीं, कृपया अपनी सही बात बताएं।",
              clarificationNeeded: true,
            };
          }
        }
      }

      // 4. Step: Welcome / Complaint (Multi-fact extractor)
      if (state.view === "welcome" || state.step === "complaint") {
        const multi = parseMultiFacts(transcript);

        if (!multi.issueCategory && !multi.district && multi.delayMonths === undefined && multi.reportedPaymentOutcome === undefined && !multi.pensionScheme && !multi.actionsAttempted?.length) {
          return {
            ...state,
            view: "conversation",
            step: "complaint",
            lastUserTranscript: transcript,
            currentPromptHindi: state.responseLanguage === "english" ? "I couldn’t identify what happened with the pension. What is the main problem?" : PROMPTS_HINDI.clarifyComplaint,
            statusFeedbackHindi: PROMPTS_HINDI.clarifyComplaint,
            clarificationNeeded: true,
            history: [...state.history, prevSnapshot],
          };
        }

        if (multi.issueCategory) {
          updatedFacts.issueCategory = {
            value: multi.issueCategory,
            status: "confirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
        }

        if (multi.pensionScheme) {
          updatedFacts.pensionScheme = {
            value: multi.pensionScheme,
            status: "confirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
        }

        if (multi.actionsAttempted?.length) {
          updatedFacts.actionsAttempted = {
            value: [...new Set([...updatedFacts.actionsAttempted.value, ...multi.actionsAttempted])],
            status: "confirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
        }

        if (multi.beneficiaryRole) {
          updatedFacts.beneficiaryRole = {
            value: multi.beneficiaryRole,
            status: "confirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
        }

        const unconfirmedKeys: FactKey[] = [];

        if (multi.delayMonthsUnknown) {
          updatedFacts.delayMonths = {
            value: null,
            status: "explicitly_unknown",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
        } else if (multi.delayMonths !== undefined) {
          updatedFacts.delayMonths = {
            value: multi.delayMonths,
            status: "unconfirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
          unconfirmedKeys.push("delayMonths");
        }

        if (multi.district) {
          updatedFacts.district = {
            value: multi.district,
            status: "unconfirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
          unconfirmedKeys.push("district");
        }

        if (multi.paymentStatusChecked !== undefined) {
          updatedFacts.paymentStatusChecked = {
            value: multi.paymentStatusChecked,
            status: "unconfirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
          unconfirmedKeys.push("paymentStatusChecked");
        }

        if (multi.reportedPaymentOutcome) {
          updatedFacts.reportedPaymentOutcome = {
            value: multi.reportedPaymentOutcome,
            status: multi.reportedPaymentOutcome === "unknown" ? "explicitly_unknown" : "unconfirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
          if (multi.reportedPaymentOutcome !== "unknown") unconfirmedKeys.push("reportedPaymentOutcome");
        }

        // If multiple unconfirmed facts extracted, trigger batch confirmation prompt!
        if (unconfirmedKeys.length >= 2) {
          const batchConfirm = buildBatchConfirmationPrompt(
            unconfirmedKeys,
            updatedFacts,
            "district"
          );
          return {
            ...state,
            view: "conversation",
            step: "confirm_batch",
            facts: updatedFacts,
            assistance,
            pendingConfirmation: batchConfirm,
            lastUserTranscript: transcript,
            currentPromptHindi: batchConfirm.promptHindi,
            currentPromptKey: "confirmBatch",
            statusFeedbackHindi: "हमने आपकी बात से कुछ मुख्य बातें समझी हैं। कृपया पुष्टि करें।",
            clarificationNeeded: false,
            history: [...state.history, prevSnapshot],
          };
        }

        // Otherwise auto-confirm single facts and plan next question
        if (unconfirmedKeys.length === 1 && unconfirmedKeys[0]) {
          const singleKey = unconfirmedKeys[0];
          updatedFacts[singleKey].status = "confirmed";
        }

        const plan = planNextQuestion(updatedFacts, assistance);
        return {
          ...state,
          view: plan.nextStep === "complete" ? "guidance" : "conversation",
          step: plan.nextStep,
          facts: updatedFacts,
            assistance,
          lastUserTranscript: transcript,
          currentPromptHindi: plan.promptHindi,
          currentPromptKey: plan.promptKey,
          statusFeedbackHindi: "पेंशन देरी की शिकायत दर्ज की गई।",
          clarificationNeeded: false,
          guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
          history: [...state.history, prevSnapshot],
        };
      }

      // 5. Step: District
      if (state.step === "district") {
        const district = parseDistrict(transcript);
        if (!district) {
          if (isUnknownResponse(transcript) || /(?:skip|rather not|do not want to share|don't want to share|नहीं बताना|न बताना|याद नहीं|पता नहीं)/i.test(transcript)) {
            updatedFacts.district = { value: null, status: "explicitly_unknown", provenance: userProvenance };
            const plan = planNextQuestion(updatedFacts, assistance);
            return { ...state, facts: updatedFacts, assistance, view: plan.nextStep === "complete" ? "guidance" : "conversation", step: plan.nextStep, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: "ठीक है। जिला अभी नहीं पता है; इसके बिना अगला सुरक्षित कदम देखते हैं।", clarificationNeeded: false, guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null, history: [...state.history, prevSnapshot] };
          }
          return {
            ...state,
            lastUserTranscript: transcript,
            statusFeedbackHindi: PROMPTS_HINDI.clarifyDistrict,
            clarificationNeeded: true,
          };
        }

        updatedFacts.district = {
          value: district,
          status: "confirmed",
          provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
        };

        const plan = planNextQuestion(updatedFacts, assistance);
        return {
          ...state,
          view: plan.nextStep === "complete" ? "guidance" : "conversation",
          step: plan.nextStep,
          facts: updatedFacts,
            assistance,
          lastUserTranscript: transcript,
          currentPromptHindi: plan.promptHindi,
          currentPromptKey: plan.promptKey,
          statusFeedbackHindi: `जिला ${district.hindi} दर्ज किया गया।`,
          clarificationNeeded: false,
          guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
          history: [...state.history, prevSnapshot],
        };
      }

      // 6. Step: Status Check
      if (state.step === "status_check") {
        const parsedStatus = parseStatusCheckAnswer(transcript);
        if (!parsedStatus.recognized || !parsedStatus.answer) {
          return {
            ...state,
            lastUserTranscript: transcript,
            statusFeedbackHindi: PROMPTS_HINDI.clarifyStatusCheck,
            clarificationNeeded: true,
          };
        }

        if (parsedStatus.answer === "yes") {
          updatedFacts.paymentStatusChecked = {
            value: "yes",
            status: "confirmed",
            provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
          };
          const plan = planNextQuestion(updatedFacts, assistance);
          return { ...state, view: "conversation", step: plan.nextStep, facts: updatedFacts,
            assistance, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: "आपने बताया कि स्थिति देखी थी। अब पोर्टल का नतीजा बताएं, अगर याद हो।", clarificationNeeded: false, history: [...state.history, prevSnapshot] };
        }

        updatedFacts.paymentStatusChecked = {
          value: parsedStatus.answer,
          status: parsedStatus.answer === "unknown" ? "explicitly_unknown" : "confirmed",
          provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
        };

        const plan = planNextQuestion(updatedFacts, assistance);
        return {
          ...state,
          view: plan.nextStep === "complete" ? "guidance" : "conversation",
          step: plan.nextStep,
          facts: updatedFacts,
            assistance,
          lastUserTranscript: transcript,
          currentPromptHindi: plan.promptHindi,
          currentPromptKey: plan.promptKey,
          statusFeedbackHindi: "जानकारी दर्ज हो गई है। आपका अगला कदम तैयार है।",
          clarificationNeeded: false,
          guidancePath: plan.nextStep === "complete" || plan.nextStep === "assistance_capability" || plan.nextStep === "assistance_helper" ? selectGuidancePath(updatedFacts) : null,
          history: [...state.history, prevSnapshot],
        };
      }

      if (state.step === "payment_result") {
        const outcome = parseReportedPaymentOutcome(transcript);
        if (!outcome) {
          return { ...state, lastUserTranscript: transcript, statusFeedbackHindi: "कृपया बताएं: सफल, लंबित, असफल, बैंक/DBT की त्रुटि, या याद नहीं।", clarificationNeeded: true };
        }
        updatedFacts.reportedPaymentOutcome = {
          value: outcome,
          status: outcome === "unknown" ? "explicitly_unknown" : "confirmed",
          provenance: { source: "user_utterance", utteranceText: transcript, timestamp: Date.now() },
        };
        const plan = planNextQuestion(updatedFacts, assistance);
        return { ...state, view: "guidance", step: "complete", facts: updatedFacts,
            assistance, lastUserTranscript: transcript, currentPromptHindi: plan.promptHindi, currentPromptKey: plan.promptKey, statusFeedbackHindi: "आपने पोर्टल पर यह नतीजा देखने की बात बताई है। HAQ ने इसे स्वयं सत्यापित नहीं किया।", clarificationNeeded: false, guidancePath: selectGuidancePath(updatedFacts), history: [...state.history, prevSnapshot] };
      }

      return state;
    }

    default:
      return state;
  }
}
