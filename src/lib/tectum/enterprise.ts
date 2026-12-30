/**
 * TECTUM — enterprise knowledge-domain taxonomy.
 *
 * This extends TECTUM beyond the property knowledge catalog without changing
 * the existing property pipeline. It is browser-safe: no credentials, network
 * calls or storage clients belong here.
 */
import type {
  DivisionId,
  EnterpriseKnowledge,
  EnterpriseKnowledgeVerification,
  EvidenceLevel,
} from "../enterprise/types";

export type EnterpriseKnowledgeDomain = {
  id: string;
  label: string;
  description: string;
  sourceGuidance: string;
  challengeQuestions: string[];
};

export const ENTERPRISE_EVIDENCE_POLICY = {
  note: "Stored evidence is not the same as independently verified truth. Coverage reports describe what this workspace currently holds, not whether a claim is correct.",
  rules: [
    "Prefer official regulators, registries, standards bodies, primary filings and audited statements over summaries.",
    "Record the source organisation or URL, source date where available, jurisdiction and retrieval date.",
    "Separate stored evidence, calculated metrics, assumptions and forecasts; never present an assumption as verified.",
    "Challenge missing sources, stale dates, contradictory records and unsupported precision before approval or capital allocation.",
    "State when a domain depends on live research, licensed data or professional advice that this workspace has not retrieved.",
  ],
  levels: ["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"] as EvidenceLevel[],
} as const;

