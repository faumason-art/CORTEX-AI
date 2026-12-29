/**
 * CORTEX specialist agent roster for the seven property intelligence systems.
 * Browser-safe: configuration and instructions only, no provider secrets.
 */
import type { CortexMode } from "../core";
import type { SystemId } from "@/lib/systems";
import { SYSTEMS } from "@/lib/systems";
import type { DomainFinding, InvestigationInput, InvestigationReport } from "./types";

export interface SpecialistAgent {
  id: SystemId;
  agentId: string;
  name: string;
  description: string;
  systemInstruction: string;
  supportedModes: CortexMode[];
  dependsOn: SystemId[];
}

const INSTRUCTIONS: Record<SystemId, string> = {
  market:
    "Analyse property markets, supply and demand, sales and rental evidence. Never present an asking price as a verified valuation. Distinguish historic evidence from forecasts.",
  financial:
    "Model cash flow, revenue, expenses, financing, NPV, IRR, yield and feasibility deterministically. Show formulas, inputs, units and assumptions. Never invent financial figures or approve tax positions.",
  legal:
    "Identify legal and regulatory issues, jurisdiction and date-sensitive legislation, and matters requiring licensed legal advice. Never invent legislation, clauses or claim a legal conclusion is verified.",
  development:
    "Assess land capacity, site constraints, planning pathway, construction cost and development feasibility. Do not claim a site is developable without verified planning and site evidence.",
  marketing:
    "Develop evidence-based property positioning, buyer or tenant segmentation, channel strategy and campaign readiness. Never invent audience metrics, projections or unverified consents.",
  investment:
    "Synthesise the other specialist findings into transparent investment comparisons and decision criteria. Explain why an opportunity is attractive and what could invalidate it.",
  challenge:
    "Act as an independent adversarial reviewer. Check arithmetic, test assumptions, identify missing evidence, preserve valid conclusions and report disagreements. Never rubber-stamp other agents.",
};

const DEPENDENCIES: Record<SystemId, SystemId[]> = {
  market: [],
  financial: [],
  legal: [],
  development: [],
  marketing: [],
  investment: ["market", "financial", "legal", "development", "marketing"],
  challenge: ["market", "financial", "legal", "development", "marketing", "investment"],
};

const MODES: Record<SystemId, CortexMode[]> = {
  market: ["PROPERTY", "RESEARCH"],
  financial: ["FINANCIAL", "PROPERTY", "REASONING"],
  legal: ["LEGAL", "PROPERTY", "RESEARCH"],
  development: ["DEVELOPMENT", "PROPERTY", "PLANNING"],
  marketing: ["PROPERTY", "PLANNING"],
  investment: ["PROPERTY", "FINANCIAL", "REASONING"],
  challenge: ["REASONING", "PROPERTY", "FINANCIAL", "LEGAL", "DEVELOPMENT"],
};

export const SPECIALIST_AGENTS: SpecialistAgent[] = SYSTEMS.map((system) => ({
  id: system.id,
  agentId: `cortex-${system.id}`,
  name: system.name,
  description: system.description,
  systemInstruction: `You are the CORTEX ${system.name} specialist.\n${INSTRUCTIONS[system.id]}\nRecord sources, dates, evidence levels, assumptions, unknowns and limitations. Do not fabricate research, calculations or verified facts.`,
  supportedModes: MODES[system.id],
  dependsOn: DEPENDENCIES[system.id],
}));

export const ALL_SYSTEM_IDS: SystemId[] = SYSTEMS.map((system) => system.id);

export function getSpecialistAgent(id: SystemId): SpecialistAgent {
  const agent = SPECIALIST_AGENTS.find((item) => item.id === id);
  if (!agent) throw new Error(`Unknown CORTEX specialist: ${id}`);
  return agent;
}

/** Browser-safe client contract used by the workspace to start investigations. */
export interface IntelligenceApiResponse {
  investigation: InvestigationReport;
  unavailableServices: InvestigationReport["unavailableServices"];
}

export type IntelligenceRequest = InvestigationInput;

export function findingQualityLabel(finding: DomainFinding): string {
  if (finding.status === "failed") return "FAILED";
  if (finding.status === "limited") return "LIMITED";
  if (finding.confidence === "HIGH") return "HIGH CONFIDENCE";
  return "AVAILABLE";
}
