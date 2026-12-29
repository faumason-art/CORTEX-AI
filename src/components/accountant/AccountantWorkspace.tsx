"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  BrainCircuit,
  Building2,
  Calculator,
  FileSpreadsheet,
  FileText,
  Landmark,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { OperatingHeader } from "@/navigation/OperatingHeader";
import { useAuth } from "@/state/AuthProvider";
import { useWorkspaceStore } from "@/lib/accountant/storage-hooks";
import { AccountingIntelligencePanel } from "./AccountingIntelligencePanel";
import { FinancialStatementsPanel } from "./FinancialStatementsPanel";
import { AccountingResearchPanel } from "./AccountingResearchPanel";
import { CalculationsPanel } from "./CalculationsPanel";
import { TaxIntelligencePanel } from "./TaxIntelligencePanel";
import { PropertyAccountingPanel } from "./PropertyAccountingPanel";
import { DocumentIntelligencePanel } from "./DocumentIntelligencePanel";
import { KnowledgeLibraryPanel } from "./KnowledgeLibraryPanel";
import { WorkspaceStoreProvider } from "./workspace-context";
import { Callout } from "./ui";

type SectionId =
  | "intelligence"
  | "statements"
  | "research"
  | "calculations"
  | "tax"
  | "property"
  | "documents"
  | "library";

const SECTIONS: {
  id: SectionId;
  label: string;
  caption: string;
  icon: typeof BrainCircuit;
}[] = [
  { id: "intelligence", label: "Accounting Intelligence", caption: "Disciplines and concepts", icon: BrainCircuit },
  { id: "statements", label: "Financial Statements", caption: "Journals, ledger, trial balance", icon: FileSpreadsheet },
  { id: "research", label: "Accounting Research", caption: "Sources and findings", icon: Search },
  { id: "calculations", label: "Calculations", caption: "Ratios, NPV, IRR, WACC", icon: Calculator },
  { id: "tax", label: "Tax Intelligence", caption: "New Zealand tax rules", icon: Landmark },
  { id: "property", label: "Property Accounting", caption: "Feasibility and cash flow", icon: Building2 },
  { id: "documents", label: "Document Intelligence", caption: "Extract and compare files", icon: FileText },
  { id: "library", label: "Knowledge Library", caption: "Standards and frameworks", icon: BookOpen },
];

const KIND_LABELS: Record<string, string> = {
  calculation: "Calculation",
  statement: "Statement",
  research: "Research",
  document: "Document",
  knowledge: "Knowledge",
};

