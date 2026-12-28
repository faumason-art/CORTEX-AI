"use client";

import { Lock } from "lucide-react";
import { CortexMark } from "./CortexMark";
import { cn } from "@/lib/cn";

const NAV = [
  { label: "Intelligence Space", active: true },
  { label: "Portfolio", active: false },
  { label: "Reports", active: false },
];

export function Header() {
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/85 bg-white/65 px-4 backdrop-blur-2xl sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <CortexMark className="h-9 w-9 shrink-0 drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]" />
        <div className="min-w-0 leading-none">
          <div className="whitespace-nowrap text-[15px] font-semibold tracking-[0.24em] text-slate-900">
            CORTEX<span className="text-emerald-600"> AI</span>
          </div>
          <div className="mt-1.5 truncate font-mono text-[8px] uppercase tracking-[0.3em] text-slate-400">
            Property Intelligence
          </div>
        </div>
      </div>

      <nav
        aria-label="Primary"
        className="hidden items-center gap-1 rounded-full border border-white/90 bg-white/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-16px_rgba(15,23,42,0.3)] backdrop-blur-lg md:flex"
      >
        {NAV.map((item) =>
          item.active ? (
            <span
              key={item.label}
              aria-current="page"
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-[12px] font-medium text-slate-900 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.25)] ring-1 ring-slate-900/[0.05]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {item.label}
            </span>
          ) : (
            <button
              key={item.label}
              type="button"
              disabled
              title="Not part of the Stage 01 visual prototype"
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] text-slate-400/80"
            >
              {item.label}
              <Lock size={10} className="opacity-60" />
            </button>
          ),
        )}
      </nav>

      <div className="flex items-center gap-2.5">
        <span
          data-testid="prototype-badge"
          className="hidden items-center gap-2 rounded-full border border-white/95 bg-white/75 px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.2em] text-slate-500 shadow-sm backdrop-blur-md sm:inline-flex"
        >
          <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Visual prototype · Stage 01
        </span>
        <span
          aria-hidden="true"
          title="Visual prototype · Stage 01"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-champagne-400/50 bg-champagne-200/60 sm:hidden"
        >
          <CortexMark className="h-5 w-5" />
        </span>
      </div>
    </header>
  );
}
