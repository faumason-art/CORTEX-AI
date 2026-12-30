"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  History,
  Loader2,
  MessageSquarePlus,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import {
  askCortex,
  CortexClientError,
  deleteCortexConversation,
  getCortexConversation,
  getCortexStatus,
  listCortexConversations,
  type CortexConversation,
  type CortexEvidenceItem,
  type CortexRuntimeStatus,
} from "@/lib/cortex/client";
import { useBrowserVoice } from "@/hooks/useBrowserVoice";
import { WelcomeBrainBackdrop } from "@/components/welcome/WelcomeBrainBackdrop";
import { useCortexSession } from "@/state/CortexSession";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  verified?: boolean;
  model?: string | null;
  agent?: string;
  mode?: string;
  evidence?: CortexEvidenceItem[];
  toolActivity?: string[];
};

type ConversationFailure = {
  forMessageId: string;
  text: string;
  message: string;
  signInRequired: boolean;
};

type ErrorInfo = {
  message: string;
  signInRequired: boolean;
};

const MAX_MESSAGE_LENGTH = 8000;

function localId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toErrorInfo(error: unknown): ErrorInfo {
  if (error instanceof CortexClientError) {
    return { message: error.message, signInRequired: error.status === 401 };
  }
  if (error instanceof Error && error.message) {
    return { message: error.message, signInRequired: false };
  }
  return {
    message: "CORTEX could not complete that request. No substitute answer was generated.",
    signInRequired: false,
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function titleFromMessage(message: string): string {
  const compact = message.replace(/\s+/g, " ").trim();
  if (!compact) return "New CORTEX conversation";
  return compact.length > 72 ? `${compact.slice(0, 72).trimEnd()}…` : compact;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatConversationDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded-md border border-slate-900/[0.08] bg-slate-50 px-1.5 py-0.5 font-mono text-[0.88em] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

/**
 * Lightweight, escaped rendering for conversational replies. The model output
 * is always rendered as text nodes, never injected as HTML.
 */
function MessageBody({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push(
        <pre
          key={`code-${index}`}
          className="overflow-x-auto rounded-[18px] border border-slate-900/[0.1] bg-slate-950/95 p-4 font-mono text-[12.5px] leading-[1.7] text-slate-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      blocks.push(
        <h4
          key={`heading-${index}`}
          className="pt-1 text-[15px] font-semibold tracking-[-0.015em] text-slate-900"
        >
          {renderInline(heading[1])}
        </h4>,
      );
      index += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`ul-${index}`} className="ml-5 list-disc space-y-1.5 text-slate-600">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="pl-1">
              {renderInline(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ol-${index}`} className="ml-5 list-decimal space-y-1.5 text-slate-600">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="pl-1">
              {renderInline(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].trim().startsWith("```") &&
      !/^#{1,3}\s+/.test(lines[index]) &&
      !/^\s*[-*]\s+/.test(lines[index]) &&
      !/^\s*\d+[.)]\s+/.test(lines[index])
    ) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    blocks.push(
      <p key={`p-${index}`} className="whitespace-pre-wrap leading-[1.72] text-slate-600">
        {renderInline(paragraphLines.join("\n"))}
      </p>,
    );
  }

  return <div className="space-y-3 text-[14.5px] sm:text-[15px]">{blocks}</div>;
}

function EvidenceList({ evidence }: { evidence: CortexEvidenceItem[] }) {
  if (!evidence.length) return null;
  return (
    <details className="mt-4 rounded-[16px] border border-slate-900/[0.07] bg-slate-50/65 px-3.5 py-3 text-[12px] text-slate-500">
      <summary className="cursor-pointer select-none font-medium text-slate-600">
        Evidence & assumptions ({evidence.length})
      </summary>
      <ul className="mt-2.5 space-y-2.5">
        {evidence.map((item) => (
          <li key={item.id} className="border-t border-slate-900/[0.07] pt-2.5 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-500/20 bg-emerald-50/80 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.09em] text-emerald-800">
                {item.level}
              </span>
              {item.source ? <span className="text-slate-500">{item.source}</span> : null}
            </div>
            <p className="mt-1 leading-relaxed text-slate-600">{item.claim}</p>
            {item.explanation ? (
              <p className="mt-1 leading-relaxed text-slate-400">{item.explanation}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ConciergeExperience() {
  const { query: draft, setQuery: setDraft } = useCortexSession();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeTitle, setActiveTitle] = useState("");
  const [conversations, setConversations] = useState<CortexConversation[]>([]);
  const [runtimeStatus, setRuntimeStatus] = useState<CortexRuntimeStatus | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<ConversationFailure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeConversationRef = useRef<string | null>(null);
  const titleRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);
  const endRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceTranscriptRef = useRef<(transcript: string, isFinal: boolean) => void>(() => {});
  const voice = useBrowserVoice({
    onTranscript: (transcript, isFinal) => voiceTranscriptRef.current(transcript, isFinal),
  });

  const hasStarted = messages.length > 0 || pending || failure !== null;

  const modelConfigured = runtimeStatus?.model.configured === true;
  const persistenceMode = runtimeStatus?.persistence?.mode ?? "unavailable";
  const identityMode = runtimeStatus?.identity?.mode;
  const authenticated = runtimeStatus?.identity?.authenticated === true;

  const setActiveConversation = useCallback((id: string | null) => {
    activeConversationRef.current = id;
    setActiveConversationId(id);
  }, []);

  const setConversationTitle = useCallback((title: string) => {
    titleRef.current = title;
    setActiveTitle(title);
  }, []);

  const refreshHistory = useCallback(async (signal?: AbortSignal) => {
    try {
      const items = await listCortexConversations(signal);
      if (signal?.aborted || !mountedRef.current) return;
      setConversations(items);
      setHistoryError(null);
    } catch (error) {
      if (isAbortError(error) || signal?.aborted || !mountedRef.current) return;
      setHistoryError(toErrorInfo(error).message);
    } finally {
      if (!signal?.aborted && mountedRef.current) setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setHistoryLoading(true);
    void refreshHistory(controller.signal);

    getCortexStatus(controller.signal)
      .then((status) => {
        if (controller.signal.aborted || !mountedRef.current) return;
        setRuntimeStatus(status);
        setRuntimeError(null);
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted || !mountedRef.current) return;
        setRuntimeError(toErrorInfo(error).message);
      });

    return () => controller.abort();
  }, [refreshHistory]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({ behavior: pending ? "auto" : "smooth", block: "end" });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, pending, failure]);

  useEffect(() => {
    if (draft === "" && composerRef.current) {
      composerRef.current.style.height = "auto";
    }
  }, [draft]);

  function resizeComposer(element: HTMLTextAreaElement) {
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 192)}px`;
  }

  function cancelCurrentRequest() {
    voice.reset();
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
  }

  function startNewConversation() {
    cancelCurrentRequest();
    setActiveConversation(null);
    setConversationTitle("");
    setMessages([]);
    setFailure(null);
    setNotice(null);
    setHistoryOpen(false);
    setDraft("");
    window.setTimeout(() => composerRef.current?.focus(), 60);
  }

  async function openConversation(id: string) {
    if (id === activeConversationRef.current && !pending) {
      setHistoryOpen(false);
      return;
    }
    cancelCurrentRequest();
    const token = generationRef.current;
    setFailure(null);
    setNotice(null);
    setHistoryOpen(false);

    try {
      const conversation = await getCortexConversation(id);
      if (token !== generationRef.current || !mountedRef.current) return;
      const restored: ChatMessage[] = [...conversation.messages]
        .filter((message) => message.role === "user" || message.role === "assistant")
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((message) => ({
          id: message.id,
          role: message.role as "user" | "assistant",
          content: message.content,
          createdAt: message.createdAt,
        }));
      setActiveConversation(conversation.id);
      setConversationTitle(conversation.title || titleFromMessage(restored[0]?.content ?? ""));
      setMessages(restored);
      setDraft("");
    } catch (error) {
      if (!mountedRef.current) return;
      setHistoryError(toErrorInfo(error).message);
    }
  }

  async function removeConversation(event: React.MouseEvent, id: string) {
    event.stopPropagation();
    try {
      await deleteCortexConversation(id);
      if (!mountedRef.current) return;
      setConversations((current) => current.filter((item) => item.id !== id));
      if (activeConversationRef.current === id) startNewConversation();
      setHistoryError(null);
    } catch (error) {
      if (!mountedRef.current) return;
      setHistoryError(toErrorInfo(error).message);
    }
  }

  async function sendMessage(text: string, options?: { appendUser?: boolean; messageId?: string }) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setNotice(`Messages are limited to ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`);
      return;
    }

    const appendUser = options?.appendUser !== false;
    let messageId = options?.messageId ?? localId("user");
    if (appendUser) {
      const userMessage: ChatMessage = {
        id: messageId,
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((current) => [...current, userMessage]);
      setDraft("");
      if (!titleRef.current) {
        setConversationTitle(titleFromMessage(trimmed));
      }
    }

    setFailure(null);
    setNotice(null);
    setPending(true);
    const token = ++generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await askCortex(
        {
          message: trimmed,
          surface: "concierge",
          ...(activeConversationRef.current ? { conversationId: activeConversationRef.current } : {}),
          enableVerification: true,
        },
        controller.signal,
      );

      if (token !== generationRef.current || !mountedRef.current) return;
      if (!response.answer || !response.answer.trim()) {
        throw new CortexClientError(
          502,
          "EMPTY_RESPONSE",
          "CORTEX returned an empty response. No substitute answer was generated.",
        );
      }

      if (!activeConversationRef.current) {
        setActiveConversation(response.conversationId);
      }
      setMessages((current) => [
        ...current,
        {
          id: localId("assistant"),
          role: "assistant",
          content: response.answer,
          createdAt: response.createdAt || new Date().toISOString(),
          verified: response.verified,
          model: response.model,
          agent: response.agent,
          mode: response.mode,
          evidence: Array.isArray(response.evidence) ? response.evidence : [],
          toolActivity: Array.isArray(response.toolActivity) ? response.toolActivity : [],
        },
      ]);
      void refreshHistory();
    } catch (error) {
      if (token !== generationRef.current || !mountedRef.current) return;
      if (isAbortError(error)) {
        setNotice("Response stopped before completion. You can send another message.");
        return;
      }
      const info = toErrorInfo(error);
      setFailure({
        forMessageId: messageId,
        text: trimmed,
        message: info.message,
        signInRequired: info.signInRequired,
      });
    } finally {
      if (token === generationRef.current && mountedRef.current) {
        setPending(false);
        abortRef.current = null;
      }
    }
  }

  voiceTranscriptRef.current = (transcript: string, isFinal: boolean) => {
    if (!mountedRef.current) return;

    if (!isFinal) {
      setDraft(transcript);
      requestAnimationFrame(() => {
        const element = composerRef.current;
        if (element) {
          element.style.height = "auto";
          element.style.height = `${Math.min(element.scrollHeight, 192)}px`;
        }
      });
      return;
    }

    setDraft("");
    void sendMessage(transcript);
  };

  function submitCurrent(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    voice.clearError();
    if (voice.listening) voice.stopListening();
    void sendMessage(draft);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!pending) void sendMessage(draft);
    }
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setNotice("Clipboard access is unavailable in this browser. Select the text to copy it.");
    }
  }

  const sortedConversations = useMemo(
    () =>
      [...conversations].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [conversations],
  );

  const persistenceLabel = historyLoading
    ? "Loading conversation history…"
    : persistenceMode === "supabase"
      ? "History saved to your account"
      : persistenceMode === "process-memory"
        ? "Preview memory — resets when the server restarts"
        : "Persistence status unavailable";

  function renderVoiceError() {
    if (!voice.error) return null;
    return (
      <div
        role="alert"
        data-testid="concierge-voice-error"
        className="mx-auto mt-4 flex max-w-xl items-start justify-center gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/85 px-4 py-2.5 text-[12px] leading-relaxed text-amber-900 backdrop-blur"
      >
        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
        <span className="text-left">{voice.error}</span>
        <button
          type="button"
          onClick={voice.clearError}
          aria-label="Dismiss voice status"
          className="ml-1 shrink-0 text-amber-700/70 transition hover:text-amber-950 focus:outline-none"
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  function renderHistoryPanel() {
    return (
      <div className="flex h-full min-h-0 flex-col bg-white/86 backdrop-blur-2xl">
        <div className="border-b border-slate-900/[0.07] px-4 pb-4 pt-4">
          <button
            type="button"
            onClick={startNewConversation}
            data-testid="concierge-new-conversation"
            className="cortex-button-primary !w-full !justify-center !rounded-[14px] !px-4 !py-2.5 !text-[12.5px]"
          >
            <MessageSquarePlus size={15} />
            New conversation
          </button>
          <p className="mt-3 px-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-slate-500">
            {persistenceLabel}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
          {sortedConversations.length === 0 ? (
            <div className="px-3 py-7 text-center text-[12px] leading-relaxed text-slate-500">
              {historyLoading ? (
                <Loader2 size={16} className="mx-auto mb-2 animate-spin" />
              ) : (
                <History size={17} className="mx-auto mb-2 text-slate-300" />
              )}
              Your conversations will appear here after your first message.
            </div>
          ) : (
            <ul className="space-y-1">
              {sortedConversations.map((conversation) => {
                const active = conversation.id === activeConversationId;
                return (
                  <li key={conversation.id}>
                    <div
                      className={cn(
                        "group flex items-center gap-1 rounded-[13px] border px-2.5 py-2 transition",
                        active
                          ? "border-emerald-500/20 bg-emerald-50/70"
                          : "border-transparent hover:border-slate-900/[0.07] hover:bg-white/75",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void openConversation(conversation.id)}
                        data-testid="conversation-history-item"
                        className="min-w-0 flex-1 text-left focus:outline-none"
                      >
                        <span
                          className={cn(
                            "block truncate text-[12.5px] font-medium",
                            active ? "text-emerald-950" : "text-slate-700",
                          )}
                        >
                          {conversation.title || "Untitled conversation"}
                        </span>
                        <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.08em] text-slate-500">
                          {formatConversationDate(conversation.updatedAt)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(event) => void removeConversation(event, conversation.id)}
                        aria-label={`Delete conversation: ${conversation.title || "Untitled conversation"}`}
                        className="rounded-lg p-1.5 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 focus:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {historyError ? (
            <div className="mx-2 mt-3 rounded-[14px] border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-800">
              {historyError}
            </div>
          ) : null}
        </div>

        <div className="border-t border-slate-900/[0.07] px-4 py-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.13em] text-slate-500">
            {!voice.ready
              ? "Checking voice capabilities…"
              : voice.provider
                ? `Voice · ${voice.provider}`
                : "Text conversation · No speech capability detected"}
          </p>
          {identityMode === "local-workspace" || (identityMode && !authenticated) ? (
            <Link
              href="/login"
              className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-800 transition hover:text-emerald-950"
            >
              Sign in for persistent account history
              <ArrowUpRight size={12} />
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh min-h-[560px] flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#ffffff_0%,#f7faf9_42%,#edf3f1_100%)] text-slate-900">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-[-22rem] h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-emerald-200/14 blur-3xl" />
        <div className="absolute bottom-[-20rem] right-[-10rem] h-[34rem] w-[34rem] rounded-full bg-slate-300/18 blur-3xl" />
        <div className="absolute left-[-12rem] top-1/3 h-[26rem] w-[26rem] rounded-full bg-champagne-200/20 blur-3xl" />
      </div>
      {!hasStarted ? <WelcomeBrainBackdrop /> : null}

      <header className="relative z-30 flex h-[66px] shrink-0 items-center justify-between gap-3 border-b border-slate-900/[0.07] bg-white/78 px-4 backdrop-blur-2xl sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="CORTEX AI">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-[14px] border border-emerald-500/20 bg-white/88 shadow-[0_12px_26px_-18px_rgba(16,185,129,0.65)]">
              <Sparkles size={16} className="text-emerald-600" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-champagne-400 ring-2 ring-white" />
            </span>
            <span className="hidden sm:block">
              <span className="block text-[13px] font-semibold tracking-[0.18em] text-slate-900">
                CORTEX AI
              </span>
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-slate-500">
                Concierge
              </span>
            </span>
          </Link>
          {hasStarted ? (
            <span className="hidden h-6 w-px bg-slate-200/80 md:block" />
          ) : null}
          {hasStarted ? (
            <p className="hidden min-w-0 truncate text-[12.5px] font-medium text-slate-500 md:block">
              {activeTitle || "New conversation"}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <span
            title={modelConfigured ? runtimeStatus?.model.model ?? undefined : runtimeError ?? "Checking"}
            className={cn(
              "hidden items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.09em] sm:inline-flex",
              modelConfigured
                ? "border-emerald-500/20 bg-emerald-50/80 text-emerald-800"
                : runtimeStatus === null && !runtimeError
                  ? "border-slate-900/[0.08] bg-white/70 text-slate-500"
                  : "border-amber-300/60 bg-amber-50/85 text-amber-800",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                modelConfigured
                  ? "bg-emerald-500"
                  : runtimeStatus === null && !runtimeError
                    ? "animate-pulse bg-slate-300"
                    : "bg-amber-500",
              )}
            />
            {modelConfigured
              ? "Live model"
              : runtimeStatus === null && !runtimeError
                ? "Checking"
                : "Model not connected"}
          </span>

          {sortedConversations.length > 0 || hasStarted ? (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Open conversation history"
              data-testid="concierge-history-toggle"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-slate-900/[0.08] bg-white/70 text-slate-500 transition hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 lg:hidden"
            >
              <History size={15} />
            </button>
          ) : null}

          <Link
            href="/"
            data-testid="return-central-brain"
            className="cortex-button-secondary !shrink-0 !px-3.5 !py-2 !text-[12px]"
          >
            <ArrowLeft size={13} />
            <span>Return to Central Brain</span>
          </Link>
        </div>
      </header>

      {historyOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close conversation history"
            onClick={() => setHistoryOpen(false)}
            className="absolute inset-0 bg-slate-950/20 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 right-0 w-[min(90vw,336px)] border-l border-slate-900/[0.09] bg-white/95 shadow-2xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close conversation history"
              className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-slate-500 transition hover:text-slate-900"
            >
              <X size={15} />
            </button>
            {renderHistoryPanel()}
          </div>
        </div>
      ) : null}

      {runtimeStatus && !runtimeStatus.model.configured ? (
        <div
          role="status"
          data-testid="concierge-model-status"
          className="relative z-20 flex shrink-0 items-start justify-center gap-2 border-b border-amber-200/60 bg-amber-50/75 px-4 py-2 text-[11.5px] leading-relaxed text-amber-900 backdrop-blur"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>
            Live model not connected. Set{" "}
            <span className="font-mono text-[10.5px]">
              {runtimeStatus.model.missing.length > 0
                ? runtimeStatus.model.missing.join(", ")
                : "the configured model credentials"}
            </span>{" "}
            in Settings → Environment variables, then refresh. Concierge will not simulate a response.
          </span>
        </div>
      ) : null}

      {runtimeError && !runtimeStatus ? (
        <div
          role="status"
          className="relative z-20 flex shrink-0 items-center justify-center gap-2 border-b border-slate-900/[0.07] bg-white/65 px-4 py-2.5 text-[12px] text-slate-500 backdrop-blur"
        >
          <AlertTriangle size={13} />
          Connection status could not be verified: {runtimeError}
        </div>
      ) : null}

      <div className="relative z-10 flex min-h-0 flex-1">
        {hasStarted || sortedConversations.length > 0 ? (
          <div className="hidden w-[296px] shrink-0 border-r border-slate-900/[0.07] lg:block">
            {renderHistoryPanel()}
          </div>
        ) : null}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!hasStarted ? (
            <section className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-5 py-10 sm:px-8">
              <div className="mx-auto w-full max-w-5xl text-center">
                <div className="mb-7 flex items-center justify-center gap-3">
                  <span className="h-px w-9 bg-gradient-to-r from-transparent to-champagne-500" />
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-champagne-700">
                    CORTEX Concierge
                  </span>
                  <span className="h-px w-9 bg-gradient-to-l from-transparent to-champagne-500" />
                </div>

                <h1
                  data-testid="concierge-welcome-heading"
                  className="mx-auto text-balance text-[clamp(2.7rem,12.5vw,5rem)] font-semibold leading-[0.9] tracking-[-0.055em] text-slate-900 sm:text-[clamp(4.25rem,9vw,7rem)] lg:text-[clamp(5.5rem,9vw,8.75rem)]"
                >
                  WELCOME TO CORTEX AI
                </h1>
                <p className="mx-auto mt-6 max-w-2xl text-balance text-[16px] leading-relaxed text-slate-600 sm:text-[18px]">
                  Your intelligence starts here. What would you like to investigate?
                </p>

                <form
                  onSubmit={submitCurrent}
                  data-testid="concierge-welcome-form"
                  className="mx-auto mt-9 w-full max-w-2xl rounded-[30px] border border-white/90 bg-white/84 p-3 shadow-[0_34px_80px_-48px_rgba(15,23,42,0.44),inset_0_1px_0_rgba(255,255,255,0.98)] backdrop-blur-2xl transition focus-within:border-emerald-500/25 focus-within:ring-4 focus-within:ring-emerald-500/[0.07]"
                >
                  <div className="flex items-end gap-2">
                    <span className="mb-2 ml-2.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/15">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    <label htmlFor="concierge-welcome-input" className="sr-only">
                      Message CORTEX
                    </label>
                    <textarea
                      ref={composerRef}
                      id="concierge-welcome-input"
                      data-testid="concierge-input"
                      rows={1}
                      value={draft}
                      onChange={(event) => {
                        setDraft(event.target.value);
                        resizeComposer(event.target);
                      }}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Message CORTEX..."
                      autoComplete="off"
                      maxLength={MAX_MESSAGE_LENGTH}
                      disabled={pending}
                      className="composer-textarea min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60"
                    />
                    {voice.inputAvailable && !pending ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (voice.listening) voice.stopListening();
                          else void voice.startListening();
                        }}
                        aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
                        aria-pressed={voice.listening}
                        title={
                          voice.listening
                            ? "Listening — click to finish"
                            : "Speak your question"
                        }
                        data-testid="concierge-welcome-voice"
                        className={cn(
                          "mb-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20",
                          voice.listening
                            ? "border-emerald-500/35 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/15"
                            : "border-slate-300/80 bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        {voice.listening ? (
                          <Square size={12} fill="currentColor" />
                        ) : (
                          <Mic size={16} />
                        )}
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      aria-label="Send message to CORTEX"
                      data-testid="concierge-send-button"
                      disabled={!draft.trim() || pending}
                      className="mb-0.5 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[14px] bg-slate-900 px-4 text-[12.5px] font-semibold text-white shadow-[0_16px_30px_-18px_rgba(15,23,42,0.85)] transition hover:bg-slate-800 active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {pending ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={16} />}
                      <span className="hidden sm:inline">{pending ? "Sending" : "Send"}</span>
                    </button>
                  </div>
                </form>
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-slate-500"
                >
                  {voice.listening
                    ? "Listening — speak your question"
                    : "Enter to send · Shift + Enter for a new line"}
                </p>

                {notice ? (
                  <div
                    role="status"
                    className="mx-auto mt-5 flex max-w-xl items-start justify-center gap-2 rounded-[16px] border border-slate-900/[0.08] bg-white/70 px-4 py-2.5 text-[12px] text-slate-500 backdrop-blur"
                  >
                    <span>{notice}</span>
                    <button
                      type="button"
                      onClick={() => setNotice(null)}
                      aria-label="Dismiss notice"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : null}

                {renderVoiceError()}

                <div className="mx-auto mt-9 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-[11.5px]">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5",
                      modelConfigured
                        ? "border-emerald-500/20 bg-emerald-50/70 text-emerald-800"
                        : "border-slate-900/[0.08] bg-white/55 text-slate-500",
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        modelConfigured ? "bg-emerald-500" : "bg-slate-300",
                      )}
                    />
                    {modelConfigured
                      ? `Live model · ${runtimeStatus?.model.model ?? runtimeStatus?.model.provider ?? "connected"}`
                      : runtimeStatus === null && !runtimeError
                        ? "Checking model connection"
                        : "Live model not connected"}
                  </span>
                  <span className="rounded-full border border-slate-900/[0.08] bg-white/55 px-3 py-1.5 text-slate-500">
                    {persistenceLabel}
                  </span>
                  {sortedConversations.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white/65 px-3 py-1.5 text-slate-600 transition hover:border-emerald-500/25 hover:text-slate-900 lg:hidden"
                    >
                      <History size={12} />
                      {sortedConversations.length} saved{" "}
                      {sortedConversations.length === 1 ? "conversation" : "conversations"}
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : (
            <section className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between gap-3 border-b border-slate-900/[0.07] bg-white/50 px-4 py-3.5 backdrop-blur sm:px-7">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold tracking-[-0.01em] text-slate-800">
                    {activeTitle || "New conversation"}
                  </p>
                  <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-slate-500">
                    CORTEX Concierge · Shared Intelligence Runtime
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewConversation}
                  className="cortex-button-secondary !shrink-0 !px-3.5 !py-2 !text-[12px]"
                >
                  <MessageSquarePlus size={13} />
                  <span className="hidden sm:inline">New conversation</span>
                </button>
              </div>

              <div
                data-testid="concierge-message-list"
                className="min-h-0 flex-1 overflow-y-auto px-4 py-7 sm:px-7"
              >
                <div className="mx-auto w-full max-w-3xl space-y-5">
                  {messages.map((message) => {
                    const isUser = message.role === "user";
                    return (
                      <div
                        key={message.id}
                        data-testid={`message-${message.role}`}
                        className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}
                      >
                        <div
                          className={cn(
                            "relative max-w-[92%] sm:max-w-[84%]",
                            isUser ? "items-end" : "items-start",
                          )}
                        >
                          {!isUser ? (
                            <div className="mb-1.5 flex items-center gap-2 px-1">
                              <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/15">
                                <Sparkles size={11} />
                              </span>
                              <span className="text-[12px] font-semibold tracking-[0.01em] text-slate-700">
                                CORTEX
                              </span>
                              {message.verified ? (
                                <span
                                  title="Checked by the CORTEX runtime"
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/15 bg-emerald-50/60 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-emerald-700"
                                >
                                  <Check size={9} />
                                  Verified
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          <div
                            className={cn(
                              "rounded-[22px] border px-4 py-3.5 shadow-[0_18px_40px_-32px_rgba(15,23,42,0.38)] backdrop-blur",
                              isUser
                                ? "rounded-br-md border-slate-900/10 bg-slate-900 text-[14.5px] leading-[1.7] text-white sm:text-[15px]"
                                : "rounded-bl-md border-slate-900/[0.07] bg-white/86 text-[14px] leading-[1.7] text-slate-600 sm:text-[14.5px]",
                            )}
                          >
                            {isUser ? (
                              <p className="whitespace-pre-wrap break-words">{message.content}</p>
                            ) : (
                              <MessageBody content={message.content} />
                            )}
                            {!isUser && message.evidence?.length ? (
                              <EvidenceList evidence={message.evidence} />
                            ) : null}
                          </div>

                          <div
                            className={cn(
                              "mt-1.5 flex items-center gap-2 px-1 text-[11px] text-slate-500",
                              isUser ? "justify-end" : "justify-start",
                            )}
                          >
                            {isUser ? (
                              <Link
                                href={`/cortex/market?question=${encodeURIComponent(message.content.slice(0, 3000))}`}
                                className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-emerald-700 transition hover:text-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                              >
                                Investigate with 7 systems <ArrowUpRight size={11} />
                              </Link>
                            ) : null}
                            <span>{formatTime(message.createdAt)}</span>
                            {!isUser ? (
                              <button
                                type="button"
                                onClick={() => void copyMessage(message)}
                                aria-label="Copy CORTEX response"
                                data-testid="copy-response"
                                className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 transition hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                              >
                                {copiedId === message.id ? (
                                  <>
                                    <Check size={11} /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy size={11} /> Copy
                                  </>
                                )}
                              </button>
                            ) : null}
                            {!isUser && voice.outputAvailable ? (
                              <button
                                type="button"
                                onClick={() => voice.toggleSpeak(message.id, message.content)}
                                aria-label={
                                  voice.speaking && voice.speakingMessageId === message.id
                                    ? "Stop reading CORTEX response aloud"
                                    : "Read CORTEX response aloud"
                                }
                                aria-pressed={voice.speaking && voice.speakingMessageId === message.id}
                                data-testid="read-response-aloud"
                                className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 transition hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                              >
                                {voice.speaking && voice.speakingMessageId === message.id ? (
                                  <>
                                    <Square size={9} fill="currentColor" /> Stop
                                  </>
                                ) : (
                                  <>
                                    <Volume2 size={11} /> Listen
                                  </>
                                )}
                              </button>
                            ) : null}
                          </div>

                          {failure && failure.forMessageId === message.id ? (
                            <div
                              role="alert"
                              data-testid="concierge-error"
                              className="mt-3 rounded-2xl border border-rose-200/80 bg-rose-50/85 px-3.5 py-3 text-left text-[12.5px] leading-relaxed text-rose-900"
                            >
                              <div className="flex items-start gap-2">
                                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-500" />
                                <div className="min-w-0">
                                  <p className="font-medium">CORTEX could not answer</p>
                                  <p className="mt-1 text-rose-800/85">{failure.message}</p>
                                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void sendMessage(failure.text, {
                                          appendUser: false,
                                          messageId: failure.forMessageId,
                                        })
                                      }
                                      disabled={pending}
                                      data-testid="concierge-retry"
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[11.5px] font-medium text-rose-900 ring-1 ring-rose-200 transition hover:bg-rose-50 disabled:opacity-50"
                                    >
                                      <RotateCcw size={12} />
                                      Retry
                                    </button>
                                    {failure.signInRequired ? (
                                      <Link
                                        href="/login"
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3 py-1.5 text-[11.5px] font-medium text-white"
                                      >
                                        Sign in
                                        <ArrowUpRight size={12} />
                                      </Link>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}

                  {pending ? (
                    <div
                      data-testid="concierge-thinking"
                      className="flex justify-start"
                      role="status"
                    >
                      <div className="rounded-[22px] rounded-bl-md border border-slate-900/[0.07] bg-white/84 px-4 py-3.5 shadow-[0_18px_40px_-32px_rgba(15,23,42,0.38)] backdrop-blur">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/15">
                            <Sparkles size={11} />
                          </span>
                          <span className="flex items-center gap-1.5 text-[12.5px] text-slate-500">
                            CORTEX is thinking
                            <span className="thinking-dots inline-flex gap-1">
                              <span className="h-1 w-1 rounded-full bg-emerald-500" />
                              <span className="h-1 w-1 rounded-full bg-emerald-500" />
                              <span className="h-1 w-1 rounded-full bg-emerald-500" />
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {notice ? (
                    <div
                      role="status"
                      className="mx-auto flex max-w-xl items-center justify-center gap-2 rounded-[16px] border border-slate-900/[0.08] bg-white/70 px-4 py-2.5 text-[12px] text-slate-500"
                    >
                      <span>{notice}</span>
                      <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Dismiss notice"
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : null}
                  {renderVoiceError()}
                  <div ref={endRef} />
                </div>
              </div>

              <div className="shrink-0 px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2 sm:px-7">
                <div className="mx-auto w-full max-w-3xl">
                  <form
                    onSubmit={submitCurrent}
                    data-testid="concierge-chat-form"
                    className="rounded-[28px] border border-white/90 bg-white/86 p-2.5 shadow-[0_24px_60px_-38px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.98)] backdrop-blur-2xl transition focus-within:border-emerald-500/25 focus-within:ring-4 focus-within:ring-emerald-500/[0.07]"
                  >
                    <div className="flex items-end gap-2">
                      <span className="mb-2 ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/15">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      </span>
                      <label htmlFor="concierge-chat-input" className="sr-only">
                        Message CORTEX
                      </label>
                      <textarea
                        ref={composerRef}
                        id="concierge-chat-input"
                        rows={1}
                        value={draft}
                        onChange={(event) => {
                          setDraft(event.target.value);
                          resizeComposer(event.target);
                        }}
                        onKeyDown={handleComposerKeyDown}
                        placeholder="Message CORTEX..."
                        autoComplete="off"
                        maxLength={MAX_MESSAGE_LENGTH}
                        disabled={pending}
                        className="composer-textarea min-h-[42px] min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-[14.5px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60"
                      />
                      {voice.inputAvailable && !pending ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (voice.listening) voice.stopListening();
                            else void voice.startListening();
                          }}
                          aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
                          aria-pressed={voice.listening}
                          title={
                            voice.listening
                              ? "Listening — click to finish"
                              : "Speak your question"
                          }
                          data-testid="concierge-chat-voice"
                          className={cn(
                            "mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20",
                            voice.listening
                              ? "border-emerald-500/35 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/15"
                              : "border-slate-300/80 bg-white text-slate-600 hover:bg-slate-50",
                          )}
                        >
                          {voice.listening ? (
                            <Square size={12} fill="currentColor" />
                          ) : (
                            <Mic size={15} />
                          )}
                        </button>
                      ) : null}
                      {pending ? (
                        <button
                          type="button"
                          onClick={() => abortRef.current?.abort()}
                          aria-label="Stop response"
                          data-testid="concierge-stop-button"
                          className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300/80 bg-white text-slate-600 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
                        >
                          <Square size={13} fill="currentColor" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          aria-label="Send message to CORTEX"
                          data-testid="concierge-chat-send"
                          disabled={!draft.trim()}
                          className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-[0_14px_26px_-18px_rgba(15,23,42,0.85)] transition hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowUp size={16} />
                        </button>
                      )}
                    </div>
                  </form>
                  <p
                    role="status"
                    aria-live="polite"
                    className="mt-2.5 text-center font-mono text-[9.5px] uppercase tracking-[0.15em] text-slate-500"
                  >
                    {voice.listening
                      ? "Listening — speak your question · Click the microphone to finish"
                      : "Enter to send · Shift + Enter for a new line · Education & analysis, not professional advice"}
                  </p>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
