import type {
  CalculationResult,
  CalculationStep,
  PropertyInputs,
  SourceReference,
} from "./types";

export const RETRIEVED_AT = "2026-12-28";

export const NZ_SOURCES: Record<string, SourceReference> = {
  irdGst: {
    id: "ird-gst",
    title: "Charging GST — GST at 15%",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/gst/charging-gst",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Goods and Services Tax Act 1985",
    status: "current",
    verification: "Official IRD page retrieved during this build.",
  },
  irdInterest: {
    id: "ird-interest",
    title: "Residential property interest limitation rules",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/property-interest-rules",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Income Tax Act 2007, subpart DH",
    status: "current",
    verification: "Official IRD page retrieved during this build; confirm the rule for the property's acquisition date and use.",
  },
  irdRental: {
    id: "ird-rental-guide",
    title: "Rental income guide (IR264)",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/-/media/project/ir/home/documents/forms-and-guides/ir200---ir299/ir264/ir264.pdf",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Residential rental deductions and ring-fencing",
    status: "current",
    verification: "Official IRD guide located in the source catalogue; specific facts require verification against the current guide.",
  },
  irdImputation: {
    id: "ird-imputation",
    title: "Maximum imputation ratio (28:72)",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/income-tax/income-tax-for-businesses-and-organisations/income-tax-for-companies/imputation-for-companies/how-imputation-credits-work/maximum-imputation-ratio",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Income Tax Act 2007, imputation credits",
    status: "current",
    verification: "Official IRD page found in the live source catalogue.",
  },
  irdRates: {
    id: "ird-tax-rates",
    title: "Tax rates and codes — individuals, companies and trusts",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/income-tax/income-tax-for-individuals/tax-rates-and-codes",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Income Tax Act 2007, schedule 1 tax rates",
    status: "current",
    verification: "Official IRD tax-rate catalogue entry; rates in this engine are the 2025–26/2026–27 statutory settings and should be confirmed before filing.",
  },
  irdDepreciation: {
    id: "ird-depreciation",
    title: "Depreciation rates and methods",
    organisation: "Inland Revenue (Te Tari Tāke)",
    url: "https://www.ird.govt.nz/income-tax/income-tax-for-businesses-and-organisations/income-tax-for-businesses/claims-and-deductions/depreciation",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Income Tax Act 2007, subpart EE",
    status: "current",
    verification: "Official IRD guidance catalogue entry; use IRD's depreciation rate finder for a specific asset.",
  },
  xrb: {
    id: "xrb",
    title: "External Reporting Board — New Zealand accounting standards",
    organisation: "External Reporting Board (XRB)",
    url: "https://www.xrb.govt.nz/accounting-standards/",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "NZ IFRS and New Zealand standards",
    status: "current",
    verification: "Official standard-setter catalogue entry.",
  },
  legislation: {
    id: "nz-legislation",
    title: "New Zealand Legislation",
    organisation: "Parliamentary Counsel Office",
    url: "https://www.legislation.govt.nz/",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Acts and regulations",
    status: "current",
    verification: "Official legislation catalogue entry; always check the latest reprint and amendments.",
  },
  companiesOffice: {
    id: "companies-office",
    title: "Companies Office — company register and reporting",
    organisation: "New Zealand Companies Office",
    url: "https://www.companiesoffice.govt.nz/",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "New Zealand",
    instrument: "Companies Act 1993",
    status: "current",
    verification: "Official government register catalogue entry.",
  },
  ifrs: {
    id: "ifrs",
    title: "IFRS accounting standards",
    organisation: "IFRS Foundation / International Accounting Standards Board",
    url: "https://www.ifrs.org/issued-standards/list-of-standards/",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "International",
    instrument: "IFRS Standards",
    status: "current",
    verification: "Official standards catalogue entry; NZ adoption is subject to XRB pronouncements.",
  },
  ifac: {
    id: "ifac",
    title: "IAASB auditing and assurance standards",
    organisation: "International Federation of Accountants (IFAC)",
    url: "https://www.ifac.org/about-ifac/issuing-authority/international-auditing-and-assurance-standards-board",
    publicationDate: null,
    retrievalDate: RETRIEVED_AT,
    jurisdiction: "International",
    instrument: "International Standards on Auditing",
    status: "current",
    verification: "Official standard-setter catalogue entry.",
  },
};

export const INDIVIDUAL_BRACKETS = [
  { from: 0, to: 15600, rate: 0.105, label: "$0 – $15,600 @ 10.5%" },
  { from: 15600, to: 53500, rate: 0.175, label: "$15,601 – $53,500 @ 17.5%" },
  { from: 53500, to: 78100, rate: 0.3, label: "$53,501 – $78,100 @ 30%" },
  { from: 78100, to: 180000, rate: 0.33, label: "$78,101 – $180,000 @ 33%" },
  { from: 180000, to: Infinity, rate: 0.39, label: "Over $180,000 @ 39%" },
] as const;

