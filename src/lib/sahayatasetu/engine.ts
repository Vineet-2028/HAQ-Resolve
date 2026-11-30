import type { CaseSnapshot, GuidancePath } from "../workflow/types";
import type { ResolutionResult } from "../guidance/resolution";
import { OFFICIAL_SOURCES, type OfficialSourceId } from "../guidance/sources";

export type AssistanceMode = "self" | "helper" | "official" | "unselected";
export type ActionStatus = "not_started" | "planning" | "attempted" | "needs_help" | "user_reports_resolved";

export interface AssistancePlan {
  mode: AssistanceMode;
  titleHindi: string;
  serviceHindi: string;
  sourceIds: OfficialSourceId[];
  stepsHindi: string[];
  sayHindi: string;
  limitsHindi: string[];
}

const modeLabels: Record<AssistanceMode, string> = {
  self: "मैं खुद करूँगा/करूँगी",
  helper: "भरोसेमंद व्यक्ति की मदद",
  official: "सरकारी/सेवा केंद्र पर मदद",
  unselected: "सहायता का तरीका अभी नहीं चुना",
};

export function planAssistance(path: GuidancePath, mode: AssistanceMode, digital: "yes" | "no" | "unsure", hasHelper: boolean | null, allowFallback = true): AssistancePlan {
  const idByPath: Record<GuidancePath, OfficialSourceId[]> = {
    check_elabharthi_status: ["bihar_elabharthi_payment_status", "bihar_sspmis_scheme_list"],
    already_checked_phase1_limit: ["bihar_elabharthi_payment_status", "bihar_sspmis_scheme_list"],
    bank_aadhaar_dbt_seeding: ["uidai_dbt_aadhaar", "dbt_bharat_seeding"],
    life_certificate_jeevan_pramaan: ["bihar_elabharthi_life_certificate", "bihar_elabharthi_home"],
    unresolved_grievance_redressal: ["bihar_lok_shikayat"],
  };
  const sourceIds = idByPath[path];
  let serviceHindi = "आधिकारिक ई-लाभार्थी भुगतान स्थिति सेवा";
  let stepsHindi = ["आधिकारिक लिंक खोलें।", "अपनी जानकारी केवल सरकारी पृष्ठ पर स्वयं दर्ज करें।", "दिखे परिणाम को पढ़ें और जरूरत हो तो सहायता लें।"];
  let sayHindi = "मैं भुगतान स्थिति देखना चाहता/चाहती हूँ। कृपया बताइए कि आधिकारिक पृष्ठ पर कौन-सा विकल्प चुनना है।";
  if (path === "bank_aadhaar_dbt_seeding") {
    serviceHindi = "पहले संबंधित बैंक से खाते/DBT की स्थिति पूछें";
    stepsHindi = ["बैंक की आधिकारिक शाखा या अपने बैंक के आधिकारिक संपर्क से पूछें कि भुगतान/DBT में कोई समस्या दर्ज है या नहीं।", "यदि योजना में Aadhaar आधारित DBT लागू हो, तभी NPCI seeding की जाँच पूछें।", "बैंक जो प्रक्रिया और कागज़ बताए, उन्हें उसी बैंक से पुष्ट करें।"];
    sayHindi = "मेरी पेंशन के भुगतान में बैंक/DBT समस्या बताई गई है। कृपया खाते में आए भुगतान और लागू DBT स्थिति की जाँच की प्रक्रिया बताइए।";
  } else if (path === "life_certificate_jeevan_pramaan") {
    serviceHindi = "e-Labharthi द्वारा दिखाया गया जीवन प्रमाणीकरण मार्ग";
    stepsHindi = ["e-Labharthi पर लागू जीवन प्रमाणीकरण विकल्प देखें।", "पोर्टल की सूचना के अनुसार अपूर्ण जीवन प्रमाणीकरण पर CSC से सहायता ली जा सकती है।", "जाने से पहले लागू योजना, सेवा उपलब्धता और जरूरी कागज़ सेवा प्रदाता से पूछें।"];
    sayHindi = "मेरी पेंशन में जीवन प्रमाणीकरण की समस्या बताई गई है। कृपया मेरी योजना के लिए सही प्रक्रिया और आवश्यक कागज़ बताइए।";
  } else if (path === "unresolved_grievance_redressal") {
    serviceHindi = "बिहार लोक शिकायत निवारण";
    stepsHindi = ["पहले e-Labharthi का परिणाम और समस्या की तारीख नोट करें।", "लोक शिकायत की आधिकारिक वेबसाइट या सत्यापित टोल-फ्री माध्यम से प्रक्रिया पूछें।", "शिकायत स्वयं जमा करें; प्राप्ति/संदर्भ संख्या अपने पास रखें।"];
    sayHindi = "मेरी बिहार पेंशन से जुड़ी समस्या अभी हल नहीं हुई है। कृपया सही विभाग और शिकायत दर्ज करने का तरीका बताइए।";
  }
  if (allowFallback && mode === "self" && digital !== "yes") mode = hasHelper ? "helper" : "official";
  if (mode === "unselected") {
    serviceHindi = "आपके लिए सुझाया अगला आधिकारिक कदम";
    stepsHindi = ["समस्या का अगला कदम ऊपर दिया गया है।", "इसे खुद करने, किसी भरोसेमंद व्यक्ति से मदद लेने, या आधिकारिक सेवा से सहायता चुनने का निर्णय आप कर सकते हैं।", "किसी भी पहचान विवरण को HAQ में न बताएं।"];
  }
  if (mode === "official" && path === "check_elabharthi_status") {
    serviceHindi = "e-Labharthi सेवा या अधिकृत सहायता निर्देशिका";
    stepsHindi.push("HAQ किसी केंद्र का पता या निकटता सत्यापित नहीं करता; जाने से पहले आधिकारिक निर्देशिका/सेवा से पुष्टि करें।");
  }
  return { mode, titleHindi: modeLabels[mode], serviceHindi, sourceIds, stepsHindi, sayHindi, limitsHindi: ["यह उपयोगकर्ता द्वारा बताई जानकारी है; HAQ सरकारी रिकॉर्ड नहीं देखता।", "कोई विशिष्ट केंद्र, पता, समय, शुल्क या उपलब्धता यहाँ सत्यापित नहीं है।", "लिंक खोलना सेवा पूरी होने का प्रमाण नहीं है।"] };
}

