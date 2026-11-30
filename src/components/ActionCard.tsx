"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Info,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { buildGrievanceDraft, buildGrievanceDraftEnglish, getOfficialSources, resolveCase } from "@/lib/guidance/resolution";
import {
  deleteSavedCase,
  saveCaseWithConsent,
} from "@/lib/persistence/caseStore";
import type { SynthesisStatus } from "@/lib/speech/synthesis";
import { getCorrectedFactsHindi, takeSnapshot } from "@/lib/workflow/reducer";
import { PENSION_PATHWAYS, type AssistancePreference, type CaseAction, type CaseState, type UserActionProgress } from "@/lib/workflow/types";
import { SahayataSetu } from "@/components/SahayataSetu";
import { PortalGuide } from "@/components/PortalGuide";
import type { VoiceControlsProps } from "@/components/VoiceControls";
import { VoiceControls } from "@/components/VoiceControls";
import { buildEnglishGuidance } from "@/lib/workflow/conversation";
import type { GuidanceDetailPanel } from "@/lib/workflow/detailCommands";

interface ActionCardProps {
  state: CaseState;
  synthesisStatus: SynthesisStatus;
  ttsFeedback: string | null;
  onHearGuidance: (text: string) => void;
  onStopSpeech: () => void;
  onRestart: () => void;
  onSaveConsentToggle?: (consent: boolean) => void;
  onToggleConsent?: (consent: boolean) => void;
  onClearSavedCase?: () => void;
  onAssistancePreferenceChange: (value: AssistancePreference | null) => void;
  onAssistanceProgressChange: (value: UserActionProgress | null) => void;
  onPortalAction: (action: CaseAction) => void;
  portalVoiceControls: VoiceControlsProps;
  detailsPanel: GuidanceDetailPanel;
  onDetailsPanelChange: (panel: GuidanceDetailPanel) => void;
}

