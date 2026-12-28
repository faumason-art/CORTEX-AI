import { makeResult, money, percent } from "./tax-nz";
import type { CalculationResult, CalculationStep } from "./types";

export type RatioInput = {
  revenue: number;
  costOfGoodsSold: number;
  operatingExpenses: number;
  depreciationAmortisation: number;
  interestExpense: number;
  taxExpense: number;
  currentAssets: number;
  inventory: number;
  cash: number;
  accountsReceivable: number;
  accountsPayable: number;
  currentLiabilities: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  operatingCashFlow: number;
  capitalExpenditure: number;
  dividendsPaid: number;
  sharesOutstanding: number;
  sharePrice: number;
};

export type RatioMetric = {
  key: string;
  group: "profitability" | "liquidity" | "solvency" | "efficiency" | "valuation";
  label: string;
  value: number | null;
  display: string;
  formula: string;
  substituted: string;
  interpretation: string;
  caveat: string;
};

export type RatioAnalysis = {
  metrics: RatioMetric[];
  findings: string[];
  warnings: string[];
  derived: {
    grossProfit: number;
    operatingIncome: number;
    ebitda: number;
    profitBeforeTax: number;
    netIncome: number;
    workingCapital: number;
    freeCashFlow: number;
    earningsPerShare: number | null;
  };
  steps: CalculationStep[];
  calculation: CalculationResult;
};

function ratio(
  numerator: number,
  denominator: number,
  multiplier = 1,
): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || Math.abs(denominator) < 1e-12) {
    return null;
  }
  return (numerator / denominator) * multiplier;
}

function fmtRatio(value: number | null) {
  return value === null ? "Not calculable (zero or invalid denominator)" : `${value.toFixed(2)}×`;
}

function fmtPct(value: number | null) {
  return value === null ? "Not calculable" : percent(value);
}

function fmtDays(value: number | null) {
  return value === null ? "Not calculable" : `${value.toFixed(1)} days`;
}

