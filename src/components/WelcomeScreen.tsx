"use client";

import React from "react";
import { ShieldAlert, Volume2, VolumeX } from "lucide-react";
import type { RecognitionStatus } from "@/lib/speech/recognition";
import type { SelectedSpeechVoice, SynthesisStatus } from "@/lib/speech/synthesis";
import type { SpeechServiceReadiness } from "@/lib/speech/serviceClient";
import type { getMicrophoneCapability } from "@/lib/speech/mediaRecorder";
import { VoiceControls, type VoiceEngineMode } from "./VoiceControls";

interface WelcomeScreenProps {
  voiceMode: VoiceEngineMode;
  recognitionStatus: RecognitionStatus;
  synthesisStatus: SynthesisStatus;
  isTranscribing: boolean;
  audioLevel?: number;
  pendingTranscript: string | null;
  interimTranscript: string;
  speechError: string | null;
  hasSavedCase?: boolean;
  onResumeCase?: () => void;
  onClearSavedCase?: () => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onCancelListening: () => void;
  onRetryListening: () => void;
  onConfirmTranscript: (transcript: string) => void;
  onRejectTranscript: () => void;
  onSubmitText: (text: string) => void;
  continuousSessionAvailable?: boolean;
  continuousSessionActive?: boolean;
  onToggleContinuousSession?: () => void;
  selectedTtsVoice: SelectedSpeechVoice | null;
  hasHindiTtsVoice: boolean | null;
  speechServiceReadiness: SpeechServiceReadiness | "checking";
  speechServiceModelError: string | null;
  micCapability: ReturnType<typeof getMicrophoneCapability>;
  speechTestStatus: "idle" | "starting" | "speaking" | "completed" | "failed" | "cancelled";
  speechTestHeard: boolean | null;
  ttsFeedback: string | null;
  onSpeechTest: () => void;
  onSpeechTestFeedback: (heard: boolean) => void;
  onStopSpeech: () => void;
  language: "hindi" | "english";
  onLanguageChange: (language: "hindi" | "english") => void;
}

