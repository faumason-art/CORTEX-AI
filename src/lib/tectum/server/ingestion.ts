import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { EvidenceLevel } from "../../cortex/core";
import type {
  AttributeValue,
  Contradiction,
  ResearchEvidenceItem,
  CoverageProviderView,
  CoverageReport,
  IngestionJob,
  JobStage,
  JobType,
  KnowledgeDomain,
  PropertyClaim,
  PropertyEntity,
  SourceClass,
  SourceKind,
  SourceRecord,
  TectumJurisdiction,
  TectumState,
  TectumSystem,
  RawObservation,
  PropertyIdentifier,
} from "../types";
import { parseCsv, CSV_MAX_CHARS, CSV_MAX_ROWS } from "../csv";
import { getProvider, SOURCE_PROVIDERS } from "../catalog";
import {
  ATTRIBUTE_MAP,
  addressTokens,
  attributeDomain,
  classifySourceKind,
  compareClaims,
  classifyEvidence,
  evidenceWeight,
  freshnessStatus,
  hasPrimaryDocument,
  normaliseAddress,
  normaliseAttributeKey,
  normaliseCsvDate,
  normaliseJurisdiction,
  parseAttributeValue,
  sourceClassFromProvider,
  STANDARD_ATTRIBUTE_KEYS,
  tokenSimilarity,
  valuesEqual,
} from "../evidence";
import { clearJobInput, mutateTectumState, nowIso, readTectumState, recordAudit } from "./store";
import { ProviderBlockedError } from "./errors";

export { ProviderBlockedError };
export class TectumInputError extends Error {}

const MAX_JOB_ERRORS = 80;
const ROW_BATCH_SIZE = 25;
const SOURCE_EXCERPT_LIMIT = 360;
const CASE_INSENSITIVE_LEVEL_ORDER: EvidenceLevel[] = ["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"];

const activeJobs = new Map<string, Promise<void>>();

function jobKey(userId: string, jobId: string): string {
  return `${userId}:${jobId}`;
}

function text(value: string | undefined, max = 1_000): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function pushJobError(job: IngestionJob, row: number | undefined, code: string, message: string) {
  if (job.errors.length >= MAX_JOB_ERRORS) return;
  job.errors.push({ row, code, message: message.slice(0, 800), at: nowIso() });
}

function setStage(job: IngestionJob, name: string, status: JobStage["status"], processed: number, total?: number, note?: string) {
  let stage = job.stages.find((candidate) => candidate.name === name);
  if (!stage) {
    stage = { name, status, processed };
    job.stages.push(stage);
  }
  stage.status = status;
  stage.processed = processed;
  if (total !== undefined) stage.total = total;
  if (note !== undefined) stage.note = note;
}

interface PreparedClaim {
  attribute: string;
  domain: KnowledgeDomain;
  value: AttributeValue;
  valueType: PropertyClaim["valueType"];
  unit?: string;
  currency?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  asOf?: string;
  notes?: string;
}

interface PreparedRow {
  rowNumber: number;
  providerId: string;
  sourceClass: SourceClass;
  sourceKind: SourceKind;
  jurisdiction: TectumJurisdiction;
  sourceTitle: string;
  publisher: string;
  sourceUrl?: string;
  sourcePublishedAt?: string;
  sourceRetrievedAt: string;
  sourceLicence?: string;
  sourceAccessMethod: SourceRecord["accessMethod"];
  sourceExcerpt?: string;
  canonicalAddress: string;
  addressNormalized: string;
  suburb?: string;
  city?: string;
  region?: string;
  postcode?: string;
  propertyType?: string;
  identifiers: PropertyIdentifier;
  claims: PreparedClaim[];
  rowExcerpt: string;
}

function rowDate(raw: string | undefined, field: string, required = false): string | undefined {
  const value = text(raw, 80);
  if (!value) {
    if (required) throw new TectumInputError(`${field} is required.`);
    return undefined;
  }
  const normalised = normaliseCsvDate(value);
  if (!normalised) throw new TectumInputError(`${field} must be an ISO date (YYYY-MM-DD).`);
  return normalised;
}

function sanitiseExcerpt(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, SOURCE_EXCERPT_LIMIT);
}

function prepareRow(
  cells: Record<string, string>,
  rowNumber: number,
  job: IngestionJob,
  fallbackNow: string,
): PreparedRow {
  const providerId = text(cells.provider_id, 80) ?? text(job.providerId, 80) ?? "manual-upload";
  const provider = getProvider(providerId);
  if (!provider && providerId !== "manual-upload") {
    throw new TectumInputError(`Unknown provider_id "${providerId}".`);
  }

  const jurisdiction = normaliseJurisdiction(text(cells.jurisdiction) ?? job.jurisdiction);
  if (!jurisdiction) throw new TectumInputError("jurisdiction must be NZ or AU.");
  if (provider && !provider.jurisdictions.includes(jurisdiction)) {
    throw new TectumInputError(`${provider.name} does not cover ${jurisdiction}.`);
  }

  const sourceClass = sourceClassFromProvider(providerId, text(cells.source_class));
  const sourceKind = classifySourceKind(providerId, "MANUAL_CSV");
  const sourceUrl = text(cells.source_url, 2_000);
  if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
    throw new TectumInputError("source_url must be an http(s) URL.");
  }
  if (provider?.docsUrl && sourceUrl && provider.id !== "manual-upload") {
    // A submitted source can point to any official/licensed page; only the
    // provider declaration is checked here, never the URL is fetched.
  }

  const sourceTitle = text(cells.source_title, 300) ?? `${provider?.name ?? "Authorised CSV upload"} — ${text(job.input?.csvFilename, 120) ?? "import"}`;
  const publisher = text(cells.publisher, 200) ?? provider?.name ?? "User-authorised upload";
  const sourcePublishedAt = rowDate(cells.published_at, "published_at");
  const sourceRetrievedAt = rowDate(cells.retrieved_at, "retrieved_at") ?? fallbackNow;
  const sourceLicence = text(cells.licence, 240) ?? provider?.licensing;

  const identifiers: PropertyIdentifier = {};
  const titleId = text(cells.title_id, 160);
  const valuationId = text(cells.valuation_id, 160);
  const parcelId = text(cells.parcel_id, 160);
  if (titleId) identifiers.titleId = titleId;
  if (valuationId) identifiers.valuationId = valuationId;
  if (parcelId) identifiers.parcelId = parcelId;

  const rawLat = text(cells.latitude, 40);
  const rawLng = text(cells.longitude, 40);
  if ((rawLat && !rawLng) || (!rawLat && rawLng)) {
    throw new TectumInputError("latitude and longitude must be provided together.");
  }
  if (rawLat && rawLng) {
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new TectumInputError("latitude or longitude is outside its valid range.");
    }
    identifiers.coordinate = { lat, lng };
  }

  const rawAddress = text(cells.address, 600);
  if (!rawAddress && !identifiers.titleId && !identifiers.valuationId && !identifiers.parcelId && !identifiers.coordinate) {
    throw new TectumInputError("Each row needs an address, title_id, valuation_id, parcel_id or coordinate.");
  }
  const canonicalAddress =
    rawAddress ??
    (identifiers.titleId
      ? `Title ${identifiers.titleId}`
      : identifiers.valuationId
        ? `Valuation ${identifiers.valuationId}`
        : identifiers.parcelId
          ? `Parcel ${identifiers.parcelId}`
          : `Coordinate ${identifiers.coordinate!.lat},${identifiers.coordinate!.lng}`);

  let rawCurrency = text(cells.currency, 8)?.toUpperCase();
  if (rawCurrency && !/^[A-Z]{3}$/.test(rawCurrency)) {
    throw new TectumInputError("currency must be a three-letter ISO code.");
  }
  const rawUnit = text(cells.unit, 24);
  const commonEffectiveFrom = rowDate(cells.effective_from, "effective_from");
  const commonEffectiveTo = rowDate(cells.effective_to, "effective_to");
  const commonAsOf = rowDate(cells.as_of, "as_of");
  const commonNotes = text(cells.notes, 1_000);

  const preparedClaims: PreparedClaim[] = [];
  const explicitAttribute = text(cells.attribute, 80);
  if (explicitAttribute) {
    const attribute = normaliseAttributeKey(explicitAttribute);
    if (!attribute) throw new TectumInputError("attribute could not be normalised.");
    const parsed = parseAttributeValue(attribute, cells.value);
    if (!parsed.ok) throw new TectumInputError(parsed.error);
    preparedClaims.push({
      attribute,
      domain: attributeDomain(attribute),
      value: parsed.value,
      valueType: parsed.valueType,
      unit: rawUnit ?? parsed.unit,
      currency: rawCurrency,
      effectiveFrom: commonEffectiveFrom,
      effectiveTo: commonEffectiveTo,
      asOf: text(cells.as_of, 40) ?? commonAsOf ?? sourcePublishedAt,
      notes: commonNotes,
    });
  } else {
    for (const attribute of STANDARD_ATTRIBUTE_KEYS) {
      const raw = cells[attribute];
      if (raw === undefined || String(raw).trim() === "") continue;
      const parsed = parseAttributeValue(attribute, raw);
      if (!parsed.ok) throw new TectumInputError(parsed.error);
      preparedClaims.push({
        attribute,
        domain: attributeDomain(attribute),
        value: parsed.value,
        valueType: parsed.valueType,
        unit: rawUnit ?? parsed.unit,
        currency: rawCurrency,
        effectiveFrom: commonEffectiveFrom,
        effectiveTo: commonEffectiveTo,
        asOf: commonAsOf ?? sourcePublishedAt,
        notes: commonNotes,
      });
    }
  }
  if (preparedClaims.length === 0) {
    throw new TectumInputError("The row contains no recognised property attribute. Use attribute/value or a standard attribute column.");
  }

  return {
    rowNumber,
    providerId,
    sourceClass,
    sourceKind,
    jurisdiction,
    sourceTitle,
    publisher,
    sourceUrl,
    sourcePublishedAt,
    sourceRetrievedAt,
    sourceLicence,
    sourceAccessMethod: providerId === "manual-upload" ? "USER_ENTRY" : "MANUAL_CSV",
    sourceExcerpt: sanitiseExcerpt(`${sourceTitle} — ${publisher}`),
    canonicalAddress,
    addressNormalized: normaliseAddress(canonicalAddress),
    suburb: text(cells.suburb, 160),
    city: text(cells.city, 160),
    region: text(cells.region, 160),
    postcode: text(cells.postcode, 20),
    propertyType: text(cells.property_type, 120),
    identifiers,
    claims: preparedClaims,
    rowExcerpt: sanitiseExcerpt(Object.entries(cells).filter(([, value]) => value).map(([key, value]) => `${key}=${value}`).join("; ")),
  };
}

