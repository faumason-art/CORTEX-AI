/**
 * Deterministic financial calculation engine for CORTEX Financial and
 * Investment Intelligence. No language model is involved in arithmetic.
 */
import type { CalculationResult, CalculationStep, PropertyFacts } from "./types";
import { createId } from "./evidence";

const now = () => new Date().toISOString();

function isNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function step(label: string, expression: string, value: number | string): CalculationStep {
  return { label, expression, value };
}

function calc(
  system: CalculationResult["system"],
  title: string,
  formula: string,
  inputs: CalculationResult["inputs"],
  assumptions: string[],
  steps: CalculationStep[],
  outputs: CalculationResult["outputs"],
  units: CalculationResult["units"],
  warnings: string[] = [],
): CalculationResult {
  return {
    id: createId("calc"),
    system,
    title,
    formula,
    inputs,
    assumptions,
    steps,
    outputs,
    units,
    evidenceLevel: "VERIFIED",
    computedAt: now(),
    warnings,
  };
}

export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function annualRentFromFacts(facts: PropertyFacts): number | null {
  if (isNum(facts.annualRent)) return facts.annualRent;
  if (isNum(facts.weeklyRent)) return round(facts.weeklyRent * 52, 2);
  return null;
}

export function effectiveGrossIncome(annualRent: number, vacancyRatePct = 0): number {
  return round(annualRent * (1 - Math.min(100, Math.max(0, vacancyRatePct)) / 100), 2);
}

export function grossYieldPct(price: number, annualRent: number): number {
  return round((annualRent / price) * 100, 2);
}

export function capRatePct(noi: number, price: number): number {
  return round((noi / price) * 100, 2);
}

