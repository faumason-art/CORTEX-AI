import "server-only";

import { randomUUID } from "node:crypto";
import type { EvidenceLevel } from "../../cortex/core";
import { getSystemReadableDomains } from "../catalog";
import { TECTUM_SYSTEMS } from "../types";
import {
  ATTRIBUTE_MAP,
  STANDARD_ATTRIBUTE_KEYS,
  freshnessStatus,
  valuesEqual,
} from "../evidence";
import {
  buildSuggestedTests,
  evaluateHypothesis,
  nextVersion,
  predictionAccuracy,
} from "../hypothesis";
import type {
  AttributeValue,
  BenchmarkRecord,
  Contradiction,
  CorrectionRecord,
  FeedbackOutcome,
  Hypothesis,
  HypothesisEvaluation,
  HypothesisPrediction,
  KnowledgeDomain,
  PropertyClaim,
  PropertyEntity,
  PropertyEntityLink,
  ResearchEvidenceItem,
  ResearchFeedback,
  SourceRecord,
  TectumJurisdiction,
  TectumKnowledgeQueryResult,
  TectumPropertyView,
  TectumState,
  TectumSystem,
  TectumWorkspaceOverview,
  TectumCoverageOverview,
} from "../types";
import { TectumInputError } from "./ingestion";
import {
  mutateTectumState,
  nowIso,
  readTectumState,
  recordAudit,
} from "./store";

const QUERY_STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "what", "which",
  "where", "when", "why", "how", "are", "was", "were", "has", "have",
  "had", "into", "about", "there", "their", "they", "them", "than",
  "over", "under", "only", "also", "will", "would", "could", "should",
  "property", "properties", "please", "find", "show", "list", "give",
]);

const ALL_DOMAINS: KnowledgeDomain[] = Array.from(
  new Set(TECTUM_SYSTEMS.flatMap((system) => getSystemReadableDomains(system))),
);

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function requiredText(value: unknown, field: string, maxLength: number, minimum = 2): string {
  const cleaned = cleanText(value, maxLength);
  if (cleaned.length < minimum) {
    throw new TectumInputError(`${field} must be at least ${minimum} characters.`);
  }
  return cleaned;
}

export function isTectumSystem(value: unknown): value is TectumSystem {
  return typeof value === "string" && (TECTUM_SYSTEMS as readonly string[]).includes(value);
}

function isJurisdiction(value: unknown): value is TectumJurisdiction {
  return value === "NZ" || value === "AU";
}

function optionalJurisdiction(value: unknown): TectumJurisdiction | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (!isJurisdiction(value)) throw new TectumInputError("Jurisdiction must be NZ or AU.");
  return value;
}

function normaliseAttribute(attribute: string): string {
  return attribute.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function queryTokens(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .split(/\s+/)
        .filter((token) => token.length > 1 && !QUERY_STOP_WORDS.has(token)),
    ),
  ).slice(0, 16);
}

function searchableText(parts: Array<string | number | boolean | null | undefined>): string {
  return parts
    .filter((part) => part !== undefined && part !== null)
    .map((part) => String(part).toLowerCase())
    .join(" ");
}

function matchesAnyToken(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return tokens.some((token) => haystack.includes(token));
}

function normaliseBenchmarkLevels(claims: PropertyClaim[]): Record<EvidenceLevel, number> {
  const initial: Record<EvidenceLevel, number> = {
    VERIFIED: 0,
    CORROBORATED: 0,
    INDICATIVE: 0,
    ASSUMED: 0,
    UNKNOWN: 0,
  };
  for (const claim of claims) initial[claim.level] += 1;
  return initial;
}

function propertySearchText(property: PropertyEntity): string {
  return searchableText([
    property.canonicalAddress,
    property.addressNormalized,
    property.suburb,
    property.city,
    property.region,
    property.postcode,
    property.propertyType,
    ...property.aliases,
    property.identifiers.titleId,
    property.identifiers.valuationId,
    property.identifiers.parcelId,
  ]);
}

function claimSearchText(claim: PropertyClaim): string {
  return searchableText([
    claim.attribute,
    claim.value,
    claim.unit,
    claim.currency,
    claim.notes,
    claim.classificationRationale,
  ]);
}

function evidenceSearchText(evidence: ResearchEvidenceItem): string {
  return searchableText([
    evidence.claim,
    evidence.attribute,
    evidence.value,
    evidence.notes,
    evidence.classificationRationale,
    evidence.subjectId,
  ]);
}

function buildEvaluationLookup(state: TectumState): Map<string, { level?: EvidenceLevel; superseded?: boolean }> {
  const lookup = new Map<string, { level?: EvidenceLevel; superseded?: boolean }>();
  for (const evidence of state.evidence) {
    lookup.set(evidence.id, {
      level: evidence.level,
      superseded: evidence.notes?.toLowerCase().includes("superseded by correction") ?? false,
    });
  }
  for (const claim of state.claims) {
    lookup.set(claim.id, {
      level: claim.level,
      superseded: claim.status !== "CURRENT",
    });
  }
  return lookup;
}

export function evaluateHypotheses(
  hypotheses: Hypothesis[],
  state: TectumState,
): HypothesisEvaluation[] {
  const lookup = buildEvaluationLookup(state);
  return hypotheses.map((hypothesis) => {
    const version =
      hypothesis.versions.find((candidate) => candidate.version === hypothesis.currentVersion) ??
      hypothesis.versions[hypothesis.versions.length - 1];
    if (!version) {
      throw new Error(`Hypothesis ${hypothesis.id} has no version.`);
    }
    return evaluateHypothesis(hypothesis, version, lookup, state.contradictions);
  });
}

// ============================================================
// WORKSPACE OVERVIEW
// ============================================================