function sourceChecksum(row: PreparedRow): string {
  return createHash("sha256")
    .update([row.providerId, row.sourceUrl ?? "", row.sourceTitle, row.sourcePublishedAt ?? "", row.sourceRetrievedAt].join("|"))
    .digest("hex")
    .slice(0, 32);
}

function findOrCreateSource(state: TectumState, row: PreparedRow): { source: SourceRecord; created: boolean } {
  const checksum = sourceChecksum(row);
  const existing = state.sources.find(
    (source) =>
      source.checksum === checksum &&
      source.providerId === row.providerId &&
      source.jurisdiction === row.jurisdiction,
  );
  if (existing) return { source: existing, created: false };
  const source: SourceRecord = {
    id: randomUUID(),
    providerId: row.providerId,
    title: row.sourceTitle,
    publisher: row.publisher,
    url: row.sourceUrl,
    jurisdiction: row.jurisdiction,
    sourceClass: row.sourceClass,
    sourceKind: row.sourceKind,
    hasPrimaryDocument: hasPrimaryDocument(row.sourceClass, row.providerId),
    publishedAt: row.sourcePublishedAt,
    retrievedAt: row.sourceRetrievedAt,
    licence: row.sourceLicence,
    checksum,
    accessMethod: row.sourceAccessMethod,
    excerpt: row.sourceExcerpt,
    notes: "Ingested from an authorised CSV import; original row observations are retained.",
  };
  state.sources.push(source);
  return { source, created: true };
}

function findMatchingProperty(state: TectumState, row: PreparedRow): PropertyEntity | undefined {
  const sameJurisdiction = state.properties.filter((property) => property.jurisdiction === row.jurisdiction);
  for (const property of sameJurisdiction) {
    const identities = property.identifiers;
    if (row.identifiers.titleId && identities.titleId &&
      row.identifiers.titleId.toLowerCase() === identities.titleId.toLowerCase()) return property;
    if (row.identifiers.valuationId && identities.valuationId &&
      row.identifiers.valuationId.toLowerCase() === identities.valuationId.toLowerCase()) return property;
    if (row.identifiers.parcelId && identities.parcelId &&
      row.identifiers.parcelId.toLowerCase() === identities.parcelId.toLowerCase()) return property;
    if (identities.coordinate && row.identifiers.coordinate) {
      const distance = metresBetween(identities.coordinate, row.identifiers.coordinate);
      if (distance <= 8) return property;
    }
  }
  const exactAddress = sameJurisdiction.find(
    (property) =>
      property.addressNormalized === row.addressNormalized ||
      property.aliases.some((alias) => normaliseAddress(alias) === row.addressNormalized),
  );
  return exactAddress;
}

function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const latKm = (a.lat - b.lat) * 111.32;
  const lngKm = (a.lng - b.lng) * 111.32 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.round(Math.hypot(latKm, lngKm) * 1_000);
}

function enrichEntityMetadata(entity: PropertyEntity, row: PreparedRow): void {
  if (!entity.suburb && row.suburb) entity.suburb = row.suburb;
  if (!entity.city && row.city) entity.city = row.city;
  if (!entity.region && row.region) entity.region = row.region;
  if (!entity.postcode && row.postcode) entity.postcode = row.postcode;
  if (!entity.propertyType && row.propertyType) entity.propertyType = row.propertyType;
  if (!entity.identifiers.titleId && row.identifiers.titleId) entity.identifiers.titleId = row.identifiers.titleId;
  if (!entity.identifiers.valuationId && row.identifiers.valuationId) entity.identifiers.valuationId = row.identifiers.valuationId;
  if (!entity.identifiers.parcelId && row.identifiers.parcelId) entity.identifiers.parcelId = row.identifiers.parcelId;
  if (!entity.identifiers.coordinate && row.identifiers.coordinate) entity.identifiers.coordinate = row.identifiers.coordinate;
  if (entity.canonicalAddress !== row.canonicalAddress) {
    if (!entity.aliases.some((alias) => normaliseAddress(alias) === row.addressNormalized)) {
      entity.aliases.push(row.canonicalAddress);
    }
  }
  entity.updatedAt = nowIso();
}

function createProperty(state: TectumState, row: PreparedRow): PropertyEntity {
  const now = nowIso();
  const property: PropertyEntity = {
    id: randomUUID(),
    canonicalAddress: row.canonicalAddress,
    addressNormalized: row.addressNormalized,
    suburb: row.suburb,
    city: row.city,
    region: row.region,
    postcode: row.postcode,
    jurisdiction: row.jurisdiction,
    propertyType: row.propertyType,
    identifiers: { ...row.identifiers },
    aliases: [],
    createdAt: now,
    updatedAt: now,
  };
  state.properties.push(property);
  return property;
}

