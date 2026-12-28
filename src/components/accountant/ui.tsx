"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { EVIDENCE_DESCRIPTIONS, type EvidenceLevel } from "@/lib/accountant/types";

export function SectionIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6 max-w-3xl">
      <p className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.24em] text-champagne-700">
        <span className="h-1 w-1 rotate-45 bg-champagne-500" />
        {eyebrow}
      </p>
      <h2 className="mt-2.5 text-[clamp(1.45rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-slate-900">
        {title}
      </h2>
      <p className="mt-2.5 text-[13px] leading-[1.75] text-slate-600 sm:text-[13.5px]">
        {description}
      </p>
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className,
  id,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "rounded-2xl border border-slate-200/75 bg-white/78 p-5 shadow-[0_24px_60px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl sm:p-6",
        className,
      )}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && (
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-700">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const EVIDENCE_STYLES: Record<EvidenceLevel, string> = {
  VERIFIED: "border-emerald-500/40 bg-emerald-50/80 text-emerald-800",
  CORROBORATED: "border-emerald-400/30 bg-emerald-50/40 text-emerald-700",
  INDICATIVE: "border-champagne-400/50 bg-champagne-200/25 text-champagne-700",
  ASSUMED: "border-slate-300 bg-slate-100/80 text-slate-600",
  UNKNOWN: "border-slate-300 border-dashed bg-white/60 text-slate-500",
};

export function EvidenceBadge({
  level,
  description = true,
}: {
  level: EvidenceLevel;
  description?: boolean;
}) {
  return (
    <span
      title={description ? EVIDENCE_DESCRIPTIONS[level] : undefined}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em]",
        EVIDENCE_STYLES[level],
      )}
    >
      <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current opacity-70" />
      {level}
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-slate-400">{hint}</span>}
    </label>
  );
}

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 py-2 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10";

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = "text",
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  type?: "text" | "url" | "date" | "email";
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLASS}
      />
    </Field>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  hint,
  className,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  hint?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    const parsed = draft.trim() === "" ? 0 : Number(draft.replace(/,/g, ""));
    if (!Number.isFinite(parsed) || parsed !== value) {
      setDraft(String(value));
    }
    // draft is intentionally not a dependency: only external value changes should reset the field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Field label={label} hint={hint} className={className}>
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={(event) => {
            const next = event.target.value;
            if (!/^-?[\d,]*\.?\d*$/.test(next)) return;
            setDraft(next);
            const cleaned = next.replace(/,/g, "");
            const parsed = cleaned.trim() === "" || cleaned === "-" || cleaned === "." ? 0 : Number(cleaned);
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          className={cn(INPUT_CLASS, suffix && "pr-12")}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-400">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}

export function CompactNumberInput({
  label,
  value,
  onChange,
  placeholder = "0",
  className,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string>(value === 0 ? "" : String(value));

  useEffect(() => {
    const parsed = draft.trim() === "" ? 0 : Number(draft.replace(/,/g, ""));
    if (!Number.isFinite(parsed) || parsed !== value) {
      setDraft(value === 0 ? "" : String(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^-?[\d,]*\.?\d*$/.test(next)) return;
        setDraft(next);
        const cleaned = next.replace(/,/g, "");
        const parsed = cleaned.trim() === "" || cleaned === "-" || cleaned === "." ? 0 : Number(cleaned);
        if (Number.isFinite(parsed)) onChange(parsed);
      }}
      onBlur={() => setDraft(value === 0 ? "" : String(value))}
      className={cn(
        "w-full rounded-lg border border-slate-200/90 bg-white/85 px-2 py-1 text-right font-mono text-[11.5px] tabular-nums text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10",
        className,
      )}
    />
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(INPUT_CLASS, "appearance-none pr-8")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  hint,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  hint?: string;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(INPUT_CLASS, "resize-y leading-relaxed")}
      />
    </Field>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-600"
      />
      <span>
        <span className="block text-[12.5px] font-medium text-slate-700">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200/90 bg-white/80 px-3.5 py-2 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Metric({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "positive" | "negative" | "champagne";
}) {
  return (
    <div className="rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-3">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p
        className={cn(
          "mt-1 text-[17px] font-semibold tabular-nums tracking-[-0.01em]",
          tone === "positive" && "text-emerald-700",
          tone === "negative" && "text-rose-600",
          tone === "champagne" && "text-champagne-700",
          tone === "default" && "text-slate-900",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">{hint}</p>}
    </div>
  );
}

export function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn" | "success";
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border px-4 py-3 text-[12px] leading-relaxed",
        tone === "info" && "border-slate-200/80 bg-slate-50/70 text-slate-600",
        tone === "warn" && "border-champagne-400/50 bg-champagne-200/20 text-champagne-700",
        tone === "success" && "border-emerald-500/30 bg-emerald-50/60 text-emerald-800",
      )}
    >
      {title && (
        <p className="mb-1 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]">
          {title}
        </p>
      )}
      {children}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-white/50 px-4 py-6 text-center text-[12px] leading-relaxed text-slate-400">
      {children}
    </div>
  );
}

export function MoneyInputGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

export function ResultSteps({
  steps,
}: {
  steps: { label: string; formula: string; substituted: string; result: string }[];
}) {
  if (!steps.length) return null;
  return (
    <ol className="space-y-2">
      {steps.map((step, index) => (
        <li
          key={`${step.label}-${index}`}
          className="rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-slate-700">{step.label}</span>
            <span className="font-mono text-[12px] font-semibold tabular-nums text-emerald-700">
              {step.result}
            </span>
          </div>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-slate-400">
            {step.formula}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-500">{step.substituted}</p>
        </li>
      ))}
    </ol>
  );
}

export function AssumptionList({
  assumptions,
  limitations,
  warnings,
}: {
  assumptions?: string[];
  limitations?: string[];
  warnings?: string[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {assumptions && assumptions.length > 0 && (
        <div className="rounded-xl border border-slate-200/70 bg-white/60 px-3.5 py-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
            Assumptions
          </p>
          <ul className="mt-1.5 space-y-1 text-[11.5px] leading-relaxed text-slate-600">
            {assumptions.map((item, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-champagne-500">–</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {limitations && limitations.length > 0 && (
        <div className="rounded-xl border border-slate-200/70 bg-white/60 px-3.5 py-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
            Limitations
          </p>
          <ul className="mt-1.5 space-y-1 text-[11.5px] leading-relaxed text-slate-600">
            {limitations.map((item, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-slate-400">–</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {warnings && warnings.length > 0 && (
        <div className="rounded-xl border border-champagne-400/45 bg-champagne-200/15 px-3.5 py-3 sm:col-span-2">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-champagne-700">
            Warnings and review points
          </p>
          <ul className="mt-1.5 space-y-1 text-[11.5px] leading-relaxed text-champagne-700">
            {warnings.map((item, i) => (
              <li key={i} className="flex gap-1.5">
                <span>•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export const TABLE_CLASS = "w-full border-collapse text-left text-[12px]";
export const TH_CLASS =
  "border-b border-slate-200/80 px-2.5 py-2 font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 whitespace-nowrap";
export const TD_CLASS = "border-b border-slate-100 px-2.5 py-2 align-top text-slate-600";
export const TD_NUM = "border-b border-slate-100 px-2.5 py-2 text-right align-top font-mono text-[11.5px] tabular-nums text-slate-700 whitespace-nowrap";