export function analyseFinancialRatios(input: RatioInput): RatioAnalysis {
  const revenue = input.revenue || 0;
  const cogs = input.costOfGoodsSold || 0;
  const opex = input.operatingExpenses || 0;
  const dep = input.depreciationAmortisation || 0;
  const interest = input.interestExpense || 0;
  const tax = input.taxExpense || 0;
  const currentAssets = input.currentAssets || 0;
  const inventory = input.inventory || 0;
  const cash = input.cash || 0;
  const receivables = input.accountsReceivable || 0;
  const payables = input.accountsPayable || 0;
  const currentLiabilities = input.currentLiabilities || 0;
  const totalAssets = input.totalAssets || 0;
  const totalLiabilities = input.totalLiabilities || 0;
  const totalEquity = input.totalEquity || 0;
  const ocf = input.operatingCashFlow || 0;
  const capex = input.capitalExpenditure || 0;
  const dividends = input.dividendsPaid || 0;
  const shares = input.sharesOutstanding || 0;
  const price = input.sharePrice || 0;

  const grossProfit = revenue - cogs;
  const operatingIncome = grossProfit - opex - dep;
  const ebitda = operatingIncome + dep;
  const profitBeforeTax = operatingIncome - interest;
  const netIncome = profitBeforeTax - tax;
  const workingCapital = currentAssets - currentLiabilities;
  const freeCashFlow = ocf - capex;
  const eps = ratio(netIncome, shares);
  const warnings: string[] = [];
  const findings: string[] = [];

  if (Math.abs(totalAssets - (totalLiabilities + totalEquity)) > Math.max(1, totalAssets * 0.001)) {
    warnings.push(
      "The balance-sheet identity does not hold: total assets should equal total liabilities plus equity. Check the entered balances before relying on the ratios.",
    );
  }
  if (totalEquity <= 0) {
    warnings.push("Total equity is zero or negative; return on equity and leverage ratios need careful interpretation.");
  }
  if (totalAssets <= 0) warnings.push("Total assets are zero or negative.");
  if (revenue <= 0) warnings.push("Revenue is zero or negative; turnover and margin ratios are not meaningful.");

  const grossMargin = ratio(grossProfit, revenue);
  const operatingMargin = ratio(operatingIncome, revenue);
  const ebitdaMargin = ratio(ebitda, revenue);
  const netMargin = ratio(netIncome, revenue);
  const currentRatio = ratio(currentAssets, currentLiabilities);
  const quickRatio = ratio(currentAssets - inventory, currentLiabilities);
  const cashRatio = ratio(cash, currentLiabilities);
  const debtRatio = ratio(totalLiabilities, totalAssets);
  const equityRatio = ratio(totalEquity, totalAssets);
  const debtToEquity = ratio(totalLiabilities, totalEquity);
  const interestCover = ratio(operatingIncome, interest);
  const roa = ratio(netIncome, totalAssets);
  const roe = ratio(netIncome, totalEquity);
  const assetTurnover = ratio(revenue, totalAssets);
  const inventoryTurnover = ratio(cogs, inventory);
  const inventoryDays = ratio(inventory, cogs, 365);
  const receivableDays = ratio(receivables, revenue, 365);
  const payableDays = ratio(payables, cogs, 365);
  const cashConversionCycle =
    inventoryDays !== null && receivableDays !== null && payableDays !== null
      ? inventoryDays + receivableDays - payableDays
      : null;
  const dividendPayout = ratio(dividends, netIncome);
  const peRatio = eps !== null && eps > 0 ? price / eps : null;
  const evEbitda = null;

  const metrics: RatioMetric[] = [
    {
      key: "gross_margin",
      group: "profitability",
      label: "Gross profit margin",
      value: grossMargin,
      display: fmtPct(grossMargin),
      formula: "(revenue − cost of goods sold) ÷ revenue",
      substituted: `(${money(revenue)} − ${money(cogs)}) ÷ ${money(revenue)}`,
      interpretation: "Share of each revenue dollar retained after direct cost of sales.",
      caveat: "Compare with the entity's own history and sector norms; a high margin can still hide overhead or working-capital problems.",
    },
    {
      key: "operating_margin",
      group: "profitability",
      label: "Operating margin",
      value: operatingMargin,
      display: fmtPct(operatingMargin),
      formula: "operating income ÷ revenue",
      substituted: `${money(operatingIncome)} ÷ ${money(revenue)}`,
      interpretation: "Operating profitability after operating expenses and depreciation, before financing and tax.",
      caveat: "Non-recurring items and accounting-policy choices can distort comparability.",
    },
    {
      key: "ebitda_margin",
      group: "profitability",
      label: "EBITDA margin",
      value: ebitdaMargin,
      display: fmtPct(ebitdaMargin),
      formula: "(operating income + depreciation & amortisation) ÷ revenue",
      substituted: `${money(ebitda)} ÷ ${money(revenue)}`,
      interpretation: "Cash-earnings proxy before interest, tax, depreciation and amortisation.",
      caveat: "EBITDA is not cash flow; it ignores working-capital investment, capex, interest, tax and leases.",
    },
    {
      key: "net_margin",
      group: "profitability",
      label: "Net profit margin",
      value: netMargin,
      display: fmtPct(netMargin),
      formula: "net profit ÷ revenue",
      substituted: `${money(netIncome)} ÷ ${money(revenue)}`,
      interpretation: "Bottom-line profit attributable to the period per dollar of revenue.",
      caveat: "One-off gains, tax adjustments or accounting changes can make this volatile.",
    },
    {
      key: "roa",
      group: "profitability",
      label: "Return on assets (ROA)",
      value: roa,
      display: fmtPct(roa),
      formula: "net profit ÷ total assets",
      substituted: `${money(netIncome)} ÷ ${money(totalAssets)}`,
      interpretation: "How effectively the asset base generates accounting profit.",
      caveat: "Uses closing balances, not averages, and mixes financing effects in net profit.",
    },
    {
      key: "roe",
      group: "profitability",
      label: "Return on equity (ROE)",
      value: roe,
      display: fmtPct(roe),
      formula: "net profit ÷ total equity",
      substituted: `${money(netIncome)} ÷ ${money(totalEquity)}`,
      interpretation: "Return generated for owners on book equity.",
      caveat: "Leverage increases ROE risk; book equity may not reflect market value.",
    },
    {
      key: "current_ratio",
      group: "liquidity",
      label: "Current ratio",
      value: currentRatio,
      display: fmtRatio(currentRatio),
      formula: "current assets ÷ current liabilities",
      substituted: `${money(currentAssets)} ÷ ${money(currentLiabilities)}`,
      interpretation: "Short-term assets available to cover liabilities due within a year.",
      caveat: "Inventory and slow receivables may be difficult to convert to cash quickly.",
    },
    {
      key: "quick_ratio",
      group: "liquidity",
      label: "Quick ratio (acid test)",
      value: quickRatio,
      display: fmtRatio(quickRatio),
      formula: "(current assets − inventory) ÷ current liabilities",
      substituted: `(${money(currentAssets)} − ${money(inventory)}) ÷ ${money(currentLiabilities)}`,
      interpretation: "Liquid current assets covering current liabilities without relying on inventory sales.",
      caveat: "Still includes receivables that may not be collectable on time.",
    },
    {
      key: "cash_ratio",
      group: "liquidity",
      label: "Cash ratio",
      value: cashRatio,
      display: fmtRatio(cashRatio),
      formula: "cash ÷ current liabilities",
      substituted: `${money(cash)} ÷ ${money(currentLiabilities)}`,
      interpretation: "Most conservative liquidity measure, using cash only.",
      caveat: "A low cash ratio is not automatically a problem where committed undrawn facilities exist.",
    },
    {
      key: "working_capital",
      group: "liquidity",
      label: "Working capital",
      value: workingCapital,
      display: money(workingCapital),
      formula: "current assets − current liabilities",
      substituted: `${money(currentAssets)} − ${money(currentLiabilities)}`,
      interpretation: "Net short-term resources; negative balances require liquidity support.",
      caveat: "Seasonality and bank facilities are not reflected in closing balances.",
    },
    {
      key: "debt_ratio",
      group: "solvency",
      label: "Debt ratio (liabilities / assets)",
      value: debtRatio,
      display: fmtPct(debtRatio),
      formula: "total liabilities ÷ total assets",
      substituted: `${money(totalLiabilities)} ÷ ${money(totalAssets)}`,
      interpretation: "Proportion of the asset base financed by liabilities.",
      caveat: "Lease and contingent liabilities may sit off the face of the balance sheet.",
    },
    {
      key: "equity_ratio",
      group: "solvency",
      label: "Equity ratio",
      value: equityRatio,
      display: fmtPct(equityRatio),
      formula: "total equity ÷ total assets",
      substituted: `${money(totalEquity)} ÷ ${money(totalAssets)}`,
      interpretation: "Proportion of assets financed by owners.",
      caveat: "Negative equity signals accumulated losses or distributions exceeding reserves.",
    },
    {
      key: "debt_to_equity",
      group: "solvency",
      label: "Liabilities to equity",
      value: debtToEquity,
      display: fmtRatio(debtToEquity),
      formula: "total liabilities ÷ total equity",
      substituted: `${money(totalLiabilities)} ÷ ${money(totalEquity)}`,
      interpretation: "Relative use of creditor versus owner funding.",
      caveat: "Compare with lending covenants and sector practice.",
    },
    {
      key: "interest_cover",
      group: "solvency",
      label: "Interest cover",
      value: interestCover,
      display: fmtRatio(interestCover),
      formula: "operating income ÷ interest expense",
      substituted: `${money(operatingIncome)} ÷ ${money(interest)}`,
      interpretation: "Operating earnings available to meet interest cost.",
      caveat: "EBIT is not cash; a weak cash-conversion cycle can still create default risk.",
    },
    {
      key: "asset_turnover",
      group: "efficiency",
      label: "Total asset turnover",
      value: assetTurnover,
      display: fmtRatio(assetTurnover),
      formula: "revenue ÷ total assets",
      substituted: `${money(revenue)} ÷ ${money(totalAssets)}`,
      interpretation: "Revenue generated per dollar of assets.",
      caveat: "Capital-intensive and asset-light businesses are not directly comparable.",
    },
    {
      key: "inventory_turnover",
      group: "efficiency",
      label: "Inventory turnover",
      value: inventoryTurnover,
      display: fmtRatio(inventoryTurnover),
      formula: "cost of goods sold ÷ inventory",
      substituted: `${money(cogs)} ÷ ${money(inventory)}`,
      interpretation: "How many times inventory is sold and replenished over the period.",
      caveat: "Uses closing inventory rather than the average balance; seasonality can distort it.",
    },
    {
      key: "inventory_days",
      group: "efficiency",
      label: "Inventory days",
      value: inventoryDays,
      display: fmtDays(inventoryDays),
      formula: "inventory ÷ cost of goods sold × 365",
      substituted: `${money(inventory)} ÷ ${money(cogs)} × 365`,
      interpretation: "Average time inventory remains on hand before sale.",
      caveat: "Slow-moving or obsolete stock may require write-down even when the ratio looks stable.",
    },
    {
      key: "receivable_days",
      group: "efficiency",
      label: "Receivable days (DSO)",
      value: receivableDays,
      display: fmtDays(receivableDays),
      formula: "accounts receivable ÷ revenue × 365",
      substituted: `${money(receivables)} ÷ ${money(revenue)} × 365`,
      interpretation: "Average time taken to collect credit sales.",
      caveat: "Closing balances and non-credit revenue can distort the result.",
    },
    {
      key: "payable_days",
      group: "efficiency",
      label: "Payable days (DPO)",
      value: payableDays,
      display: fmtDays(payableDays),
      formula: "accounts payable ÷ cost of goods sold × 365",
      substituted: `${money(payables)} ÷ ${money(cogs)} × 365`,
      interpretation: "Average time taken to pay suppliers.",
      caveat: "Stretching payables can flatter cash flow while straining supplier relationships.",
    },
    {
      key: "cash_conversion_cycle",
      group: "efficiency",
      label: "Cash conversion cycle",
      value: cashConversionCycle,
      display: fmtDays(cashConversionCycle),
      formula: "inventory days + receivable days − payable days",
      substituted:
        inventoryDays !== null && receivableDays !== null && payableDays !== null
          ? `${inventoryDays.toFixed(1)} + ${receivableDays.toFixed(1)} − ${payableDays.toFixed(1)}`
          : "not calculable",
      interpretation: "Days between paying for inventory and collecting cash from customers.",
      caveat: "Only meaningful when all three component ratios can be calculated consistently.",
    },
    {
      key: "free_cash_flow",
      group: "efficiency",
      label: "Free cash flow (simplified)",
      value: freeCashFlow,
      display: money(freeCashFlow),
      formula: "operating cash flow − capital expenditure",
      substituted: `${money(ocf)} − ${money(capex)}`,
      interpretation: "Cash available after operating cash flow and capital investment before financing and dividends.",
      caveat: "Simplified: finance costs, tax cash timing and acquisitions are not separately shown.",
    },
    {
      key: "dividend_payout",
      group: "solvency",
      label: "Dividend payout ratio",
      value: dividendPayout,
      display: dividendPayout === null ? "Not calculable" : fmtPct(dividendPayout),
      formula: "dividends paid ÷ net profit",
      substituted: `${money(dividends)} ÷ ${money(netIncome)}`,
      interpretation: "Share of accounting profit distributed to owners.",
      caveat: "Distributions can exceed net profit when funded from cash reserves or debt; solvency still matters.",
    },
    {
      key: "eps",
      group: "valuation",
      label: "Earnings per share (basic)",
      value: eps,
      display: eps === null ? "Not calculable" : money(eps, "NZD", 4),
      formula: "net profit ÷ weighted shares outstanding",
      substituted: `${money(netIncome)} ÷ ${shares.toLocaleString("en-NZ")}`,
      interpretation: "Basic accounting profit per share.",
      caveat: "No dilutive instruments or preference dividends are modelled.",
    },
    {
      key: "pe",
      group: "valuation",
      label: "Price / earnings ratio",
      value: peRatio,
      display: peRatio === null ? "Not calculable or negative earnings" : `${peRatio.toFixed(1)}×`,
      formula: "share price ÷ earnings per share",
      substituted: `${money(price, "NZD", 2)} ÷ ${eps === null ? "EPS" : money(eps, "NZD", 4)}`,
      interpretation: "Market price per dollar of current accounting earnings.",
      caveat: "Meaningless where EPS is nil or negative, and sensitive to one-off earnings.",
    },
  ];

  if (evEbitda === null) {
    // Intentionally not included: enterprise value needs debt, cash and fair value inputs not present in this form.
  }

  if (currentRatio !== null && currentRatio < 1) {
    findings.push("Current liquidity is tight: current liabilities exceed current assets on the entered balances.");
  }
  if (quickRatio !== null && quickRatio < 0.8) {
    findings.push("The quick ratio is below 0.80×; liquid assets may not cover short-term obligations without selling inventory or arranging funding.");
  }
  if (debtToEquity !== null && debtToEquity > 2) {
    findings.push("Liabilities exceed twice equity; financial leverage is elevated.");
  }
  if (interestCover !== null && interestCover < 2) {
    findings.push("Interest cover is below 2.0×; earnings provide limited headroom over finance costs.");
  }
  if (netMargin !== null && netMargin < 0) {
    findings.push("The entity is loss-making on the entered period results.");
  }
  if (freeCashFlow < 0) {
    findings.push("Simplified free cash flow is negative; operating cash flow does not cover the entered capital expenditure.");
  }
  if (freeCashFlow > 0 && netMargin !== null && netMargin > 0) {
    findings.push("The period shows both positive accounting profit and positive simplified free cash flow. This is corroborating, not proof of earnings quality.");
  }
  if (cashConversionCycle !== null && cashConversionCycle > 90) {
    findings.push("The cash conversion cycle exceeds 90 days; working capital is tied up for an extended period.");
  }
  if (findings.length === 0) {
    findings.push("No threshold-based red flags were triggered. Ratios still require comparison with history, budgets and sector benchmarks.");
  }

  const steps: CalculationStep[] = [
    {
      label: "Gross profit",
      formula: "revenue − cost of goods sold",
      substituted: `${money(revenue)} − ${money(cogs)}`,
      result: money(grossProfit),
    },
    {
      label: "Operating income (EBIT)",
      formula: "gross profit − operating expenses − depreciation & amortisation",
      substituted: `${money(grossProfit)} − ${money(opex)} − ${money(dep)}`,
      result: money(operatingIncome),
    },
    {
      label: "EBITDA",
      formula: "operating income + depreciation & amortisation",
      substituted: `${money(operatingIncome)} + ${money(dep)}`,
      result: money(ebitda),
    },
    {
      label: "Profit before tax",
      formula: "operating income − interest expense",
      substituted: `${money(operatingIncome)} − ${money(interest)}`,
      result: money(profitBeforeTax),
    },
    {
      label: "Net profit",
      formula: "profit before tax − tax expense",
      substituted: `${money(profitBeforeTax)} − ${money(tax)}`,
      result: money(netIncome),
    },
    {
      label: "Working capital",
      formula: "current assets − current liabilities",
      substituted: `${money(currentAssets)} − ${money(currentLiabilities)}`,
      result: money(workingCapital),
    },
    {
      label: "Free cash flow",
      formula: "operating cash flow − capital expenditure",
      substituted: `${money(ocf)} − ${money(capex)}`,
      result: money(freeCashFlow),
    },
  ];

  const calculation = makeResult(
    "financial-ratio-analysis",
    "Financial ratio analysis",
    { ...input },
    steps,
    {
      grossMargin: fmtPct(grossMargin),
      operatingMargin: fmtPct(operatingMargin),
      netMargin: fmtPct(netMargin),
      currentRatio: fmtRatio(currentRatio),
      quickRatio: fmtRatio(quickRatio),
      debtToEquity: fmtRatio(debtToEquity),
      interestCover: fmtRatio(interestCover),
      roe: fmtPct(roe),
      freeCashFlow: money(freeCashFlow),
    },
    [
      "All inputs are user-supplied figures; the engine does not verify the underlying accounting records.",
      "Ratios use closing balance-sheet balances where averages would be preferable; comparative prior-period data is not entered.",
      "Tax expense, interest and net profit are treated as given for the period; no tax reconciliation is performed.",
    ],
    [
      "Ratio thresholds are general heuristics, not lending covenants or accounting standards. Interpret with industry, entity lifecycle and accounting policies.",
      "Simplified free cash flow deducts only the entered capital expenditure from operating cash flow and is not a full cash-flow statement.",
    ],
    "VERIFIED",
  );

  return {
    metrics,
    findings,
    warnings,
    derived: {
      grossProfit,
      operatingIncome,
      ebitda,
      profitBeforeTax,
      netIncome,
      workingCapital,
      freeCashFlow,
      earningsPerShare: eps,
    },
    steps,
    calculation,
  };
}
