"use client";

import React, { useState } from "react";
import {
  Check,
  Edit3,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import type { RecognitionStatus } from "@/lib/speech/recognition";
import type { SynthesisStatus } from "@/lib/speech/synthesis";
import type { ConversationLanguage } from "@/lib/workflow/types";

export type VoiceEngineMode = "service" | "browser_fallback" | "service_unavailable" | "unsupported";

export interface VoiceControlsProps {
  responseLanguage?: ConversationLanguage;
  voiceMode: VoiceEngineMode;
  recognitionStatus: RecognitionStatus;
  synthesisStatus: SynthesisStatus;
  isTranscribing: boolean;
  audioLevel?: number;
  pendingTranscript: string | null;
  interimTranscript: string;
  speechError: string | null;
  micButtonLabel: string;
  textPlaceholder: string;
  inputId?: string;
  onStartListening: () => void;
  onStopListening: () => void;
  onCancelListening: () => void;
  onRetryListening: () => void;
  onConfirmTranscript: (transcript: string) => void;
  onRejectTranscript: () => void;
  onSubmitText: (text: string) => void;
  showQuickHints?: boolean;
  continuousSessionAvailable?: boolean;
  continuousSessionActive?: boolean;
  onToggleContinuousSession?: () => void;
}

export function VoiceControls({
  voiceMode,
  responseLanguage = "hindi",
  recognitionStatus,
  synthesisStatus,
  isTranscribing,
  audioLevel = 0,
  pendingTranscript,
  interimTranscript,
  speechError,
  micButtonLabel,
  textPlaceholder,
  inputId = "haq-text-fallback",
  onStartListening,
  onStopListening,
  onCancelListening,
  onRetryListening,
  onConfirmTranscript,
  onRejectTranscript,
  onSubmitText,
  showQuickHints = false,
  continuousSessionAvailable = false,
  continuousSessionActive = false,
  onToggleContinuousSession,
}: VoiceControlsProps) {
  const english = responseLanguage === "english";
  const [textInput, setTextInput] = useState("");
  const isListening = recognitionStatus === "listening";
  const isSpeaking = synthesisStatus === "speaking";
  const speechSupported = voiceMode === "service" || voiceMode === "browser_fallback";

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed) return;
    onSubmitText(trimmed);
    setTextInput("");
  };

  const handleEditPending = () => {
    if (pendingTranscript) {
      setTextInput(pendingTranscript);
      onRejectTranscript();
    }
  };

  const statusBadgeText = isListening
    ? english ? "Listening… speak now" : "सुन रहे हैं... अब बोलिए"
    : isTranscribing
      ? english ? "Processing speech…" : "आवाज़ समझी जा रही है..."
      : isSpeaking
        ? english ? "Speaking…" : "बोलकर सुना रहे हैं..."
        : voiceMode === "service_unavailable"
          ? english ? "Speech service unavailable — type below" : "स्पीच सेवा उपलब्ध नहीं — नीचे लिखें"
        : !speechSupported
          ? english ? "Voice input unavailable — type below" : "बोलकर इनपुट उपलब्ध नहीं — नीचे लिखें"
          : voiceMode === "browser_fallback"
            ? english ? "Browser microphone fallback is ready" : "ब्राउज़र माइक (फ़ॉलबैक) तैयार है"
            : english ? "Ready — press the microphone to speak" : "तैयार — बोलने के लिए माइक दबाएं";

  return (
    <div className="space-y-4">
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
          isListening
            ? "border-teal-700 bg-teal-50 text-teal-900"
            : isTranscribing
              ? "border-sky-700 bg-sky-50 text-sky-900"
              : isSpeaking
                ? "border-sky-700 bg-sky-50 text-sky-900"
                : !speechSupported
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-slate-300 bg-slate-50 text-slate-800"
        }`}
      >
        {isListening ? (
          <Mic className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        ) : isTranscribing ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-700" aria-hidden="true" />
        ) : isSpeaking ? (
          <Volume2 className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        ) : !speechSupported ? (
          <MicOff className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        ) : null}
        <span>{statusBadgeText}</span>
      </div>

      {voiceMode === "browser_fallback" && (
        <p className="text-center text-xs text-slate-600">
          नोट: स्थानीय स्पीच सेवा तैयार होने तक ब्राउज़र का Hindi (hi-IN) माइक उपयोग हो सकता है। इसमें क्षेत्रीय बोलियों और अंग्रेज़ी की पहचान सत्यापित नहीं है; कृपया लिखने का विकल्प लें और सुनी गई बात की पुष्टि करें।
        </p>
      )}

      <p className="text-center text-xs text-slate-600">
        {english
          ? "Spoken replies use an available browser or device voice. Voice availability and any provider processing depend on your browser and device settings."
          : "बोले गए जवाब उपलब्ध ब्राउज़र या डिवाइस की आवाज़ से सुनाए जाते हैं। आवाज़ और उसकी सेवा की प्रक्रिया आपके ब्राउज़र और डिवाइस की सेटिंग पर निर्भर करती है।"}
      </p>

      {voiceMode === "service_unavailable" && (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-center text-sm text-amber-950">
          लोकल आवाज़ समझने की सेवा अभी तैयार नहीं है। मॉडल लोड हो रहा हो सकता है। कृपया नीचे लिखें; सेवा तैयार होने पर माइक अपने-आप उपलब्ध होगा।
        </p>
      )}

      {pendingTranscript && (
        <div
          role="region"
          aria-label="बोली गई बात की पुष्टि"
          className="space-y-3 rounded-xl border-2 border-teal-700 bg-teal-50/80 p-4"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-teal-900">
            क्या आपने यह कहा?
          </p>
          <p className="text-lg font-semibold text-slate-900">
            &ldquo;{pendingTranscript}&rdquo;
          </p>
          <p className="text-sm text-slate-700">
            सही है तो “हाँ, आगे बढ़ें” दबाएँ। बोलकर पुष्टि के लिए माइक दबाकर “हाँ” कहें। गलत हो तो माइक दबाकर “नहीं” कहें या “सुधारें” चुनें।
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onConfirmTranscript(pendingTranscript)}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Yes, continue" : "हाँ, आगे बढ़ें"}</span>
            </button>
            <button
              type="button"
              onClick={handleEditPending}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Edit" : "सुधारें"}</span>
            </button>
            <button
              type="button"
              onClick={onRejectTranscript}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Try again" : "दोबारा बोलें"}</span>
            </button>
          </div>
        </div>
      )}

      {speechSupported ? (
        <div className="flex flex-col items-center gap-3">
          {continuousSessionAvailable && onToggleContinuousSession && (
            <button
              type="button"
              onClick={onToggleContinuousSession}
              aria-pressed={continuousSessionActive}
              className={`flex min-h-[64px] w-full max-w-xs items-center justify-center gap-3 rounded-2xl px-6 py-4 text-lg font-bold shadow-sm ${continuousSessionActive ? "border-2 border-rose-700 bg-white text-rose-900" : "bg-teal-900 text-white hover:bg-teal-950"}`}
            >
              {continuousSessionActive ? <MicOff className="h-6 w-6" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
              <span>{continuousSessionActive ? (english ? "Pause voice conversation" : "बातचीत रोकें") : (english ? "Start voice conversation" : "बोलकर बातचीत शुरू करें")}</span>
            </button>
          )}

          {continuousSessionActive ? (
            <p className="max-w-sm text-center text-sm text-slate-700" role="status" aria-live="polite">
              {english ? "You can speak naturally. HAQ will listen again after each spoken reply. The microphone is active only in this session." : "आप सामान्य तरीके से बोलें। हर जवाब के बाद HAQ फिर सुनेगा। बातचीत रोकने तक माइक चालू रहेगा।"}
            </p>
          ) : !isListening ? (
            <button
              type="button"
              disabled={isTranscribing}
              onClick={onStartListening}
              aria-label={micButtonLabel}
              className="flex min-h-[88px] w-full max-w-xs flex-col items-center justify-center gap-2 rounded-2xl bg-teal-700 px-6 py-4 text-white shadow-sm transition-colors hover:bg-teal-800 active:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              <Mic className="h-9 w-9" aria-hidden="true" />
              <span className="text-lg font-semibold">{micButtonLabel}</span>
            </button>
          ) : (
            <div className="flex w-full max-w-xs flex-col gap-2">
              <button
                type="button"
                onClick={onStopListening}
                className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-2xl bg-teal-900 px-6 py-4 text-lg font-semibold text-white shadow-sm hover:bg-slate-900"
              >
                <Square className="h-6 w-6 fill-current" aria-hidden="true" />
                <span>{english ? "Done speaking (stop)" : "बोलना पूरा हुआ (रोकें)"}</span>
              </button>
              <div
                aria-label="माइक्रोफ़ोन आवाज़ स्तर"
                className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
              >
                <div
                  className="h-full bg-teal-600 transition-all duration-100"
                  style={{ width: `${Math.max(8, Math.round(audioLevel * 100))}%` }}
                />
              </div>
              <button
                type="button"
                onClick={onCancelListening}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-800 hover:bg-slate-100"
              >
                {english ? "Cancel" : "रद्द करें"}
              </button>
            </div>
          )}

          {interimTranscript && (
            <p className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-2 text-center text-base text-slate-800">
              {english ? "Hearing:" : "सुना जा रहा है:"} &ldquo;{interimTranscript}&rdquo;
            </p>
          )}

          {speechError && (
            <div
              role="alert"
              className="w-full rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-950"
            >
              <p className="font-medium">{speechError}</p>
              <button
                type="button"
                onClick={onRetryListening}
                className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-900 hover:bg-red-100"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{english ? "Try speaking again" : "दोबारा बोलने की कोशिश करें"}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p className="font-semibold">
            {english ? "Hindi voice input is unavailable in this browser." : "इस ब्राउज़र में माइक्रोफ़ोन से हिंदी बोलने की सुविधा उपलब्ध नहीं है।"}
          </p>
          <p className="mt-1">
            {english ? "You can type your answer below." : "आप बिना किसी परेशानी के नीचे दिए गए बॉक्स में लिखकर अपना जवाब भेज सकते हैं।"}
          </p>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-2 pt-2">
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-slate-800"
        >
          {speechSupported ? (english ? "Or type your answer:" : "या यहाँ लिखकर भेजें:") : (english ? "Type your answer:" : "यहाँ लिखकर भेजें:")}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={textPlaceholder}
            className="min-h-[52px] flex-1 rounded-xl border border-slate-400 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!textInput.trim()}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{english ? "Send" : "भेजें"}</span>
          </button>
        </div>
        {showQuickHints && (
          <p className="text-xs text-slate-600">
            आप हिंदी या सामान्य हिंग्लिश (जैसे: &ldquo;haan&rdquo;, &ldquo;nahi&rdquo;, &ldquo;pata nahi&rdquo;) में भी लिख सकते हैं।
          </p>
        )}
      </form>
    </div>
  );
}
