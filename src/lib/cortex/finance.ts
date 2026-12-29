/**
 * CORTEX AI — DETERMINISTIC FINANCIAL REASONING
 *
 * Pure, testable financial mathematics used by the shared CORTEX runtime.
 * Every result exposes inputs, assumptions, formulas and intermediate steps.
 * These functions calculate from supplied data; they never invent rates or
 * jurisdiction-specific tax rules.
 */

export interface CalculationStep {
  label: string;
  expression: string;
  value: number | string;
}

export interface FinancialCalculation<T> {
  name: string;
  formula: string;
  inputs: Record<string, unknown>;
  assumptions: string[];
  steps: CalculationStep[];
  result: T;
  units: string;
  limitations: string[];
}

export interface FinancialStatementInput {
  currentAssets: number;
  inventory?: number;
  currentLiabilities: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  revenue: number;
  costOfSales?: number;
  operatingProfit?: number;
  netIncome: number;
  interestExpense?: number;
  averageInventory?: number;
  averageReceivables?: number;
  averageAssets?: number;
  averageEquity?: number;
}

export interface FinancialRatios {
  currentRatio: number | null;
  quickRatio: number | null;
  workingCapital: number;
  debtToEquity: number | null;
  debtRatio: number | null;
  interestCoverage: number | null;
  grossMarginPct: number | null;
  netMarginPct: number | null;
  returnOnAssetsPct: number | null;
  returnOnEquityPct: number | null;
  assetTurnover: number | null;
}

export interface AmortisationRow {
  period: number;
  openingBalance: number;
  payment: number;
  interest: number;
  principal: number;
  closingBalance: number;
}

export interface SensitivityRow {
  discountRatePct: number;
  npv: number;
}

export class FinancialInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FinancialInputError";
  }
}

const EPSILON = 1e-10;

export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    throw new FinancialInputError("Cannot round a non-finite number.");
  }
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function assertFiniteNumber(value: number, label: string): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new FinancialInputError(`${label} must be a finite number.`);
  }
}

function assertFiniteSeries(values: number[], label: string): void {
  if (!Array.isArray(values) || values.length === 0) {
    throw new FinancialInputError(`${label} must contain at least one value.`);
  }
  values.forEach((value, index) => assertFiniteNumber(value, `${label}[${index}]`));
}

function normaliseRate(rate: number, label = "Discount rate"): number {
  assertFiniteNumber(rate, label);
  if (rate <= -1) {
    throw new FinancialInputError(`${label} must be greater than -100%.`);
  }
  return rate;
}

// ============================================================
// 1. TIME VALUE OF MONEY
// ============================================================

/**
 * Net present value of a series of cash flows. The first cash flow is at
 * t = 0; each later flow is discounted by one additional period.
 */
export function calculateNpv(rate: number, cashFlows: number[]): number {
  const discountRate = normaliseRate(rate);
  assertFiniteSeries(cashFlows, "Cash flows");

  return cashFlows.reduce((total, flow, period) => {
    if (period === 0) return total + flow;
    return total + flow / (1 + discountRate) ** period;
  }, 0);
}

export function npvCalculation(
  rate: number,
  cashFlows: number[]
): FinancialCalculation<{ npv: number }> {
  const discountRate = normaliseRate(rate);
  assertFiniteSeries(cashFlows, "Cash flows");
  const npv = calculateNpv(discountRate, cashFlows);
  const steps: CalculationStep[] = cashFlows.map((flow, period) => {
    const presentValue =
      period === 0 ? flow : flow / (1 + discountRate) ** period;
    return {
      label: `Present value of period ${period}`,
      expression: `${flow} / (1 + ${discountRate})^${period}`,
      value: roundTo(presentValue, 6),
    };
  });

  return {
    name: "Net present value (NPV)",
    formula: "NPV = Σ [CFₜ / (1 + r)^t] for t = 0..n",
    inputs: { discountRate, cashFlows },
    assumptions: [
      "Cash flows occur at the end of each period except cashFlows[0] at t = 0.",
      "The discount rate is constant for every period.",
    ],
    steps: [
      ...steps,
      { label: "Sum of present values", expression: "Σ PVₜ", value: roundTo(npv, 6) },
    ],
    result: { npv: roundTo(npv, 6) },
    units: "currency units of the supplied cash flows",
    limitations: [
      "NPV assumes forecast cash flows are reliable; it does not model forecast uncertainty by itself.",
    ],
  };
}

/**
 * Internal rate of return using bracketed bisection, then Newton refinement.
 * Returns null when the cash-flow series has no sign change or no bracketed root.
 */
