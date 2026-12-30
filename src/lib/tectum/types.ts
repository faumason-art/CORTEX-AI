/**
 * TECTUM — shared knowledge nervous-system contracts.
 * Browser-safe contracts; API keys and storage clients never belong here.
 */
import type { EvidenceLevel } from "../cortex/core";

export const TECTUM_SYSTEMS = [
  "market",
  "financial",
  "legal",
  "development",
  "marketing",
  "investment",
  "challenge",
] as const;

export type TectumSystem = (typeof TECTUM_SYSTEMS)[number];

export type TectumJurisdiction = "NZ" | "AU";

export type KnowledgeDomain =
  | "identifier"
  | "address"
  | "physical"
  | "ownership"
  | "legal"
  | "planning"
  | "valuation"
  | "sales"
  | "rent"
  | "cost"
  | "market"
  | "hazard"
  | "infrastructure"
  | "risk"
  | "general";

export const TECTUM_DOMAINS: KnowledgeDomain[] = [
  "identifier",
  "address",
  "physical",
  "ownership",
  "legal",
  "planning",
  "valuation",
  "sales",
  "rent",
  "cost",
  "market",
  "hazard",
  "infrastructure",
  "risk",
  "general",
];

export type SourceClass =
  | "PRIMARY_OFFICIAL"
  | "AUTHORITATIVE_DOCUMENT"
  | "REPUTABLE_SECONDARY"
  | "MARKET_SIGNAL"
  | "USER_ASSERTION";

export type SourceKind =
  | "STATUTORY_RECORD"
  | "REGISTER"
  | "OFFICIAL_DATASET"
  | "REGULATOR"
  | "PROFESSIONAL_DOCUMENT"
  | "MARKET_DATA"
  | "MARKETPLACE"
  | "UPLOADED_DOCUMENT"
  | "USER_NOTE"
  | "RESEARCH_SNIPPET";

export type FreshnessStatus = "CURRENT" | "RECENT" | "AGING" | "STALE" | "UNKNOWN";

export interface SourceRecord {
  id: string;
  providerId: string;
  title: string;
  publisher: string;
  url?: string;
  jurisdiction: TectumJurisdiction;
  sourceClass: SourceClass;
  sourceKind: SourceKind;
  hasPrimaryDocument: boolean;
  publishedAt?: string;
  retrievedAt: string;
  licence?: string;
  checksum?: string;
  accessMethod: "MANUAL_CSV" | "API" | "RESEARCH" | "USER_ENTRY";
  excerpt?: string;
  notes?: string;
}

export interface RawObservation {
  id: string;
  sourceId: string;
  jobId?: string;
  propertyId?: string;
  jurisdiction: TectumJurisdiction;
  receivedAt: string;
  attributeCount: number;
  rowNumber?: number;
  rawExcerpt?: string;
}

export interface PropertyIdentifier {
  titleId?: string;
  valuationId?: string;
  parcelId?: string;
  coordinate?: { lat: number; lng: number };
}

