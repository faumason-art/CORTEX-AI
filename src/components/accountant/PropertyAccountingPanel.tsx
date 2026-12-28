"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  calculatePropertyFeasibility,
  money,
  percent,
} from "@/lib/accountant/tax-nz";
import type { PropertyInputs } from "@/lib/accountant/types";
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

const SAMPLE: PropertyInputs = {
  purchasePrice: 1_250_000,
  acquisitionCosts: 35_000,
  loanAmount: 800_000,
  interestRatePct: 6.5,
  loanTermYears: 30,
  interestOnly: false,
  weeklyRent: 950,
  vacancyPct: 5,
  annualOperatingExpenses: 22_000,
  annualCapexReserve: 5_000,
  rentGrowthPct: 3,
  expenseGrowthPct: 2.5,
  capitalGrowthPct: 3,
  holdYears: 10,
  sellingCostsPct: 4,
  taxRatePct: 33,
  depreciationAnnual: 12_000,
  interestDeductiblePct: 100,
  discountRatePct: 8,
  brightLineApplies: true,
  ownershipStructure: "individual",
  propertyType: "residential_rental",
};

const OWNERSHIP_OPTIONS: { value: PropertyInputs["ownershipStructure"]; label: string }[] = [
  { value: "individual", label: "Individual" },
  { value: "company", label: "Company" },
  { value: "trust", label: "Trust" },
  { value: "look_through_company", label: "Look-through company" },
  { value: "partnership", label: "Partnership" },
];

const PROPERTY_TYPE_OPTIONS: { value: PropertyInputs["propertyType"]; label: string }[] = [
  { value: "residential_rental", label: "Residential rental" },
  { value: "commercial", label: "Commercial" },
  { value: "short_stay", label: "Short stay" },
  { value: "development", label: "Development" },
];

const GRADE_COPY: Record<
  ReturnType<typeof calculatePropertyFeasibility>["grade"],
  { label: string; note: string; tone: "success" | "info" | "warn" }
> = {
  strong: {
    label: "Strong",
    note: "Year-one DSCR above 1.25× and positive NPV at the entered discount rate.",
    tone: "success",
  },
  moderate: {
    label: "Moderate",
    note: "Feasible on the entered assumptions, but headroom is not at the strong threshold.",
    tone: "info",
  },
  marginal: {
    label: "Marginal",
    note: "DSCR below 1.10× or negative NPV — the case needs closer scrutiny before proceeding.",
    tone: "warn",
  },
  negative: {
    label: "Negative",
    note: "Year-one after-tax cash flow is negative before capital growth or sale proceeds.",
    tone: "warn",
  },
};

