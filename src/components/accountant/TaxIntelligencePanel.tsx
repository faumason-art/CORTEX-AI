"use client";

import { useMemo, useState } from "react";
import { Save } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  calculateCompanyTax,
  calculateGst,
  calculateIndividualTax,
  individualTaxCalculation,
  NZ_TAX_RULES,
  money,
  percent,
} from "@/lib/accountant/tax-nz";
import type { CalculationResult } from "@/lib/accountant/types";
import {
  AssumptionList,
  Callout,
  CheckboxField,
  CompactNumberInput,
  EvidenceBadge,
  Metric,
  MoneyInputGrid,
  Panel,
  ResultSteps,
  SectionIntro,
  SelectField,
  TABLE_CLASS,
  TD_CLASS,
  TD_NUM,
  TH_CLASS,
} from "./ui";
import { useAccountantWorkspace } from "./workspace-context";

type TaxTab = "individual" | "company" | "gst" | "rules";

const TABS: { id: TaxTab; label: string }[] = [
  { id: "individual", label: "Individual income tax" },
  { id: "company", label: "Company tax & imputation" },
  { id: "gst", label: "GST" },
  { id: "rules", label: "New Zealand rate register" },
];

export function TaxIntelligencePanel() {
  const { addRecord } = useAccountantWorkspace();
  const [tab, setTab] = useState<TaxTab>("individual");
  const [saved, setSaved] = useState<string | null>(null);

  const [taxableIncome, setTaxableIncome] = useState(120_000);
  const [includeAcc, setIncludeAcc] = useState(true);
  const [accEarnings, setAccEarnings] = useState(120_000);

  const [companyProfit, setCompanyProfit] = useState(250_000);
  const [dividend, setDividend] = useState(100_000);

  const [gstAmount, setGstAmount] = useState(115_000);
  const [gstBasis, setGstBasis] = useState<"GST_inclusive" | "GST_exclusive">(
    "GST_inclusive",
  );

  const individual = useMemo(
    () =>
      individualTaxCalculation({
        taxableIncome,
        includeAccLevy: includeAcc,
        accLevyLiableEarnings: accEarnings,
      }),
    [taxableIncome, includeAcc, accEarnings],
  );
  const individualBreakdown = useMemo(
    () =>
      calculateIndividualTax({
        taxableIncome,
        includeAccLevy: includeAcc,
        accLevyLiableEarnings: accEarnings,
      }),
    [taxableIncome, includeAcc, accEarnings],
  );
  const company = useMemo(
    () => calculateCompanyTax(companyProfit, dividend),
    [companyProfit, dividend],
  );
  const gst = useMemo(
    () => calculateGst({ amount: gstAmount, basis: gstBasis }),
    [gstAmount, gstBasis],
  );

  const activeCalculation: CalculationResult =
    tab === "individual" ? individual : tab === "company" ? company : gst;

  const saveActive = () => {
    if (tab === "rules") return;
    const id = addRecord({
      kind: "calculation",
      title: activeCalculation.title,
      summary: `${activeCalculation.kind} · ${activeCalculation.evidence} · calculated ${activeCalculation.performedAt.slice(0, 10)}`,
      data: activeCalculation,
    });
    setSaved(id ? "Calculation saved to your workspace." : "Nothing was saved — check the workspace notice.");
  };

  return (
    <div>
      <SectionIntro
        eyebrow="Tax Intelligence · New Zealand"
        title="New Zealand tax calculations and current rate register"
        description="Deterministic calculators for individual income tax, company tax and GST, paired with a dated register of New Zealand tax rules. Outputs are educational estimates and are not tax advice or filed-return figures."
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200/70 bg-white/70 p-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setSaved(null);
            }}
            className={cn(
              "rounded-lg px-3 py-2 text-[11.5px] font-medium transition",
              tab === item.id
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "individual" && (
        <div className="space-y-5">
          <Panel
            title="Individual progressive tax and ACC earners' levy"
            actions={
              <button
                type="button"
                onClick={saveActive}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-emerald-800"
              >
                <Save className="h-3.5 w-3.5" /> Save calculation
              </button>
            }
          >
            <MoneyInputGrid>
              <CompactNumberInput
                label="Taxable income (NZD)"
                value={taxableIncome}
                onChange={setTaxableIncome}
              />
              <CompactNumberInput
                label="ACC liable earnings (NZD)"
                value={accEarnings}
                onChange={setAccEarnings}
              />
              <div className="flex items-end pb-2">
                <CheckboxField
                  label="Include ACC earners' levy"
                  hint="1.67% of liable earnings entered; annual cap not auto-applied."
                  checked={includeAcc}
                  onChange={setIncludeAcc}
                />
              </div>
            </MoneyInputGrid>
          </Panel>

          <Panel title="Result">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Metric label="Income tax" value={money(individualBreakdown.incomeTax)} />
              <Metric
                label="ACC earners' levy"
                value={money(individualBreakdown.accLevy)}
              />
              <Metric
                label="Marginal rate"
                value={percent(individualBreakdown.marginalRate, 1)}
                tone="champagne"
              />
              <Metric
                label="After-tax income"
                value={money(individualBreakdown.afterTaxIncome)}
                tone="positive"
              />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className={TABLE_CLASS}>
                <thead>
                  <tr>
                    <th className={TH_CLASS}>Tax band</th>
                    <th className={TH_CLASS}>Rate</th>
                    <th className={cn(TH_CLASS, "text-right")}>Income in band</th>
                    <th className={cn(TH_CLASS, "text-right")}>Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {individualBreakdown.bracketBreakdown.map((bracket) => (
                    <tr key={bracket.label}>
                      <td className={TD_CLASS}>{bracket.label}</td>
                      <td className={TD_CLASS}>{percent(bracket.rate, 1)}</td>
                      <td className={TD_NUM}>{money(bracket.taxableInBracket)}</td>
                      <td className={TD_NUM}>{money(bracket.tax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {saved && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">
                {saved}
              </p>
            )}
          </Panel>

          <Panel title="Calculation steps">
            <ResultSteps steps={individual.steps} />
          </Panel>
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceBadge level={individual.evidence} />
            <span className="text-[11.5px] text-slate-500">
              Rates effective 1 April 2025; retrieved {individual.performedAt.slice(0, 10)}.
            </span>
          </div>
          <AssumptionList
            assumptions={individual.assumptions}
            limitations={individual.limitations}
          />
        </div>
      )}

      {tab === "company" && (
        <div className="space-y-5">
          <Panel
            title="Company income tax and imputation credit"
            actions={
              <button
                type="button"
                onClick={saveActive}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-emerald-800"
              >
                <Save className="h-3.5 w-3.5" /> Save calculation
              </button>
            }
          >
            <MoneyInputGrid>
              <CompactNumberInput
                label="Profit before tax (NZD)"
                value={companyProfit}
                onChange={setCompanyProfit}
              />
              <CompactNumberInput
                label="Dividend to distribute (NZD)"
                value={dividend}
                onChange={setDividend}
              />
            </MoneyInputGrid>
          </Panel>

          <Panel title="Result">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.entries(company.result).map(([key, value]) => (
                <Metric
                  key={key}
                  label={key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                  value={String(value)}
                />
              ))}
            </div>
            {saved && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">
                {saved}
              </p>
            )}
          </Panel>

          <Panel title="Calculation steps">
            <ResultSteps steps={company.steps} />
          </Panel>
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceBadge level={company.evidence} />
            <span className="text-[11.5px] text-slate-500">
              Standard company tax rate 28%. Maximum imputation ratio 28:72.
            </span>
          </div>
          <AssumptionList
            assumptions={company.assumptions}
            limitations={company.limitations}
          />
        </div>
      )}

      {tab === "gst" && (
        <div className="space-y-5">
          <Panel
            title="GST at 15%"
            actions={
              <button
                type="button"
                onClick={saveActive}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-emerald-800"
              >
                <Save className="h-3.5 w-3.5" /> Save calculation
              </button>
            }
          >
            <MoneyInputGrid>
              <CompactNumberInput
                label="Amount (NZD)"
                value={gstAmount}
                onChange={setGstAmount}
              />
              <SelectField
                label="Amount basis"
                value={gstBasis}
                onChange={(value) => setGstBasis(value as typeof gstBasis)}
                options={[
                  { value: "GST_inclusive", label: "GST inclusive" },
                  { value: "GST_exclusive", label: "GST exclusive" },
                ]}
              />
            </MoneyInputGrid>
          </Panel>

          <Panel title="Result">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {Object.entries(gst.result).map(([key, value]) => (
                <Metric
                  key={key}
                  label={key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                  value={String(value)}
                />
              ))}
            </div>
            {saved && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">
                {saved}
              </p>
            )}
          </Panel>

          <Panel title="Calculation steps">
            <ResultSteps steps={gst.steps} />
          </Panel>
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceBadge level={gst.evidence} />
            <span className="text-[11.5px] text-slate-500">
              Standard-rated supplies assumed; exempt and zero-rated supplies are not assessed.
            </span>
          </div>
          <AssumptionList assumptions={gst.assumptions} limitations={gst.limitations} />
        </div>
      )}

      {tab === "rules" && (
        <div className="space-y-4">
          <Callout tone="info" title="Dated rate register">
            These rule cards record rates and effective dates captured for the 2025–26 New Zealand tax year. They are a maintained reference, not live advice. Confirm the position for your tax year and circumstances against the linked source.
          </Callout>
          <div className="grid gap-4 lg:grid-cols-2">
            {NZ_TAX_RULES.map((rule) => (
              <article
                key={rule.title}
                className="rounded-2xl border border-slate-200/75 bg-white/78 p-5 shadow-[0_24px_60px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[13px] font-semibold text-slate-800">{rule.title}</h3>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-emerald-700">
                    {rule.value}
                  </span>
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">{rule.detail}</p>
                <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-slate-400">
                  Effective: {rule.effective}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <EvidenceBadge level={rule.evidence} />
                  <a
                    href={rule.source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[11px] text-emerald-700 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-800"
                  >
                    {rule.source.organisation} — {rule.source.title}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