export function AccountantWorkspace() {
  const { user, loading, configured } = useAuth();
  const storeUserId = user?.id ?? (configured ? null : "local-preview");
  const store = useWorkspaceStore(storeUserId);
  const [section, setSection] = useState<SectionId>("intelligence");
  const [showRecords, setShowRecords] = useState(false);

  const sectionMeta = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f6f8f8]">
        <OperatingHeader active="accountant" />
        <div className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-3 text-[12px] text-slate-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Preparing Master Accountant workspace…
          </div>
        </div>
      </div>
    );
  }

  if (configured && !user) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f6f8f8]">
        <OperatingHeader active="accountant" />
        <main className="flex flex-1 items-center justify-center px-6">
          <div className="max-w-md rounded-2xl border border-slate-200/80 bg-white/85 p-8 text-center shadow-[0_24px_70px_-50px_rgba(15,23,42,0.4)] backdrop-blur-xl">
            <Crest />
            <h1 className="mt-5 font-display text-[24px] text-slate-900">Sign in to open Master Accountant</h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
              Your calculations, statements, research findings and workspace records are scoped to your personal CORTEX account.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full bg-emerald-700 px-5 py-2.5 text-[12px] font-semibold text-white transition hover:bg-emerald-800"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-[12px] font-medium text-slate-700 transition hover:border-slate-300"
              >
                Create account
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <WorkspaceStoreProvider
      value={{
        userId: storeUserId ?? "signed-out",
        authConfigured: configured,
        loaded: store.loaded,
        persisted: store.persisted,
        records: store.records,
        addRecord: store.addRecord,
        removeRecord: store.removeRecord,
        clearRecords: store.clearRecords,
        openSection: (id: string) => {
          if (SECTIONS.some((item) => item.id === id)) setSection(id as SectionId);
        },
      }}
    >
      <div className="flex min-h-screen flex-col bg-[#f6f8f8] text-slate-900">
        <OperatingHeader active="accountant" />

        <div className="mx-auto flex w-full max-w-[1540px] flex-1 flex-col lg:flex-row">
          <aside className="hidden w-[252px] shrink-0 border-r border-slate-200/70 bg-white/55 px-4 py-6 backdrop-blur-xl lg:block">
            <div className="px-2">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-emerald-700">Specialist System 01</p>
              <h1 className="mt-1.5 font-display text-[20px] leading-tight text-slate-900">Master Accountant</h1>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
                Accounting knowledge, research, statements and property analysis.
              </p>
            </div>

            <nav aria-label="Master Accountant sections" className="mt-5 space-y-1">
              {SECTIONS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                      active
                        ? "border-emerald-600/30 bg-white text-slate-900 shadow-[0_14px_35px_-30px_rgba(4,120,87,0.7)]"
                        : "border-transparent text-slate-500 hover:border-slate-200/80 hover:bg-white/70 hover:text-slate-800",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition",
                        active
                          ? "border-emerald-600/30 bg-emerald-50 text-emerald-700"
                          : "border-slate-200/80 bg-white/70 text-slate-400 group-hover:text-slate-600",
                      )}
                    >
                      <Icon size={15} strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] font-semibold">{item.label}</span>
                      <span className="mt-0.5 block truncate text-[9.5px] text-slate-400">{item.caption}</span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setShowRecords((value) => !value)}
              className="mt-5 flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2.5 text-left transition hover:border-slate-300"
            >
              <span>
                <span className="block text-[11.5px] font-semibold text-slate-700">Workspace records</span>
                <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.09em] text-slate-500">
                  {store.records.length} saved
                </span>
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white">
                <Sparkles size={12} className="text-champagne-600" />
              </span>
            </button>

            {!configured && (
              <p className="mt-3 px-2 text-[10px] leading-relaxed text-slate-400">
                Local preview mode. Connect Supabase to sign in and scope records to your account.
              </p>
            )}

            <div className="mt-5 flex items-center gap-2 px-2 text-[10px] text-slate-400">
              <ShieldCheck size={13} className="text-emerald-600" />
              <span>Education and analysis — not professional advice.</span>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 lg:hidden">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-emerald-700">Specialist System 01</p>
                <h1 className="font-display text-[21px] text-slate-900">Master Accountant</h1>
              </div>
              <button
                type="button"
                onClick={() => setShowRecords((value) => !value)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.09em] text-slate-600"
              >
                {store.records.length} records
              </button>
            </div>

            <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-1 lg:hidden">
              <div className="flex w-max gap-1.5">
                {SECTIONS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.1em] whitespace-nowrap transition",
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200/80 bg-white/70 text-slate-500",
                      )}
                    >
                      <Icon size={12} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {!store.persisted && (
              <div className="mb-4">
                <Callout tone="warn" title="Workspace storage unavailable">
                  Saved records will last for this session only because browser storage is blocked. Calculations and documents still work.
                </Callout>
              </div>
            )}

            {showRecords && (
              <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-[0_18px_50px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-semibold text-slate-800">Saved workspace records</p>
                    <p className="mt-0.5 text-[11.5px] text-slate-400">
                      Calculations, findings and documents saved under this account in this browser.
                    </p>
                  </div>
                  {store.records.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Clear all saved Master Accountant records for this account? This cannot be undone.")) {
                          store.clearRecords();
                          setShowRecords(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                    >
                      <Trash2 size={12} /> Clear
                    </button>
                  )}
                </div>
                {store.records.length === 0 ? (
                  <p className="mt-3 text-[12px] text-slate-500">
                    No saved records yet. Use Save in any workspace section to keep an analysis, finding or statement.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {store.records.slice(0, 10).map((record) => (
                      <div key={record.id} className="rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-emerald-700">
                            {KIND_LABELS[record.kind] ?? record.kind}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${record.title}`}
                            onClick={() => store.removeRecord(record.id)}
                            className="text-slate-300 transition hover:text-rose-500"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                        <p className="mt-1 truncate text-[11.5px] font-semibold text-slate-700">{record.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-slate-500">{record.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section aria-label={sectionMeta.label}>
              {section === "intelligence" && <AccountingIntelligencePanel />}
              {section === "statements" && <FinancialStatementsPanel />}
              {section === "research" && <AccountingResearchPanel />}
              {section === "calculations" && <CalculationsPanel />}
              {section === "tax" && <TaxIntelligencePanel />}
              {section === "property" && <PropertyAccountingPanel />}
              {section === "documents" && <DocumentIntelligencePanel />}
              {section === "library" && <KnowledgeLibraryPanel />}
            </section>

            <footer className="mt-8 border-t border-slate-200/70 pt-4 text-[11.5px] leading-relaxed text-slate-400">
              CORTEX Master Accountant provides accounting education, calculations and analysis. It does not hold a PhD, professional accounting qualification or audit licence, and its output is not professional tax, audit, legal or investment advice. Verify current rules against authoritative sources before acting.
            </footer>
          </main>
        </div>
      </div>
    </WorkspaceStoreProvider>
  );
}

function Crest() {
  return (
    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-600/25 bg-emerald-50/70 text-emerald-700">
      <BrainCircuit size={26} strokeWidth={1.4} />
    </span>
  );
}
