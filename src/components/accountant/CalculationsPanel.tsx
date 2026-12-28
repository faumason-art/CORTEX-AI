"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { cn } from "@/lib/cn";
import { analyseFinancialRatios, type RatioInput } from "@/lib/accountant/calculators";
import { money } from "@/lib/accountant/tax-nz";
import {
  AssumptionList,
  Callout,
  CompactNumberInput,
  EvidenceBadge,
  Metric,
  MoneyInputGrid,
  Panel,
  ResultSteps,
  SectionIntro,
} from "./ui";
import { useAccountantWorkspace } from "./workspace-context";

const SAMPLE: RatioInput = {
  revenue: 1_200_000,
  costOfGoodsSold: 720_000,
  operatingExpenses: 180_000,
  depreciationAmortisation: 55_000,
  interestExpense: 42_000,
  taxExpense: 59_000,
  currentAssets: 310_000,
  inventory: 120_000,
  cash: 70_000,
  accountsReceivable: 120_000,
  accountsPayable: 95_000,
  currentLiabilities: 210_000,
  totalAssets: 1_450_000,
  totalLiabilities: 820_000,
  totalEquity: 630_000,
  operatingCashFlow: 205_000,
  capitalExpenditure: 65_000,
  dividendsPaid: 20_000,
  sharesOutstanding: 100_000,
  sharePrice: 12.5,
};

type FieldDef = { key: keyof RatioInput; label: string; suffix?: string };

const FIELD_GROUPS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Income statement",
    fields: [
      { key: "revenue", label: "Revenue" },
      { key: "costOfGoodsSold", label: "Cost of goods sold" },
      { key: "operatingExpenses", label: "Operating expenses" },
      { key: "depreciationAmortisation", label: "Depreciation & amortisation" },
      { key: "interestExpense", label: "Interest expense" },
      { key: "taxExpense", label: "Tax expense" },
    ],
  },
  {
    title: "Balance sheet — current",
    fields: [
      { key: "currentAssets", label: "Current assets" },
      { key: "inventory", label: "Inventory" },
      { key: "cash", label: "Cash" },
      { key: "accountsReceivable", label: "Accounts receivable" },
      { key: "accountsPayable", label: "Accounts payable" },
      { key: "currentLiabilities", label: "Current liabilities" },
    ],
  },
  {
    title: "Balance sheet — structure",
    fields: [
      { key: "totalAssets", label: "Total assets" },
      { key: "totalLiabilities", label: "Total liabilities" },
      { key: "totalEquity", label: "Total equity" },
      { key: "operatingCashFlow", label: "Operating cash flow" },
      { key: "capitalExpenditure", label: "Capital expenditure" },
      { key: "dividendsPaid", label: "Dividends paid" },
      { key: "sharesOutstanding", label: "Shares outstanding" },
      { key: "sharePrice", label: "Share price (NZD)" },
    ],
  },
];

const GROUP_LABELS: Record<string, string> = {
  profitability: "Profitability",
  liquidity: "Liquidity",
  solvency: "Solvency & leverage",
  efficiency: "Efficiency & cash",
  valuation: "Valuation",
};