function addCandidateLinks(state: TectumState, createdOrPrimary: PropertyEntity, row: PreparedRow, now: string): number {
  let created = 0;
  const existingIds = new Set(state.entityLinks.map((link) => [link.fromPropertyId, link.toPropertyId].sort().join("|")));
  for (const candidate of state.properties) {
    if (candidate.id === createdOrPrimary.id || candidate.jurisdiction !== row.jurisdiction) continue;
    const samePostcode = row.postcode && candidate.postcode && row.postcode === candidate.postcode;
    const sameSuburb = row.suburb && candidate.suburb && row.suburb.toLowerCase() === candidate.suburb.toLowerCase();
    const similarity = tokenSimilarity(row.addressNormalized, candidate.addressNormalized);
    const reasons: string[] = [];
    let score = 0;
    if (similarity >= 0.82 && addressTokens(row.addressNormalized).length >= 2) {
      score = similarity;
      reasons.push(`address token similarity ${similarity.toFixed(2)}`);
    } else if (samePostcode && sameSuburb && similarity >= 0.55) {
      score = Math.min(0.78, 0.56 + similarity * 0.25);
      reasons.push(`same postcode and suburb, address token similarity ${similarity.toFixed(2)}`);
    }
    if (candidate.identifiers.coordinate && row.identifiers.coordinate) {
      const distance = metresBetween(candidate.identifiers.coordinate, row.identifiers.coordinate);
      if (distance <= 150) {
        reasons.push(`coordinates ${distance}m apart`);
        score = Math.max(score, Math.max(0.55, 1 - distance / 260));
      }
    }
    if (score < 0.55 || reasons.length === 0) continue;
    const pair = [createdOrPrimary.id, candidate.id].sort();
    const pairKey = pair.join("|");
    if (existingIds.has(pairKey)) continue;
    state.entityLinks.push({
      id: randomUUID(),
      fromPropertyId: pair[0],
      toPropertyId: pair[1],
      score: Math.round(Math.min(0.99, score) * 100) / 100,
      reasons,
      status: "CANDIDATE",
      createdAt: now,
    });
    existingIds.add(pairKey);
    created += 1;
    recordAudit(state, {
      type: "ENTITY_LINKED",
      entityType: "property",
      entityId: pair[0],
      actor: "tectum-job",
      summary: `Candidate duplicate link created (${Math.round(score * 100)}%): ${reasons.join("; ")}`,
      details: { fromPropertyId: pair[0], toPropertyId: pair[1], score, reasons },
    });
  }
  return created;
}

function addKnowledgeEdges(state: TectumState, claim: PropertyClaim, property: PropertyEntity, source: SourceRecord): void {
  const now = nowIso();
  const has = (fromId: string, toId: string, relation: string, sourceId?: string) =>
    state.edges.some((edge) => edge.fromId === fromId && edge.toId === toId && edge.relation === relation && edge.sourceId === sourceId);
  const propertyLabel = property.canonicalAddress;
  if (!has(source.id, property.id, "SOURCE_FOR")) {
    state.edges.push({
      id: randomUUID(), fromId: source.id, toId: property.id, fromLabel: source.title, toLabel: propertyLabel,
      relation: "SOURCE_FOR", sourceId: source.id, validFrom: source.publishedAt, recordedAt: now,
      confidence: source.sourceClass === "PRIMARY_OFFICIAL" ? 0.9 : source.sourceClass === "AUTHORITATIVE_DOCUMENT" ? 0.8 : 0.55,
    });
  }
  if (!has(property.id, property.id, "HAS_ATTRIBUTE", undefined) || !state.edges.some((edge) => edge.fromId === property.id && edge.relation === "HAS_ATTRIBUTE" && edge.claimId === claim.id)) {
    state.edges.push({
      id: randomUUID(), fromId: property.id, toId: property.id, fromLabel: propertyLabel, toLabel: `${claim.attribute}: ${String(claim.value ?? "UNKNOWN")}`,
      relation: "HAS_ATTRIBUTE", sourceId: source.id, claimId: claim.id, validFrom: claim.effectiveFrom, validTo: claim.effectiveTo,
      recordedAt: now, confidence: evidenceWeight(claim.level),
    });
  }
  const relation = property.jurisdiction ? ("LOCATED_IN" as const) : null;
  if (relation && !has(property.id, `jurisdiction:${property.jurisdiction}`, "LOCATED_IN")) {
    state.edges.push({
      id: randomUUID(), fromId: property.id, toId: `jurisdiction:${property.jurisdiction}`, fromLabel: propertyLabel, toLabel: property.jurisdiction,
      relation: "LOCATED_IN", sourceId: source.id, recordedAt: now, confidence: 0.95,
    });
  }
}

export function claimEvidenceId(claimId: string): string {
  return `claim-evidence:${claimId}`;
}

/**
 * Mirrors a stored property claim into the evidence store so CSV-imported
 * knowledge is visible in the Evidence Lab, property evidence trail and
 * coverage counts with the same classification as its claim.
 */
export function syncClaimEvidence(state: TectumState, claim: PropertyClaim, now: string): void {
  const evidenceId = claimEvidenceId(claim.id);
  const property = state.properties.find((candidate) => candidate.id === claim.propertyId);
  const contradictionIds = state.contradictions
    .filter((contradiction) => contradiction.claimA.id === claim.id || contradiction.claimB.id === claim.id)
    .map((contradiction) => contradiction.id);
  const independentSourceIds = Array.from(new Set([claim.sourceId, ...claim.independentSourceIds]));
  const freshness = freshnessStatus(claim.asOf ?? claim.effectiveFrom ?? claim.recordedAt, new Date(now));
  const label = ATTRIBUTE_MAP[claim.attribute]?.label ?? claim.attribute.replace(/_/g, " ");
  const valueText =
    claim.value === null
      ? "not recorded"
      : `${String(claim.value)}${claim.currency ? ` ${claim.currency}` : ""}${claim.unit ? ` ${claim.unit}` : ""}`;
  const statement = `${label} for ${property?.canonicalAddress ?? "property"}: ${valueText}`;
  const supersessionNote =
    claim.status === "CURRENT"
      ? `Derived from claim ${claim.id} (${claim.status}).`
      : `Derived from claim ${claim.id} (${claim.status}${claim.supersededById ? ` by ${claim.supersededById}` : ""}). Historical record retained.`;

  const existing = state.evidence.find((item) => item.id === evidenceId);
  if (existing) {
    existing.claim = statement;
    existing.propertyId = claim.propertyId;
    existing.jurisdiction = claim.jurisdiction;
    existing.domain = claim.domain;
    existing.attribute = claim.attribute;
    existing.value = claim.value;
    existing.sourceId = claim.sourceId;
    existing.sourceClass = claim.sourceClass;
    existing.level = claim.level;
    existing.qualityScore = claim.qualityScore;
    existing.classificationRationale = claim.classificationRationale;
    existing.freshness = freshness;
    existing.contradictionIds = contradictionIds;
    existing.independentSourceIds = independentSourceIds;
    existing.notes = supersessionNote;
    return;
  }
  const evidence: ResearchEvidenceItem = {
    id: evidenceId,
    claim: statement,
    subjectType: "property",
    subjectId: claim.propertyId,
    propertyId: claim.propertyId,
    jurisdiction: claim.jurisdiction,
    domain: claim.domain,
    attribute: claim.attribute,
    value: claim.value,
    sourceId: claim.sourceId,
    sourceClass: claim.sourceClass,
    level: claim.level,
    qualityScore: claim.qualityScore,
    classificationRationale: claim.classificationRationale,
    recordedAt: claim.recordedAt,
    freshness,
    contradictionIds,
    independentSourceIds,
    notes: supersessionNote,
  };
  state.evidence.push(evidence);
}

