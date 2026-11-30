"use client";

import React, { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ActionCard } from "@/components/ActionCard";
import { ConversationScreen } from "@/components/ConversationScreen";
import type { VoiceEngineMode } from "@/components/VoiceControls";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import { containsSensitiveIdentifier } from "@/lib/intent/parser";
import {
  getMicrophoneCapability,
  isMediaRecorderSupported,
  MediaRecorderCaptureAdapter,
} from "@/lib/speech/mediaRecorder";
import {
  isSpeechRecognitionSupported,
  type RecognitionStatus,
  WebSpeechRecognitionAdapter,
} from "@/lib/speech/recognition";
import {
  checkSpeechServiceHealth,
  transcribeAudioWithService,
  type SpeechServiceReadiness,
} from "@/lib/speech/serviceClient";
import { isLikelyUrduScriptMismatch } from "@/lib/speech/endpointing";
import { parseVoiceControlCommand } from "@/lib/speech/voiceCommands";
import { summarizeVoiceLatency, type VoiceLatencySample } from "@/lib/speech/latency";
import { speechUiReducer } from "@/lib/speech/stateMachine";
import type { SelectedSpeechVoice, SynthesisStatus } from "@/lib/speech/synthesis";
import { UnifiedTtsManager } from "@/lib/speech/tts";
import { caseReducer, initialCaseState } from "@/lib/workflow/reducer";
import { buildEnglishGuidance } from "@/lib/workflow/conversation";
import { parseGuidanceDetailCommand, type GuidanceDetailPanel } from "@/lib/workflow/detailCommands";
import { resolveCase } from "@/lib/guidance/resolution";
import type { CaseState, PortalGuideStep } from "@/lib/workflow/types";
import {
  deleteSavedCase,
  hasSavedCase,
  loadSavedCase,
  saveCaseWithConsent,
} from "@/lib/persistence/caseStore";

function getPromptKeyForState(nextState: CaseState): string | undefined {
  if (nextState.view === "guidance") {
    if (nextState.guidancePath === "check_elabharthi_status") return "guidanceCheckPortal";
    if (nextState.guidancePath === "already_checked_phase1_limit") return "guidanceAlreadyChecked";
    return undefined;
  }
  if (nextState.step === "assistance_capability") return "assistanceCapability";
  if (nextState.step === "assistance_helper") return "assistanceHelper";
  if (nextState.step === "district") return "district";
  if (nextState.step === "status_check") return "statusCheck";
  if (nextState.step === "payment_result") return undefined;
  return "complaint";
}

function getSpokenTurnResponse(nextState: CaseState, portalTurn: boolean): { text: string; promptKey?: string } {
  const prompt = nextState.currentPromptHindi;
  if (portalTurn || nextState.clarificationNeeded || nextState.view === "guidance" || !nextState.statusFeedbackHindi) {
    return { text: nextState.statusFeedbackHindi && nextState.clarificationNeeded ? nextState.statusFeedbackHindi : prompt, promptKey: portalTurn ? undefined : getPromptKeyForState(nextState) };
  }
  return { text: `${nextState.statusFeedbackHindi} ${prompt}`.trim() };
}

