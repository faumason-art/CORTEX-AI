import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { WelcomeBackdrop } from "@/components/welcome/WelcomeBackdrop";
import { SUPABASE_ENV_NAMES } from "@/lib/supabase/config";

export const authInputClass =
  "w-full min-h-12 rounded-[15px] border border-slate-900/[0.09] bg-white/85 px-4 py-3 text-[14px] text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] outline-none transition duration-200 placeholder:text-slate-400 hover:border-slate-900/15 focus:border-emerald-500/45 focus:ring-4 focus:ring-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-60";

export const authButtonClass =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[15px] bg-slate-900 px-4 py-3 text-[13px] font-semibold tracking-[-0.005em] text-white shadow-[0_16px_34px_-22px_rgba(15,23,42,0.8)] transition duration-200 hover:-translate-y-px hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 active:translate-y-0 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-55";

export function AuthConfigNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      data-testid="auth-config-notice"
      className={
        compact
          ? "rounded-[16px] border border-amber-300/60 bg-amber-50/80 p-3.5 text-[12px] leading-relaxed text-amber-900"
          : "rounded-[18px] border border-amber-300/60 bg-amber-50/80 p-4 text-[12.5px] leading-relaxed text-amber-900"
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
            <CortexMark className="h-8 w-8 drop-shadow-[0_4px_10px_rgba(15,23,42,0.1)]" />
            <span className="text-[14.5px] font-semibold tracking-[0.19em] text-slate-900">
              CORTEX<span className="text-emerald-600"> AI</span>
            </span>
          </Link>
          <Link
            href="/"
            className="cortex-pill min-h-9 px-3.5 text-[11.5px] transition hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
          >
            <ArrowLeft size={13} />
            Back to brain
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-10">
          <section className="cortex-panel animate-page-in w-full max-w-[460px] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-champagne-500" />
              <span className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-champagne-700">
                Secure CORTEX account
              </span>
            </div>
            <h1 className="mt-4 text-[28px] font-semibold leading-[1.12] tracking-[-0.035em] text-slate-900 sm:text-[32px]">
              {title}
            </h1>
            <p className="mt-3 text-[13.5px] leading-relaxed text-slate-500">
              {subtitle}
            </p>
            <div className="mt-7">{children}</div>
            {footer ? (
              <div className="mt-7 border-t border-slate-900/[0.06] pt-5 text-[12.5px] text-slate-500">
                {footer}
              </div>
            ) : null}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 font-mono text-[8.5px] uppercase tracking-[0.15em] text-slate-500">
          <span>CORTEX AI · Property Intelligence</span>
          <span>Emerald · Platinum · Champagne</span>
        </footer>
      </div>
    </main>
  );
}