export async function getWorkspaceOverview(userId: string): Promise<TectumWorkspaceOverview> {
  const state = await readTectumState(userId);
  const now = new Date();
  const currentClaims = state.claims.filter((claim) => claim.status === "CURRENT");
  const evidenceByLevel = normaliseBenchmarkLevels(currentClaims);
  for (const evidence of state.evidence) {
    evidenceByLevel[evidence.level] += 1;
  }
  const jurisdictions: TectumCoverageOverview[] = (["NZ", "AU"] as TectumJurisdiction[]).map(
    (jurisdiction) => ({
      jurisdiction,
      properties: state.properties.filter((property) => property.jurisdiction === jurisdiction).length,
      claims: currentClaims.filter((claim) => claim.jurisdiction === jurisdiction).length,
      sources: state.sources.filter((source) => source.jurisdiction === jurisdiction).length,
    }),
  );
  const systems: TectumWorkspaceOverview["systems"] = TECTUM_SYSTEMS.map((system) => {
    const readableDomains = getSystemReadableDomains(system);
    const readable = new Set(readableDomains);
    const systemFeedback = state.feedback.filter((item) => item.system === system);
    return {
      system,
      readableDomains,
      accessibleClaims: currentClaims.filter((claim) => readable.has(claim.domain)).length,
      feedbackCount: systemFeedback.length,
      pendingFeedback: systemFeedback.filter((item) => !item.actioned).length,
    };
  });
  const sortedEvidence = [...state.evidence].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const sortedContradictions = [...state.contradictions].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const sortedJobs = [...state.jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sortedFeedback = [...state.feedback].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    generatedAt: nowIso(),
    counts: {
      properties: state.properties.length,
      sources: state.sources.length,
      observations: state.observations.length,
      claims: state.claims.length,
      evidence: state.evidence.length,
      openContradictions: state.contradictions.filter((item) => item.status === "OPEN").length,
      resolvedContradictions: state.contradictions.filter((item) => item.status === "RESOLVED").length,
      hypotheses: state.hypotheses.length,
      activeHypotheses: state.hypotheses.filter(
        (item) => item.status === "OPEN" || item.status === "ACCEPTED_FOR_TEST",
      ).length,
      corrections: state.corrections.length,
      feedback: state.feedback.length,
      jobs: state.jobs.length,
      queuedJobs: state.jobs.filter((job) => job.status === "QUEUED" || job.status === "RUNNING").length,
      blockedJobs: state.jobs.filter((job) => job.status === "BLOCKED").length,
      staleClaims: currentClaims.filter(
        (claim) => freshnessStatus(claim.asOf ?? claim.effectiveFrom ?? claim.recordedAt, now) === "STALE",
      ).length,
    },
    evidenceByLevel,
    jurisdictions,
    systems,
    recentEvidence: sortedEvidence.slice(0, 12),
    recentContradictions: sortedContradictions.slice(0, 12),
    recentJobs: sortedJobs.slice(0, 12),
    recentFeedback: sortedFeedback.slice(0, 12),
    latestBenchmark: [...state.benchmarks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0],
  };
}

// ============================================================
// CROSS-SYSTEM POLICY-AWARE QUERY
// ============================================================

export async function queryKnowledge(
  userId: string,
  input: {
    system?: string;
    query: string;
    jurisdiction?: string;
  },
): Promise<TectumKnowledgeQueryResult> {
  const systemInput = cleanText(input.system, 60);
  let system: TectumSystem | undefined;
  if (systemInput) {
    if (!isTectumSystem(systemInput)) {
      throw new TectumInputError("Unknown intelligence system.");
    }
    system = systemInput;
  }
  const query = requiredText(input.query, "Query", 500, 2);
  const jurisdiction = optionalJurisdiction(input.jurisdiction);
  const tokens = queryTokens(query);

  return mutateTectumState(userId, (state) => {
    const readableDomains = system ? getSystemReadableDomains(system) : [...ALL_DOMAINS];
    const readable = new Set(readableDomains);
    const canRead = readableDomains.length > 0;
    const blockers: string[] = [];

    if (!canRead) {
      blockers.push(
        `System ${system ?? "unknown"} has no readable knowledge domains. TECTUM will not expose restricted domains.`,
      );
    }

    const scopeProperties = state.properties.filter(
      (property) => !jurisdiction || property.jurisdiction === jurisdiction,
    );
    const scopePropertyIds = new Set(scopeProperties.map((property) => property.id));
    const scopedClaims = state.claims.filter(
      (claim) =>
        claim.status === "CURRENT" &&
        canRead &&
        readable.has(claim.domain) &&
        (!jurisdiction || claim.jurisdiction === jurisdiction) &&
        scopePropertyIds.has(claim.propertyId),
    );
    const scopedEvidence = state.evidence.filter(
      (evidence) =>
        canRead &&
        readable.has(evidence.domain) &&
        (!jurisdiction || evidence.jurisdiction === jurisdiction),
    );

    const claimsByProperty = new Map<string, PropertyClaim[]>();
    for (const claim of scopedClaims) {
      const list = claimsByProperty.get(claim.propertyId) ?? [];
      list.push(claim);
      claimsByProperty.set(claim.propertyId, list);
    }

    const matchedPropertyIds = new Set<string>();
    for (const property of scopeProperties) {
      const propertyMatches = matchesAnyToken(propertySearchText(property), tokens);
      const claims = claimsByProperty.get(property.id) ?? [];
      const claimsMatch = claims.some((claim) => matchesAnyToken(claimSearchText(claim), tokens));
      if (propertyMatches || claimsMatch) matchedPropertyIds.add(property.id);
    }

    const matchedEvidence = scopedEvidence.filter((evidence) => {
      if (matchesAnyToken(evidenceSearchText(evidence), tokens)) return true;
      return Boolean(evidence.propertyId && matchedPropertyIds.has(evidence.propertyId));
    });
    for (const evidence of matchedEvidence) {
      if (evidence.propertyId) matchedPropertyIds.add(evidence.propertyId);
    }

    const properties: Array<PropertyEntity & { claims: PropertyClaim[] }> = scopeProperties
      .filter((property) => matchedPropertyIds.has(property.id))
      .map((property) => ({
        ...property,
        claims: claimsByProperty.get(property.id) ?? [],
      }));

    const claims = scopedClaims.filter((claim) => matchedPropertyIds.has(claim.propertyId));
    const evidence = matchedEvidence;

    if (canRead && properties.length === 0 && evidence.length === 0 && claims.length === 0) {
      blockers.push(
        "No authorised observations matched this query in the current workspace. TECTUM returns an explicit gap rather than inferred or fabricated knowledge.",
      );
    }

    const result: TectumKnowledgeQueryResult = {
      system: system as TectumSystem | undefined,
      policy: {
        readableDomains,
        canRead,
        explanation: system
          ? `The ${system} system may read only its policy-permitted domains. Restricted domains are excluded before matching.`
          : "No system scope supplied; the query uses the union of all system-readable domains. Individual write and approval permissions still apply.",
      },
      query,
      jurisdiction,
      properties,
      evidence,
      claims,
      totalMatched: properties.length + evidence.length + claims.length,
      blockers,
    };

    state.queries.push({
      id: randomUUID(),
      system: system as TectumSystem | undefined,
      query,
      jurisdiction,
      matchedCount: result.totalMatched,
      recordedAt: nowIso(),
    });
    if (state.queries.length > 2_000) {
      state.queries.splice(0, state.queries.length - 2_000);
    }
    recordAudit(state, {
      type: "QUERY",
      entityType: "knowledge_query",
      entityId: state.queries[state.queries.length - 1]?.id ?? randomUUID(),
      actor: userId,
      system: system as TectumSystem | undefined,
      summary: `Knowledge query: ${query.slice(0, 160)}`,
      details: {
        matched: result.totalMatched,
        readableDomains,
        jurisdiction,
        blockers: blockers.length,
      },
    });
    return result;
  });
}