export function calculateIrr(
  cashFlows: number[],
  options: { minRate?: number; maxRate?: number; tolerance?: number; maxIterations?: number } = {}
): number | null {
  assertFiniteSeries(cashFlows, "Cash flows");
  const hasPositive = cashFlows.some((value) => value > 0);
  const hasNegative = cashFlows.some((value) => value < 0);
  if (!hasPositive || !hasNegative) return null;

  const tolerance = options.tolerance ?? 1e-8;
  const maxIterations = options.maxIterations ?? 200;
  let low = options.minRate ?? -0.9999;
  let high = options.maxRate ?? 10;

  let lowValue = calculateNpv(low, cashFlows);
  let highValue = calculateNpv(high, cashFlows);

  if (Math.abs(lowValue) < tolerance) return low;
  if (Math.abs(highValue) < tolerance) return high;

  let bracketLow = low;
  let bracketHigh = high;
  if (lowValue * highValue > 0) {
    // Expand upward once to find a sign change for high-growth series.
    let probe = high;
    for (let i = 0; i < 12 && lowValue * highValue > 0; i += 1) {
      probe *= 2;
      highValue = calculateNpv(probe, cashFlows);
      if (lowValue * highValue <= 0) {
        bracketHigh = probe;
        high = probe;
        break;
      }
    }
    if (lowValue * highValue > 0) return null;
  }

  for (let i = 0; i < maxIterations; i += 1) {
    const middle = (bracketLow + bracketHigh) / 2;
    const middleValue = calculateNpv(middle, cashFlows);

    if (Math.abs(middleValue) < tolerance || (bracketHigh - bracketLow) / 2 < tolerance) {
      return middle;
    }

    if (lowValue * middleValue < 0) {
      bracketHigh = middle;
      highValue = middleValue;
    } else {
      bracketLow = middle;
      lowValue = middleValue;
    }
  }

  return (bracketLow + bracketHigh) / 2;
}

export function irrCalculation(cashFlows: number[]): FinancialCalculation<{
  irr: number | null;
  irrPct: number | null;
}> {
  const irr = calculateIrr(cashFlows);
  return {
    name: "Internal rate of return (IRR)",
    formula: "NPV(IRR) = 0 where NPV = Σ [CFₜ / (1 + IRR)^t]",
    inputs: { cashFlows },
    assumptions: [
      "Cash flows are conventional in timing (negative outlay followed by inflows).",
      "The IRR is the discount rate that sets NPV to zero.",
    ],
    steps: [
      {
        label: "Solve NPV(r) = 0 by bracketed bisection",
        expression: "Σ [CFₜ / (1 + r)^t] = 0",
        value: irr === null ? "No bracketed real root found" : irr,
      },
      ...(irr === null
        ? []
        : [
            {
              label: "Check NPV at solved rate",
              expression: "NPV(IRR)",
              value: roundTo(calculateNpv(irr, cashFlows), 8),
            },
          ]),
    ],
    result: {
      irr: irr === null ? null : roundTo(irr, 8),
      irrPct: irr === null ? null : roundTo(irr * 100, 4),
    },
    units: "decimal rate and percentage",
    limitations: [
      "IRR ignores the scale of investment and can be misleading for non-conventional cash flows with multiple sign changes.",
      "Compare IRR with an explicit cost of capital; it is not itself a measure of created value.",
    ],
  };
}

export function loanPayment(
  principal: number,
  annualRatePct: number,
  termYears: number,
  paymentsPerYear = 12
): number {
  assertFiniteNumber(principal, "Principal");
  assertFiniteNumber(annualRatePct, "Annual interest rate");
  assertFiniteNumber(termYears, "Term");
  if (principal <= 0) throw new FinancialInputError("Principal must be greater than zero.");
  if (annualRatePct < 0) throw new FinancialInputError("Annual interest rate cannot be negative.");
  if (termYears <= 0) throw new FinancialInputError("Term must be greater than zero.");
  if (!Number.isInteger(paymentsPerYear) || paymentsPerYear < 1 || paymentsPerYear > 52) {
    throw new FinancialInputError("Payments per year must be an integer between 1 and 52.");
  }

  const periods = Math.round(termYears * paymentsPerYear);
  const periodRate = annualRatePct / 100 / paymentsPerYear;
  if (periodRate === 0) return principal / periods;
  return (principal * periodRate) / (1 - (1 + periodRate) ** -periods);
}

