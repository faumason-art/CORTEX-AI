import type { DivisionId } from "./types";

export type EnterpriseField = {
  key: string;
  label: string;
  type: "number" | "text";
  unit?: string;
  placeholder?: string;
  required?: boolean;
};

export type EnterpriseKind = {
  id: string;
  label: string;
  description: string;
  defaultStatus: string;
  fields: EnterpriseField[];
};

export type DivisionDefinition = {
  id: DivisionId;
  label: string;
  shortLabel: string;
  eyebrow: string;
  description: string;
  modules: string[];
  kinds: EnterpriseKind[];
};

const n = (key: string, label: string, unit?: string, required = false, placeholder = "0"): EnterpriseField => ({
  key, label, type: "number", unit, required, placeholder,
});
const t = (key: string, label: string, placeholder = "", required = false): EnterpriseField => ({
  key, label, type: "text", placeholder, required,
});

export const DIVISION_DEFINITIONS: DivisionDefinition[] = [
  {
    id: "property",
    label: "Property & Real Estate",
    shortLabel: "Property",
    eyebrow: "Division 01",
    description: "Investment underwriting, development feasibility, market observation, portfolio operations and marketing performance.",
    modules: ["Investment underwriting", "Development feasibility", "Market observation", "Property operations", "Marketing intelligence"],
    kinds: [
      {
        id: "property_investment", label: "Investment property", defaultStatus: "REVIEW",
        description: "Underwrite an acquisition using the purchase price, rent roll, loan structure and operating assumptions.",
        fields: [
          n("purchasePrice", "Purchase price", "currency", true), n("refurbishment", "Refurbishment / capex", "currency"),
          n("annualRent", "Annual gross rent", "currency", true), n("operatingExpenses", "Annual operating expenses", "currency", true),
          n("vacancyRatePct", "Vacancy allowance", "%"), n("loanAmount", "Loan amount", "currency"),
          n("interestRatePct", "Interest rate", "%"), n("loanTermYears", "Loan term", "years"),
          n("expectedGrowthPct", "Expected annual capital growth", "%"),
        ],
      },
      {
        id: "property_development", label: "Development project", defaultStatus: "FEASIBILITY",
        description: "Test development feasibility from land, construction, professional and finance costs through to revenue and margin.",
        fields: [
          n("landCost", "Land cost", "currency", true), n("constructionCost", "Construction cost", "currency", true),
          n("professionalFees", "Professional fees", "currency"), n("financeCost", "Finance cost", "currency"),
          n("contingencyPct", "Contingency", "%"), n("grossRevenue", "Gross sales revenue", "currency", true),
          n("units", "Units", "count"), n("floorAreaSqm", "Floor area", "sqm"),
        ],
      },
      {
        id: "market_observation", label: "Market observation", defaultStatus: "RECORDED",
        description: "Capture dated property market evidence, comparables and yield observations.",
        fields: [
          n("medianPrice", "Median sale price", "currency"), n("rentalYieldPct", "Gross rental yield", "%"),
          n("vacancyRatePct", "Market vacancy", "%"), n("annualGrowthPct", "Annual sale growth", "%"),
          t("location", "Location"), t("period", "Period e.g. 2026 Q3"), t("source", "Source"),
        ],
      },
      {
        id: "property_operations", label: "Property operations", defaultStatus: "ACTIVE",
        description: "Track rent collection, arrears and operating costs for a property or portfolio.",
        fields: [
          n("scheduledRent", "Scheduled annual rent", "currency", true), n("collectedRent", "Collected rent", "currency", true),
          n("arrears", "Arrears balance", "currency"), n("maintenanceCost", "Maintenance cost", "currency"),
          n("serviceCost", "Other operating cost", "currency"), n("occupancyPct", "Occupancy", "%"),
        ],
      },
      {
        id: "property_marketing", label: "Marketing campaign", defaultStatus: "ACTIVE",
        description: "Evaluate property marketing reach, enquiry conversion and pricing achieved.",
        fields: [
          n("listingViews", "Listing views", "count"), n("enquiries", "Enquiries", "count"),
          n("viewings", "Viewings", "count"), n("offers", "Offers", "count"),
          n("askingPrice", "Asking price", "currency"), n("acceptedPrice", "Accepted price", "currency"),
          n("marketingSpend", "Marketing spend", "currency"),
        ],
      },
    ],
  },
  {
    id: "construction",
    label: "Construction & Infrastructure",
    shortLabel: "Construction",
    eyebrow: "Division 02",
    description: "Project controls, earned-value forecasts, procurement exposure, schedule performance, risk and early warnings.",
    modules: ["Project controls", "Cost forecasting", "Schedule performance", "Procurement", "Risk register"],
    kinds: [
      {
        id: "construction_project", label: "Project control position", defaultStatus: "ACTIVE",
        description: "Calculate earned value, forecast final cost, margin and schedule variance for a project.",
        fields: [
          n("contractValue", "Contract value", "currency", true), n("budgetCost", "Approved budget cost", "currency", true),
          n("actualCost", "Actual cost to date", "currency", true), n("plannedProgressPct", "Planned progress", "%", true),
          n("actualProgressPct", "Earned progress", "%", true), n("variationAmount", "Approved variations", "currency"),
          n("retentionPct", "Retention", "%"), n("elapsedDays", "Elapsed days", "days"), n("approvedDays", "Approved duration", "days"),
        ],
      },
      {
        id: "construction_procurement", label: "Procurement commitment", defaultStatus: "AWARDED",
        description: "Compare awarded value to budget and monitor delivery timelines.",
        fields: [
          n("budgetAmount", "Budget amount", "currency", true), n("awardedAmount", "Awarded amount", "currency", true),
          n("leadTimeDays", "Quoted lead time", "days"), n("promisedDays", "Contracted delivery", "days"),
          n("actualDeliveryDays", "Actual delivery days", "days"),
        ],
      },
      {
        id: "construction_risk", label: "Project risk", defaultStatus: "OPEN",
        description: "Quantify probability and cost impact to rank project risk exposure.",
        fields: [
          n("probabilityPct", "Probability", "%", true), n("impactAmount", "Maximum cost impact", "currency", true),
          n("mitigationCost", "Mitigation cost", "currency"), t("owner", "Risk owner"),
        ],
      },
    ],
  },
  {
    id: "finance_insurance",
    label: "Finance & Insurance",
    shortLabel: "Finance & Insurance",
    eyebrow: "Division 03",
    description: "Financial dashboards, cash flow, ratio analysis, reconciliation, insurance cover, claims and transaction anomalies.",
    modules: ["Financial analysis", "Cash flow", "Reconciliation", "Insurance portfolio", "Claims intelligence"],
    kinds: [
      {
        id: "financial_period", label: "Financial period", defaultStatus: "REPORTED",
        description: "Analyse profitability, liquidity, leverage and cash movement from period figures.",
        fields: [
          n("revenue", "Revenue", "currency", true), n("expenses", "Operating expenses", "currency", true),
          n("currentAssets", "Current assets", "currency"), n("inventory", "Inventory", "currency"),
          n("currentLiabilities", "Current liabilities", "currency"), n("receivables", "Receivables", "currency"),
          n("payables", "Payables", "currency"), n("debt", "Total debt", "currency"),
          n("equity", "Total equity", "currency"), n("cash", "Cash balance", "currency"),
          n("operatingCashFlow", "Operating cash flow", "currency"), n("investingCashFlow", "Investing cash flow", "currency"),
          n("financingCashFlow", "Financing cash flow", "currency"), t("period", "Reporting period"),
        ],
      },
      {
        id: "bank_reconciliation", label: "Bank reconciliation", defaultStatus: "OPEN",
        description: "Reconcile bank balance to ledger through outstanding deposits and payments.",
        fields: [
          n("bankBalance", "Bank statement balance", "currency", true), n("ledgerBalance", "Ledger balance", "currency", true),
          n("outstandingDeposits", "Outstanding deposits", "currency"), n("outstandingPayments", "Outstanding payments", "currency"),
        ],
      },
      {
        id: "insurance_policy", label: "Insurance policy", defaultStatus: "ACTIVE",
        description: "Measure premium, limit, retention and claims experience for an insured risk.",
        fields: [
          n("premium", "Annual premium", "currency", true), n("annualLimit", "Annual coverage limit", "currency", true),
          n("deductible", "Deductible", "currency"), n("claimsCount", "Claims in period", "count"),
          n("paidClaims", "Paid claims", "currency"), n("reservedClaims", "Reserved claims", "currency"),
          n("insuredValue", "Insured value", "currency"), t("insurer", "Insurer"), t("coverType", "Cover type"),
        ],
      },
      {
        id: "insurance_claim", label: "Insurance claim", defaultStatus: "OPEN",
        description: "Track claim position, settlement ratio, reserve adequacy and age.",
        fields: [
          n("claimedAmount", "Amount claimed", "currency", true), n("estimatedLoss", "Assessed loss", "currency"),
          n("settledAmount", "Settled amount", "currency"), n("reserveAmount", "Current reserve", "currency"),
          n("policyLimit", "Policy limit", "currency"), n("daysOpen", "Days open", "days"), t("claimNumber", "Claim number"),
        ],
      },
      {
        id: "transaction_anomaly", label: "Transaction anomaly", defaultStatus: "UNDER REVIEW",
        description: "Flag a transaction where actual value differs materially from an expected value.",
        fields: [
          n("transactionAmount", "Transaction amount", "currency", true), n("expectedAmount", "Expected amount", "currency", true),
          t("counterparty", "Counterparty"), t("finding", "Observed issue"),
        ],
      },
    ],
  },
  {
    id: "manufacturing",
    label: "Manufacturing",
    shortLabel: "Manufacturing",
    eyebrow: "Division 04",
    description: "Production output, capacity, OEE, downtime, maintenance, quality, inventory, suppliers and rolling forecasts.",
    modules: ["Production intelligence", "OEE & capacity", "Maintenance", "Quality", "Inventory forecasting"],
    kinds: [
      {
        id: "production_run", label: "Production run / period", defaultStatus: "REPORTED",
        description: "Calculate OEE, capacity utilisation, scrap and production performance.",
        fields: [
          n("plannedMinutes", "Planned production minutes", "minutes", true), n("runTimeMinutes", "Runtime minutes", "minutes", true),
          n("idealCycleSeconds", "Ideal cycle time per unit", "seconds"), n("unitsProduced", "Total units produced", "count", true),
          n("goodUnits", "Good units", "count", true), n("capacityUnits", "Rated capacity units", "count"),
          n("downtimeMinutes", "Downtime minutes", "minutes"), n("scrapCost", "Scrap / rework cost", "currency"),
        ],
      },
      {
        id: "maintenance_event", label: "Maintenance / asset", defaultStatus: "OPEN",
        description: "Prioritise maintenance exposure using criticality, failures, downtime and cost.",
        fields: [
          n("downtimeHours", "Unplanned downtime", "hours", true), n("maintenanceCost", "Maintenance cost", "currency"),
          n("ageYears", "Asset age", "years"), n("failureCount", "Failures in 90 days", "count"),
          n("daysSinceService", "Days since service", "days"), n("criticality", "Criticality 1-5", "score"),
        ],
      },
      {
        id: "inventory_position", label: "Inventory position", defaultStatus: "ACTIVE",
        description: "Assess stock cover, reorder exposure and working-capital lock-up.",
        fields: [
          n("onHand", "On hand", "units", true), n("reorderPoint", "Reorder point", "units"),
          n("unitCost", "Unit cost", "currency"), n("monthlyDemand", "Monthly demand", "units", true),
        ],
      },
    ],
  },
  {
    id: "logistics",
    label: "Logistics & Supply Chain",
    shortLabel: "Logistics",
    eyebrow: "Division 05",
    description: "Supplier performance, purchase orders, inventory, shipments, fleet utilisation, lead times and disruption scenarios.",
    modules: ["Supplier performance", "Purchase orders", "Shipment tracking", "Fleet operations", "Disruption scenarios"],
    kinds: [
      {
        id: "supplier_terms", label: "Supplier evaluation", defaultStatus: "REVIEWED",
        description: "Score supplier delivery reliability, quality performance and lead-time drift.",
        fields: [
          n("otdPct", "On-time delivery", "%", true), n("defectPpm", "Defects per million", "ppm"),
          n("leadTimeDays", "Actual average lead time", "days"), n("contractedLeadDays", "Contracted lead time", "days"),
          n("unitCost", "Unit cost", "currency"), n("spend", "Annual spend", "currency"),
        ],
      },
      {
        id: "purchase_order", label: "Purchase order", defaultStatus: "OPEN",
        description: "Monitor ordered, received and committed exposure against budget.",
        fields: [
          n("orderedQty", "Quantity ordered", "units", true), n("receivedQty", "Quantity received", "units"),
          n("unitCost", "Unit cost", "currency", true), n("budgetAmount", "Budget amount", "currency"),
          n("committedAmount", "Committed amount", "currency"), n("expectedDays", "Expected lead time", "days"),
          n("actualDays", "Actual elapsed days", "days"), t("supplier", "Supplier"),
        ],
      },
      {
        id: "shipment", label: "Shipment", defaultStatus: "IN TRANSIT",
        description: "Track transit variability, freight cost and value at risk in a shipment.",
        fields: [
          n("plannedDays", "Planned transit days", "days", true), n("actualDays", "Actual transit days", "days"),
          n("freightCost", "Freight cost", "currency"), n("budgetFreight", "Budget freight", "currency"),
          n("cargoValue", "Cargo value", "currency"), n("disruptionProbabilityPct", "Disruption probability", "%"),
          t("origin", "Origin"), t("destination", "Destination"), t("supplier", "Supplier"),
        ],
      },
      {
        id: "fleet_unit", label: "Fleet / carrier", defaultStatus: "ACTIVE",
        description: "Evaluate fleet utilisation, operating cost and revenue yield.",
        fields: [
          n("capacityUnits", "Available capacity", "units", true), n("utilizedUnits", "Utilised capacity", "units", true),
          n("revenue", "Revenue", "currency"), n("fuelCost", "Fuel cost", "currency"),
          n("otherCost", "Other operating cost", "currency"), n("trips", "Trips", "count"),
        ],
      },
    ],
  },
  {
    id: "energy",
    label: "Energy & Utilities",
    shortLabel: "Energy",
    eyebrow: "Division 06",
    description: "Consumption, cost, asset availability, maintenance, outages, procurement, renewable share and emissions.",
    modules: ["Energy consumption", "Asset availability", "Outage analysis", "Energy procurement", "Emissions"],
    kinds: [
      {
        id: "energy_consumption", label: "Energy consumption period", defaultStatus: "REPORTED",
        description: "Analyse consumption variance, cost, renewable share and scope-2 emissions.",
        fields: [
          n("kwh", "Consumption", "kWh", true), n("baselineKwh", "Baseline consumption", "kWh"),
          n("costPerKwh", "Average cost", "currency/kWh", true), n("renewableKwh", "Renewable energy", "kWh"),
          n("emissionsFactorKgPerKwh", "Grid emissions factor", "kgCO2e/kWh"),
          t("site", "Site"), t("period", "Period"),
        ],
      },
      {
        id: "energy_asset", label: "Energy asset", defaultStatus: "ACTIVE",
        description: "Calculate availability, utilisation, capacity factor and maintenance risk.",
        fields: [
          n("capacityMw", "Rated capacity", "MW", true), n("availableMw", "Average available capacity", "MW"),
          n("operatingHours", "Operating hours", "hours"), n("periodHours", "Period hours", "hours", true),
          n("downtimeHours", "Downtime hours", "hours"), n("maintenanceCost", "Maintenance cost", "currency"),
          n("ageYears", "Asset age", "years"), n("failures", "Failures", "count"),
          n("generatedMwh", "Energy generated", "MWh"),
        ],
      },
      {
        id: "energy_outage", label: "Outage / interruption", defaultStatus: "LOGGED",
        description: "Record outage duration, affected customers and energy not supplied.",
        fields: [
          n("outageMinutes", "Outage minutes", "minutes", true), n("customersAffected", "Customers affected", "count", true),
          n("loadShedMwh", "Load shedding", "MWh"), n("economicImpact", "Estimated economic impact", "currency"),
          t("cause", "Cause"),
        ],
      },
      {
        id: "energy_procurement", label: "Energy supply contract", defaultStatus: "ACTIVE",
        description: "Assess contracted coverage, hedge ratio and contracted cost.",
        fields: [
          n("contractedKwh", "Contracted volume", "kWh", true), n("consumedKwh", "Consumed volume", "kWh"),
          n("pricePerKwh", "Contracted price", "currency/kWh", true), n("marketPricePerKwh", "Current market price", "currency/kWh"),
          n("hedgePct", "Hedged share", "%"),
        ],
      },
    ],
  },
  {
    id: "enterprise",
    label: "Enterprise Intelligence",
    shortLabel: "Enterprise",
    eyebrow: "Division 07",
    description: "Strategy, capital allocation, business-unit performance and cross-division decisions.",
    modules: ["Capital allocation", "Business performance", "Strategy tracking", "Decision support"],
    kinds: [
      {
        id: "capital_request", label: "Capital allocation request", defaultStatus: "REVIEW",
        description: "Compare ROI, payback, net present value and IRR on a proposed investment.",
        fields: [
          n("investmentAmount", "Initial investment", "currency", true), n("annualNetCashFlow", "Annual net cash flow", "currency", true),
          n("expectedLifeYears", "Expected life", "years", true), n("discountRatePct", "Discount / hurdle rate", "%", true),
          n("terminalValue", "Terminal value", "currency"), n("strategicRiskPct", "Strategic risk weighting", "%"),
          t("sponsor", "Sponsor"),
        ],
      },
      {
        id: "business_unit", label: "Business unit result", defaultStatus: "REPORTED",
        description: "Measure unit profitability, cash conversion, growth and risk position.",
        fields: [
          n("revenue", "Revenue", "currency", true), n("operatingProfit", "Operating profit", "currency", true),
          n("expenses", "Operating expenses", "currency"), n("cashFlow", "Cash flow", "currency"),
          n("priorRevenue", "Prior period revenue", "currency"), n("capitalEmployed", "Capital employed", "currency"),
          n("riskScore", "Risk score 0-100", "score"),
        ],
      },
      {
        id: "strategic_initiative", label: "Strategic initiative", defaultStatus: "ACTIVE",
        description: "Track objective delivery, benefits, budget and confidence.",
        fields: [
          n("budget", "Budget", "currency"), n("spent", "Spent to date", "currency"),
          n("expectedBenefit", "Expected annual benefit", "currency"), n("benefitCaptured", "Benefit captured", "currency"),
          n("deliveryProgressPct", "Delivery progress", "%"), n("confidencePct", "Confidence", "%"),
          t("owner", "Owner"),
        ],
      },
    ],
  },
];

export function divisionDefinition(id: DivisionId): DivisionDefinition {
  return DIVISION_DEFINITIONS.find((item) => item.id === id) ?? DIVISION_DEFINITIONS[0];
}

export function kindDefinition(division: DivisionId, kind: string): EnterpriseKind | undefined {
  return divisionDefinition(division).kinds.find((item) => item.id === kind);
}

export function isDivisionId(value: string): value is DivisionId {
  return DIVISION_DEFINITIONS.some((item) => item.id === value);
}
