"use client";

import Link from "next/link";
import { Orbit, Settings } from "lucide-react";
import { SYSTEMS, type SystemId } from "@/lib/systems";
import { cn } from "@/lib/cn";

type SidebarProps = {
  selected: SystemId;
  onSelect: (id: SystemId) => void;
  onRecenter: () => void;
};

export function Sidebar({ selected, onSelect, onRecenter }: SidebarProps) {
  return (
    <aside className="relative z-30 hidden w-[84px] shrink-0 flex-col items-center border-r border-slate-900/[0.06] bg-white/55 py-5 shadow-[8px_0_28px_-28px_rgba(15,23,42,0.35)] backdrop-blur-2xl xl:flex">
      <button
        type="button"
        onClick={onRecenter}
        aria-label="Central intelligence environment — recenter the brain"
        title="Central environment · click to recenter"
        className="relative flex h-11 w-11 items-center justify-center rounded-[16px] bg-slate-900 text-white shadow-[0_14px_28px_-14px_rgba(15,23,42,0.65)] transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800 active:translate-y-0 active:scale-95"
      >
        <Orbit size={18} strokeWidth={1.6} />
        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-white" />
      </button>

      <div className="my-4 h-px w-8 bg-slate-900/10" />

      <nav
        aria-label="Intelligence systems"
        className="flex w-full flex-1 flex-col items-center gap-2"
      >
        {SYSTEMS.map((s) => {
          const Icon = s.icon;
          const active = s.id === selected;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              aria-pressed={active}
              aria-label={s.name}
              title={s.name}
              className={cn(
                "group relative flex h-11 w-11 items-center justify-center rounded-[16px] transition-all duration-200",
                active
                  ? "bg-emerald-600 text-white shadow-[0_12px_24px_-12px_rgba(5,150,105,0.75)] ring-1 ring-emerald-700/20"
                  : "text-slate-500 hover:-translate-y-0.5 hover:bg-white hover:text-slate-800 hover:shadow-[0_10px_22px_-18px_rgba(15,23,42,0.45)]",
              )}
            >
              <Icon size={17} strokeWidth={1.6} />
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -left-[22px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-emerald-600"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-3 flex flex-col items-center gap-2.5">
        <Link
          href="/settings"
          aria-label="Open CORTEX settings"
          title="CORTEX settings"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white hover:text-slate-800 hover:shadow-[0_10px_22px_-18px_rgba(15,23,42,0.45)]"
        >
          <Settings size={16} strokeWidth={1.6} />
        </Link>
        <span className="rounded-md border border-champagne-400/50 bg-champagne-200/55 px-2 py-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.14em] text-champagne-700">
          v0.1
        </span>
      </div>
    </aside>
  );
}
