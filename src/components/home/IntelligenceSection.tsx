import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  CircleDashed,
  Clock3,
  LineChart,
  Megaphone,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const ACCOUNTANT_MODULES = [
  "Accounting Intelligence",
  "Financial Statements",
  "Accounting Research",
  "Calculations",
  "Tax Intelligence",
  "Property Accounting",
  "Document Intelligence",
  "Knowledge Library",
];

const FUTURE_SYSTEMS = [
  {
    name: "Market Intelligence",
    icon: LineChart,
    numeral: "01",
    description:
      "Planned for property market research, comparable evidence and market condition analysis.",
  },
  {
    name: "Financial Intelligence",
    icon: TrendingUp,
    numeral: "02",
    description:
      "Planned for financial modelling, scenario analysis and investment viability review.",
  },
  {
    name: "Legal Intelligence",
    icon: Scale,
    numeral: "03",
    description:
      "Planned for legal risk identification and property due-diligence research.",
  },
  {
    name: "Development Intelligence",
    icon: Building2,
    numeral: "04",
    description:
      "Planned for development feasibility, construction budgeting and project oversight.",
  },
  {
    name: "Marketing Intelligence",
    icon: Megaphone,
    numeral: "05",
    description:
      "Planned for positioning, campaign analysis and property market presentation.",
  },
  {
    name: "Investment Intelligence",
    icon: ShieldCheck,
    numeral: "06",
    description:
      "Planned for opportunity screening, portfolio analysis and hold-or-exit assessment.",
  },
  {
    name: "Challenge Intelligence",
    icon: ShieldAlert,
    numeral: "07",
    description:
      "Planned for assumption testing, contradiction checks and independent verification.",
  },
];

