/**
 * TECTUM — CORTEX live research and sourced-information contracts.
 * Browser-safe: no provider secrets, storage clients or server-only imports.
 */
import type { EvidenceLevel } from "../core";
import type { Confidence, IntelligenceSystemSlug } from "./types";

export type TectumFreshnessStatus = "CURRENT" | "RECENT" | "AGING" | "STALE" | "UNKNOWN";

export interface TectumCredibility {
  tier: "PRIMARY" | "REGULATOR" | "PROFESSIONAL" | "DATA" | "MARKETPLACE" | "OTHER";
  score: number;
  rationale: string;
}

export interface TectumFreshness {
  status: TectumFreshnessStatus;
  ageDays: number | null;
  label: string;
}

export interface TectumFinding {
  title: string;
  url: string;
  domain: string;
  sourceName: string;
  authority: string;
  publishedAt?: string;
  retrievedAt: string;
  snippet: string;
  fetched: boolean;
  evidenceLevel: EvidenceLevel;
  credibility: TectumCredibility;
  freshness: TectumFreshness;
  citation: string;
}

export interface TectumConflict {
  topic: string;
  values: string[];
  sourceUrls: string[];
  note: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  resolution: string;
}

export interface TectumProgressStep {
  stage: "query" | "search" | "retrieve" | "verify" | "analyse" | "synthesise";
  label: string;
  status: "completed" | "failed" | "skipped";
  at: string;
  detail: string;
}

export interface TectumSourceComparison {
  sourceName: string;
  domain: string;
  authority: string;
  fetched: boolean;
  publishedAt: string | null;
  evidenceLevel: EvidenceLevel;
  credibilityScore: number;
  position: string;
}

export interface TectumResearchView {
  product: "TECTUM";
  query: string;
  jurisdiction: string;
  generatedAt: string;
  searchProvider: string;
  approvedOnly: true;
  findings: TectumFinding[];
  evidenceLevel: EvidenceLevel;
  conflicts: TectumConflict[];
  limitations: string[];
  documentsStored: number;
  summary: string;
  missingInformation: string[];
  confidence: Confidence;
  confidenceExplanation: string;
  sourceComparison: TectumSourceComparison[];
  followUps: string[];
  progress: TectumProgressStep[];
  citations: string[];
  systemUsage: TectumSystemUsage[];
}

export interface TectumHistoryEntry {
  id: string;
  query: string;
  jurisdiction: string;
  at: string;
  provider: "TECTUM";
  searchProvider: string;
  evidenceLevel: EvidenceLevel;
  findings: number;
  fetchedSources: number;
  conflicts: number;
  summary: string;
}

export interface TectumStudyLeg {
  id: string;
  query: string;
  purpose: string;
  focus: string;
  status: "pending" | "completed" | "failed";
  error?: string;
}

/** Public multi-angle TECTUM study response. Individual leg results stay server-side. */
export interface TectumStudyResult {
  product: "TECTUM";
  mode: "STUDY";
  query: string;
  jurisdiction: string;
  generatedAt: string;
  searchProvider: string;
  approvedOnly: true;
  steps: Array<TectumStudyLeg & { result?: TectumResearchView }>;
  findings: TectumFinding[];
  conflicts: TectumConflict[];
  evidenceLevel: EvidenceLevel;
  confidence: Confidence;
  confidenceExplanation: string;
  summary: string;
  citations: string[];
  missingInformation: string[];
  limitations: string[];
  followUps: string[];
  progress: TectumProgressStep[];
}

export interface TectumSystemUsage {
  system: IntelligenceSystemSlug;
  used: boolean;
  focus: string;
  findingCount: number;
  conflictCount: number;
}
