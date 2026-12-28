"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { cn } from "@/lib/cn";
import { CORTEX_ROUTES } from "@/navigation/routes";
import { useCortexSession } from "@/state/CortexSession";
import { WelcomeBackdrop } from "./WelcomeBackdrop";

const ENTER_TRANSITION_MS = 180;

export function WelcomeExperience() {
  const router = useRouter();
  const { enterCortex } = useCortexSession();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const handleEnter = () => {
    if (leaving) return;
    enterCortex();
    setLeaving(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      router.push(CORTEX_ROUTES.environment);
    }, ENTER_TRANSITION_MS);
  };

  return (
    <main
      data-testid="welcome-screen"
      className={cn(
        "animate-page-in relative flex min-h-dvh flex-col overflow-hidden bg-[#f4f6f8] text-slate-900 transition-[opacity,transform] duration-200 ease-out",
        leaving && "translate-y-[-4px] opacity-0",
      )}
    >
      <WelcomeBackdrop />

      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/60 px-5 sm:px-8">
        <Link
          href={CORTEX_ROUTES.brain}
          aria-label="CORTEX AI — return to central brain"
          className="flex items-center gap-2.5"
        >
          <CortexMark className="h-8 w-8" />
          <span className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.28em] text-slate-800">
            CORTEX <span className="text-emerald-600">AI</span>
          </span>
        </Link>
        <div className="flex items-center gap-2.5 font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400 sm:text-[9px]">
          <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Entry experience
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-12 text-center sm:px-8">
        <div className="animate-welcome relative flex h-[74px] w-[74px] items-center justify-center rounded-full border border-white/90 bg-white/75 shadow-[0_18px_50px_-24px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl">
          <span className="absolute -inset-2 rounded-full border border-emerald-500/15" />
          <span className="absolute -inset-4 rounded-full border border-dashed border-slate-300/55" />
          <CortexMark className="relative h-11 w-11" />
          <span className="absolute -right-0.5 top-1 h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-white/80" />
        </div>

        <p className="animate-welcome animate-welcome-1 mt-7 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.25em] text-slate-500 sm:text-[10.5px]">
          <span className="h-1 w-1 rotate-45 bg-champagne-500" />
          Property intelligence operating environment
          <span className="h-1 w-1 rotate-45 bg-champagne-500" />
        </p>

        <h1 className="animate-welcome animate-welcome-2 mt-6 max-w-[980px] text-[clamp(2.2rem,7.2vw,5.6rem)] font-semibold uppercase leading-[1.02] tracking-[0.07em] text-slate-900">
          <span className="block">WELCOME TO</span>
          <span className="block">
            CORTEX <span className="text-emerald-600">AI</span>
          </span>
        </h1>

        <div className="animate-welcome animate-welcome-3 mt-7 flex items-center gap-3">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-champagne-400/70" />
          <span className="h-1.5 w-1.5 rotate-45 bg-champagne-500" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-champagne-400/70" />
        </div>

        <p
          data-testid="welcome-supporting-text"
          className="animate-welcome animate-welcome-4 mt-7 max-w-[660px] text-balance text-[16px] font-normal leading-[1.65] text-slate-600 sm:text-[18.5px]"
        >
          Your intelligent operating environment for property investment,
          development and operations.
        </p>

        <p className="animate-welcome animate-welcome-5 mt-4 max-w-[520px] text-[12.5px] leading-[1.75] text-slate-500 sm:text-[13px]">
          One considered entrance to seven dedicated intelligence systems. Each
          room is being prepared as an independent workspace within a shared
          CORTEX environment.
        </p>

        <div className="animate-welcome animate-welcome-6 mt-10 flex flex-col items-center">
          <button
            type="button"
            data-testid="enter-cortex-button"
            onClick={handleEnter}
            disabled={leaving}
            className="group inline-flex items-center gap-4 rounded-full border border-slate-900/10 bg-slate-900 px-7 py-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.2em] text-white shadow-[0_24px_50px_-22px_rgba(15,23,42,0.7),0_0_0_1px_rgba(255,255,255,0.06)_inset] transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-[0_28px_60px_-24px_rgba(5,150,105,0.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500 active:translate-y-0 disabled:cursor-wait"
          >
            <span>ENTER CORTEX</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 transition duration-300 group-hover:translate-x-0.5 group-hover:bg-emerald-400 group-hover:text-slate-950">
              <ArrowRight size={14} strokeWidth={2} />
            </span>
          </button>
          <span className="mt-4 font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400">
            Open the operating environment
          </span>
        </div>
      </section>

      <footer className="relative z-10 flex shrink-0 flex-col items-center justify-between gap-2 border-t border-slate-200/60 px-6 py-4 font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-400 sm:flex-row sm:px-8">
        <span>CORTEX AI · Operating environment foundation</span>
        <span className="flex items-center gap-2">
          <ShieldCheck size={11} strokeWidth={1.6} />
          Visual interface · No AI connected
        </span>
      </footer>
    </main>
  );
}