export function amortisationCalculation(
  principal: number,
  annualRatePct: number,
  termYears: number,
  paymentsPerYear = 12
): FinancialCalculation<{
  payment: number;
  totalPaid: number;
  totalInterest: number;
  schedule: AmortisationRow[];
}> {
  const payment = loanPayment(principal, annualRatePct, termYears, paymentsPerYear);
  const periods = Math.round(termYears * paymentsPerYear);
  const periodRate = annualRatePct / 100 / paymentsPerYear;
  const schedule: AmortisationRow[] = [];
  let balance = principal;
  let totalInterest = 0;

  for (let period = 1; period <= periods; period += 1) {
    const openingBalance = balance;
    const interest = openingBalance * periodRate;
    let principalPaid = payment - interest;
    let actualPayment = payment;

    if (period === periods || principalPaid > openingBalance) {
      principalPaid = openingBalance;
      actualPayment = principalPaid + interest;
    }

    balance = Math.max(0, openingBalance - principalPaid);
    totalInterest += interest;
    schedule.push({
      period,
      openingBalance: roundTo(openingBalance, 2),
      payment: roundTo(actualPayment, 2),
      interest: roundTo(interest, 2),
      principal: roundTo(principalPaid, 2),
      closingBalance: roundTo(balance, 2),
    });
  }

  return {
    name: "Loan amortisation",
    formula:
      "Payment = P × r × (1 + r)^n / ((1 + r)^n − 1); Interest = Opening balance × r",
    inputs: { principal, annualRatePct, termYears, paymentsPerYear },
    assumptions: [
      "The interest rate is fixed for the loan term.",
      "Payments occur at the end of each period and are level except for the final rounding period.",
      "No fees, taxes or prepayments are included.",
    ],
    steps: [
      {
        label: "Periodic payment",
        expression: `P=${principal}, r=${periodRate}, n=${periods}`,
        value: roundTo(payment, 2),
      },
      {
        label: "Total interest over the term",
        expression: "Σ interest",
        value: roundTo(totalInterest, 2),
      },
      {
        label: "Total cash paid",
        expression: `payment × ${periods} adjusted for final period`,
        value: roundTo(principal + totalInterest, 2),
      },
    ],
    result: {
      payment: roundTo(payment, 2),
      totalPaid: roundTo(principal + totalInterest, 2),
      totalInterest: roundTo(totalInterest, 2),
      schedule,
    },
    units: "currency units of principal",
    limitations: [
      "Actual loan contracts may use different day-count conventions, fees and repayment dates.",
    ],
  };
}

// ============================================================
// 2. FINANCIAL STATEMENT ANALYSIS
// ============================================================

function ratio(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || Math.abs(denominator) < EPSILON) {
    return null;
  }
  return numerator / denominator;
}