export interface PropertyEntity {
  id: string;
  canonicalAddress: string;
  addressNormalized: string;
  suburb?: string;
  city?: string;
  region?: string;
  postcode?: string;
  jurisdiction: TectumJurisdiction;
  propertyType?: string;
  identifiers: PropertyIdentifier;
  aliases: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PropertyEntityLink {
  id: string;
  fromPropertyId: string;
  toPropertyId: string;
  score: number;
  reasons: string[];
  status: "CANDIDATE" | "CONFIRMED" | "REJECTED";
  createdAt: string;
}

export type ClaimStatus = "CURRENT" | "SUPERSEDED" | "WITHDRAWN";
export type AttributeValue = string | number | boolean | null;

export interface PropertyClaim {
  id: string;
  propertyId: string;
  jurisdiction: TectumJurisdiction;
  attribute: string;
  domain: KnowledgeDomain;
  value: AttributeValue;
  valueType: "number" | "string" | "boolean" | "null";
  unit?: string;
  currency?: string;
  sourceId: string;
  observationId: string;
  sourceClass: SourceClass;
  level: EvidenceLevel;
  qualityScore: number;
  classificationRationale: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  asOf?: string;
  recordedAt: string;
  status: ClaimStatus;
  supersedesId?: string;
  supersededById?: string;
  correctionId?: string;
  contradictoryClaimIds: string[];
  independentSourceIds: string[];
  preferred?: boolean;
  notes?: string;
}

export type EvidenceSubjectType = "property" | "source" | "market" | "regulation" | "document" | "general";

export interface ResearchEvidenceItem {
  id: string;
  claim: string;
  subjectType: EvidenceSubjectType;
  subjectId?: string;
  propertyId?: string;
  jurisdiction: TectumJurisdiction;
  domain: KnowledgeDomain;
  attribute?: string;
  value?: AttributeValue;
  sourceId: string;
  sourceClass: SourceClass;
  level: EvidenceLevel;
  qualityScore: number;
  classificationRationale: string;
  recordedAt: string;
  freshness: FreshnessStatus;
  contradictionIds: string[];
  independentSourceIds: string[];
  notes?: string;
}

export type KnowledgeEdgeRelation =
  | "LOCATED_IN"
  | "OWNED_BY"
  | "INTERSECTS"
  | "VALUED_AT"
  | "RENTED_FOR"
  | "CONSTRAINED_BY"
  | "PART_OF"
  | "COMPARABLE_TO"
  | "SOURCE_FOR"
  | "HAS_ATTRIBUTE";

export interface KnowledgeEdge {
  id: string;
  fromId: string;
  toId: string;
  fromLabel: string;
  toLabel: string;
  relation: KnowledgeEdgeRelation;
  sourceId?: string;
  claimId?: string;
  validFrom?: string;
  validTo?: string;
  recordedAt: string;
  confidence: number;
}

export interface Contradiction {
  id: string;
  propertyId?: string;
  evidenceIds: string[];
  attribute: string;
  domain: KnowledgeDomain;
  jurisdiction: TectumJurisdiction;
  claimA: { id: string; value: AttributeValue; label?: string; sourceId: string; level: EvidenceLevel };
  claimB: { id: string; value: AttributeValue; label?: string; sourceId: string; level: EvidenceLevel };
  explanation: string;
  status: "OPEN" | "REVIEWED" | "RESOLVED";
  resolution?: string;
  preferredClaimId?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HypothesisPrediction {
  id: string;
  statement: string;
  expectedBy?: string;
  status: "UNTESTED" | "CONFIRMED" | "REFUTED" | "INCONCLUSIVE";
  evidenceIds: string[];
  note?: string;
  evaluatedAt?: string;
}

export interface HypothesisVersion {
  version: number;
  proposition: string;
  assumptions: string[];
  supportingEvidenceIds: string[];
  contradictingEvidenceIds: string[];
  predictions: HypothesisPrediction[];
  nextTests: string[];
  rationale?: string;
  changeReason?: string;
  createdBy: string;
  createdAt: string;
}

export interface Hypothesis {
  id: string;
  propertyId?: string;
  jurisdiction?: TectumJurisdiction;
  system: TectumSystem;
  kind: "HYPOTHESIS" | "THEORY" | "ESTIMATE" | "PREDICTION";
  title: string;
  status: "OPEN" | "ACCEPTED_FOR_TEST" | "SUPERSEDED" | "REJECTED";
  currentVersion: number;
  versions: HypothesisVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface HypothesisEvaluation {
  hypothesisId: string;
  version: number;
  strength: number;
  label: "UNSUPPORTED" | "TENTATIVE" | "MODERATE" | "STRONG";
  supportingWeight: number;
  contradictingWeight: number;
  openContradictions: number;
  explanation: string;
}

export interface CorrectionRecord {
  id: string;
  targetType: "CLAIM" | "EVIDENCE" | "HYPOTHESIS" | "SOURCE";
  targetId: string;
  propertyId?: string;
  reason: string;
  previousValue?: AttributeValue;
  correctedValue?: AttributeValue;
  sourceId?: string;
  createdClaimId?: string;
  createdVersion?: number;
  requestedBy: string;
  system?: TectumSystem;
  status: "APPLIED";
  createdAt: string;
}

export type FeedbackOutcome = "CONFIRMED" | "REFUTED" | "MISSING_EVIDENCE" | "CORRECTION_ACCEPTED";

export interface ResearchFeedback {
  id: string;
  system: TectumSystem;
  query: string;
  targetType: "claim" | "hypothesis" | "property" | "provider" | "general";
  targetId?: string;
  outcome: FeedbackOutcome;
  jurisdiction?: TectumJurisdiction;
  notes: string;
  correctionId?: string;
  evidenceId?: string;
  actioned: boolean;
  createdAt: string;
}

export interface QueryLog {
  id: string;
  system?: TectumSystem;
  query: string;
  jurisdiction?: TectumJurisdiction;
  matchedCount: number;
  recordedAt: string;
}

export interface AuditEvent {
  id: string;
  type:
    | "INGESTION"
    | "ENTITY_LINKED"
    | "CLAIM_RECORDED"
    | "CONTRADICTION_OPENED"
    | "CONTRADICTION_RESOLVED"
    | "CORRECTION_APPLIED"
    | "HYPOTHESIS_CREATED"
    | "HYPOTHESIS_REVISED"
    | "PREDICTION_EVALUATED"
    | "FEEDBACK_RECORDED"
    | "BENCHMARK_CREATED"
    | "JOB"
    | "QUERY";
  entityType: string;
  entityId: string;
  actor: string;
  system?: TectumSystem;
  summary: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export type JobStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED" | "CANCELLED";

export type JobType =
  | "INGEST_CSV"
  | "RESEARCH_APPROVED_SOURCES"
  | "PROVIDER_SYNC"
  | "REVIEW_CONTRADICTIONS"
  | "REFRESH_STALE_EVIDENCE";

export interface JobStage {
  name: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED" | "SKIPPED";
  processed: number;
  total?: number;
  note?: string;
}

export interface JobCoverage {
  rowsPlanned: number;
  rowsProcessed: number;
  rowsRejected: number;
  sourcesRetrieved: number;
  sourcesBlocked: number;
  observationsStored: number;
  claimsStored: number;
  contradictionsOpened: number;
  entitiesCreated: number;
  candidateLinksCreated: number;
  hypothesesReviewed: number;
  duplicatesSkipped: number;
}

export interface IngestionJob {
  id: string;
  type: JobType;
  title: string;
  status: JobStatus;
  requestedBy: string;
  system?: TectumSystem;
  jurisdiction?: TectumJurisdiction;
  providerId?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  attempts: number;
  maxAttempts: number;
  progress: number | null;
  checkpoint: {
    stage?: string;
    cursor: number;
    total?: number;
    lastCheckpointAt?: string;
    payloadHash?: string;
  };
  stages: JobStage[];
  coverage: JobCoverage;
  errors: Array<{ row?: number; code: string; message: string; at: string }>;
  blockedReason?: string;
  requiredEnv?: string[];
  resultSummary?: string;
  input?: JobInput;
}

export interface JobInput {
  csvText?: string;
  providerId?: string;
  query?: string;
  jurisdiction?: TectumJurisdiction;
  csvFilename?: string;
}

export interface CoverageProviderView {
  providerId: string;
  name: string;
  jurisdictions: TectumJurisdiction[];
  categories: string[];
  coverage: string;
  cadence: string;
  access: string;
  licensing: string;
  authEnv: string[];
  credentialsConfigured: boolean;
  missingEnv: string[];
  automation: string;
  automationAvailable: boolean;
  liveCollection: "NOT_CONNECTED" | "USER_UPLOAD_ONLY";
  docsUrl: string;
  termsNote: string;
  sourceCount: number;
  observationCount: number;
  claimCount: number;
  lastRetrievedAt?: string;
  blockedJobCount: number;
}

export interface CoverageReport {
  generatedAt: string;
  providers: CoverageProviderView[];
  totals: {
    providers: number;
    providersWithSources: number;
    nzProviders: number;
    auProviders: number;
    sources: number;
    observations: number;
    claims: number;
    openContradictions: number;
    staleClaims: number;
  };
  byJurisdiction: Array<{
    jurisdiction: TectumJurisdiction;
    properties: number;
    claims: number;
    sources: number;
    openContradictions: number;
  }>;
  coverageGaps: Array<{ id: string; label: string; detail: string; count: number }>;
}

export interface BenchmarkRecord {
  id: string;
  createdAt: string;
  askedBy: string;
  feedbackTotal: number;
  outcomeCounts: Record<FeedbackOutcome, number>;
  correctionsApplied: number;
  openCorrections: number;
  openContradictions: number;
  resolvedContradictions: number;
  verifiedClaims: number;
  corroboratedClaims: number;
  indicativeClaims: number;
  assumedClaims: number;
  unknownClaims: number;
  hypothesesActive: number;
  hypothesesRevised: number;
  predictionAccuracy: number | null;
  feedbackResponseRate: number;
  evidenceQualityIndex: number;
  notes: string[];
}

export interface TectumState {
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  sources: SourceRecord[];
  observations: RawObservation[];
  properties: PropertyEntity[];
  entityLinks: PropertyEntityLink[];
  claims: PropertyClaim[];
  evidence: ResearchEvidenceItem[];
  edges: KnowledgeEdge[];
  contradictions: Contradiction[];
  hypotheses: Hypothesis[];
  corrections: CorrectionRecord[];
  feedback: ResearchFeedback[];
  benchmarks: BenchmarkRecord[];
  jobs: IngestionJob[];
  audit: AuditEvent[];
  queries: QueryLog[];
}

export interface TectumKnowledgeQueryResult {
  system?: TectumSystem;
  policy: {
    readableDomains: KnowledgeDomain[];
    canRead: boolean;
    explanation: string;
  };
  query: string;
  jurisdiction?: TectumJurisdiction;
  properties: Array<PropertyEntity & { claims: PropertyClaim[] }>;
  evidence: ResearchEvidenceItem[];
  claims: PropertyClaim[];
  totalMatched: number;
  blockers: string[];
}

export interface TectumPropertyView {
  property: PropertyEntity;
  claims: PropertyClaim[];
  evidence: ResearchEvidenceItem[];
  contradictions: Contradiction[];
  hypotheses: Hypothesis[];
  hypothesesEvaluated: HypothesisEvaluation[];
  entityLinks: PropertyEntityLink[];
  edges: KnowledgeEdge[];
  sources: SourceRecord[];
  missingAttributes: string[];
  duplicateCandidates: PropertyEntityLink[];
}

export interface TectumWorkspaceOverview {
  generatedAt: string;
  counts: {
    properties: number;
    sources: number;
    observations: number;
    claims: number;
    evidence: number;
    openContradictions: number;
    resolvedContradictions: number;
    hypotheses: number;
    activeHypotheses: number;
    corrections: number;
    feedback: number;
    jobs: number;
    queuedJobs: number;
    blockedJobs: number;
    staleClaims: number;
  };
  evidenceByLevel: Record<EvidenceLevel, number>;
  jurisdictions: TectumCoverageOverview[];
  systems: Array<{
    system: TectumSystem;
    readableDomains: KnowledgeDomain[];
    accessibleClaims: number;
    feedbackCount: number;
    pendingFeedback: number;
  }>;
  recentEvidence: ResearchEvidenceItem[];
  recentContradictions: Contradiction[];
  recentJobs: IngestionJob[];
  recentFeedback: ResearchFeedback[];
  latestBenchmark?: BenchmarkRecord;
}

export interface TectumCoverageOverview {
  jurisdiction: TectumJurisdiction;
  properties: number;
  claims: number;
  sources: number;
}