/** Deterministic property income & yield analysis from explicit inputs only. */
export function analysePropertyIncome(facts: PropertyFacts, currency = "NZD"): CalculationResult[] {
  const results: CalculationResult[] = [];
  const price = isNum(facts.marketValue) ? facts.marketValue : facts.askingPrice;
  const annualRent = annualRentFromFacts(facts);
  const vacancy = facts.vacancyRatePct ?? 0;
  const opex = facts.annualOperatingExpenses ?? 0;

  if (isNum(price) && price > 0 && isNum(annualRent)) {
    const egi = effectiveGrossIncome(annualRent, vacancy);
    const noi = round(egi - opex, 2);
    const gross = grossYieldPct(price, annualRent);
    const net = capRatePct(noi, price);
    const breakEvenOccupancyPct = egi > 0 ? round(Math.min(100, (opex / annualRent) * 100), 2) : 0;
    const warning =
      opex === 0
        ? ["Operating expenses were not supplied (0); net yield is therefore only a gross-of-cost ceiling, not a true net yield."]
        : [];
    results.push(
      calc(
        "financial",
        "Property income, yield and break-even",
        "EGI = Rent × (1 − vacancy); NOI = EGI − OpEx; Gross yield = Rent ÷ Price; Net yield = NOI ÷ Price; Break-even occupancy = OpEx ÷ Rent",
        {
          price,
          annualRent,
          vacancyRatePct: vacancy,
          annualOperatingExpenses: opex,
        },
        [
          `Currency: ${currency}.`,
          `Vacancy assumed at ${vacancy}% (user input or default 0%).`,
          `Operating expenses ${opex === 0 ? "assumed 0 (NOT supplied)" : "as supplied"} exclude finance costs and tax.`,
        ],
        [
          step("Effective gross income", `EGI = ${annualRent} × (1 − ${vacancy}%)`, egi),
          step("Net operating income", `NOI = ${egi} − ${opex}`, noi),
          step("Gross yield", `Gross yield = ${annualRent} ÷ ${price} × 100`, gross),
          step("Net yield", `Net yield = ${noi} ÷ ${price} × 100`, net),
          step("Break-even occupancy", `OpEx ÷ Rent × 100`, breakEvenOccupancyPct),
        ],
        {
          effectiveGrossIncome: egi,
          netOperatingIncome: noi,
          grossYieldPct: gross,
          netYieldPct: net,
          breakEvenOccupancyPct,
        },
        {
          effectiveGrossIncome: currency,
          netOperatingIncome: currency,
          grossYieldPct: "%",
          netYieldPct: "%",
          breakEvenOccupancyPct: "%",
        },
        warning,
      ),
    );
  }

  if (isNum(facts.loanAmount) && facts.loanAmount > 0 && isNum(facts.interestRatePct)) {
    const annualInterest = round(facts.loanAmount * (facts.interestRatePct / 100), 2);
    const monthlyRate = facts.interestRatePct / 100 / 12;
    const months = Math.round((facts.loanTermYears ?? 25) * 12);
    const payment =
      monthlyRate > 0 && months > 0
        ? round((facts.loanAmount * monthlyRate) / (1 - (1 + monthlyRate) ** -months), 2)
        : round(facts.loanAmount / Math.max(1, months), 2);
    const annualDebtService = facts.interestOnly ? annualInterest : round(payment * 12, 2);
    const egi = isNum(annualRent) ? effectiveGrossIncome(annualRent, vacancy) : null;
    const noi = isNum(egi) ? round(egi - opex, 2) : null;
    const dscr = isNum(noi) && annualDebtService > 0 ? round(noi / annualDebtService, 2) : null;
    const lvr = isNum(price) && price > 0 ? round((facts.loanAmount / price) * 100, 2) : null;
    results.push(
      calc(
        "financial",
        "Debt service, DSCR and leverage",
        "Interest = Loan × rate; Amortising payment = P × r ÷ (1 − (1 + r)^−n); DSCR = NOI ÷ annual debt service; LVR = Loan ÷ Price",
        {
          loanAmount: facts.loanAmount,
          interestRatePct: facts.interestRatePct,
          loanTermYears: facts.loanTermYears ?? 25,
          interestOnly: Boolean(facts.interestOnly),
          monthlyPayment: payment,
          annualDebtService,
          dscr,
          lvrPct: lvr,
        },
        [
          `Interest rate held constant at ${facts.interestRatePct}% for the full term (no rate reset).`,
          `Term ${facts.loanTermYears ?? 25} years, ${facts.interestOnly ? "interest-only" : "principal-and-interest amortising"} repayment.`,
          "DSCR uses net operating income before tax and excludes capital expenditure.",
        ],
        [
          step("Annual interest cost", `${facts.loanAmount} × ${facts.interestRatePct}%`, annualInterest),
          step("Monthly debt service", facts.interestOnly ? `Interest ÷ 12` : `P × r ÷ (1 − (1+r)^−n)`, payment),
          step("Annual debt service", `Monthly × 12`, annualDebtService),
          ...(isNum(noi) ? [step("Debt service cover ratio", `DSCR = ${noi} ÷ ${annualDebtService}`, dscr as number)] : []),
          ...(isNum(lvr) ? [step("Loan-to-value ratio", `LVR = ${facts.loanAmount} ÷ ${price} × 100`, lvr)] : []),
        ],
        {
          annualInterest,
          monthlyPayment: payment,
          annualDebtService,
          dscr,
          lvrPct: lvr,
        },
        { annualInterest: currency, monthlyPayment: currency, annualDebtService: currency, dscr: "x", lvrPct: "%" },
        dscr !== null && dscr < 1.25
          ? [`DSCR is ${dscr}x, below a common 1.25x lender comfort threshold — cash-flow stress risk.`]
          : [],
      ),
    );
  }

  return results;
}

export interface CashFlowInput {
  initialInvestment: number;
  annualCashFlows: number[];
  discountRatePct: number;
}

export function npv(ratePct: number, flowsAfterInitial: number[]): number {
  const r = ratePct / 100;
  return round(flowsAfterInitial.reduce((sum, flow, i) => sum + flow / (1 + r) ** (i + 1), 0), 2);
}