function recomputeClaimClassifications(state: TectumState, propertyId: string, attribute: string, now: string): void {
  const current = state.claims.filter(
    (claim) => claim.propertyId === propertyId && claim.attribute === attribute && claim.status === "CURRENT",
  );
  const sourcesById = new Map(state.sources.map((source) => [source.id, source]));
  for (const claim of current) {
    const contradictions = state.contradictions.filter(
      (contradiction) =>
        contradiction.status === "OPEN" &&
        contradiction.claimA.id !== contradiction.claimB.id &&
        (contradiction.claimA.id === claim.id || contradiction.claimB.id === claim.id),
    );
    const contradictoryIds = new Set<string>();
    for (const contradiction of contradictions) {
      contradictoryIds.add(contradiction.claimA.id === claim.id ? contradiction.claimB.id : contradiction.claimA.id);
    }
    const agreeingSources = new Set<string>();
    for (const other of current) {
      if (other.id === claim.id || other.sourceId === claim.sourceId || !valuesEqual(other.value, claim.value)) continue;
      agreeingSources.add(other.sourceId);
    }
    const source = sourcesById.get(claim.sourceId);
    const classification = classifyEvidence({
      sourceClass: claim.sourceClass,
      hasPrimaryDocument: source?.hasPrimaryDocument ?? false,
      independentAgreementCount: agreeingSources.size,
      contradictoryCount: contradictions.length,
      retrievedAt: source?.retrievedAt,
      publishedAt: source?.publishedAt,
    }, new Date(now));
    claim.level = classification.level;
    claim.qualityScore = classification.score;
    claim.classificationRationale = classification.rationale;
    claim.contradictoryClaimIds = Array.from(contradictoryIds);
    claim.independentSourceIds = Array.from(agreeingSources);
    claim.preferred = contradictions.length === 0 && current.length > 0
      ? current
          .filter((other) => !other.contradictoryClaimIds.includes(claim.id) && compareClaims(claim, other).conflict === false)
          .every((other) => compareClaims(claim, other).conflict === false) &&
        (!current.some((other) => other.id !== claim.id && compareClaims(claim, other).conflict))
      : false;
    syncClaimEvidence(state, claim, now);
  }
}

function recordClaims(
  state: TectumState,
  property: PropertyEntity,
  source: SourceRecord,
  observation: RawObservation,
  row: PreparedRow,
  now: string,
): { claimIds: string[]; duplicates: number; contradictionsOpened: number } {
  let duplicates = 0;
  let contradictionsOpened = 0;
  const touchedAttributes = new Set<string>();
  const claimIds: string[] = [];

  for (const candidate of row.claims) {
    const existing = state.claims.find(
      (claim) =>
        claim.propertyId === property.id &&
        claim.attribute === candidate.attribute &&
        claim.sourceId === source.id &&
        valuesEqual(claim.value, candidate.value) &&
        (claim.effectiveFrom ?? "") === (candidate.effectiveFrom ?? "") &&
        (claim.effectiveTo ?? "") === (candidate.effectiveTo ?? "") &&
        (claim.asOf ?? "") === (candidate.asOf ?? ""),
    );
    if (existing) {
      duplicates += 1;
      continue;
    }
    const claim: PropertyClaim = {
      id: randomUUID(),
      propertyId: property.id,
      jurisdiction: property.jurisdiction,
      attribute: candidate.attribute,
      domain: candidate.domain,
      value: candidate.value,
      valueType: candidate.valueType,
      unit: candidate.unit,
      currency: candidate.currency,
      sourceId: source.id,
      observationId: observation.id,
      sourceClass: source.sourceClass,
      level: "UNKNOWN",
      qualityScore: 0,
      classificationRationale: "Pending evidence classification.",
      effectiveFrom: candidate.effectiveFrom,
      effectiveTo: candidate.effectiveTo,
      asOf: candidate.asOf ?? source.publishedAt,
      recordedAt: now,
      status: "CURRENT",
      contradictoryClaimIds: [],
      independentSourceIds: [],
      notes: candidate.notes,
    };
    state.claims.push(claim);
    claimIds.push(claim.id);
    touchedAttributes.add(claim.attribute);
    recordAudit(state, {
      type: "CLAIM_RECORDED",
      entityType: "claim",
      entityId: claim.id,
      actor: "tectum-job",
      summary: `Recorded ${claim.attribute} = ${String(claim.value)} for ${property.canonicalAddress}.`,
      details: { sourceId: source.id, observationId: observation.id, propertyId: property.id },
    });

    const otherClaims = state.claims.filter(
      (other) => other.id !== claim.id && other.propertyId === property.id && other.attribute === claim.attribute,
    );
    for (const other of otherClaims) {
      const comparison = compareClaims(claim, other);
      if (!comparison.conflict) continue;
      const existingContradiction = state.contradictions.find(
        (entry) =>
          entry.status === "OPEN" &&
          ((entry.claimA.id === claim.id && entry.claimB.id === other.id) ||
            (entry.claimB.id === claim.id && entry.claimA.id === other.id)),
      );
      if (existingContradiction) continue;
      const contradiction: Contradiction = {
        id: randomUUID(),
        propertyId: property.id,
        evidenceIds: [claim.id, other.id],
        attribute: claim.attribute,
        domain: claim.domain,
        jurisdiction: claim.jurisdiction,
        claimA: { id: claim.id, value: claim.value, label: String(claim.value), sourceId: claim.sourceId, level: claim.level },
        claimB: { id: other.id, value: other.value, label: String(other.value), sourceId: other.sourceId, level: other.level },
        explanation: comparison.reason ?? "Conflicting values overlap for the same property attribute and period.",
        status: "OPEN",
        createdAt: now,
        updatedAt: now,
      };
      state.contradictions.push(contradiction);
      contradictionsOpened += 1;
      recordAudit(state, {
        type: "CONTRADICTION_OPENED",
        entityType: "property",
        entityId: property.id,
        actor: "tectum-job",
        summary: contradiction.explanation,
        details: { contradictionId: contradiction.id, claimA: claim.id, claimB: other.id },
      });
      touchedAttributes.add(claim.attribute);
    }
  }
  for (const attribute of touchedAttributes) recomputeClaimClassifications(state, property.id, attribute, now);
  return { claimIds, duplicates, contradictionsOpened };
}

