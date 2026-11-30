"use client";

import { ELABHARTHI_PAYMENT_STATUS_URL } from "@/lib/portal/guidedPortal";
import type { CaseAction, PortalAssistanceState, PortalGuideStep, PortalFailureReason } from "@/lib/workflow/types";
import { VoiceControls, type VoiceControlsProps } from "@/components/VoiceControls";

interface Props {
  portal: PortalAssistanceState;
  onAction: (action: CaseAction) => void;
  onStopSpeech: () => void;
  onSpeak: (text: string) => void;
  voiceControls: VoiceControlsProps;
}

const stepCopy: Record<PortalGuideStep, { title: string; text: string }> = {
  select_year: { title: "1. वित्तीय वर्ष चुनें", text: "आधिकारिक पृष्ठ पर अपने भुगतान से जुड़ा वित्तीय वर्ष चुनें। यदि अवधि स्पष्ट न हो, अनुमान लगाने के बजाय रुककर आधिकारिक सहायता से पूछें।" },
  select_filter: { title: "2. फ़िल्टर का प्रकार चुनें", text: "पृष्ठ पर दिख रहे विकल्पों में से अपने मामले के लिए उपयुक्त विकल्प स्वयं चुनें। HAQ विकल्प नहीं चुनेगा।" },
  enter_filter: { title: "3. जानकारी केवल सरकारी पृष्ठ पर भरें", text: "यदि पृष्ठ पहचान संख्या मांगे, HAQ माइक्रोफ़ोन बंद रखें और संख्या केवल खुले सरकारी पृष्ठ पर स्वयं दर्ज करें। उसे HAQ के चैट या माइक्रोफ़ोन में न बोलें।" },
  review_result: { title: "4. परिणाम स्वयं देखें", text: "सरकारी पृष्ठ पर खोज स्वयं चलाएं। HAQ परिणाम-पृष्ठ नहीं पढ़ता। लौटकर चाहें तो केवल सामान्य स्थिति बताएं—किसी पहचान संख्या या पृष्ठ की प्रति नहीं।" },
};

const nextStep: Record<PortalGuideStep, PortalGuideStep | null> = { select_year: "select_filter", select_filter: "enter_filter", enter_filter: "review_result", review_result: null };
const previousStep: Record<PortalGuideStep, PortalGuideStep | null> = { select_year: null, select_filter: "select_year", enter_filter: "select_filter", review_result: "enter_filter" };

const failureChoices: Array<[PortalFailureReason, string, string]> = [
  ["portal_unavailable", "पोर्टल नहीं खुला", "Portal did not open"], ["unexpected_page", "पृष्ठ अलग दिख रहा है", "Page looks different"],
  ["authentication_required", "लॉगिन/सत्यापन मांगा", "Login or verification requested"], ["captcha_required", "CAPTCHA दिखा", "CAPTCHA appeared"], ["other", "दूसरी समस्या", "Other issue"],
];