export function IntelligenceSection() {
  return (
    <section
      id="intelligence"
      data-testid="intelligence-section"
      className="relative overflow-hidden border-t border-white/90 bg-[linear-gradient(180deg,#f4f6f8_0%,#fbfcfd_24%,#eef2f4_100%)] px-5 py-20 text-slate-900 sm:px-8 sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 [background-image:linear-gradient(to_right,rgba(148,163,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.14)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_74%_64%_at_50%_38%,black_16%,transparent_78%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[46vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.13),transparent_72%)]"
      />

      <div className="relative mx-auto w-full max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-champagne-500" />
            <span className="font-mono text-[8.5px] uppercase tracking-[0.3em] text-champagne-700">
              Specialist intelligence systems
            </span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-champagne-500" />
          </div>
          <h2 className="mt-5 text-balance text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-slate-900 sm:text-[42px] lg:text-[48px]">
            THE INTELLIGENCE BEHIND CORTEX
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-[15px] leading-relaxed text-slate-500 sm:text-[16px]">
            Specialist intelligence systems working together to research,
            analyse, evaluate and understand property.
          </p>
        </div>

        <article
          data-testid="master-accountant-card"
          className="relative mt-14 overflow-hidden rounded-[32px] border border-white/95 bg-white/80 p-6 shadow-[0_38px_90px_-58px_rgba(15,23,42,0.5),inset_0_1px_0_rgba(255,255,255,0.98)] backdrop-blur-2xl sm:p-8 lg:p-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-bl-full bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_68%)]"
          />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(290px,0.85fr)] lg:gap-10">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-50/85 px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.2em] text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  First specialist system · Operational workspace
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne-500/30 bg-[#fbf7ef] px-3 py-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-champagne-700">
                  System 01
                </span>
              </div>

              <div className="mt-6 flex items-start gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-[0_18px_32px_-20px_rgba(15,23,42,0.65)]">
                  <Calculator size={24} strokeWidth={1.55} />
                </span>
                <div>
                  <h3 className="text-[28px] font-semibold leading-none tracking-[-0.035em] text-slate-900 sm:text-[34px]">
                    MASTER ACCOUNTANT
                  </h3>
                  <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-400">
                    Property accounting · Finance · Tax · Assurance
                  </p>
                </div>
              </div>

              <p className="mt-6 max-w-2xl text-[14.5px] leading-relaxed text-slate-600">
                A deep, source-aware accounting intelligence workspace covering
                financial, management, tax, corporate, audit, property and
                advanced financial analysis disciplines. It explains concepts,
                checks arithmetic, applies capitalisation and trial-balance
                tools, calculates property feasibility and analyses uploaded
                accounting documents.
              </p>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {[
                  "Knowledge across ten accounting disciplines",
                  "New Zealand tax rates and worked calculations",
                  "Structured evidence classifications and source dates",
                  "PDF, Excel, CSV and Word document extraction",
                  "Property cash flow, NPV, IRR and sensitivity tools",
                  "Trial balance, journals and statement analysis",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-slate-600">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    {item}
                  </div>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/master-accountant"
                  data-testid="open-master-accountant"
                  className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-[12.5px] font-semibold text-white shadow-[0_18px_36px_-24px_rgba(15,23,42,0.8)] transition hover:bg-slate-800"
                >
                  Open Master Accountant
                  <ArrowRight size={15} />
                </Link>
                <span className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-slate-400">
                  Deterministic tools · No hallucinated answers
                </span>
              </div>
            </div>

            <div className="rounded-[26px] border border-slate-200/80 bg-[#f7f9fa]/85 p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-400">
                  Workspace modules
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-emerald-700">
                  08 active views
                </span>
              </div>
              <div className="mt-4 grid gap-1.5">
                {ACCOUNTANT_MODULES.map((module, index) => (
                  <div
                    key={module}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/95 bg-white/75 px-3.5 py-2.5 text-[12px] font-medium text-slate-700 shadow-[0_8px_20px_-18px_rgba(15,23,42,0.35)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="font-mono text-[8px] text-champagne-700">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {module}
                    </span>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-amber-300/45 bg-amber-50/70 p-3 text-[10.5px] leading-relaxed text-amber-900">
                Accounting education and analysis only. No external AI model is
                connected yet, and nothing here is professional tax, accounting
                or legal advice.
              </div>
            </div>
          </div>
        </article>

        <div className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400">
                Future development areas
              </span>
              <h3 className="mt-2 text-[23px] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[27px]">
                The wider CORTEX intelligence architecture
              </h3>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/65 px-3 py-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-slate-500">
              <Clock3 size={11} /> Planned · Not operational
            </span>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FUTURE_SYSTEMS.map((system) => {
              const Icon = system.icon;
              return (
                <article
                  key={system.name}
                  data-testid={`future-system-${system.numeral}`}
                  className="rounded-[24px] border border-white/95 bg-white/65 p-5 shadow-[0_22px_50px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-500">
                      <Icon size={17} strokeWidth={1.65} />
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-champagne-700">
                      System {system.numeral}
                    </span>
                  </div>
                  <h4 className="mt-4 text-[15px] font-semibold tracking-[-0.02em] text-slate-800">
                    {system.name}
                  </h4>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
                    {system.description}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">
                    <CircleDashed size={11} />
                    Architecture reserved · future stage
                  </div>
                </article>
              );
            })}
            <article className="flex flex-col justify-between rounded-[24px] border border-dashed border-emerald-500/30 bg-emerald-50/35 p-5">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm">
                  <Calculator size={17} strokeWidth={1.65} />
                </span>
                <h4 className="mt-4 text-[15px] font-semibold tracking-[-0.02em] text-slate-800">
                  Shared specialist architecture
                </h4>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
                  Each future system has an independent room boundary, shared
                  CORTEX navigation and state, and a separate service layer for
                  research and specialist agents.
                </p>
              </div>
              <Link
                href="/cortex"
                className="mt-4 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-700 transition hover:text-emerald-800"
              >
                View CORTEX environment <ArrowRight size={13} />
              </Link>
            </article>
          </div>
        </div>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-6 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
          <span>CORTEX AI · Property Intelligence Operating System</span>
          <span>Platinum · Emerald · Champagne</span>
        </footer>
      </div>
    </section>
  );
}
