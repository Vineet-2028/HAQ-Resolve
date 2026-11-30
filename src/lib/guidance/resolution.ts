import { OFFICIAL_SOURCES, type OfficialSourceEntry, type OfficialSourceId } from "./sources";
import { getConfirmedFactsHindi, getUnknownFactsHindi } from "../workflow/reducer";
import { selectGuidancePath } from "../workflow/planner";
import type { CaseSnapshot, GuidancePath, SahayataSetuNextActionRequirements } from "../workflow/types";

export interface ResolutionResult {
  pathway: GuidancePath;
  candidatePathways: GuidancePath[];
  pathwayEvidenceHindi: string[];
  requiredClarificationHindi: string[];
  problemSummaryHindi: string;
  evidenceStatementHindi: string;
  nextActionHindi: string;
  spokenGuidanceHindi: string;
  stepsHindi: string[];
  confirmedFactsHindi: string[];
  unknownFactsHindi: string[];
  sourceIds: OfficialSourceId[];
  requiredDocumentsHindi: string[];
  documentsNoteHindi: string;
  safetyWarningsHindi: string[];
  alternativesHindi: string[];
  sahayataSetu: SahayataSetuNextActionRequirements;
}

const categoryPath: Record<string, GuidancePath> = {
  delayed_pension: "check_elabharthi_status",
  bank_aadhaar_dbt_seeding: "bank_aadhaar_dbt_seeding",
  life_certificate_jeevan_pramaan: "life_certificate_jeevan_pramaan",
  unresolved_grievance_redressal: "unresolved_grievance_redressal",
};

function getCandidatePathways(facts: CaseSnapshot["facts"], selected: GuidancePath): GuidancePath[] {
  const candidates = new Set<GuidancePath>([selected]);
  const issuePath = facts.issueCategory.value ? categoryPath[facts.issueCategory.value] : undefined;
  if (issuePath) candidates.add(issuePath);
  const outcome = facts.reportedPaymentOutcome.value;
  if (["pending", "failed", "rejected", "error"].includes(outcome ?? "")) candidates.add("unresolved_grievance_redressal");
  if (["paid", "paid_not_received", "dbt_rejected", "seeding_issue"].includes(outcome ?? "")) candidates.add("bank_aadhaar_dbt_seeding");
  return [...candidates];
}

const outcomeLabels: Record<string, string> = {
  paid: "भुगतान सफल दिखा (आपके बताए अनुसार)",
  paid_not_received: "पोर्टल पर सफल दिखा, पर खाते में नहीं मिला (आपके बताए अनुसार)",
  pending: "लंबित दिखा (आपके बताए अनुसार)",
  failed: "असफल दिखा (आपके बताए अनुसार)",
  rejected: "अस्वीकार दिखा (आपके बताए अनुसार)",
  dbt_rejected: "DBT अस्वीकृति बताई गई; HAQ इसे सत्यापित नहीं कर सकता",
  seeding_issue: "आधार/DBT सीडिंग समस्या बताई गई; HAQ इसे सत्यापित नहीं कर सकता",
  error: "पोर्टल त्रुटि बताई गई (आपके बताए अनुसार)",
  unknown: "पोर्टल का नतीजा याद नहीं है",
};

function routeFor(path: GuidancePath): { service: SahayataSetuNextActionRequirements["serviceType"]; channels: SahayataSetuNextActionRequirements["officialChannels"]; sources: OfficialSourceId[] } {
  if (path === "bank_aadhaar_dbt_seeding") return { service: "bank_branch", channels: ["bank_branch", "uidai_npci_status", "rbi_cms"], sources: ["uidai_dbt_aadhaar", "dbt_bharat_seeding", "rbi_ombudsman_2026"] };
  if (path === "life_certificate_jeevan_pramaan") return { service: "csc_vasudha", channels: ["guided_self_service", "csc_vasudha"], sources: ["bihar_elabharthi_life_certificate", "bihar_elabharthi_home"] };
  if (path === "unresolved_grievance_redressal") return { service: "bihar_grievance_portal", channels: ["bihar_grievance_portal", "grievance_toll_free", "grievance_receiving_counter"], sources: ["bihar_lok_shikayat", "bihar_elabharthi_payment_status"] };
  return { service: "guided_self_service", channels: ["guided_self_service"], sources: ["bihar_elabharthi_payment_status", "bihar_sspmis_scheme_list"] };
}