export function PropertyAccountingPanel() {
  const { addRecord } = useAccountantWorkspace();
  const [input, setInput] = useState<PropertyInputs>(SAMPLE);
  const [saved, setSaved] = useState<string | null>(null);

  const result = useMemo(() => calculatePropertyFeasibility(input), [input]);
  const grade = GRADE_COPY[result.grade];

  const update = <K extends keyof PropertyInputs>(key: K, value: PropertyInputs[K]) => {
    setSaved(null);
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const save = () => {
    const id = addRecord({
      kind: "calculation",
      title: result.calculation.title,
      summary: `${result.grade.toUpperCase()} · equity ${money(result.initialEquity)} · NPV ${money(result.npv)} · IRR ${result.irr === null ? "n/a" : percent(result.irr, 2)}`,
      data: { input, result: result.calculation },
    });
    setSaved(id ? "Feasibility analysis saved to your workspace." : "Nothing was saved — check the workspace notice.");
  };

  return (
    <div>
      <SectionIntro
        eyebrow="Property Accounting"
        title="Property acquisition feasibility and annual cash flow"
        description="Model a New Zealand property acquisition across the hold period: rental income, operating costs, debt amortisation, tax, terminal sale, NPV and IRR. The model is an educational feasibility estimate, not a valuation or lending advice."
      />

      <div className="space-y-5">
        <Panel
          title="Acquisition and financing"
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
                <Save className="h-3.5 w-3.5" /> Save feasibility
              </button>
            </>
          }
        >
          <div className="space-y-5">
            <div>
              <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">
                Purchase and debt
              </p>
              <MoneyInputGrid>
                <CompactNumberInput label="Purchase price (NZD)" value={input.purchasePrice} onChange={(v) => update("purchasePrice", v)} />
                <CompactNumberInput label="Acquisition costs (NZD)" value={input.acquisitionCosts} onChange={(v) => update("acquisitionCosts", v)} />
                <CompactNumberInput label="Loan amount (NZD)" value={input.loanAmount} onChange={(v) => update("loanAmount", v)} />
                <CompactNumberInput label="Interest rate (%)" value={input.interestRatePct} onChange={(v) => update("interestRatePct", v)} />
                <CompactNumberInput label="Loan term (years)" value={input.loanTermYears} onChange={(v) => update("loanTermYears", v)} />
                <div className="flex items-end pb-2">
                  <CheckboxField
                    label="Interest-only loan"
                    hint="No principal repayments during the loan term."
                    checked={input.interestOnly}
                    onChange={(v) => update("interestOnly", v)}
                  />
                </div>
              </MoneyInputGrid>
            </div>

            <div>
              <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">
                Rental operations and growth
              </p>
              <MoneyInputGrid>
                <CompactNumberInput label="Weekly rent (NZD)" value={input.weeklyRent} onChange={(v) => update("weeklyRent", v)} />
                <CompactNumberInput label="Vacancy allowance (%)" value={input.vacancyPct} onChange={(v) => update("vacancyPct", v)} />
                <CompactNumberInput label="Annual operating expenses (NZD)" value={input.annualOperatingExpenses} onChange={(v) => update("annualOperatingExpenses", v)} />
                <CompactNumberInput label="Annual capex reserve (NZD)" value={input.annualCapexReserve} onChange={(v) => update("annualCapexReserve", v)} />
                <CompactNumberInput label="Rent growth (% p.a.)" value={input.rentGrowthPct} onChange={(v) => update("rentGrowthPct", v)} />
                <CompactNumberInput label="Expense growth (% p.a.)" value={input.expenseGrowthPct} onChange={(v) => update("expenseGrowthPct", v)} />
                <CompactNumberInput label="Capital growth (% p.a.)" value={input.capitalGrowthPct} onChange={(v) => update("capitalGrowthPct", v)} />
                <CompactNumberInput label="Hold period (years)" value={input.holdYears} onChange={(v) => update("holdYears", v)} />
              </MoneyInputGrid>
            </div>

            <div>
              <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">
                Tax, exit and structure
              </p>
              <MoneyInputGrid>
                <CompactNumberInput label="Selling costs on exit (%)" value={input.sellingCostsPct} onChange={(v) => update("sellingCostsPct", v)} />
                <CompactNumberInput label="Effective tax rate (%)" value={input.taxRatePct} onChange={(v) => update("taxRatePct", v)} />
                <CompactNumberInput label="Annual tax depreciation (NZD)" value={input.depreciationAnnual} onChange={(v) => update("depreciationAnnual", v)} />
                <CompactNumberInput label="Interest deductible (%)" value={input.interestDeductiblePct} onChange={(v) => update("interestDeductiblePct", v)} />
                <CompactNumberInput label="Discount rate for NPV (%)" value={input.discountRatePct} onChange={(v) => update("discountRatePct", v)} />
                <SelectField
                  label="Ownership structure"
                  value={input.ownershipStructure}
                  onChange={(v) => update("ownershipStructure", v as PropertyInputs["ownershipStructure"])}
                  options={OWNERSHIP_OPTIONS}
                />
                <SelectField
                  label="Property type"
                  value={input.propertyType}
                  onChange={(v) => update("propertyType", v as PropertyInputs["propertyType"])}
                  options={PROPERTY_TYPE_OPTIONS}
                />
                <div className="flex items-end pb-2">
                  <CheckboxField
                    label="Bright-line period applies"
                    hint="Flags potential terminal tax on sale within the bright-line period."
                    checked={input.brightLineApplies}
                    onChange={(v) => update("brightLineApplies", v)}
                  />
                </div>
              </MoneyInputGrid>
            </div>
          </div>
          {saved && (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">{saved}</p>
          )}
        </Panel>

        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <Panel title="Feasibility grade">
            <Callout tone={grade.tone} title={`${grade.label} · ${result.grade.toUpperCase()}`}>
              {grade.note}
            </Callout>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <EvidenceBadge level="ASSUMED" />
              <span className="text-[11px] text-slate-500">
                Output is an estimate based entirely on user-entered assumptions.
              </span>
            </div>
          </Panel>

          <Panel title="Headline metrics">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Metric label="Total cost" value={money(result.totalCost, "NZD", 0)} />
              <Metric label="Initial equity" value={money(result.initialEquity, "NZD", 0)} />
              <Metric label="Loan-to-value" value={percent(result.lvr, 1)} tone="champagne" />
              <Metric label="Gross yield" value={percent(result.grossYield, 2)} />
              <Metric label="Net yield" value={percent(result.netYield, 2)} />
              <Metric label="Cap rate" value={percent(result.capRate, 2)} />
              <Metric label="Cash-on-cash (pre-tax)" value={percent(result.cashOnCash, 2)} />
              <Metric
                label="After-tax cash-on-cash"
                value={percent(result.afterTaxCashOnCash, 2)}
                tone={result.afterTaxCashOnCash >= 0 ? "positive" : "negative"}
              />
              <Metric
                label="DSCR (year 1)"
                value={result.dscr > 0 ? `${result.dscr.toFixed(2)}×` : "n/a"}
                tone={result.dscr >= 1.25 ? "positive" : result.dscr < 1.1 ? "negative" : "champagne"}
              />
              <Metric label="Break-even occupancy" value={percent(result.breakEvenOccupancy, 1)} />
              <Metric
                label="NPV"
                value={money(result.npv, "NZD", 0)}
                tone={result.npv >= 0 ? "positive" : "negative"}
              />
              <Metric
                label="IRR"
                value={result.irr === null ? "—" : percent(result.irr, 2)}
                tone={result.irr !== null && result.irr >= input.discountRatePct / 100 ? "positive" : "champagne"}
              />
              <Metric label="Equity multiple" value={`${result.equityMultiple.toFixed(2)}×`} />
              <Metric
                label="Total net profit"
                value={money(result.totalProfit, "NZD", 0)}
                tone={result.totalProfit >= 0 ? "positive" : "negative"}
              />
              <Metric label="Terminal sale price" value={money(result.terminalSalePrice, "NZD", 0)} />
              <Metric label="Terminal tax" value={money(result.terminalTax, "NZD", 0)} />
            </div>
          </Panel>
        </div>

        {result.warnings.length > 0 && (
          <Callout tone="warn" title="Review points">
            <ul className="space-y-1">
              {result.warnings.map((warning, index) => (
                <li key={index} className="flex gap-1.5">
                  <span>•</span>
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </Callout>
        )}

        <Panel
          title="Year-by-year cash flow"
          subtitle="After-tax cash flow is net operating income less debt service and tax, with excess tax losses carried forward."
        >
          <div className="overflow-x-auto">
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Year</th>
                  <th className={cn(TH_CLASS, "text-right")}>Rent</th>
                  <th className={cn(TH_CLASS, "text-right")}>Opex</th>
                  <th className={cn(TH_CLASS, "text-right")}>NOI</th>
                  <th className={cn(TH_CLASS, "text-right")}>Debt service</th>
                  <th className={cn(TH_CLASS, "text-right")}>Tax paid</th>
                  <th className={cn(TH_CLASS, "text-right")}>After-tax CF</th>
                  <th className={cn(TH_CLASS, "text-right")}>Closing loan</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.year}>
                    <td className={TD_CLASS}>{row.year}</td>
                    <td className={TD_NUM}>{money(row.rent, "NZD", 0)}</td>
                    <td className={TD_NUM}>{money(row.operatingExpenses, "NZD", 0)}</td>
                    <td className={TD_NUM}>{money(row.netOperatingIncome, "NZD", 0)}</td>
                    <td className={TD_NUM}>{money(row.debtService, "NZD", 0)}</td>
                    <td className={TD_NUM}>{money(row.taxPaid, "NZD", 0)}</td>
                    <td
                      className={cn(
                        TD_NUM,
                        row.afterTaxCashFlow >= 0 ? "text-emerald-700" : "text-rose-600",
                      )}
                    >
                      {money(row.afterTaxCashFlow, "NZD", 0)}
                    </td>
                    <td className={TD_NUM}>{money(row.closingLoanBalance, "NZD", 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            Annual debt service {money(result.annualDebtService, "NZD", 0)} · year-one effective rent{" "}
            {money(result.yearOneRent, "NZD", 0)} · year-one NOI {money(result.yearOneNoi, "NZD", 0)}.
          </p>
        </Panel>

        <Panel title="Calculation steps">
          <ResultSteps steps={result.steps} />
        </Panel>

        <AssumptionList
          assumptions={[
            "Rent, expenses, capital growth and discount rate are constant annual rates applied from year one.",
            "Tax is calculated on taxable rental income after deductible interest and depreciation, with losses ring-fenced and carried forward.",
            `Effective tax rate ${percent(input.taxRatePct / 100, 1)} and ${percent(input.interestDeductiblePct / 100, 0)} interest deductibility apply for the full hold period.`,
            "Sale occurs at the end of the hold period at the grown capital value; selling costs and terminal tax are deducted from proceeds.",
          ]}
          limitations={[
            "Not a property valuation, tax opinion, lender assessment or investment recommendation.",
            "No insurance, body corporate, rates, property management, maintenance variability, GST or bright-line exemptions are modelled beyond the entered lines.",
            "New Zealand tax rules vary by acquisition date, ownership structure and property use; confirm current treatment against Inland Revenue guidance.",
          ]}
          warnings={result.warnings}
        />
      </div>
    </div>
  );
}
