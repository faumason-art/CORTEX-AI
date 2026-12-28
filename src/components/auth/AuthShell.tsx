import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { WelcomeBackdrop } from "@/components/welcome/WelcomeBackdrop";
import { SUPABASE_ENV_NAMES } from "@/lib/supabase/config";

export const authInputClass =
  "w-full rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 text-[14px] text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-60";

export const authButtonClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-[13px] font-semibold tracking-[-0.01em] text-white shadow-[0_16px_34px_-22px_rgba(15,23,42,0.8)] transition hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-55";

export function AuthConfigNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      data-testid="auth-config-notice"
      className={
        compact
          ? "rounded-2xl border border-amber-300/60 bg-amber-50/80 p-3 text-[11.5px] leading-relaxed text-amber-900"
          : "rounded-2xl border border-amber-300/60 bg-amber-50/80 p-4 text-[12px] leading-relaxed text-amber-900"
      }
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert size={15} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">
            Authentication is not configured in this environment.
          </p>
          <p className="mt-1">
            Real accounts require Supabase. Connect Supabase in AppJet
            Settings → Supabase, or add these environment variables in AppJet
            Settings → Environment variables:
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px]">
            {SUPABASE_ENV_NAMES.map((name) => (
              <code
                key={name}
                className="rounded-lg border border-amber-300/70 bg-white/70 px-2 py-1"
              >
                {name}
              </code>
            ))}
          </div>
          <p className="mt-2">
            Nothing here will simulate a sign-in. You can still{" "}
            <Link href="/cortex" className="font-semibold underline">
              preview the CORTEX environment
            </Link>{" "}
            and use the{" "}
            <Link href="/master-accountant" className="font-semibold underline">
              Master Accountant workspace
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#f4f6f8] text-slate-900 antialiased">
      <WelcomeBackdrop />
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-3"
            aria-label="CORTEX AI home"
          >
            <CortexMark className="h-9 w-9 drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]" />
            <span className="text-[15px] font-semibold tracking-[0.24em] text-slate-900">
              CORTEX<span className="text-emerald-600"> AI</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/65 px-3.5 py-2 text-[11.5px] font-medium text-slate-600 backdrop-blur-xl transition hover:bg-white hover:text-slate-900"
          >
            <ArrowLeft size={13} />
            Back to brain
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-10">
          <section className="w-full max-w-[460px] animate-page-in rounded-[30px] border border-white/90 bg-white/80 p-6 shadow-[0_36px_90px_-50px_rgba(15,23,42,0.5),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl sm:p-8">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-champagne-500" />
              <span className="font-mono text-[8.5px] uppercase tracking-[0.26em] text-champagne-700">
                Secure CORTEX account
              </span>
            </div>
            <h1 className="mt-4 text-[27px] font-semibold leading-[1.12] tracking-[-0.04em] text-slate-900 sm:text-[31px]">
              {title}
            </h1>
            <p className="mt-2.5 text-[13px] leading-relaxed text-slate-500">
              {subtitle}
            </p>
            <div className="mt-7">{children}</div>
            {footer ? (
              <div className="mt-7 border-t border-slate-200/75 pt-5 text-[12px] text-slate-500">
                {footer}
              </div>
            ) : null}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
          <span>CORTEX AI · Property Intelligence</span>
          <span>Emerald · Platinum · Champagne</span>
        </footer>
      </div>
    </main>
  );
}
