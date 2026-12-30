import type {
  DivisionId,
  DivisionSnapshot,
  EnterpriseAlert,
  EnterpriseMetric,
  EnterpriseRecord,
  MetricClassification,
} from "./types";

const num = (fields: Record<string, unknown>, key: string): number | null => {
  const raw = fields[key];
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

const val = (fields: Record<string, unknown>, key: string): string => {
  const raw = fields[key];
  return raw === null || raw === undefined ? "" : String(raw);
};

const round = (value: number, places = 2): number => {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const m = (
  key: string,
  label: string,
  value: number | null,
  unit: EnterpriseMetric["unit"],
  classification: MetricClassification = "INDICATIVE",
  formula?: string,
  assumption?: string,
): EnterpriseMetric => ({ key, label, value: value === null ? null : round(value), unit, classification, formula, assumption });

const alert = (
  division: DivisionId,
  record: EnterpriseRecord,
  severity: EnterpriseAlert["severity"],
  title: string,
  detail: string,
  suffix: string,
): EnterpriseAlert => ({
  id: `${record.id}-${suffix}`,
  division,
  recordId: record.id,
  severity,
  title,
  detail,
});

type Evaluation = { metrics: EnterpriseMetric[]; alerts: EnterpriseAlert[]; forecasts: EnterpriseMetric[] };

function propertyInvestment(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const price = num(f, "purchasePrice") ?? 0;
  const refurb = num(f, "refurbishment") ?? 0;
  const rent = num(f, "annualRent") ?? 0;
  const opex = num(f, "operatingExpenses") ?? 0;
  const vacancy = (num(f, "vacancyRatePct") ?? 0) / 100;
  const loan = num(f, "loanAmount") ?? 0;
  const rate = (num(f, "interestRatePct") ?? 0) / 100;
  const term = num(f, "loanTermYears") ?? 0;
  const growth = (num(f, "expectedGrowthPct") ?? 0) / 100;
  const totalCost = price + refurb;
  const effectiveIncome = rent * (1 - vacancy);
  const noi = effectiveIncome - opex;
  const monthlyRate = rate / 12;
  const months = term * 12;
  const debtService =
    loan > 0 && months > 0 && monthlyRate > 0
      ? (loan * monthlyRate * (1 + monthlyRate) ** months) / ((1 + monthlyRate) ** months - 1) * 12
      : 0;
  const cashInvested = totalCost - loan;
  const cashFlow = noi - debtService;
  const capRate = totalCost > 0 ? (noi / totalCost) * 100 : null;
  const grossYield = totalCost > 0 ? (rent / totalCost) * 100 : null;
  const dscr = debtService > 0 ? noi / debtService : null;
  const cashOnCash = cashInvested > 0 ? (cashFlow / cashInvested) * 100 : null;
  const breakEvenOccupancy = rent > 0 ? ((opex + debtService) / rent) * 100 : null;
  const fiveYearValue = totalCost * (1 + growth) ** 5;
  const alerts: EnterpriseAlert[] = [];
  if (dscr !== null && dscr < 1.25) alerts.push(alert("property", record, dscr < 1 ? "critical" : "high", "Debt service coverage is below 1.25x", `Calculated DSCR is ${round(dscr, 2)}x; NOI may not comfortably service debt.`, "dscr"));
  if (capRate !== null && capRate < 3) alerts.push(alert("property", record, "medium", "Thin entrance yield", `NOI yields ${round(capRate, 2)}% on total acquisition cost.`, "cap"));
  if (cashFlow < 0) alerts.push(alert("property", record, "high", "Negative annual cash flow", `Annual cash flow after debt service is ${round(cashFlow)}.`, "cashflow"));
  return {
    metrics: [
      m("totalCost", "Total acquisition cost", totalCost, "currency", "INDICATIVE", "purchasePrice + refurbishment"),
      m("effectiveIncome", "Effective gross income", effectiveIncome, "currency", "INDICATIVE", "annualRent × (1 − vacancyRate)"),
      m("noi", "Net operating income", noi, "currency", "INDICATIVE", "effective gross income − operating expenses"),
      m("debtService", "Annual debt service", debtService, "currency", "INDICATIVE", "amortising loan payment × 12", "Assumes principal and interest amortised monthly over the full term with no interest-only period."),
      m("cashFlow", "Annual cash flow after debt", cashFlow, "currency", "INDICATIVE", "NOI − annual debt service"),
      m("capRatePct", "Cap rate on total cost", capRate, "percent", "INDICATIVE", "NOI ÷ total acquisition cost"),
      m("grossYieldPct", "Gross yield", grossYield, "percent", "INDICATIVE", "annual gross rent ÷ total acquisition cost"),
      m("dscr", "Debt service coverage", dscr, "ratio", "INDICATIVE", "NOI ÷ annual debt service"),
      m("cashOnCashPct", "Cash-on-cash return", cashOnCash, "percent", "INDICATIVE", "(NOI − debt service) ÷ cash invested"),
      m("breakEvenOccupancyPct", "Break-even occupancy", breakEvenOccupancy, "percent", "INDICATIVE", "(operating expenses + debt service) ÷ gross rent"),
      m("fiveYearValue", "Five-year value forecast", fiveYearValue, "currency", "ASSUMED", "total cost × (1 + growth)^5", "Projection assumes constant annual capital growth; not a guarantee."),
    ],
    alerts,
    forecasts: [m("fiveYearValue", "Five-year value forecast", fiveYearValue, "currency", "ASSUMED", "total cost × (1 + growth)^5", "Constant growth assumption.")],
  };
}

function propertyDevelopment(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const land = num(f, "landCost") ?? 0;
  const build = num(f, "constructionCost") ?? 0;
  const fees = num(f, "professionalFees") ?? 0;
  const finance = num(f, "financeCost") ?? 0;
  const contingencyPct = num(f, "contingencyPct") ?? 0;
  const revenue = num(f, "grossRevenue") ?? 0;
  const units = num(f, "units") ?? 0;
  const area = num(f, "floorAreaSqm") ?? 0;
  const contingency = ((build + fees) * contingencyPct) / 100;
  const totalCost = land + build + fees + finance + contingency;
  const profit = revenue - totalCost;
  const margin = revenue > 0 ? (profit / revenue) * 100 : null;
  const roi = totalCost > 0 ? (profit / totalCost) * 100 : null;
  const alerts: EnterpriseAlert[] = [];
  if (profit < 0) alerts.push(alert("property", record, "critical", "Development is loss-making", `Forecast loss of ${round(profit)} on current assumptions.`, "loss"));
  else if (margin !== null && margin < 15) alerts.push(alert("property", record, margin < 8 ? "high" : "medium", "Development margin below 15%", `Forecast margin is ${round(margin)}%.`, "margin"));
  if (finance > totalCost * 0.2) alerts.push(alert("property", record, "medium", "Finance cost concentration", "Finance cost exceeds 20% of total development cost.", "finance"));
  return {
    metrics: [
      m("contingency", "Contingency allowance", contingency, "currency", "ASSUMED", "(construction + fees) × contingency %"),
      m("totalDevelopmentCost", "Total development cost", totalCost, "currency", "INDICATIVE", "land + construction + fees + finance + contingency"),
      m("forecastProfit", "Forecast development profit", profit, "currency", "INDICATIVE", "gross revenue − total development cost"),
      m("developmentMarginPct", "Development margin", margin, "percent", "INDICATIVE", "profit ÷ gross revenue"),
      m("developmentRoiPct", "Return on cost", roi, "percent", "INDICATIVE", "profit ÷ total development cost"),
      m("costPerUnit", "Cost per unit", units > 0 ? totalCost / units : null, "currency", "INDICATIVE", "total cost ÷ units"),
      m("costPerSqm", "Cost per square metre", area > 0 ? totalCost / area : null, "currency", "INDICATIVE", "total cost ÷ floor area"),
    ],
    alerts,
    forecasts: [m("forecastProfit", "Forecast development profit", profit, "currency", "INDICATIVE", "gross revenue − total development cost")],
  };
}

function propertyOperations(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const scheduled = num(f, "scheduledRent") ?? 0;
  const collected = num(f, "collectedRent") ?? 0;
  const arrears = num(f, "arrears") ?? 0;
  const maintenance = num(f, "maintenanceCost") ?? 0;
  const service = num(f, "serviceCost") ?? 0;
  const occupancy = num(f, "occupancyPct");
  const collection = scheduled > 0 ? (collected / scheduled) * 100 : null;
  const noi = collected - maintenance - service;
  const alerts: EnterpriseAlert[] = [];
  if (collection !== null && collection < 95) alerts.push(alert("property", record, collection < 85 ? "high" : "medium", "Rent collection below 95%", `Collection rate is ${round(collection)}% of scheduled rent.`, "collection"));
  if (occupancy !== null && occupancy < 90) alerts.push(alert("property", record, occupancy < 80 ? "high" : "medium", "Occupancy below 90%", `Reported occupancy is ${round(occupancy)}%.`, "occupancy"));
  if (collected > 0 && (maintenance + service) / collected > 0.3) alerts.push(alert("property", record, "medium", "Operating cost ratio elevated", "Operating costs exceed 30% of collected rent.", "opcost"));
  return {
    metrics: [
      m("collectionRatePct", "Rent collection rate", collection, "percent", "VERIFIED", "collected rent ÷ scheduled rent"),
      m("arrearsRatePct", "Arrears to scheduled rent", scheduled > 0 ? (arrears / scheduled) * 100 : null, "percent", "VERIFIED", "arrears ÷ scheduled rent"),
      m("operatingNoi", "Operating net income", noi, "currency", "VERIFIED", "collected rent − maintenance − service costs"),
      m("operatingCostRatioPct", "Operating cost ratio", collected > 0 ? ((maintenance + service) / collected) * 100 : null, "percent", "VERIFIED", "(maintenance + service) ÷ collected rent"),
      m("occupancyPct", "Occupancy", occupancy, "percent", "VERIFIED", "reported occupancy"),
    ],
    alerts,
    forecasts: [],
  };
}

function propertyMarketing(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const views = num(f, "listingViews");
  const enquiries = num(f, "enquiries");
  const viewings = num(f, "viewings");
  const offers = num(f, "offers");
  const asking = num(f, "askingPrice");
  const accepted = num(f, "acceptedPrice");
  const spend = num(f, "marketingSpend");
  const rate = (a: number | null, b: number | null, x: number | null, y: number | null) => (a && b && a > 0 && x !== null && y !== null ? (x / y) * 100 : null);
  const alerts: EnterpriseAlert[] = [];
  if (viewings && offers !== null && viewings > 0 && offers / viewings < 0.15) alerts.push(alert("property", record, "medium", "Offer conversion is weak", "Offers represent less than 15% of viewings.", "offers"));
  if (asking && accepted !== null && accepted < asking * 0.9) alerts.push(alert("property", record, "medium", "Price achieved below asking", "Accepted price is more than 10% below asking.", "discount"));
  return {
    metrics: [
      m("enquiryRatePct", "Enquiry rate", rate(views, views, enquiries, views), "percent", "VERIFIED", "enquiries ÷ listing views"),
      m("viewingRatePct", "Enquiry-to-viewing rate", rate(enquiries, enquiries, viewings, enquiries), "percent", "VERIFIED", "viewings ÷ enquiries"),
      m("offerRatePct", "Viewing-to-offer rate", rate(viewings, viewings, offers, viewings), "percent", "VERIFIED", "offers ÷ viewings"),
      m("priceAchievementPct", "Price achievement", asking && accepted !== null && asking > 0 ? (accepted / asking) * 100 : null, "percent", "VERIFIED", "accepted price ÷ asking price"),
      m("costPerEnquiry", "Cost per enquiry", spend !== null && enquiries && enquiries > 0 ? spend / enquiries : null, "currency", "VERIFIED", "marketing spend ÷ enquiries"),
    ],
    alerts,
    forecasts: [],
  };
}

function constructionProject(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const contract = num(f, "contractValue") ?? 0;
  const budget = num(f, "budgetCost") ?? 0;
  const actual = num(f, "actualCost") ?? 0;
  const planned = (num(f, "plannedProgressPct") ?? 0) / 100;
  const earned = (num(f, "actualProgressPct") ?? 0) / 100;
  const variations = num(f, "variationAmount") ?? 0;
  const retentionPct = num(f, "retentionPct") ?? 0;
  const elapsed = num(f, "elapsedDays") ?? 0;
  const approved = num(f, "approvedDays") ?? 0;
  const pv = contract * planned;
  const ev = contract * earned;
  const cpi = actual > 0 ? ev / actual : null;
  const spi = pv > 0 ? ev / pv : null;
  const eac = cpi && cpi > 0 ? actual + (budget - ev) / cpi : null;
  const costVariance = eac !== null ? eac - budget : null;
  const forecastMargin = eac !== null && contract > 0 ? ((contract + variations - eac) / contract) * 100 : null;
  const retention = contract * (retentionPct / 100);
  const forecastDays = spi && spi > 0 && elapsed > 0 ? elapsed / spi : null;
  const alerts: EnterpriseAlert[] = [];
  if (cpi !== null && cpi < 0.95) alerts.push(alert("construction", record, cpi < 0.85 ? "critical" : "high", "Cost efficiency below plan", `Cost performance index is ${round(cpi, 3)}; forecast cost requires attention.`, "cpi"));
  if (spi !== null && spi < 0.95) alerts.push(alert("construction", record, spi < 0.85 ? "critical" : "high", "Schedule performance behind plan", `Schedule performance index is ${round(spi, 3)}.`, "spi"));
  if (costVariance !== null && costVariance > budget * 0.05) alerts.push(alert("construction", record, "high", "Forecast cost exceeds budget by >5%", `Forecast overrun is ${round(costVariance)}.`, "eac"));
  if (forecastMargin !== null && forecastMargin < 5) alerts.push(alert("construction", record, "high", "Projected margin below 5%", `Forecast margin is ${round(forecastMargin)}%.`, "margin"));
  return {
    metrics: [
      m("earnedValue", "Earned value (EV)", ev, "currency", "INDICATIVE", "contract value × earned progress"),
      m("plannedValue", "Planned value (PV)", pv, "currency", "INDICATIVE", "contract value × planned progress"),
      m("cpi", "Cost performance index", cpi, "ratio", "INDICATIVE", "EV ÷ actual cost"),
      m("spi", "Schedule performance index", spi, "ratio", "INDICATIVE", "EV ÷ PV"),
      m("estimateAtCompletion", "Forecast final cost (EAC)", eac, "currency", "INDICATIVE", "AC + (budget − EV) ÷ CPI"),
      m("costVariance", "Forecast cost variance", costVariance, "currency", "INDICATIVE", "EAC − approved budget"),
      m("forecastMarginPct", "Forecast project margin", forecastMargin, "percent", "INDICATIVE", "(contract + variations − EAC) ÷ contract"),
      m("retention", "Retention exposure", retention, "currency", "INDICATIVE", "contract value × retention %"),
      m("forecastDurationDays", "Forecast duration", forecastDays, "days", "INDICATIVE", "elapsed days ÷ SPI"),
    ],
    alerts,
    forecasts: [
      m("estimateAtCompletion", "Forecast final cost (EAC)", eac, "currency", "INDICATIVE", "AC + (budget − EV) ÷ CPI"),
      m("forecastDurationDays", "Forecast duration", forecastDays, "days", "INDICATIVE", "elapsed days ÷ SPI"),
    ],
  };
}

function constructionProcurement(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const budget = num(f, "budgetAmount") ?? 0;
  const awarded = num(f, "awardedAmount") ?? 0;
  const lead = num(f, "leadTimeDays");
  const promised = num(f, "promisedDays");
  const delivered = num(f, "actualDeliveryDays");
  const variance = awarded - budget;
  const alerts: EnterpriseAlert[] = [];
  if (variance > budget * 0.05) alerts.push(alert("construction", record, "high", "Award exceeds procurement budget", `Award variance is ${round(variance)} above budget.`, "award"));
  if (promised !== null && delivered !== null && delivered > promised + 7) alerts.push(alert("construction", record, "medium", "Delivery delay exceeds 7 days", "Actual delivery is more than 7 days beyond the contracted date.", "delivery"));
  return {
    metrics: [
      m("awardVariance", "Award variance to budget", variance, "currency", "VERIFIED", "awarded amount − budget"),
      m("awardVariancePct", "Award variance percent", budget > 0 ? (variance / budget) * 100 : null, "percent", "VERIFIED", "award variance ÷ budget"),
      m("leadTimeDriftDays", "Lead-time drift", lead !== null && promised !== null ? lead - promised : null, "days", "INDICATIVE", "quoted lead time − contracted delivery"),
    ],
    alerts,
    forecasts: [],
  };
}

function constructionRisk(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const probability = (num(f, "probabilityPct") ?? 0) / 100;
  const impact = num(f, "impactAmount") ?? 0;
  const mitigation = num(f, "mitigationCost") ?? 0;
  const expected = probability * impact;
  const alerts: EnterpriseAlert[] = [];
  if (expected > impact * 0.5) alerts.push(alert("construction", record, "high", "High probability risk", "Risk probability exceeds 50% of maximum cost impact.", "prob"));
  return {
    metrics: [
      m("expectedImpact", "Probability-weighted impact", expected, "currency", "INDICATIVE", "probability × cost impact"),
      m("netRiskExposure", "Net exposure after mitigation", expected - mitigation, "currency", "INDICATIVE", "expected impact − mitigation cost"),
      m("riskSeverityScore", "Risk severity score", probability * 100, "number", "INDICATIVE", "probability (%)"),
    ],
    alerts,
    forecasts: [],
  };
}

function financePeriod(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const revenue = num(f, "revenue") ?? 0;
  const expenses = num(f, "expenses") ?? 0;
  const currentAssets = num(f, "currentAssets") ?? 0;
  const inventory = num(f, "inventory") ?? 0;
  const currentLiabilities = num(f, "currentLiabilities") ?? 0;
  const receivables = num(f, "receivables") ?? 0;
  const payables = num(f, "payables") ?? 0;
  const debt = num(f, "debt") ?? 0;
  const equity = num(f, "equity") ?? 0;
  const cash = num(f, "cash");
  const ocf = num(f, "operatingCashFlow") ?? 0;
  const icf = num(f, "investingCashFlow") ?? 0;
  const fcf = num(f, "financingCashFlow") ?? 0;
  const profit = revenue - expenses;
  const margin = revenue > 0 ? (profit / revenue) * 100 : null;
  const currentRatio = currentLiabilities > 0 ? currentAssets / currentLiabilities : null;
  const quickRatio = currentLiabilities > 0 ? (currentAssets - inventory) / currentLiabilities : null;
  const debtEquity = equity > 0 ? debt / equity : null;
  const receivableDays = revenue > 0 ? (receivables / revenue) * 365 : null;
  const payableDays = expenses > 0 ? (payables / expenses) * 365 : null;
  const inventoryDays = expenses > 0 ? (inventory / expenses) * 365 : null;
  const cashConversion = receivableDays !== null && inventoryDays !== null && payableDays !== null ? receivableDays + inventoryDays - payableDays : null;
  const netCashMovement = ocf + icf + fcf;
  const alerts: EnterpriseAlert[] = [];
  if (profit < 0) alerts.push(alert("finance_insurance", record, "high", "Period loss recorded", `Operating result is negative by ${round(Math.abs(profit))}.`, "loss"));
  if (currentRatio !== null && currentRatio < 1.2) alerts.push(alert("finance_insurance", record, currentRatio < 1 ? "critical" : "high", "Liquidity below 1.2x", `Current ratio is ${round(currentRatio, 2)}.`, "liquidity"));
  if (debtEquity !== null && debtEquity > 2) alerts.push(alert("finance_insurance", record, "high", "Leverage above 2.0x equity", `Debt-to-equity is ${round(debtEquity, 2)}x.`, "leverage"));
  if (netCashMovement < 0) alerts.push(alert("finance_insurance", record, "medium", "Net cash decreased", `Combined cash movement is ${round(netCashMovement)}.`, "cash"));
  if (receivableDays !== null && receivableDays > 60) alerts.push(alert("finance_insurance", record, "medium", "Receivable collection over 60 days", `Calculated DSO is ${round(receivableDays)} days.`, "dso"));
  return {
    metrics: [
      m("netProfit", "Period result", profit, "currency", "VERIFIED", "revenue − expenses"),
      m("netMarginPct", "Net margin", margin, "percent", "VERIFIED", "result ÷ revenue"),
      m("currentRatio", "Current ratio", currentRatio, "ratio", "VERIFIED", "current assets ÷ current liabilities"),
      m("quickRatio", "Quick ratio", quickRatio, "ratio", "VERIFIED", "(current assets − inventory) ÷ current liabilities"),
      m("debtToEquity", "Debt-to-equity", debtEquity, "ratio", "VERIFIED", "total debt ÷ total equity"),
      m("receivableDays", "Days sales outstanding", receivableDays, "days", "VERIFIED", "receivables ÷ revenue × 365"),
      m("inventoryDays", "Days inventory outstanding", inventoryDays, "days", "VERIFIED", "inventory ÷ expenses × 365"),
      m("payableDays", "Days payable outstanding", payableDays, "days", "VERIFIED", "payables ÷ expenses × 365"),
      m("cashConversionDays", "Cash conversion cycle", cashConversion, "days", "VERIFIED", "DSO + DIO − DPO"),
      m("netCashMovement", "Net cash movement", netCashMovement, "currency", "VERIFIED", "operating + investing + financing cash flow"),
      m("cashBalance", "Cash balance", cash, "currency", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function bankReconciliation(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const bank = num(f, "bankBalance") ?? 0;
  const ledger = num(f, "ledgerBalance") ?? 0;
  const deposits = num(f, "outstandingDeposits") ?? 0;
  const payments = num(f, "outstandingPayments") ?? 0;
  const adjusted = bank + deposits - payments;
  const difference = adjusted - ledger;
  const alerts: EnterpriseAlert[] = Math.abs(difference) > 0.01 ? [alert("finance_insurance", record, "high", "Reconciliation difference remains", `Adjusted bank balance differs from ledger by ${round(difference)}.`, "recon")] : [];
  return {
    metrics: [
      m("adjustedBankBalance", "Adjusted bank balance", adjusted, "currency", "VERIFIED", "bank balance + outstanding deposits − outstanding payments"),
      m("unreconciledDifference", "Unreconciled difference", difference, "currency", "VERIFIED", "adjusted bank balance − ledger balance"),
    ],
    alerts,
    forecasts: [],
  };
}

function insurancePolicy(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const premium = num(f, "premium") ?? 0;
  const limit = num(f, "annualLimit") ?? 0;
  const deductible = num(f, "deductible");
  const count = num(f, "claimsCount") ?? 0;
  const paid = num(f, "paidClaims") ?? 0;
  const reserved = num(f, "reservedClaims") ?? 0;
  const insuredValue = num(f, "insuredValue");
  const lossRatio = premium > 0 ? ((paid + reserved) / premium) * 100 : null;
  const coverage = insuredValue && insuredValue > 0 && limit >= 0 ? (limit / insuredValue) * 100 : null;
  const alerts: EnterpriseAlert[] = [];
  if (lossRatio !== null && lossRatio > 100) alerts.push(alert("finance_insurance", record, lossRatio > 150 ? "critical" : "high", "Policy loss ratio above 100%", `Incurred claims are ${round(lossRatio)}% of premium.`, "lossratio"));
  if (coverage !== null && coverage < 80) alerts.push(alert("finance_insurance", record, "high", "Coverage limit below 80% of insured value", `Limit covers ${round(coverage)}% of reported insured value.`, "coverage"));
  return {
    metrics: [
      m("incurredClaims", "Incurred claims", paid + reserved, "currency", "VERIFIED", "paid claims + reserved claims"),
      m("lossRatioPct", "Loss ratio", lossRatio, "percent", "VERIFIED", "incurred claims ÷ premium"),
      m("claimFrequency", "Claims in period", count, "count", "VERIFIED", "reported"),
      m("coverageRatioPct", "Limit to insured value", coverage, "percent", "VERIFIED", "annual limit ÷ insured value"),
      m("deductible", "Deductible retention", deductible, "currency", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function insuranceClaim(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const claimed = num(f, "claimedAmount") ?? 0;
  const estimated = num(f, "estimatedLoss") ?? 0;
  const settled = num(f, "settledAmount") ?? 0;
  const reserve = num(f, "reserveAmount") ?? 0;
  const limit = num(f, "policyLimit");
  const days = num(f, "daysOpen") ?? 0;
  const ratio = claimed > 0 ? (settled / claimed) * 100 : null;
  const reserveGap = reserve - estimated;
  const alerts: EnterpriseAlert[] = [];
  if (days > 90) alerts.push(alert("finance_insurance", record, days > 180 ? "high" : "medium", "Claim open for over 90 days", `Claim has been open ${round(days)} days.`, "age"));
  if (limit !== null && limit > 0 && claimed > limit) alerts.push(alert("finance_insurance", record, "high", "Claim exceeds policy limit", `Claimed amount exceeds the policy limit by ${round(claimed - limit)}.`, "limit"));
  if (estimated > 0 && reserve < estimated * 0.9) alerts.push(alert("finance_insurance", record, "medium", "Reserve below assessed loss", `Reserve is ${round(reserve)} against assessed loss of ${round(estimated)}.`, "reserve"));
  return {
    metrics: [
      m("settlementRatioPct", "Settlement ratio", ratio, "percent", "VERIFIED", "settled amount ÷ claimed amount"),
      m("outstandingClaim", "Outstanding claim", claimed - settled, "currency", "VERIFIED", "claimed amount − settled amount"),
      m("reserveGap", "Reserve variance to assessed loss", reserveGap, "currency", "INDICATIVE", "reserve amount − assessed loss"),
      m("claimAgeDays", "Claim age", days, "days", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function transactionAnomaly(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const actual = num(f, "transactionAmount") ?? 0;
  const expected = num(f, "expectedAmount") ?? 0;
  const difference = actual - expected;
  const variancePct = expected !== 0 ? (difference / Math.abs(expected)) * 100 : null;
  const alerts: EnterpriseAlert[] = Math.abs(variancePct ?? 0) >= 10 || (expected === 0 && actual !== 0)
    ? [alert("finance_insurance", record, "high", "Transaction differs materially from expectation", "Actual and expected amounts differ by at least 10%.", "anomaly")]
    : [];
  return {
    metrics: [
      m("transactionDifference", "Difference to expectation", difference, "currency", "VERIFIED", "transaction amount − expected amount"),
      m("transactionVariancePct", "Variance to expectation", variancePct, "percent", "VERIFIED", "difference ÷ expected amount"),
    ],
    alerts,
    forecasts: [],
  };
}

function manufacturingProduction(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const plannedMin = num(f, "plannedMinutes") ?? 0;
  const runMin = num(f, "runTimeMinutes") ?? 0;
  const idealCycle = num(f, "idealCycleSeconds");
  const units = num(f, "unitsProduced") ?? 0;
  const good = num(f, "goodUnits") ?? 0;
  const capacity = num(f, "capacityUnits");
  const downtime = num(f, "downtimeMinutes") ?? 0;
  const scrapCost = num(f, "scrapCost") ?? 0;
  const availability = plannedMin > 0 ? (runMin / plannedMin) * 100 : null;
  const performance = idealCycle !== null && runMin > 0 ? ((idealCycle * units) / (runMin * 60)) * 100 : null;
  const quality = units > 0 ? (good / units) * 100 : null;
  const oee = availability !== null && performance !== null && quality !== null ? (availability / 100) * (performance / 100) * (quality / 100) * 100 : null;
  const utilization = capacity && capacity > 0 ? (units / capacity) * 100 : null;
  const scrapUnits = units - good;
  const alerts: EnterpriseAlert[] = [];
  if (oee !== null && oee < 65) alerts.push(alert("manufacturing", record, oee < 50 ? "high" : "medium", "Overall equipment effectiveness below 65%", `Calculated OEE is ${round(oee)}%.`, "oee"));
  if (quality !== null && quality < 97) alerts.push(alert("manufacturing", record, quality < 93 ? "high" : "medium", "First-pass quality below 97%", `Quality rate is ${round(quality)}%.`, "quality"));
  if (utilization !== null && utilization > 95) alerts.push(alert("manufacturing", record, "high", "Capacity utilisation above 95%", "Limited headroom for demand or maintenance windows.", "capacity"));
  return {
    metrics: [
      m("availabilityPct", "Availability", availability, "percent", "INDICATIVE", "runtime minutes ÷ planned minutes"),
      m("performancePct", "Performance", performance, "percent", "INDICATIVE", "(ideal cycle seconds × units) ÷ (runtime minutes × 60)"),
      m("qualityPct", "Quality rate", quality, "percent", "INDICATIVE", "good units ÷ total units"),
      m("oeePct", "Overall equipment effectiveness", oee, "percent", "INDICATIVE", "availability × performance × quality"),
      m("capacityUtilizationPct", "Capacity utilisation", utilization, "percent", "INDICATIVE", "units produced ÷ rated capacity"),
      m("downtimeMinutes", "Downtime minutes", downtime, "number", "VERIFIED", "reported"),
      m("scrapUnits", "Scrap / rework units", scrapUnits, "count", "VERIFIED", "units produced − good units"),
      m("scrapCost", "Scrap / rework cost", scrapCost, "currency", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [m("oeePct", "OEE run-rate", oee, "percent", "INDICATIVE", "availability × performance × quality")],
  };
}

function manufacturingMaintenance(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const downtime = num(f, "downtimeHours") ?? 0;
  const cost = num(f, "maintenanceCost") ?? 0;
  const age = num(f, "ageYears") ?? 0;
  const failures = num(f, "failureCount") ?? 0;
  const days = num(f, "daysSinceService") ?? 0;
  const criticality = num(f, "criticality") ?? 1;
  const priority = Math.min(100, criticality * 10 + Math.min(age, 25) + failures * 8 + Math.min(days / 3, 20) + Math.min(downtime / 2, 15));
  const alerts: EnterpriseAlert[] = [];
  if (downtime > 24) alerts.push(alert("manufacturing", record, "high", "Unplanned downtime exceeds 24 hours", `${round(downtime)} downtime hours recorded.`, "downtime"));
  if (failures >= 3) alerts.push(alert("manufacturing", record, "high", "Repeat failures in 90 days", `${round(failures)} failures recorded.`, "failures"));
  if (priority >= 70) alerts.push(alert("manufacturing", record, "medium", "Maintenance priority score elevated", `Composite maintenance priority is ${round(priority)}/100.`, "priority"));
  return {
    metrics: [
      m("maintenancePriority", "Maintenance priority score", priority, "number", "INDICATIVE", "criticality×10 + age + failures×8 + service recency + downtime", "Capped at 100; prioritisation heuristic, not a failure diagnosis."),
      m("downtimeHours", "Unplanned downtime", downtime, "hours" as EnterpriseMetric["unit"], "VERIFIED", "reported"),
      m("maintenanceCost", "Maintenance cost", cost, "currency", "VERIFIED", "reported"),
      m("failureCount", "Failures in 90 days", failures, "count", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function inventoryPosition(record: EnterpriseRecord, division: DivisionId): Evaluation {
  const f = record.fields;
  const onHand = num(f, "onHand") ?? 0;
  const reorder = num(f, "reorderPoint") ?? 0;
  const unitCost = num(f, "unitCost") ?? 0;
  const demand = num(f, "monthlyDemand") ?? 0;
  const coverDays = demand > 0 ? (onHand / demand) * 30 : null;
  const turnover = onHand > 0 ? (demand * 12) / onHand : null;
  const value = onHand * unitCost;
  const stockout = onHand <= reorder;
  const alerts: EnterpriseAlert[] = [];
  if (stockout) alerts.push(alert(division, record, onHand === 0 ? "critical" : "high", "Stock at or below reorder point", `On hand is ${round(onHand)} against reorder point ${round(reorder)}.`, "stock"));
  if (coverDays !== null && coverDays < 14) alerts.push(alert(division, record, "high", "Stock cover below 14 days", `Estimated cover is ${round(coverDays)} days at current demand.`, "cover"));
  return {
    metrics: [
      m("stockCoverDays", "Days of stock cover", coverDays, "days", "INDICATIVE", "on hand ÷ monthly demand × 30"),
      m("inventoryTurnover", "Implied annual turns", turnover, "ratio", "INDICATIVE", "monthly demand × 12 ÷ on hand"),
      m("inventoryValue", "Inventory value", value, "currency", "VERIFIED", "on hand × unit cost"),
      m("belowReorder", "Below reorder point", stockout ? 1 : 0, "count", "VERIFIED", "on hand ≤ reorder point"),
    ],
    alerts,
    forecasts: [m("stockCoverDays", "Stock cover forecast", coverDays, "days", "INDICATIVE", "on hand ÷ monthly demand × 30", "Assumes demand remains constant.")],
  };
}

function supplierTerms(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const otd = num(f, "otdPct") ?? 0;
  const ppm = num(f, "defectPpm") ?? 0;
  const lead = num(f, "leadTimeDays");
  const contracted = num(f, "contractedLeadDays");
  const spend = num(f, "spend");
  const quality = Math.max(0, 100 - ppm / 100);
  const leadAdherence = lead && contracted && lead > 0 ? Math.min(100, (contracted / lead) * 100) : 100;
  const score = otd * 0.5 + quality * 0.3 + leadAdherence * 0.2;
  const alerts: EnterpriseAlert[] = [];
  if (otd < 90) alerts.push(alert("logistics", record, "high", "Supplier on-time delivery below 90%", `On-time delivery is ${round(otd)}%.`, "otd"));
  if (ppm > 500) alerts.push(alert("logistics", record, "medium", "Supplier quality defects above 500 ppm", `${round(ppm)} defects per million recorded.`, "ppm"));
  return {
    metrics: [
      m("supplierScore", "Composite supplier score", score, "number", "INDICATIVE", "OTD×50% + quality×30% + lead adherence×20%"),
      m("onTimeDeliveryPct", "On-time delivery", otd, "percent", "VERIFIED", "reported"),
      m("qualityRatePct", "Quality performance", quality, "percent", "INDICATIVE", "100 − defects per million ÷ 100"),
      m("leadTimeVarianceDays", "Lead-time variance", lead !== null && contracted !== null ? lead - contracted : null, "days", "VERIFIED", "actual lead time − contracted lead time"),
      m("annualSpend", "Annual spend", spend, "currency", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function purchaseOrder(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const ordered = num(f, "orderedQty") ?? 0;
  const received = num(f, "receivedQty") ?? 0;
  const unit = num(f, "unitCost") ?? 0;
  const budget = num(f, "budgetAmount");
  const committed = num(f, "committedAmount") ?? ordered * unit;
  const expected = num(f, "expectedDays");
  const actual = num(f, "actualDays");
  const receipt = ordered > 0 ? (received / ordered) * 100 : null;
  const variance = budget !== null ? committed - budget : null;
  const alerts: EnterpriseAlert[] = [];
  if (variance !== null && budget && budget > 0 && variance > budget * 0.05) alerts.push(alert("logistics", record, "high", "Purchase commitment exceeds budget by >5%", `Committed amount exceeds budget by ${round(variance)}.`, "budget"));
  if (expected !== null && actual !== null && actual > expected + 7 && receipt !== null && receipt < 100) alerts.push(alert("logistics", record, "medium", "Open purchase order is overdue", `Elapsed days exceed expected lead time by ${round(actual - expected)}.`, "overdue"));
  return {
    metrics: [
      m("committedAmount", "Committed amount", committed, "currency", "VERIFIED", "committed amount or ordered quantity × unit cost"),
      m("orderReceiptPct", "Quantity received", receipt, "percent", "VERIFIED", "received quantity ÷ ordered quantity"),
      m("budgetVariance", "Variance to budget", variance, "currency", "VERIFIED", "committed amount − budget"),
      m("leadVarianceDays", "Elapsed vs expected lead", expected !== null && actual !== null ? actual - expected : null, "days", "VERIFIED", "actual elapsed days − expected lead time"),
    ],
    alerts,
    forecasts: [],
  };
}

function shipment(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const planned = num(f, "plannedDays") ?? 0;
  const actual = num(f, "actualDays") ?? 0;
  const freight = num(f, "freightCost") ?? 0;
  const budget = num(f, "budgetFreight");
  const cargo = num(f, "cargoValue") ?? 0;
  const probability = (num(f, "disruptionProbabilityPct") ?? 0) / 100;
  const delay = actual - planned;
  const delayPct = planned > 0 ? (delay / planned) * 100 : null;
  const freightVariance = budget !== null ? freight - budget : null;
  const valueAtRisk = cargo * probability;
  const alerts: EnterpriseAlert[] = [];
  if (delay > 0) alerts.push(alert("logistics", record, delay > 2 ? "high" : "medium", "Shipment is behind planned transit", `Transit is ${round(delay)} days above plan.`, "delay"));
  if (freightVariance !== null && budget && budget > 0 && freightVariance > budget * 0.1) alerts.push(alert("logistics", record, "medium", "Freight cost exceeds budget by >10%", `Freight is ${round(freightVariance)} above budget.`, "freight"));
  return {
    metrics: [
      m("transitDelayDays", "Transit delay", delay, "days", "VERIFIED", "actual transit days − planned transit days"),
      m("transitDelayPct", "Transit delay percentage", delayPct, "percent", "VERIFIED", "delay ÷ planned transit days"),
      m("freightVariance", "Freight variance", freightVariance, "currency", "VERIFIED", "freight cost − budget freight"),
      m("valueAtRisk", "Probability-weighted cargo exposure", valueAtRisk, "currency", "ASSUMED", "cargo value × disruption probability", "Requires an explicit disruption probability assumption."),
    ],
    alerts,
    forecasts: [m("valueAtRisk", "Disruption exposure", valueAtRisk, "currency", "ASSUMED", "cargo value × disruption probability", "Scenario estimate.")],
  };
}

function fleetUnit(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const capacity = num(f, "capacityUnits") ?? 0;
  const utilized = num(f, "utilizedUnits") ?? 0;
  const revenue = num(f, "revenue") ?? 0;
  const fuel = num(f, "fuelCost") ?? 0;
  const other = num(f, "otherCost") ?? 0;
  const utilization = capacity > 0 ? (utilized / capacity) * 100 : null;
  const cost = fuel + other;
  const margin = revenue - cost;
  const alerts: EnterpriseAlert[] = [];
  if (utilization !== null && utilization < 60) alerts.push(alert("logistics", record, "medium", "Fleet utilisation below 60%", `Utilisation is ${round(utilization)}%.`, "util"));
  if (margin < 0) alerts.push(alert("logistics", record, "high", "Fleet unit is loss-making", `Operating result is negative by ${round(Math.abs(margin))}.`, "margin"));
  return {
    metrics: [
      m("fleetUtilizationPct", "Fleet utilisation", utilization, "percent", "VERIFIED", "utilised capacity ÷ available capacity"),
      m("operatingCost", "Operating cost", cost, "currency", "VERIFIED", "fuel + other operating cost"),
      m("unitMargin", "Operating margin", margin, "currency", "VERIFIED", "revenue − operating cost"),
      m("costPerUtilizedUnit", "Cost per utilised unit", utilized > 0 ? cost / utilized : null, "currency", "VERIFIED", "operating cost ÷ utilised capacity"),
      m("revenuePerCapacity", "Revenue per available capacity", capacity > 0 ? revenue / capacity : null, "currency", "VERIFIED", "revenue ÷ available capacity"),
    ],
    alerts,
    forecasts: [],
  };
}

function energyConsumption(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const kwh = num(f, "kwh") ?? 0;
  const baseline = num(f, "baselineKwh");
  const price = num(f, "costPerKwh") ?? 0;
  const renewable = num(f, "renewableKwh") ?? 0;
  const factor = num(f, "emissionsFactorKgPerKwh");
  const cost = kwh * price;
  const variancePct = baseline && baseline > 0 ? ((kwh - baseline) / baseline) * 100 : null;
  const renewablePct = kwh > 0 ? (renewable / kwh) * 100 : null;
  const emissionsTonnes = factor !== null ? (kwh * factor) / 1000 : null;
  const alerts: EnterpriseAlert[] = [];
  if (variancePct !== null && variancePct > 10) alerts.push(alert("energy", record, variancePct > 20 ? "high" : "medium", "Consumption above baseline by over 10%", `Consumption is ${round(variancePct)}% above baseline.`, "consumption"));
  if (baseline && kwh < baseline * 0.8) alerts.push(alert("energy", record, "low", "Consumption materially below baseline", "Verify meter coverage and production comparability before claiming savings.", "low"));
  return {
    metrics: [
      m("energyCost", "Energy cost", cost, "currency", "VERIFIED", "consumption × cost per kWh"),
      m("consumptionVariancePct", "Consumption variance to baseline", variancePct, "percent", "VERIFIED", "(consumption − baseline) ÷ baseline"),
      m("renewableSharePct", "Renewable share", renewablePct, "percent", "VERIFIED", "renewable kWh ÷ total kWh"),
      m("scope2EmissionsTonnes", "Scope 2 emissions", emissionsTonnes, "number" as EnterpriseMetric["unit"], "INDICATIVE", "consumption × emissions factor ÷ 1,000", "Proxy only; authoritative reporting requires the applicable location/grid method and factor period."),
    ],
    alerts,
    forecasts: [],
  };
}

function energyAsset(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const capacity = num(f, "capacityMw") ?? 0;
  const available = num(f, "availableMw");
  const hours = num(f, "periodHours") ?? 0;
  const downtime = num(f, "downtimeHours") ?? 0;
  const maintenance = num(f, "maintenanceCost") ?? 0;
  const age = num(f, "ageYears") ?? 0;
  const failures = num(f, "failures") ?? 0;
  const generated = num(f, "generatedMwh");
  const availability = hours > 0 ? (1 - downtime / hours) * 100 : null;
  const capacityFactor = generated !== null && capacity > 0 && hours > 0 ? (generated / (capacity * hours)) * 100 : null;
  const availabilityRatio = available !== null && capacity > 0 ? (available / capacity) * 100 : null;
  const risk = Math.min(100, age * 1.5 + failures * 10 + (availability !== null ? Math.max(0, 100 - availability) * 2 : 0) + Math.min(maintenance / 10000, 10));
  const alerts: EnterpriseAlert[] = [];
  if (availability !== null && availability < 90) alerts.push(alert("energy", record, "high", "Asset availability below 90%", `Availability is ${round(availability)}%.`, "availability"));
  if (failures >= 3) alerts.push(alert("energy", record, "medium", "Repeat energy asset failures", `${round(failures)} failures recorded.`, "failures"));
  if (risk >= 60) alerts.push(alert("energy", record, "medium", "Asset condition risk elevated", `Composite condition risk is ${round(risk)}/100.`, "risk"));
  return {
    metrics: [
      m("assetAvailabilityPct", "Asset availability", availability, "percent", "VERIFIED", "(1 − downtime hours ÷ period hours) × 100"),
      m("capacityFactorPct", "Capacity factor", capacityFactor, "percent", "INDICATIVE", "generated MWh ÷ (rated MW × period hours)"),
      m("availableCapacityPct", "Available capacity ratio", availabilityRatio, "percent", "VERIFIED", "average available MW ÷ rated capacity MW"),
      m("maintenancePerMw", "Maintenance cost per MW", capacity > 0 ? maintenance / capacity : null, "currency", "VERIFIED", "maintenance cost ÷ rated MW"),
      m("assetRiskScore", "Asset condition risk", risk, "number", "INDICATIVE", "age×1.5 + failures×10 + availability shortfall×2 + maintenance intensity", "Condition heuristic; not an engineering remaining-life assessment."),
    ],
    alerts,
    forecasts: [],
  };
}

function energyOutage(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const minutes = num(f, "outageMinutes") ?? 0;
  const customers = num(f, "customersAffected") ?? 0;
  const shed = num(f, "loadShedMwh") ?? 0;
  const impact = num(f, "economicImpact") ?? 0;
  const customerMinutes = minutes * customers;
  const alerts: EnterpriseAlert[] = minutes >= 180 ? [alert("energy", record, minutes >= 360 ? "critical" : "high", "Sustained outage exceeds 3 hours", `Outage duration is ${round(minutes)} minutes.`, "duration")] : [];
  return {
    metrics: [
      m("customerMinutesInterrupted", "Customer-minutes interrupted", customerMinutes, "number", "VERIFIED", "outage minutes × customers affected"),
      m("outageMinutes", "Outage duration", minutes, "number", "VERIFIED", "reported"),
      m("loadShedMwh", "Energy not supplied / load shed", shed, "number", "VERIFIED", "reported"),
      m("economicImpact", "Estimated economic impact", impact, "currency", "INDICATIVE", "reported estimate"),
    ],
    alerts,
    forecasts: [],
  };
}

function energyProcurement(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const contracted = num(f, "contractedKwh") ?? 0;
  const consumed = num(f, "consumedKwh");
  const price = num(f, "pricePerKwh") ?? 0;
  const market = num(f, "marketPricePerKwh");
  const hedge = num(f, "hedgePct");
  const coverage = consumed && consumed > 0 ? (contracted / consumed) * 100 : null;
  const priceDelta = market !== null ? ((price - market) / market) * 100 : null;
  const annualValue = contracted * price;
  const alerts: EnterpriseAlert[] = [];
  if (coverage !== null && coverage < 80) alerts.push(alert("energy", record, "high", "Contracted coverage below 80%", `Contracts cover ${round(coverage)}% of reported consumption.`, "coverage"));
  if (priceDelta !== null && priceDelta > 10) alerts.push(alert("energy", record, "medium", "Contracted price above market by >10%", `Contracted price is ${round(priceDelta)}% above the reported market price.`, "price"));
  return {
    metrics: [
      m("contractCoveragePct", "Contract coverage", coverage, "percent", "VERIFIED", "contracted volume ÷ consumed volume"),
      m("priceVariancePct", "Price vs market", priceDelta, "percent", "VERIFIED", "(contract price − market price) ÷ market price"),
      m("contractedValue", "Contracted energy value", annualValue, "currency", "VERIFIED", "contracted volume × price"),
      m("hedgedSharePct", "Hedged share", hedge, "percent", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function irr(cashFlows: number[], guess = 0.1): number | null {
  if (!cashFlows.some((v) => v < 0) || !cashFlows.some((v) => v > 0)) return null;
  let low = -0.99;
  let high = 10;
  const npvAt = (rate: number) => cashFlows.reduce((sum, flow, index) => sum + flow / (1 + rate) ** index, 0);
  let lowValue = npvAt(low);
  let highValue = npvAt(high);
  if (lowValue * highValue > 0) return null;
  for (let i = 0; i < 100; i += 1) {
    const mid = (low + high) / 2;
    const value = npvAt(mid);
    if (Math.abs(value) < 0.0001) return mid * 100;
    if (value * lowValue > 0) { low = mid; lowValue = value; } else { high = mid; highValue = value; }
  }
  return ((low + high) / 2) * 100;
}

function capitalRequest(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const investment = num(f, "investmentAmount") ?? 0;
  const annual = num(f, "annualNetCashFlow") ?? 0;
  const life = Math.max(1, num(f, "expectedLifeYears") ?? 1);
  const rate = (num(f, "discountRatePct") ?? 0) / 100;
  const terminal = num(f, "terminalValue") ?? 0;
  const risk = (num(f, "strategicRiskPct") ?? 0) / 100;
  const npv = -investment + annual * ((1 - (1 + rate) ** -life) / (rate || 0.0000001)) + terminal / (1 + rate) ** life;
  const riskAdjustedNpv = npv - investment * risk;
  const flows = [-investment, ...Array.from({ length: Math.round(life) }, () => annual)];
  if (terminal !== 0) flows[flows.length - 1] += terminal;
  const irrValue = irr(flows);
  const roi = investment > 0 ? ((annual * life + terminal - investment) / investment) * 100 : null;
  const payback = annual > 0 ? investment / annual : null;
  const alerts: EnterpriseAlert[] = [];
  if (npv < 0) alerts.push(alert("enterprise", record, "high", "Capital request destroys value at hurdle rate", `NPV is ${round(npv)} at the stated discount rate.`, "npv"));
  if (irrValue !== null && irrValue < rate * 100) alerts.push(alert("enterprise", record, "high", "IRR below hurdle rate", `Calculated IRR is ${round(irrValue)}% against a ${round(rate * 100)}% hurdle.`, "irr"));
  if (payback !== null && payback > life) alerts.push(alert("enterprise", record, "medium", "Payback exceeds asset life", `Calculated payback is ${round(payback, 1)} years against a ${life}-year life.`, "payback"));
  return {
    metrics: [
      m("npv", "Net present value", npv, "currency", "INDICATIVE", "−investment + PV(annual net cash flow) + PV(terminal value)"),
      m("riskAdjustedNpv", "Risk-weighted NPV", riskAdjustedNpv, "currency", "ASSUMED", "NPV − investment × strategic risk weighting", "Strategic risk weighting is an explicit assumption, not a statistical loss distribution."),
      m("irrPct", "Internal rate of return", irrValue, "percent", "INDICATIVE", "rate where NPV = 0"),
      m("roiPct", "Total ROI", roi, "percent", "INDICATIVE", "(annual cash flow × life + terminal − investment) ÷ investment"),
      m("paybackYears", "Simple payback", payback, "number", "INDICATIVE", "investment ÷ annual net cash flow"),
    ],
    alerts,
    forecasts: [m("npv", "NPV at hurdle rate", npv, "currency", "INDICATIVE", "DCF")],
  };
}

function businessUnit(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const revenue = num(f, "revenue") ?? 0;
  const profit = num(f, "operatingProfit") ?? 0;
  const expenses = num(f, "expenses") ?? 0;
  const cash = num(f, "cashFlow");
  const prior = num(f, "priorRevenue");
  const capital = num(f, "capitalEmployed");
  const risk = num(f, "riskScore");
  const margin = revenue > 0 ? (profit / revenue) * 100 : null;
  const growth = prior && prior > 0 ? ((revenue - prior) / prior) * 100 : null;
  const roic = capital && capital > 0 ? (profit / capital) * 100 : null;
  const conversion = cash !== null && profit !== 0 ? cash / profit : null;
  const alerts: EnterpriseAlert[] = [];
  if (margin !== null && margin < 0) alerts.push(alert("enterprise", record, "high", "Business unit is loss-making", `Operating margin is ${round(margin)}%.`, "margin"));
  if (growth !== null && growth < 0) alerts.push(alert("enterprise", record, "medium", "Revenue declined against prior period", `Revenue is ${round(Math.abs(growth))}% below prior period.`, "growth"));
  if (risk !== null && risk >= 70) alerts.push(alert("enterprise", record, "high", "Business unit risk score elevated", `Reported risk score is ${round(risk)}/100.`, "risk"));
  return {
    metrics: [
      m("operatingMarginPct", "Operating margin", margin, "percent", "VERIFIED", "operating profit ÷ revenue"),
      m("revenuePct", "Revenue growth", growth, "percent", "VERIFIED", "(revenue − prior revenue) ÷ prior revenue"),
      m("roicPct", "Return on capital employed", roic, "percent", "INDICATIVE", "operating profit ÷ capital employed"),
      m("cashConversion", "Cash conversion", conversion, "ratio", "VERIFIED", "cash flow ÷ operating profit"),
      m("expenseRatioPct", "Expense ratio", revenue > 0 ? (expenses / revenue) * 100 : null, "percent", "VERIFIED", "expenses ÷ revenue"),
      m("riskScore", "Risk score", risk, "number", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

function strategicInitiative(record: EnterpriseRecord): Evaluation {
  const f = record.fields;
  const budget = num(f, "budget") ?? 0;
  const spent = num(f, "spent") ?? 0;
  const expected = num(f, "expectedBenefit") ?? 0;
  const captured = num(f, "benefitCaptured") ?? 0;
  const progress = num(f, "deliveryProgressPct");
  const confidence = num(f, "confidencePct");
  const alerts: EnterpriseAlert[] = [];
  if (budget > 0 && spent > budget) alerts.push(alert("enterprise", record, "high", "Initiative has exceeded budget", `Spend exceeds budget by ${round(spent - budget)}.`, "budget"));
  if (confidence !== null && confidence < 50) alerts.push(alert("enterprise", record, "medium", "Delivery confidence below 50%", `Reported confidence is ${round(confidence)}%.`, "confidence"));
  return {
    metrics: [
      m("budgetUtilisationPct", "Budget utilised", budget > 0 ? (spent / budget) * 100 : null, "percent", "VERIFIED", "spent ÷ budget"),
      m("benefitCapturePct", "Benefit capture", expected > 0 ? (captured / expected) * 100 : null, "percent", "VERIFIED", "benefit captured ÷ expected annual benefit"),
      m("benefitRoiPct", "Captured benefit to spend", spent > 0 ? (captured / spent) * 100 : null, "percent", "INDICATIVE", "benefit captured ÷ spend"),
      m("deliveryProgressPct", "Delivery progress", progress, "percent", "VERIFIED", "reported"),
      m("confidencePct", "Delivery confidence", confidence, "percent", "VERIFIED", "reported"),
    ],
    alerts,
    forecasts: [],
  };
}

export function evaluateRecord(record: EnterpriseRecord): Evaluation {
  switch (record.kind) {
    case "property_investment": return propertyInvestment(record);
    case "property_development": return propertyDevelopment(record);
    case "property_operations": return propertyOperations(record);
    case "property_marketing": return propertyMarketing(record);
    case "property_market_observation": return marketObservation(record);
    case "construction_project": return constructionProject(record);
    case "construction_procurement": return constructionProcurement(record);
    case "construction_risk": return constructionRisk(record);
    case "financial_period": return financePeriod(record);
    case "bank_reconciliation": return bankReconciliation(record);
    case "insurance_policy": return insurancePolicy(record);
    case "insurance_claim": return insuranceClaim(record);
    case "transaction_anomaly": return transactionAnomaly(record);
    case "production_run": return manufacturingProduction(record);
    case "maintenance_event": return manufacturingMaintenance(record);
    case "inventory_position": {
      if (record.division === "logistics") return inventoryPosition(record, "logistics");
      return inventoryPosition(record, "manufacturing");
    }
    case "supplier_terms": return supplierTerms(record);
    case "purchase_order": return purchaseOrder(record);
    case "shipment": return shipment(record);
    case "fleet_unit": return fleetUnit(record);
    case "energy_consumption": return energyConsumption(record);
    case "energy_asset": return energyAsset(record);
    case "energy_outage": return energyOutage(record);
    case "energy_procurement": return energyProcurement(record);
    case "capital_request": return capitalRequest(record);
    case "business_unit": return businessUnit(record);
    case "strategic_initiative": return strategicInitiative(record);
    default: return {
      metrics: [
        m("recordCount", "Records", 1, "count", "VERIFIED"),
        m("medianPrice", "Median price", num(record.fields, "medianPrice"), "currency", "VERIFIED", "reported market observation"),
        m("rentalYieldPct", "Rental yield", num(record.fields, "rentalYieldPct"), "percent", "VERIFIED", "reported market observation"),
        m("vacancyRatePct", "Vacancy rate", num(record.fields, "vacancyRatePct"), "percent", "VERIFIED", "reported market observation"),
        m("annualGrowthPct", "Annual growth", num(record.fields, "annualGrowthPct"), "percent", "VERIFIED", "reported market observation"),
      ],
      alerts: [],
      forecasts: [],
    };
  }
}

function marketObservation(record: EnterpriseRecord): Evaluation {
  return {
    metrics: [
      m("medianPrice", "Median sale price", num(record.fields, "medianPrice"), "currency", "VERIFIED", "reported market observation"),
      m("rentalYieldPct", "Gross rental yield", num(record.fields, "rentalYieldPct"), "percent", "VERIFIED", "reported market observation"),
      m("vacancyRatePct", "Market vacancy", num(record.fields, "vacancyRatePct"), "percent", "VERIFIED", "reported market observation"),
      m("annualGrowthPct", "Annual sale growth", num(record.fields, "annualGrowthPct"), "percent", "VERIFIED", "reported market observation"),
    ],
    alerts: [],
    forecasts: [],
  };
}

export function summarizeDivision(division: DivisionId, allRecords: EnterpriseRecord[]): DivisionSnapshot {
  const records = allRecords.filter((record) => record.division === division).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (records.length === 0) {
    return { division, metrics: [], alerts: [], forecasts: [], recordCount: 0 };
  }
  const evaluations = records.map((record) => ({ record, result: evaluateRecord(record) }));
  const alerts = evaluations.flatMap(({ result }) => result.alerts);
  const latestByKind = new Map<string, Evaluation>();
  for (const item of evaluations) {
    if (!latestByKind.has(item.record.kind)) latestByKind.set(item.record.kind, item.result);
  }
  const metricMap = new Map<string, EnterpriseMetric>();
  const forecastMap = new Map<string, EnterpriseMetric>();
  for (const result of Array.from(latestByKind.values()).reverse()) {
    for (const metric of result.metrics) metricMap.set(metric.key, metric);
    for (const forecast of result.forecasts) forecastMap.set(forecast.key, forecast);
  }
  const metrics: EnterpriseMetric[] = [
    m("records", "Records analysed", records.length, "count", "VERIFIED", "Count of records in this division"),
    ...Array.from(metricMap.values()),
  ];
  return {
    division,
    metrics,
    alerts,
    forecasts: Array.from(forecastMap.values()),
    recordCount: records.length,
  };
}

export function enterpriseCommandSnapshot(allRecords: EnterpriseRecord[]): DivisionSnapshot {
  const all = allRecords.map((record) => evaluateRecord(record));
  const alerts = all.flatMap((item) => item.alerts);
  const capital = allRecords.filter((record) => record.kind === "capital_request").map((record) => evaluateRecord(record).metrics.find((x) => x.key === "npv")?.value ?? 0);
  const capitalTotal = allRecords.filter((record) => record.kind === "capital_request").reduce((sum, record) => sum + (num(record.fields, "investmentAmount") ?? 0), 0);
  const revenue = allRecords.filter((record) => record.kind === "business_unit").reduce((sum, record) => sum + (num(record.fields, "revenue") ?? 0), 0);
  const profit = allRecords.filter((record) => record.kind === "business_unit").reduce((sum, record) => sum + (num(record.fields, "operatingProfit") ?? 0), 0);
  return {
    division: "command",
    recordCount: allRecords.length,
    metrics: [
      m("records", "Enterprise records", allRecords.length, "count", "VERIFIED", "All tenant records"),
      m("divisionsActive", "Divisions with data", new Set(allRecords.map((record) => record.division)).size, "count", "VERIFIED", "Distinct divisions"),
      m("alerts", "Active alerts", alerts.length, "count", "VERIFIED", "Deterministic alert rules across all records"),
      m("businessUnitRevenue", "Reported business-unit revenue", revenue, "currency", "VERIFIED", "Sum of business unit records"),
      m("businessUnitProfit", "Reported operating profit", profit, "currency", "VERIFIED", "Sum of business unit records"),
      m("capitalRequested", "Capital requested", capitalTotal, "currency", "VERIFIED", "Sum of capital request investments"),
      m("capitalNpv", "Summed capital NPV", capital.reduce((s, v) => s + v, 0), "currency", "INDICATIVE", "Sum of individual capital request NPVs"),
    ],
    alerts,
    forecasts: [],
  };
}

export function divisionLabel(division: DivisionId): string {
  switch (division) {
    case "command": return "Enterprise Command";
    case "property": return "Property & Real Estate";
    case "construction": return "Construction & Infrastructure";
    case "finance_insurance": return "Finance & Insurance";
    case "manufacturing": return "Manufacturing";
    case "logistics": return "Logistics & Supply Chain";
    case "energy": return "Energy & Utilities";
    case "enterprise": return "Enterprise Intelligence";
  }
}

export function currencyFor(orgCurrency: string): string {
  return orgCurrency || "NZD";
}

export const enterpriseNumeric = num;
export const enterpriseString = val;
