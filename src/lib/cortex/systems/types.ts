/**
 * Shared contracts for the seven CORTEX specialist intelligence systems.
 * Browser-safe: no provider secrets, storage clients or server-only imports.
 */
import type { EvidenceLevel } from "../core";
import type { SystemId } from "@/lib/systems";
import type { TectumResearchView, TectumSystemUsage } from "./tectum";

export type IntelligenceSystemSlug = SystemId;

export const DECLARED_EVIDENCE_LEVELS: EvidenceLevel[] = [
  "VERIFIED",
  "CORROBORATED",
  "INDICATIVE",
  "ASSUMED",
  "UNKNOWN",
];

export type Confidence = "LOW" | "MEDIUM" | "HIGH";

export type Jurisdiction = "NZ" | "AU" | "US" | "UK" | "INTERNATIONAL" | string;

export interface EvidenceRecord {
  id: string;
  system: IntelligenceSystemSlug;
  claim: string;
  level: EvidenceLevel;
  sourceName?: string;
  sourceUrl?: string;
  publishedDate?: string;
  retrievedDate: string;
  jurisdiction: string;
  standardOrLegislation?: string;
  currentStatus?: "CURRENT" | "HISTORICAL" | "UNCERTAIN";
  explanation?: string;
  confidence: Confidence;
  limitations: string[];
  fromFixture?: boolean;
}

export interface CalculationStep {
  label: string;
  expression: string;
  value: number | string;
}

export interface CalculationResult {
  id: string;
  system: IntelligenceSystemSlug;
  title: string;
  formula: string;
  inputs: Record<string, number | string | boolean | null>;
  assumptions: string[];
  steps: CalculationStep[];
  outputs: Record<string, number | string | boolean | null>;
  units: Record<string, string>;
  evidenceLevel: EvidenceLevel;
  computedAt: string;
  warnings: string[];
}

export interface RiskItem {
  title: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  explanation: string;
  mitigation?: string;
}

export interface PropertyFacts {
  address?: string;
  suburb?: string;
  city?: string;
  region?: string;
  country?: string;
  propertyType?: "residential" | "commercial" | "mixed-use" | "land" | "industrial" | string;
  askingPrice?: number;
  marketValue?: number;
  landAreaSqm?: number;
  floorAreaSqm?: number;
  bedrooms?: number;
  bathrooms?: number;
  yearBuilt?: number;
  zoning?: string;
  titleStatus?: string;
  hasResourceConsent?: boolean;
  hasBuildingConsent?: boolean;
  /** Weekly rent expected or observed, in the local currency. */
  weeklyRent?: number;
  annualRent?: number;
  vacancyRatePct?: number;
  /** Annual operating expenses excluding finance and tax. */
  annualOperatingExpenses?: number;
  /** Vacant land or existing improvements. */
  isVacantLand?: boolean;
  constructionCostPerSqm?: number;
  professionalFeesPct?: number;
  consentCost?: number;
  infrastructureCost?: number;
  contingencyPct?: number;
  financeCost?: number;
  holdingMonths?: number;
  sellingCostsPct?: number;
  expectedSalePrice?: number;
  developmentMonths?: number;
  grossDevelopmentValue?: number;
  /** Residential dwelling yield estimate for development site. */
  potentialDwellings?: number;
  averageDwellingSizeSqm?: number;
  buildCostPerSqm?: number;
  /** Debt structure. */
  loanAmount?: number;
  interestRatePct?: number;
  loanTermYears?: number;
  interestOnly?: boolean;
  /** Tax assumptions (jurisdiction-dependent, stated explicitly). */
  marginalTaxRatePct?: number;
  companyTaxRatePct?: number;
  deductionAllowedPct?: number;
  /** Return requirements. */
  discountRatePct?: number;
  targetIrrPct?: number;
  targetProfitMarginPct?: number;
  targetProfitAmount?: number;
  acquisitionCostsPct?: number;
  acquisitionCostsFixed?: number;
  /** Market inputs. */
  comparableMedianPrice?: number;
  comparableCount?: number;
  verifiedComparableCount?: number;
  comparableLowPrice?: number;
  comparableHighPrice?: number;
  daysOnMarket?: number;
  rentalComparableWeeklyRent?: number;
  rentalComparableCount?: number;
  populationGrowthPct?: number;
  constructionCostIndexPct?: number;
  interestRateChangePct?: number;
  rentChangePct?: number;
  costOverrunPct?: number;
  exitCapRatePct?: number;
  /** Legal/regulatory inputs. */
  planningStatus?: "permitted" | "consent-required" | "unknown" | "prohibited" | string;
  floodHazardKnown?: boolean;
  inFloodHazardArea?: boolean;
  heritageListed?: boolean;
  easementOrEncumbrance?: boolean;
  tenancyType?: "tenancy" | "lease" | "vacant" | "owner-occupied" | string;
  /** Alternative investment options for comparison (user-supplied, never fabricated). */
  alternatives?: Array<{
    name: string;
    price: number;
    annualRent?: number;
    annualOperatingExpenses?: number;
    growthRatePct?: number;
    discountRatePct?: number;
    holdYears?: number;
  }>;
  /** Explicitly flags synthetic test fixtures so they are labelled everywhere. */
  testFixture?: boolean;
}

