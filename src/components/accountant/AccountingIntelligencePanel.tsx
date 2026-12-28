"use client";

import { useMemo, useState } from "react";
import { Bot } from "lucide-react";
import { cn } from "@/lib/cn";
import { DISCIPLINES, KNOWLEDGE_BY_DISCIPLINE, getDiscipline } from "@/lib/accountant/knowledge";
import { FUTURE_AGENTS } from "@/lib/accountant/architecture";
import { EVIDENCE_DESCRIPTIONS, EVIDENCE_LEVELS, type DisciplineId } from "@/lib/accountant/types";
import { Callout, EvidenceBadge, Panel, SectionIntro } from "./ui";
import { KnowledgeEntryCard } from "./KnowledgeEntryCard";

export function AccountingIntelligencePanel() {
  const [active, setActive] = useState<DisciplineId>("financial");
  const discipline = getDiscipline(active) ?? DISCIPLINES[0];
  const entries = useMemo(() => KNOWLEDGE_BY_DISCIPLINE[active] ?? [], [active]);

  return (
    <div className="space-y-6">
      <SectionIntro
        eyebrow="01 · Accounting Intelligence"
        title="Ten accounting disciplines, one structured knowledge architecture"
        description="Explore how Master Accountant organises accounting knowledge across financial, management, tax, corporate, audit, analysis, property, standards, reporting and business accounting. Each entry records its explanation, treatment, standards, sources, evidence classification and limitations."
      />

      <Callout tone="info" title="Education and analysis, not professional advice">
        Master Accountant explains and calculates accounting information for research and analysis. It is not a
        chartered accountant, auditor or tax adviser, and its output does not replace professional advice for your
        circumstances. Verify current standards and legislation before relying on any conclusion.
      </Callout>

      <Panel title="Evidence classification" subtitle="Every entry, calculation and finding carries one of these levels">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {EVIDENCE_LEVELS.map((level) => (
            <div key={level} className="rounded-xl border border-slate-200/70 bg-white/65 px-3.5 py-3">
              <EvidenceBadge level={level} description={false} />
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">{EVIDENCE_DESCRIPTIONS[level]}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="Accounting disciplines"
        subtitle="Select a discipline to see its scope, tools and knowledge entries"
        actions={
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
            {entries.length} entries in this discipline
          </span>
        }
      >
        <div className="flex flex-wrap gap-2">
          {DISCIPLINES.map((item) => {
            const count = KNOWLEDGE_BY_DISCIPLINE[item.id]?.length ?? 0;
            const selected = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                aria-pressed={selected}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-left text-[11.5px] transition",
                  selected
                    ? "border-emerald-500/40 bg-emerald-50/80 font-semibold text-emerald-900"
                    : "border-slate-200/85 bg-white/70 text-slate-600 hover:border-slate-300 hover:text-slate-900",
                )}
              >
                <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-slate-400">
                  {item.numeral}
                </span>
                {item.name}
                <span className="font-mono text-[9px] text-slate-400">{count}</span>
              </button>
            );
          })}
        </div>

        {discipline && (
          <div className="mt-4 rounded-2xl border border-slate-200/75 bg-white/65 px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">{discipline.name}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">{discipline.description}</p>
              </div>
              <span className="rounded-full border border-champagne-400/50 bg-champagne-200/20 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-champagne-700">
                Discipline {discipline.numeral}
              </span>
            </div>
            <div className="mt-3.5 grid gap-3 md:grid-cols-2">
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-400">Scope</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {discipline.scope.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-slate-200/80 bg-white/70 px-2 py-0.5 text-[10.5px] text-slate-600"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
                  Workspace tools
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {discipline.tools.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-emerald-500/25 bg-emerald-50/50 px-2 py-0.5 text-[10.5px] text-emerald-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {entries.map((entry, index) => (
            <KnowledgeEntryCard key={entry.id} entry={entry} defaultOpen={index === 0} />
          ))}
          {entries.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-200 bg-white/50 px-4 py-6 text-center text-[12px] text-slate-400">
              No knowledge entries are available for this discipline yet.
            </p>
          )}
        </div>
      </Panel>

      <Panel
        title="Planned specialist agents"
        subtitle="Modular agent contracts prepared for future AI services. These agents are architecture only and are not connected or running."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {FUTURE_AGENTS.map((agent) => (
            <article key={agent.id} className="rounded-2xl border border-slate-200/75 bg-white/65 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white/80 text-slate-400">
                    <Bot size={13} />
                  </span>
                  <h4 className="text-[13px] font-semibold leading-snug text-slate-800">{agent.name}</h4>
                </div>
                <span className="shrink-0 rounded-full border border-slate-300 border-dashed bg-white/60 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-slate-500">
                  Architecture only
                </span>
              </div>
              <p className="mt-2.5 text-[12px] leading-relaxed text-slate-600">{agent.responsibility}</p>
              <dl className="mt-3 space-y-1.5 text-[11px] leading-relaxed">
                <div>
                  <dt className="inline font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
                    Inputs ·{" "}
                  </dt>
                  <dd className="inline text-slate-600">{agent.inputs.join(", ")}</dd>
                </div>
                <div>
                  <dt className="inline font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
                    Outputs ·{" "}
                  </dt>
                  <dd className="inline text-slate-600">{agent.outputs.join(", ")}</dd>
                </div>
                <div>
                  <dt className="inline font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
                    Services ·{" "}
                  </dt>
                  <dd className="inline text-slate-600">{agent.services.join(", ")}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          No AI model or external accounting service is connected in this build. Calculations run deterministically in
          your browser, and research findings are recorded only when you enter them.
        </p>
      </Panel>
    </div>
  );
}
