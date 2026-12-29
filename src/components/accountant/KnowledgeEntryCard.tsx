"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";
import type { KnowledgeEntry, SourceReference } from "@/lib/accountant/types";
import { EvidenceBadge } from "./ui";

export function SourceLinks({
  sources,
  compact = false,
}: {
  sources: SourceReference[];
  compact?: boolean;
}) {
  if (!sources.length) return null;
  return (
    <ul className={compact ? "mt-1.5 flex flex-wrap gap-x-3 gap-y-1" : "mt-2 space-y-1.5"}>
      {sources.map((source) => (
        <li key={source.id}>
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1 text-[12px] leading-snug text-emerald-800 underline decoration-emerald-300 underline-offset-2 transition hover:text-emerald-600"
          >
            <ExternalLink size={10} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-medium">{source.title}</span>
              <span className="text-slate-500"> — {source.organisation}</span>
              {!compact && (
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.06em] text-slate-500">
                  {source.jurisdiction}
                  {source.instrument ? ` · ${source.instrument}` : ""}
                  {source.publicationDate ? ` · published ${source.publicationDate}` : ""}
                  {source.retrievalDate ? ` · retrieved ${source.retrievalDate}` : ""}
                  {` · ${source.status}`}
                </span>
              )}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function DetailBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">{label}</p>
      <div className="mt-1 text-[12px] leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

export function KnowledgeEntryCard({
  entry,
  defaultOpen = false,
}: {
  entry: KnowledgeEntry;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-2xl border border-slate-200/75 bg-white/75 shadow-[0_18px_44px_-36px_rgba(15,23,42,0.45)] transition open:border-emerald-500/30 open:bg-white/90"
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white/80 text-slate-400 transition group-open:border-emerald-500/35 group-open:bg-emerald-50 group-open:text-emerald-700">
            <ShieldCheck size={12} />
          </span>
          <div>
            <h4 className="text-[13px] font-semibold leading-snug tracking-[-0.01em] text-slate-800 sm:text-[13.5px]">
              {entry.title}
            </h4>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <EvidenceBadge level={entry.evidence} />
              {entry.standards.slice(0, 3).map((standard) => (
                <span
                  key={standard}
                  className="rounded-md border border-slate-200/80 bg-white/70 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-slate-500"
                >
                  {standard}
                </span>
              ))}
            </div>
          </div>
        </div>
        <span className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500 transition group-open:text-emerald-700">
          <span className="group-open:hidden">Open</span>
          <span className="hidden group-open:inline">Close</span>
        </span>
      </summary>
      <div className="border-t border-slate-200/70 px-4 pb-4 pt-3.5 sm:px-5">
        <p className="text-[12.5px] leading-relaxed text-slate-600">{entry.explanation}</p>

        <div className="mt-3.5 grid gap-4 lg:grid-cols-2">
          <DetailBlock label="Key points">
            <ul className="space-y-1.5">
              {entry.keyPoints.map((point, index) => (
                <li key={index} className="flex gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-emerald-500/70" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </DetailBlock>
          <div className="space-y-3.5">
            <DetailBlock label="Accounting treatment / approach">
              <p>{entry.treatment}</p>
            </DetailBlock>
            {entry.example && (
              <DetailBlock label="Worked illustration">
                <p className="rounded-lg border border-slate-200/70 bg-slate-50/70 px-3 py-2 text-[11.5px]">
                  {entry.example}
                </p>
              </DetailBlock>
            )}
          </div>
        </div>

        {entry.standards.length > 0 && (
          <div className="mt-3.5">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">
              Standards and instruments referenced
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {entry.standards.map((standard) => (
                <span
                  key={standard}
                  className="rounded-md border border-slate-200/80 bg-white/70 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-slate-500"
                >
                  {standard}
                </span>
              ))}
            </div>
          </div>
        )}

        {entry.sources.length > 0 && (
          <div className="mt-3.5">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">
              Primary sources
            </p>
            <SourceLinks sources={entry.sources} />
          </div>
        )}

        {(entry.assumptions?.length || entry.limitations?.length) && (
          <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
            {entry.assumptions && entry.assumptions.length > 0 && (
              <div className="rounded-xl border border-slate-200/70 bg-white/60 px-3 py-2.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">
                  Assumptions
                </p>
                <ul className="mt-1 space-y-1 text-[12px] leading-relaxed text-slate-500">
                  {entry.assumptions.map((item, index) => (
                    <li key={index}>– {item}</li>
                  ))}
                </ul>
              </div>
            )}
            {entry.limitations && entry.limitations.length > 0 && (
              <div className="rounded-xl border border-slate-200/70 bg-white/60 px-3 py-2.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">
                  Limitations
                </p>
                <ul className="mt-1 space-y-1 text-[12px] leading-relaxed text-slate-500">
                  {entry.limitations.map((item, index) => (
                    <li key={index}>– {item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
