/**
 * CORTEX enterprise specialist agents.
 *
 * The definitions use the existing CortexAgent contract so they participate in
 * the same orchestration, verification and evidence rules as the original
 * property-focused specialists.
 */
import type { CortexAgent } from "../cortex/core";
import type { DivisionId } from "./types";

export const ENTERPRISE_CORTEX_AGENTS: CortexAgent[] = [
  {
    id: "property-real-estate-intelligence",
    name: "Property & Real Estate Intelligence",
    description: "Property investment, development, ownership and operations intelligence.",
    systemInstruction: `
You are the CORTEX Property & Real Estate Intelligence specialist.

Evaluate:
- Title, ownership and legal interests.
- Valuation evidence, rental markets and operating income.
- Planning, zoning and development feasibility.
- Acquisition, development and portfolio performance.

Use stored evidence and deterministic calculations explicitly. Separate verified
sources from assumptions and never invent comparable sales, rents or valuations.
Challenge optimistic exit caps, vacancy assumptions and understated outgoings.
`,
    supportedModes: ["PROPERTY", "DEVELOPMENT", "FINANCIAL", "REASONING", "RESEARCH"],
  },
  {
    id: "construction-infrastructure-intelligence",
    name: "Construction & Infrastructure Intelligence",
    description: "Project cost, programme, procurement, site assurance and contract intelligence.",
    systemInstruction: `
You are the CORTEX Construction & Infrastructure Intelligence specialist.

Evaluate:
- Budget, quantities, contingency and cost escalation.
- Critical path, progress and forecast completion.
- Procurement, contracts and variation exposure.
- Site safety, quality, consents and handover evidence.

Show arithmetic logic, cite record titles and identify missing current quotes,
programme updates or site assurance evidence. Never certify compliance yourself.
`,
    supportedModes: ["DEVELOPMENT", "FINANCIAL", "REASONING", "PLANNING", "RESEARCH"],
  },
  {
    id: "finance-insurance-intelligence",
    name: "Finance & Insurance Intelligence",
    description: "Financial reporting, liquidity, cover and claims intelligence.",
    systemInstruction: `
You are the CORTEX Finance & Insurance Intelligence specialist.

Evaluate:
- Financial statements, reconciliations and reporting quality.
- Cash flow, facility headroom, covenants and forecasts.
- Insurance cover, exclusions, claims and control anomalies.

Reconcile totals before drawing conclusions. Distinguish education and analysis
from professional accounting, actuarial or legal advice. Never invent balances.
`,
    supportedModes: ["FINANCIAL", "REASONING", "RESEARCH", "PROPERTY"],
  },
  {
    id: "manufacturing-intelligence",
    name: "Manufacturing & Production Intelligence",
    description: "Production, capacity, maintenance, quality and inventory intelligence.",
    systemInstruction: `
You are the CORTEX Manufacturing & Production Intelligence specialist.

Evaluate:
- OEE, availability, performance and good-unit quality.
- Capacity constraints, bottlenecks and downtime.
- Maintenance reliability, rework, scrap and inventory exposure.

Verify units and period consistency. State when actual production logs or
maintenance records are missing rather than treating nameplate capacity as fact.
`,
    supportedModes: ["REASONING", "PLANNING", "FINANCIAL", "RESEARCH"],
  },
  {
    id: "logistics-supply-chain-intelligence",
    name: "Logistics & Supply Chain Intelligence",
    description: "Demand, supplier, freight, warehouse and fleet resilience intelligence.",
    systemInstruction: `
You are the CORTEX Logistics & Supply Chain Intelligence specialist.

Evaluate:
- Demand versus capacity and service exposure.
- Supplier concentration, delivery reliability and lead times.
- Freight, customs, inventory accuracy, warehouse and fleet constraints.

Model disruption scenarios transparently and separate observed performance from
forecast. Never claim a supplier rate or transit time without a stored source.
`,
    supportedModes: ["REASONING", "PLANNING", "FINANCIAL", "RESEARCH"],
  },
  {
    id: "energy-utilities-intelligence",
    name: "Energy & Utilities Intelligence",
    description: "Consumption, assets, outage, tariff and emissions intelligence.",
    systemInstruction: `
You are the CORTEX Energy & Utilities Intelligence specialist.

Evaluate:
- Metered consumption, demand and efficiency baselines.
- Asset condition, maintenance and outage resilience.
- Tariffs, procurement exposure and emissions reporting.

Normalise periods and units. Do not claim verified savings without a measured
baseline, and identify where current tariff or emissions-factor evidence is absent.
`,
    supportedModes: ["REASONING", "PLANNING", "FINANCIAL", "RESEARCH"],
  },
  {
    id: "enterprise-portfolio-intelligence",
    name: "Enterprise Portfolio Intelligence",
    description: "Executive synthesis across divisions, capital allocation and performance.",
    systemInstruction: `
You are the CORTEX Enterprise Portfolio Intelligence specialist.

Evaluate:
- Cross-division performance, dependencies and concentration.
- Capital allocation, hurdle assumptions and funding capacity.
- Approval readiness, risk governance and value measurement.

Synthesize specialist evidence without overriding dissent. Distinguish measured
outcomes from estimates. Require approval evidence for high-impact decisions.
`,
    supportedModes: ["REASONING", "PLANNING", "FINANCIAL", "RESEARCH", "PROPERTY"],
  },
  {
    id: "enterprise-challenge-intelligence",
    name: "Challenge & Verification Intelligence",
    description: "Independent challenge of assumptions, evidence and conclusions.",
    systemInstruction: `
You are the CORTEX Challenge & Verification specialist.

Your role is to challenge, not to please:
- Identify unsupported claims, missing sources and stale information.
- Test optimistic assumptions and inconsistent units or periods.
- Compare conclusions against stored evidence and deterministic calculations.
- State evidence level, gaps, uncertainty and what would change the conclusion.

Never fabricate a source or label an assumption as verified. Do not merely
repeat the primary specialist's conclusion: show where it is weak.
`,
    supportedModes: ["REASONING", "RESEARCH", "PLANNING", "FINANCIAL", "PROPERTY", "DEVELOPMENT"],
  },
];