export function buildAssistanceSlip(state: CaseSnapshot, resolution: ResolutionResult, plan: AssistancePlan): string {
  const facts = resolution.confirmedFactsHindi;
  const scheme = state.facts.pensionScheme.status === "confirmed" && state.facts.pensionScheme.value && state.facts.pensionScheme.value !== "unknown"
    ? state.facts.pensionScheme.value.replaceAll("_", " ") : "योजना की पुष्टि नहीं हुई";
  const sourceLines = plan.sourceIds.map((id) => `${OFFICIAL_SOURCES[id]?.serviceNameHindi}: ${OFFICIAL_SOURCES[id]?.url}`).filter(Boolean);
  const reviewDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return ["HAQ SahayataSetu — सहायता पर्ची", "यह स्वतंत्र सहायता-सारांश है; सरकारी प्रमाणपत्र, शिकायत-प्राप्ति या भुगतान रसीद नहीं।", "", "पुष्टि की गई समस्या", ...(facts.length ? facts.map((x) => `• ${x}`) : ["• समस्या का विवरण उपलब्ध नहीं"]), `पेंशन योजना: ${scheme}`, `सहायता तरीका: ${plan.titleHindi}`, `अगला कदम: ${plan.serviceHindi}`, "", "क्या कहें", plan.sayHindi, "", "कदम", ...plan.stepsHindi.map((x, i) => `${i + 1}. ${x}`), "", "तैयारी (अनिवार्य दस्तावेज़ नहीं; सेवा से पूछें)", "• समस्या/भुगतान परिणाम की तारीख और पहले किए प्रयास याद रखें।", "• पहचान संख्या, OTP, PIN या पूरा बैंक खाता HAQ/अनजान व्यक्ति को न दें।", "", "आधिकारिक स्रोत", ...sourceLines, "", "अज्ञात/सीमाएँ", ...plan.limitsHindi.map((x) => `• ${x}`), `समीक्षा: ${reviewDate}`].join("\n");
}