export function analyseFinances(
  statement: FinancialStatementInput
): FinancialCalculation<FinancialRatios> {
  const required: Array<[keyof FinancialStatementInput, string]> = [
    ["currentAssets", "Current assets"],
    ["currentLiabilities", "Current liabilities"],
    ["totalAssets", "Total assets"],
    ["totalLiabilities", "Total liabilities"],
    ["totalEquity", "Total equity"],
    ["revenue", "Revenue"],
    ["netIncome", "Net income"],
  ];
  for (const [key, label] of required) {
    assertFiniteNumber(statement[key] as number, label);
  }

  const inventory = statement.inventory ?? 0;
  assertFiniteNumber(inventory, "Inventory");

  const currentRatio = ratio(statement.currentAssets, statement.currentLiabilities);
  const quickRatio = ratio(
    statement.currentAssets - inventory,
    statement.currentLiabilities
  );
  const workingCapital = statement.currentAssets - statement.currentLiabilities;
  const debtToEquity = ratio(statement.totalLiabilities, statement.totalEquity);
  const debtRatio = ratio(statement.totalLiabilities, statement.totalAssets);
  const interestCoverage =
    statement.interestExpense === undefined
      ? null
      : ratio(statement.operatingProfit ?? statement.netIncome ?? 0, statement.interestExpense);
  const grossMarginPct =
    statement.costOfSales === undefined
      ? null
      : ratio((statement.revenue - statement.costOfSales) * 100, statement.revenue);
  const netMarginPct = ratio(statement.netIncome * 100, statement.revenue);
  const returnOnAssetsPct = ratio(
    statement.netIncome * 100,
    statement.averageAssets ?? statement.totalAssets
  );
  const returnOnEquityPct = ratio(
    statement.netIncome * 100,
    statement.averageEquity ?? statement.totalEquity
  );
  const assetTurnover = ratio(
    statement.revenue,
    statement.averageAssets ?? statement.totalAssets
  );

  const rounded: FinancialRatios = {
    currentRatio: currentRatio === null ? null : roundTo(currentRatio, 4),
    quickRatio: quickRatio === null ? null : roundTo(quickRatio, 4),
    workingCapital: roundTo(workingCapital, 2),
    debtToEquity: debtToEquity === null ? null : roundTo(debtToEquity, 4),
    debtRatio: debtRatio === null ? null : roundTo(debtRatio, 4),
    interestCoverage: interestCoverage === null ? null : roundTo(interestCoverage, 4),
    grossMarginPct: grossMarginPct === null ? null : roundTo(grossMarginPct, 4),
    netMarginPct: netMarginPct === null ? null : roundTo(netMarginPct, 4),
    returnOnAssetsPct: returnOnAssetsPct === null ? null : roundTo(returnOnAssetsPct, 4),
    returnOnEquityPct: returnOnEquityPct === null ? null : roundTo(returnOnEquityPct, 4),
    assetTurnover: assetTurnover === null ? null : roundTo(assetTurnover, 4),
  };

  return {
    name: "Financial ratio analysis",
    formula:
      "Current ratio = CA / CL; Quick ratio = (CA − Inventory) / CL; Debt/Equity = Total liabilities / Equity; Net margin = Net income / Revenue",
    inputs: statement as unknown as Record<string, unknown>,
    assumptions: [
      "All figures are expressed in the same currency and reporting period.",
      "Balance-sheet figures are period-end values unless average balances are supplied.",
      "Inventory defaults to zero when omitted.",
    ],
    steps: [
      {
        label: "Liquidity",
        expression: `${statement.currentAssets} / ${statement.currentLiabilities}`,
        value: rounded.currentRatio ?? "Not calculable",
      },
      {
        label: "Working capital",
        expression: `${statement.currentAssets} − ${statement.currentLiabilities}`,
        value: rounded.workingCapital,
      },
      {
        label: "Net margin (%)",
        expression: `${statement.netIncome} / ${statement.revenue} × 100`,
        value: rounded.netMarginPct ?? "Not calculable",
      },
      {
        label: "Return on equity (%)",
        expression: `${statement.netIncome} / ${statement.averageEquity ?? statement.totalEquity} × 100`,
        value: rounded.returnOnEquityPct ?? "Not calculable",
      },
    ],
    result: rounded,
    units: "ratios and percentages as labelled",
    limitations: [
      "Ratios are indicators, not conclusions; compare with industry norms and the company's own history.",
      "Accounting policy choices can materially change ratios.",
    ],
  };
}

export function breakEvenAnalysis(
  pricePerUnit: number,
  variableCostPerUnit: number,
  fixedCosts: number
): FinancialCalculation<{ contributionPerUnit: number; breakEvenUnits: number | null; breakEvenRevenue: number | null }> {
  assertFiniteNumber(pricePerUnit, "Price per unit");
  assertFiniteNumber(variableCostPerUnit, "Variable cost per unit");
  assertFiniteNumber(fixedCosts, "Fixed costs");
  const contribution = pricePerUnit - variableCostPerUnit;
  const units = contribution > 0 ? fixedCosts / contribution : null;

  return {
    name: "Break-even analysis",
    formula: "Break-even units = Fixed costs / (Price − Variable cost per unit)",
    inputs: { pricePerUnit, variableCostPerUnit, fixedCosts },
    assumptions: ["Selling price, variable cost and fixed costs are constant across the relevant range."],
    steps: [
      {
        label: "Contribution margin per unit",
        expression: `${pricePerUnit} − ${variableCostPerUnit}`,
        value: roundTo(contribution, 4),
      },
      {
        label: "Break-even units",
        expression: contribution > 0 ? `${fixedCosts} / ${contribution}` : "Contribution ≤ 0",
        value: units === null ? "No break-even point" : roundTo(units, 2),
      },
    ],
    result: {
      contributionPerUnit: roundTo(contribution, 4),
      breakEvenUnits: units === null ? null : roundTo(units, 2),
      breakEvenRevenue: units === null ? null : roundTo(units * pricePerUnit, 2),
    },
    units: "units and currency",
    limitations: ["Fixed costs and unit economics change outside the relevant range."],
  };
}