async function runCsvJob(userId: string, jobId: string, initialJob: IngestionJob): Promise<void> {
  const input = initialJob.input;
  if (!input?.csvText) throw new Error("CSV payload is unavailable for this job.");
  const parsed = parseCsv(input.csvText, CSV_MAX_ROWS);
  if (parsed.errors.length > 0) {
    await mutateTectumState(userId, (state) => {
      const job = state.jobs.find((candidate) => candidate.id === jobId);
      if (!job) return;
      for (const error of parsed.errors) pushJobError(job, error.row, error.code ?? "CSV_PARSE_ERROR", error.message);
    });
  }
  if (parsed.rows.length === 0) {
    throw new Error(parsed.errors[0]?.message ?? "The CSV contains no data rows.");
  }
  const totalRows = parsed.rows.length + parsed.errors.length;
  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job) return;
    job.coverage.rowsPlanned = totalRows;
    job.checkpoint.total = totalRows;
    setStage(job, "Parse and validate rows", "RUNNING", 0, totalRows);
  });

  for (let index = 0; index < parsed.rows.length; index += ROW_BATCH_SIZE) {
    const batch = parsed.rows.slice(index, index + ROW_BATCH_SIZE);
    const now = nowIso();
    await mutateTectumState(userId, (state) => {
      const job = state.jobs.find((candidate) => candidate.id === jobId);
      if (!job || job.status !== "RUNNING") return;
      setStage(job, "Parse and validate rows", "RUNNING", index, totalRows);
      setStage(job, "Match entities and duplicate records", "RUNNING", job.coverage.rowsProcessed, totalRows);
      setStage(job, "Store observations and claims", "RUNNING", job.coverage.rowsProcessed, totalRows);

      for (const csvRow of batch) {
        let row: PreparedRow;
        try {
          row = prepareRow(csvRow.cells, csvRow.rowNumber, job, now);
        } catch (error) {
          job.coverage.rowsRejected += 1;
          job.coverage.rowsProcessed += 1;
          job.checkpoint.cursor += 1;
          job.checkpoint.lastCheckpointAt = now;
          pushJobError(job, csvRow.rowNumber, "ROW_VALIDATION", error instanceof Error ? error.message : "Invalid row.");
          continue;
        }
        const sourceResult = findOrCreateSource(state, row);
        if (sourceResult.created) {
          job.coverage.sourcesRetrieved += 1;
        } else if (job.coverage.sourcesRetrieved === 0) {
          job.coverage.sourcesBlocked += 1;
        }
        const source = sourceResult.source;

        let property = findMatchingProperty(state, row);
        let newProperty = false;
        if (!property) {
          property = createProperty(state, row);
          job.coverage.entitiesCreated += 1;
          newProperty = true;
        } else {
          enrichEntityMetadata(property, row);
          recordAudit(state, {
            type: "ENTITY_LINKED",
            entityType: "property",
            entityId: property.id,
            actor: "tectum-job",
            summary: `Matched import row ${row.rowNumber} to existing property ${property.canonicalAddress}.`,
            details: { rowNumber: row.rowNumber, sourceId: source.id },
          });
        }
        if (newProperty || !state.entityLinks.some((link) =>
          link.fromPropertyId === property.id || link.toPropertyId === property.id)) {
          job.coverage.candidateLinksCreated += addCandidateLinks(state, property, row, now);
        } else {
          job.coverage.candidateLinksCreated += addCandidateLinks(state, property, row, now);
        }

        const observation: RawObservation = {
          id: randomUUID(),
          sourceId: source.id,
          jobId: job.id,
          propertyId: property.id,
          jurisdiction: row.jurisdiction,
          receivedAt: now,
          attributeCount: row.claims.length,
          rowNumber: row.rowNumber,
          rawExcerpt: row.rowExcerpt,
        };
        state.observations.push(observation);
        job.coverage.observationsStored += 1;

        const recorded = recordClaims(state, property, source, observation, row, now);
        job.coverage.claimsStored += recorded.claimIds.length;
        job.coverage.duplicatesSkipped += recorded.duplicates;
        job.coverage.contradictionsOpened += recorded.contradictionsOpened;
        for (const claimId of recorded.claimIds) {
          const claim = state.claims.find((candidate) => candidate.id === claimId);
          if (claim) addKnowledgeEdges(state, claim, property, source);
        }

        job.coverage.rowsProcessed += 1;
        job.checkpoint.cursor += 1;
        job.checkpoint.lastCheckpointAt = now;
      }
      job.checkpoint.stage = "Store observations and claims";
      job.progress = Math.round((job.checkpoint.cursor / Math.max(1, job.checkpoint.total ?? totalRows)) * 86);
    });

    // Yield between bounded batches so validation and persistence never block
    // the Node event loop for a long-running import.
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  const rejectedParseErrors = parsed.errors.length;
  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job || job.status !== "RUNNING") return;
    job.coverage.rowsRejected += rejectedParseErrors;
    job.coverage.rowsProcessed += rejectedParseErrors;
    job.checkpoint.cursor = totalRows;
    job.checkpoint.stage = "Finalising coverage";
    job.checkpoint.lastCheckpointAt = nowIso();

    const openErrors = job.errors.length;
    job.status = openErrors > 0 && job.coverage.rowsProcessed === rejectedParseErrors ? "FAILED" : "COMPLETED";
    job.completedAt = nowIso();
    job.progress = 100;
    job.resultSummary = `${job.coverage.rowsProcessed} row(s) processed (${job.coverage.rowsRejected} rejected), ${job.coverage.observationsStored} observation(s), ${job.coverage.claimsStored} claim(s), ${job.coverage.contradictionsOpened} contradiction(s) opened.`;
    for (const name of [
      "Parse and validate rows",
      "Match entities and duplicate records",
      "Store observations and claims",
      "Assess evidence and contradictions",
      "Refresh knowledge graph",
      "Finalise coverage",
    ]) {
      setStage(job, name, job.status === "FAILED" ? "FAILED" : "COMPLETED", job.coverage.rowsProcessed, totalRows);
    }
    clearJobInput(state, job.id);
    recordAudit(state, {
      type: "INGESTION",
      entityType: "job",
      entityId: job.id,
      actor: job.requestedBy,
      summary: job.resultSummary,
      details: { coverage: job.coverage },
    });
  });
}

async function runProviderJob(userId: string, jobId: string, initialJob: IngestionJob): Promise<void> {
  const providerId = initialJob.providerId;
  const provider = providerId ? getProvider(providerId) : undefined;
  if (!provider) throw new ProviderBlockedError("Unknown provider.", "PROVIDER_NOT_FOUND");
  if (provider.automation === "MANUAL_UPLOAD") {
    throw new ProviderBlockedError(
      `${provider.name} is an upload/licensed-report source only in TECTUM. Import an authorised CSV instead of automated collection.`,
      "MANUAL_OR_LICENSED_ONLY",
    );
  }
  throw new ProviderBlockedError(
    `${provider.name} is catalogued with an adapter plan requiring ${provider.authEnv.join(", ") || "provider access"}; live collection is not implemented yet.`,
    "ADAPTER_NOT_IMPLEMENTED",
    provider.authEnv,
  );
}

async function runContradictionReviewJob(userId: string, jobId: string): Promise<void> {
  const now = nowIso();
  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job || job.status !== "RUNNING") return;
    const open = state.contradictions.filter((contradiction) => contradiction.status === "OPEN");
    setStage(job, "Review open contradictions", "RUNNING", 0, open.length);
    const evaluated = new Set<string>();
    for (const contradiction of open) {
      const claims = [contradiction.claimA, contradiction.claimB]
        .map((entry) => state.claims.find((claim) => claim.id === entry.id))
        .filter((claim): claim is PropertyClaim => Boolean(claim));
      if (claims.some((claim) => claim.status !== "CURRENT")) {
        contradiction.status = "RESOLVED";
        contradiction.resolution = "Resolved because one conflicting claim is no longer current (corrected or withdrawn).";
        contradiction.resolvedAt = now;
        contradiction.updatedAt = now;
        recordAudit(state, {
          type: "CONTRADICTION_RESOLVED",
          entityType: "property",
          entityId: contradiction.propertyId ?? contradiction.id,
          actor: job.requestedBy,
          summary: contradiction.resolution,
          details: { contradictionId: contradiction.id },
        });
        continue;
      }
      contradiction.claimA.level = claims[0].level;
      contradiction.claimB.level = claims[1].level;
      contradiction.status = "REVIEWED";
      contradiction.updatedAt = now;
      evaluated.add(contradiction.id);
    }
    job.coverage.hypothesesReviewed = evaluated.size;
    job.coverage.contradictionsOpened = 0;
    job.progress = 100;
    job.status = "COMPLETED";
    job.completedAt = now;
    job.checkpoint.stage = "Contradiction review complete";
    job.checkpoint.cursor = open.length;
    job.checkpoint.total = open.length;
    setStage(job, "Review open contradictions", "COMPLETED", open.length, open.length, `${evaluated.size} open conflict(s) marked reviewed; ${open.length - evaluated.size} auto-resolved.`);
    job.resultSummary = `${open.length} contradiction(s) reviewed; ${evaluated.size} remain open for human inspection.`;
    recordAudit(state, { type: "JOB", entityType: "job", entityId: job.id, actor: job.requestedBy, summary: job.resultSummary });
  });
}

