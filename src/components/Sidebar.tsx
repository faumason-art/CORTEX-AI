"use client";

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
    <aside className="relative z-30 hidden w-[84px] shrink-0 flex-col items-center border-r border-white/85 bg-white/45 py-5 backdrop-blur-2xl xl:flex">
      <button
        type="button"
        onClick={onRecenter}
        aria-label="Central intelligence environment — recenter the brain"
        title="Central environment · click to recenter"
        className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-[0_14px_28px_-14px_rgba(15,23,42,0.65)] transition hover:bg-slate-800 active:scale-95"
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
                "group relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-300",
                active
                  ? "bg-emerald-600 text-white shadow-[0_12px_24px_-12px_rgba(5,150,105,0.75)]"
                  : "text-slate-400 hover:bg-white hover:text-slate-700",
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
        <span
          aria-hidden="true"
          title="Settings are not part of the Stage 01 visual prototype"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300"
        >
          <Settings size={16} strokeWidth={1.6} />
        </span>
        <span className="rounded-md border border-champagne-400/50 bg-champagne-200/50 px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.18em] text-champagne-700">
          v0.1
        </span>
      </div>
    </aside>
  );
}