export function resolveCase(state: CaseSnapshot): ResolutionResult {
  const facts = state.facts;
  const path = state.guidancePath && state.guidancePath !== "already_checked_phase1_limit"
    ? state.guidancePath
    : selectGuidancePath(facts);
  const route = routeFor(path);
  const candidatePathways = getCandidatePathways(facts, path);
  const confirmedFactsHindi = getConfirmedFactsHindi(state);
  const unknownFactsHindi = getUnknownFactsHindi(state);
  const outcome = facts.reportedPaymentOutcome.status === "confirmed" ? facts.reportedPaymentOutcome.value : null;
  const evidenceStatementHindi = outcome ? `आपने पोर्टल पर बताया: ${outcomeLabels[outcome] ?? "नतीजा बताया"}। HAQ ने पोर्टल नहीं देखा।` : "यह सलाह आपकी बताई समस्या पर आधारित है; HAQ ने सरकारी या बैंक रिकॉर्ड नहीं देखा।";
  const pathwayEvidenceHindi = [
    outcome ? `पोर्टल नतीजा उपयोगकर्ता ने बताया: ${outcomeLabels[outcome] ?? "नतीजा बताया"}।` : null,
    facts.issueCategory.status === "confirmed" && facts.issueCategory.value ? `समस्या का प्रकार उपयोगकर्ता ने बताया: ${issueLabels[facts.issueCategory.value] ?? "पेंशन समस्या"}।` : null,
  ].filter((item): item is string => Boolean(item));
  const requiredClarificationHindi = path === "bank_aadhaar_dbt_seeding" && facts.pensionScheme.status !== "confirmed"
    ? ["लागू पेंशन योजना और उसमें Aadhaar-based DBT की जरूरत बैंक/योजना सेवा से पुष्टि करें; HAQ ने यह तय नहीं किया है।"]
    : path === "life_certificate_jeevan_pramaan" && facts.pensionScheme.status !== "confirmed"
      ? ["लागू योजना की जीवन-प्रमाण प्रक्रिया सेवा प्रदाता से पुष्टि करें।"]
      : [];

  let problemSummaryHindi = "आपने पेंशन भुगतान स्थिति देखने में मदद मांगी है।";
  let nextActionHindi = "आधिकारिक ई-लाभार्थी भुगतान स्थिति पृष्ठ खोलें और वहाँ दिखे नतीजे को पढ़ें।";
  let stepsHindi = [
    "नीचे आधिकारिक ई-लाभार्थी भुगतान स्थिति पृष्ठ खोलें।",
    "वित्तीय वर्ष और पोर्टल पर दिए फ़िल्टर विकल्प चुनें; मांगी गई जानकारी केवल उसी सरकारी पृष्ठ पर स्वयं भरें।",
    "यदि नतीजा समझ न आए, उसका सामान्य शब्द बताएं—आधार, लाभार्थी ID, खाता नंबर या OTP नहीं।",
  ];
  let sourceIds = route.sources;
  let requiredDocumentsHindi: string[] = [];
  let documentsNoteHindi = "देखे गए आधिकारिक पृष्ठ पर अनिवार्य दस्तावेज़ सूची नहीं मिली। कोई दस्तावेज़ जरूरी है या नहीं, संबंधित सेवा से पूछें।";
  let safetyWarningsHindi = ["पेंशन में देरी अपने-आप बैंक, आधार या DBT की गलती साबित नहीं करती।", "HAQ में कोई पहचान संख्या, OTP, PIN या बैंक विवरण न दें।"];
  let alternativesHindi = ["यदि ऑनलाइन करना कठिन हो, अपनी पसंद के भरोसेमंद व्यक्ति से अपने सामने पृष्ठ खोलने में मदद लें।", "लागू योजना का नाम निश्चित न हो तो SSPMIS की आधिकारिक योजना सूची देखें।"];

  if (path === "bank_aadhaar_dbt_seeding") {
    problemSummaryHindi = outcome === "paid_not_received"
      ? "आपने बताया कि पोर्टल पर भुगतान सफल था, पर पैसा खाते में नहीं दिखा।"
      : "आपने बैंक/DBT/आधार सीडिंग से जुड़ी समस्या बताई है।";
    nextActionHindi = outcome === "paid_not_received"
      ? "अपने बैंक से उस बताए गए भुगतान की स्थिति पूछें; सफलता दिखना HAQ द्वारा सत्यापित नहीं है।"
      : "पहले पुष्टि करें कि आपकी लागू पेंशन योजना में Aadhaar-based DBT आवश्यक है; फिर आधिकारिक DBT स्थिति या अपने बैंक से जाँचें।";
    stepsHindi = outcome === "paid_not_received"
      ? ["अपने बैंक की आधिकारिक सेवा/शाखा से अपने खाते का लेन-देन स्वयं जाँचें।", "बैंक से भुगतान संदर्भ की जाँच माँगें; HAQ में खाता नंबर या पासबुक न भेजें।", "यदि बैंक-सेवा की शिकायत का समाधान न हो, पहले बैंक में लिखित शिकायत दें। पात्रता और समय-सीमा पूरी होने पर RBI CMS देखें."]
      : ["बिहार e-Labharthi/SSPMIS पर लागू योजना और उपलब्ध भुगतान स्थिति स्वयं देखें।", "यदि योजना/अधिकारी ने Aadhaar-based DBT बताया है, UIDAI के आधिकारिक DBT पृष्ठ से seeding स्थिति सेवा खोलें; वहाँ OTP मांगा जा सकता है—इसे केवल उसी आधिकारिक सेवा में स्वयं भरें।", "यदि बैंक seeding की पुष्टि नहीं करता, अपने बैंक से उसका mandate/consent form और जरूरी कागज़ पूछें। NPCI mapper अपडेट बैंक करता है; HAQ कोई रिकॉर्ड नहीं बदल सकता।"];
    sourceIds = outcome === "paid" || outcome === "paid_not_received"
      ? ["bihar_elabharthi_payment_status", "rbi_ombudsman_2026"]
      : ["uidai_dbt_aadhaar", "dbt_bharat_seeding", "bihar_elabharthi_payment_status", "rbi_ombudsman_2026"];
    requiredDocumentsHindi = outcome === "dbt_rejected" || outcome === "seeding_issue"
      ? ["यदि बैंक seeding की जरूरत की पुष्टि करे: बैंक का mandate/consent form; अतिरिक्त कागज़ बैंक से पूछें।"]
      : [];
    documentsNoteHindi = "हर बैंक समस्या के लिए कोई एक दस्तावेज़ सूची सत्यापित नहीं है। यदि बैंक seeding जरूरी बताए, तो बैंक से mandate/consent form और अन्य जरूरतें पूछें।";
    safetyWarningsHindi = ["केवल भुगतान देर होने से आधार/DBT को कारण न मानें।", "OTP/PIN/password किसी को न बताएं; UIDAI स्थिति के लिए Aadhaar/OTP मांगने पर भी केवल आधिकारिक UIDAI/NPCI सेवा में स्वयं दर्ज करें।", "RBI Ombudsman हर संस्था/शिकायत को नहीं लेता: पहले बैंक में शिकायत करें; 30 दिन या लागू अधिक समय के बाद ही, अथवा असंतोषजनक जवाब पर, पात्रता जाँचें।"];
    alternativesHindi = ["यदि वेबसाइट उपयोग कठिन हो, बैंक शाखा से सीधे सहायता मांगें।", "यदि बैंक पहले से शिकायत का जवाब नहीं दे रहा, RBI FAQ की पात्रता शर्तें पढ़ें।"];
  } else if (path === "life_certificate_jeevan_pramaan") {
    problemSummaryHindi = "आपने जीवन प्रमाण या पेंशन सत्यापन से जुड़ी समस्या बताई है।";
    nextActionHindi = "e-Labharthi की जीवन प्रमाण सेवा से अपनी योजना की प्रक्रिया की पुष्टि करें; पोर्टल की सूचना अधूरे जीवन प्रमाणीकरण पर नजदीकी CSC जाने को कहती है।";
    stepsHindi = ["e-Labharthi का आधिकारिक मुख्य पृष्ठ खोलें और Digital Seva Connect (Jeevan Pramaan) या Print Life Certificate चुनें।", "यदि जीवन प्रमाणीकरण बाकी है, पोर्टल की सूचना के अनुसार नजदीकी CSC से प्रक्रिया पूछें।", "केंद्र जाने से पहले लागू योजना, आवश्यक कागज़ और शुल्क (यदि कोई हो) सीधे सेवा प्रदाता से पूछें; HAQ ने कोई दस्तावेज़/शुल्क सूची सत्यापित नहीं की है।"];
    sourceIds = ["bihar_elabharthi_life_certificate", "bihar_elabharthi_home", "bihar_sspmis_scheme_list"];
    documentsNoteHindi = "देखे गए e-Labharthi जीवन प्रमाण पृष्ठ पर दस्तावेज़ सूची नहीं है। कोई सूची HAQ अनुमान से नहीं देता।";
    safetyWarningsHindi = ["केंद्रीय सरकारी पेंशन की Jeevan Pramaan प्रक्रिया हर बिहार सामाजिक सुरक्षा पेंशन पर लागू मानकर न चलें।", "केंद्र/सेवा प्रदाता को भी OTP, PIN या बैंक पासवर्ड न बताएं।"];
    alternativesHindi = ["प्रक्रिया या लागू योजना अस्पष्ट हो तो e-Labharthi helpdesk या संबंधित सरकारी सेवा से पूछें।", "आधिकारिक पृष्ठ पर Digital Seva Connect और जीवन प्रमाण प्रिंट सेवा के लिंक उपलब्ध हैं।"];
  } else if (path === "unresolved_grievance_redressal") {
    problemSummaryHindi = "आपने बताया कि भुगतान की समस्या जाँच के बाद भी बाकी है। नीचे केवल पुष्टि की गई जानकारी का शिकायत-मसौदा है।";
    nextActionHindi = "मसौदा पढ़ें और सुधारें। सहमत हों तो इसे स्वयं बिहार लोक शिकायत सेवा तक पहुँचाएँ; HAQ इसे जमा नहीं करता।";
    stepsHindi = ["नीचे मसौदे में हर बात जाँचें; जरूरत हो तो बदलें या कॉपी/प्रिंट/डाउनलोड करें।", "बिहार लोक शिकायत पोर्टल पर स्वयं जमा करें, या आधिकारिक टोल-फ्री 1800 345 6284 पर शिकायत/स्थिति के लिए संपर्क करें।", "जमा करने के बाद पावती और शिकायत संख्या स्वयं सुरक्षित रखें। अधिनियम पृष्ठ सुनवाई/निर्णय के लिए अधिकतम 60 कार्य दिवस बताता है—यह भुगतान जारी होने की गारंटी नहीं है।"];
    sourceIds = ["bihar_lok_shikayat", "bihar_elabharthi_payment_status"];
    documentsNoteHindi = "इस सेवा के सामान्य पृष्ठ पर सभी शिकायतों के लिए एक जैसी दस्तावेज़ सूची नहीं दी गई। केवल उपलब्ध, सही सहायक जानकारी स्वयं लगाएँ; संवेदनशील मूल नंबर HAQ में न जोड़ें।";
    safetyWarningsHindi = ["एक शिकायत में एक ही विभाग/लोक प्राधिकार से जुड़ा एक विषय रखें।", "मसौदा जमा नहीं हुआ है और इससे कोई सरकारी शिकायत संख्या नहीं बनी है।"];
    alternativesHindi = ["ऑनलाइन कठिन हो तो आधिकारिक अधिनियम पृष्ठ पर जिला/अनुमंडल शिकायत काउंटर और टोल-फ्री विकल्प दिए हैं।", "यदि शिकायत केवल बैंक की सेवा से जुड़ी है, पहले बैंक grievance प्रक्रिया अपनाएँ; फिर RBI Ombudsman की पात्रता जाँचें।"];
  }

  const sourceIdsTyped = sourceIds as OfficialSourceId[];
  const requirements: SahayataSetuNextActionRequirements = {
    serviceType: route.service,
    digitalRequirementsHindi: path === "bank_aadhaar_dbt_seeding"
      ? ["UIDAI/NPCI स्थिति सेवा का उपयोग केवल उपयोगकर्ता स्वयं करे; HAQ कोई OTP नहीं लेता."]
      : path === "life_certificate_jeevan_pramaan"
        ? ["e-Labharthi या Digital Seva Connect खोलने में मदद; अन्य आवश्यकता सेवा प्रदाता से पूछें."]
        : path === "unresolved_grievance_redressal"
          ? ["समीक्षित शिकायत-मसौदा और अपनी पसंद का आधिकारिक जमा माध्यम."]
          : ["e-Labharthi status page खोलने में मदद; पोर्टल पर निजी जानकारी उपयोगकर्ता स्वयं भरे."],
    officialChannels: route.channels,
    confirmedPreparationFactsHindi: confirmedFactsHindi,
    attendanceRequirement: "unknown",
    sourceIds: sourceIdsTyped,
  };

  const spokenGuidanceHindi = path === "bank_aadhaar_dbt_seeding"
    ? outcome === "paid" || outcome === "paid_not_received"
      ? "अपने बैंक की आधिकारिक सेवा से खाते का लेन-देन स्वयं जाँचें और भुगतान का संदर्भ पूछें। खाता नंबर HAQ में न भेजें। बैंक की शिकायत का हल न मिले तो पहले बैंक में लिखित शिकायत दें। उसके बाद RBI Ombudsman की पात्रता और समय-सीमा जाँचें।"
      : "पहले योजना से पुष्टि करें कि Aadhaar-based DBT जरूरी है। जरूरत हो तो UIDAI की आधिकारिक स्थिति सेवा पर स्वयं जाँचें। OTP केवल उसी सेवा में भरें, HAQ को न बताएं। सीडिंग बाकी हो तो बैंक से सहमति फॉर्म व कागज़ पूछें; NPCI mapper बैंक अपडेट करता है।"
    : path === "life_certificate_jeevan_pramaan"
      ? "ई-लाभार्थी की जीवन प्रमाण सेवा खोलें और अपनी योजना की प्रक्रिया पूछें। जीवन प्रमाणीकरण बाकी हो तो पोर्टल की सूचना के अनुसार नजदीकी CSC से पूछें। जाने से पहले जरूरी कागज़ और शुल्क सेवा प्रदाता से पूछ लें।"
      : path === "unresolved_grievance_redressal"
        ? "शिकायत का मसौदा पढ़ें और सुधारें; HAQ इसे जमा नहीं करेगा। चाहें तो बिहार लोक शिकायत पोर्टल पर स्वयं जमा करें या 1800 345 6284 पर संपर्क करें। 60 कार्य दिवस सुनवाई या निर्णय की जानकारी है, पेंशन भुगतान की गारंटी नहीं।"
        : "ई-लाभार्थी की भुगतान स्थिति खोलें। वित्तीय वर्ष और फ़िल्टर चुनकर नतीजा देखें। निजी जानकारी केवल सरकारी पोर्टल पर स्वयं भरें। नतीजा समझ न आए तो उसका सामान्य शब्द बताएं; पहचान नंबर या OTP नहीं।";

  return {
    pathway: path,
    candidatePathways,
    pathwayEvidenceHindi,
    requiredClarificationHindi,
    problemSummaryHindi,
    evidenceStatementHindi,
    nextActionHindi,
    spokenGuidanceHindi,
    stepsHindi,
    confirmedFactsHindi,
    unknownFactsHindi,
    sourceIds: sourceIdsTyped,
    requiredDocumentsHindi,
    documentsNoteHindi,
    safetyWarningsHindi,
    alternativesHindi,
    sahayataSetu: requirements,
  };
}

