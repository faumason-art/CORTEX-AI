/**
 * CORTEX voice integration contract.
 *
 * Voice is intentionally a transport layer over the shared CORTEX Concierge
 * runtime. A provider must transcribe audio, submit the transcript through the
 * same `/api/cortex/ask` conversation path, and speak the returned answer.
 * No microphone control is exposed until a real adapter is configured.
 */

export interface CortexVoiceAdapter {
  readonly provider: string;

  transcribe(audio: Blob, signal?: AbortSignal): Promise<string>;

  synthesize(text: string, signal?: AbortSignal): Promise<Blob>;
}

export interface CortexVoiceCapability {
  configured: boolean;
  provider: string | null;
  reason: string;
}

export const CORTEX_VOICE_STATUS: CortexVoiceCapability = {
  configured: false,
  provider: null,
  reason:
    "No speech-to-text or text-to-speech provider is configured. Text conversation uses the shared CORTEX runtime.",
};
