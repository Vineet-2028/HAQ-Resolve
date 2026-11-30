"use client";

import React from "react";
import { ArrowLeft, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { RecognitionStatus } from "@/lib/speech/recognition";
import type { SynthesisStatus } from "@/lib/speech/synthesis";
import type { CaseState } from "@/lib/workflow/types";
import { VoiceControls, type VoiceEngineMode } from "./VoiceControls";

interface ConversationScreenProps {
  state: CaseState;
  voiceMode: VoiceEngineMode;
  recognitionStatus: RecognitionStatus;
  synthesisStatus: SynthesisStatus;
  isTranscribing: boolean;
  audioLevel?: number;
  pendingTranscript: string | null;
  interimTranscript: string;
  speechError: string | null;
  ttsFeedback: string | null;
  onStartListening: () => void;
  onStopListening: () => void;
  onCancelListening: () => void;
  onRetryListening: () => void;
  onConfirmTranscript: (transcript: string) => void;
  onRejectTranscript: () => void;
  onSubmitText: (text: string) => void;
  onConfirmBatch?: () => void;
  onRejectBatch?: () => void;
  onRepeatPrompt: () => void;
  onStopSpeech: () => void;
  onGoBack: () => void;
  onRestart: () => void;
  continuousSessionAvailable?: boolean;
  continuousSessionActive?: boolean;
  onToggleContinuousSession?: () => void;
}

export function ConversationScreen({
  state,
  voiceMode,
  recognitionStatus,
  synthesisStatus,
  isTranscribing,
  audioLevel = 0,
  pendingTranscript,
  interimTranscript,
  speechError,
  ttsFeedback,
  onStartListening,
  onStopListening,
  onCancelListening,
  onRetryListening,
  onConfirmTranscript,
  onRejectTranscript,
  onSubmitText,
  onConfirmBatch,
  onRejectBatch,
  onRepeatPrompt,
  onStopSpeech,
  onGoBack,
  onRestart,
  continuousSessionAvailable = false,
  continuousSessionActive = false,
  onToggleContinuousSession,
}: ConversationScreenProps) {
  const isSpeaking = synthesisStatus === "speaking";
  const english = state.responseLanguage === "english";

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
            हक़
          </span>
          <span className="text-lg font-bold text-slate-900">HAQ Resolve</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Back" : "पीछे जाएं"}</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Restart" : "फिर से शुरू"}</span>
          </button>
        </div>
      </header>

      <section
        aria-labelledby="current-question-heading"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        {state.statusFeedbackHindi && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              state.clarificationNeeded
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-teal-200 bg-teal-50 text-teal-950"
            }`}
          >
            {state.statusFeedbackHindi}
          </div>
        )}

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            {english ? "NEXT QUESTION" : "अगला सवाल"}
          </p>
          <h1
            id="current-question-heading"
            aria-live="polite"
            className="text-2xl font-bold leading-snug text-slate-900"
          >
            {state.currentPromptHindi}
          </h1>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!isSpeaking ? (
              <button
                type="button"
                onClick={onRepeatPrompt}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>{english ? "Repeat question" : "सवाल दोबारा सुनें"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopSpeech}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-700 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100"
              >
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                <span>{english ? "Stop speaking" : "आवाज़ रोकें"}</span>
              </button>
            )}
          </div>

          {ttsFeedback && (
            <p className="text-sm text-amber-900" role="status">
              {ttsFeedback}
            </p>
          )}

          {state.step === "confirm_batch" && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onConfirmBatch}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-base font-bold text-white shadow hover:bg-teal-800"
              >
                {english ? "Yes, that is correct" : "हाँ, यह सही है (Yes, Correct)"}
              </button>
              <button
                type="button"
                onClick={onRejectBatch}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-base font-semibold text-slate-800 hover:bg-slate-100"
              >
                {english ? "No, correct it" : "नहीं, गलत है / सुधारें"}
              </button>
            </div>
          )}

          {state.step === "assistance_capability" && (
            <section aria-label={english ? "Choose how you want to continue" : "सहायता का तरीका चुनें"} className="rounded-xl border-2 border-teal-700 bg-teal-50 p-4">
              <h2 className="mb-3 text-base font-bold text-slate-950">{english ? "Choose one option" : "इनमें से एक तरीका चुनें"}</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <button type="button" onClick={() => onSubmitText(english ? "Someone nearby can help me use the official website" : "मेरे पास कोई भरोसेमंद व्यक्ति वेबसाइट चलाकर मेरी मदद करेगा")} className="min-h-[72px] rounded-xl border-2 border-teal-800 bg-white px-4 py-3 text-left font-semibold text-slate-950 hover:bg-teal-100">
                  {english ? "A. Website guidance, with help from someone nearby if needed" : "A. वेबसाइट पर मदद — मैं या पास का कोई व्यक्ति"}
                </button>
                <button type="button" onClick={() => onSubmitText(english ? "I need official or offline assistance" : "मुझे सरकारी सेवा या ऑफलाइन सहायता चाहिए")} className="min-h-[72px] rounded-xl border-2 border-teal-800 bg-white px-4 py-3 text-left font-semibold text-slate-950 hover:bg-teal-100">
                  {english ? "B. Official or offline assistance" : "B. सरकारी या ऑफलाइन सहायता"}
                </button>
                <button type="button" onClick={() => onSubmitText(english ? "I am unsure, please recommend a suitable method" : "मुझे निश्चित नहीं है, HAQ उचित तरीका सुझाए")} className="min-h-[72px] rounded-xl border-2 border-teal-800 bg-white px-4 py-3 text-left font-semibold text-slate-950 hover:bg-teal-100">
                  {english ? "C. I’m unsure — recommend a suitable method" : "C. पता नहीं — HAQ तरीका सुझाए"}
                </button>
              </div>
            </section>
          )}
        </div>

        {state.lastUserTranscript && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs font-semibold text-slate-600">{english ? "You said / typed:" : "आपने कहा / लिखा:"}</p>
            <p className="mt-0.5 text-base font-medium text-slate-900">
              &ldquo;{state.lastUserTranscript}&rdquo;
            </p>
          </div>
        )}

        <VoiceControls
          responseLanguage={state.responseLanguage}
          voiceMode={voiceMode}
          recognitionStatus={recognitionStatus}
          synthesisStatus={synthesisStatus}
          isTranscribing={isTranscribing}
          audioLevel={audioLevel}
          pendingTranscript={pendingTranscript}
          interimTranscript={interimTranscript}
          speechError={speechError}
          micButtonLabel={english ? "Speak your answer" : "जवाब बोलें"}
          textPlaceholder={english ? "Type your answer here…" : "यहाँ अपना जवाब लिखें..."}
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
          showQuickHints={state.step === "status_check"}
        />
      </section>
    </main>
  );
}
