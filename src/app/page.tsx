"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { ContextPanel } from "@/components/ContextPanel";
import { BrainStage } from "@/components/BrainStage";
import { ConciergeBar } from "@/components/ConciergeBar";
import { IntelligenceResponse } from "@/components/cortex/IntelligenceResponse";
import { IntelligenceSection } from "@/components/home/IntelligenceSection";
import { createBrainControl, type BrainControl } from "@/lib/brain/control";
import {
  askCortex,
  CortexClientError,
  getCortexStatus,
  type CortexAskResponse,
  type CortexRuntimeStatus,
} from "@/lib/cortex/client";
import {
  EXAMPLE_QUESTIONS,
  SYSTEMS,
  getSystem,
  type ExampleQuestion,
  type SystemId,
} from "@/lib/systems";
import { cn } from "@/lib/cn";
import { useCortexSession } from "@/state/CortexSession";

const DESKTOP_QUERY = "(min-width: 1280px)";

export default function CortexAIPage() {
  const router = useRouter();
  const {
    selectedSystem: selected,
    setSelectedSystem: setSelected,
    query,
    setQuery,
  } = useCortexSession();
  const [notice, setNotice] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState<CortexRuntimeStatus | null>(
    null,
  );
  const [asked, setAsked] = useState<string | null>(null);
  const [response, setResponse] = useState<CortexAskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const [pending, setPending] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>(
    undefined,
  );

  const control = useRef<BrainControl | null>(null);
  if (!control.current) control.current = createBrainControl();
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const desktopRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const apply = () => {
      desktopRef.current = mq.matches;
      setIsDesktop(mq.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const c = control.current;
    if (c) c.recenterRequested = true;
  }, [isDesktop]);

  useEffect(() => {
    const controller = new AbortController();
    getCortexStatus(controller.signal)
      .then((status) => setRuntimeStatus(status))
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        // Signed-out or unavailable status is reported as unknown in the panel.
        setRuntimeStatus(null);
      });
    return () => controller.abort();
  }, []);

  const handleSelectSystem = useCallback(
    (id: SystemId) => {
      setSelected(id);
    },
    [setSelected],
  );

  const handleAsk = useCallback(
    (q: ExampleQuestion) => {
      setSelected(q.systemId);
      setQuery(q.text);
      setNotice(
        `Example prompt from ${getSystem(q.systemId).name} loaded into Concierge. Press Send to ask the shared CORTEX Intelligence Runtime.`,
      );
      const target = desktopRef.current
        ? desktopInputRef.current
        : mobileInputRef.current;
      requestAnimationFrame(() => target?.focus());
    },
    [setSelected, setQuery],
  );

  const handleOpenWelcome = useCallback(() => {
    router.push("/welcome");
  }, [router]);

  const dismissAnswer = useCallback(() => {
    setResponse(null);
    setError(null);
    setSignInRequired(false);
    setAsked(null);
  }, []);

  const handleSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const text = query.trim();
      if (!text) {
        setNotice(
          "Start with an example question bubble, or type a question for CORTEX below.",
        );
        return;
      }
      if (pending) return;

      setNotice(null);
      setAsked(text);
      setResponse(null);
      setError(null);
      setSignInRequired(false);
      setPending(true);

      void (async () => {
        try {
          const result = await askCortex({
            message: text,
            surface: "concierge",
            ...(conversationId ? { conversationId } : {}),
          });
          setResponse(result);
          setConversationId(result.conversationId);
          setQuery("");
        } catch (caught) {
          if (caught instanceof CortexClientError) {
            setError(caught.message);
            setSignInRequired(caught.signInRequired);
          } else {
            setError("CORTEX could not complete this request. Try again.");
          }
        } finally {
          setPending(false);
        }
      })();
    },
    [query, pending, conversationId, setQuery],
  );

  const handleRecenter = useCallback(() => {
    const c = control.current;
    if (c) c.recenterRequested = true;
  }, []);

  const answerPanel =
    pending || response || error ? (
      <IntelligenceResponse
        loading={pending}
        response={response}
        error={error}
        signInRequired={signInRequired}
        question={asked}
        onDismiss={dismissAnswer}
        compact
      />
    ) : null;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#f4f6f8] text-slate-900 antialiased">
      <Header />

      <section
        data-testid="brain-hero"
        className="relative flex min-h-[100dvh] flex-col overflow-hidden xl:h-[calc(100dvh-65px)] xl:min-h-[620px]"
      >
      <div className="relative flex min-h-0 flex-1 flex-col xl:flex-row">
        <Sidebar
          selected={selected}
          onSelect={handleSelectSystem}
          onRecenter={handleRecenter}
        />

        <main className="flex min-h-0 w-full flex-col xl:w-auto xl:min-w-0 xl:flex-1">
          <div className="relative h-[56svh] min-h-[440px] w-full shrink-0 xl:h-auto xl:min-h-0 xl:flex-1">
            <BrainStage
              selected={selected}
              onSelectSystem={handleSelectSystem}
              onAsk={handleAsk}
              onOpenWelcome={handleOpenWelcome}
              control={control}
              isDesktop={isDesktop}
              query={query}
              onQueryChange={setQuery}
              notice={notice}
              onDismissNotice={() => setNotice(null)}
              onSubmit={handleSubmit}
              inputRef={desktopInputRef}
              pending={pending}
              answerPanel={answerPanel}
            />
          </div>

          {/* below-desktop decks: systems, example questions, concierge */}
          <div
            data-testid="mobile-decks"
            className="thin-scroll w-full shrink-0 border-t border-slate-900/[0.06] bg-white/55 backdrop-blur-2xl xl:hidden"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-7 pt-5">
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-slate-900">
                  Seven intelligence systems
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
                  Master Accountant remains the dedicated accounting workspace.
                  Concierge and CORTEX use the shared runtime; other specialist
                  workspaces remain future development areas.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {SYSTEMS.map((s) => {
                  const Icon = s.icon;
                  const active = selected === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectSystem(s.id)}
                      aria-pressed={active}
                      data-testid={`deck-system-${s.id}`}
                      className={cn(
                        "flex min-h-[58px] items-center gap-2.5 rounded-[18px] border p-3 text-left transition duration-200",
                        active
                          ? "border-emerald-600/35 bg-white shadow-[0_12px_26px_-20px_rgba(5,150,105,0.55)]"
                          : "border-slate-900/[0.06] bg-white/65 hover:-translate-y-px hover:bg-white hover:shadow-[0_12px_26px_-22px_rgba(15,23,42,0.35)]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px]",
                          active
                            ? "bg-emerald-600 text-white shadow-[0_8px_18px_-12px_rgba(5,150,105,0.7)]"
                            : "bg-white text-slate-500 shadow-[0_6px_16px_-12px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.05]",
                        )}
                      >
                        <Icon size={15} strokeWidth={1.6} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-mono text-[8.5px] font-medium uppercase tracking-[0.15em] text-champagne-700">
                          System {s.numeral}
                        </span>
                        <span className="mt-0.5 block text-[12px] font-medium leading-tight text-slate-800">
                          {s.name}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-slate-900">
                  Example questions
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
                  Tap an example to load it into Concierge, then press Send to ask.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleAsk(q)}
                    data-testid={`deck-question-${q.id}`}
                    className="inline-flex min-h-[42px] max-w-full items-center gap-2 rounded-[15px] border border-slate-900/[0.07] bg-white/75 px-3.5 py-2.5 text-left text-[12.5px] font-medium leading-snug text-slate-700 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.35)] transition duration-200 hover:-translate-y-px hover:border-emerald-600/20 hover:bg-white"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    {q.text}
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <ConciergeBar
                  inputId="concierge-input-mobile"
                  inputRef={mobileInputRef}
                  value={query}
                  onChange={setQuery}
                  onSubmit={handleSubmit}
                  notice={notice}
                  onDismissNotice={() => setNotice(null)}
                  pending={pending}
                />
                {!isDesktop && answerPanel ? (
                  <div data-interactive="true" className="pt-1">
                    {answerPanel}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </main>

        <div className="w-full xl:flex xl:min-h-0 xl:w-[356px] xl:shrink-0">
          <ContextPanel
            selected={selected}
            onRecenter={handleRecenter}
            runtimeStatus={runtimeStatus}
          />
        </div>
      </div>
      </section>

      <IntelligenceSection />
    </div>
  );
}
