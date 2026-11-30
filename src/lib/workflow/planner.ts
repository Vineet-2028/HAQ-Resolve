import type { AssistanceState, CaseFacts, FactKey, GuidancePath, PendingConfirmation, WorkflowStep } from "./types";

export interface PlannerDecision {
  nextStep: WorkflowStep;
  promptHindi: string;
  promptKey: string;
  pendingConfirmation: PendingConfirmation | null;
}

export function selectGuidancePath(facts: CaseFacts): GuidancePath {
  if (facts.issueCategory.value === "bank_aadhaar_dbt_seeding" || facts.reportedPaymentOutcome.value === "paid" || facts.reportedPaymentOutcome.value === "paid_not_received" || facts.reportedPaymentOutcome.value === "dbt_rejected" || facts.reportedPaymentOutcome.value === "seeding_issue") {
    return "bank_aadhaar_dbt_seeding";
  }
  if (facts.issueCategory.value === "life_certificate_jeevan_pramaan") return "life_certificate_jeevan_pramaan";
  if (facts.issueCategory.value === "unresolved_grievance_redressal" || ["pending", "failed", "rejected", "error"].includes(facts.reportedPaymentOutcome.value ?? "")) {
    return "unresolved_grievance_redressal";
  }
  return "check_elabharthi_status";
}

export function computeMissingFacts(facts: CaseFacts): FactKey[] {
  const missing: FactKey[] = [];
  if (facts.issueCategory.status !== "confirmed") {
    missing.push("issueCategory");
  }
  if (facts.district.status !== "confirmed" && facts.district.status !== "explicitly_unknown") {
    missing.push("district");
  }
  if (
    facts.paymentStatusChecked.status !== "confirmed" &&
    facts.paymentStatusChecked.status !== "explicitly_unknown"
  ) {
    missing.push("paymentStatusChecked");
  }
  return missing;
}

export function buildBatchConfirmationPrompt(
  factKeys: FactKey[],
  facts: CaseFacts,
  rejectionTargetStep: WorkflowStep = "complaint"
): PendingConfirmation {
  const parts: string[] = [];

  if (factKeys.includes("issueCategory") && facts.issueCategory.value) {
    const issueLabels: Record<string, string> = {
      delayed_pension: "पेंशन नहीं आई या देर से आई है",
      bank_aadhaar_dbt_seeding: "बैंक या DBT से जुड़ी समस्या है",
      life_certificate_jeevan_pramaan: "जीवन प्रमाण से जुड़ी समस्या है",
      unresolved_grievance_redressal: "पहले की शिकायत का समाधान नहीं मिला",
      unknown: "पेंशन की समस्या अभी स्पष्ट नहीं है",
    };
    parts.push(issueLabels[facts.issueCategory.value] ?? "पेंशन से जुड़ी समस्या बताई गई है");
  }

  if (factKeys.includes("beneficiaryRole") && facts.beneficiaryRole.value !== "self") {
    const roleHindi =
      facts.beneficiaryRole.value === "mother"
        ? "माँ"
        : facts.beneficiaryRole.value === "father"
          ? "पिताजी"
          : facts.beneficiaryRole.value === "spouse"
            ? "पति/पत्नी"
            : "रिश्तेदार";
    parts.push(`आप अपनी ${roleHindi} की पेंशन के बारे में बता रहे हैं`);
  }

  if (factKeys.includes("district") && facts.district.value) {
    parts.push(`जिला: ${facts.district.value.hindi}`);
  }

  if (factKeys.includes("delayMonths")) {
    if (facts.delayMonths.status === "explicitly_unknown") {
      parts.push("पेंशन कितने महीने से रुकी है यह अभी याद नहीं है");
    } else if (facts.delayMonths.value) {
      parts.push(`पेंशन ${facts.delayMonths.value} महीने से नहीं आई है`);
    }
  }

  if (factKeys.includes("paymentStatusChecked")) {
    if (facts.paymentStatusChecked.value === "no") {
      parts.push("आपने अभी पेमेंट स्टेटस चेक नहीं किया है");
    } else if (facts.paymentStatusChecked.value === "yes") {
      parts.push("आपने पेमेंट स्टेटस पहले चेक किया है");
    }
  }

  if (factKeys.includes("reportedPaymentOutcome") && facts.reportedPaymentOutcome.value) {
    const labels: Record<string, string> = { paid: "भुगतान सफल दिखा", paid_not_received: "सफल दिखा पर खाते में नहीं मिला", pending: "भुगतान लंबित दिखा", failed: "भुगतान असफल दिखा", rejected: "भुगतान अस्वीकार दिखा", dbt_rejected: "DBT अस्वीकृति दिखी", seeding_issue: "सीडिंग समस्या दिखी", error: "त्रुटि दिखी", unknown: "नतीजा याद नहीं" };
    parts.push(`पोर्टल नतीजा: ${labels[facts.reportedPaymentOutcome.value] ?? "बताया गया"}`);
  }

  const promptHindi = `क्या यह जानकारी सही है: ${parts.join(", ")}? (बोलें: हाँ या नहीं)`;

  return {
    factKeys,
    promptHindi,
    rejectionTargetStep,
  };
}

