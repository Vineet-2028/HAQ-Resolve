"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AssistancePreference, CaseAction, CaseState, UserActionProgress } from "@/lib/workflow/types";
import { buildAssistanceSlip, planAssistance, type AssistanceMode } from "@/lib/sahayatasetu/engine";
import { resolveCase } from "@/lib/guidance/resolution";
import { OFFICIAL_SOURCES } from "@/lib/guidance/sources";
import { PortalGuide } from "@/components/PortalGuide";
import type { VoiceControlsProps } from "@/components/VoiceControls";

interface Props {
  state: CaseState;
  view?: "full" | "slip";
  autoSpeakSlip?: boolean;
  onSpeak: (text: string) => void;
  onPreferenceChange: (value: AssistancePreference | null) => void;
  onProgressChange: (value: UserActionProgress | null) => void;
  onPortalAction: (action: CaseAction) => void;
  onStopSpeech: () => void;
  portalVoiceControls: VoiceControlsProps;
}

export function SahayataSetu({ state, view = "full", autoSpeakSlip = false, onSpeak, onPreferenceChange, onProgressChange, onPortalAction, onStopSpeech, portalVoiceControls }: Props) {
  const english = state.responseLanguage === "english";
  const reviewDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const resolution = useMemo(() => resolveCase(state), [state]);
  const assistance = state.assistance;
  const mode: AssistanceMode = assistance.preference === "self" ? "self" : assistance.preference === "helper" ? "helper" : assistance.preference === "official" ? "official" : assistance.preference === "declined" ? "unselected" : assistance.digitalCapability === "yes" ? "self" : assistance.trustedHelperAvailable === "yes" ? "helper" : assistance.digitalCapability === "no" ? "official" : "unselected";
  const digital = assistance.digitalCapability === "yes" ? "yes" : assistance.digitalCapability === "no" ? "no" : "unsure";
  const hasHelper = assistance.trustedHelperAvailable === "yes" ? true : assistance.trustedHelperAvailable === "no" ? false : null;
  const plan = useMemo(() => planAssistance(resolution.pathway, mode, digital, hasHelper, assistance.preference === null), [resolution.pathway, mode, digital, hasHelper, assistance.preference]);
  const slip = useMemo(() => buildAssistanceSlip(state, resolution, plan), [state, resolution, plan]);
  const englishPlan = useMemo(() => {
    const common = ["Use only the official channel linked below. Enter personal details only on that official service.", "Ask the service which process and documents apply to your scheme.", "Keep any reference number privately. HAQ cannot check records or confirm payment."];
    const byPath = {
      check_elabharthi_status: { service: "e-Labharthi official payment status service", steps: ["Open the official payment status page.", "Choose the financial year and filter on that page yourself.", "Read the result yourself. HAQ will not see or verify it."], say: "I need help checking the payment status for my pension. Please explain which option applies." },
      already_checked_phase1_limit: { service: "e-Labharthi official payment status service", steps: common, say: "I need help understanding the next official step for my pension." },
      bank_aadhaar_dbt_seeding: { service: "Your bank’s official branch or contact channel", steps: ["Ask your bank whether it can see a pension payment or DBT issue.", "Ask about NPCI mapper seeding only if Aadhaar-based DBT applies to your scheme.", "Confirm the bank’s process and any documents directly with the bank."], say: "I was told there may be a bank or DBT issue with my pension. Please explain how to check the payment and applicable DBT status." },
      life_certificate_jeevan_pramaan: { service: "e-Labharthi life-certificate information and service provider", steps: ["Check the life-authentication option shown by e-Labharthi.", "If authentication is incomplete, ask e-Labharthi or a CSC about the available process.", "Confirm the rules for your scheme and any documents before travelling."], say: "I need help with pension life authentication. Please tell me the process and any documents for my scheme." },
      unresolved_grievance_redressal: { service: "Bihar Public Grievance Redressal", steps: ["Note the dates and the result you saw on e-Labharthi.", "Ask the official grievance service how to file a pension complaint.", "Submit it yourself and keep the receipt or reference number privately."], say: "My Bihar pension issue is still unresolved. Please tell me the correct department and how to file a complaint." },
    }[resolution.pathway];
    const title = mode === "self" ? "I will do this myself" : mode === "helper" ? "Help from someone I trust" : mode === "official" ? "Help from an official service" : "Assistance preference not chosen";
    return { title, ...byPath };
  }, [resolution.pathway, mode]);
  const localizedSlip = english ? ["HAQ SahayataSetu — Assistance note", "This is an independent guide, not a government certificate, complaint receipt, or payment receipt.", "", "Confirmed details", ...(resolution.confirmedFactsHindi.length ? ["Details were confirmed during this conversation."] : ["No details confirmed yet."]), "", "Suggested service", englishPlan.service, "", "What to say", englishPlan.say, "", "Steps", ...englishPlan.steps.map((x, i) => `${i + 1}. ${x}`), "", "Safety", ...englishPlan.steps.map((x) => `• ${x}`), "• Never share Aadhaar, OTP, PIN, password, or full bank details with HAQ.", "", "Official links", ...plan.sourceIds.map((id) => `${OFFICIAL_SOURCES[id].serviceName}: ${OFFICIAL_SOURCES[id].url}`), "", `Reviewed: ${reviewDate}`].join("\n") : slip;
  const [slipText, setSlipText] = useState("");
  const [consentedProgress, setConsentedProgress] = useState(false);
  const [message, setMessage] = useState("");
  const autoSpokenRef = useRef(false);
  useEffect(() => setSlipText(localizedSlip), [localizedSlip]);
  useEffect(() => {
    const shouldSpeak = view === "slip" && autoSpeakSlip;
    if (shouldSpeak && !autoSpokenRef.current) onSpeak(localizedSlip);
    autoSpokenRef.current = shouldSpeak;
  }, [autoSpeakSlip, localizedSlip, onSpeak, view]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(slipText || localizedSlip); setMessage(english ? "Assistance note copied." : "सहायता पर्ची कॉपी हुई।"); }
    catch { setMessage(english ? "Copy is unavailable. Select and copy the note." : "कॉपी उपलब्ध नहीं; पर्ची का पाठ चुनकर कॉपी करें।"); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([slipText || localizedSlip], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "haq-sahayata-slip.txt"; a.click(); URL.revokeObjectURL(url);
  };
  const share = async () => {
    if (!navigator.share) { setMessage(english ? "Sharing is unavailable in this browser. Copy or download the note." : "इस ब्राउज़र में शेयर सुविधा उपलब्ध नहीं है। कॉपी या डाउनलोड करें।"); return; }
    try { await navigator.share({ title: english ? "HAQ assistance note" : "HAQ सहायता पर्ची", text: slipText || localizedSlip }); setMessage(english ? "The note was handed to the app you chose to share with." : "आपके चुने हुए ऐप में साझा करने के लिए पर्ची दी गई।"); }
    catch { setMessage(english ? "Sharing was cancelled. Nothing was shared." : "शेयर रद्द हुआ; कुछ साझा नहीं किया गया।"); }
  };

  const strategies: Array<[AssistancePreference, string]> = [["self", english ? "I’ll do it online" : "खुद ऑनलाइन"], ["helper", english ? "Trusted helper" : "भरोसेमंद सहायक"], ["official", english ? "Official service help" : "सेवा/सरकारी सहायता"], ["declined", english ? "No help for now" : "अभी सहायता नहीं"]];
  const selectedPreference = assistance.preference ?? (assistance.digitalCapability === "yes" ? "self" : assistance.trustedHelperAvailable === "yes" ? "helper" : assistance.digitalCapability === "no" ? "official" : null);
  return <section aria-labelledby="sahayatasetu-title" className="space-y-4 rounded-2xl border-2 border-teal-300 bg-teal-50 p-4 sm:p-5 print:border-0 print:bg-white">
    {view === "full" && <>
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{english ? "Next step based on your conversation" : "आपकी बातचीत के आधार पर अगला कदम"}</p>
      <h2 id="sahayatasetu-title" className="text-xl font-bold text-slate-950">{english ? "Your assistance plan" : "आपकी सहायता योजना"}</h2>
      <p className="mt-1 text-sm text-slate-700">{english ? (assistance.digitalCapability === "yes" ? "You said you can do online tasks yourself." : assistance.digitalCapability === "no" ? "You said you would like help with online tasks." : assistance.digitalCapability === "unsure" ? "You are unsure about doing this online." : "You have not chosen how you want help yet.") + (assistance.trustedHelperAvailable === "yes" ? " You said a trusted helper is available." : assistance.trustedHelperAvailable === "no" ? " You said no trusted helper is available." : "") : (assistance.digitalCapability === "yes" ? "आपने बताया कि आप डिजिटल काम खुद कर सकते हैं।" : assistance.digitalCapability === "no" ? "आपने बताया कि डिजिटल काम में मदद चाहिए।" : assistance.digitalCapability === "unsure" ? "आपने बताया कि डिजिटल काम को लेकर आप निश्चित नहीं हैं।" : "सहायता की पसंद आपने अभी तय नहीं की है।") + (assistance.trustedHelperAvailable === "yes" ? " भरोसेमंद सहायक उपलब्ध है।" : assistance.trustedHelperAvailable === "no" ? " आपने बताया कि भरोसेमंद सहायक उपलब्ध नहीं है।" : "")}</p>
    </div>
    <fieldset className="space-y-2"><legend className="text-sm font-bold">{english ? "Change your assistance preference if needed" : "जरूरत हो तो अपनी सहायता पसंद बदलें"}</legend><div className="grid gap-2 sm:grid-cols-4">
      {strategies.map(([value, label]) => <button key={value} type="button" aria-pressed={selectedPreference === value} onClick={() => onPreferenceChange(value)} className="min-h-[48px] rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm font-semibold text-slate-900">{label}</button>)}
    </div></fieldset>
    {plan.mode === "helper" && <p className="rounded-lg bg-white p-3 text-sm">{english ? "Review the note first. You choose whether to share it; it contains no Aadhaar or bank numbers." : "पर्ची पहले देखें। किसी व्यक्ति को भेजने से पहले स्वयं साझा करने का बटन दबाएँ। इसमें आधार/खाता नंबर या संपर्क विवरण नहीं हैं।"}</p>}
    <div className="space-y-2 rounded-xl bg-white p-4"><h3 className="font-bold">{english ? englishPlan.service : plan.serviceHindi}</h3><ol className="list-decimal space-y-1 pl-5 text-sm">{(english ? englishPlan.steps : plan.stepsHindi).map((step, i) => <li key={i}>{step}</li>)}</ol><p className="text-sm"><strong>{english ? "What to say:" : "वहाँ क्या कहें:"}</strong> {english ? englishPlan.say : plan.sayHindi}</p>
      {plan.sourceIds.map(id => { const source = OFFICIAL_SOURCES[id]; return <p key={id} className="text-xs text-slate-700"><a className="inline-flex min-h-[44px] items-center text-teal-800 underline" href={source.url} target="_blank" rel="noreferrer">{english ? "Official source: " + source.serviceName : "आधिकारिक स्रोत: " + source.serviceNameHindi} ↗</a> <span>{english ? "HAQ does not complete the service on this link." : "HAQ इस लिंक पर प्रक्रिया पूरी नहीं करता।"}</span></p>; })}
      {(english ? ["These are suggested steps, not confirmed rules for every scheme.", "No specific centre, address, hours, fee, or availability is verified.", "Opening a link does not mean the service was completed."] : plan.limitsHindi).map((line, i) => <p key={i} className="text-xs text-slate-600">• {line}</p>)}
    </div>
    {state.portalAssistance.sessionStatus === "not_started" && <PortalGuide portal={state.portalAssistance} onAction={onPortalAction} onStopSpeech={onStopSpeech} onSpeak={onSpeak} voiceControls={portalVoiceControls} />}
    </>}
    {view === "slip" && <h3 className="text-lg font-bold text-slate-950">{english ? "HAQ assistance note" : "HAQ सहायता पर्ची"}</h3>}
    <details open={view === "slip"}><summary className="min-h-[48px] cursor-pointer py-2 text-base font-bold">{english ? "Review and edit the offline assistance note" : "ऑफलाइन सहायता पर्ची देखें और सुधारें"}</summary><label htmlFor="sahayatasetu-slip" className="text-base">{english ? "Review before copying, printing, downloading, or sharing:" : "कॉपी, प्रिंट, डाउनलोड या साझा करने से पहले पर्ची जाँचें:"}</label><textarea id="sahayatasetu-slip" value={slipText || localizedSlip} onChange={e => setSlipText(e.target.value)} rows={16} className="max-h-96 w-full overflow-auto whitespace-pre-wrap rounded-lg border border-slate-500 bg-white p-3 text-base leading-relaxed" /></details>
    <div className="flex flex-wrap gap-2">{view === "full" && <button type="button" onClick={() => onSpeak(english ? `${englishPlan.title}. ${englishPlan.service}. ${englishPlan.steps.join(" ")} ${englishPlan.say}` : `${plan.titleHindi}। ${plan.serviceHindi}। ${plan.stepsHindi.join("। ")}। ${plan.sayHindi}`)} className="min-h-[48px] rounded-lg border border-teal-700 bg-white px-4 font-semibold">{english ? "Listen to the help plan" : "सहायता योजना सुनें"}</button>}{view === "slip" && <button type="button" onClick={() => onSpeak(localizedSlip)} className="min-h-[48px] rounded-lg border border-teal-700 bg-white px-4 font-semibold">{english ? "Listen to the note" : "पर्ची सुनें"}</button>}<button type="button" onClick={() => window.print()} className="min-h-[48px] rounded-lg border border-teal-700 bg-white px-4">{english ? "Print" : "प्रिंट"}</button><button type="button" onClick={() => void copy()} className="min-h-[48px] rounded-lg border border-teal-700 bg-white px-4">{english ? "Copy" : "कॉपी"}</button><button type="button" onClick={download} className="min-h-[48px] rounded-lg bg-teal-800 px-4 font-semibold text-white">{english ? "Download" : "डाउनलोड"}</button><button type="button" onClick={() => void share()} className="min-h-[48px] rounded-lg border border-teal-700 bg-white px-4">{english ? "Share" : "मैं साझा करना चाहता/चाहती हूँ"}</button></div>
    {message && <p role="status" className="text-sm" aria-live="polite">{message}</p>}
    {view === "full" && <>
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs"><p className="font-bold">{english ? "Optional progress (what you report)" : "वैकल्पिक कार्य-स्थिति (आपकी बताई जानकारी)"}</p><label className="mt-2 flex items-start gap-2"><input type="checkbox" checked={consentedProgress} onChange={e => { setConsentedProgress(e.target.checked); if (!e.target.checked) onProgressChange(null); }} /><span>{english ? "I agree to save this status in my consent-based HAQ case." : "मैं सहमत हूँ कि यह स्थिति मेरे सहमति-आधारित HAQ मामले में सुरक्षित हो।"}</span></label>{consentedProgress && <select aria-label={english ? "Progress status" : "कार्य की स्थिति"} className="mt-2 min-h-[44px] rounded border bg-white px-2" value={assistance.progress ?? ""} onChange={e => onProgressChange((e.target.value || null) as UserActionProgress | null)}><option value="">{english ? "Choose a status" : "स्थिति चुनें"}</option><option value="not_started">{english ? "Not started" : "शुरू नहीं किया"}</option><option value="planning">{english ? "Planning" : "योजना बना रहा/रही हूँ"}</option><option value="attempted">{english ? "Tried" : "कोशिश की"}</option><option value="needs_help">{english ? "Need more help" : "आगे मदद चाहिए"}</option><option value="user_reports_resolved">{english ? "I report it is resolved" : "मैं बताता/बताती हूँ कि समस्या हल हुई"}</option></select>}<p className="mt-2">{english ? "This is not government tracking." : "यह सरकारी ट्रैकिंग नहीं है।"}</p></div>
    <p className="text-xs font-semibold text-slate-700">{english ? `This note is not a government certificate, complaint receipt, or payment receipt. Suggested preparation is not a required document list. Reviewed ${reviewDate}.` : `यह पर्ची सरकारी प्रमाणपत्र, शिकायत की प्राप्ति या भुगतान रसीद नहीं है। सुझाई तैयारी अनिवार्य दस्तावेज़ सूची नहीं है। समीक्षा तिथि ${reviewDate}।`}</p>
    </>}
    {view === "slip" && <p className="text-sm font-semibold leading-relaxed text-slate-800">{english ? "This is a personal preparation note, not a government certificate, complaint receipt, or payment receipt. Check it before sharing." : "यह आपकी तैयारी की पर्ची है, सरकारी प्रमाणपत्र, शिकायत रसीद या भुगतान रसीद नहीं। साझा करने से पहले इसे जाँचें।"}</p>}
  </section>;
}