export interface DomainFinding {
  system: IntelligenceSystemSlug;
  agentName: string;
  objective: string;
  status: "completed" | "limited" | "failed";
  summary: string;
  insights: string[];
  risks: RiskItem[];
  unknowns: string[];
  evidence: EvidenceRecord[];
  calculations: CalculationResult[];
  recommendations: string[];
  dataSources: string[];
  handoffs: Array<{ to: IntelligenceSystemSlug; question: string }>;
  confidence: Confidence;
  limitations: string[];
  generatedAt: string;
  providerNarrative?: string;
  providerNarrativeError?: string;
  liveModel?: boolean;
  fixtureAssisted?: boolean;
  challengeReport?: ChallengeReport;
}

export interface ResearchSnippet {
  title: string;
  url: string;
  sourceName: string;
  authority?: string;
  publishedDate?: string;
  snippet: string;
  evidenceLevel: EvidenceLevel;
  domain?: string;
  fromFixture?: boolean;
}

/** Sanitised document extract supplied to the seven-system investigation. */
export interface InvestigationDocument {
  id: string;
  name: string;
  kind: string;
  mimeType?: string;
  size?: number;
  extractedText: string;
  sheets: Array<{ name: string; rows: string[][] }>;
  signals: string[];
  warnings: string[];
  truncated: boolean;
  fingerprint?: string;
  originalAvailable?: boolean;
}

export interface ResearchBundle {
  query: string;
  provider: "Tavily" | "fixture" | "none";
  configured?: boolean;
  findings: ResearchSnippet[];
  conflicts?: Array<{ topic: string; values: string[]; sourceUrls: string[]; note: string }>;
  limitations: string[];
  retrievedAt: string;
}

export interface InvestigationInput {
  question: string;
  jurisdiction?: Jurisdiction;
  facts?: PropertyFacts;
  selectedSystems?: IntelligenceSystemSlug[];
  fixtureResearch?: ResearchSnippet[];
  testFixture?: boolean;
  currency?: string;
  documents?: InvestigationDocument[];
}

export interface InvestigationTask {
  id: string;
  system: IntelligenceSystemSlug;
  title: string;
  status: "queued" | "running" | "completed" | "failed" | "skipped";
  dependsOn: IntelligenceSystemSlug[];
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface Disagreement {
  id: string;
  between: IntelligenceSystemSlug[];
  topic: string;
  positions: Array<{ system: IntelligenceSystemSlug; position: string }>;
  resolution: string;
  status: "RESOLVED" | "UNRESOLVED";
}

export interface ChallengeItem {
  id: string;
  challengedSystem: IntelligenceSystemSlug;
  claim: string;
  challenge: string;
  why: string;
  evidence: EvidenceRecord[];
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  originalSurvives: "YES" | "PARTIALLY" | "NO" | "UNVERIFIED";
  furtherInvestigation: string[];
}

export interface ChallengeReport {
  items: ChallengeItem[];
  alternativeConclusion: string;
  unresolvedConflicts: number;
  independentChecks: CalculationResult[];
}

export interface InvestigationReport {
  id: string;
  userId: string;
  question: string;
  jurisdiction: string;
  currency: string;
  status: "completed" | "partial" | "failed";
  createdAt: string;
  completedAt?: string;
  systemsRequested: IntelligenceSystemSlug[];
  tasks: InvestigationTask[];
  findings: DomainFinding[];
  evidence: EvidenceRecord[];
  calculations: CalculationResult[];
  disagreements: Disagreement[];
  challenge?: ChallengeReport;
  report: string;
  missingInformation: string[];
  handoffs: Array<{ from: IntelligenceSystemSlug; to: IntelligenceSystemSlug; question: string }>;
  limitationNotes: string[];
  unavailableServices: Array<{ service: string; requiredEnv: string[]; reason: string }>;
  researchProvider: string;
  tectum?: TectumResearchView;
  systemResearch?: TectumSystemUsage[];
  liveModel?: {
    connected: boolean;
    model: string | null;
    structuredNarratives: number;
    error?: string;
  };
  fixtureResearch: boolean;
  audit: Array<{ at: string; actor: string; action: string; detail: string }>;
  engine: {
    modelProvider: boolean;
    researchProvider: boolean;
    persistence: string;
  };
  disclaimer: string;
}

export const INVESTIGATION_DISCLAIMER =
  "CORTEX intelligence is analytical decision support, not legal, tax, accounting, valuation or investment advice. Every source, assumption and missing input is recorded. Verify primary sources and obtain licensed professional advice before committing capital or undertaking regulated activity.";