export const COMPANY_TAX_RATE = 0.28;
export const TRUSTEE_TAX_RATE = 0.39;
export const GST_RATE = 0.15;
export const ACC_EARNERS_LEVY_RATE = 0.0167;
export const ACC_LEVY_EFFECTIVE = "1 April 2025 to 31 March 2027 (rate year)";
export const INTEREST_DEDUCTIBILITY_FROM_2025 = 1;

export type TaxRuleCard = {
  title: string;
  value: string;
  detail: string;
  effective: string;
  evidence: "VERIFIED" | "CORROBORATED" | "INDICATIVE";
  source: SourceReference;
};

export const NZ_TAX_RULES: TaxRuleCard[] = [
  {
    title: "Individual progressive income tax",
    value: "10.5% → 39%",
    detail:
      "$15,600 @ 10.5%; to $53,500 @ 17.5%; to $78,100 @ 30%; to $180,000 @ 33%; remainder @ 39%.",
    effective: "From 1 April 2025",
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdRates,
  },
  {
    title: "ACC earners' levy",
    value: "1.67%",
    detail:
      "Levied on liable earnings alongside income tax. Liable earnings are subject to the annual statutory maximum; the calculator applies the rate to the amount you enter.",
    effective: ACC_LEVY_EFFECTIVE,
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdRates,
  },
  {
    title: "Company income tax",
    value: "28% flat",
    detail:
      "Standard New Zealand company tax rate. Maximum imputation ratio is 28:72 for a company paying tax at 28%.",
    effective: "Current rate",
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdImputation,
  },
  {
    title: "Trustee income tax",
    value: "39%",
    detail:
      "Trustee tax rate from 1 April 2025. Look-through companies, partnerships and sole traders are generally taxed under different rules.",
    effective: "From 1 April 2025",
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdRates,
  },
  {
    title: "GST",
    value: "15%",
    detail:
      "GST is charged at 15% on most taxable supplies. Residential rent and many financial services are exempt; zero-rating and adjustments can apply.",
    effective: "Current rate",
    evidence: "VERIFIED",
    source: NZ_SOURCES.irdGst,
  },
  {
    title: "Residential rental interest",
    value: "100% deductible",
    detail:
      "For most residential investment property, interest is fully deductible from 1 April 2025, subject to the remaining interest-limitation rules (including grandparented transition loans, short-stay, mixed-use and land rules).",
    effective: "From 1 April 2025",
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdInterest,
  },
  {
    title: "Residential rental loss ring-fencing",
    value: "Carry forward",
    detail:
      "Excess residential rental deductions cannot generally offset other income. They are carried forward and used against future residential rental income.",
    effective: "Existing rule, continues",
    evidence: "CORROBORATED",
    source: NZ_SOURCES.irdRental,
  },
  {
    title: "Depreciation",
    value: "Rates vary by asset",
    detail:
      "Use IRD depreciation rates and the appropriate diminishing value or straight-line method. Residential buildings generally have 0% depreciation; separate chattels may qualify.",
    effective: "Current IRD settings",
    evidence: "INDICATIVE",
    source: NZ_SOURCES.irdDepreciation,
  },
];

