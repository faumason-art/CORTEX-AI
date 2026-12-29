"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { DISCIPLINES, KNOWLEDGE_ENTRIES, searchKnowledge } from "@/lib/accountant/knowledge";
import type { DisciplineId } from "@/lib/accountant/types";
import { Panel, SectionIntro } from "./ui";
import { KnowledgeEntryCard } from "./KnowledgeEntryCard";

export function KnowledgeLibraryPanel() {
  const [query, setQuery] = useState("");
  const [discipline, setDiscipline] = useState<"all" | DisciplineId>("all");

  const results = useMemo(() => {
    const base = query.trim()
      ? searchKnowledge(query)
      : KNOWLEDGE_ENTRIES;
    return discipline === "all"
      ? base
      : base.filter((entry) => entry.discipline === discipline);
  }, [query, discipline]);

  const standardsCount = useMemo(() => {
    const set = new Set<string>();
    for (const entry of KNOWLEDGE_ENTRIES) for (const standard of entry.standards) set.add(standard);
    return set.size;
  }, []);

  return (
    <div className="space-y-6">
      <SectionIntro
        eyebrow="08 · Knowledge Library"
        title="Searchable accounting knowledge base"
        description="Search the structured Master Accountant library by concept, standard, treatment or terminology. Search runs deterministically against the built-in entries and their matched terms; it is not an AI retrieval system or a live connection to external standards."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Knowledge entries</p>
          <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{KNOWLEDGE_ENTRIES.length}</p>
        </div>
        <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Disciplines</p>
          <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{DISCIPLINES.length}</p>
        </div>
        <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">
            Standards and instruments referenced
          </p>
          <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{standardsCount}</p>
        </div>
      </div>

      <Panel title="Search the library" subtitle="Search within all disciplines or filter to one area">
        <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
          <label className="relative block">
            <span className="sr-only">Search knowledge library</span>
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search e.g. IFRS 15, GST, depreciation, consolidation, trust tax…"
              className="w-full rounded-full border border-slate-200/90 bg-white/85 py-2.5 pl-9 pr-4 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10"
            />
          </label>
          <select
            aria-label="Filter by discipline"
            value={discipline}
            onChange={(event) => setDiscipline(event.target.value as "all" | DisciplineId)}
            className="w-full rounded-full border border-slate-200/90 bg-white/85 px-4 py-2.5 text-[12.5px] text-slate-700 outline-none focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10"
          >
            <option value="all">All disciplines</option>
            {DISCIPLINES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.numeral} · {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {["GST", "IFRS 15", "IFRS 16", "depreciation", "consolidation", "trust tax", "NPV", "materiality", "break-even"].map(
            (term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11.5px] transition",
                  query === term
                    ? "border-emerald-500/40 bg-emerald-50/75 text-emerald-800"
                    : "border-slate-200/85 bg-white/65 text-slate-500 hover:border-slate-300 hover:text-slate-800",
                )}
              >
                {term}
              </button>
            ),
          )}
        </div>
        <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
          {results.length} {results.length === 1 ? "entry" : "entries"} shown
        </p>
      </Panel>

      <div className="space-y-2.5">
        {results.map((entry, index) => (
          <KnowledgeEntryCard key={entry.id} entry={entry} defaultOpen={results.length === 1 && index === 0} />
        ))}
        {results.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/50 px-4 py-10 text-center">
            <p className="text-[13px] font-medium text-slate-600">No library entries match this search.</p>
            <p className="mt-1 text-[12px] text-slate-400">
              Try a broader term such as “GST”, “lease”, “depreciation” or “consolidation”, or clear the search and
              discipline filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDiscipline("all");
              }}
              className="mt-3 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-300"
            >
              Reset search
            </button>
          </div>
        )}
      </div>

      <p className="text-[12px] leading-relaxed text-slate-500">
        Library entries are curated educational summaries with primary-source links and retrieval dates. Standards,
        tax rates and legislation change; always confirm the current version and jurisdiction-specific application
        with the source organisation before acting.
      </p>
    </div>
  );
}