async function runRefreshJob(userId: string, jobId: string): Promise<void> {
  const now = nowIso();
  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job || job.status !== "RUNNING") return;
    const stale = state.claims.filter(
      (claim) => claim.status === "CURRENT" && freshnessStatus(claim.asOf, new Date(now)) === "STALE",
    );
    const bySource = new Map<string, number>();
    for (const claim of stale) bySource.set(claim.sourceId, (bySource.get(claim.sourceId) ?? 0) + 1);
    job.checkpoint.total = bySource.size;
    job.checkpoint.cursor = bySource.size;
    setStage(job, "Identify stale claims", "COMPLETED", stale.length, stale.length);
    job.coverage.sourcesBlocked = bySource.size;
    job.blockedReason = bySource.size === 0
      ? undefined
      : `${bySource.size} stale source(s) need authorised re-import or provider re-sync with valid credentials. TECTUM does not silently overwrite evidence.`;
    job.status = "COMPLETED";
    job.progress = 100;
    job.completedAt = now;
    job.resultSummary = `${stale.length} stale claim(s) from ${bySource.size} source(s) identified. No values were overwritten.`;
    recordAudit(state, { type: "JOB", entityType: "job", entityId: job.id, actor: job.requestedBy, summary: job.resultSummary });
  });
}

async function executeJob(userId: string, jobId: string): Promise<void> {
  const key = jobKey(userId, jobId);
  try {
    const claimed = await mutateTectumState(userId, (state) => {
      const job = state.jobs.find((candidate) => candidate.id === jobId);
      if (!job || job.status !== "QUEUED") return undefined;
      job.status = "RUNNING";
      job.attempts += 1;
      job.startedAt = job.startedAt ?? nowIso();
      job.progress = 1;
      job.checkpoint.lastCheckpointAt = job.startedAt;
      recordAudit(state, {
        type: "JOB",
        entityType: "job",
        entityId: job.id,
        actor: job.requestedBy,
        summary: `Background job started (${job.type}).`,
      });
      return structuredClone(job);
    });
    if (!claimed) return;

    if (claimed.type === "INGEST_CSV") {
      await runCsvJob(userId, jobId, claimed);
    } else if (claimed.type === "RESEARCH_APPROVED_SOURCES") {
      const { runApprovedResearchJob } = await import("./research");
      await runApprovedResearchJob(userId, jobId, claimed);
    } else if (claimed.type === "PROVIDER_SYNC") {
      await runProviderJob(userId, jobId, claimed);
    } else if (claimed.type === "REVIEW_CONTRADICTIONS") {
      await runContradictionReviewJob(userId, jobId);
    } else if (claimed.type === "REFRESH_STALE_EVIDENCE") {
      await runRefreshJob(userId, jobId);
    } else {
      throw new Error(`Unsupported job type: ${String(claimed.type)}`);
    }
  } catch (error) {
    await mutateTectumState(userId, (state) => {
      const job = state.jobs.find((candidate) => candidate.id === jobId);
      if (!job) return;
      if (job.status === "CANCELLED" || job.status === "COMPLETED") return;
      const blocked = error instanceof ProviderBlockedError;
      const message = error instanceof Error ? error.message : "Background job failed.";
      job.status = blocked ? "BLOCKED" : "FAILED";
      job.blockedReason = blocked ? message : job.blockedReason;
      job.requiredEnv = blocked ? error.requiredEnv : job.requiredEnv;
      job.completedAt = nowIso();
      pushJobError(job, undefined, blocked ? error.code : "JOB_FAILED", message);
      const activeStage = job.stages.find((stage) => stage.status === "RUNNING");
      if (activeStage) activeStage.status = blocked ? "BLOCKED" : "FAILED";
      const stageName = blocked ? "Provider access" : "Job execution";
      setStage(job, stageName, blocked ? "BLOCKED" : "FAILED", 0, undefined, message);
      job.resultSummary = message;
      if (blocked) job.coverage.sourcesBlocked = Math.max(1, job.coverage.sourcesBlocked);
      // Keep the CSV payload when blocked for operator retry; clear it after an unrecoverable failure.
      if (!blocked) clearJobInput(state, job.id);
      recordAudit(state, {
        type: "JOB",
        entityType: "job",
        entityId: job.id,
        actor: job.requestedBy,
        summary: `${blocked ? "Blocked" : "Failed"}: ${message}`,
        details: { code: blocked ? error.code : "JOB_FAILED" },
      });
    });
  } finally {
    activeJobs.delete(key);
  }
}

export function scheduleJobRun(userId: string, jobId: string): void {
  const key = jobKey(userId, jobId);
  if (activeJobs.has(key)) return;
  const promise = executeJob(userId, jobId)
    .catch((error) => {
      console.error("[tectum] background job crashed", error instanceof Error ? error.message : "unknown");
    })
    .finally(() => {
      activeJobs.delete(key);
      // Run the next queued job for this tenant, if any.
      void scheduleNextQueuedJob(userId);
    });
  activeJobs.set(key, promise);
}

async function scheduleNextQueuedJob(userId: string): Promise<void> {
  const state = await readTectumState(userId).catch(() => undefined);
  if (!state) return;
  const next = state.jobs.find((job) => job.status === "QUEUED");
  if (next) scheduleJobRun(userId, next.id);
}

/** Requeue jobs left running by a previous process after their lease expired. */
export async function recoverInterruptedJobs(userId: string): Promise<number> {
  const recovered = await mutateTectumState(userId, (state) => {
    const now = Date.now();
    let count = 0;
    for (const job of state.jobs) {
      if (job.status !== "RUNNING") continue;
      const last = Date.parse(job.checkpoint.lastCheckpointAt ?? job.startedAt ?? job.createdAt);
      if (Number.isFinite(last) && now - last < 30_000) continue;
      job.status = "QUEUED";
      job.blockedReason = undefined;
      job.progress = 0;
      job.checkpoint.stage = "Recovered after interrupted execution";
      pushJobError(job, undefined, "RECOVERED", "Job resumed from its persisted checkpoint after the previous worker stopped.");
      recordAudit(state, {
        type: "JOB",
        entityType: "job",
        entityId: job.id,
        actor: "tectum-recovery",
        summary: "Interrupted job requeued from persisted checkpoint.",
      });
      count += 1;
    }
    return count;
  });
  const state = await readTectumState(userId);
  for (const job of state.jobs) {
    if (job.status === "QUEUED") scheduleJobRun(userId, job.id);
  }
  return recovered;
}

export async function createCsvIngestionJob(
  userId: string,
  input: { csvText: string; filename?: string; providerId?: string; jurisdiction?: TectumJurisdiction },
): Promise<IngestionJob> {
  const csvText = input.csvText;
  if (!csvText || csvText.length > CSV_MAX_CHARS) {
    throw new TectumInputError(`CSV file must be between 1 and ${CSV_MAX_CHARS} characters.`);
  }
  const parsed = parseCsv(csvText, CSV_MAX_ROWS);
  if (parsed.rows.length === 0) {
    throw new TectumInputError(parsed.errors[0]?.message ?? "The CSV contains no data rows.");
  }
  const providerId = text(input.providerId, 80);
  if (providerId && providerId !== "manual-upload" && !getProvider(providerId)) {
    throw new TectumInputError(`Unknown provider_id "${providerId}".`);
  }
  const jurisdictions = Array.from(new Set(parsed.rows.map((row) => normaliseJurisdiction(text(row.cells.jurisdiction) ?? input.jurisdiction)).filter((value): value is TectumJurisdiction => Boolean(value))));
  const now = nowIso();
  const job = await mutateTectumState(userId, (state) => {
    const created: IngestionJob = {
      id: randomUUID(),
      type: "INGEST_CSV",
      title: `CSV ingestion — ${text(input.filename, 120) ?? "upload.csv"}`,
      status: "QUEUED",
      requestedBy: userId,
      jurisdiction: jurisdictions.length === 1 ? jurisdictions[0] : undefined,
      providerId: providerId || "manual-upload",
      createdAt: now,
      attempts: 0,
      maxAttempts: 2,
      progress: 0,
      checkpoint: { cursor: 0, total: parsed.rows.length + parsed.errors.length, payloadHash: createHash("sha256").update(csvText).digest("hex").slice(0, 24) },
      stages: [
        { name: "Parse and validate rows", status: "PENDING", processed: 0, total: parsed.rows.length + parsed.errors.length },
        { name: "Match entities and duplicate records", status: "PENDING", processed: 0 },
        { name: "Store observations and claims", status: "PENDING", processed: 0 },
        { name: "Assess evidence and contradictions", status: "PENDING", processed: 0 },
        { name: "Refresh knowledge graph", status: "PENDING", processed: 0 },
        { name: "Finalise coverage", status: "PENDING", processed: 0 },
      ],
      coverage: {
        rowsPlanned: parsed.rows.length + parsed.errors.length,
        rowsProcessed: 0,
        rowsRejected: 0,
        sourcesRetrieved: 0,
        sourcesBlocked: 0,
        observationsStored: 0,
        claimsStored: 0,
        contradictionsOpened: 0,
        entitiesCreated: 0,
        candidateLinksCreated: 0,
        hypothesesReviewed: 0,
        duplicatesSkipped: 0,
      },
      errors: parsed.errors.slice(0, MAX_JOB_ERRORS).map((error) => ({
        row: error.row,
        code: error.code ?? "CSV_PARSE_ERROR",
        message: error.message.slice(0, 800),
        at: now,
      })),
      input: {
        csvText,
        csvFilename: text(input.filename, 120) ?? "upload.csv",
        providerId: providerId || "manual-upload",
        jurisdiction: jurisdictions.length === 1 ? jurisdictions[0] : undefined,
      },
    };
    state.jobs.push(created);
    recordAudit(state, {
      type: "JOB",
      entityType: "job",
      entityId: created.id,
      actor: userId,
      summary: `Queued CSV ingestion from ${created.input?.csvFilename ?? "upload.csv"}.`,
      details: { rows: parsed.rows.length, providerId: created.providerId },
    });
    return created;
  });
  scheduleJobRun(userId, job.id);
  return job;
}