export function money(value: number, currency = "NZD", maximumFractionDigits = 2) {
  if (!Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat("en-NZ", {
      style: "currency",
      currency,
      maximumFractionDigits,
      minimumFractionDigits: maximumFractionDigits,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(maximumFractionDigits)}`;
  }
}

export function percent(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function number(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-NZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function stripUnsafe(input: unknown, max = 500) {
  return String(input ?? "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, max);
}

export function nowIso() {
  return new Date().toISOString();
}

export function makeResult(
  kind: string,
  title: string,
  inputs: Record<string, unknown>,
  steps: CalculationStep[],
  result: CalculationResult["result"],
  assumptions: string[],
  limitations: string[],
  evidence: CalculationResult["evidence"],
): CalculationResult {
  return {
    id: `${kind}-${Date.now()}`,
    kind,
    title,
    inputs,
    steps,
    result,
    assumptions,
    limitations,
    evidence,
    performedAt: nowIso(),
  };
}

/* -------------------------------------------------------------------------- */
/* Individual income tax and ACC                                              */
/* -------------------------------------------------------------------------- */

export type IndividualTaxInput = {
  taxableIncome: number;
  includeAccLevy: boolean;
  accLevyLiableEarnings: number;
};

export type IndividualTaxResult = {
  taxableIncome: number;
  incomeTax: number;
  marginalRate: number;
  effectiveRate: number;
  accLevy: number;
  combinedLevy: number;
  afterTaxIncome: number;
  bracketBreakdown: { label: string; taxableInBracket: number; tax: number; rate: number }[];
  steps: CalculationStep[];
};

export function calculateIndividualTax(input: IndividualTaxInput): IndividualTaxResult {
  const income = Math.max(0, Number.isFinite(input.taxableIncome) ? input.taxableIncome : 0);
  const bracketBreakdown: IndividualTaxResult["bracketBreakdown"] = [];
  let incomeTax = 0;
  let marginalRate = 0.105;
  for (const bracket of INDIVIDUAL_BRACKETS) {
    const taxable = Math.max(0, Math.min(income, bracket.to) - bracket.from);
    if (taxable > 0) {
      const tax = taxable * bracket.rate;
      incomeTax += tax;
      marginalRate = bracket.rate;
      bracketBreakdown.push({
        label: bracket.label,
        taxableInBracket: taxable,
        tax,
        rate: bracket.rate,
      });
    }
  }
  const liable = Math.max(0, Number.isFinite(input.accLevyLiableEarnings) ? input.accLevyLiableEarnings : 0);
  const accLevy = input.includeAccLevy ? liable * ACC_EARNERS_LEVY_RATE : 0;
  const combinedLevy = incomeTax + accLevy;
  const afterTaxIncome = Math.max(0, income - combinedLevy);
  const effectiveRate = income > 0 ? incomeTax / income : 0;

  const steps: CalculationStep[] = bracketBreakdown.map((b) => ({
    label: `${b.label}`,
    formula: "taxable income in band × rate",
    substituted: `${money(b.taxableInBracket)} × ${percent(b.rate, 1)}`,
    result: money(b.tax),
  }));
  steps.push({
    label: "Total income tax",
    formula: "sum of progressive band tax",
    substituted: bracketBreakdown.map((b) => money(b.tax)).join(" + ") || "0",
    result: money(incomeTax),
  });
  if (input.includeAccLevy) {
    steps.push({
      label: "ACC earners' levy",
      formula: "liable earnings × 1.67%",
      substituted: `${money(liable)} × 1.67%`,
      result: money(accLevy),
    });
    steps.push({
      label: "Income tax + ACC earners' levy",
      formula: "income tax + ACC earners' levy",
      substituted: `${money(incomeTax)} + ${money(accLevy)}`,
      result: money(combinedLevy),
    });
  }
  steps.push({
    label: "After-tax income",
    formula: "taxable income − total deductions",
    substituted: `${money(income)} − ${money(combinedLevy)}`,
    result: money(afterTaxIncome),
  });

  return {
    taxableIncome: income,
    incomeTax,
    marginalRate,
    effectiveRate,
    accLevy,
    combinedLevy,
    afterTaxIncome,
    bracketBreakdown,
    steps,
  };
}

export function individualTaxCalculation(input: IndividualTaxInput): CalculationResult {
  const r = calculateIndividualTax(input);
  return makeResult(
    "nz-individual-tax",
    `New Zealand individual tax — ${money(input.taxableIncome, "NZD", 0)}`,
    { ...input },
    r.steps,
    {
      taxableIncome: money(r.taxableIncome),
      incomeTax: money(r.incomeTax),
      marginalRate: percent(r.marginalRate, 1),
      effectiveIncomeTaxRate: percent(r.effectiveRate),
      accEarnersLevy: money(r.accLevy),
      combinedLevy: money(r.combinedLevy),
      afterTaxIncome: money(r.afterTaxIncome),
    },
    [
      "Taxable income is entered by the user; no income classification or deductions have been assessed.",
      "ACC earners' levy of 1.67% is applied to the liable earnings entered. The statutory maximum liable earnings cap is not automatically applied.",
      "Independent Earner Tax Credit, Working for Families, donations, student-loan repayments and other credits/transfers are not included.",
    ],
    [
      "Rates reflect the New Zealand individual progressive scale from 1 April 2025. Confirm the rate for the relevant tax year and your residency status.",
      "This is an estimate for education and analysis, not tax advice.",
    ],
    "CORROBORATED",
  );
}

/* -------------------------------------------------------------------------- */
/* Company tax and imputation                                                 */
/* -------------------------------------------------------------------------- */

export function calculateCompanyTax(
  profitBeforeTax: number,
  distributableDividend?: number,
): CalculationResult {
  const profit = Number.isFinite(profitBeforeTax) ? profitBeforeTax : 0;
  const tax = Math.max(0, profit) * COMPANY_TAX_RATE;
  const afterTax = profit - tax;
  const dividend = Number.isFinite(distributableDividend) ? Math.max(0, distributableDividend ?? 0) : 0;
  const maxImputationCredit = dividend * (28 / 72);
  const steps: CalculationStep[] = [
    {
      label: "Company income tax",
      formula: "net profit before tax × 28%",
      substituted: `${money(profit)} × 28%`,
      result: money(tax),
    },
    {
      label: "Profit after tax",
      formula: "profit before tax − company tax",
      substituted: `${money(profit)} − ${money(tax)}`,
      result: money(afterTax),
    },
  ];
  if (dividend > 0) {
    steps.push({
      label: "Maximum imputation credit attached",
      formula: "net dividend × 28/72",
      substituted: `${money(dividend)} × 28/72`,
      result: money(maxImputationCredit),
    });
  }
  return makeResult(
    "nz-company-tax",
    `New Zealand company tax — ${money(profit, "NZD", 0)}`,
    { profitBeforeTax: profit, distributableDividend: dividend },
    steps,
    {
      companyTax: money(tax),
      afterTaxProfit: money(afterTax),
      effectiveTaxRate: percent(profit > 0 ? tax / profit : 0),
      dividend: money(dividend),
      maximumImputationCredit: money(maxImputationCredit),
    },
    [
      "Profit before tax is treated as taxable profit; permanent and temporary tax adjustments have not been assessed.",
      "No tax losses, R&D credits, imputation account balances or integrity rules have been tested.",
    ],
    [
      "The 28% flat company rate and 28:72 maximum imputation ratio are current IRD settings. Different rates apply to certain entities and investment vehicles.",
      "Dividend imputation availability depends on the company's imputation credit account and dividend type.",
    ],
    "CORROBORATED",
  );
}

/* -------------------------------------------------------------------------- */
/* GST                                                                        */
/* -------------------------------------------------------------------------- */

export type GstInput = {
  amount: number;
  basis: "GST_exclusive" | "GST_inclusive";
};

export function calculateGst(input: GstInput): CalculationResult {
  const amount = Number.isFinite(input.amount) ? Math.abs(input.amount) : 0;
  let net: number;
  let gst: number;
  let gross: number;
  if (input.basis === "GST_exclusive") {
    net = amount;
    gst = net * GST_RATE;
    gross = net + gst;
  } else {
    gross = amount;
    net = gross / (1 + GST_RATE);
    gst = gross - net;
  }
  const steps: CalculationStep[] =
    input.basis === "GST_exclusive"
      ? [
          {
            label: "Goods and services tax",
            formula: "GST-exclusive amount × 15%",
            substituted: `${money(amount)} × 15%`,
            result: money(gst),
          },
          {
            label: "GST-inclusive total",
            formula: "net amount + GST",
            substituted: `${money(net)} + ${money(gst)}`,
            result: money(gross),
          },
        ]
      : [
          {
            label: "GST-exclusive value",
            formula: "GST-inclusive amount ÷ 1.15",
            substituted: `${money(amount)} ÷ 1.15`,
            result: money(net),
          },
          {
            label: "GST component",
            formula: "GST-inclusive amount − GST-exclusive value",
            substituted: `${money(amount)} − ${money(net)}`,
            result: money(gst),
          },
        ];
  return makeResult(
    "nz-gst",
    `GST at 15% — ${input.basis === "GST_exclusive" ? "exclusive" : "inclusive"}`,
    { ...input },
    steps,
    {
      GSTExclusive: money(net),
      GST: money(gst),
      GSTInclusive: money(gross),
    },
    [
      "All supplies are assumed to be standard-rated New Zealand taxable supplies.",
      "No exempt, zero-rated, deemed or special-time supplies are assessed.",
    ],
    [
      "GST return filing periods and adjustments are not modelled. Residential rent is generally exempt; commercial rent is generally standard-rated.",
      "Registered persons generally claim GST on taxable supplies, subject to the deduction rules.",
    ],
    "VERIFIED",
  );
}

/* -------------------------------------------------------------------------- */
/* Loan amortisation                                                          */
/* -------------------------------------------------------------------------- */

export type LoanInput = {
  principal: number;
  annualInterestRatePct: number;
  termYears: number;
  paymentsPerYear: number;
};

export type LoanYearRow = {
  year: number;
  openingBalance: number;
  interest: number;
  principalPaid: number;
  totalPaid: number;
  closingBalance: number;
};

export function amortiseLoan(input: LoanInput): {
  periodicPayment: number;
  totalInterest: number;
  totalPaid: number;
  schedule: LoanYearRow[];
  steps: CalculationStep[];
  result: CalculationResult;
} {
  const principal = Math.max(0, Number.isFinite(input.principal) ? input.principal : 0);
  const annualRate = Math.max(0, Number.isFinite(input.annualInterestRatePct) ? input.annualInterestRatePct / 100 : 0);
  const termYears = Math.max(0, Number.isFinite(input.termYears) ? input.termYears : 0);
  const paymentsPerYear = Math.max(1, Math.round(Number.isFinite(input.paymentsPerYear) ? input.paymentsPerYear : 12));
  const n = Math.max(1, Math.round(termYears * paymentsPerYear));
  const r = annualRate / paymentsPerYear;
  const periodicPayment =
    r === 0 ? principal / n : principal / ((1 - Math.pow(1 + r, -n)) / r);

  let balance = principal;
  let totalInterest = 0;
  let totalPaid = 0;
  const schedule: LoanYearRow[] = [];
  for (let year = 1; year <= Math.max(1, Math.round(termYears)); year += 1) {
    const opening = balance;
    let yearInterest = 0;
    let yearPrincipal = 0;
    let yearPaid = 0;
    for (let p = 0; p < paymentsPerYear; p += 1) {
      if (balance <= 0.0000001) break;
      const interest = balance * r;
      const principalPaid = Math.min(balance, Math.max(0, periodicPayment - interest));
      const paid = interest + principalPaid;
      balance = Math.max(0, balance - principalPaid);
      yearInterest += interest;
      yearPrincipal += principalPaid;
      yearPaid += paid;
    }
    totalInterest += yearInterest;
    totalPaid += yearPaid;
    schedule.push({
      year,
      openingBalance: opening,
      interest: yearInterest,
      principalPaid: yearPrincipal,
      totalPaid: yearPaid,
      closingBalance: balance,
    });
  }
  const steps: CalculationStep[] = [
    {
      label: "Periodic payment",
      formula: "P × r ÷ (1 − (1 + r)^−n)",
      substituted: `${money(principal)} × ${percent(r, 4)} ÷ (1 − (1 + ${percent(r, 4)})^-${n})`,
      result: money(periodicPayment) + " per period",
    },
    {
      label: "Total payments",
      formula: "payment × number of payments",
      substituted: `${money(periodicPayment)} × ${n}`,
      result: money(totalPaid),
    },
    {
      label: "Total interest",
      formula: "total payments − principal",
      substituted: `${money(totalPaid)} − ${money(principal)}`,
      result: money(totalInterest),
    },
  ];
  const result = makeResult(
    "loan-amortisation",
    `Loan amortisation — ${money(principal, "NZD", 0)}`,
    { ...input },
    steps,
    {
      periodicPayment: money(periodicPayment),
      totalInterest: money(totalInterest),
      totalPaid: money(totalPaid),
      payments: String(n),
    },
    [
      "Fixed interest rate for the full term; no fees, rate resets, repayment holidays or redraw are modelled.",
      `Payment frequency is ${paymentsPerYear} times per year; the number of payments is rounded to ${n}.`,
    ],
    ["Actual lender terms and rounding may differ."],
    "VERIFIED",
  );
  return { periodicPayment, totalInterest, totalPaid, schedule, steps, result };
}

/* -------------------------------------------------------------------------- */
/* Property feasibility model                                                 */
/* -------------------------------------------------------------------------- */

export type PropertyYearRow = {
  year: number;
  rent: number;
  operatingExpenses: number;
  netOperatingIncome: number;
  interest: number;
  principalPaid: number;
  debtService: number;
  deductibleInterest: number;
  taxDepreciation: number;
  taxableIncome: number;
  taxPaid: number;
  lossCarriedForward: number;
  beforeTaxCashFlow: number;
  afterTaxCashFlow: number;
  closingLoanBalance: number;
};

export type PropertyFeasibilityResult = {
  grade: "strong" | "moderate" | "marginal" | "negative";
  rows: PropertyYearRow[];
  initialEquity: number;
  totalCost: number;
  annualDebtService: number;
  yearOneRent: number;
  yearOneNoi: number;
  grossYield: number;
  netYield: number;
  capRate: number;
  cashOnCash: number;
  dscr: number;
  lvr: number;
  afterTaxCashOnCash: number;
  breakEvenOccupancy: number;
  npv: number;
  irr: number | null;
  equityMultiple: number;
  terminalSalePrice: number;
  terminalTax: number;
  saleProceedsAfterDebtAndTax: number;
  totalProfit: number;
  steps: CalculationStep[];
  calculation: CalculationResult;
  warnings: string[];
};

export function npv(rate: number, cashFlows: number[]): number {
  if (!Number.isFinite(rate) || rate <= -1) return NaN;
  return cashFlows.reduce(
    (sum, cf, t) => sum + cf / Math.pow(1 + rate, t),
    0,
  );
}

export function irr(cashFlows: number[]): number | null {
  if (cashFlows.length < 2) return null;
  const hasPositive = cashFlows.some((cf) => cf > 0);
  const hasNegative = cashFlows.some((cf) => cf < 0);
  if (!hasPositive || !hasNegative) return null;
  let low = -0.9999;
  let high = 10;
  let fLow = npv(low, cashFlows);
  let fHigh = npv(high, cashFlows);
  if (!Number.isFinite(fLow) || !Number.isFinite(fHigh)) return null;
  if (fLow * fHigh > 0) {
    for (let probe = low; probe < high; probe += 0.05) {
      const next = probe + 0.05;
      const f1 = npv(probe, cashFlows);
      const f2 = npv(next, cashFlows);
      if (f1 * f2 <= 0) {
        low = probe;
        high = next;
        fLow = f1;
        fHigh = f2;
        break;
      }
    }
  }
  if (fLow * fHigh > 0) {
    for (let probe = low; probe < high; probe += 0.05) {
      const next = probe + 0.05;
      const f1 = npv(probe, cashFlows);
      const f2 = npv(next, cashFlows);
      if (f1 * f2 <= 0) {
        low = probe;
        high = next;
        break;
      }
    }
  }
  if (npv(low, cashFlows) * npv(high, cashFlows) > 0) return null;
  for (let i = 0; i < 200; i += 1) {
    const mid = (low + high) / 2;
    const value = npv(mid, cashFlows);
    if (Math.abs(value) < 0.005) return mid;
    if (npv(low, cashFlows) * value <= 0) high = mid;
    else low = mid;
  }
  return (low + high) / 2;
}

export function monthlyDebtService(
  principal: number,
  annualRate: number,
  termYears: number,
): { monthlyPayment: number; annualDebtService: number } {
  const n = Math.max(1, Math.round(termYears * 12));
  const r = annualRate / 12;
  const monthlyPayment =
    r === 0
      ? principal / n
      : principal / ((1 - Math.pow(1 + r, -n)) / r);
  return { monthlyPayment, annualDebtService: monthlyPayment * 12 };
}

export function calculatePropertyFeasibility(input: PropertyInputs): PropertyFeasibilityResult {
  const purchasePrice = Math.max(0, input.purchasePrice || 0);
  const acquisitionCosts = Math.max(0, input.acquisitionCosts || 0);
  const totalCost = purchasePrice + acquisitionCosts;
  const loanAmount = Math.max(0, Math.min(totalCost, input.loanAmount || 0));
  const initialEquity = totalCost - loanAmount;
  const interestRate = Math.max(0, (input.interestRatePct || 0) / 100);
  const termYears = Math.max(1, input.loanTermYears || 1);
  const holdYears = Math.max(1, Math.min(40, Math.round(input.holdYears || 1)));
  const ownership = input.ownershipStructure;
  const taxRate = Math.max(0, Math.min(0.7, (input.taxRatePct || 0) / 100));
  const deductiblePct = Math.max(0, Math.min(1, (input.interestDeductiblePct ?? 100) / 100));
  const depreciationAnnual = Math.max(0, input.depreciationAnnual || 0);
  const vacancyRate = Math.max(0, Math.min(0.95, (input.vacancyPct || 0) / 100));
  const rentGrowth = (input.rentGrowthPct || 0) / 100;
  const expenseGrowth = (input.expenseGrowthPct || 0) / 100;
  const capitalGrowth = (input.capitalGrowthPct || 0) / 100;
  const sellingCostsPct = Math.max(0, (input.sellingCostsPct || 0) / 100);
  const discountRate = (input.discountRatePct || 0) / 100;

  const { monthlyPayment, annualDebtService: baseAnnualDebtService } = monthlyDebtService(
    loanAmount,
    interestRate,
    termYears,
  );
  const rMonthly = interestRate / 12;
  const totalPayments = Math.round(termYears * 12);
  let paymentIndex = 0;
  let closingLoan = loanAmount;
  const rows: PropertyYearRow[] = [];
  let lossCarried = 0;

  for (let year = 1; year <= holdYears; year += 1) {
    const rent = input.weeklyRent * 52 * Math.pow(1 + rentGrowth, year - 1) * (1 - vacancyRate);
    const opex = input.annualOperatingExpenses * Math.pow(1 + expenseGrowth, year - 1);
    const capex = input.annualCapexReserve;
    const noi = rent - opex - capex;
    let interest = 0;
    let principalPaid = 0;
    if (closingLoan > 0.0000001) {
      for (let month = 0; month < 12; month += 1) {
        if (closingLoan <= 0.0000001) break;
        const monthInterest = closingLoan * rMonthly;
        interest += monthInterest;
        if (input.interestOnly) {
          principalPaid += 0;
        } else if (paymentIndex >= totalPayments) {
          // Term ended but loan remains (should not occur with standard annuity)
          principalPaid += 0;
        } else {
          const monthPayment = monthlyPayment;
          const monthPrincipal = Math.min(closingLoan, Math.max(0, monthPayment - monthInterest));
          closingLoan = Math.max(0, closingLoan - monthPrincipal);
          principalPaid += monthPrincipal;
        }
        paymentIndex += 1;
      }
    }
    const debtService = interest + principalPaid;
    const deductibleInterest = interest * deductiblePct;
    const taxableBeforeLoss = rent - opex - capex - deductibleInterest - depreciationAnnual;
    const lossAvailable = lossCarried + Math.min(0, taxableBeforeLoss);
    let taxPaid = 0;
    let taxableIncome = taxableBeforeLoss;
    if (taxableBeforeLoss > 0) {
      const offset = Math.min(lossCarried, taxableBeforeLoss);
      taxableIncome = taxableBeforeLoss - offset;
      taxPaid = taxableIncome * taxRate;
      lossCarried = Math.max(0, lossCarried - offset);
    } else {
      lossCarried = lossAvailable;
    }
    // Ring-fencing applies to residential rental losses (and portfolios); commercial losses may offset other income.
    if (ownership !== "company" && input.propertyType !== "commercial" && input.propertyType !== "development") {
      // remaining loss carried forward, no current-year tax refund
    }
    const beforeTaxCashFlow = rent - opex - capex - debtService;
    const afterTaxCashFlow = beforeTaxCashFlow - taxPaid;
    rows.push({
      year,
      rent,
      operatingExpenses: opex + capex,
      netOperatingIncome: noi,
      interest,
      principalPaid,
      debtService,
      deductibleInterest,
      taxDepreciation: depreciationAnnual,
      taxableIncome,
      taxPaid,
      lossCarriedForward: lossCarried,
      beforeTaxCashFlow,
      afterTaxCashFlow,
      closingLoanBalance: closingLoan,
    });
  }

  const yearOne = rows[0];
  const yearOneRent = yearOne?.rent ?? 0;
  const yearOneNoi = yearOne?.netOperatingIncome ?? 0;
  const grossYield = totalCost > 0 ? yearOneRent / totalCost : 0;
  const netYield = totalCost > 0 ? yearOneNoi / totalCost : 0;
  const capRate = totalCost > 0 ? yearOneNoi / totalCost : 0;
  const yearOneBeforeTax = yearOne?.beforeTaxCashFlow ?? 0;
  const yearOneAfterTax = yearOne?.afterTaxCashFlow ?? 0;
  const cashOnCash = initialEquity > 0 ? yearOneBeforeTax / initialEquity : 0;
  const afterTaxCashOnCash = initialEquity > 0 ? yearOneAfterTax / initialEquity : 0;
  const dscr = yearOne && yearOne.debtService > 0 ? yearOneNoi / yearOne.debtService : 0;
  const lvr = totalCost > 0 ? loanAmount / totalCost : 0;
  const breakEvenOccupancy =
    input.weeklyRent * 52 > 0
      ? Math.max(
          0,
          Math.min(
            1,
            (input.annualOperatingExpenses + input.annualCapexReserve + (yearOne?.debtService ?? 0)) /
              (input.weeklyRent * 52),
          ),
        )
      : 0;

  const terminalSalePrice = purchasePrice * Math.pow(1 + capitalGrowth, holdYears);
  const sellingCosts = terminalSalePrice * sellingCostsPct;
  const costBase = purchasePrice + acquisitionCosts;
  const capitalGain = Math.max(0, terminalSalePrice - sellingCosts - costBase);
  const terminalTax = input.brightLineApplies && ownership !== "company" ? capitalGain * taxRate : 0;
  const remainingLoan = rows[rows.length - 1]?.closingLoanBalance ?? 0;
  const afterTaxCashFlow = rows[0]?.afterTaxCashFlow ?? 0;
  const saleProceedsAfterDebtAndTax = terminalSalePrice - sellingCosts - remainingLoan - terminalTax;
  const finalCashFlow = (rows[rows.length - 1]?.afterTaxCashFlow ?? 0) + saleProceedsAfterDebtAndTax;
  const cashFlows = [
    -initialEquity,
    ...rows.slice(0, -1).map((row) => row.afterTaxCashFlow),
    finalCashFlow,
  ];
  const npvValue = npv(discountRate, cashFlows);
  const irrValue = irr(cashFlows);
  const totalProfit =
    rows.reduce((sum, row) => sum + row.afterTaxCashFlow, 0) +
    saleProceedsAfterDebtAndTax -
    initialEquity;
  const equityMultiple = initialEquity > 0 ? (totalProfit + initialEquity) / initialEquity : 0;

  let grade: PropertyFeasibilityResult["grade"] = "strong";
  const warnings: string[] = [];
  if (afterTaxCashFlow < 0) {
    grade = "negative";
    warnings.push("Year-one after-tax cash flow is negative before any capital growth or sale proceeds.");
  } else if (dscr > 0 && dscr < 1.1) {
    grade = "marginal";
    warnings.push("Year-one DSCR is below 1.10×; the property has limited debt-service headroom.");
  } else if (npvValue < 0 || (irrValue !== null && irrValue < discountRate)) {
    grade = "marginal";
    warnings.push("Project NPV is negative at the entered discount rate (or IRR is below it).");
  } else if (dscr > 1.25 && npvValue > 0) {
    grade = "strong";
  } else {
    grade = "moderate";
  }
  if (input.brightLineApplies && ownership === "company") {
    warnings.push("Bright-line tax applied differently to company acquisitions; confirm the company-specific rules before relying on terminal tax.");
  }

  const steps: CalculationStep[] = [
    {
      label: "Total acquisition cost",
      formula: "purchase price + acquisition costs",
      substituted: `${money(purchasePrice)} + ${money(acquisitionCosts)}`,
      result: money(totalCost),
    },
    {
      label: "Initial equity",
      formula: "total cost − loan amount",
      substituted: `${money(totalCost)} − ${money(loanAmount)}`,
      result: money(initialEquity),
    },
    {
      label: "Year-one effective rent",
      formula: "weekly rent × 52 × (1 − vacancy)",
      substituted: `${money(input.weeklyRent)} × 52 × (1 − ${percent(vacancyRate, 1)})`,
      result: money(yearOneRent),
    },
    {
      label: "Year-one net operating income",
      formula: "effective rent − operating expenses − capex reserve",
      substituted: `${money(yearOneRent)} − ${money(input.annualOperatingExpenses)} − ${money(input.annualCapexReserve)}`,
      result: money(yearOneNoi),
    },
    {
      label: "Annual debt service (year 1)",
      formula: "loan amortisation or interest-only payment",
      substituted: input.interestOnly
        ? `${money(loanAmount)} × ${percent(interestRate, 2)} (interest only)`
        : `${money(yearOne?.debtService ?? 0)} total for year 1`,
      result: money(yearOne?.debtService ?? 0),
    },
    {
      label: "Year-one after-tax cash flow",
      formula: "NOI − debt service − tax paid",
      substituted: `${money(yearOneNoi)} − ${money(yearOne?.debtService ?? 0)} − ${money(yearOne?.taxPaid ?? 0)}`,
      result: money(yearOneAfterTax),
    },
    {
      label: "Net present value",
      formula: "Σ [after-tax cash flow_t ÷ (1 + discount rate)^t] − initial equity",
      substituted: `discount rate ${percent(discountRate, 2)} over ${holdYears} year${holdYears === 1 ? "" : "s"}`,
      result: money(npvValue),
    },
    {
      label: "Terminal sale proceeds after debt and tax",
      formula: "sale price − selling costs − remaining loan − terminal tax",
      substituted: `${money(terminalSalePrice)} − ${money(sellingCosts)} − ${money(remainingLoan)} − ${money(terminalTax)}`,
      result: money(saleProceedsAfterDebtAndTax),
    },
  ];

  const calculation = makeResult(
    "property-feasibility",
    `Property feasibility — ${money(purchasePrice, "NZD", 0)} purchase`,
    { ...input },
    steps,
    {
      grade,
      initialEquity: money(initialEquity),
      totalCost: money(totalCost),
      yearOneRent: money(yearOneRent),
      yearOneNoi: money(yearOneNoi),
      annualDebtService: money(yearOne?.debtService ?? 0),
      grossYield: percent(grossYield),
      netYield: percent(netYield),
      cashOnCash: percent(cashOnCash),
      afterTaxCashOnCash: percent(afterTaxCashOnCash),
      dscr: dscr.toFixed(2) + "×",
      lvr: percent(lvr),
      breakEvenOccupancy: percent(breakEvenOccupancy),
      npv: money(npvValue),
      irr: irrValue === null ? "Not determinable from these cash flows" : percent(irrValue),
      equityMultiple: equityMultiple.toFixed(2) + "×",
      totalProfit: money(totalProfit),
    },
    [
      "Rent, vacancy, operating expenses, capex reserve and capital growth are user-supplied assumptions; they are not market evidence.",
      "The loan is assumed to be interest-only or a fully amortising fixed-rate loan at the entered rate and term. No refinancing, fees or repayment holidays are modelled.",
      "Interest deductibility is applied at the user-selected percentage. From 1 April 2025, most residential investment property interest is 100% deductible, subject to remaining limitation rules.",
      `Taxable rental income is modelled as rent − operating expenses − capex reserve − deductible interest − tax depreciation. Residential rental losses are ring-fenced and carried forward, not offset against other income.`,
      input.interestOnly
        ? "Interest-only repayments leave the loan principal outstanding at the end of the hold period."
        : "The annual debt service is calculated from a monthly fixed-rate annuity over the entered loan term.",
      input.brightLineApplies
        ? "Terminal tax is approximated as tax rate × (sale price − selling costs − total acquisition cost). Depreciation recovery, improvements and exemptions are not modelled."
        : "Terminal tax is assumed to be nil apart from the separate treatment of bright-line property. Other tax rules (e.g. development, trading stock, associated person) have not been assessed.",
      "No inflation indexation is applied to the discount rate; cash flows are nominal.",
    ],
    [
      "This feasibility estimate is for education and decision support only. It is not a valuation, investment recommendation, tax opinion or financial advice.",
      "Actual results depend on financing terms, tax position, market conditions, vacancy, maintenance, insurance, rates, compliance costs and transaction structure.",
      "Bright-line, ring-fencing, interest limitation, GST and income tax outcomes require case-specific advice from a qualified NZ tax adviser.",
    ],
    "INDICATIVE",
  );

  return {
    grade,
    rows,
    initialEquity,
    totalCost,
    annualDebtService: baseAnnualDebtService,
    yearOneRent,
    yearOneNoi,
    grossYield,
    netYield,
    capRate,
    cashOnCash,
    dscr,
    lvr,
    afterTaxCashOnCash,
    breakEvenOccupancy,
    npv: npvValue,
    irr: irrValue,
    equityMultiple,
    terminalSalePrice,
    terminalTax,
    saleProceedsAfterDebtAndTax,
    totalProfit,
    steps,
    calculation,
    warnings,
  };
}