const issueLabels: Record<string, string> = {
  delayed_pension: "पेंशन भुगतान में देरी",
  bank_aadhaar_dbt_seeding: "बताई गई बैंक/DBT संबंधी समस्या",
  life_certificate_jeevan_pramaan: "बताई गई जीवन प्रमाण/सत्यापन समस्या",
  unresolved_grievance_redressal: "बताई गई लंबित पेंशन भुगतान समस्या",
  unknown: "पेंशन संबंधी समस्या",
};

const attemptLabels: Record<string, string> = {
  portal_checked: "आधिकारिक पोर्टल पर स्थिति देखी",
  bank_contacted: "बैंक से संपर्क किया",
  verification_attempted: "सत्यापन कराने की कोशिश की",
  grievance_filed: "शिकायत दर्ज करने की बात बताई",
  helper_consulted: "किसी भरोसेमंद व्यक्ति से मदद ली",
};

export function buildGrievanceDraft(state: CaseSnapshot): string {
  const facts = state.facts;
  const confirmed = (key: keyof typeof facts) => facts[key].status === "confirmed";
  const issue = confirmed("issueCategory") && facts.issueCategory.value
    ? issueLabels[facts.issueCategory.value]
    : "पेंशन भुगतान संबंधी समस्या";
  const lines = [
    "सेवा में,",
    "संबंधित लोक शिकायत निवारण पदाधिकारी, बिहार",
    "",
    "विषय: सामाजिक सुरक्षा पेंशन भुगतान की जाँच हेतु अनुरोध",
    "",
    "महोदय/महोदया,",
    `मैं ${issue} की जाँच का अनुरोध करता/करती हूँ।`,
  ];
  if (confirmed("district") && facts.district.value) lines.push(`जिला: ${facts.district.value.hindi}।`);
  if (confirmed("pensionScheme") && facts.pensionScheme.value) lines.push(`योजना: ${facts.pensionScheme.value.replaceAll("_", " ")} (लाभार्थी द्वारा बताई गई)।`);
  if (confirmed("delayMonths") && facts.delayMonths.value) lines.push(`मेरे बताए अनुसार भुगतान ${facts.delayMonths.value} महीने से नहीं मिला है।`);
  if (confirmed("reportedPaymentOutcome") && facts.reportedPaymentOutcome.value) lines.push(`पोर्टल नतीजा, मेरे बताए अनुसार: ${outcomeLabels[facts.reportedPaymentOutcome.value] ?? "बताया गया नतीजा"}।`);
  const attempts = confirmed("actionsAttempted") ? facts.actionsAttempted.value.map((item) => attemptLabels[item]).filter(Boolean) : [];
  if (attempts.length) lines.push(`मैंने ये कदम उठाए हैं: ${attempts.join(", ")}।`);
  lines.push("", "कृपया उपलब्ध सरकारी अभिलेखों की जाँच कर उचित कार्रवाई करें और मुझे निर्णय/अगले कदम की जानकारी दें।", "", "यह मसौदा केवल लाभार्थी द्वारा बताई जानकारी पर आधारित है। आवश्यक व्यक्तिगत विवरण और सहायक प्रमाण केवल आधिकारिक शिकायत सेवा में स्वयं दें।");
  return lines.join("\n");
}