const DOMAINS: Record<DivisionId, EnterpriseKnowledgeDomain[]> = {
  command: [
    {
      id: "portfolio_strategy",
      label: "Portfolio strategy",
      description: "Portfolio composition, strategic priorities and cross-division dependencies.",
      sourceGuidance: "Board papers, approved strategy, management reporting.",
      challengeQuestions: ["Which strategic claim lacks an approved source or date?"],
    },
    {
      id: "capital_allocation",
      label: "Capital allocation",
      description: "Capital requests, hurdle assumptions, funding capacity and return evidence.",
      sourceGuidance: "Investment memoranda, financing terms, approved budgets, audited statements.",
      challengeQuestions: ["What evidence supports the hurdle rate and funding capacity?"],
    },
    {
      id: "performance_measurement",
      label: "Performance measurement",
      description: "Actual versus estimated outcomes and confidence in reported improvement.",
      sourceGuidance: "Measured outcomes, reconciled accounts, operational telemetry.",
      challengeQuestions: ["Which reported benefit has not been measured against a baseline?"],
    },
    {
      id: "risk_governance",
      label: "Risk governance",
      description: "Enterprise risks, controls, delegations and approval evidence.",
      sourceGuidance: "Risk registers, audit findings, delegation policies, regulator guidance.",
      challengeQuestions: ["Which high-impact decision lacks documented approval evidence?"],
    },
  ],
  property: [
    {
      id: "ownership_title",
      label: "Ownership and title",
      description: "Registered ownership, interests, caveats, easements and title limitations.",
      sourceGuidance: "Official land registry searches and legal instruments.",
      challengeQuestions: ["Has the title search been obtained from the official registry and dated?"],
    },
    {
      id: "valuation_market",
      label: "Valuation and market",
      description: "Comparable sales, market conditions, rent evidence and valuation assumptions.",
      sourceGuidance: "Licensed valuations, official transaction records, tenancy schedules.",
      challengeQuestions: ["Are comparables recent, comparable and sourced rather than assumed?"],
    },
    {
      id: "planning_zoning",
      label: "Planning and zoning",
      description: "Zoning, consents, development controls and infrastructure constraints.",
      sourceGuidance: "Council plans, consent registers and official feasibility advice.",
      challengeQuestions: ["Is the claimed permitted use supported by the current planning instrument?"],
    },
    {
      id: "property_operations",
      label: "Property operations",
      description: "Rent roll, outgoings, vacancy, maintenance and operating performance.",
      sourceGuidance: "Leases, invoices, bank records and reconciled property accounts.",
      challengeQuestions: ["Which income or expense assumption is not supported by a lease or invoice?"],
    },
  ],
  construction: [
    {
      id: "programme_schedule",
      label: "Programme and schedule",
      description: "Critical path, milestone dates, productivity and delay evidence.",
      sourceGuidance: "Baseline programmes, progress records, site diaries.",
      challengeQuestions: ["Is the schedule evidence current and traceable to actual progress?"],
    },
    {
      id: "cost_estimating",
      label: "Cost estimating",
      description: "Budget build-up, quantities, allowances, escalation and contingency.",
      sourceGuidance: "Bills of quantities, current supplier quotes, approved variations.",
      challengeQuestions: ["Which cost line lacks a current quote or measured quantity?"],
    },
    {
      id: "procurement_contracts",
      label: "Procurement and contracts",
      description: "Contract terms, supplier commitments, retentions and payment obligations.",
      sourceGuidance: "Executed contracts, purchase orders, legal summaries.",
      challengeQuestions: ["Are payment, variation and retention terms verified against executed contracts?"],
    },
    {
      id: "site_safety_quality",
      label: "Site safety and quality",
      description: "Safety controls, inspections, defects and handover assurance.",
      sourceGuidance: "Inspection reports, incident records, quality certificates.",
      challengeQuestions: ["Which safety or quality sign-off has not been evidenced?"],
    },
  ],
  finance_insurance: [
    {
      id: "financial_reporting",
      label: "Financial reporting",
      description: "Statements, recognition policies, reconciliations and disclosure evidence.",
      sourceGuidance: "Audited statements, general ledger, accounting standards and filings.",
      challengeQuestions: ["Which balance or policy is unsupported by reconciled records?"],
    },
    {
      id: "cashflow_liquidity",
      label: "Cash flow and liquidity",
      description: "Cash conversion, facilities, covenants and forecast assumptions.",
      sourceGuidance: "Bank statements, loan agreements, approved cash forecasts.",
      challengeQuestions: ["Is the facility headroom based on current statements and covenant terms?"],
    },
    {
      id: "insurance_cover",
      label: "Insurance cover",
      description: "Policy limits, exclusions, excesses, insured values and renewals.",
      sourceGuidance: "Policy schedules, certificates, broker advice.",
      challengeQuestions: ["Do insured values and exclusions match the current policy wording?"],
    },
    {
      id: "claims_controls",
      label: "Claims and financial controls",
      description: "Claims eligibility, loss evidence, fraud controls and anomaly review.",
      sourceGuidance: "Claim files, policies, independent reports and control testing.",
      challengeQuestions: ["What evidence supports the claim amount and eligibility?"],
    },
  ],
  manufacturing: [
    {
      id: "production_capacity",
      label: "Production and capacity",
      description: "Output, cycle time, yield, capacity and bottleneck evidence.",
      sourceGuidance: "MES or production logs, time studies, maintenance records.",
      challengeQuestions: ["Is capacity evidence measured rather than nameplate or assumed?"],
    },
    {
      id: "maintenance_reliability",
      label: "Maintenance and reliability",
      description: "Downtime, failure modes, maintenance plans and asset condition.",
      sourceGuidance: "CMMS history, work orders, vibration and inspection reports.",
      challengeQuestions: ["Which downtime or reliability estimate lacks maintenance records?"],
    },
    {
      id: "quality_assurance",
      label: "Quality assurance",
      description: "Defects, rework, scrap, test results and corrective actions.",
      sourceGuidance: "QC logs, certificates, audit findings and non-conformance records.",
      challengeQuestions: ["Are quality rates derived from inspected lots rather than estimates?"],
    },
    {
      id: "inventory_supply",
      label: "Inventory and supply",
      description: "Raw materials, lead times, supplier exposure and obsolescence.",
      sourceGuidance: "Inventory system data, supplier confirmations and receipts.",
      challengeQuestions: ["Which critical material lacks verified lead-time and stock evidence?"],
    },
  ],
  logistics: [
    {
      id: "demand_capacity",
      label: "Demand and capacity",
      description: "Demand forecast, peak capacity, service levels and throughput.",
      sourceGuidance: "Order history, S&OP plans, warehouse throughput records.",
      challengeQuestions: ["Is peak demand supported by historical data rather than optimistic growth?"],
    },
    {
      id: "supplier_performance",
      label: "Supplier performance",
      description: "On-time delivery, quality, concentration and contractual resilience.",
      sourceGuidance: "Purchase orders, delivery records, scorecards and contracts.",
      challengeQuestions: ["Which supplier assumption lacks delivery or contract evidence?"],
    },
    {
      id: "freight_customs",
      label: "Freight and customs",
      description: "Rates, transit times, tariffs, duties and compliance requirements.",
      sourceGuidance: "Freight quotes, customs rulings, bills of lading.",
      challengeQuestions: ["Are freight rates and customs obligations current and documented?"],
    },
    {
      id: "warehouse_inventory",
      label: "Warehouse and inventory",
      description: "Stock accuracy, utilisation, holding cost and shrinkage.",
      sourceGuidance: "Cycle counts, WMS reports, lease and cost records.",
      challengeQuestions: ["Is inventory accuracy based on recent cycle counts?"],
    },
    {
      id: "fleet_compliance",
      label: "Fleet and compliance",
      description: "Vehicle availability, maintenance, driver compliance and safety.",
      sourceGuidance: "Fleet telemetry, maintenance records, licence and inspection logs.",
      challengeQuestions: ["Which compliance or availability claim lacks a current record?"],
    },
  ],
  energy: [
    {
      id: "generation_supply",
      label: "Generation and supply",
      description: "Generation, contracted supply, load profiles and reliability.",
      sourceGuidance: "Meter data, dispatch records, power purchase agreements.",
      challengeQuestions: ["Is generation or supply evidence based on metered data?"],
    },
    {
      id: "network_outage",
      label: "Network and outage",
      description: "Outages, resilience, grid constraints and restoration performance.",
      sourceGuidance: "Outage logs, network operator notices, reliability reports.",
      challengeQuestions: ["Which outage impact lacks recorded duration and cause?"],
    },
    {
      id: "consumption_efficiency",
      label: "Consumption and efficiency",
      description: "Energy intensity, demand, efficiency measures and savings evidence.",
      sourceGuidance: "Interval meters, energy audits, verified measurement and verification reports.",
      challengeQuestions: ["Are claimed savings normalised and measured against a verified baseline?"],
    },
    {
      id: "tariff_procurement",
      label: "Tariff and procurement",
      description: "Tariffs, hedges, charges, contract terms and procurement exposure.",
      sourceGuidance: "Retail contracts, tariff schedules, market price evidence.",
      challengeQuestions: ["Is the tariff assumption drawn from the current contract schedule?"],
    },
    {
      id: "emissions_compliance",
      label: "Emissions and compliance",
      description: "Emissions factors, reporting boundaries, obligations and disclosures.",
      sourceGuidance: "Official emissions factors, regulatory guidance, verified disclosures.",
      challengeQuestions: ["Are emissions factors, boundaries and reporting obligations current?"],
    },
  ],
  enterprise: [
    {
      id: "portfolio_strategy",
      label: "Portfolio strategy",
      description: "Portfolio composition, strategic priorities and cross-division dependencies.",
      sourceGuidance: "Board papers, approved strategy, management reporting.",
      challengeQuestions: ["Which strategic claim lacks an approved source or date?"],
    },
    {
      id: "capital_allocation",
      label: "Capital allocation",
      description: "Capital requests, hurdle assumptions, funding capacity and return evidence.",
      sourceGuidance: "Investment memoranda, financing terms, approved budgets, audited statements.",
      challengeQuestions: ["What evidence supports the hurdle rate and funding capacity?"],
    },
    {
      id: "performance_measurement",
      label: "Performance measurement",
      description: "Actual versus estimated outcomes and confidence in reported improvement.",
      sourceGuidance: "Measured outcomes, reconciled accounts, operational telemetry.",
      challengeQuestions: ["Which reported benefit has not been measured against a baseline?"],
    },
    {
      id: "risk_governance",
      label: "Risk governance",
      description: "Enterprise risks, controls, delegations and approval evidence.",
      sourceGuidance: "Risk registers, audit findings, delegation policies, regulator guidance.",
      challengeQuestions: ["Which high-impact decision lacks documented approval evidence?"],
    },
  ],
};

