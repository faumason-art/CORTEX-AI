"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSpeechRecognitionConstructor,
  isSecureSpeechOrigin,
  mediaAccessErrorMessage,
  pickSpeechVoice,
  recognitionErrorMessage,
  speechInputErrorMessage,
  speechOutputSupported,
  toSpeakableText,
} from "@/lib/cortex/browser-voice";

export type BrowserVoicePermission = "unknown" | "prompt" | "granted" | "denied";

export interface BrowserVoiceController {
  /** True after browser capability detection has completed on the client. */
  ready: boolean;
  inputAvailable: boolean;
  outputAvailable: boolean;
  listening: boolean;
  speaking: boolean;
  speakingMessageId: string | null;
  permission: BrowserVoicePermission;
  provider: string | null;
  error: string | null;
  startListening: () => Promise<void>;
  stopListening: () => void;
  cancelListening: () => void;
  toggleSpeak: (messageId: string, text: string) => void;
  speak: (messageId: string, text: string) => void;
  stopSpeaking: () => void;
  clearError: () => void;
  reset: () => void;
}

interface BrowserVoiceOptions {
  onTranscript: (transcript: string, isFinal: boolean) => void;
}

export function useBrowserVoice({ onTranscript }: BrowserVoiceOptions): BrowserVoiceController {
  const [ready, setReady] = useState(false);
  const [hasRecognition, setHasRecognition] = useState(false);
  const [hasOutputApi, setHasOutputApi] = useState(false);
  const [hasAudioInput, setHasAudioInput] = useState(false);
  const [voiceCount, setVoiceCount] = useState(0);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [permission, setPermission] = useState<BrowserVoicePermission>("unknown");
  const [error, setError] = useState<string | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  const recognitionRef = useRef<ReturnType<
    typeof getSpeechRecognitionConstructor
  > extends infer Ctor
    ? Ctor extends new () => infer Instance
      ? Instance | null
      : never
    : never>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const outputAvailableRef = useRef(false);
  const listeningRef = useRef(false);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    let cancelled = false;

    const scope = window;
    const recognitionCtor = getSpeechRecognitionConstructor(scope);
    const outputApi = speechOutputSupported(scope);
    const secure = isSecureSpeechOrigin(scope);

    setHasRecognition(recognitionCtor !== null && secure);
    setHasOutputApi(outputApi);

    const readVoices = () => {
      if (cancelled || !outputApi) return;
      const voices = scope.speechSynthesis.getVoices();
      setVoiceCount(voices.length);
    };

    readVoices();
    scope.speechSynthesis?.addEventListener?.("voiceschanged", readVoices);

    const readDevices = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) {
        if (!cancelled) setHasAudioInput(false);
        return;
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter((device) => device.kind === "audioinput");
        if (!cancelled) setHasAudioInput(audioInputs.length > 0);
      } catch {
        if (!cancelled) setHasAudioInput(false);
      }
    };

    void readDevices();
    navigator.mediaDevices?.addEventListener?.("devicechange", readDevices);

    setReady(true);

    return () => {
      cancelled = true;
      scope.speechSynthesis?.removeEventListener?.("voiceschanged", readVoices);
      navigator.mediaDevices?.removeEventListener?.("devicechange", readDevices);
      if (listeningRef.current) {
        recognitionRef.current?.abort();
        recognitionRef.current = null;
        listeningRef.current = false;
      }
      utteranceRef.current = null;
      if (outputApi) scope.speechSynthesis.cancel();
    };
  }, []);

  const inputAvailable = ready && hasRecognition && hasAudioInput;
  const outputAvailable = ready && hasOutputApi && voiceCount > 0;
  outputAvailableRef.current = outputAvailable;

  const provider =
    inputAvailable && outputAvailable
      ? "Browser speech input · Read-aloud"
      : inputAvailable
        ? "Browser speech input"
        : outputAvailable
          ? "Browser read-aloud"
          : null;

  const stopSpeaking = useCallback(() => {
    if (typeof window === "undefined") return;
    utteranceRef.current = null;
    if (speechOutputSupported(window)) window.speechSynthesis.cancel();
    setSpeaking(false);
    setSpeakingMessageId(null);
  }, []);

  const finishUtterance = useCallback((utterance: SpeechSynthesisUtterance) => {
    if (utteranceRef.current !== utterance) return;
    utteranceRef.current = null;
    setSpeaking(false);
    setSpeakingMessageId(null);
  }, []);

  const speak = useCallback(
    (messageId: string, text: string) => {
      if (typeof window === "undefined" || !outputAvailableRef.current) return;
      if (!speechOutputSupported(window)) return;

      const speakable = toSpeakableText(text);
      if (!speakable) return;

      window.speechSynthesis.cancel();
      utteranceRef.current = null;

      const utterance = new window.SpeechSynthesisUtterance(speakable);
      const voice = pickSpeechVoice(
        window.speechSynthesis.getVoices(),
        navigator.language || "en-US",
      );
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = navigator.language || "en-US";
      }
      utterance.rate = 1;
      utterance.pitch = 1;

      utterance.onstart = () => {
        if (utteranceRef.current !== utterance) return;
        setSpeaking(true);
        setSpeakingMessageId(messageId);
      };
      utterance.onend = () => finishUtterance(utterance);
      utterance.onerror = (event) => {
        const wasActive = utteranceRef.current === utterance;
        finishUtterance(utterance);
        if (wasActive && event.error !== "canceled" && event.error !== "interrupted") {
          setError("Read-aloud could not finish playing. Check audio output and try again.");
        }
      };

      utteranceRef.current = utterance;
      setSpeaking(true);
      setSpeakingMessageId(messageId);
      setError(null);
      window.speechSynthesis.speak(utterance);
    },
    [finishUtterance],
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const cancelListening = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    listeningRef.current = false;
    setListening(false);
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        // The browser may already have ended the recognition session.
      }
    }
  }, []);

  const reset = useCallback(() => {
    cancelListening();
    stopSpeaking();
    setError(null);
  }, [cancelListening, stopSpeaking]);

  const startListening = useCallback(async () => {
    if (!inputAvailable || listeningRef.current) return;

    stopSpeaking();
    setError(null);

    if (typeof window === "undefined") return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermission("granted");
      stream.getTracks().forEach((track) => track.stop());
    } catch (accessError) {
      const denied =
        typeof accessError === "object" &&
        accessError !== null &&
        "name" in accessError &&
        (String((accessError as { name?: unknown }).name) === "NotAllowedError" ||
          String((accessError as { name?: unknown }).name) === "SecurityError" ||
          String((accessError as { name?: unknown }).name) === "PermissionDeniedError");
      if (denied) {
        setPermission("denied");
        setError(speechInputErrorMessage());
      } else {
        setPermission("prompt");
        setError(mediaAccessErrorMessage(accessError));
      }
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor(window);
    if (!RecognitionCtor) {
      setError("Speech recognition is not available in this browser. Use text input.");
      return;
    }

    let recognition: BrowserSpeechRecognitionInstance;
    try {
      recognition = new RecognitionCtor();
    } catch {
      setError("Speech recognition could not start in this browser. Use text input.");
      return;
    }

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = navigator.language || "en-US";

    let submittedFinal = false;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      listeningRef.current = true;
      setListening(true);
    };

    recognition.onresult = (event) => {
      let interim = "";
      let finalTranscript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript ?? "";
        if (!result || !transcript) continue;
        if (result.isFinal) finalTranscript += transcript;
        else interim += transcript;
      }

      if (interim.trim()) {
        onTranscriptRef.current(interim.trim(), false);
      }

      if (finalTranscript.trim()) {
        submittedFinal = true;
        onTranscriptRef.current(finalTranscript.trim(), true);
      }
    };

    recognition.onerror = (event) => {
      const message = recognitionErrorMessage(event.error);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setPermission("denied");
      }
      if (message) setError(message);
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      listeningRef.current = false;
      setListening(false);
      if (!submittedFinal && !error && permission === "unknown") {
        setError("Voice input ended before a question was captured. Try again.");
      }
    };

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      listeningRef.current = false;
      setListening(false);
      setError("Speech recognition could not start. Check microphone permissions and try again.");
    }
  }, [inputAvailable, permission, stopSpeaking]);

  const toggleSpeak = useCallback(
    (messageId: string, text: string) => {
      if (speakingMessageId === messageId && speaking) {
        stopSpeaking();
      } else {
        speak(messageId, text);
      }
    },
    [speaking, speakingMessageId, speak, stopSpeaking],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    ready,
    inputAvailable,
    outputAvailable,
    listening,
    speaking,
    speakingMessageId,
    permission,
    provider,
    error,
    startListening,
    stopListening,
    cancelListening,
    toggleSpeak,
    speak,
    stopSpeaking,
    clearError,
    reset,
  };
}

type BrowserSpeechRecognitionInstance = InstanceType<
  Awaited<ReturnType<typeof getSpeechRecognitionConstructor>> extends infer Ctor
    ? Ctor extends new () => infer Instance
      ? new () => Instance
      : never
    : never
>;