export function buildGrievanceDraftEnglish(state: CaseSnapshot): string {
  const facts = state.facts;
  const confirmed = (key: keyof typeof facts) => facts[key].status === "confirmed";
  const issue = confirmed("issueCategory") && facts.issueCategory.value
    ? facts.issueCategory.value === "bank_aadhaar_dbt_seeding" ? "a bank or DBT-related pension issue"
      : facts.issueCategory.value === "life_certificate_jeevan_pramaan" ? "a life-certificate or pension-verification issue"
        : facts.issueCategory.value === "unresolved_grievance_redressal" ? "an unresolved pension complaint"
          : "a delayed or missing pension payment"
    : "a pension-payment issue";
  const lines = [
    "To the relevant Bihar Public Grievance Officer,",
    "",
    "Subject: Request to review a social-security pension payment issue",
    "",
    "I request a review of the following issue, based on the information I have provided:",
    `Issue: ${issue}.`,
  ];
  if (confirmed("district") && facts.district.value) lines.push(`District: ${facts.district.value.english}.`);
  if (confirmed("delayMonths") && facts.delayMonths.value) lines.push(`Reported delay: ${facts.delayMonths.value} months.`);
  if (confirmed("paymentStatusChecked") && facts.paymentStatusChecked.value) lines.push(`I report that I ${facts.paymentStatusChecked.value === "yes" ? "checked" : "have not checked"} the payment status.`);
  const outcome = facts.reportedPaymentOutcome.value;
  if (confirmed("reportedPaymentOutcome") && outcome) lines.push(`Portal result reported by me: ${outcome.replaceAll("_", " ")}.`);
  lines.push("", "Please review the available official records and tell me the decision or next step.", "", "This draft contains only information the beneficiary reported and confirmed. Review and correct it before submitting. Add personal identifiers or supporting documents only through the official grievance service yourself. HAQ does not submit this draft.");
  return lines.join("\n");
}

export function getOfficialSources(ids: OfficialSourceId[]): OfficialSourceEntry[] {
  return ids.map((id) => OFFICIAL_SOURCES[id]);
}