export function ActionCard({
  state,
  synthesisStatus,
  ttsFeedback,
  onHearGuidance,
  onStopSpeech,
  onRestart,
  onSaveConsentToggle,
  onAssistancePreferenceChange,
  onAssistanceProgressChange,
  onPortalAction,
  portalVoiceControls,
  detailsPanel,
  onDetailsPanelChange,
}: ActionCardProps) {
  const [saveStatusMsg, setSaveStatusMsg] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState<boolean>(state.savedConsentGiven);

  const resolution = resolveCase(takeSnapshot(state));
  const sources = getOfficialSources(resolution.sourceIds);
  const confirmedFacts = resolution.confirmedFactsHindi;
  const unknownFacts = resolution.unknownFactsHindi;
  const correctedFacts = getCorrectedFactsHindi(state);
  const isSpeaking = synthesisStatus === "speaking";

  const english = state.responseLanguage === "english";
  const englishGuidance = english ? buildEnglishGuidance(state) : null;
  const guidanceText = englishGuidance
    ? `${englishGuidance.summary} ${englishGuidance.steps[0]} HAQ cannot check your personal pension status.`
    : resolution.spokenGuidanceHindi;
  const recommendedAction = englishGuidance?.steps[0] ?? resolution.stepsHindi[0] ?? resolution.problemSummaryHindi;
  const problemSummary = englishGuidance?.summary ?? resolution.problemSummaryHindi;
  const visibleConfirmedFacts = englishGuidance?.facts ?? confirmedFacts;
  const visibleUnknownFacts = englishGuidance?.unknown ?? unknownFacts;
  const visibleSteps = englishGuidance?.steps ?? resolution.stepsHindi;
  const visibleSafetyWarnings = englishGuidance?.limitations ?? resolution.safetyWarningsHindi;
  const setPanel = onDetailsPanelChange;
  const closeDetails = () => {
    if (state.portalAssistance.sessionStatus === "guided") {
      onPortalAction({ type: "CANCEL_PORTAL_GUIDANCE" });
    }
    setPanel(null);
  };
  const detailsTitle = detailsPanel === "full" ? (english ? "Full case information" : "पूरी जानकारी")
    : detailsPanel === "complaint" ? (english ? "Complaint draft" : "शिकायत पत्र")
      : detailsPanel === "support" ? (english ? "Documents and official help" : "दस्तावेज़ और सरकारी सहायता")
        : detailsPanel === "slip" ? (english ? "Assistance note" : "सहायता पर्ची") : "";
  const [grievanceDraft, setGrievanceDraft] = useState(() => state.responseLanguage === "english" ? buildGrievanceDraftEnglish(takeSnapshot(state)) : buildGrievanceDraft(takeSnapshot(state)));
  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(grievanceDraft);
      setSaveStatusMsg(english ? "Draft copied. Review it before submitting through the official service." : "मसौदा कॉपी हो गया। इसे जमा करने से पहले आधिकारिक सेवा में स्वयं जाँचें।");
    } catch {
      setSaveStatusMsg(english ? "Copy is unavailable. Select and copy the draft." : "कॉपी उपलब्ध नहीं हुई। मसौदा चुनकर कॉपी करें।");
    }
  };
  const handleDownloadDraft = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([grievanceDraft], { type: "text/plain;charset=utf-8" }));
    link.download = "pension-grievance-draft.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleSaveConsent = () => {
    onSaveConsentToggle?.(true);
    const snap = takeSnapshot({ ...state, savedConsentGiven: true });
    const ok = saveCaseWithConsent(snap);
    if (ok) {
      setIsSaved(true);
      setSaveStatusMsg(english ? "With your consent, this case is saved in this browser." : "यह मामला आपकी सहमति से इस ब्राउज़र में सुरक्षित कर लिया गया है।");
    }
  };

  const handleDeleteSaved = () => {
    deleteSavedCase();
    setIsSaved(false);
    onSaveConsentToggle?.(false);
    setSaveStatusMsg(english ? "Saved information was deleted." : "सुरक्षित जानकारी हटा दी गई है।");
  };

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
            हक़
          </span>
            <span className="text-lg font-bold text-slate-900">{english ? "Your next step" : "आपका अगला कदम"}</span>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{english ? "Start a new case" : "नया मामला शुरू करें"}</span>
        </button>
      </header>

      <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            {english ? "Problem summary" : "समस्या का सारांश"}
          </p>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {problemSummary}
          </h1>
        </div>

        <section aria-labelledby="simple-result-heading" className="space-y-4 rounded-xl border-2 border-teal-700 bg-teal-50/70 p-5 sm:p-6">
          <div>
            <h2 id="simple-result-heading" className="text-lg font-bold text-teal-950">{english ? "Your next step" : "आपका अगला सही कदम"}</h2>
            <p className="mt-2 text-lg leading-relaxed text-slate-950">{recommendedAction}</p>
          </div>
          <p role="status" className="rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-800">{english ? "This is based on what you told HAQ. It has not checked your government or bank record, so your personal payment result is not verified here." : resolution.evidenceStatementHindi}</p>
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">{english ? "Never share an Aadhaar number, OTP, PIN, password, or full bank details in HAQ. Enter private details only on the official service yourself." : "HAQ ने सरकारी भुगतान नहीं देखा है। आधार नंबर, OTP, PIN या पूरा बैंक खाता यहाँ न बताएं। निजी जानकारी केवल सरकारी सेवा में स्वयं भरें।"}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setPanel(resolution.pathway === "check_elabharthi_status" ? "support" : "full")} className="inline-flex min-h-[56px] items-center justify-center rounded-xl bg-teal-800 px-5 py-3 text-base font-bold text-white hover:bg-teal-900">
              {english ? (resolution.pathway === "check_elabharthi_status" ? "Get help with the official page" : "See the next steps") : (resolution.pathway === "check_elabharthi_status" ? "सरकारी पृष्ठ पर मदद लें" : "अगले कदम देखें")}
            </button>
            <button type="button" onClick={() => setPanel("menu")} aria-expanded={detailsPanel === "menu"} className="inline-flex min-h-[56px] items-center justify-center rounded-xl border-2 border-teal-800 bg-white px-5 py-3 text-base font-bold text-teal-950 hover:bg-teal-100">{english ? "I want more help" : "और सहायता चाहिए"}</button>
          </div>
          {!isSpeaking ? (
            <button type="button" onClick={() => onHearGuidance(guidanceText)} className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-500 bg-white px-4 py-3 text-base font-bold text-slate-900 hover:bg-slate-100">
              <Volume2 className="h-5 w-5" aria-hidden="true" /><span>{english ? "Hear this guidance" : "यह सलाह सुनें"}</span>
            </button>
          ) : (
            <button type="button" onClick={onStopSpeech} className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-sky-700 bg-sky-50 px-4 py-3 text-base font-bold text-sky-950">
              <VolumeX className="h-5 w-5" aria-hidden="true" /><span>{english ? "Stop speaking" : "आवाज़ रोकें"}</span>
            </button>
          )}
          {ttsFeedback && <p role="status" className="text-sm text-amber-900">{ttsFeedback}</p>}
        </section>

        <section aria-label={english ? "Ask for help by voice or text" : "बोलकर या लिखकर सहायता मांगें"} className="space-y-3 rounded-xl border border-slate-300 bg-white p-4">
          <p className="text-base font-bold text-slate-900">{english ? "You can ask HAQ for more details" : "HAQ से बोलकर और जानकारी मांगें"}</p>
          <p className="text-sm leading-relaxed text-slate-700">{english ? "For example: more help, full details, complaint draft, official sources, assistance note, go back." : "उदाहरण: “और मदद करो”, “पूरी जानकारी”, “शिकायत पत्र”, “सरकारी स्रोत”, “सहायता पर्ची” या “वापस जाओ” कहें।"}</p>
          {state.portalAssistance.sessionStatus === "guided" && state.portalAssistance.currentStep === "enter_filter" ? (
            <p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-base font-semibold leading-relaxed text-amber-950">{english ? "HAQ’s microphone is paused for this step. Enter any identifying information only on the official website." : "इस कदम के दौरान HAQ का माइक बंद है। पहचान जानकारी केवल आधिकारिक वेबसाइट पर स्वयं भरें।"}</p>
          ) : (
            <VoiceControls {...portalVoiceControls} inputId="haq-guidance-input" micButtonLabel={english ? "Speak to ask for help" : "मदद मांगने के लिए बोलें"} textPlaceholder={english ? "For example: show official sources" : "जैसे: सरकारी स्रोत दिखाएं"} showQuickHints />
          )}
        </section>

        {detailsPanel === "menu" && <section aria-labelledby="more-help-heading" className="space-y-3 rounded-xl border-2 border-teal-700 bg-white p-4" role="region">
          <h2 id="more-help-heading" className="text-lg font-bold text-slate-950">{english ? "What would you like help with?" : "आपको किस बात में मदद चाहिए?"}</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <button type="button" onClick={() => setPanel("full")} className="min-h-[56px] rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-bold text-slate-900">{english ? "Full information" : "पूरी जानकारी"}</button>
            <button type="button" onClick={() => setPanel("complaint")} className="min-h-[56px] rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-bold text-slate-900">{english ? "Complaint draft" : "शिकायत पत्र"}</button>
            <button type="button" onClick={() => setPanel("support")} className="min-h-[56px] rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-bold text-slate-900">{english ? "Documents and official help" : "दस्तावेज़ और सरकारी सहायता"}</button>
          </div>
        </section>}

        {detailsPanel && detailsPanel !== "menu" && <section aria-labelledby="detail-panel-heading" className="space-y-4 rounded-xl border-2 border-slate-300 bg-slate-50 p-4 sm:p-5" role="region">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3">
            <h2 id="detail-panel-heading" className="text-lg font-bold text-slate-950">{detailsTitle}</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onHearGuidance(guidanceText)} className="min-h-[48px] rounded-lg border border-teal-800 bg-white px-4 py-2 font-bold text-teal-950">{english ? "Repeat" : "दोबारा सुनें"}</button>
              <button type="button" onClick={closeDetails} className="min-h-[48px] rounded-lg border border-slate-500 bg-white px-4 py-2 font-bold text-slate-950">{english ? "Back to the simple result" : "सरल जानकारी पर वापस जाएं"}</button>
            </div>
          </div>

          {detailsPanel === "full" && <div className="space-y-4">
            {correctedFacts.length > 0 && <div className="rounded-xl border border-sky-300 bg-sky-50 p-4 text-sm text-sky-950"><p className="font-bold">{english ? "Corrections made during the conversation" : "बातचीत में किए गए सुधार"}</p><ul className="mt-2 list-disc space-y-1 pl-5">{correctedFacts.map((fact) => <li key={fact}>{fact}</li>)}</ul></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <section aria-labelledby="confirmed-facts-heading" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4"><h3 id="confirmed-facts-heading" className="flex items-center gap-2 font-bold text-emerald-950"><CheckCircle2 className="h-5 w-5" aria-hidden="true" />{english ? "Information you confirmed or told us" : "आपकी बताई या पुष्टि की जानकारी"}</h3><ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-900">{visibleConfirmedFacts.map((fact) => <li key={fact}>{fact}</li>)}</ul></section>
              <section aria-labelledby="unknown-facts-heading" className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h3 id="unknown-facts-heading" className="flex items-center gap-2 font-bold text-amber-950"><HelpCircle className="h-5 w-5" aria-hidden="true" />{english ? "What is still unknown" : "जो जानकारी अभी अज्ञात है"}</h3><ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-900">{visibleUnknownFacts.map((item) => <li key={item}>{item}</li>)}</ul></section>
            </div>
            {resolution.pathwayEvidenceHindi.length > 0 && <p className="rounded-lg bg-white p-3 text-sm leading-relaxed">{english ? "Why this path was suggested: It matches the issue details you confirmed." : `इस रास्ते का आधार: ${resolution.pathwayEvidenceHindi.join(" ")}`}</p>}
            {resolution.candidatePathways.length > 1 && <p className="rounded-lg bg-white p-3 text-sm leading-relaxed">{english ? "Other possible routes" : "दूसरे संभावित रास्ते"}: {resolution.candidatePathways.filter((candidate) => candidate !== resolution.pathway).map((candidate) => english ? PENSION_PATHWAYS[candidate].nameEnglish : PENSION_PATHWAYS[candidate].nameHindi).join(", ")}{english ? ". These are possibilities, not confirmed causes." : "। ये संभावनाएं हैं, पुष्टि किए गए कारण नहीं।"}</p>}
            {resolution.requiredClarificationHindi.map((item) => <p key={item} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed">{english ? "Please confirm: This detail is not confirmed yet." : `कृपया पुष्टि करें: ${item}`}</p>)}
            <ol className="list-decimal space-y-3 rounded-lg bg-white p-4 pl-10 text-base leading-relaxed text-slate-900">{visibleSteps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
            <div className="rounded-lg border border-slate-300 bg-white p-4 text-base leading-relaxed"><h3 className="font-bold">{english ? "Documents" : "दस्तावेज़"}</h3>{resolution.requiredDocumentsHindi.length > 0 && <ul className="mt-2 list-disc space-y-2 pl-5">{resolution.requiredDocumentsHindi.map((doc) => <li key={doc}>{english ? "Ask the official service whether this applies; documents can vary by scheme." : `सेवा से पूछें कि यह लागू है या नहीं: ${doc}`}</li>)}</ul>}<p className="mt-2">{english ? "Ask the official service which documents, if any, apply to your scheme." : resolution.documentsNoteHindi}</p></div>
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-base leading-relaxed text-amber-950"><h3 className="font-bold">{english ? "Please keep in mind" : "ध्यान रखें"}</h3><ul className="mt-2 list-disc space-y-2 pl-5">{visibleSafetyWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div>
          </div>}

          {detailsPanel === "complaint" && (resolution.pathway === "unresolved_grievance_redressal" ? <section aria-labelledby="grievance-draft-heading" className="space-y-3 rounded-xl border-2 border-indigo-300 bg-indigo-50 p-4"><h3 id="grievance-draft-heading" className="text-lg font-bold text-indigo-950">{english ? "Complaint draft — not submitted" : "शिकायत का मसौदा — अभी जमा नहीं हुआ"}</h3><label htmlFor="grievance-draft" className="text-base text-slate-800">{english ? "Review and edit before submitting:" : "जमा करने से पहले इसे पढ़ें और सुधारें:"}</label><textarea id="grievance-draft" value={grievanceDraft} onChange={(event) => setGrievanceDraft(event.target.value)} rows={12} className="w-full rounded-lg border border-slate-500 bg-white p-3 text-base leading-relaxed text-slate-950" /><div className="flex flex-wrap gap-2"><button type="button" onClick={() => window.print()} className="min-h-[48px] rounded-lg border border-indigo-700 bg-white px-4 py-2 font-bold">{english ? "Print" : "प्रिंट करें"}</button><button type="button" onClick={() => void handleCopyDraft()} className="min-h-[48px] rounded-lg border border-indigo-700 bg-white px-4 py-2 font-bold">{english ? "Copy" : "कॉपी करें"}</button><button type="button" onClick={handleDownloadDraft} className="min-h-[48px] rounded-lg bg-indigo-800 px-4 py-2 font-bold text-white">{english ? "Download" : "डाउनलोड करें"}</button></div><p className="text-sm leading-relaxed text-slate-700">{english ? "This is a draft based on confirmed information only. Review it yourself; HAQ does not submit it." : "इस मसौदे में पुष्टि की गई जानकारी ही है। इसे स्वयं जाँचें; HAQ इसे जमा नहीं करता।"}</p>{saveStatusMsg && <p role="status" className="text-sm text-teal-900">{saveStatusMsg}</p>}</section> : <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-base leading-relaxed text-amber-950">{english ? "A complaint draft is not recommended for this step yet. First use the official service shown under Documents and official help. If the issue remains unresolved, return here for the complaint draft." : "इस चरण पर शिकायत पत्र सुझाया नहीं गया है। पहले दस्तावेज़ और सरकारी सहायता में दिए आधिकारिक रास्ते पर मदद लें। समस्या बनी रहे तो शिकायत का मसौदा यहां फिर खोलें।"}</p>)}

          {detailsPanel === "support" && <div className="space-y-5">
            <section aria-labelledby="official-source-heading" className="space-y-3 rounded-xl border border-slate-300 bg-white p-4"><h3 id="official-source-heading" className="text-lg font-bold text-slate-950">{english ? "Official government sources" : "आधिकारिक सरकारी स्रोत"}</h3>{sources.map((source) => <div key={source.id} className="space-y-1 border-t border-slate-200 py-3 first:border-0"><p className="text-base font-bold text-slate-900">{english ? `${source.agencyName} — ${source.serviceName}` : `${source.agencyNameHindi} — ${source.serviceNameHindi}`}</p><p className="text-sm leading-relaxed text-slate-800">{english ? source.supports : source.supportsHindi}</p><p className="text-sm text-slate-700">{english ? "Jurisdiction" : "अधिकार क्षेत्र"}: {source.jurisdiction}</p><p className="text-sm text-slate-700">{english ? "Reviewed" : "समीक्षा तिथि"}: {source.reviewDate}</p>{source.verifiedContactHindi && <p className="text-sm font-semibold text-slate-800">{source.verifiedContactHindi}</p>}<a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center gap-2 text-base font-bold text-teal-900 underline">{english ? "Open official source" : "आधिकारिक स्रोत खोलें"} <ExternalLink className="h-5 w-5" aria-hidden="true" /></a></div>)}<div className="space-y-2 border-t border-slate-200 pt-3 text-sm leading-relaxed text-slate-800">{[...new Set(sources.flatMap((source) => english ? source.caveats : source.caveatsHindi))].map((caveat) => <p key={caveat} className="flex items-start gap-2"><Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /><span>{caveat}</span></p>)}</div></section>
            {detailsPanel === "support" && <section aria-labelledby="save-resume-heading" className="space-y-2 rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-800"><h3 id="save-resume-heading" className="font-bold text-slate-950">{english ? "Save this case (optional)" : "मामला सुरक्षित रखना (ऐच्छिक)"}</h3><p>{english ? "With your consent, this case is saved only in this browser. Audio and bank details are not saved." : "आपकी सहमति से मामला केवल इसी ब्राउज़र में सुरक्षित होगा। कोई ऑडियो या बैंक विवरण सुरक्षित नहीं होता।"}</p>{!isSaved ? <button type="button" onClick={handleSaveConsent} className="min-h-[48px] rounded-lg border border-teal-800 bg-white px-4 py-2 font-bold">{english ? "I agree and save" : "सहमति दें और सुरक्षित करें"}</button> : <div className="flex flex-wrap items-center gap-3"><span className="font-semibold text-emerald-800">✓ {english ? "Case saved on this device" : "मामला इस डिवाइस में सुरक्षित है"}</span><button type="button" onClick={handleDeleteSaved} className="min-h-[48px] rounded-lg border border-red-700 bg-white px-4 py-2 font-bold text-red-800"><Trash2 className="mr-1 inline h-4 w-4" />{english ? "Delete" : "हटाएं"}</button></div>}{saveStatusMsg && <p role="status" className="text-teal-900">{saveStatusMsg}</p>}</section>}
          </div>}

        </section>}

        {(detailsPanel === "support" || detailsPanel === "slip") && <SahayataSetu state={state} view={detailsPanel === "slip" ? "slip" : "full"} onSpeak={onHearGuidance} onPreferenceChange={onAssistancePreferenceChange} onProgressChange={onAssistanceProgressChange} onPortalAction={onPortalAction} onStopSpeech={onStopSpeech} portalVoiceControls={portalVoiceControls} autoSpeakSlip={detailsPanel === "slip"} />}

        {detailsPanel === "menu" && <button type="button" onClick={closeDetails} className="min-h-[48px] self-start rounded-lg border border-slate-500 bg-white px-4 py-2 font-bold text-slate-950">{english ? "Back to the simple result" : "सरल जानकारी पर वापस जाएं"}</button>}

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600">
            {english ? "This is guidance only. It does not resolve the pension issue or confirm payment." : "यह केवल एक मार्गदर्शन कार्ड है, यह पेंशन समस्या के समाधान या भुगतान की पुष्टि नहीं है।"}
          </p>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Start a new case" : "नया मामला शुरू करें"}</span>
          </button>
        </div>
      </article>
      {(state.portalAssistance.sessionStatus === "guided" || state.portalAssistance.sessionStatus === "cancelled" || state.portalAssistance.sessionStatus === "unavailable") && (
        <PortalGuide
          portal={state.portalAssistance}
          onAction={onPortalAction}
          onStopSpeech={onStopSpeech}
          onSpeak={onHearGuidance}
          voiceControls={portalVoiceControls}
        />
      )}
    </main>
  );
}