export function WelcomeScreen({
  voiceMode,
  recognitionStatus,
  synthesisStatus,
  isTranscribing,
  audioLevel = 0,
  pendingTranscript,
  interimTranscript,
  speechError,
  hasSavedCase = false,
  onResumeCase,
  onClearSavedCase,
  onStartListening,
  onStopListening,
  onCancelListening,
  onRetryListening,
  onConfirmTranscript,
  onRejectTranscript,
  onSubmitText,
  language,
  onLanguageChange,
  continuousSessionAvailable = false,
  continuousSessionActive = false,
  onToggleContinuousSession,
  selectedTtsVoice,
  hasHindiTtsVoice,
  speechServiceReadiness,
  speechServiceModelError,
  micCapability,
  speechTestStatus,
  speechTestHeard,
  ttsFeedback,
  onSpeechTest,
  onSpeechTestFeedback,
  onStopSpeech,
}: WelcomeScreenProps) {
  const english = language === "english";
  return (
    <main id="main-content" className="flex flex-1 flex-col justify-between gap-6">
      <header className="space-y-3 border-b border-slate-200 pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white">
              हक़
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                HAQ Resolve
              </h1>
              <p className="text-xs font-medium text-slate-600">
                {english ? "Independent civic assistance prototype" : "स्वतंत्र नागरिक सहायता प्रोटोटाइप"}
              </p>
            </div>
          </div>
        </div>
        <p className="text-lg font-semibold text-teal-900">
          {english ? "“Tell us what happened. Find a safe next step.”" : "“बोलिए अपनी परेशानी। जानिए अगला सही कदम।”"}
        </p>
        <div className="flex gap-2" role="group" aria-label={english ? "Choose language" : "भाषा चुनें"}>
          <button type="button" aria-pressed={!english} onClick={() => onLanguageChange("hindi")} className="min-h-[44px] rounded-lg border border-teal-700 bg-white px-3 font-semibold">हिन्दी</button>
          <button type="button" aria-pressed={english} onClick={() => onLanguageChange("english")} className="min-h-[44px] rounded-lg border border-teal-700 bg-white px-3 font-semibold">English</button>
        </div>
      </header>

      <section
        aria-labelledby="welcome-heading"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="space-y-2 text-center">
          <h2 id="welcome-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
            {english ? "Hello. Tell us what is troubling you" : "नमस्ते। बोलकर अपनी परेशानी बताइए"}
          </h2>
          <p className="text-base text-slate-700">
            {english ? "Tell us about your Bihar social-security pension issue. We’ll help you find relevant official information." : "बिहार सामाजिक सुरक्षा पेंशन से जुड़ी समस्या बताएं। हम आपको सही आधिकारिक जानकारी तक पहुंचने में मदद करेंगे।"}
          </p>
        </div>

        {hasSavedCase && onResumeCase && (
          <div className="rounded-xl border border-teal-300 bg-teal-50/90 p-4 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-teal-950">
                {english ? "A saved case is available" : "पिछला सहेजा गया मामला उपलब्ध है"}
              </p>
              <p className="text-xs text-teal-800">
                {english ? "You can continue your previous pension enquiry." : "आप अपनी पिछली पेंशन पूछताछ को वहीं से आगे बढ़ा सकते हैं।"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResumeCase}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
              >
                {english ? "Resume case" : "मामला फिर शुरू करें"}
              </button>
              {onClearSavedCase && (
                <button
                  type="button"
                  onClick={onClearSavedCase}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {english ? "Remove" : "हटाएं"}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">
            {english ? "Example to say or type" : "उदाहरण के लिए बोलें या लिखें"}
          </p>
          <p className="mt-1 text-lg font-semibold text-slate-900">
            {english ? "“My pension has not arrived for three months”" : "“मेरी पेंशन तीन महीने से नहीं आई”"}
          </p>
        </div>

        <VoiceControls
          voiceMode={voiceMode}
          recognitionStatus={recognitionStatus}
          synthesisStatus={synthesisStatus}
          isTranscribing={isTranscribing}
          audioLevel={audioLevel}
          pendingTranscript={pendingTranscript}
          interimTranscript={interimTranscript}
          speechError={speechError}
          micButtonLabel={english ? "Start speaking" : "बोलना शुरू करें"}
          textPlaceholder={english ? "For example: My pension has not arrived for three months" : "जैसे: मेरी पेंशन तीन महीने से नहीं आई"}
          responseLanguage={language}
          onStartListening={onStartListening}
          onStopListening={onStopListening}
          onCancelListening={onCancelListening}
          onRetryListening={onRetryListening}
          onConfirmTranscript={onConfirmTranscript}
          onRejectTranscript={onRejectTranscript}
          onSubmitText={onSubmitText}
          continuousSessionAvailable={continuousSessionAvailable}
          continuousSessionActive={continuousSessionActive}
          onToggleContinuousSession={onToggleContinuousSession}
        />

        <section aria-label={english ? "Hindi voice test" : "हिंदी आवाज़ की जाँच"} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={speechTestStatus === "speaking" ? onStopSpeech : onSpeechTest}
              disabled={speechTestStatus === "starting" || (speechTestStatus === "completed" && speechTestHeard === null) || isTranscribing || recognitionStatus === "listening" || (synthesisStatus === "speaking" && speechTestStatus !== "speaking")}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-sky-800 bg-white px-5 py-2.5 text-base font-semibold text-sky-950 shadow-sm hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {speechTestStatus === "speaking" ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
              <span>{english ? (speechTestStatus === "speaking" ? "Stop voice test" : "Test voice") : (speechTestStatus === "speaking" ? "आवाज़ रोकें" : "आवाज़ जाँचें")}</span>
            </button>
            {speechTestStatus === "failed" || speechTestStatus === "cancelled" ? (
              <button type="button" onClick={onSpeechTest} disabled={recognitionStatus === "listening" || isTranscribing} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100">
                {english ? "Try again" : "फिर से जाँचें"}
              </button>
            ) : null}
          </div>
          {speechTestStatus === "starting" && <p role="status" className="text-center text-sm text-slate-700">{english ? "Starting the Hindi voice…" : "हिंदी आवाज़ शुरू हो रही है…"}</p>}
          {speechTestStatus === "speaking" && <p role="status" className="text-center text-sm text-slate-700">{english ? "The test sentence is playing." : "जाँच का वाक्य चल रहा है।"}</p>}
          {speechTestStatus === "completed" && speechTestHeard === null && (
            <div className="space-y-2 text-center" role="group" aria-label={english ? "Did you hear the Hindi voice?" : "क्या आवाज़ सुनाई दी?"}>
              <p className="text-sm font-medium text-slate-800">{english ? "Did you hear the Hindi sentence?" : "क्या आपको हिंदी आवाज़ सुनाई दी?"}</p>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => onSpeechTestFeedback(true)} className="min-h-[44px] rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white">{english ? "Yes, I heard it" : "हाँ, सुनाई दी"}</button>
                <button type="button" onClick={() => onSpeechTestFeedback(false)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800">{english ? "No, I did not" : "नहीं सुनाई दी"}</button>
              </div>
            </div>
          )}
          {ttsFeedback && <p role="status" className="text-center text-sm font-medium text-amber-950">{ttsFeedback}</p>}
          <details className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-700">
            <summary className="cursor-pointer font-medium">{english ? "Technical details (for troubleshooting)" : "तकनीकी जानकारी (समस्या ठीक करने के लिए)"}</summary>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div><dt className="font-semibold">{english ? "Selected TTS voice" : "चुनी गई बोलने की आवाज़"}</dt><dd>{selectedTtsVoice ? `${selectedTtsVoice.name} (${selectedTtsVoice.lang})` : hasHindiTtsVoice === false ? (english ? "No Hindi voice found yet" : "हिंदी आवाज़ नहीं मिली") : (english ? "Not selected yet" : "अभी चुनी नहीं गई")}</dd></div>
              <div><dt className="font-semibold">{english ? "Audio state" : "आवाज़ की स्थिति"}</dt><dd>{speechTestStatus === "starting" ? (english ? "Starting" : "शुरू हो रही है") : speechTestStatus === "speaking" || synthesisStatus === "speaking" ? (english ? "Speaking" : "बोल रही है") : speechTestStatus === "completed" ? (english ? "Playback completed" : "चलाना पूरा हुआ") : synthesisStatus === "unsupported" ? (english ? "Browser synthesis unsupported" : "ब्राउज़र में आवाज़ सुविधा नहीं") : (english ? "Idle" : "अभी नहीं चल रही")}</dd></div>
              <div><dt className="font-semibold">{english ? "Microphone" : "माइक्रोफ़ोन"}</dt><dd>{micCapability === "available" ? (english ? "Browser capture supported; permission not checked" : "ब्राउज़र रिकॉर्डिंग समर्थित; अनुमति अभी नहीं जाँची") : micCapability === "insecure-context" ? (english ? "Needs secure HTTPS or localhost" : "सुरक्षित HTTPS या localhost चाहिए") : (english ? "Capture unsupported" : "रिकॉर्डिंग समर्थित नहीं")}</dd></div>
              <div><dt className="font-semibold">{english ? "Speech service" : "स्पीच सेवा"}</dt><dd>{speechServiceReadiness === "ready" ? (english ? "Ready" : "तैयार") : speechServiceReadiness === "loading" || speechServiceReadiness === "checking" ? (english ? "Loading or checking" : "लोड/जाँच हो रही है") : speechServiceReadiness === "error" ? (english ? "Model startup error" : "मॉडल शुरू करने में त्रुटि") : (english ? "Unavailable" : "उपलब्ध नहीं")}{speechServiceModelError ? ` — ${speechServiceModelError}` : ""}</dd></div>
            </dl>
          </details>
        </section>
      </section>

      <footer className="rounded-xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-800">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
          <p>
            <strong>{english ? "Important:" : "जरूरी सूचना:"}</strong> {english ? "HAQ is an independent assistance prototype, not a government service. It cannot view your personal pension status or confirm any payment. Do not share Aadhaar numbers, OTPs, or bank account numbers here." : "HAQ एक स्वतंत्र सहायता प्रोटोटाइप है, यह कोई सरकारी सेवा नहीं है। यह आपका व्यक्तिगत पेंशन स्टेटस नहीं देख सकता और न ही किसी भुगतान की पुष्टि करता है। कृपया यहाँ आधार नंबर, ओटीपी या बैंक खाता संख्या न बताएं।"}
          </p>
        </div>
      </footer>
    </main>
  );
}