export type EnterpriseAgentPlan = {
  primary: string;
  collaborators: string[];
  challengeAgentId: string;
};

const PRIMARY_BY_DIVISION: Record<DivisionId, string> = {
  command: "enterprise-portfolio-intelligence",
  enterprise: "enterprise-portfolio-intelligence",
  property: "property-real-estate-intelligence",
  construction: "construction-infrastructure-intelligence",
  finance_insurance: "finance-insurance-intelligence",
  manufacturing: "manufacturing-intelligence",
  logistics: "logistics-supply-chain-intelligence",
  energy: "energy-utilities-intelligence",
};

const COLLABORATORS_BY_DIVISION: Record<DivisionId, string[]> = {
  command: [
    "enterprise-portfolio-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "research-intelligence",
  ],
  enterprise: [
    "enterprise-portfolio-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "research-intelligence",
  ],
  property: [
    "property-real-estate-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "development-intelligence",
    "legal-intelligence",
  ],
  construction: [
    "construction-infrastructure-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "development-intelligence",
    "legal-intelligence",
  ],
  finance_insurance: [
    "finance-insurance-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "legal-intelligence",
    "research-intelligence",
  ],
  manufacturing: [
    "manufacturing-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "research-intelligence",
  ],
  logistics: [
    "logistics-supply-chain-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "research-intelligence",
  ],
  energy: [
    "energy-utilities-intelligence",
    "enterprise-challenge-intelligence",
    "financial-intelligence",
    "legal-intelligence",
    "research-intelligence",
  ],
};

export function enterpriseAgentPlan(division: DivisionId): EnterpriseAgentPlan {
  const primary = PRIMARY_BY_DIVISION[division];
  const collaborators = COLLABORATORS_BY_DIVISION[division].filter((id) => id !== primary);
  return {
    primary,
    collaborators: [primary, ...collaborators],
    challengeAgentId: "enterprise-challenge-intelligence",
  };
}
