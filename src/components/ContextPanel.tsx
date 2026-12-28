"use client";

import {
  CheckCircle2,
  CircleDashed,
  Crosshair,
  Lock,
} from "lucide-react";
import { getSystem, type SystemId } from "@/lib/systems";

const STATUS: { label: string; built: boolean }[] = [
  { label: "Visual interface", built: true },
  { label: "3D brain environment", built: true },
  { label: "Concierge AI engine", built: false },
  { label: "Intelligence systems", built: false },
  { label: "Live property data", built: false },
];

type ContextPanelProps = {
  selected: SystemId;
  onRecenter: () => void;
};

export function ContextPanel({ selected, onRecenter }: ContextPanelProps) {
  const system = getSystem(selected);
  const Icon = system.icon;

  return (
    <aside
      data-testid="context-panel"
      data-selected-system={system.id}
      className="relative z-30 flex flex-col gap-3 border-t border-white/85 bg-white/55 p-4 backdrop-blur-2xl xl:min-h-0 xl:border-l xl:border-t-0 xl:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="label-mono">Context</span>
        <button
          type="button"
          onClick={onRecenter}
          data-testid="recenter-button"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/95 bg-white/80 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.18em] text-slate-500 shadow-sm transition hover:text-emerald-700"
        >
          <Crosshair size={11} />
          Recenter
        </button>
      </div>

      <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        <section
          key={system.id}
          data-testid="system-detail"
          className="glass-panel animate-rise rounded-2xl p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-[0_10px_20px_-12px_rgba(15,23,42,0.7)]">
              <Icon size={17} strokeWidth={1.6} />
            </span>
            <span className="rounded-full border border-champagne-400/50 bg-champagne-200/45 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.2em] text-champagne-700">
              System {system.numeral}
            </span>
          </div>
          <h2
            data-testid="context-system-name"
            className="mt-3 text-[15px] font-semibold tracking-[-0.01em] text-slate-900"
          >
            {system.name}
          </h2>
          <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.24em] text-emerald-700/80">
            {system.domain} domain
          </div>
          <p className="mt-2.5 text-[12.5px] leading-[1.6] text-slate-600">
            {system.description}
          </p>
        </section>

        <section className="glass-panel rounded-2xl p-4">
          <div className="label-mono">What it will examine</div>
          <ul className="mt-2.5 space-y-2">
            {system.signals.map((sig) => (
              <li
                key={sig}
                className="flex items-start gap-2 text-[12px] leading-snug text-slate-600"
              >
                <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rotate-45 rounded-[1px] border border-emerald-600/60 bg-emerald-500/15" />
                {sig}
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="label-mono">Stage 01 status</div>
            <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.16em] text-champagne-700">
              <Lock size={9} />
              Prototype
            </span>
          </div>
          <ul className="mt-3 space-y-2">
            {STATUS.map((s) => (
              <li
                key={s.label}
                className="flex items-center justify-between gap-2 text-[11.5px] text-slate-600"
              >
                <span>{s.label}</span>
                {s.built ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-emerald-700">
                    <CheckCircle2 size={11} />
                    Built
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
                    <CircleDashed size={11} />
                    Not built
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-slate-900/[0.06] pt-2.5 text-[11px] leading-relaxed text-slate-500">
            This is the visual interface only. The brain is a rendered 3D
            model; no intelligence is processed and no answers are generated.
          </p>
        </section>
      </div>
    </aside>
  );
}