export async function createResearchJob(
  userId: string,
  input: { query: string; system: TectumSystem; jurisdiction?: TectumJurisdiction; title?: string },
): Promise<IngestionJob> {
  const query = text(input.query, 500);
  if (!query || query.length < 4) throw new TectumInputError("Enter a research question (at least 4 characters).");
  const now = nowIso();
  const job = await mutateTectumState(userId, (state) => {
    const created: IngestionJob = {
      id: randomUUID(),
      type: "RESEARCH_APPROVED_SOURCES",
      title: text(input.title, 180) ?? `Approved-source research: ${query.slice(0, 120)}`,
      status: "QUEUED",
      requestedBy: userId,
      system: input.system,
      jurisdiction: input.jurisdiction,
      createdAt: now,
      attempts: 0,
      maxAttempts: 2,
      progress: 0,
      checkpoint: { cursor: 0, total: 1, payloadHash: createHash("sha256").update(`${input.system}|${query}`).digest("hex").slice(0, 24) },
      stages: [
        { name: "Retrieve approved sources", status: "PENDING", processed: 0, total: 1 },
        { name: "Classify evidence and record provenance", status: "PENDING", processed: 0 },
        { name: "Detect conflicts and unknown scope", status: "PENDING", processed: 0 },
      ],
      coverage: {
        rowsPlanned: 1, rowsProcessed: 0, rowsRejected: 0, sourcesRetrieved: 0, sourcesBlocked: 0,
        observationsStored: 0, claimsStored: 0, contradictionsOpened: 0, entitiesCreated: 0,
        candidateLinksCreated: 0, hypothesesReviewed: 0, duplicatesSkipped: 0,
      },
      errors: [],
      input: { query, jurisdiction: input.jurisdiction },
    };
    state.jobs.push(created);
    recordAudit(state, { type: "JOB", entityType: "job", entityId: created.id, actor: userId, system: input.system, summary: `Queued approved-source research: ${query.slice(0, 180)}` });
    return created;
  });
  scheduleJobRun(userId, job.id);
  return job;
}

export async function createProviderSyncJob(userId: string, providerId: string): Promise<IngestionJob> {
  const provider = getProvider(providerId);
  if (!provider) throw new TectumInputError("Unknown provider.");
  const now = nowIso();
  const missing = provider.authEnv.filter((name) => !process.env[name]);
  let blockedReason: string | undefined;
  let requiredEnv: string[] = [];
  if (provider.automation === "MANUAL_UPLOAD") {
    blockedReason = `${provider.name} provides licensed reports or site data for authorised CSV import only. TECTUM does not scrape it.`;
    requiredEnv = provider.authEnv;
  } else if (missing.length > 0) {
    blockedReason = `Provider access requires ${missing.join(", ")} in Settings → Environment variables and an applicable licence.`;
    requiredEnv = missing;
  } else {
    blockedReason = `${provider.name} has a catalogued adapter plan; its live collection adapter is not implemented yet. No rows were invented.`;
    requiredEnv = provider.authEnv;
  }
  const job = await mutateTectumState(userId, (state) => {
    const created: IngestionJob = {
      id: randomUUID(),
      type: "PROVIDER_SYNC",
      title: `Provider sync — ${provider.name}`,
      status: blockedReason ? "BLOCKED" : "QUEUED",
      requestedBy: userId,
      jurisdiction: provider.jurisdictions.length === 1 ? provider.jurisdictions[0] : undefined,
      providerId: provider.id,
      createdAt: now,
      completedAt: blockedReason ? now : undefined,
      attempts: blockedReason ? 0 : 0,
      maxAttempts: 2,
      progress: blockedReason ? null : 0,
      checkpoint: { cursor: 0 },
      stages: [{
        name: "Provider access",
        status: blockedReason ? "BLOCKED" : "PENDING",
        processed: 0,
        note: blockedReason,
      }],
      coverage: {
        rowsPlanned: 0, rowsProcessed: 0, rowsRejected: 0, sourcesRetrieved: 0,
        sourcesBlocked: blockedReason ? 1 : 0, observationsStored: 0, claimsStored: 0,
        contradictionsOpened: 0, entitiesCreated: 0, candidateLinksCreated: 0, hypothesesReviewed: 0, duplicatesSkipped: 0,
      },
      errors: blockedReason ? [{ code: "PROVIDER_ACCESS_REQUIRED", message: blockedReason, at: now }] : [],
      blockedReason,
      requiredEnv,
      resultSummary: blockedReason,
      input: { providerId: provider.id },
    };
    state.jobs.push(created);
    recordAudit(state, {
      type: "JOB",
      entityType: "job",
      entityId: created.id,
      actor: userId,
      summary: blockedReason ? `Provider sync blocked: ${blockedReason}` : `Queued provider sync for ${provider.name}.`,
      details: { providerId: provider.id },
    });
    return created;
  });
  if (job.status === "QUEUED") scheduleJobRun(userId, job.id);
  return job;
}

export async function createContradictionReviewJob(userId: string): Promise<IngestionJob> {
  const now = nowIso();
  const job = await mutateTectumState(userId, (state) => {
    const created: IngestionJob = {
      id: randomUUID(),
      type: "REVIEW_CONTRADICTIONS",
      title: "Contradiction review",
      status: "QUEUED",
      requestedBy: userId,
      createdAt: now,
      attempts: 0,
      maxAttempts: 1,
      progress: 0,
      checkpoint: { cursor: 0 },
      stages: [{ name: "Review open contradictions", status: "PENDING", processed: 0 }],
      coverage: {
        rowsPlanned: 0, rowsProcessed: 0, rowsRejected: 0, sourcesRetrieved: 0, sourcesBlocked: 0,
        observationsStored: 0, claimsStored: 0, contradictionsOpened: 0, entitiesCreated: 0,
        candidateLinksCreated: 0, hypothesesReviewed: 0, duplicatesSkipped: 0,
      },
      errors: [],
      input: {},
    };
    state.jobs.push(created);
    return created;
  });
  scheduleJobRun(userId, job.id);
  return job;
}

