"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import {
  ACCOUNT_NAMES,
  EXAMPLE_ACCOUNTANT_JOURNAL,
  buildFinancialStatements,
  validateJournal,
} from "@/lib/accountant/statements";
import { money } from "@/lib/accountant/tax-nz";
import type { FinancialStatements, JournalLine, StatementLine } from "@/lib/accountant/types";
import { useAccountantWorkspace, formatDateTime } from "./workspace-context";
import {
  Callout,
  CompactNumberInput,
  EmptyState,
  Metric,
  Panel,
  PrimaryButton,
  SecondaryButton,
  SectionIntro,
  TD_CLASS,
  TD_NUM,
  TH_CLASS,
} from "./ui";

function newLineId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `line-${crypto.randomUUID()}`;
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneExample(): JournalLine[] {
  return EXAMPLE_ACCOUNTANT_JOURNAL.map((line) => ({ ...line }));
}

function StatementSection({
  title,
  lines,
  total,
  totalLabel,
}: {
  title: string;
  lines: StatementLine[];
  total: number;
  totalLabel: string;
}) {
  return (
    <div>
      <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.11em] text-slate-500">
        {title}
      </p>
      <table className="mt-2 w-full border-collapse text-[12px]">
        <tbody>
          {lines.length === 0 && (
            <tr>
              <td className="py-2 text-[11.5px] text-slate-400">No items in this section.</td>
              <td />
            </tr>
          )}
          {lines.map((line) => (
            <tr key={line.label}>
              <td className="border-b border-slate-100 py-1.5 pr-3 text-slate-600">
                {line.label}
                {line.note && (
                  <span className="block text-[11px] leading-snug text-slate-500">{line.note}</span>
                )}
              </td>
              <td className="whitespace-nowrap border-b border-slate-100 py-1.5 text-right font-mono text-[11.5px] tabular-nums text-slate-700">
                {money(line.amount)}
              </td>
            </tr>
          ))}
          <tr>
            <td className="pt-2 text-[11.5px] font-semibold text-slate-800">{totalLabel}</td>
            <td className="whitespace-nowrap pt-2 text-right font-mono text-[12px] font-semibold tabular-nums text-slate-900">
              {money(total)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function FinancialStatementsPanel() {
  const { records, removeRecord, addRecord, loaded } = useAccountantWorkspace();
  const [lines, setLines] = useState<JournalLine[]>(() => cloneExample());
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (loaded) setLines((current) => (current.length ? current : cloneExample()));
  }, [loaded]);

  const validation = useMemo(() => validateJournal(lines), [lines]);
  const statements: FinancialStatements = useMemo(() => buildFinancialStatements(lines), [lines]);

  const updateLine = (id: string, patch: Partial<JournalLine>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
    setMessage(null);
  };

  const addLine = () => {
    setLines((current) => [
      ...current,
      {
        id: newLineId(),
        account: ACCOUNT_NAMES[0] ?? "Cash at bank",
        narration: "",
        debit: 0,
        credit: 0,
      },
    ]);
    setMessage(null);
  };

  const removeLine = (id: string) => {
    setLines((current) => current.filter((line) => line.id !== id));
    setMessage(null);
  };

  const saveStatements = () => {
    const bs = statements.balanceSheet;
    const summary = `Income ${money(statements.profitAndLoss.totalIncome)} · Net profit ${money(
      statements.profitAndLoss.netProfit,
    )} · Total assets ${money(bs.totalAssets)} · ${
      bs.balanced ? "Balance sheet balances" : `Balance sheet out by ${money(bs.difference)}`
    }`;
    const id = addRecord({
      kind: "statement",
      title: `Financial statements — ${validation.balanced ? "trial balance balanced" : "review required"}`,
      summary,
      data: { lines, statements },
    });
    setMessage(id ? "Statements saved to your workspace records." : "Connect an account to save workspace records.");
  };

  const loadSaved = (data: unknown) => {
    if (!data || typeof data !== "object") return;
    const candidate = (data as { lines?: unknown }).lines;
    if (!Array.isArray(candidate)) return;
    const restored: JournalLine[] = candidate
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : newLineId(),
        account: typeof item.account === "string" ? item.account : ACCOUNT_NAMES[0] ?? "Cash at bank",
        narration: typeof item.narration === "string" ? item.narration : "",
        debit: Number.isFinite(Number(item.debit)) ? Number(item.debit) : 0,
        credit: Number.isFinite(Number(item.credit)) ? Number(item.credit) : 0,
      }))
      .filter((line) => ACCOUNT_NAMES.includes(line.account));
    if (restored.length) {
      setLines(restored);
      setMessage("Loaded saved journal into the ledger.");
    }
  };

  const savedStatements = records.filter((record) => record.kind === "statement");
  const pl = statements.profitAndLoss;
  const bs = statements.balanceSheet;

  return (
    <div className="space-y-6">
      <SectionIntro
        eyebrow="02 · Financial Statements"
        title="General ledger to financial statements"
        description="Enter or adjust double-entry journal lines using the built-in chart of accounts. The trial balance, statement of profit or loss and statement of financial position are recalculated deterministically from your entries, with balance checks and review findings."
      />

      <Callout tone="info" title="Basis of preparation">
        This is an accounting analysis workspace, not a statutory financial report or assurance service. Entries
        reflect only the data you input; no tax, consolidation, depreciation or accrual adjustments are inferred.
      </Callout>

      <Panel
        title="General journal"
        subtitle="Each line takes either a debit or a credit. The trial balance must balance before statements are meaningful."
        actions={
          <>
            <SecondaryButton onClick={() => { setLines(cloneExample()); setMessage(null); }}>
              <RotateCcw size={12} /> Example journal
            </SecondaryButton>
            <SecondaryButton onClick={() => { setLines([]); setMessage(null); }}>
              Clear
            </SecondaryButton>
            <PrimaryButton onClick={addLine} className="bg-emerald-700 hover:bg-emerald-800">
              <Plus size={12} /> Add line
            </PrimaryButton>
          </>
        }
      >
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr>
                <th className={TH_CLASS}>Account</th>
                <th className={TH_CLASS}>Narration</th>
                <th className={`${TH_CLASS} text-right`}>Debit (NZD)</th>
                <th className={`${TH_CLASS} text-right`}>Credit (NZD)</th>
                <th className={TH_CLASS} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="border-b border-slate-900/[0.055] py-2 pr-2">
                    <select
                      aria-label="Account"
                      value={line.account}
                      onChange={(event) => updateLine(line.id, { account: event.target.value })}
                      className="w-full min-w-[170px] rounded-lg border border-slate-200/90 bg-white/85 px-2 py-1 text-[12px] text-slate-700 outline-none focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10"
                    >
                      {ACCOUNT_NAMES.map((account) => (
                        <option key={account} value={account}>
                          {account}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-b border-slate-900/[0.055] py-2 pr-2">
                    <input
                      aria-label="Narration"
                      value={line.narration}
                      placeholder="Describe the transaction"
                      onChange={(event) => updateLine(line.id, { narration: event.target.value })}
                      className="w-full rounded-lg border border-slate-200/90 bg-white/85 px-2 py-1 text-[12px] text-slate-700 outline-none placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10"
                    />
                  </td>
                  <td className="w-32 border-b border-slate-900/[0.055] py-2 pr-2">
                    <CompactNumberInput
                      label={`Debit amount for ${line.account}`}
                      value={line.debit}
                      onChange={(value) => updateLine(line.id, { debit: value, credit: value > 0 ? 0 : line.credit })}
                    />
                  </td>
                  <td className="w-32 border-b border-slate-900/[0.055] py-2 pr-2">
                    <CompactNumberInput
                      label={`Credit amount for ${line.account}`}
                      value={line.credit}
                      onChange={(value) => updateLine(line.id, { credit: value, debit: value > 0 ? 0 : line.debit })}
                    />
                  </td>
                  <td className="border-b border-slate-100 py-1.5 text-right">
                    <button
                      type="button"
                      aria-label={`Remove ${line.account} line`}
                      onClick={() => removeLine(line.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {lines.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[12px] text-slate-400">
                    No journal lines. Add a line or restore the example journal.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="pt-3 text-right font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
                  Totals
                </td>
                <td className="border-t border-slate-900/[0.09] pt-3 pr-2 text-right font-mono text-[12px] font-semibold tabular-nums text-slate-900">
                  {money(validation.totalDebits)}
                </td>
                <td className="border-t border-slate-900/[0.09] pt-3 pr-2 text-right font-mono text-[12px] font-semibold tabular-nums text-slate-900">
                  {money(validation.totalCredits)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mt-4 space-y-2">
          {validation.balanced ? (
            <Callout tone="success" title="Trial balance balanced">
              Total debits equal total credits at {money(validation.totalDebits)} across {validation.lineCount} valid
              lines.
            </Callout>
          ) : (
            <Callout tone="warn" title="Trial balance requires attention">
              Debits {money(validation.totalDebits)} vs credits {money(validation.totalCredits)} — difference{" "}
              {money(validation.totalDebits - validation.totalCredits)}.
            </Callout>
          )}
          {validation.errors.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-champagne-400/45 bg-champagne-200/15 px-4 py-3 text-[11.5px] leading-relaxed text-champagne-700">
              {validation.errors.map((error, index) => (
                <li key={index}>• {error}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <PrimaryButton onClick={saveStatements}>
            <Save size={12} /> Save statements
          </PrimaryButton>
          {message && <span className="text-[11.5px] text-emerald-700">{message}</span>}
        </div>
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Total income" value={money(pl.totalIncome)} />
        <Metric
          label="Net profit / (loss)"
          value={money(pl.netProfit)}
          tone={pl.netProfit >= 0 ? "positive" : "negative"}
        />
        <Metric label="Total assets" value={money(bs.totalAssets)} />
        <Metric
          label="Balance sheet difference"
          value={money(bs.difference)}
          tone={bs.balanced ? "positive" : "negative"}
          hint={bs.balanced ? "Assets = liabilities + equity" : "Review classification or entries"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Statement of profit or loss" subtitle="Period result from income and expense accounts">
          <div className="space-y-5">
            <StatementSection title="Income" lines={pl.income} total={pl.totalIncome} totalLabel="Total income" />
            <StatementSection
              title="Expenses"
              lines={pl.expenses}
              total={pl.totalExpenses}
              totalLabel="Total expenses"
            />
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-50/50 px-3.5 py-3">
              <span className="text-[12px] font-semibold text-slate-800">Net profit / (loss)</span>
              <span
                className={`font-mono text-[14px] font-semibold tabular-nums ${
                  pl.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {money(pl.netProfit)}
              </span>
            </div>
          </div>
        </Panel>

        <Panel title="Statement of financial position" subtitle="Assets, liabilities and equity at the reporting date">
          <div className="space-y-5">
            <StatementSection
              title="Current assets"
              lines={bs.currentAssets}
              total={bs.totalCurrentAssets}
              totalLabel="Total current assets"
            />
            <StatementSection
              title="Non-current assets"
              lines={bs.nonCurrentAssets}
              total={bs.totalNonCurrentAssets}
              totalLabel="Total non-current assets"
            />
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white/70 px-3.5 py-2.5">
              <span className="text-[12px] font-semibold text-slate-800">Total assets</span>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-slate-900">
                {money(bs.totalAssets)}
              </span>
            </div>
            <StatementSection
              title="Current liabilities"
              lines={bs.currentLiabilities}
              total={bs.totalCurrentLiabilities}
              totalLabel="Total current liabilities"
            />
            <StatementSection
              title="Non-current liabilities"
              lines={bs.nonCurrentLiabilities}
              total={bs.totalNonCurrentLiabilities}
              totalLabel="Total non-current liabilities"
            />
            <StatementSection
              title="Equity"
              lines={bs.equity}
              total={bs.totalEquity}
              totalLabel="Total equity"
            />
            <div
              className={`flex items-center justify-between rounded-xl border px-3.5 py-3 ${
                bs.balanced
                  ? "border-emerald-500/25 bg-emerald-50/50"
                  : "border-rose-300/60 bg-rose-50/40"
              }`}
            >
              <span className="text-[12px] font-semibold text-slate-800">Total equity and liabilities</span>
              <span
                className={`font-mono text-[14px] font-semibold tabular-nums ${
                  bs.balanced ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {money(bs.totalEquityAndLiabilities)}
              </span>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Automated review findings" subtitle="Balance, liquidity and equity checks from the engine">
        {statements.findings.length === 0 ? (
          <EmptyState>No findings for the current entries.</EmptyState>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {statements.findings.map((finding, index) => (
              <li
                key={index}
                className="rounded-xl border border-slate-200/70 bg-white/65 px-3.5 py-2.5 text-[12px] leading-relaxed text-slate-600"
              >
                {finding}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">
          Findings are deterministic checks on the entered journal (trial balance equality, balance sheet equality,
          working capital and equity). They are not an audit opinion.
        </p>
      </Panel>

      <Panel title="Saved statement records" subtitle="Stored for your account in this browser workspace">
        {savedStatements.length === 0 ? (
          <EmptyState>No saved statement records yet. Use “Save statements” above.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {savedStatements.map((record) => (
              <li
                key={record.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200/70 bg-white/65 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-slate-800">{record.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{record.summary}</p>
                  <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.07em] text-slate-500">
                    {formatDateTime(record.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SecondaryButton onClick={() => loadSaved(record.data)}>Load journal</SecondaryButton>
                  <SecondaryButton onClick={() => removeRecord(record.id)}>Delete</SecondaryButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