export default function HomePage() {
  const [state, dispatch] = useReducer(caseReducer, initialCaseState);
  const [speechUiState, dispatchSpeechUi] = useReducer(
    speechUiReducer,
    "initializing"
  );
  const [voiceMode, setVoiceMode] = useState<VoiceEngineMode>("unsupported");
  const [recognitionStatus, setRecognitionStatus] = useState<RecognitionStatus>("idle");
  const [synthesisStatus, setSynthesisStatus] = useState<SynthesisStatus>("idle");
  const [selectedTtsVoice, setSelectedTtsVoice] = useState<SelectedSpeechVoice | null>(null);
  const [hasHindiTtsVoice, setHasHindiTtsVoice] = useState<boolean | null>(null);
  const [speechServiceReadiness, setSpeechServiceReadiness] = useState<SpeechServiceReadiness | "checking">("checking");
  const [speechServiceModelError, setSpeechServiceModelError] = useState<string | null>(null);
  const [speechTestStatus, setSpeechTestStatus] = useState<"idle" | "starting" | "speaking" | "completed" | "failed" | "cancelled">("idle");
  const [speechTestHeard, setSpeechTestHeard] = useState<boolean | null>(null);
  const [micCapability, setMicCapability] = useState<ReturnType<typeof getMicrophoneCapability>>("unsupported");
  const [audioLevel, setAudioLevel] = useState(0);
  const [pendingTranscript, setPendingTranscript] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsFeedback, setTtsFeedback] = useState<string | null>(null);
  const [savedCasePresent, setSavedCasePresent] = useState(false);
  const [detailsPanel, setDetailsPanel] = useState<GuidanceDetailPanel>(null);
  const [voiceSessionActive, setVoiceSessionActive] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorderCaptureAdapter | null>(null);
  const browserRecognitionRef = useRef<WebSpeechRecognitionAdapter | null>(null);
  const ttsRef = useRef<UnifiedTtsManager | null>(null);
  const recognitionStatusRef = useRef<RecognitionStatus>("idle");
  const voiceModeRef = useRef<VoiceEngineMode>("unsupported");
  const pendingTranscriptRef = useRef<string | null>(null);
  const stateRef = useRef<CaseState>(state);
  const detailsPanelRef = useRef<GuidanceDetailPanel>(null);
  const requestSeqRef = useRef(0);
  const voiceSessionActiveRef = useRef(false);
  const resumeAfterSpeechRef = useRef(false);
  const speechTurnRef = useRef(0);
  const speechTestActiveRef = useRef(false);
  const autoListenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTranscriptionRef = useRef<AbortController | null>(null);
  const lastSpokenInstructionRef = useRef("");
  const latencySamplesRef = useRef<VoiceLatencySample[]>([]);
  const speechEndAtRef = useRef<number | null>(null);
  const lastSpeechEndAtRef = useRef<number | null>(null);
  const latestAsrMsRef = useRef(0);
  const latestRecordingMsRef = useRef<number | undefined>(undefined);
  const latestInterpretationMsRef = useRef<number | undefined>(undefined);

  const updatePendingTranscript = useCallback((value: string | null) => {
    pendingTranscriptRef.current = value;
    setPendingTranscript(value);
  }, []);

  const updateDetailsPanel = useCallback((panel: GuidanceDetailPanel) => {
    detailsPanelRef.current = panel;
    setDetailsPanel(panel);
  }, []);

  const blockSensitivePortalEntry = useCallback(() => {
    if (stateRef.current.portalAssistance.sessionStatus !== "guided" || stateRef.current.portalAssistance.currentStep !== "enter_filter") return false;
    voiceSessionActiveRef.current = false;
    resumeAfterSpeechRef.current = false;
    speechTurnRef.current += 1;
    setVoiceSessionActive(false);
    if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
    activeTranscriptionRef.current?.abort();
    activeTranscriptionRef.current = null;
    requestSeqRef.current += 1;
    mediaRecorderRef.current?.cancel();
    browserRecognitionRef.current?.cancel();
    ttsRef.current?.stop();
    updatePendingTranscript(null);
    setInterimTranscript("");
    setAudioLevel(0);
    setSpeechError("सुरक्षा के लिए इस चरण में HAQ कोई बोली या लिखा हुआ विवरण स्वीकार नहीं करता। केवल सरकारी पृष्ठ पर स्वयं जानकारी भरें।");
    dispatchSpeechUi({ type: "RESET" });
    return true;
  }, [updatePendingTranscript]);

  const pauseVoiceSession = useCallback((message?: string) => {
    voiceSessionActiveRef.current = false;
    resumeAfterSpeechRef.current = false;
    speechTurnRef.current += 1;
    setVoiceSessionActive(false);
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    requestSeqRef.current += 1;
    activeTranscriptionRef.current?.abort();
    activeTranscriptionRef.current = null;
    mediaRecorderRef.current?.cancel();
    browserRecognitionRef.current?.cancel();
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "RESET" });
    if (message) setSpeechError(message);
  }, []);

  const scheduleVoiceSessionListen = useCallback((delayMs = 450) => {
    if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
    autoListenTimerRef.current = setTimeout(() => {
      autoListenTimerRef.current = null;
      if (!voiceSessionActiveRef.current) return;
      const current = stateRef.current;
      if (current.portalAssistance.sessionStatus === "guided" && current.portalAssistance.currentStep === "enter_filter") {
        pauseVoiceSession("इस कदम में HAQ का माइक बंद है। जानकारी केवल सरकारी वेबसाइट पर स्वयं भरें।");
        return;
      }
      if (voiceModeRef.current !== "service" || !mediaRecorderRef.current) {
        pauseVoiceSession("लोकल आवाज़ सेवा उपलब्ध नहीं है। बातचीत रोक दी गई; आप लिखकर जवाब दे सकते हैं।");
        return;
      }
      const capture = mediaRecorderRef.current;
      if (!["idle", "error"].includes(capture.getStatus())) return;
      setSpeechError(null);
      dispatchSpeechUi({ type: "MIC_START" });
      if (lastSpeechEndAtRef.current !== null && latencySamplesRef.current.length) {
        latencySamplesRef.current[latencySamplesRef.current.length - 1]!.speechEndToNextListenMs = Number((performance.now() - lastSpeechEndAtRef.current).toFixed(1));
      }
      void capture.start().then((started) => {
        if (!started && voiceSessionActiveRef.current) pauseVoiceSession();
      });
    }, delayMs);
  }, [pauseVoiceSession]);

  useEffect(() => {
    recognitionStatusRef.current = recognitionStatus;
  }, [recognitionStatus]);

  useEffect(() => {
    voiceModeRef.current = voiceMode;
  }, [voiceMode]);

  useEffect(() => {
    pendingTranscriptRef.current = pendingTranscript;
  }, [pendingTranscript]);

  useEffect(() => {
    stateRef.current = state;
    document.documentElement.lang = state.responseLanguage === "english" ? "en" : "hi";
    if (state.savedConsentGiven) {
      saveCaseWithConsent(state);
      setSavedCasePresent(true);
    }
  }, [state]);

  useEffect(() => {
    setSavedCasePresent(hasSavedCase());
    setMicCapability(getMicrophoneCapability());
  }, []);

  const speakText = useCallback(async (text: string, promptKey?: string) => {
    const turn = ++speechTurnRef.current;
    setTtsFeedback(null);
    lastSpokenInstructionRef.current = text.trim();
    const continueListening = voiceSessionActiveRef.current;
    if (continueListening) resumeAfterSpeechRef.current = true;
    dispatchSpeechUi({ type: "SPEAK_START" });
    const result = await ttsRef.current?.speak(text, promptKey);
    if (turn !== speechTurnRef.current) return;
    if (result && !result.started) {
      dispatchSpeechUi({ type: "SPEAK_END" });
      if (result.messageHindi) {
        setTtsFeedback(result.messageHindi);
      }
      if (continueListening && voiceSessionActiveRef.current) {
        resumeAfterSpeechRef.current = false;
        scheduleVoiceSessionListen(900);
      }
    }
  }, [scheduleVoiceSessionListen]);
  const handleHearGuidance = useCallback((text: string) => {
    void speakText(text);
  }, [speakText]);

  const resumeVoiceSession = useCallback(() => {
    if (blockSensitivePortalEntry()) return;
    if (voiceModeRef.current !== "service" || !mediaRecorderRef.current) {
      setSpeechError("लगातार बातचीत अभी उपलब्ध नहीं है। आप नीचे लिखकर जवाब दे सकते हैं।");
      return;
    }
    requestSeqRef.current += 1;
    voiceSessionActiveRef.current = true;
    resumeAfterSpeechRef.current = false;
    speechTurnRef.current += 1;
    setVoiceSessionActive(true);
    setSpeechError(null);
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "MIC_START" });
    void mediaRecorderRef.current.start().then((started) => {
      if (!started && voiceSessionActiveRef.current) pauseVoiceSession();
    });
  }, [blockSensitivePortalEntry, pauseVoiceSession]);

  const handleGuidanceDetailCommand = useCallback((text: string) => {
    const current = stateRef.current;
    if (current.view !== "guidance" || current.portalAssistance.sessionStatus === "guided") return false;
    const command = parseGuidanceDetailCommand(text);
    const english = current.responseLanguage === "english";
    if (!command) return false;

    if (command.type === "menu") {
      updateDetailsPanel("menu");
      void speakText(english ? "Choose full information, a complaint draft, or documents and official help." : "आप पूरी जानकारी, शिकायत पत्र, या दस्तावेज़ और सरकारी सहायता में से चुन सकते हैं।");
    } else if (command.type === "open") {
      updateDetailsPanel(command.panel);
    } else if (command.type === "close") {
      updateDetailsPanel(null);
      ttsRef.current?.stop();
    } else {
      const panel = detailsPanelRef.current;
      if (panel === "menu") {
        void speakText(english ? "The choices are full information, a complaint draft, or documents and official help." : "तीन विकल्प हैं: पूरी जानकारी, शिकायत पत्र, या दस्तावेज़ और सरकारी सहायता।");
      } else if (panel === "slip") {
        void speakText(english ? "The assistance note is open. Use its Listen button to hear it." : "सहायता पर्ची खुली है। उसे सुनने के लिए सहायता पर्ची के सुनें बटन को दबाएं।");
      } else {
        const resolution = resolveCase(current);
        const englishGuidance = english ? buildEnglishGuidance(current) : null;
        void speakText(englishGuidance ? `${englishGuidance.summary} ${englishGuidance.steps[0]} HAQ cannot check personal records.` : resolution.spokenGuidanceHindi);
      }
    }
    return true;
  }, [speakText, updateDetailsPanel]);

  const handleVoiceControlCommand = useCallback((transcript: string): boolean => {
    const command = parseVoiceControlCommand(transcript);
    if (!command) return false;
    const current = stateRef.current;
    const english = current.responseLanguage === "english";
    const portal = current.portalAssistance;

    if (command === "stop") {
      pauseVoiceSession(english ? "Voice conversation paused. Start it again when you are ready." : "बातचीत रोक दी गई। जारी रखने के लिए 'बोलकर बातचीत शुरू करें' दबाएं।");
      return true;
    }
    if (command === "end") {
      pauseVoiceSession(english ? "Conversation ended." : "बातचीत समाप्त कर दी गई।");
      dispatch({ type: "STOP_CONVERSATION" });
      return true;
    }
    if (command === "resume") {
      if (voiceSessionActiveRef.current) {
        void speakText(english ? "The voice conversation is already listening." : "बातचीत पहले से सुन रही है।");
      } else {
        resumeVoiceSession();
      }
      return true;
    }
    if (command === "correct") {
      const prompt = english ? "Tell me what was wrong and the correct information. I will update only the fact you correct." : "बताइए कौन-सी बात गलत थी और सही जानकारी क्या है। मैं केवल वही जानकारी सुधारूँगा।";
      lastSpokenInstructionRef.current = prompt;
      void speakText(prompt);
      return true;
    }
    if (command === "repeat") {
      void speakText(lastSpokenInstructionRef.current || current.currentPromptHindi);
      return true;
    }
    if (command === "back") {
      if (detailsPanelRef.current) {
        updateDetailsPanel(null);
        void speakText(english ? "Back to the simple next step." : "सरल अगले कदम पर लौट आए हैं।");
      } else if (portal.sessionStatus === "guided" && portal.currentStep) {
        const order: PortalGuideStep[] = ["select_year", "select_filter", "enter_filter", "review_result"];
        const index = order.indexOf(portal.currentStep);
        const previous = order[index - 1];
        if (previous) {
          const action = { type: "GO_BACK_PORTAL_GUIDANCE", sessionId: portal.sessionId } as const;
          const next = caseReducer(current, action);
          dispatch(action);
          void speakText(next.currentPromptHindi);
        } else {
          void speakText(english ? "This is the first portal step." : "यह पोर्टल का पहला कदम है।");
        }
      } else if (current.view === "conversation") {
        const next = caseReducer(current, { type: "GO_BACK" });
        dispatch({ type: "GO_BACK" });
        void speakText(next.currentPromptHindi || (english ? "There is no earlier question." : "इससे पहले कोई सवाल नहीं है।"));
      } else {
        void speakText(english ? "You are already at the simple next step." : "आप सरल अगले कदम पर हैं।");
      }
      return true;
    }
    if (command === "next") {
      if (portal.sessionStatus === "guided" && portal.currentStep) {
        const nextSteps: Record<PortalGuideStep, PortalGuideStep | null> = { select_year: "select_filter", select_filter: "enter_filter", enter_filter: "review_result", review_result: null };
        const nextStep = nextSteps[portal.currentStep];
        if (nextStep) {
          const action = { type: "ADVANCE_PORTAL_GUIDANCE", sessionId: portal.sessionId, step: nextStep } as const;
          const next = caseReducer(current, action);
          dispatch(action);
          if (nextStep === "enter_filter") pauseVoiceSession();
          void speakText(next.currentPromptHindi);
        } else {
          void speakText(english ? "Tell HAQ only the general result you saw on the official page." : "सरकारी पृष्ठ पर दिखा केवल सामान्य नतीजा बताएं।");
        }
      } else {
        void speakText(english ? `Please answer this question: ${current.currentPromptHindi}` : `कृपया इस सवाल का जवाब बताएं: ${current.currentPromptHindi}`);
      }
      return true;
    }
    if (command === "help") {
      if (current.view === "guidance") {
        if (!handleGuidanceDetailCommand("और मदद")) void speakText(current.currentPromptHindi);
      } else {
        void speakText(english ? `You can answer in your own words. ${current.currentPromptHindi}` : `आप अपने शब्दों में जवाब दे सकते हैं। ${current.currentPromptHindi}`);
      }
      return true;
    }
    if (command === "change_route") {
      if (portal.sessionStatus === "guided") dispatch({ type: "CANCEL_PORTAL_GUIDANCE" });
      if (current.view === "guidance") {
        updateDetailsPanel("support");
        void speakText(english ? "I will show the other official help options." : "दूसरे आधिकारिक सहायता विकल्प दिखा रहा हूँ।");
      } else if (current.step === "assistance_capability") {
        const action = { type: "SUBMIT_INPUT", transcript: "नहीं, वेबसाइट नहीं चला सकता" } as const;
        const next = caseReducer(current, action);
        dispatch(action);
        if (next.currentPromptHindi) void speakText(getSpokenTurnResponse(next, false).text);
      } else {
        void speakText(english ? `First, answer this question so I can choose another route: ${current.currentPromptHindi}` : `दूसरा रास्ता चुनने से पहले इस सवाल का जवाब बताएं: ${current.currentPromptHindi}`);
      }
      return true;
    }
    return false;
  }, [handleGuidanceDetailCommand, pauseVoiceSession, resumeVoiceSession, speakText, updateDetailsPanel]);

  const commitTranscript = useCallback(
    (transcript: string, speakNextPrompt: boolean) => {
      if (blockSensitivePortalEntry()) return;
      if (handleGuidanceDetailCommand(transcript)) {
        updatePendingTranscript(null);
        setSpeechError(null);
        dispatchSpeechUi({ type: "CONFIRM_OR_REJECT" });
        return;
      }
      const portalTurn = stateRef.current.portalAssistance.sessionStatus === "guided";
      const decisionStartedAt = performance.now();
      const nextState = caseReducer(stateRef.current, {
        type: "SUBMIT_INPUT",
        transcript,
      });
      latestInterpretationMsRef.current = Number((performance.now() - decisionStartedAt).toFixed(1));
      updatePendingTranscript(null);
      setSpeechError(null);
      dispatch({ type: "SUBMIT_INPUT", transcript });
      dispatchSpeechUi({ type: "CONFIRM_OR_REJECT" });

      let responseState = nextState;
      const websiteAssistanceChosen = nextState.view === "guidance" &&
        nextState.guidancePath === "check_elabharthi_status" &&
        (nextState.assistance.preference === "self" || nextState.assistance.preference === "helper") &&
        nextState.portalAssistance.eligible;
      if (websiteAssistanceChosen && nextState.portalAssistance.sessionStatus !== "guided") {
        const startPortal = { type: "START_PORTAL_GUIDANCE" } as const;
        responseState = caseReducer(nextState, startPortal);
        dispatch(startPortal);
      }

      if (responseState.portalAssistance.sessionStatus === "guided" && responseState.portalAssistance.currentStep === "enter_filter" && voiceSessionActiveRef.current) {
        pauseVoiceSession("इस कदम में HAQ का माइक बंद है। जानकारी केवल सरकारी वेबसाइट पर स्वयं भरें।");
      }

      if (speakNextPrompt && responseState.currentPromptHindi) {
        const response = responseState.portalAssistance.sessionStatus === "guided"
          ? { text: responseState.currentPromptHindi }
          : getSpokenTurnResponse(responseState, portalTurn);
        void speakText(response.text, response.promptKey);
      }
    },
    [blockSensitivePortalEntry, handleGuidanceDetailCommand, pauseVoiceSession, speakText, updatePendingTranscript]
  );

  const handleRecognizedUtterance = useCallback(
    (transcript: string, source: { provider?: string; languageHint?: string } = {}) => {
      if (blockSensitivePortalEntry()) return;
      if (handleVoiceControlCommand(transcript)) return;
      if (containsSensitiveIdentifier(transcript)) {
        const message = "कृपया आधार नंबर, बैंक खाता संख्या, OTP या PIN न बताएं। ऐसी जानकारी केवल संबंधित आधिकारिक सेवा में स्वयं दर्ज करें।";
        if (voiceSessionActiveRef.current) pauseVoiceSession(message);
        else setSpeechError(message);
        dispatchSpeechUi({ type: "ERROR" });
        void speakText("कृपया निजी नंबर यहाँ न बताएं। इन्हें केवल आधिकारिक सेवा में स्वयं दर्ज करें।");
        return;
      }
      if (isLikelyUrduScriptMismatch(transcript)) {
        const provider = source.provider ?? (voiceModeRef.current === "service" ? "लोकल Faster Whisper" : "ब्राउज़र स्पीच रिकग्निशन");
        const language = source.languageHint ?? stateRef.current.responseLanguage;
        const message = `${provider} ने ${language} सुनने पर उर्दू-अरबी लिपि लौटाई। मैंने इसे दर्ज नहीं किया। कृपया हिंदी में फिर बोलें या नीचे लिखें।`;
        setSpeechError(message);
        dispatchSpeechUi({ type: "ERROR" });
        if (voiceSessionActiveRef.current) speechEndAtRef.current = performance.now();
        void speakText(message);
        return;
      }
      if (handleGuidanceDetailCommand(transcript)) {
        updatePendingTranscript(null);
        setSpeechError(null);
        dispatchSpeechUi({ type: "CONFIRM_OR_REJECT" });
        return;
      }
      // The reducer confirms bundled high-risk facts; clear speech can answer a single prompt directly.
      commitTranscript(transcript, true);
    },
    [blockSensitivePortalEntry, commitTranscript, handleGuidanceDetailCommand, handleVoiceControlCommand, pauseVoiceSession, speakText, updatePendingTranscript]
  );

  useEffect(() => {
    let active = true;
    const mediaSupported = isMediaRecorderSupported();
    const browserSpeechSupported = isSpeechRecognitionSupported();

    const tts = new UnifiedTtsManager({
      onStatusChange: (status) => {
        setSynthesisStatus(status);
        if (status === "speaking" && speechTestActiveRef.current) setSpeechTestStatus("speaking");
        if (status === "speaking" && speechEndAtRef.current !== null) {
          const responseStartMs = Number((performance.now() - speechEndAtRef.current).toFixed(1));
          speechEndAtRef.current = null;
          latencySamplesRef.current.push({
            recordingMs: latestRecordingMsRef.current,
            asrRoundTripMs: latestAsrMsRef.current,
            interpretationMs: latestInterpretationMsRef.current,
            speechEndToFirstAudioMs: responseStartMs,
          });
          if (latencySamplesRef.current.length > 100) latencySamplesRef.current.shift();
          if (process.env.NODE_ENV === "development") {
            console.info("[haq:voice-latency]", { current: latencySamplesRef.current.at(-1), summary: summarizeVoiceLatency(latencySamplesRef.current) });
          }
        }
        if (status === "idle") {
          dispatchSpeechUi({ type: "SPEAK_END" });
        }
      },
      onPlaybackComplete: (result) => {
        if (speechTestActiveRef.current) {
          speechTestActiveRef.current = false;
          if (result === "completed") setSpeechTestStatus("completed");
          else if (result === "cancelled") setSpeechTestStatus("cancelled");
          else {
            setSpeechTestStatus("failed");
            setTtsFeedback("हिंदी आवाज़ पूरी तरह नहीं चल पाई। नीचे लिखे जवाब का उपयोग करें या तकनीकी जानकारी देखें।");
          }
          return;
        }
        if (!resumeAfterSpeechRef.current || !voiceSessionActiveRef.current) return;
        resumeAfterSpeechRef.current = false;
        if (result === "failed" || result === "interrupted") setTtsFeedback("आवाज़ में जवाब पूरा नहीं चल सका। स्क्रीन पर लिखा जवाब देखें।");
        if (result === "cancelled" || result === "unavailable") return;
        scheduleVoiceSessionListen(result === "failed" || result === "interrupted" ? 900 : 450);
      },
      onVoiceSelected: (voice) => {
        setSelectedTtsVoice(voice);
        if (process.env.NODE_ENV === "development") console.info("[haq:tts-voice]", { name: voice.name, lang: voice.lang });
      },
      onVoiceAvailabilityChange: setHasHindiTtsVoice,
      onPlaybackError: (reason) => {
        if (process.env.NODE_ENV === "development") console.info("[haq:tts-error]", { reason });
      },
      isMicActive: () => recognitionStatusRef.current === "listening",
    });
    tts.preloadAllPrompts();
    ttsRef.current = tts;

    const browserRecognition = new WebSpeechRecognitionAdapter({
      onStatusChange: (status) => {
        recognitionStatusRef.current = status;
        setRecognitionStatus(status);
        if (status === "listening") {
          tts.stop();
        }
      },
      onInterimResult: (transcript) => {
        setInterimTranscript(transcript);
      },
      onFinalResult: (transcript) => {
        setInterimTranscript("");
        setSpeechError(null);
        handleRecognizedUtterance(transcript);
      },
      onError: (err) => {
        setInterimTranscript("");
        setSpeechError(err.messageHindi);
        dispatchSpeechUi({ type: "ERROR" });
      },
    });
    browserRecognitionRef.current = browserRecognition;

    let readinessTimer: number | undefined;
    let speechServiceReady = false;
    const scheduleSpeechReadinessCheck = () => {
      if (!active || !mediaSupported || speechServiceReady) return;
      readinessTimer = window.setTimeout(async () => {
        const health = await checkSpeechServiceHealth();
        if (!active) return;
        setSpeechServiceReadiness(health.readiness);
        setSpeechServiceModelError(health.modelError ?? null);
        if (health.available) {
          // Do not switch recognition engines while a browser capture is active.
          if (recognitionStatusRef.current !== "listening") {
            speechServiceReady = true;
            setVoiceMode("service");
            setSpeechError(null);
            dispatchSpeechUi({ type: "INIT_READY" });
            return;
          }
        }
        if (health.readiness === "error") {
          speechServiceReady = true;
          if (!browserSpeechSupported) {
            setSpeechError("स्थानीय आवाज़ सेवा शुरू नहीं हो सकी। आप नीचे लिखकर सहायता जारी रख सकते हैं।");
          }
          return;
        }
        scheduleSpeechReadinessCheck();
      }, 5000);
    };

    const mediaRecorder = new MediaRecorderCaptureAdapter({
      onStatusChange: (status) => {
        const mapped: RecognitionStatus =
          status === "recording" || status === "requesting-permission"
            ? "listening"
            : status === "error"
              ? "error"
              : status === "unsupported"
                ? "unsupported"
                : "idle";
        recognitionStatusRef.current = mapped;
        setRecognitionStatus(mapped);
        if (mapped !== "listening") {
          setAudioLevel(0);
        } else {
          tts.stop();
        }
      },
      onAudioLevel: (level) => {
        setAudioLevel(level);
      },
      onAudioCaptured: async (blob, durationMs) => {
        const reqSeq = ++requestSeqRef.current;
        speechEndAtRef.current = performance.now();
        lastSpeechEndAtRef.current = speechEndAtRef.current;
        latestRecordingMsRef.current = durationMs;
        dispatchSpeechUi({ type: "AUDIO_CAPTURED" });
        setSpeechError(null);

        const responseLanguage = stateRef.current.responseLanguage;
        const languageHint = responseLanguage === "hindi" ? "hi" : responseLanguage === "english" ? "en" : "auto";
        const abortController = new AbortController();
        activeTranscriptionRef.current = abortController;
        const asrStartedAt = performance.now();
        let result = await transcribeAudioWithService(blob, { languageHint, signal: abortController.signal });
        latestAsrMsRef.current = Number((performance.now() - asrStartedAt).toFixed(1));
        if (!active || reqSeq !== requestSeqRef.current) {
          return;
        }
        if (activeTranscriptionRef.current === abortController) activeTranscriptionRef.current = null;
        if (process.env.NODE_ENV === "development" && result.timingBreakdown) {
          console.info("[haq:speech-timing]", result.timingBreakdown);
        }

        if (result.ok && !result.isSilence && result.text) {
          const commandLanguage = responseLanguage === "english" ? "en" : responseLanguage === "hindi" ? "hi" : "auto";
          if (commandLanguage === "auto" && isLikelyUrduScriptMismatch(result.text)) {
            result = await transcribeAudioWithService(blob, { languageHint: "hi", signal: abortController.signal });
            latestAsrMsRef.current = Number((performance.now() - asrStartedAt).toFixed(1));
          }
          if (!result.ok || !result.text || isLikelyUrduScriptMismatch(result.text)) {
            const clarification = result.backend === "faster_whisper"
              ? "लोकल Faster Whisper ने हिंदी के बजाय उर्दू-अरबी लिपि लौटाई। मैंने इसे दर्ज नहीं किया। कृपया हिंदी में फिर बोलें या नीचे लिखें।"
              : "आवाज़ स्पष्ट हिंदी में नहीं मिली। मैंने इसे दर्ज नहीं किया। कृपया एक बार फिर बोलें या नीचे लिखें।";
            setSpeechError(clarification);
            dispatchSpeechUi({ type: "ERROR" });
            speechEndAtRef.current = performance.now();
            void speakText(clarification);
            return;
          }
          handleRecognizedUtterance(result.text, { provider: result.backend ?? "लोकल स्पीच सेवा", languageHint: commandLanguage });
          return;
        }

        if (result.serverUnavailable && browserSpeechSupported) {
          setVoiceMode("browser_fallback");
        }

        const errMsg =
          result.errorHindi ??
          "आवाज़ समझ में नहीं आई। कृपया दोबारा बोलें या नीचे लिखें।";
        setSpeechError(errMsg);
        dispatchSpeechUi({ type: "ERROR" });
        if (voiceSessionActiveRef.current && result.isSilence) {
          speechEndAtRef.current = null;
          scheduleVoiceSessionListen(350);
        } else if (voiceSessionActiveRef.current && result.serverUnavailable) {
          pauseVoiceSession("लोकल स्पीच सेवा से संपर्क नहीं हुआ। बातचीत रोक दी गई; अभी लिखकर जवाब दें।");
        } else if (voiceSessionActiveRef.current) {
          speechEndAtRef.current = performance.now();
          void speakText(errMsg);
        }
      },
      onError: (err) => {
        setSpeechError(err.messageHindi);
        dispatchSpeechUi({ type: "ERROR" });
        if (voiceSessionActiveRef.current && err.code === "silence") {
          scheduleVoiceSessionListen(350);
        } else if (voiceSessionActiveRef.current) {
          pauseVoiceSession();
        }
      },
    });
    mediaRecorderRef.current = mediaRecorder;

    const resolveVoiceMode = async () => {
      const health = await checkSpeechServiceHealth();
      if (!active) return;
      setSpeechServiceReadiness(health.readiness);
      setSpeechServiceModelError(health.modelError ?? null);
      const serviceFailed = health.readiness === "error";
      if (mediaSupported && health.available) {
        speechServiceReady = true;
        setVoiceMode("service");
        dispatchSpeechUi({ type: "INIT_READY" });
        return;
      }
      if (!active) return;
      if (serviceFailed && !browserSpeechSupported) setSpeechError("स्थानीय आवाज़ सेवा शुरू नहीं हो सकी। आप नीचे लिखकर सहायता जारी रख सकते हैं।");
      if (browserSpeechSupported) {
        setVoiceMode("browser_fallback");
        dispatchSpeechUi({ type: "INIT_READY" });
      } else {
        setVoiceMode(mediaSupported ? "service_unavailable" : "unsupported");
        dispatchSpeechUi({ type: "INIT_UNSUPPORTED" });
        const capability = getMicrophoneCapability();
        setSpeechError(mediaSupported
          ? null
          : capability === "insecure-context"
            ? "माइक के लिए सुरक्षित localhost या HTTPS पते पर खोलें। अभी नीचे लिखकर जवाब दे सकते हैं।"
            : "इस ब्राउज़र में आवाज़ की सुविधा उपलब्ध नहीं है। नीचे लिखकर जवाब दें या Chrome/Edge में खोलें।");
      }
      if (mediaSupported && !serviceFailed) scheduleSpeechReadinessCheck();
    };
    void resolveVoiceMode();

    return () => {
      active = false;
      voiceSessionActiveRef.current = false;
      resumeAfterSpeechRef.current = false;
      if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
      activeTranscriptionRef.current?.abort();
      activeTranscriptionRef.current = null;
      if (readinessTimer !== undefined) window.clearTimeout(readinessTimer);
      requestSeqRef.current += 1;
      mediaRecorder.dispose();
      browserRecognition.dispose();
      tts.dispose();
    };
  }, [handleRecognizedUtterance, pauseVoiceSession, scheduleVoiceSessionListen, speakText]);

  const handleStartListening = useCallback(() => {
    if (blockSensitivePortalEntry()) return;
    if (speechUiState === "processing") return;
    setSpeechError(null);
    setTtsFeedback(null);
    setInterimTranscript("");
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "MIC_START" });

    if (voiceModeRef.current === "service") {
      void mediaRecorderRef.current?.start();
    } else if (voiceModeRef.current === "browser_fallback") {
      browserRecognitionRef.current?.start();
    }
  }, [blockSensitivePortalEntry, speechUiState]);

  const handleStopListening = useCallback(() => {
    if (voiceModeRef.current === "service") {
      mediaRecorderRef.current?.stop();
    } else {
      browserRecognitionRef.current?.stop();
    }
  }, []);

  const handleCancelListening = useCallback(() => {
    requestSeqRef.current += 1;
    setInterimTranscript("");
    setAudioLevel(0);
    if (voiceModeRef.current === "service") {
      mediaRecorderRef.current?.cancel();
    } else {
      browserRecognitionRef.current?.cancel();
    }
    dispatchSpeechUi({ type: "RESET" });
  }, []);

  const handleRetryListening = useCallback(() => {
    if (blockSensitivePortalEntry()) return;
    setSpeechError(null);
    updatePendingTranscript(null);
    setInterimTranscript("");
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "MIC_START" });
    if (voiceModeRef.current === "service") {
      mediaRecorderRef.current?.cancel();
      void mediaRecorderRef.current?.start();
    } else if (voiceModeRef.current === "browser_fallback") {
      browserRecognitionRef.current?.retry();
    }
  }, [blockSensitivePortalEntry, updatePendingTranscript]);

  const handleConfirmTranscript = useCallback(
    (transcript: string) => {
      commitTranscript(transcript, true);
    },
    [commitTranscript]
  );

  const handleRejectTranscript = useCallback(() => {
    updatePendingTranscript(null);
    setSpeechError(null);
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "CONFIRM_OR_REJECT" });
  }, [updatePendingTranscript]);

  const handleSubmitText = useCallback((text: string) => {
    if (containsSensitiveIdentifier(text)) {
      const message = "कृपया आधार नंबर, बैंक खाता संख्या, OTP या PIN न लिखें। ऐसी जानकारी केवल संबंधित आधिकारिक सेवा में स्वयं दर्ज करें।";
      if (voiceSessionActiveRef.current) pauseVoiceSession(message);
      else setSpeechError(message);
      return;
    }
    if (blockSensitivePortalEntry()) return;
    if (handleVoiceControlCommand(text)) return;
    if (handleGuidanceDetailCommand(text)) {
      updatePendingTranscript(null);
      setSpeechError(null);
      return;
    }
    requestSeqRef.current += 1;
    setSpeechError(null);
    setTtsFeedback(null);
    updatePendingTranscript(null);
    setInterimTranscript("");
    mediaRecorderRef.current?.cancel();
    browserRecognitionRef.current?.cancel();
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "RESET" });
    const portalTurn = stateRef.current.portalAssistance.sessionStatus === "guided";
    let next = caseReducer(stateRef.current, { type: "SUBMIT_INPUT", transcript: text });
    dispatch({ type: "SUBMIT_INPUT", transcript: text });
    const websiteAssistanceChosen = next.view === "guidance" &&
      next.guidancePath === "check_elabharthi_status" &&
      (next.assistance.preference === "self" || next.assistance.preference === "helper") &&
      next.portalAssistance.eligible;
    if (websiteAssistanceChosen && next.portalAssistance.sessionStatus !== "guided") {
      const startPortal = { type: "START_PORTAL_GUIDANCE" } as const;
      next = caseReducer(next, startPortal);
      dispatch(startPortal);
    }
    if (next.currentPromptHindi) {
      const response = next.portalAssistance.sessionStatus === "guided"
        ? { text: next.currentPromptHindi }
        : getSpokenTurnResponse(next, portalTurn);
      if (next.view === "conversation" || portalTurn || next.currentPromptHindi !== stateRef.current.currentPromptHindi) {
        void speakText(response.text, response.promptKey);
      }
    }
  }, [blockSensitivePortalEntry, handleGuidanceDetailCommand, handleVoiceControlCommand, pauseVoiceSession, speakText, updatePendingTranscript]);

  const handleRepeatPrompt = useCallback(() => {
    const promptKey = getPromptKeyForState(state);
    void speakText(state.currentPromptHindi, promptKey);
  }, [speakText, state]);

  const handleStopSpeech = useCallback(() => {
    if (speechTestActiveRef.current) {
      speechTestActiveRef.current = false;
      setSpeechTestStatus("cancelled");
    }
    speechTurnRef.current += 1;
    resumeAfterSpeechRef.current = false;
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "SPEAK_END" });
  }, []);

  const handleSpeechTest = useCallback(async () => {
    if (synthesisStatus === "speaking" || recognitionStatusRef.current === "listening") return;
    setTtsFeedback(null);
    setSpeechTestHeard(null);
    setSelectedTtsVoice(null);
    setSpeechTestStatus("starting");
    speechTestActiveRef.current = true;
    const result = await ttsRef.current?.speak(
      "यह HAQ Resolve की आवाज़ जाँच है। अगर आप यह सुन पा रहे हैं, तो हिंदी आवाज़ काम कर रही है।"
    );
    if (!speechTestActiveRef.current) return;
    if (!result?.started) {
      speechTestActiveRef.current = false;
      setSpeechTestStatus("failed");
      setTtsFeedback(result?.reason === "no-hindi-voice"
        ? "इस डिवाइस पर हिंदी आवाज़ नहीं मिली। HAQ का जवाब स्क्रीन पर दिखेगा; तकनीकी जानकारी में आवाज़ की स्थिति देखें।"
        : result?.messageHindi ?? "हिंदी आवाज़ शुरू नहीं हो सकी। HAQ का जवाब स्क्रीन पर दिखेगा; तकनीकी जानकारी देखें।");
      return;
    }
    setSpeechTestStatus("speaking");
  }, [synthesisStatus]);

  const handleSpeechTestFeedback = useCallback((heard: boolean) => {
    setSpeechTestHeard(heard);
    if (heard) {
      setTtsFeedback("धन्यवाद। आपने इस डिवाइस पर HAQ की हिंदी आवाज़ सुनने की पुष्टि की।");
    } else {
      setSpeechTestStatus("failed");
      setTtsFeedback("आवाज़ सुनाई नहीं दी। नीचे लिखा जवाब उपलब्ध है; तकनीकी जानकारी खोलकर आवाज़ और ब्राउज़र की स्थिति जांचें।");
    }
  }, []);

  const handleConfirmBatch = useCallback(() => {
    dispatch({ type: "CONFIRM_PENDING" });
    const next = caseReducer(stateRef.current, { type: "CONFIRM_PENDING" });
    if (next.currentPromptHindi) {
      const response = getSpokenTurnResponse(next, false);
      void speakText(response.text, response.promptKey);
    }
  }, [speakText]);

  const handleRejectBatch = useCallback(() => {
    dispatch({ type: "REJECT_PENDING" });
    const next = caseReducer(stateRef.current, { type: "REJECT_PENDING" });
    if (next.currentPromptHindi) {
      const response = getSpokenTurnResponse(next, false);
      void speakText(response.text, response.promptKey);
    }
  }, [speakText]);

  const handleResumeCase = useCallback(() => {
    const saved = loadSavedCase();
    if (saved) {
      dispatch({ type: "RESUME_SAVED_CASE_PAYLOAD", saved });
    }
  }, []);

  const handleClearSavedCase = useCallback(() => {
    deleteSavedCase();
    setSavedCasePresent(false);
  }, []);

  const handleToggleConsent = useCallback((consent: boolean) => {
    dispatch({ type: "SET_SAVE_CONSENT", consent });
    if (!consent) {
      deleteSavedCase();
      setSavedCasePresent(false);
    }
  }, []);

  const handleGoBack = useCallback(() => {
    const continueSession = voiceSessionActiveRef.current;
    requestSeqRef.current += 1;
    setSpeechError(null);
    setTtsFeedback(null);
    updatePendingTranscript(null);
    mediaRecorderRef.current?.cancel();
    browserRecognitionRef.current?.cancel();
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "RESET" });
    dispatch({ type: "GO_BACK" });
    const previous = stateRef.current.history[stateRef.current.history.length - 1];
    if (continueSession && previous?.currentPromptHindi) void speakText(previous.currentPromptHindi);
  }, [speakText, updatePendingTranscript]);

  const handleRestart = useCallback(() => {
    pauseVoiceSession();
    requestSeqRef.current += 1;
    setSpeechError(null);
    setTtsFeedback(null);
    updatePendingTranscript(null);
    updateDetailsPanel(null);
    setInterimTranscript("");
    mediaRecorderRef.current?.cancel();
    browserRecognitionRef.current?.cancel();
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "RESET" });
    dispatch({ type: "RESTART" });
  }, [pauseVoiceSession, updateDetailsPanel, updatePendingTranscript]);

  const isTranscribing = speechUiState === "processing";

  const handleToggleVoiceSession = useCallback(() => {
    if (voiceSessionActiveRef.current) {
      pauseVoiceSession(stateRef.current.responseLanguage === "english" ? "Voice conversation paused." : "बातचीत रोक दी गई।")
      return;
    }
    if (blockSensitivePortalEntry()) return;
    if (voiceModeRef.current !== "service" || !mediaRecorderRef.current) {
      setSpeechError("लगातार बोलकर बातचीत के लिए लोकल स्पीच सेवा उपलब्ध होनी चाहिए। अभी लिखकर या एक बार के माइक से जवाब दें।");
      return;
    }
    voiceSessionActiveRef.current = true;
    resumeAfterSpeechRef.current = false;
    setVoiceSessionActive(true);
    setSpeechError(null);
    ttsRef.current?.stop();
    dispatchSpeechUi({ type: "MIC_START" });
    void mediaRecorderRef.current.start().then((started) => {
      if (!started && voiceSessionActiveRef.current) pauseVoiceSession();
    });
  }, [blockSensitivePortalEntry, pauseVoiceSession]);

  if (state.view === "welcome") {
    return (
      <WelcomeScreen
        voiceMode={voiceMode}
        recognitionStatus={recognitionStatus}
        synthesisStatus={synthesisStatus}
        isTranscribing={isTranscribing}
        audioLevel={audioLevel}
        pendingTranscript={pendingTranscript}
        interimTranscript={interimTranscript}
        speechError={speechError}
        language={state.responseLanguage === "english" ? "english" : "hindi"}
        onLanguageChange={(language) => dispatch({ type: "SET_RESPONSE_LANGUAGE", language })}
        hasSavedCase={savedCasePresent}
        onResumeCase={handleResumeCase}
        onClearSavedCase={handleClearSavedCase}
        onStartListening={handleStartListening}
        onStopListening={handleStopListening}
        onCancelListening={handleCancelListening}
        onRetryListening={handleRetryListening}
        onConfirmTranscript={handleConfirmTranscript}
        onRejectTranscript={handleRejectTranscript}
        onSubmitText={handleSubmitText}
        continuousSessionAvailable={voiceMode === "service"}
        continuousSessionActive={voiceSessionActive}
        onToggleContinuousSession={handleToggleVoiceSession}
        selectedTtsVoice={selectedTtsVoice}
        hasHindiTtsVoice={hasHindiTtsVoice}
        speechServiceReadiness={speechServiceReadiness}
        speechServiceModelError={speechServiceModelError}
        micCapability={micCapability}
        speechTestStatus={speechTestStatus}
        speechTestHeard={speechTestHeard}
        ttsFeedback={ttsFeedback}
        onSpeechTest={() => void handleSpeechTest()}
        onSpeechTestFeedback={handleSpeechTestFeedback}
        onStopSpeech={handleStopSpeech}
      />
    );
  }

  if (state.view === "conversation") {
    return (
      <ConversationScreen
        state={state}
        voiceMode={voiceMode}
        recognitionStatus={recognitionStatus}
        synthesisStatus={synthesisStatus}
        isTranscribing={isTranscribing}
        audioLevel={audioLevel}
        pendingTranscript={pendingTranscript}
        interimTranscript={interimTranscript}
        speechError={speechError}
        ttsFeedback={ttsFeedback}
        onStartListening={handleStartListening}
        onStopListening={handleStopListening}
        onCancelListening={handleCancelListening}
        onRetryListening={handleRetryListening}
        onConfirmTranscript={handleConfirmTranscript}
        onRejectTranscript={handleRejectTranscript}
        onSubmitText={handleSubmitText}
        onConfirmBatch={handleConfirmBatch}
        onRejectBatch={handleRejectBatch}
        onRepeatPrompt={handleRepeatPrompt}
        onStopSpeech={handleStopSpeech}
        onGoBack={handleGoBack}
        onRestart={handleRestart}
        continuousSessionAvailable={voiceMode === "service"}
        continuousSessionActive={voiceSessionActive}
        onToggleContinuousSession={handleToggleVoiceSession}
      />
    );
  }

  return (
    <ActionCard
      state={state}
      synthesisStatus={synthesisStatus}
      ttsFeedback={ttsFeedback}
      onHearGuidance={handleHearGuidance}
      onStopSpeech={handleStopSpeech}
      onRestart={handleRestart}
      onToggleConsent={handleToggleConsent}
      onClearSavedCase={handleClearSavedCase}
      detailsPanel={detailsPanel}
      onDetailsPanelChange={updateDetailsPanel}
      onAssistancePreferenceChange={(preference) => dispatch({ type: "SET_ASSISTANCE_PREFERENCE", preference })}
      onAssistanceProgressChange={(progress) => dispatch({ type: "SET_ASSISTANCE_PROGRESS", progress })}
      onPortalAction={dispatch}
      portalVoiceControls={{ responseLanguage: state.responseLanguage, voiceMode, recognitionStatus, synthesisStatus, isTranscribing, audioLevel, pendingTranscript, interimTranscript, speechError, micButtonLabel: "इस कदम का जवाब बोलें", textPlaceholder: "जैसे: हाँ, अगला कदम बताइए", onStartListening: handleStartListening, onStopListening: handleStopListening, onCancelListening: handleCancelListening, onRetryListening: handleRetryListening, onConfirmTranscript: handleConfirmTranscript, onRejectTranscript: handleRejectTranscript, onSubmitText: handleSubmitText, continuousSessionAvailable: voiceMode === "service", continuousSessionActive: voiceSessionActive, onToggleContinuousSession: handleToggleVoiceSession }}
    />
  );
}
