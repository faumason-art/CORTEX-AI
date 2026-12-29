"use client";

import { ArrowUpRight, Info, Loader2, Sparkles, X } from "lucide-react";
import type { FormEvent, RefObject } from "react";
import { cn } from "@/lib/cn";

type ConciergeBarProps = {
  inputId: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  notice: string | null;
  onDismissNotice: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  className?: string;
  pending?: boolean;
  disabled?: boolean;
};

export function ConciergeBar({
  inputId,
  value,
  onChange,
  onSubmit,
  notice,
  onDismissNotice,
  inputRef,
  className,
  pending = false,
  disabled = false,
}: ConciergeBarProps) {
  return (
    <form
      onSubmit={onSubmit}
      className={cn("cortex-panel p-2 pl-2.5 pr-2", className)}
    >
      <label htmlFor={inputId} className="sr-only">
        Ask the CORTEX Concierge
      </label>
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_10px_22px_-12px_rgba(5,150,105,0.75)]">
          <Sparkles size={17} strokeWidth={1.7} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[8.5px] font-medium uppercase tracking-[0.18em] text-slate-500">
            Concierge AI
          </div>
          <input
            id={inputId}
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ask about a property, a market or a decision…"
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            aria-describedby={`${inputId}-hint`}
            data-testid={`${inputId}-field`}
            className="mt-0.5 h-7 w-full bg-transparent text-[14px] font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          data-testid={`${inputId}-send`}
          disabled={pending || disabled}
          aria-label={pending ? "CORTEX is investigating" : "Send question to the CORTEX Intelligence Runtime"}
          className="group flex h-10 min-h-0 shrink-0 items-center gap-1.5 rounded-[14px] bg-slate-900 px-4 text-[12.5px] font-medium text-white shadow-[0_12px_24px_-14px_rgba(15,23,42,0.7)] transition duration-200 hover:-translate-y-px hover:bg-slate-800 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60"
        >
          <span className="hidden sm:inline">{pending ? "Investigating" : "Send"}</span>
          {pending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <ArrowUpRight
              size={15}
              className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          )}
        </button>
      </div>

      {notice && (
        <div
          role="status"
          data-testid={`${inputId}-notice`}
          className="animate-rise mt-2 flex items-start gap-2 rounded-[14px] border border-champagne-400/50 bg-champagne-200/40 px-3 py-2.5 text-[12px] leading-relaxed text-slate-600"
        >
          <Info size={13} className="mt-0.5 shrink-0 text-champagne-600" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notice"
            className="text-slate-400 transition hover:text-slate-600"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <p
        id={`${inputId}-hint`}
        className="mt-1.5 flex items-center gap-1.5 px-1 font-mono text-[8.5px] uppercase tracking-[0.15em] text-slate-500"
      >
        <span className="h-1 w-1 rounded-full bg-champagne-500" />
        CORTEX Intelligence Runtime · shared with CORTEX AI · answers reported honestly
      </p>
    </form>
  );
}
