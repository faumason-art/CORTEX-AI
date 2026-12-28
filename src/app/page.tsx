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
import { IntelligenceSection } from "@/components/home/IntelligenceSection";
import { createBrainControl, type BrainControl } from "@/lib/brain/control";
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
      setNotice(`Example prompt from ${getSystem(q.systemId).name}. Concierge AI is not connected yet, so no answer is generated. Use Master Accountant for accounting research, calculations and document analysis.`);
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

  const handleSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const text = query.trim();
      if (!text) {
        setNotice(
          "Start with an example question bubble, or type a preview question below.",
        );
        return;
      }
      setNotice("Concierge AI is not connected yet, so no analysis was produced or sent. Use Master Accountant for determininistic accounting calculations, research and document analysis.");
    },
    [query],
  );

  const handleRecenter = useCallback(() => {
    const c = control.current;
    if (c) c.recenterRequested = true;
  }, []);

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
            />
          </div>

          {/* below-desktop decks: systems, example questions, concierge */}
          <div
            data-testid="mobile-decks"
            className="thin-scroll w-full shrink-0 border-t border-white/85 bg-white/45 backdrop-blur-2xl xl:hidden"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-4 pb-6">
              <div>
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-slate-900">
                  Seven intelligence systems
                </h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  Master Accountant is operational. The other six systems are
                  planned development areas, not operational yet.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                        "flex items-center gap-2 rounded-2xl border p-2.5 text-left transition",
                        active
                          ? "border-emerald-600/40 bg-white shadow-[0_10px_24px_-16px_rgba(5,150,105,0.6)]"
                          : "border-white/90 bg-white/60 hover:bg-white/85",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                          active
                            ? "bg-emerald-600 text-white"
                            : "bg-white text-slate-500 shadow-sm",
                        )}
                      >
                        <Icon size={15} strokeWidth={1.6} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-mono text-[7px] uppercase tracking-[0.22em] text-champagne-700">
                          System {s.numeral}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] font-medium leading-tight text-slate-800">
                          {s.name}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-slate-900">
                  Example questions
                </h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  Prompts only — tap one to preview it in the Concierge input.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleAsk(q)}
                    data-testid={`deck-question-${q.id}`}
                    className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/95 bg-white/70 px-3 py-2 text-left text-[11.5px] font-medium text-slate-700 shadow-[0_10px_24px_-20px_rgba(15,23,42,0.4)] transition hover:bg-white"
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
                />
              </div>
            </div>
          </div>
        </main>

        <div className="w-full xl:flex xl:min-h-0 xl:w-[356px] xl:shrink-0">
          <ContextPanel selected={selected} onRecenter={handleRecenter} />
        </div>
      </div>
      </section>

      <IntelligenceSection />
    </div>
  );
}