export function irr(initial: number, flows: number[]): number | null {
  const series = [-Math.abs(initial), ...flows];
  const hasPositive = series.some((v) => v > 0);
  const hasNegative = series.some((v) => v < 0);
  if (!hasPositive || !hasNegative) return null;
  const f = (r: number) => series.reduce((sum, flow, i) => sum + flow / (1 + r) ** i, 0);
  let low = -0.9999;
  let high = 10;
  let fLow = f(low);
  let fHigh = f(high);
  if (fLow * fHigh > 0) {
    // Try wider search for unusual cash-flow profiles.
    high = 100;
    fHigh = f(high);
    if (fLow * fHigh > 0) return null;
  }
  for (let i = 0; i < 200; i += 1) {
    const mid = (low + high) / 2;
    const fMid = f(mid);
    if (Math.abs(fMid) < 1e-7) break;
    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return round(((low + high) / 2) * 100, 3);
}

export function investmentNpvAndIrr(
  initialInvestment: number,
  annualCashFlows: number[],
  discountRatePct: number,
  system: CalculationResult["system"] = "financial",
): CalculationResult {
  const value = npv(discountRatePct, annualCashFlows);
  const irrPct = irr(initialInvestment, annualCashFlows);
  const totalInflows = round(annualCashFlows.reduce((a, b) => a + b, 0), 2);
  const profit = round(totalInflows - initialInvestment, 2);
  const roiPct = initialInvestment > 0 ? round((profit / initialInvestment) * 100, 2) : 0;
  const payback = (() => {
    let cumulative = -initialInvestment;
    for (let i = 0; i < annualCashFlows.length; i += 1) {
      const prior = cumulative;
      cumulative += annualCashFlows[i];
      if (cumulative >= 0) {
        const fraction = annualCashFlows[i] === 0 ? 0 : -prior / annualCashFlows[i];
        return round(i + fraction, 2);
      }
    }
    return null;
  })();
  return calc(
    system,
    "Present value, IRR and payback",
    "NPV = Σ CFt ÷ (1 + r)^t; IRR solves NPV = 0; ROI = (Total inflows − Initial) ÷ Initial",
    {
      initialInvestment,
      cashFlows: annualCashFlows.join(", "),
      discountRatePct,
      npv: value,
      irrPct,
      roiPct,
      paybackYears: payback,
    },
    [
      `All cash flows occur at year-end and are held constant as supplied.`,
      `Discount rate ${discountRatePct}% per annum is an explicit input, not a market-derived WACC.`,
      "Cash flows are nominal and exclude tax unless the user supplied after-tax amounts.",
    ],
    [
      step("NPV", `Σ CFt ÷ 1.${String(discountRatePct).replace(".", "")}^t`, value),
      step("IRR", irrPct === null ? "No sign change; IRR undefined" : `r such that NPV(${irrPct}%) = 0`, irrPct ?? "N/A"),
      step("Total inflows", annualCashFlows.join(" + "), totalInflows),
      step("ROI", `(${totalInflows} − ${initialInvestment}) ÷ ${initialInvestment} × 100`, roiPct),
      step("Payback", "First year cumulative cash flow turns positive", payback ?? "Not recovered"),
    ],
    { npv: value, irrPct, roiPct, profit, paybackYears: payback, totalInflows },
    { npv: "currency", irrPct: "%", roiPct: "%", profit: "currency", paybackYears: "years", totalInflows: "currency" },
    [
      ...(value < 0 ? ["NPV is negative at the stated discount rate."] : []),
      ...(payback === null ? ["Initial investment is not recovered within the projected cash flows."] : []),
    ],
  );
}

export function npvSensitivity(
  base: CashFlowInput,
  changes: number[] = [-2, -1, 0, 1, 2],
): CalculationResult {
  const rows = changes.map((delta) => {
    const rate = base.discountRatePct + delta;
    return { discountRatePct: rate, npv: npv(rate, base.annualCashFlows) };
  });
  return calc(
    "financial",
    "NPV sensitivity to discount rate",
    "NPV(r + Δ) = Σ CFt ÷ (1 + r + Δ)^t",
    { initialInvestment: base.initialInvestment, discountRatePct: base.discountRatePct, deltasPct: changes.join(", ") },
    ["Cash flows held constant while discount rate varies ±2 percentage points.", "Linear sensitivity only; excludes tax, inflation and financing interactions."],
    rows.map((row) => step(`At ${row.discountRatePct}%`, `NPV discount ${row.discountRatePct}%`, row.npv)),
    { rows: JSON.stringify(rows), negativeCases: rows.filter((r) => r.npv < 0).length },
    { rows: "table", negativeCases: "count" },
  );
}

export interface FeasibilityInput {
  grossDevelopmentValue: number;
  purchasePrice: number;
  buildCost: number;
  professionalFeesPct: number;
  consentCost: number;
  infrastructureCost: number;
  contingencyPct: number;
  financeCost: number;
  sellingCostsPct: number;
  targetProfitAmount?: number;
  targetProfitMarginPct?: number;
  acquisitionCostsPct?: number;
  acquisitionCostsFixed?: number;
}

export interface FeasibilityOutcome {
  calculation: CalculationResult;
  totalCost: number;
  profit: number;
  marginOnGdvPct: number;
  returnOnCostPct: number;
  maximumPurchasePrice: number | null;
  meetsTarget: boolean | null;
}

/** Residual development feasibility; Challenge uses a separate implementation. */
export function calculateFeasibility(input: FeasibilityInput): FeasibilityOutcome {
  const professional = input.buildCost * (input.professionalFeesPct / 100);
  const contingency = (input.buildCost + professional) * (input.contingencyPct / 100);
  const acquisition = input.purchasePrice * ((input.acquisitionCostsPct ?? 0) / 100) + (input.acquisitionCostsFixed ?? 0);
  const selling = input.grossDevelopmentValue * (input.sellingCostsPct / 100);
  const totalCost =
    input.purchasePrice + acquisition + input.buildCost + professional + input.consentCost + input.infrastructureCost + contingency + input.financeCost + selling;
  const profit = input.grossDevelopmentValue - totalCost;
  const margin = input.grossDevelopmentValue > 0 ? (profit / input.grossDevelopmentValue) * 100 : 0;
  const roc = totalCost > 0 ? (profit / totalCost) * 100 : 0;

  const targetProfit =
    input.targetProfitAmount ??
    (isNum(input.targetProfitMarginPct) ? input.grossDevelopmentValue * (input.targetProfitMarginPct / 100) : null);
  const nonAcquisitionCosts = totalCost - input.purchasePrice - acquisition;
  const residualForPurchase =
    targetProfit !== null ? input.grossDevelopmentValue - nonAcquisitionCosts - targetProfit : null;
  const multiplier = 1 + (input.acquisitionCostsPct ?? 0) / 100;
  const maxPurchase =
    residualForPurchase !== null && multiplier > 0 ? (residualForPurchase - (input.acquisitionCostsFixed ?? 0)) / multiplier : null;

  const targetMet = targetProfit !== null ? profit >= targetProfit : null;
  const warnings: string[] = [];
  if (profit < 0) warnings.push("Projected loss: total development cost exceeds gross development value.");
  if (margin < 15) warnings.push("Profit margin is below 15% of GDV, a commonly used developer risk buffer — verify against this project's risk profile.");
  if (input.contingencyPct < 5) warnings.push("Contingency is below 5%; construction cost overruns are common.");

  const calculation = calc(
    "financial",
    "Development feasibility and residual land value",
    "Total cost = Purchase + acquisition + build + fees + consents + infrastructure + contingency + finance + selling; Profit = GDV − Total cost; Margin = Profit ÷ GDV; Residual purchase = (GDV − other costs − target profit − fixed acquisition) ÷ (1 + acquisition %)",
    {
      grossDevelopmentValue: input.grossDevelopmentValue,
      purchasePrice: input.purchasePrice,
      buildCost: input.buildCost,
      professionalFeesPct: input.professionalFeesPct,
      consentCost: input.consentCost,
      infrastructureCost: input.infrastructureCost,
      contingencyPct: input.contingencyPct,
      financeCost: input.financeCost,
      sellingCostsPct: input.sellingCostsPct,
      targetProfit: targetProfit ?? "not specified",
    },
    [
      "GDV, build cost, finance and holding costs are user-supplied point estimates, not verified market quotes.",
      "Professional fees and contingency are modelled as percentages of build cost; selling costs as a percentage of GDV.",
      "Tax, GST and inflation are excluded unless explicitly included in the supplied inputs.",
      ...(input.targetProfitAmount === undefined && input.targetProfitMarginPct === undefined
        ? ["No target profit specified; maximum purchase price cannot be calculated."]
        : []),
    ],
    [
      step("Professional fees", `Build × ${input.professionalFeesPct}%`, round(professional)),
      step("Contingency", `(Build + fees) × ${input.contingencyPct}%`, round(contingency)),
      step("Acquisition costs", `Purchase × ${input.acquisitionCostsPct ?? 0}% + ${input.acquisitionCostsFixed ?? 0}`, round(acquisition)),
      step("Selling costs", `GDV × ${input.sellingCostsPct}%`, round(selling)),
      step("Total development cost", "Sum of all cost lines", round(totalCost)),
      step("Projected profit", `${input.grossDevelopmentValue} − ${round(totalCost)}`, round(profit)),
      step("Profit margin on GDV", `${round(profit)} ÷ ${input.grossDevelopmentValue} × 100`, round(margin)),
      step("Return on cost", `${round(profit)} ÷ ${round(totalCost)} × 100`, round(roc)),
      ...(maxPurchase !== null
        ? [step("Maximum purchase price at target", `(${input.grossDevelopmentValue} − ${round(nonAcquisitionCosts)} − ${round(targetProfit as number)}) ÷ ${multiplier}`, round(maxPurchase))]
        : []),
    ],
    {
      totalCost: round(totalCost),
      profit: round(profit),
      profitMarginPct: round(margin),
      returnOnCostPct: round(roc),
      targetProfit: targetProfit !== null ? round(targetProfit) : null,
      maximumPurchasePrice: maxPurchase !== null ? round(maxPurchase) : null,
      targetProfitMet: targetMet,
    },
    {
      totalCost: "currency",
      profit: "currency",
      profitMarginPct: "%",
      returnOnCostPct: "%",
      targetProfit: "currency",
      maximumPurchasePrice: "currency",
      targetProfitMet: "boolean",
    },
    warnings,
  );

  return {
    calculation,
    totalCost: round(totalCost),
    profit: round(profit),
    marginOnGdvPct: round(margin),
    returnOnCostPct: round(roc),
    maximumPurchasePrice: maxPurchase !== null ? round(maxPurchase) : null,
    meetsTarget: targetMet,
  };
}

export function feasibilityFromFacts(facts: PropertyFacts): FeasibilityOutcome | null {
  const purchase = isNum(facts.askingPrice) ? facts.askingPrice : facts.marketValue;
  const gdv =
    facts.grossDevelopmentValue ??
    (isNum(facts.expectedSalePrice) ? facts.expectedSalePrice : undefined) ??
    (isNum(facts.potentialDwellings) && isNum(facts.buildCostPerSqm) && isNum(facts.averageDwellingSizeSqm)
      ? undefined
      : undefined);
  if (!isNum(gdv) || !isNum(purchase) || !isNum(facts.buildCostPerSqm)) {
    // A build cost total must be supplied directly, or derived from dwellings × size × cost.
    if (!isNum(gdv) || !isNum(purchase)) return null;
  }
  const area = (facts.potentialDwellings ?? 1) * (facts.averageDwellingSizeSqm ?? 0);
  const buildCost =
    isNum(facts.constructionCostPerSqm) && (isNum(facts.floorAreaSqm) || area > 0)
      ? facts.constructionCostPerSqm * (isNum(facts.floorAreaSqm) ? facts.floorAreaSqm : area)
      : null;
  if (!isNum(gdv) || !isNum(purchase) || !isNum(buildCost) || buildCost <= 0) return null;
  return calculateFeasibility({
    grossDevelopmentValue: gdv,
    purchasePrice: purchase,
    buildCost,
    professionalFeesPct: facts.professionalFeesPct ?? 8,
    consentCost: facts.consentCost ?? 0,
    infrastructureCost: facts.infrastructureCost ?? 0,
    contingencyPct: facts.contingencyPct ?? 10,
    financeCost: facts.financeCost ?? 0,
    sellingCostsPct: facts.sellingCostsPct ?? 3,
    targetProfitAmount: facts.targetProfitAmount,
    targetProfitMarginPct: facts.targetProfitMarginPct,
    acquisitionCostsPct: facts.acquisitionCostsPct,
    acquisitionCostsFixed: facts.acquisitionCostsFixed,
  });
}

/**
 * Independent feasibility arithmetic implemented separately from `calculateFeasibility`
 * for Challenge Intelligence verification. Uses a different decomposition.
 */
export function independentFeasibilityCheck(input: FeasibilityInput): {
  profit: number;
  totalCost: number;
  marginPct: number;
  agreesWithinTolerance: boolean;
  referenceProfit: number;
} {
  const fees = input.buildCost * input.professionalFeesPct * 0.01;
  const cont = (input.buildCost + fees) * input.contingencyPct * 0.01;
  const lines = [
    input.purchasePrice,
    input.purchasePrice * (input.acquisitionCostsPct ?? 0) * 0.01 + (input.acquisitionCostsFixed ?? 0),
    input.buildCost,
    fees,
    input.consentCost,
    input.infrastructureCost,
    cont,
    input.financeCost,
    input.grossDevelopmentValue * input.sellingCostsPct * 0.01,
  ];
  let total = 0;
  for (const line of lines) total += line;
  const profit = input.grossDevelopmentValue - total;
  const reference = calculateFeasibility(input);
  const margin = input.grossDevelopmentValue === 0 ? 0 : (profit / input.grossDevelopmentValue) * 100;
  return {
    profit: round(profit),
    totalCost: round(total),
    marginPct: round(margin),
    agreesWithinTolerance: Math.abs(profit - reference.profit) < 0.02,
    referenceProfit: reference.profit,
  };
}
