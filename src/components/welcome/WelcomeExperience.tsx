"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Calculator, Loader2, RotateCcw } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { IntelligenceResponse } from "@/components/cortex/IntelligenceResponse";
import {
  askCortex,
  CortexClientError,
  type CortexAskResponse,
} from "@/lib/cortex/client";
import { useCortexSession } from "@/state/CortexSession";
import { WelcomeBackdrop } from "./WelcomeBackdrop";

export function WelcomeExperience() {
  const { query, setQuery } = useCortexSession();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [response, setResponse] = useState<CortexAskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const [pending, setPending] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>(
    undefined,
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (!text || pending) {
      inputRef.current?.focus();
      return;
    }

    setPending(true);
    setAsked(text);
    setResponse(null);
    setError(null);
    setSignInRequired(false);

    try {
      const result = await askCortex({
        message: text,
        surface: "cortex",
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
  }

  function resetInput() {
    setResponse(null);
    setError(null);
    setAsked(null);
    setSignInRequired(false);
    setConversationId(undefined);
    setQuery("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <main className="animate-page-in relative flex min-h-dvh flex-col overflow-hidden bg-[#f4f6f8] text-slate-900 antialiased">
      <WelcomeBackdrop />

      <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="CORTEX AI home">
          <CortexMark className="h-8 w-8 drop-shadow-[0_4px_10px_rgba(15,23,42,0.1)]" />
          <span className="text-[14.5px] font-semibold tracking-[0.19em] text-slate-900">
            CORTEX<span className="text-emerald-600"> AI</span>
          </span>
        </Link>
        <Link
          href="/"
          className="cortex-pill min-h-9 px-3.5 text-[11.5px] transition hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
        >
          <span className="text-[10px] text-slate-400">←</span>
          Return to central brain
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 pb-16 pt-4 text-center sm:px-8">
        <div className="relative mb-7 flex h-24 w-24 items-center justify-center rounded-[30px] border border-white/95 bg-white/70 shadow-[0_30px_70px_-40px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl">
          <CortexMark className="h-16 w-16" />
        </div>

        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-champagne-500" />
          <span className="font-mono text-[9px] font-medium uppercase tracking-[0.22em] text-champagne-700">
            Property Intelligence Operating System
          </span>
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-champagne-500" />
        </div>

        <h1 className="mt-5 text-balance text-[34px] font-semibold leading-[1.05] tracking-[-0.045em] text-slate-900 sm:text-[48px] lg:text-[56px]">
          WELCOME TO CORTEX AI
        </h1>
        <p className="mt-4 max-w-xl text-balance text-[15.5px] leading-relaxed text-slate-500 sm:text-[17px]">
          Your intelligence starts here. What would you like to investigate?
        </p>

        <form
          onSubmit={onSubmit}
          className="cortex-panel mt-9 w-full max-w-2xl p-2 transition focus-within:border-emerald-500/25 focus-within:shadow-[0_30px_80px_-46px_rgba(5,150,105,0.4),0_30px_70px_-46px_rgba(15,23,42,0.36)]"
        >
          <div className="flex items-center gap-2">
            <span className="ml-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/15">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <label htmlFor="welcome-cortex-input" className="sr-only">
              Ask CORTEX anything...
            </label>
            <input
              ref={inputRef}
              id="welcome-cortex-input"
              data-testid="welcome-input"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask CORTEX anything..."
              autoComplete="off"
              disabled={pending}
              className="min-w-0 flex-1 bg-transparent px-1.5 py-3 text-[14px] text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60 sm:text-[15px]"
            />
            <button
              type="submit"
              aria-label={pending ? "CORTEX is investigating" : "Send question to CORTEX"}
              data-testid="welcome-send-button"
              disabled={!query.trim() || pending}
              className="cortex-button-primary !min-h-11 !w-auto !rounded-[14px] shrink-0 !px-4 text-[12.5px] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className="hidden sm:inline">{pending ? "Investigating" : "Send"}</span>
              {pending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <ArrowUpRight size={16} />
              )}
            </button>
          </div>
        </form>
        <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.15em] text-slate-500">
          Press Enter to submit · Shared CORTEX Intelligence Runtime · Not professional advice
        </p>

        <div data-testid="welcome-answer-area" className="mt-7 w-full max-w-2xl">
          <IntelligenceResponse
            loading={pending}
            response={response}
            error={error}
            signInRequired={signInRequired}
            question={asked}
            onDismiss={() => {
              setResponse(null);
              setError(null);
              setAsked(null);
            }}
            className="text-left"
          />
          {response ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetInput}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500 transition hover:text-slate-900"
                data-testid="welcome-ask-another"
              >
                <RotateCcw size={12} /> Ask another question
              </button>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/master-accountant"
                  className="cortex-button-primary !min-h-10 !w-auto !rounded-[14px] !px-4 text-[12px]"
                  data-testid="welcome-open-accountant"
                >
                  <Calculator size={14} />
                  Open Master Accountant
                </Link>
                <Link
                  href="/"
                  className="cortex-button-secondary !min-h-10 !w-auto !rounded-[14px] !px-4 text-[12px]"
                >
                  Explore the central brain
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-slate-500">
          <span className="cortex-pill cortex-pill-sm">Specialist agent orchestration</span>
          <span className="cortex-pill cortex-pill-sm">Guarded research &amp; evidence</span>
          <span className="cortex-pill cortex-pill-sm">Property feasibility calculations</span>
        </div>
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 pb-5 font-mono text-[8.5px] uppercase tracking-[0.15em] text-slate-500 sm:px-8">
        <span>CORTEX AI · Personal operating environment</span>
        <span>Education & analysis · Not professional advice</span>
      </footer>
    </main>
  );
}