export function CalculationsPanel() {
  const { addRecord } = useAccountantWorkspace();
  const [input, setInput] = useState<RatioInput>(SAMPLE);
  const [saved, setSaved] = useState<string | null>(null);

  const analysis = useMemo(() => analyseFinancialRatios(input), [input]);

  const update = (key: keyof RatioInput, value: number) => {
    setSaved(null);
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const balanceGap = input.totalAssets - (input.totalLiabilities + input.totalEquity);

  const save = () => {
    const id = addRecord({
      kind: "calculation",
      title: "Financial ratio analysis",
      summary: `Revenue ${money(input.revenue)} · ${analysis.metrics.length} ratios calculated · equity gap ${money(balanceGap)}`,
      data: {
        input,
        metrics: analysis.metrics,
        findings: analysis.findings,
        warnings: analysis.warnings,
      },
    });
    setSaved(id ? "Saved to your workspace." : "Nothing was saved — check the workspace notice.");
  };

  return (
    <div>
      <SectionIntro
        eyebrow="Calculations"
        title="Financial analysis with visible formulas"
        description="Enter reported or provisional figures and inspect each ratio's formula, substitution and interpretation. Totals are recalculated live; nothing is inferred beyond the numbers you supply."
      />

      <div className="space-y-5">
        <Panel
          title="Inputs"
          subtitle="All amounts in NZD for the same reporting period. Balance-sheet figures must reconcile: total assets = total liabilities + total equity."
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setInput(SAMPLE);
                  setSaved(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset sample
              </button>
              <button
                type="button"
                onClick={save}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-emerald-800"
              >
                <Save className="h-3.5 w-3.5" /> Save analysis
              </button>
            </>
          }
        >
          <div className="space-y-5">
            {FIELD_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">
                  {group.title}
                </p>
                <MoneyInputGrid>
                  {group.fields.map((field) => (
                    <CompactNumberInput
                      key={field.key}
                      label={field.label}
                      value={input[field.key]}
                      onChange={(value) => update(field.key, value)}
                    />
                  ))}
                </MoneyInputGrid>
              </div>
            ))}
          </div>
          {Math.abs(balanceGap) > 0.01 && (
            <div className="mt-4">
              <Callout tone="warn" title="Balance sheet does not reconcile">
                Total assets differ from total liabilities plus equity by {money(balanceGap)}. Ratios still calculate, but solvency readings may be unreliable until this is corrected.
              </Callout>
            </div>
          )}
          {saved && (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">
              {saved}
            </p>
          )}
        </Panel>

        <div className="flex flex-wrap items-center gap-2">
          <EvidenceBadge level="ASSUMED" />
          <p className="text-[11.5px] text-slate-500">
            Ratio outputs are deterministic calculations from user-entered figures. They are not verified financial data.
          </p>
        </div>

        <Panel title="Key outputs" subtitle="Values derived directly from the input set.">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Metric label="Revenue" value={money(input.revenue)} />
            <Metric
              label="Net income (implied)"
              value={money(
                input.revenue -
                  input.costOfGoodsSold -
                  input.operatingExpenses -
                  input.depreciationAmortisation -
                  input.interestExpense -
                  input.taxExpense,
              )}
            />
            <Metric label="Equity" value={money(input.totalEquity)} />
            <Metric
              label="Working capital"
              value={money(input.currentAssets - input.currentLiabilities)}
              tone={input.currentAssets - input.currentLiabilities >= 0 ? "positive" : "negative"}
            />
          </div>
        </Panel>

        {Object.entries(GROUP_LABELS).map(([groupKey, groupLabel]) => {
          const metrics = analysis.metrics.filter((metric) => metric.group === groupKey);
          if (!metrics.length) return null;
          return (
            <Panel key={groupKey} title={groupLabel}>
              <div className="grid gap-3 lg:grid-cols-2">
                {metrics.map((metric) => (
                  <div
                    key={metric.key}
                    className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-slate-800">{metric.label}</p>
                      <p className="font-mono text-[13px] font-semibold tabular-nums text-emerald-700">
                        {metric.display}
                      </p>
                    </div>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      {metric.formula}
                    </p>
                    <p className="mt-1 text-[11.5px] text-slate-500">{metric.substituted}</p>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
                      {metric.interpretation}
                    </p>
                    <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">
                      {metric.caveat}
                    </p>
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}

        {analysis.findings.length > 0 && (
          <Panel title="Analytical findings">
            <ul className="space-y-1.5 text-[12px] leading-relaxed text-slate-600">
              {analysis.findings.map((finding, index) => (
                <li key={index} className="flex gap-2">
                  <span className="text-emerald-600">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel title="Calculation trail">
          <ResultSteps
            steps={analysis.metrics.slice(0, 10).map((metric) => ({
              label: metric.label,
              formula: metric.formula,
              substituted: metric.substituted,
              result: metric.display,
            }))}
          />
        </Panel>

        <AssumptionList
          assumptions={[
            "All figures relate to the same entity and reporting period.",
            "Ratios use period-end balance-sheet balances; average balances are not computed.",
            "Net income is derived as revenue less the entered expense lines without other income or adjustments.",
          ]}
          limitations={[
            "Ratio analysis is diagnostic, not a conclusion on creditworthiness, solvency or investment merit.",
            "Accounting-policy differences, seasonality, one-off items and off-balance-sheet exposures are not adjusted.",
          ]}
          warnings={analysis.warnings}
        />
      </div>
    </div>
  );
}
