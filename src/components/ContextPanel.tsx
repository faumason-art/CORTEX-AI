"use client";

import {
  CheckCircle2,
  CircleDashed,
  Crosshair,
  Lock,
} from "lucide-react";
import { getSystem, type SystemId } from "@/lib/systems";
import type { CortexRuntimeStatus } from "@/lib/cortex/client";

type StatusState = "ready" | "required" | "unknown" | "planned";

type StatusItem = { label: string; state: StatusState; value: string };

type ContextPanelProps = {
  selected: SystemId;
  onRecenter: () => void;
  runtimeStatus?: CortexRuntimeStatus | null;
};

export function ContextPanel({
  selected,
  onRecenter,
  runtimeStatus = null,
}: ContextPanelProps) {
  const system = getSystem(selected);
  const Icon = system.icon;
  const statusItems: StatusItem[] = [
    { label: "Visual interface", state: "ready", value: "Built" },
    { label: "3D brain environment", state: "ready", value: "Built" },
    { label: "Shared CORTEX & Concierge runtime", state: "ready", value: "Built" },
    {
      label: "Model provider",
      state: !runtimeStatus ? "unknown" : runtimeStatus.model.configured ? "ready" : "required",
      value: !runtimeStatus
        ? "Sign in to view"
        : runtimeStatus.model.configured
          ? runtimeStatus.model.model ?? "Configured"
          : "Keys required",
    },
    {
      label: "Research provider",
      state: !runtimeStatus ? "unknown" : runtimeStatus.research.configured ? "ready" : "required",
      value: !runtimeStatus
        ? "Sign in to view"
        : runtimeStatus.research.configured
          ? `${runtimeStatus.research.approvedSources} approved sources`
          : "Keys required",
    },
    { label: "Persistent workspace storage", state: "planned", value: "In-memory" },
    { label: "Live property data", state: "planned", value: "Not built" },
  ];

  return (
    <aside
      data-testid="context-panel"
      data-selected-system={system.id}
      className="relative z-30 flex flex-col gap-3 border-t border-slate-900/[0.06] bg-white/58 p-4 backdrop-blur-2xl xl:min-h-0 xl:border-l xl:border-t-0 xl:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="label-mono">Context</span>
        <button
          type="button"
          onClick={onRecenter}
          data-testid="recenter-button"
          className="cortex-pill cortex-pill-sm transition hover:border-emerald-600/25 hover:bg-emerald-50/70 hover:text-emerald-700"
        >
          <Crosshair size={11} />
          Recenter
        </button>
      </div>

      <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        <section
          key={system.id}
          data-testid="system-detail"
          className="cortex-panel animate-rise p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-[0_10px_20px_-12px_rgba(15,23,42,0.7)]">
              <Icon size={17} strokeWidth={1.6} />
            </span>
            <span className="cortex-pill cortex-pill-gold cortex-pill-sm">
              System {system.numeral}
            </span>
          </div>
          <h2
            data-testid="context-system-name"
            className="mt-3 text-[16px] font-semibold tracking-[-0.015em] text-slate-900"
          >
            {system.name}
          </h2>
          <div className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-emerald-700/85">
            {system.domain} domain
          </div>
          <p className="mt-2.5 text-[13px] leading-[1.65] text-slate-600">
            {system.description}
          </p>
        </section>

        <section className="cortex-panel-flat p-4">
          <div className="label-mono">What it will examine</div>
          <ul className="mt-2.5 space-y-2">
            {system.signals.map((sig) => (
              <li
                key={sig}
                className="flex items-start gap-2 text-[12.5px] leading-[1.55] text-slate-600"
              >
                <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rotate-45 rounded-[1px] border border-emerald-600/60 bg-emerald-500/15" />
                {sig}
              </li>
            ))}
          </ul>
        </section>

        <section className="cortex-panel-flat p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="label-mono">Intelligence status</div>
            <span className="inline-flex items-center gap-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-champagne-700">
              <Lock size={10} />
              Runtime
            </span>
          </div>
          <ul className="mt-3 space-y-2">
            {statusItems.map((s) => (
              <li
                key={s.label}
                data-testid={`runtime-status-${s.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="flex items-center justify-between gap-3 text-[12px] leading-snug text-slate-600"
              >
                <span>{s.label}</span>
                <span
                  className="inline-flex items-center gap-1.5 text-right font-mono text-[9px] uppercase tracking-[0.1em]"
                  data-state={s.state}
                >
                  {s.state === "ready" ? (
                    <CheckCircle2 size={11} className="text-emerald-700" />
                  ) : (
                    <CircleDashed size={11} />
                  )}
                  <span
                    className={
                      s.state === "ready"
                        ? "text-emerald-700"
                        : s.state === "required"
                          ? "text-champagne-700"
                          : "text-slate-400"
                    }
                  >
                    {s.value}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {runtimeStatus && !runtimeStatus.model.configured ? (
            <p
              data-testid="runtime-model-requirement"
              className="mt-3 rounded-[14px] border border-champagne-500/25 bg-champagne-100/40 px-3 py-2.5 text-[11.5px] leading-relaxed text-champagne-700"
            >
              Model provider not configured in this deployment. Missing or
              invalid server settings:{" "}
              <span className="font-mono text-[9px] tracking-[0.06em]">
                {[
                  ...(runtimeStatus.model.missing ?? []),
                  ...(runtimeStatus.model.invalid ?? []),
                ].join(", ") || runtimeStatus.model.requiredEnv.join(", ")}
              </span>
              .{" "}
              {runtimeStatus.model.warnings?.length
                ? `${runtimeStatus.model.warnings.join(" ")} `
                : ""}
              Add or correct them in Settings → Environment variables. See
              README.md for setup instructions.
            </p>
          ) : null}
          {runtimeStatus && !runtimeStatus.research.configured ? (
            <p
              data-testid="runtime-research-requirement"
              className="mt-2 text-[11.5px] leading-relaxed text-slate-500"
            >
              External research is not configured. Add{" "}
              <span className="font-mono text-[9px] tracking-[0.06em]">
                {runtimeStatus.research.missing?.join(", ") ||
                  runtimeStatus.research.requiredEnv.join(", ")}
              </span>{" "}
              in Settings → Environment variables to enable approved-source
              retrieval; otherwise CORTEX reports that no web sources were
              retrieved. See README.md for setup instructions.
            </p>
          ) : null}
          <p className="mt-3 border-t border-slate-900/[0.06] pt-3 text-[11.5px] leading-relaxed text-slate-500">
            The Concierge and CORTEX inputs use the shared intelligence runtime
            for specialist perspectives, workspace memory, calculations and
            guarded research. Provider availability is reported in every
            answer; nothing is fabricated when a provider is unavailable.
          </p>
        </section>
      </div>
    </aside>
  );
}