// ============================================================
// PROPERTY WORKSPACE VIEWS
// ============================================================

export type TectumPropertySummary = PropertyEntity & {
  currentClaimCount: number;
  totalClaimCount: number;
  evidenceCount: number;
  openContradictionCount: number;
  lastUpdated: string;
};

export async function listProperties(userId: string): Promise<TectumPropertySummary[]> {
  const state = await readTectumState(userId);
  const summaries = state.properties.map((property) => {
    const claims = state.claims.filter((claim) => claim.propertyId === property.id);
    const openContradictionCount = state.contradictions.filter(
      (contradiction) =>
        contradiction.status === "OPEN" && contradiction.propertyId === property.id,
    ).length;
    const evidenceCount = state.evidence.filter((evidence) => evidence.propertyId === property.id).length;
    return {
      ...property,
      currentClaimCount: claims.filter((claim) => claim.status === "CURRENT").length,
      totalClaimCount: claims.length,
      evidenceCount,
      openContradictionCount,
      lastUpdated: property.updatedAt,
    };
  });
  return summaries.sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
}

export async function getPropertyView(
  userId: string,
  propertyId: string,
): Promise<TectumPropertyView | undefined> {
  const state = await readTectumState(userId);
  const property = state.properties.find((item) => item.id === propertyId);
  if (!property) return undefined;

  const claims = state.claims
    .filter((claim) => claim.propertyId === property.id)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const currentClaims = claims.filter((claim) => claim.status === "CURRENT");
  const evidence = state.evidence
    .filter((item) => item.propertyId === property.id)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const claimIds = new Set(claims.map((claim) => claim.id));
  const evidenceIds = new Set(evidence.map((item) => item.id));
  const contradictions = state.contradictions
    .filter(
      (item) =>
        item.propertyId === property.id ||
        claimIds.has(item.claimA.id) ||
        claimIds.has(item.claimB.id) ||
        item.evidenceIds.some((id) => evidenceIds.has(id)),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const hypotheses = state.hypotheses.filter((item) => item.propertyId === property.id);
  const hypothesesEvaluated = evaluateHypotheses(hypotheses, state);
  const entityLinks = state.entityLinks.filter(
    (link) => link.fromPropertyId === property.id || link.toPropertyId === property.id,
  );
  const sourceIds = new Set<string>([
    ...claims.map((claim) => claim.sourceId),
    ...evidence.map((item) => item.sourceId),
  ]);
  const sources = state.sources.filter((source) => sourceIds.has(source.id));
  const missingAttributes = STANDARD_ATTRIBUTE_KEYS.filter((key) => {
    const target = normaliseAttribute(key);
    return !currentClaims.some((claim) => normaliseAttribute(claim.attribute) === target);
  });
  const propertyEdges = state.edges.filter((edge) => {
    if (edge.fromId === property.id || edge.toId === property.id) return true;
    return Boolean(
      (edge.claimId && claimIds.has(edge.claimId)) ||
        (edge.sourceId && sourceIds.has(edge.sourceId)),
    );
  });

  return {
    property,
    claims,
    evidence,
    contradictions,
    hypotheses,
    hypothesesEvaluated,
    entityLinks,
    edges: propertyEdges,
    sources,
    missingAttributes,
    duplicateCandidates: entityLinks.filter((link) => link.status === "CANDIDATE"),
  };
}

// ============================================================
// HUMAN CORRECTION WORKFLOWS
// ============================================================

export interface ClaimCorrectionResult {
  claim: PropertyClaim;
  correction: CorrectionRecord;
  source: SourceRecord;
}

type AttributeKind = PropertyClaim["valueType"];

function parseCorrectedValue(raw: unknown, original: PropertyClaim): AttributeValue {
  if (raw === undefined) {
    throw new TectumInputError("A corrected value is required.");
  }
  if (original.valueType === "number") {
    const numeric = typeof raw === "number" ? raw : Number(String(raw).replace(/,/g, ""));
    if (!Number.isFinite(numeric)) {
      throw new TectumInputError(`Attribute "${original.attribute}" requires a finite number.`);
    }
    return numeric;
  }
  if (original.valueType === "boolean") {
    if (typeof raw === "boolean") return raw;
    const lowered = String(raw).trim().toLowerCase();
    if (lowered === "true" || lowered === "yes" || lowered === "1") return true;
    if (lowered === "false" || lowered === "no" || lowered === "0") return false;
    throw new TectumInputError(`Attribute "${original.attribute}" requires true or false.`);
  }
  if (original.valueType === "null") {
    if (raw === null || raw === "") return null;
    return String(raw).trim().slice(0, 2_000);
  }
  if (raw === null) return null;
  const stringValue = String(raw).trim();
  if (!stringValue) throw new TectumInputError("A corrected value is required.");
  return stringValue.slice(0, 2_000);
}

function valueTypeFor(value: AttributeValue): AttributeKind {
  if (value === null) return "null";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

export async function applyClaimCorrection(
  userId: string,
  actor: string,
  input: {
    claimId: string;
    correctedValue: unknown;
    reason: string;
    system?: string;
    unit?: string;
    currency?: string;
  },
): Promise<ClaimCorrectionResult> {
  const claimId = requiredText(input.claimId, "Claim id", 120, 4);
  const reason = requiredText(input.reason, "Correction reason", 2_000, 6);
  const actorName = requiredText(actor, "Actor", 120, 2);
  const system = input.system && input.system.trim().length > 0 ? input.system.trim() : undefined;
  if (system && !isTectumSystem(system)) throw new TectumInputError("Unknown intelligence system.");

  return mutateTectumState(userId, (state) => {
    const original = state.claims.find((claim) => claim.id === claimId);
    if (!original) throw new TectumInputError("Claim not found.");
    if (original.status !== "CURRENT") {
      throw new TectumInputError("Only current claims can be corrected. Review its history before creating another version.");
    }
    const correctedValue = parseCorrectedValue(input.correctedValue, original);
    if (valuesEqual(original.value, correctedValue)) {
      throw new TectumInputError("The corrected value matches the existing current claim.");
    }

    const now = nowIso();
    const sourceId = randomUUID();
    const observationId = randomUUID();
    const correctionId = randomUUID();
    const newClaimId = randomUUID();
    const unit = input.unit?.trim() ? cleanText(input.unit, 40) : original.unit;
    const currency = input.currency?.trim() ? cleanText(input.currency, 12) : original.currency;

    const source: SourceRecord = {
      id: sourceId,
      providerId: "human-correction",
      title: `Approved human correction — ${original.attribute}`,
      publisher: actorName,
      jurisdiction: original.jurisdiction,
      sourceClass: "USER_ASSERTION",
      sourceKind: "USER_NOTE",
      hasPrimaryDocument: false,
      retrievedAt: now,
      accessMethod: "USER_ENTRY",
      notes: reason,
    };
    const observation = {
      id: observationId,
      sourceId,
      propertyId: original.propertyId,
      jurisdiction: original.jurisdiction,
      receivedAt: now,
      attributeCount: 1,
      rawExcerpt: `${original.attribute}: ${String(original.value)} → ${String(correctedValue)} (approved correction)`,
    };
    const correction: CorrectionRecord = {
      id: correctionId,
      targetType: "CLAIM",
      targetId: original.id,
      propertyId: original.propertyId,
      reason,
      previousValue: original.value,
      correctedValue,
      sourceId,
      createdClaimId: newClaimId,
      requestedBy: actorName,
      system: system as TectumSystem | undefined,
      status: "APPLIED",
      createdAt: now,
    };
    const newClaim: PropertyClaim = {
      id: newClaimId,
      propertyId: original.propertyId,
      jurisdiction: original.jurisdiction,
      attribute: original.attribute,
      domain: original.domain,
      value: correctedValue,
      valueType: valueTypeFor(correctedValue),
      unit,
      currency,
      sourceId,
      observationId,
      sourceClass: "USER_ASSERTION",
      level: "VERIFIED",
      qualityScore: 1,
      classificationRationale:
        "Approved human correction recorded as trusted knowledge after explicit review; the prior claim and provenance were preserved and superseded, not deleted.",
      effectiveFrom: original.effectiveFrom ?? now,
      effectiveTo: original.effectiveTo,
      asOf: now,
      recordedAt: now,
      status: "CURRENT",
      supersedesId: original.id,
      correctionId,
      contradictoryClaimIds: [],
      independentSourceIds: [sourceId],
      preferred: true,
      notes: `Human correction approved by ${actorName}. Reason: ${reason}`,
    };

    original.status = "SUPERSEDED";
    original.supersededById = newClaimId;
    original.preferred = false;
    for (const other of state.claims) {
      if (
        other.id !== original.id &&
        other.id !== newClaimId &&
        other.propertyId === original.propertyId &&
        normaliseAttribute(other.attribute) === normaliseAttribute(original.attribute) &&
        other.status === "CURRENT"
      ) {
        other.preferred = false;
      }
    }
    for (const contradiction of state.contradictions) {
      if (
        contradiction.status !== "RESOLVED" &&
        (contradiction.claimA.id === original.id || contradiction.claimB.id === original.id)
      ) {
        contradiction.status = "RESOLVED";
        contradiction.preferredClaimId = newClaimId;
        contradiction.resolution = `Resolved by approved human correction ${correctionId}. ${reason}`;
        contradiction.resolvedAt = now;
        contradiction.updatedAt = now;
        if (!contradiction.evidenceIds.includes(newClaimId)) {
          contradiction.evidenceIds.push(newClaimId);
        }
      }
    }

    state.sources.push(source);
    state.observations.push(observation);
    state.claims.push(newClaim);
    state.corrections.push(correction);

    recordAudit(state, {
      type: "CORRECTION_APPLIED",
      entityType: "claim",
      entityId: original.id,
      actor: actorName,
      system: system as TectumSystem | undefined,
      summary: `Corrected ${original.attribute} on property ${original.propertyId}. Prior value preserved as superseded.`,
      details: {
        previousValue: original.value,
        correctedValue,
        newClaimId,
        correctionId,
        reason,
      },
    });
    recordAudit(state, {
      type: "CLAIM_RECORDED",
      entityType: "claim",
      entityId: newClaimId,
      actor: actorName,
      system: system as TectumSystem | undefined,
      summary: `Recorded corrected current claim for ${original.attribute}.`,
      details: { supersedesId: original.id, correctionId },
    });

    return { claim: newClaim, correction, source };
  });
}

export async function applyEvidenceCorrection(
  userId: string,
  actor: string,
  input: {
    evidenceId: string;
    correctedClaim: string;
    reason: string;
    system?: string;
  },
): Promise<{ evidence: ResearchEvidenceItem; correction: CorrectionRecord; source: SourceRecord }> {
  const evidenceId = requiredText(input.evidenceId, "Evidence id", 120, 4);
  const correctedClaim = requiredText(input.correctedClaim, "Corrected evidence statement", 4_000, 6);
  const reason = requiredText(input.reason, "Correction reason", 2_000, 6);
  const actorName = requiredText(actor, "Actor", 120, 2);
  const system = input.system && input.system.trim().length > 0 ? input.system.trim() : undefined;
  if (system && !isTectumSystem(system)) throw new TectumInputError("Unknown intelligence system.");

  return mutateTectumState(userId, (state) => {
    const original = state.evidence.find((item) => item.id === evidenceId);
    if (!original) throw new TectumInputError("Evidence item not found.");
    if (original.notes?.toLowerCase().includes("superseded by correction")) {
      throw new TectumInputError("This evidence item has already been corrected.");
    }
    const now = nowIso();
    const sourceId = randomUUID();
    const correctionId = randomUUID();
    const newEvidenceId = randomUUID();
    const source: SourceRecord = {
      id: sourceId,
      providerId: "human-correction",
      title: `Approved evidence correction — ${original.attribute ?? original.subjectType}`,
      publisher: actorName,
      jurisdiction: original.jurisdiction,
      sourceClass: "USER_ASSERTION",
      sourceKind: "USER_NOTE",
      hasPrimaryDocument: false,
      retrievedAt: now,
      accessMethod: "USER_ENTRY",
      notes: reason,
    };
    const evidence: ResearchEvidenceItem = {
      ...original,
      id: newEvidenceId,
      claim: correctedClaim,
      sourceId,
      sourceClass: "USER_ASSERTION",
      level: "VERIFIED",
      qualityScore: 1,
      classificationRationale:
        "Approved human correction of a research evidence statement. The original evidence remains retained with its supersession note.",
      recordedAt: now,
      freshness: "CURRENT",
      contradictionIds: [],
      independentSourceIds: [sourceId],
      notes: `Corrected by ${actorName}. Reason: ${reason}. Supersedes evidence ${original.id}.`,
    };
    original.notes = `${original.notes ? `${original.notes} ` : ""}Superseded by correction ${correctionId} (${newEvidenceId}).`;
    const correction: CorrectionRecord = {
      id: correctionId,
      targetType: "EVIDENCE",
      targetId: original.id,
      propertyId: original.propertyId,
      reason,
      previousValue: original.claim,
      correctedValue: correctedClaim,
      sourceId,
      requestedBy: actorName,
      system: system as TectumSystem | undefined,
      status: "APPLIED",
      createdAt: now,
    };
    state.sources.push(source);
    state.evidence.push(evidence);
    state.corrections.push(correction);
    recordAudit(state, {
      type: "CORRECTION_APPLIED",
      entityType: "evidence",
      entityId: original.id,
      actor: actorName,
      system: system as TectumSystem | undefined,
      summary: `Corrected evidence statement ${original.id}; original retained.`,
      details: { newEvidenceId, correctionId, reason },
    });
    return { evidence, correction, source };
  });
}

export async function resolveContradiction(
  userId: string,
  actor: string,
  contradictionId: string,
  input: {
    status: "REVIEWED" | "RESOLVED";
    resolution: string;
    preferredClaimId?: string;
  },
): Promise<Contradiction> {
  const id = requiredText(contradictionId, "Contradiction id", 120, 4);
  const status = input.status;
  if (status !== "REVIEWED" && status !== "RESOLVED") {
    throw new TectumInputError("Resolution status must be REVIEWED or RESOLVED.");
  }
  const resolution = requiredText(input.resolution, "Resolution", 2_000, 4);
  const actorName = requiredText(actor, "Actor", 120, 2);
  const preferredClaimId = input.preferredClaimId
    ? requiredText(input.preferredClaimId, "Preferred claim id", 120, 4)
    : undefined;

  return mutateTectumState(userId, (state) => {
    const contradiction = state.contradictions.find((item) => item.id === id);
    if (!contradiction) throw new TectumInputError("Contradiction not found.");
    if (contradiction.status === "RESOLVED") {
      throw new TectumInputError("This contradiction is already resolved.");
    }
    if (preferredClaimId) {
      if (preferredClaimId !== contradiction.claimA.id && preferredClaimId !== contradiction.claimB.id) {
        throw new TectumInputError("The preferred claim must be one of the two conflicting claims.");
      }
      if (status !== "RESOLVED") {
        throw new TectumInputError("A preferred claim can only be recorded when the contradiction is RESOLVED.");
      }
      for (const claim of state.claims) {
        if (claim.id === contradiction.claimA.id || claim.id === contradiction.claimB.id) {
          claim.preferred = claim.id === preferredClaimId;
        }
      }
    }
    const now = nowIso();
    contradiction.status = status;
    contradiction.resolution = resolution;
    contradiction.preferredClaimId = preferredClaimId;
    contradiction.resolvedAt = status === "RESOLVED" ? now : undefined;
    contradiction.updatedAt = now;
    recordAudit(state, {
      type: "CONTRADICTION_RESOLVED",
      entityType: "contradiction",
      entityId: contradiction.id,
      actor: actorName,
      summary: `${status === "RESOLVED" ? "Resolved" : "Reviewed"} contradiction on ${contradiction.attribute}. Both original positions remain preserved.`,
      details: { status, resolution, preferredClaimId },
    });
    return contradiction;
  });
}

// ============================================================
// HYPOTHESIS LIFECYCLE
// ============================================================

function validateEvidenceReferences(
  ids: string[],
  state: TectumState,
  field: string,
): string[] {
  const known = new Set<string>([
    ...state.evidence.map((item) => item.id),
    ...state.claims.map((item) => item.id),
  ]);
  const cleaned = Array.from(new Set(ids.map((id) => cleanText(id, 120)).filter(Boolean)));
  const missing = cleaned.filter((id) => !known.has(id));
  if (missing.length > 0) {
    throw new TectumInputError(
      `${field} references unknown evidence or claim id(s): ${missing.join(", ")}.`,
    );
  }
  return cleaned;
}

function parseStringArray(value: unknown, maxItems: number, maxLength: number): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new TectumInputError("Expected an array of text values.");
  return value
    .map((item) => cleanText(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function parsePredictions(value: unknown): HypothesisPrediction[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new TectumInputError("Predictions must be an array.");
  return value.slice(0, 12).map((raw) => {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const statement = requiredText(item.statement, "Prediction statement", 800, 4);
    return {
      id: cleanText(item.id, 80) || randomUUID(),
      statement,
      expectedBy: cleanText(item.expectedBy, 80) || undefined,
      status: "UNTESTED" as const,
      evidenceIds: Array.isArray(item.evidenceIds)
        ? (item.evidenceIds as unknown[]).map((id) => cleanText(id, 120)).filter(Boolean)
        : [],
    };
  });
}

export async function createHypothesis(
  userId: string,
  actor: string,
  input: {
    title: string;
    proposition: string;
    system: string;
    kind?: Hypothesis["kind"];
    jurisdiction?: string;
    propertyId?: string;
    assumptions?: unknown;
    supportingEvidenceIds?: unknown;
    contradictingEvidenceIds?: unknown;
    predictions?: unknown;
    nextTests?: unknown;
    rationale?: string;
  },
): Promise<{ hypothesis: Hypothesis; evaluation: HypothesisEvaluation }> {
  const title = requiredText(input.title, "Hypothesis title", 180, 4);
  const proposition = requiredText(input.proposition, "Hypothesis proposition", 4_000, 8);
  const actorName = requiredText(actor, "Actor", 120, 2);
  if (!isTectumSystem(input.system)) throw new TectumInputError("A valid intelligence system is required.");
  const system = input.system;
  const kind = input.kind ?? "HYPOTHESIS";
  if (!["HYPOTHESIS", "THEORY", "ESTIMATE", "PREDICTION"].includes(kind)) {
    throw new TectumInputError("Invalid hypothesis kind.");
  }
  const jurisdiction = optionalJurisdiction(input.jurisdiction);
  const propertyId = input.propertyId ? cleanText(input.propertyId, 120) : undefined;

  return mutateTectumState(userId, (state) => {
    if (propertyId && !state.properties.some((property) => property.id === propertyId)) {
      throw new TectumInputError("Property not found for this hypothesis.");
    }
    const assumptions = parseStringArray(input.assumptions, 20, 600) ?? [];
    const supporting = validateEvidenceReferences(
      parseStringArray(input.supportingEvidenceIds, 80, 120) ?? [],
      state,
      "Supporting evidence",
    );
    const contradicting = validateEvidenceReferences(
      parseStringArray(input.contradictingEvidenceIds, 80, 120) ?? [],
      state,
      "Contradicting evidence",
    );
    const predictions = parsePredictions(input.predictions) ?? [];
    const property = propertyId ? state.properties.find((item) => item.id === propertyId) : undefined;
    const currentClaims = property
      ? state.claims.filter((claim) => claim.propertyId === property.id && claim.status === "CURRENT")
      : [];
    const missingAttributes = property
      ? STANDARD_ATTRIBUTE_KEYS.filter((key) => {
          const target = normaliseAttribute(key);
          return !currentClaims.some((claim) => normaliseAttribute(claim.attribute) === target);
        })
      : [];
    const suppliedTests = parseStringArray(input.nextTests, 12, 600);
    const nextTests =
      suppliedTests && suppliedTests.length > 0
        ? suppliedTests
        : buildSuggestedTests({
            proposition,
            evidenceIds: [...supporting, ...contradicting],
            propertyMissingAttributes: missingAttributes,
            predictions,
          });
    const now = nowIso();
    const hypothesis: Hypothesis = {
      id: randomUUID(),
      propertyId,
      jurisdiction: jurisdiction ?? property?.jurisdiction,
      system,
      kind,
      title,
      status: "OPEN",
      currentVersion: 1,
      versions: [
        {
          version: 1,
          proposition,
          assumptions,
          supportingEvidenceIds: supporting,
          contradictingEvidenceIds: contradicting,
          predictions,
          nextTests,
          rationale: cleanText(input.rationale, 2_000) || undefined,
          createdBy: actorName,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    state.hypotheses.push(hypothesis);
    recordAudit(state, {
      type: "HYPOTHESIS_CREATED",
      entityType: "hypothesis",
      entityId: hypothesis.id,
      actor: actorName,
      system,
      summary: `Created ${kind.toLowerCase()}: ${title}`,
      details: { propertyId, supporting: supporting.length, contradicting: contradicting.length },
    });
    const [evaluation] = evaluateHypotheses([hypothesis], state);
    return { hypothesis, evaluation };
  });
}

export async function reviseHypothesis(
  userId: string,
  actor: string,
  hypothesisId: string,
  input: {
    changeReason: string;
    status?: Hypothesis["status"];
    proposition?: string;
    assumptions?: unknown;
    supportingEvidenceIds?: unknown;
    contradictingEvidenceIds?: unknown;
    predictions?: unknown;
    nextTests?: unknown;
    rationale?: string;
  },
): Promise<{ hypothesis: Hypothesis; evaluation: HypothesisEvaluation }> {
  const id = requiredText(hypothesisId, "Hypothesis id", 120, 4);
  const changeReason = requiredText(input.changeReason, "Change reason", 2_000, 6);
  const actorName = requiredText(actor, "Actor", 120, 2);
  const status = input.status;
  if (status && !["OPEN", "ACCEPTED_FOR_TEST", "SUPERSEDED", "REJECTED"].includes(status)) {
    throw new TectumInputError("Invalid hypothesis status.");
  }

  return mutateTectumState(userId, (state) => {
    const hypothesis = state.hypotheses.find((item) => item.id === id);
    if (!hypothesis) throw new TectumInputError("Hypothesis not found.");
    const current = hypothesis.versions.find((version) => version.version === hypothesis.currentVersion);
    if (!current) throw new TectumInputError("Current hypothesis version is missing.");
    const proposition = input.proposition !== undefined
      ? requiredText(input.proposition, "Hypothesis proposition", 4_000, 8)
      : undefined;
    const assumptions = parseStringArray(input.assumptions, 20, 600);
    const supporting =
      input.supportingEvidenceIds !== undefined
        ? validateEvidenceReferences(
            parseStringArray(input.supportingEvidenceIds, 80, 120) ?? [],
            state,
            "Supporting evidence",
          )
        : undefined;
    const contradicting =
      input.contradictingEvidenceIds !== undefined
        ? validateEvidenceReferences(
            parseStringArray(input.contradictingEvidenceIds, 80, 120) ?? [],
            state,
            "Contradicting evidence",
          )
        : undefined;
    const predictions = parsePredictions(input.predictions);
    if (predictions) {
      for (const prediction of predictions) {
        prediction.evidenceIds = validateEvidenceReferences(
          prediction.evidenceIds,
          state,
          "Prediction evidence",
        );
      }
    }
    const nextTests = parseStringArray(input.nextTests, 12, 600);
    const version = nextVersion(hypothesis, {
      changeReason,
      createdBy: actorName,
      proposition,
      assumptions,
      supportingEvidenceIds: supporting,
      contradictingEvidenceIds: contradicting,
      predictions,
      nextTests,
      rationale: input.rationale !== undefined ? cleanText(input.rationale, 2_000) : undefined,
    });
    hypothesis.versions.push(version);
    hypothesis.currentVersion = version.version;
    if (status) hypothesis.status = status;
    hypothesis.updatedAt = nowIso();
    recordAudit(state, {
      type: "HYPOTHESIS_REVISED",
      entityType: "hypothesis",
      entityId: hypothesis.id,
      actor: actorName,
      system: hypothesis.system,
      summary: `Revised hypothesis to v${version.version}: ${changeReason.slice(0, 140)}`,
      details: { previousVersion: version.version - 1, newVersion: version.version, status: hypothesis.status },
    });
    const [evaluation] = evaluateHypotheses([hypothesis], state);
    return { hypothesis, evaluation };
  });
}

export async function updatePrediction(
  userId: string,
  actor: string,
  hypothesisId: string,
  predictionId: string,
  input: {
    status: HypothesisPrediction["status"];
    note?: string;
    evidenceIds?: unknown;
  },
): Promise<{ hypothesis: Hypothesis; evaluation: HypothesisEvaluation }> {
  const id = requiredText(hypothesisId, "Hypothesis id", 120, 4);
  const predictionKey = requiredText(predictionId, "Prediction id", 120, 2);
  const actorName = requiredText(actor, "Actor", 120, 2);
  const allowed: HypothesisPrediction["status"][] = ["UNTESTED", "CONFIRMED", "REFUTED", "INCONCLUSIVE"];
  if (!allowed.includes(input.status)) throw new TectumInputError("Invalid prediction status.");

  return mutateTectumState(userId, (state) => {
    const hypothesis = state.hypotheses.find((item) => item.id === id);
    if (!hypothesis) throw new TectumInputError("Hypothesis not found.");
    const current = hypothesis.versions.find((version) => version.version === hypothesis.currentVersion);
    if (!current) throw new TectumInputError("Current hypothesis version is missing.");
    const prediction = current.predictions.find((item) => item.id === predictionKey);
    if (!prediction) throw new TectumInputError("Prediction not found in current version.");
    const evidenceIds =
      input.evidenceIds !== undefined
        ? validateEvidenceReferences(
            parseStringArray(input.evidenceIds, 80, 120) ?? [],
            state,
            "Prediction evidence",
          )
        : prediction.evidenceIds;
    const now = nowIso();
    const predictions = current.predictions.map((item) =>
      item.id === predictionKey
        ? {
            ...item,
            status: input.status,
            note: input.note !== undefined ? cleanText(input.note, 1_000) : item.note,
            evidenceIds,
            evaluatedAt: now,
          }
        : item,
    );
    const version = nextVersion(hypothesis, {
      changeReason: `Prediction evaluated as ${input.status}: ${prediction.statement.slice(0, 120)}`,
      createdBy: actorName,
      predictions,
    });
    hypothesis.versions.push(version);
    hypothesis.currentVersion = version.version;
    hypothesis.updatedAt = now;
    recordAudit(state, {
      type: "PREDICTION_EVALUATED",
      entityType: "hypothesis",
      entityId: hypothesis.id,
      actor: actorName,
      system: hypothesis.system,
      summary: `Prediction marked ${input.status} in v${version.version}.`,
      details: { predictionId: predictionKey, status: input.status, newVersion: version.version },
    });
    const [evaluation] = evaluateHypotheses([hypothesis], state);
    return { hypothesis, evaluation };
  });
}

// ============================================================
// FEEDBACK AND CONTINUOUS LEARNING BENCHMARK
// ============================================================

export async function recordResearchFeedback(
  userId: string,
  actor: string,
  input: {
    system: string;
    query: string;
    targetType: ResearchFeedback["targetType"];
    targetId?: string;
    outcome: FeedbackOutcome;
    jurisdiction?: string;
    notes: string;
    correctionId?: string;
    evidenceId?: string;
  },
): Promise<ResearchFeedback> {
  const actorName = requiredText(actor, "Actor", 120, 2);
  if (!isTectumSystem(input.system)) throw new TectumInputError("A valid intelligence system is required.");
  const system = input.system;
  const query = requiredText(input.query, "Query", 500, 2);
  const notes = requiredText(input.notes, "Feedback notes", 2_000, 2);
  const targetTypes: ResearchFeedback["targetType"][] = ["claim", "hypothesis", "property", "provider", "general"];
  if (!targetTypes.includes(input.targetType)) throw new TectumInputError("Invalid feedback target type.");
  const outcomes: FeedbackOutcome[] = ["CONFIRMED", "REFUTED", "MISSING_EVIDENCE", "CORRECTION_ACCEPTED"];
  if (!outcomes.includes(input.outcome)) throw new TectumInputError("Invalid feedback outcome.");
  const jurisdiction = optionalJurisdiction(input.jurisdiction);

  return mutateTectumState(userId, (state) => {
    const feedback: ResearchFeedback = {
      id: randomUUID(),
      system,
      query,
      targetType: input.targetType,
      targetId: input.targetId ? cleanText(input.targetId, 120) : undefined,
      outcome: input.outcome,
      jurisdiction,
      notes,
      correctionId: input.correctionId ? cleanText(input.correctionId, 120) : undefined,
      evidenceId: input.evidenceId ? cleanText(input.evidenceId, 120) : undefined,
      actioned: false,
      createdAt: nowIso(),
    };
    state.feedback.push(feedback);
    recordAudit(state, {
      type: "FEEDBACK_RECORDED",
      entityType: "research_feedback",
      entityId: feedback.id,
      actor: actorName,
      system,
      summary: `Recorded ${feedback.outcome} feedback for ${feedback.targetType}.`,
      details: { targetId: feedback.targetId, query, notes },
    });
    return feedback;
  });
}

export async function runBenchmark(userId: string, askedBy: string): Promise<BenchmarkRecord> {
  const actorName = requiredText(askedBy, "Actor", 120, 2);
  return mutateTectumState(userId, (state) => {
    const outcomes: Record<FeedbackOutcome, number> = {
      CONFIRMED: 0,
      REFUTED: 0,
      MISSING_EVIDENCE: 0,
      CORRECTION_ACCEPTED: 0,
    };
    for (const item of state.feedback) outcomes[item.outcome] += 1;
    const currentClaims = state.claims.filter((claim) => claim.status === "CURRENT");
    const levels = normaliseBenchmarkLevels(currentClaims);
    const scored = [...currentClaims, ...state.evidence];
    const evidenceQualityIndex =
      scored.length === 0
        ? 0
        : Math.round(
            (scored.reduce((sum, item) => sum + item.qualityScore, 0) / scored.length) * 100,
          ) / 100;
    const notes = [
      "Benchmark metrics are derived only from evidence, corrections, hypotheses and feedback stored in this workspace.",
      "A high prediction accuracy or quality index reflects only tested records and does not establish complete market coverage.",
    ];
    if (state.sources.length === 0) {
      notes.push("No authorised source records are present yet; coverage gaps are reported explicitly rather than estimated.");
    }
    if (!state.feedback.some((item) => item.actioned)) {
      notes.push("Feedback response rate measures feedback volume against logged knowledge queries; actioned feedback is tracked separately.");
    }
    const benchmark: BenchmarkRecord = {
      id: randomUUID(),
      createdAt: nowIso(),
      askedBy: actorName,
      feedbackTotal: state.feedback.length,
      outcomeCounts: outcomes,
      correctionsApplied: state.corrections.length,
      openCorrections: 0,
      openContradictions: state.contradictions.filter((item) => item.status === "OPEN").length,
      resolvedContradictions: state.contradictions.filter((item) => item.status === "RESOLVED").length,
      verifiedClaims: levels.VERIFIED,
      corroboratedClaims: levels.CORROBORATED,
      indicativeClaims: levels.INDICATIVE,
      assumedClaims: levels.ASSUMED,
      unknownClaims: levels.UNKNOWN,
      hypothesesActive: state.hypotheses.filter(
        (item) => item.status === "OPEN" || item.status === "ACCEPTED_FOR_TEST",
      ).length,
      hypothesesRevised: state.hypotheses.filter((item) => item.versions.length > 1).length,
      predictionAccuracy: predictionAccuracy(state.hypotheses),
      feedbackResponseRate: state.queries.length === 0
        ? 0
        : Math.round((state.feedback.length / state.queries.length) * 100) / 100,
      evidenceQualityIndex,
      notes,
    };
    state.benchmarks.push(benchmark);
    if (state.benchmarks.length > 200) {
      state.benchmarks.splice(0, state.benchmarks.length - 200);
    }
    recordAudit(state, {
      type: "BENCHMARK_CREATED",
      entityType: "learning_benchmark",
      entityId: benchmark.id,
      actor: actorName,
      summary: `Learning benchmark generated: quality index ${benchmark.evidenceQualityIndex}, ${benchmark.openContradictions} open contradiction(s).`,
      details: { feedbackTotal: benchmark.feedbackTotal, predictionAccuracy: benchmark.predictionAccuracy },
    });
    return benchmark;
  });
}

export async function listBenchmarks(userId: string): Promise<BenchmarkRecord[]> {
  const state = await readTectumState(userId);
  return [...state.benchmarks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listCorrections(userId: string): Promise<CorrectionRecord[]> {
  const state = await readTectumState(userId);
  return [...state.corrections].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listContradictions(userId: string): Promise<Contradiction[]> {
  const state = await readTectumState(userId);
  return [...state.contradictions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listHypotheses(userId: string): Promise<Array<Hypothesis & { evaluation: HypothesisEvaluation }>> {
  const state = await readTectumState(userId);
  const evaluations = evaluateHypotheses(state.hypotheses, state);
  const evaluated = state.hypotheses.map((hypothesis, index) => ({
    ...hypothesis,
    evaluation: evaluations[index],
  }));
  return evaluated.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listResearchEvidence(userId: string): Promise<ResearchEvidenceItem[]> {
  const state = await readTectumState(userId);
  return [...state.evidence].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

export async function listFeedback(userId: string): Promise<ResearchFeedback[]> {
  const state = await readTectumState(userId);
  return [...state.feedback].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function attributeLabel(attribute: string): string {
  return ATTRIBUTE_MAP[normaliseAttribute(attribute)]?.label ?? attribute.replace(/_/g, " ");
}
