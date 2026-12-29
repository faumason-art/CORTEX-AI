"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogIn,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { CortexAskResponse, CortexEvidenceItem } from "@/lib/cortex/client";

type IntelligenceResponseProps = {
  loading?: boolean;
  response?: CortexAskResponse | null;
  error?: string | null;
  signInRequired?: boolean;
  question?: string | null;
  onDismiss?: () => void;
  compact?: boolean;
  className?: string;
};

const LEVEL_STYLES: Record<string, string> = {
  VERIFIED: "border-emerald-500/30 bg-emerald-50 text-emerald-800",
  CORROBORATED: "border-emerald-500/25 bg-emerald-50/70 text-emerald-700",
  INDICATIVE: "border-champagne-500/35 bg-champagne-100/60 text-champagne-700",
  ASSUMED: "border-slate-300/80 bg-slate-50 text-slate-600",
  UNKNOWN: "border-slate-300/80 bg-white text-slate-500",
};

function safeSourceUrl(source: string | undefined): string | null {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function EvidenceRow({ item }: { item: CortexEvidenceItem }) {
  const href = safeSourceUrl(item.source);
  const level = item.level.toUpperCase();
  return (
    <li className="rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.18em]",
            LEVEL_STYLES[level] ?? LEVEL_STYLES.UNKNOWN,
          )}
        >
          {level}
        </span>
        {item.sourceDate ? (
          <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-slate-400">
            Source date {item.sourceDate}
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-700">{item.claim}</p>
      {item.explanation ? (
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.explanation}</p>
      ) : null}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener nofollow"
          data-testid="cortex-source-link"
          className="mt-1.5 inline-flex items-center gap-1 break-all text-[10.5px] font-medium text-emerald-700 underline decoration-emerald-500/30 underline-offset-2 transition hover:text-emerald-800"
        >
          <ExternalLink size={10} className="shrink-0" />
          {href}
        </a>
      ) : item.source ? (
        <p className="mt-1 break-all font-mono text-[9.5px] uppercase tracking-[0.12em] text-slate-400">
          {item.source}
        </p>
      ) : null}
    </li>
  );
}

export function IntelligenceResponse({
  loading = false,
  response = null,
  error = null,
  signInRequired = false,
  question = null,
  onDismiss,
  compact = false,
  className,
}: IntelligenceResponseProps) {
  if (!loading && !response && !error) return null;

  const title = response?.agent ?? "CORTEX Intelligence";

  return (
    <section
      data-testid="cortex-response-panel"
      data-state={loading ? "loading" : error ? "error" : "answered"}
      aria-live="polite"
      className={cn(
        "rounded-[22px] border border-white/95 bg-white/88 shadow-[0_26px_60px_-38px_rgba(15,23,42,0.55),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl",
        compact ? "p-3.5" : "p-4 sm:p-5",
        className,
      )}
    >
      {loading ? (
        <div role="status" data-testid="cortex-loading" className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20">
            <Loader2 size={16} className="animate-spin" />
          </span>
          <div className="min-w-0">
            <div className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-emerald-700">
              CORTEX Intelligence Runtime
            </div>
            <p className="mt-0.5 text-[12.5px] font-medium text-slate-700">
              Investigating your question · selecting specialist perspective
            </p>
            {question ? (
              <p className="mt-0.5 truncate text-[11px] text-slate-400">“{question}”</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {error ? (
        <div role="alert" data-testid="cortex-error">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-champagne-100/70 text-champagne-700 ring-1 ring-champagne-500/25">
              {signInRequired ? <LogIn size={16} /> : <AlertTriangle size={16} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-champagne-700">
                {signInRequired ? "Authentication required" : "Runtime notice"}
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-700">{error}</p>
              {signInRequired ? (
                <Link
                  href="/login"
                  data-testid="cortex-sign-in"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-[11.5px] font-semibold text-white transition hover:bg-slate-800"
                >
                  <LogIn size={13} /> Sign in to CORTEX
                </Link>
              ) : null}
            </div>
            {onDismiss ? (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss CORTEX notice"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white hover:text-slate-700"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {response ? (
        <div data-testid="cortex-response">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_10px_22px_-12px_rgba(5,150,105,0.85)]">
                <Sparkles size={16} strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <div className="font-mono text-[8px] uppercase tracking-[0.24em] text-slate-400">
                  {title}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-slate-200/90 bg-white/80 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.16em] text-slate-500">
                    {response.mode}
                  </span>
                  {response.verified ? (
                    <span
                      data-testid="cortex-verified"
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-50/80 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-emerald-800"
                    >
                      <ShieldCheck size={10} /> Verified pass
                    </span>
                  ) : (
                    <span className="rounded-full border border-slate-200/90 bg-white/70 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-slate-400">
                      Unverified draft
                    </span>
                  )}
                  {response.model ? (
                    <span className="rounded-full border border-champagne-500/30 bg-champagne-100/40 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-champagne-700">
                      {response.model}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            {onDismiss ? (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss CORTEX response"
                data-testid="cortex-response-dismiss"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white hover:text-slate-700"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>

          {question ? (
            <p className="mt-3 rounded-xl border border-slate-200/70 bg-white/60 px-3 py-2 text-[11.5px] leading-relaxed text-slate-500">
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-slate-400">
                Question ·{" "}
              </span>
              {question}
            </p>
          ) : null}

          <div
            data-testid="cortex-answer"
            className={cn(
              "thin-scroll mt-3 overflow-x-hidden whitespace-pre-wrap break-words text-slate-800",
              compact
                ? "max-h-[180px] overflow-y-auto pr-1 text-[12px] leading-[1.6]"
                : "max-h-[320px] overflow-y-auto pr-1 text-[13px] leading-[1.7]",
            )}
          >
            {response.answer.trim() || "CORTEX returned an empty answer."}
          </div>

          {response.evidence.length > 0 ? (
            <div className="mt-3 border-t border-slate-900/[0.06] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
                  Evidence & sources
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">
                  {response.evidence.length} item{response.evidence.length === 1 ? "" : "s"}
                </span>
              </div>
              <ul
                data-testid="cortex-evidence"
                className="thin-scroll mt-2 max-h-[150px] space-y-1.5 overflow-y-auto pr-1"
              >
                {response.evidence.map((item) => (
                  <EvidenceRow key={item.id} item={item} />
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-900/[0.06] pt-2.5 font-mono text-[7.5px] uppercase tracking-[0.16em] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 size={10} className="text-emerald-600" />
              Shared runtime · {response.surface === "concierge" ? "Concierge" : "CORTEX AI"}
            </span>
            {response.toolActivity.length > 0 ? (
              <span data-testid="cortex-tools">
                Tools: {response.toolActivity.slice(0, 4).join(" · ")}
              </span>
            ) : null}
            <span>Analysis only · not professional advice</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
