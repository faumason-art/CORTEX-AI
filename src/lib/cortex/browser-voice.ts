/**
 * CORTEX Concierge — browser-native speech capabilities.
 *
 * This is a genuine transport adapter only:
 * - Speech input uses the browser's SpeechRecognition / webkitSpeechRecognition
 *   API and returns transcripts to the same Concierge send path.
 * - Read-aloud uses the browser's speechSynthesis API.
 *
 * No fake adapter, recorded audio or simulated transcript is used. A control is
 * exposed only after the browser reports the corresponding real capability.
 */

export interface BrowserSpeechResultAlternative {
  transcript: string;
  confidence?: number;
}

export interface BrowserSpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: BrowserSpeechResultAlternative | undefined;
}

export interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    readonly [index: number]: BrowserSpeechResult | undefined;
  };
}

export interface BrowserSpeechRecognitionErrorEvent {
  readonly error: string;
  readonly message?: string;
}

export interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export interface BrowserSpeechRecognitionConstructor {
  new (): BrowserSpeechRecognition;
}

type SpeechApiBag = {
  SpeechRecognition?: unknown;
  webkitSpeechRecognition?: unknown;
};

/**
 * Reads the vendor-prefixed constructor without relying on a global
 * declaration that differs across TypeScript/WebIDL versions.
 */
export function getSpeechRecognitionConstructor(
  scope: Window | undefined,
): BrowserSpeechRecognitionConstructor | null {
  if (!scope) return null;
  const bag = scope as unknown as SpeechApiBag;
  const candidate = bag.SpeechRecognition ?? bag.webkitSpeechRecognition;
  return typeof candidate === "function"
    ? (candidate as BrowserSpeechRecognitionConstructor)
    : null;
}

type SpeechOutputApiBag = {
  speechSynthesis?: unknown;
  SpeechSynthesisUtterance?: unknown;
};

export function speechOutputSupported(scope: Window | undefined): boolean {
  if (!scope) return false;
  const bag = scope as unknown as SpeechOutputApiBag;
  return (
    typeof bag.speechSynthesis !== "undefined" &&
    typeof bag.SpeechSynthesisUtterance === "function"
  );
}

export function isSecureSpeechOrigin(scope: Window | undefined): boolean {
  if (!scope) return false;
  return scope.isSecureContext !== false;
}

export function speechInputErrorMessage(): string {
  return "Microphone permission was denied or blocked. Allow microphone access in your browser settings, then try again.";
}

export function mediaAccessErrorMessage(error: unknown): string {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : "";

  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
    case "PermissionDeniedError":
      return speechInputErrorMessage();
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No microphone was found. Connect a microphone and try again.";
    case "NotReadableError":
    case "TrackStartError":
      return "The microphone is busy or cannot be read by this browser. Close other audio apps and try again.";
    case "OverconstrainedError":
      return "No microphone matching the browser audio requirements was found.";
    default:
      return "CORTEX could not access a microphone. Check your browser permissions and try again.";
  }
}

export function recognitionErrorMessage(code: string): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "no-speech":
      return "No speech was detected. Try again and speak clearly into the microphone.";
    case "audio-capture":
      return "No working microphone was found. Check your audio input and try again.";
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access or browser speech recognition is blocked for this site. Allow access and try again.";
    case "language-not-supported":
      return "This browser does not support speech recognition for your language. Use text input instead.";
    case "network":
      return "The browser speech recognition service is unavailable. Check your connection or use text input.";
    default:
      return "Voice input ended because the browser reported a speech recognition error. Try again or use text input.";
  }
}

/**
 * Converts a Markdown answer into speakable plain text without reading code
 * fences, heading markers or Markdown syntax aloud.
 */
export function toSpeakableText(markdown: string): string {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, " Code block. ");
  const withoutInlineFormatting = withoutCode
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return withoutInlineFormatting.length > 4000
    ? `${withoutInlineFormatting.slice(0, 4000).trimEnd()}…`
    : withoutInlineFormatting;
}

export function pickSpeechVoice(
  voices: readonly SpeechSynthesisVoice[],
  preferredLanguage: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const normalized = (preferredLanguage || "en-US").replace(/_/g, "-").toLowerCase();
  const base = normalized.split("-")[0];

  const exact = voices.filter((voice) => voice.lang.toLowerCase() === normalized);
  if (exact.length > 0) return exact.find((voice) => voice.localService) ?? exact[0];

  const languageMatch = voices.filter(
    (voice) => voice.lang.replace(/_/g, "-").toLowerCase().split("-")[0] === base,
  );
  if (languageMatch.length > 0) {
    return languageMatch.find((voice) => voice.localService) ?? languageMatch[0];
  }

  return voices.find((voice) => voice.default) ?? voices[0] ?? null;
}