export async function createStaleRefreshJob(userId: string): Promise<IngestionJob> {
  const now = nowIso();
  const job = await mutateTectumState(userId, (state) => {
    const created: IngestionJob = {
      id: randomUUID(),
      type: "REFRESH_STALE_EVIDENCE",
      title: "Refresh stale evidence review",
      status: "QUEUED",
      requestedBy: userId,
      createdAt: now,
      attempts: 0,
      maxAttempts: 1,
      progress: 0,
      checkpoint: { cursor: 0 },
      stages: [{ name: "Identify stale claims", status: "PENDING", processed: 0 }],
      coverage: {
        rowsPlanned: 0, rowsProcessed: 0, rowsRejected: 0, sourcesRetrieved: 0, sourcesBlocked: 0,
        observationsStored: 0, claimsStored: 0, contradictionsOpened: 0, entitiesCreated: 0,
        candidateLinksCreated: 0, hypothesesReviewed: 0, duplicatesSkipped: 0,
      },
      errors: [],
      input: {},
    };
    state.jobs.push(created);
    return created;
  });
  scheduleJobRun(userId, job.id);
  return job;
}

export async function cancelJob(userId: string, jobId: string): Promise<IngestionJob> {
  return mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job) throw new TectumInputError("Job not found.");
    if (job.status === "COMPLETED" || job.status === "FAILED" || job.status === "CANCELLED" || job.status === "BLOCKED") return job;
    job.status = "CANCELLED";
    job.completedAt = nowIso();
    job.resultSummary = "Cancelled by user.";
    job.checkpoint.stage = "Cancelled";
    clearJobInput(state, job.id);
    recordAudit(state, { type: "JOB", entityType: "job", entityId: job.id, actor: userId, summary: "Job cancelled by user." });
    return job;
  });
}

export async function listJobs(userId: string): Promise<IngestionJob[]> {
  const state = await readTectumState(userId);
  return state.jobs
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((job) => {
      const copy = structuredClone(job);
      if (copy.input) copy.input.csvText = undefined;
      return copy;
    });
}

export async function getJob(userId: string, jobId: string): Promise<IngestionJob | undefined> {
  const state = await readTectumState(userId);
  const job = state.jobs.find((candidate) => candidate.id === jobId);
  if (!job) return undefined;
  const copy = structuredClone(job);
  if (copy.input) copy.input.csvText = undefined;
  return copy;
}

export function buildCoverageReport(state: TectumState): CoverageReport {
  const generatedAt = nowIso();
  const providers: CoverageProviderView[] = SOURCE_PROVIDERS.map((provider) => {
    const missingEnv = provider.authEnv.filter((name) => !process.env[name]?.trim());
    const sources = state.sources.filter((source) => source.providerId === provider.id);
    const unattributedSourceIds = new Set(sources.map((source) => source.id));
    const observations = state.observations.filter((observation) => unattributedSourceIds.has(observation.sourceId));
    const claims = state.claims.filter((claim) => unattributedSourceIds.has(claim.sourceId));
    const providerJobs = state.jobs.filter((job) => job.providerId === provider.id);
    const retrievalDates = [
      ...sources.map((source) => source.retrievedAt),
      ...providerJobs.map((job) => job.startedAt).filter((value): value is string => Boolean(value)),
    ].sort();
    return {
      providerId: provider.id,
      name: provider.name,
      jurisdictions: provider.jurisdictions,
      categories: provider.categories,
      coverage: provider.coverage,
      cadence: provider.cadence,
      access: provider.access,
      licensing: provider.licensing,
      authEnv: provider.authEnv,
      credentialsConfigured: missingEnv.length === 0,
      missingEnv,
      automation: provider.automation,
      automationAvailable: false,
      liveCollection: provider.automation === "MANUAL_UPLOAD" ? "USER_UPLOAD_ONLY" : "NOT_CONNECTED",
      docsUrl: provider.docsUrl,
      termsNote: provider.termsNote,
      sourceCount: sources.length,
      observationCount: observations.length,
      claimCount: claims.length,
      lastRetrievedAt: retrievalDates[retrievalDates.length - 1],
      blockedJobCount: providerJobs.filter((job) => job.status === "BLOCKED").length,
    };
  });

  const staleClaims = state.claims.filter(
    (claim) => claim.status === "CURRENT" && freshnessStatus(claim.asOf, new Date()) === "STALE",
  ).length;
  const openContradictions = state.contradictions.filter((contradiction) => contradiction.status === "OPEN").length;
  const gap = (id: string, label: string, detail: string, count: number) => ({ id, label, detail, count });

  const coverageGaps: CoverageReport["coverageGaps"] = [];
  const noSources = providers.filter((provider) => provider.sourceCount === 0);
  if (noSources.length > 0) {
    coverageGaps.push(gap(
      "NO_AUTHORISED_SOURCE_DATA",
      "No authorised source records",
      `${noSources.length} catalogued provider(s) have no imported observations in this workspace. TECTUM does not fabricate coverage.`,
      noSources.length,
    ));
  }
  const blockedProviders = providers.filter((provider) => provider.blockedJobCount > 0 || !provider.automationAvailable);
  if (blockedProviders.length > 0) {
    coverageGaps.push(gap(
      "LIVE_PROVIDER_CONNECTIONS",
      "Live provider connections not operational",
      "Provider catalogue entries document access requirements; no live provider API connection is enabled without a licensed adapter and credentials.",
      blockedProviders.length,
    ));
  }
  if (openContradictions > 0) {
    coverageGaps.push(gap("OPEN_CONTRADICTIONS", "Unresolved contradictions", "Sources disagree and require review; both observations remain visible.", openContradictions));
  }
  if (staleClaims > 0) {
    coverageGaps.push(gap("STALE_CLAIMS", "Stale evidence", "Claims older than the freshness threshold need re-verification or manual review.", staleClaims));
  }
  const withoutProperties = state.properties.filter((property) => !state.claims.some((claim) => claim.propertyId === property.id && claim.status === "CURRENT")).length;
  if (withoutProperties > 0) {
    coverageGaps.push(gap("PROPERTIES_WITHOUT_CURRENT_CLAIMS", "Properties without current claims", "Properties with no current attributed evidence are retained but not presented as fact.", withoutProperties));
  }
  const pendingLinks = state.entityLinks.filter((link) => link.status === "CANDIDATE").length;
  if (pendingLinks > 0) {
    coverageGaps.push(gap("UNREVIEWED_DUPLICATE_CANDIDATES", "Duplicate candidates unreviewed", "Candidate duplicate matches require review; records are not silently merged.", pendingLinks));
  }

  return {
    generatedAt,
    providers,
    totals: {
      providers: providers.length,
      providersWithSources: providers.filter((provider) => provider.sourceCount > 0).length,
      nzProviders: providers.filter((provider) => provider.jurisdictions.includes("NZ")).length,
      auProviders: providers.filter((provider) => provider.jurisdictions.includes("AU")).length,
      sources: state.sources.length,
      observations: state.observations.length,
      claims: state.claims.length,
      openContradictions,
      staleClaims,
    },
    byJurisdiction: (["NZ", "AU"] as TectumJurisdiction[]).map((jurisdiction) => ({
      jurisdiction,
      properties: state.properties.filter((property) => property.jurisdiction === jurisdiction).length,
      claims: state.claims.filter((claim) => claim.jurisdiction === jurisdiction).length,
      sources: state.sources.filter((source) => source.jurisdiction === jurisdiction).length,
      openContradictions: state.contradictions.filter((contradiction) => contradiction.jurisdiction === jurisdiction && contradiction.status === "OPEN").length,
    })),
    coverageGaps,
  };
}

export async function getCoverageReport(userId: string): Promise<CoverageReport> {
  const state = await readTectumState(userId);
  return buildCoverageReport(state);
}

export function createNowIsoForTests(): string {
  return nowIso();
}

export function highestEvidenceLevel(levels: EvidenceLevel[]): EvidenceLevel {
  for (const level of CASE_INSENSITIVE_LEVEL_ORDER) if (levels.includes(level)) return level;
  return "UNKNOWN";
}