export function PortalGuide({ portal, onAction, onStopSpeech, onSpeak, voiceControls }: Props) {
  if (!portal.eligible) return null;
  const english = voiceControls.responseLanguage === "english";
  const sessionId = portal.sessionId;
  const reportOutcome = (outcome: "paid" | "pending" | "failed" | "rejected" | "unknown") =>
    onAction({ type: "REPORT_PORTAL_PAYMENT_RESULT", sessionId, outcome });

  return <section aria-labelledby="portal-guide-title" className="space-y-3 rounded-xl border border-blue-300 bg-blue-50 p-4">
    <div>
      <h3 id="portal-guide-title" className="font-bold text-slate-950">{english ? "Guidance while you use the official payment page" : "सरकारी भुगतान पृष्ठ पर साथ-साथ मार्गदर्शन"}</h3>
      <p className="mt-1 text-sm text-slate-800">{english ? "This is optional manual guidance. HAQ will not fill the portal, read private records, or receive your ID number." : "यह वैकल्पिक मैनुअल सहायता है। HAQ पोर्टल में जानकारी नहीं भरेगा, निजी रिकॉर्ड नहीं पढ़ेगा, और कोई पहचान संख्या प्राप्त नहीं करेगा।"}</p>
    </div>

    {portal.sessionStatus === "not_started" && portal.resultAvailability === "not_reported" && <div className="flex flex-wrap gap-2">
      <a href={ELABHARTHI_PAYMENT_STATUS_URL} target="_blank" rel="noopener noreferrer" onClick={() => { onStopSpeech(); onAction({ type: "START_PORTAL_GUIDANCE" }); }} className="inline-flex min-h-[48px] items-center rounded-lg bg-blue-800 px-4 py-2 font-semibold text-white underline">{english ? "Yes, open the official page and show me the steps" : "हाँ, सरकारी पृष्ठ खोलें और कदम देखें"}</a>
      <button type="button" onClick={() => onAction({ type: "DECLINE_PORTAL_GUIDANCE" })} className="min-h-[48px] rounded-lg border border-slate-400 bg-white px-4 py-2 font-semibold">{english ? "Not now" : "अभी नहीं"}</button>
    </div>}

    {portal.sessionStatus === "guided" && portal.currentStep && <div className="space-y-3 rounded-lg bg-white p-3">
      <p className="text-xs font-semibold text-blue-900">{english ? "Manual guidance is active. Do not enter private information in HAQ." : "मैनुअल सहायता चालू है — निजी जानकारी HAQ में न दें।"}</p>
      <a href={ELABHARTHI_PAYMENT_STATUS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center rounded-lg bg-blue-800 px-4 py-2 font-semibold text-white underline">{english ? "Open the official payment page" : "आधिकारिक भुगतान पृष्ठ खोलें"}</a>
      <h4 className="font-bold">{english ? ({ select_year: "1. Choose the financial year", select_filter: "2. Choose a filter type", enter_filter: "3. Enter information only on the government page", review_result: "4. Review the result yourself" }[portal.currentStep]) : stepCopy[portal.currentStep].title}</h4>
      <p className="text-sm">{english ? ({ select_year: "On the official page, choose the financial year for your payment. If you are unsure, pause and ask the official service rather than guessing.", select_filter: "Choose the suitable option shown on the page. HAQ will not choose it for you.", enter_filter: "If the page asks for an ID, keep the HAQ microphone off and enter it yourself only on the official page. Do not say it in HAQ.", review_result: "Run the search yourself on the official page. HAQ cannot read the result. If you want, report only the general status here—no ID numbers or screenshots." }[portal.currentStep]) : stepCopy[portal.currentStep].text}</p>
      <button type="button" onClick={() => onSpeak(english ? `Step ${portal.currentStep}: ${({ select_year: "On the official page, choose the financial year for your payment. If you are unsure, pause and ask the official service rather than guessing.", select_filter: "Choose the suitable option shown on the page. HAQ will not choose it for you.", enter_filter: "If the page asks for an ID, keep the HAQ microphone off and enter it yourself only on the official page. Do not say it in HAQ.", review_result: "Run the search yourself on the official page. HAQ cannot read the result. If you want, report only the general status here—no ID numbers or screenshots." }[portal.currentStep!])}` : `${stepCopy[portal.currentStep!].title}। ${stepCopy[portal.currentStep!].text}`)} className="min-h-[44px] rounded-lg border border-blue-700 bg-white px-3 py-2 font-semibold">{english ? "Listen to this step" : "यह कदम सुनें"}</button>
      {portal.currentStep !== "enter_filter" && <div className="rounded-lg border border-slate-200 p-3"><p className="mb-2 text-sm font-semibold">{english ? "Reply by speaking or typing in this HAQ conversation:" : "इसी HAQ बातचीत में बोलकर या लिखकर जवाब दें:"}</p><VoiceControls {...voiceControls} micButtonLabel={english ? "Speak your reply" : "इस कदम का जवाब बोलें"} textPlaceholder={english ? "For example: Yes, tell me the next step" : "जैसे: हाँ, अगला कदम बताइए"} /></div>}
      {portal.currentStep === "enter_filter" && <p role="alert" className="rounded border border-amber-400 bg-amber-50 p-2 text-sm font-semibold">{english ? "If the page needs identifying information, pause HAQ first. Enter it yourself only on the official website. Never share a CAPTCHA, OTP, or login here." : "पहचान जानकारी की जरूरत हो तो पहले HAQ से रुकें। उसे केवल आधिकारिक वेबसाइट में स्वयं भरें। CAPTCHA/OTP/लॉगिन यहां साझा न करें।"}</p>}
      <div className="flex flex-wrap gap-2">
        {previousStep[portal.currentStep] && <button type="button" onClick={() => onAction({ type: "GO_BACK_PORTAL_GUIDANCE", sessionId })} className="min-h-[48px] rounded-lg border border-slate-500 bg-white px-4 py-2 font-semibold">{english ? "Previous step" : "पिछला कदम"}</button>}
        {portal.currentStep === "review_result" ? <span className="self-center text-sm text-slate-700">{english ? "Tell HAQ only the general result you saw." : "HAQ को केवल सामान्य नतीजा बताएं।"}</span> : <button type="button" onClick={() => { const step = nextStep[portal.currentStep!]; if (step) onAction({ type: "ADVANCE_PORTAL_GUIDANCE", sessionId, step }); }} className="min-h-[48px] rounded-lg border border-blue-700 bg-white px-4 py-2 font-semibold">{english ? "I completed this step — next" : "यह कदम पूरा किया — अगला कदम"}</button>}
      </div>
      {portal.currentStep === "review_result" ? <div className="space-y-2">
        <label htmlFor="portal-reported-result" className="block text-sm font-semibold">{english ? "What did you see in general? (This is your report)" : "आपको सामान्य रूप से क्या दिखा? (यह आपका बताया परिणाम होगा)"}</label>
        <select id="portal-reported-result" defaultValue="" className="min-h-[44px] w-full rounded border border-slate-400 bg-white px-3" onChange={e => { if (e.target.value) reportOutcome(e.target.value as "paid" | "pending" | "failed" | "rejected" | "unknown"); }}>
          <option value="" disabled>{english ? "Choose a result or leave blank" : "परिणाम चुनें या खाली छोड़ें"}</option><option value="paid">{english ? "Payment shown as successful" : "भुगतान सफल दिखा"}</option><option value="pending">{english ? "Payment shown as pending" : "भुगतान लंबित दिखा"}</option><option value="failed">{english ? "Payment shown as failed" : "भुगतान असफल दिखा"}</option><option value="rejected">{english ? "Payment shown as rejected" : "भुगतान अस्वीकार दिखा"}</option><option value="unknown">{english ? "Unclear or no result" : "समझ नहीं आया / परिणाम नहीं मिला"}</option>
        </select>
        <p className="text-xs">{english ? "HAQ records this only as your report. It does not verify it against government records." : "HAQ इसे केवल आपकी बताई जानकारी दर्ज करेगा, सरकारी रिकॉर्ड से सत्यापित नहीं करेगा।"}</p>
      </div> : null}
      <details className="rounded border border-slate-300 p-2"><summary className="cursor-pointer font-semibold">{english ? "Page did not open or looks different?" : "पृष्ठ नहीं खुला या अलग दिख रहा है?"}</summary><div className="mt-2 flex flex-wrap gap-2">{failureChoices.map(([reason, labelHindi, labelEnglish]) => <button key={reason} type="button" onClick={() => onAction({ type: "PORTAL_GUIDANCE_UNAVAILABLE", reason })} className="min-h-[40px] rounded border border-slate-400 px-2 py-1">{english ? labelEnglish : labelHindi}</button>)}</div></details>
      <button type="button" onClick={() => onAction({ type: "CANCEL_PORTAL_GUIDANCE" })} className="min-h-[44px] rounded-lg border border-red-700 bg-white px-3 py-2 font-semibold text-red-900">{english ? "Stop guidance and return to HAQ" : "मार्गदर्शन रोकें और HAQ पर लौटें"}</button>
    </div>}

    {(portal.sessionStatus === "cancelled" || portal.sessionStatus === "unavailable") && <div role="status" className="space-y-2 rounded-lg bg-white p-3">
      <p>{english ? (portal.sessionStatus === "cancelled" ? "Guidance is stopped. Your case details and assistance note are still here." : "HAQ stopped the portal guide. Use the official link and the manual steps in your assistance note.") : (portal.sessionStatus === "cancelled" ? "मार्गदर्शन बंद है। आपकी पेंशन जानकारी और सहायता पर्ची बनी हुई है।" : "HAQ ने यहां पोर्टल प्रक्रिया रोक दी। मौजूदा आधिकारिक लिंक, हाथ से किए जाने वाले निर्देश और सहायता पर्ची इस्तेमाल करें।")}</p>
      {portal.sessionStatus === "unavailable" && <a href={ELABHARTHI_PAYMENT_STATUS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-blue-800 underline">{english ? "Open the official payment page" : "आधिकारिक भुगतान पृष्ठ स्वयं खोलें"}</a>}
    </div>}

    {portal.resultAvailability === "user_reported" && <p role="status" className="rounded-lg bg-white p-3 text-sm">{english ? "Your reported payment result was added to the case. HAQ did not read or verify it on the government page." : "आपका बताया भुगतान परिणाम मामले में दर्ज हुआ है। HAQ ने सरकारी पृष्ठ से इसे स्वयं नहीं पढ़ा या सत्यापित नहीं किया।"}</p>}
  </section>;
}