const blankAssistance: AssistanceState = { digitalCapability: null, trustedHelperAvailable: null, preference: null, progress: null };

export function planNextQuestion(facts: CaseFacts, assistance: AssistanceState = blankAssistance): PlannerDecision {
  // 1. If district is missing, ask for district
  if (facts.district.status !== "confirmed" && facts.district.status !== "explicitly_unknown") {
    return {
      nextStep: "district",
      promptHindi: "आप बिहार के किस जिले में रहते हैं?",
      promptKey: "district",
      pendingConfirmation: null,
    };
  }

  const issue = facts.issueCategory.value;
  const statusPathApplies = issue === "delayed_pension" || issue === "unknown" || issue === null;

  // 2. If payment status check is missing, ask for status check
  if (statusPathApplies && (
    facts.paymentStatusChecked.status !== "confirmed" &&
    facts.paymentStatusChecked.status !== "explicitly_unknown"
  )) {
    return {
      nextStep: "status_check",
      promptHindi: "क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?",
      promptKey: "statusCheck",
      pendingConfirmation: null,
    };
  }

  if (statusPathApplies && facts.paymentStatusChecked.value === "yes" && facts.reportedPaymentOutcome.status !== "confirmed" && facts.reportedPaymentOutcome.status !== "explicitly_unknown") {
    return {
      nextStep: "payment_result",
      promptHindi: "पोर्टल पर कौन-सा नतीजा दिखा था—भुगतान सफल, लंबित, असफल, बैंक/DBT त्रुटि, या याद नहीं?",
      promptKey: "paymentResult",
      pendingConfirmation: null,
    };
  }

  // 3. All critical facts satisfied -> Guidance Card
  const path = selectGuidancePath(facts);
  const needsDigitalAction = path === "check_elabharthi_status" || path === "life_certificate_jeevan_pramaan";
  const assistanceWasVolunteered = assistance.digitalCapability !== null || assistance.trustedHelperAvailable !== null || assistance.preference !== null;
  const assistanceRelevant = assistance.preference !== "declined" && (needsDigitalAction || assistanceWasVolunteered);
  if (
    assistanceRelevant &&
    ((assistance.digitalCapability === null && assistance.preference === null && assistance.trustedHelperAvailable !== "yes") ||
      (assistance.preference === "helper" && assistance.trustedHelperAvailable !== "yes") ||
      (assistance.digitalCapability === "no" && assistance.preference === null && assistance.trustedHelperAvailable !== "yes"))
  ) {
    return {
      nextStep: "assistance_capability",
      promptHindi: "अगले कदम के लिए कौन-सा तरीका ठीक रहेगा: आप या पास का कोई व्यक्ति वेबसाइट चला सकता है, सरकारी/ऑफलाइन सहायता चाहिए, या आप निश्चित नहीं हैं और HAQ तरीका सुझाए?",
      promptKey: "assistanceCapability",
      pendingConfirmation: null,
    };
  }
  return {
    nextStep: "complete",
    promptHindi: path === "bank_aadhaar_dbt_seeding"
      ? "आपकी बताई बैंक या DBT समस्या के लिए सुरक्षित अगला कदम बैंक/आधिकारिक DBT स्थिति से पुष्टि करना है। HAQ इसका कारण स्वयं सत्यापित नहीं कर सकता।"
      : path === "life_certificate_jeevan_pramaan"
        ? "आपने जीवन प्रमाण या पेंशन सत्यापन की समस्या बताई है। बिहार ई-लाभार्थी की आधिकारिक जीवन-प्रमाण सेवा या CSC से अपने लागू पेंशन नियम की पुष्टि करें।"
        : path === "unresolved_grievance_redressal"
          ? "आपकी बताई लंबित समस्या के लिए आप बिहार लोक शिकायत पोर्टल पर समीक्षा हेतु शिकायत दे सकते हैं। नीचे पहले मसौदा जाँचें; HAQ इसे जमा नहीं करेगा।"
          : "HAQ आपके व्यक्तिगत पेंशन रिकॉर्ड नहीं देख सकता। अगला कदम आधिकारिक ई-लाभार्थी पोर्टल पर पेमेंट स्थिति देखना है।",
    promptKey: path === "check_elabharthi_status" ? "guidanceCheckPortal" : `guidance_${path}`,
    pendingConfirmation: null,
  };
}