export function waccCalculation(input: {
  equityValue: number;
  costOfEquityPct: number;
  debtValue: number;
  costOfDebtPct: number;
  taxRatePct: number;
}): FinancialCalculation<{ waccPct: number }> {
  const { equityValue, costOfEquityPct, debtValue, costOfDebtPct, taxRatePct } = input;
  for (const [value, label] of [
    [equityValue, "Equity value"],
    [debtValue, "Debt value"],
    [costOfEquityPct, "Cost of equity"],
    [costOfDebtPct, "Cost of debt"],
    [taxRatePct, "Tax rate"],
  ] as const) {
    assertFiniteNumber(value, label);
  }
  const total = equityValue + debtValue;
  if (total <= 0) throw new FinancialInputError("Total capital must be greater than zero.");
  if (costOfEquityPct < 0 || costOfDebtPct < 0 || taxRatePct < 0 || taxRatePct > 100) {
    throw new FinancialInputError("Rates must be non-negative and the tax rate cannot exceed 100%.");
  }
  const equityWeight = equityValue / total;
  const debtWeight = debtValue / total;
  const afterTaxCostOfDebt = costOfDebtPct * (1 - taxRatePct / 100);
  const waccPct = equityWeight * costOfEquityPct + debtWeight * afterTaxCostOfDebt;

  return {
    name: "Weighted average cost of capital (WACC)",
    formula: "WACC = (E / V) × Re + (D / V) × Rd × (1 − T)",
    inputs: input,
    assumptions: ["Market values proxy for E and D.", "The supplied tax rate is the applicable marginal rate."],
    steps: [
      { label: "Equity weight", expression: `${equityValue} / ${total}`, value: roundTo(equityWeight, 6) },
      { label: "Debt weight", expression: `${debtValue} / ${total}`, value: roundTo(debtWeight, 6) },
      {
        label: "After-tax cost of debt (%)",
        expression: `${costOfDebtPct} × (1 − ${taxRatePct}/100)`,
        value: roundTo(afterTaxCostOfDebt, 4),
      },
      { label: "WACC (%)", expression: "weighted sum", value: roundTo(waccPct, 4) },
    ],
    result: { waccPct: roundTo(waccPct, 4) },
    units: "percentage",
    limitations: ["WACC is only as reliable as its inputs; use market-observed costs where possible."],
  };
}

// ============================================================
// 3. SENSITIVITY AND GROWTH
// ============================================================

export function npvSensitivity(
  cashFlows: number[],
  baseRate: number,
  deltasPct: number[] = [-4, -2, -1, 0, 1, 2, 4]
): FinancialCalculation<{ rows: SensitivityRow[] }> {
  assertFiniteSeries(cashFlows, "Cash flows");
  normaliseRate(baseRate);
  const rows: SensitivityRow[] = deltasPct.map((delta) => {
    assertFiniteNumber(delta, "Rate delta");
    const rate = baseRate + delta / 100;
    if (rate <= -1) {
      throw new FinancialInputError("Sensitivity rate cannot fall to or below -100%.");
    }
    return {
      discountRatePct: roundTo(rate * 100, 4),
      npv: roundTo(calculateNpv(rate, cashFlows), 4),
    };
  });

  return {
    name: "NPV sensitivity analysis",
    formula: "NPV(r + Δr) for each discount-rate change",
    inputs: { cashFlows, baseRate, deltasPct },
    assumptions: ["Only the discount rate changes; cash flows remain constant for each row."],
    steps: rows.map((row) => ({
      label: `At ${row.discountRatePct}%`,
      expression: "NPV",
      value: row.npv,
    })),
    result: { rows },
    units: "currency units and percentage",
    limitations: ["Single-variable sensitivity does not capture correlated changes in cash flows."],
  };
}

export function cagrCalculation(
  beginningValue: number,
  endingValue: number,
  years: number
): FinancialCalculation<{ cagrPct: number | null }> {
  assertFiniteNumber(beginningValue, "Beginning value");
  assertFiniteNumber(endingValue, "Ending value");
  assertFiniteNumber(years, "Years");
  if (beginningValue <= 0 || endingValue <= 0) {
    throw new FinancialInputError("CAGR requires positive beginning and ending values.");
  }
  if (years <= 0) throw new FinancialInputError("CAGR requires a positive number of years.");
  const cagr = (endingValue / beginningValue) ** (1 / years) - 1;

  return {
    name: "Compound annual growth rate (CAGR)",
    formula: "CAGR = (Ending / Beginning)^(1 / Years) − 1",
    inputs: { beginningValue, endingValue, years },
    assumptions: ["Growth compounds annually and only start and end values are observed."],
    steps: [
      {
        label: "Growth ratio",
        expression: `${endingValue} / ${beginningValue}`,
        value: roundTo(endingValue / beginningValue, 6),
      },
      {
        label: "Annualised rate",
        expression: `ratio^(1/${years}) − 1`,
        value: roundTo(cagr, 6),
      },
    ],
    result: { cagrPct: roundTo(cagr * 100, 4) },
    units: "percentage per year",
    limitations: ["CAGR smooths volatility and ignores intermediate cash flows."],
  };
}