export function enterpriseKnowledgeDomains(division: DivisionId): EnterpriseKnowledgeDomain[] {
  return division === "command" ? DOMAINS.enterprise : DOMAINS[division];
}

export function enterpriseDomainDefinition(
  division: DivisionId,
  domainId: string,
): EnterpriseKnowledgeDomain | undefined {
  return enterpriseKnowledgeDomains(division).find((domain) => domain.id === domainId);
}

export function verifyEnterpriseKnowledge(
  division: DivisionId,
  entries: EnterpriseKnowledge[],
): EnterpriseKnowledgeVerification {
  const domains = enterpriseKnowledgeDomains(division);
  const levels: Record<EvidenceLevel, number> = {
    VERIFIED: 0,
    CORROBORATED: 0,
    INDICATIVE: 0,
    ASSUMED: 0,
    UNKNOWN: 0,
  };
  for (const entry of entries) levels[entry.level] += 1;

  let coveredDomains = 0;
  let missingSourceCount = 0;
  const gaps: EnterpriseKnowledgeVerification["gaps"] = [];
  const challengeQuestions: string[] = [];

  for (const entry of entries) {
    if (!entry.source || !entry.source.trim()) missingSourceCount += 1;
  }

  for (const domain of domains) {
    const matching = entries.filter((entry) => entry.domain === domain.id);
    const sourced = matching.filter((entry) => Boolean(entry.source && entry.source.trim()));
    const strong = matching.filter(
      (entry) => entry.level === "VERIFIED" || entry.level === "CORROBORATED",
    );

    if (sourced.length === 0) {
      gaps.push({
        domain: domain.id,
        label: domain.label,
        reason: matching.length > 0 ? "Entries exist but no source was recorded." : "No stored evidence in this domain.",
      });
      challengeQuestions.push(...domain.challengeQuestions);
      continue;
    }

    coveredDomains += 1;
    if (strong.length === 0) {
      gaps.push({
        domain: domain.id,
        label: domain.label,
        reason: "Only indicative, assumed or unknown evidence is stored; no verified or corroborated source is present.",
      });
      challengeQuestions.push(...domain.challengeQuestions);
    }
  }

  const coverageStatus =
    coveredDomains === 0
      ? "NONE"
      : coveredDomains === domains.length && missingSourceCount === 0
        ? "COVERED"
        : "PARTIAL";

  return {
    division,
    domains,
    totalDomains: domains.length,
    coveredDomains,
    coverageStatus,
    levels,
    missingSourceCount,
    gaps,
    challengeQuestions: Array.from(new Set(challengeQuestions)).slice(0, 8),
    policy: ENTERPRISE_EVIDENCE_POLICY,
    retrievedAt: new Date().toISOString(),
  };
}
