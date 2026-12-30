/**
 * TECTUM deterministic evidence engine.
 * Browser-safe and model-free: classifications are explainable rules, not guesses.
 */
import type { EvidenceLevel } from "../cortex/core";
import type {
  AttributeValue,
  FreshnessStatus,
  KnowledgeDomain,
  PropertyClaim,
  SourceClass,
  TectumJurisdiction,
} from "./types";

export interface AttributeDefinition {
  key: string;
  label: string;
  valueType: "number" | "string" | "boolean" | "date";
  unit?: string;
  domain: KnowledgeDomain;
  synonyms: string[];
}

export const ATTRIBUTE_DEFINITIONS: AttributeDefinition[] = [
  { key: "title_id", label: "Title identifier", valueType: "string", domain: "identifier", synonyms: ["title_number", "title_no", "certificate_of_title"] },
  { key: "valuation_id", label: "Valuation identifier", valueType: "string", domain: "identifier", synonyms: ["valuation_number", "valuation_ref"] },
  { key: "parcel_id", label: "Parcel identifier", valueType: "string", domain: "identifier", synonyms: ["parcel", "lot_dp", "lot_plan"] },
  { key: "address", label: "Address", valueType: "string", domain: "address", synonyms: ["property_address", "street_address"] },
  { key: "suburb", label: "Suburb / locality", valueType: "string", domain: "address", synonyms: ["locality", "neighbourhood"] },
  { key: "city", label: "City", valueType: "string", domain: "address", synonyms: ["town"] },
  { key: "region", label: "Region", valueType: "string", domain: "address", synonyms: ["state"] },
  { key: "postcode", label: "Postcode", valueType: "string", domain: "address", synonyms: ["postal_code"] },
  { key: "property_type", label: "Property type", valueType: "string", domain: "physical", synonyms: ["type", "dwelling_type"] },
  { key: "land_area_sqm", label: "Land area", valueType: "number", unit: "m²", domain: "physical", synonyms: ["land_area", "section_size_sqm", "lot_area_sqm"] },
  { key: "floor_area_sqm", label: "Floor area", valueType: "number", unit: "m²", domain: "physical", synonyms: ["floor_area", "dwelling_area_sqm", "building_area_sqm"] },
  { key: "bedrooms", label: "Bedrooms", valueType: "number", domain: "physical", synonyms: ["beds", "bedroom_count"] },
  { key: "bathrooms", label: "Bathrooms", valueType: "number", domain: "physical", synonyms: ["baths", "bathroom_count"] },
  { key: "year_built", label: "Year built", valueType: "number", domain: "physical", synonyms: ["built_year", "construction_year"] },
  { key: "storeys", label: "Storeys", valueType: "number", domain: "physical", synonyms: ["levels", "floor_count"] },
  { key: "condition", label: "Condition", valueType: "string", domain: "physical", synonyms: ["property_condition"] },
  { key: "ownership", label: "Ownership", valueType: "string", domain: "ownership", synonyms: ["owner", "registered_owner", "estate_owner"] },
  { key: "legal_description", label: "Legal description", valueType: "string", domain: "legal", synonyms: ["legal_desc", "tenure"] },
  { key: "estate_type", label: "Estate type", valueType: "string", domain: "legal", synonyms: ["tenure_type", "estate"] },
  { key: "zoning", label: "Zoning", valueType: "string", domain: "planning", synonyms: ["zone", "land_use", "planning_zone"] },
  { key: "planning_overlays", label: "Planning overlays", valueType: "string", domain: "planning", synonyms: ["overlays"] },
  { key: "consent_status", label: "Consent status", valueType: "string", domain: "planning", synonyms: ["resource_consent", "planning_consent"] },
  { key: "development_capacity", label: "Development capacity", valueType: "string", domain: "planning", synonyms: ["intensification", "development_potential"] },
  { key: "capital_value", label: "Capital value", valueType: "number", domain: "valuation", synonyms: ["cv", "rateable_value"] },
  { key: "land_value", label: "Land value", valueType: "number", domain: "valuation", synonyms: ["lv"] },
  { key: "improvement_value", label: "Improvement value", valueType: "number", domain: "valuation", synonyms: ["iv"] },
  { key: "market_value", label: "Market value", valueType: "number", domain: "valuation", synonyms: ["valuation_estimate", "estimated_value"] },
  { key: "valuation_date", label: "Valuation date", valueType: "date", domain: "valuation", synonyms: ["valued_at"] },
  { key: "last_sale_price", label: "Last sale price", valueType: "number", domain: "sales", synonyms: ["sale_price", "last_sold_price"] },
  { key: "last_sale_date", label: "Last sale date", valueType: "date", domain: "sales", synonyms: ["sold_date", "sale_date"] },
  { key: "sale_history", label: "Sale history", valueType: "string", domain: "sales", synonyms: ["sales_history"] },
  { key: "asking_price", label: "Asking price", valueType: "number", domain: "sales", synonyms: ["list_price", "asking"] },
  { key: "weekly_rent", label: "Weekly rent", valueType: "number", domain: "rent", synonyms: ["rent_weekly", "rent"] },
  { key: "market_rent_estimate", label: "Market rent estimate", valueType: "number", domain: "rent", synonyms: ["rent_estimate", "estimated_rent"] },
  { key: "rental_yield_pct", label: "Rental yield", valueType: "number", unit: "%", domain: "market", synonyms: ["gross_yield_pct", "yield"] },
  { key: "annual_rates", label: "Annual rates", valueType: "number", domain: "cost", synonyms: ["council_rates", "rates"] },
  { key: "body_corporate_levies", label: "Body corporate levies", valueType: "number", domain: "cost", synonyms: ["bc_levies", "owners_corporation"] },
  { key: "insurance_estimate", label: "Insurance estimate", valueType: "number", domain: "cost", synonyms: ["insurance"] },
  { key: "operating_expenses", label: "Operating expenses", valueType: "number", domain: "cost", synonyms: ["annual_expenses", "holding_costs"] },
  { key: "market_median_price", label: "Market median price", valueType: "number", domain: "market", synonyms: ["median_price", "suburb_median"] },
  { key: "days_on_market", label: "Days on market", valueType: "number", domain: "market", synonyms: ["dom"] },
  { key: "hazard_flood", label: "Flood hazard", valueType: "string", domain: "hazard", synonyms: ["flood", "flood_prone"] },
  { key: "hazard_coastal", label: "Coastal hazard", valueType: "string", domain: "hazard", synonyms: ["coastal_erosion", "coastal"] },
  { key: "hazard_geotechnical", label: "Geotechnical hazard", valueType: "string", domain: "hazard", synonyms: ["liquefaction", "geotechnical"] },
  { key: "hazard_fire", label: "Fire hazard", valueType: "string", domain: "hazard", synonyms: ["bushfire_risk", "fire_risk"] },
  { key: "infrastructure_services", label: "Infrastructure services", valueType: "string", domain: "infrastructure", synonyms: ["services", "utilities"] },
  { key: "school_zone", label: "School zone", valueType: "string", domain: "infrastructure", synonyms: ["school"] },
  { key: "risk_flags", label: "Risk flags", valueType: "string", domain: "risk", synonyms: ["risks", "due_diligence_flags"] },
  { key: "provider_note", label: "Provider note", valueType: "string", domain: "general", synonyms: ["general_note"] },
];

export const ATTRIBUTE_MAP: Record<string, AttributeDefinition> = Object.fromEntries(
  ATTRIBUTE_DEFINITIONS.map((definition) => [definition.key, definition]),
);

export const STANDARD_ATTRIBUTE_KEYS = ATTRIBUTE_DEFINITIONS.map((definition) => definition.key);

export function attributeDomain(attribute: string): KnowledgeDomain {
  return ATTRIBUTE_MAP[attribute]?.domain ?? "general";
}

export function normaliseAttributeKey(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

export function parseAttributeValue(
  attribute: string,
  raw: string | number | boolean | null | undefined,
): { ok: true; value: AttributeValue; valueType: "number" | "string" | "boolean" | "null"; unit?: string } | { ok: false; error: string } {
  const definition = ATTRIBUTE_MAP[attribute];
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { ok: true, value: null, valueType: "null", unit: definition?.unit };
  }
  const text = String(raw).trim();
  if (text.length > 2_000) {
    return { ok: false, error: `${attribute} exceeds the 2,000 character value limit.` };
  }
  const expected = definition?.valueType ?? "string";
  if (expected === "number") {
    const numericText = text.replace(/[$,€£\s]/g, "").replace(/,/g, "");
    if (!/^[-+]?\d+(\.\d+)?$/.test(numericText)) {
      return { ok: false, error: `${attribute} must be a number, received "${text}".` };
    }
    const value = Number(numericText);
    if (!Number.isFinite(value)) {
      return { ok: false, error: `${attribute} is not a finite number.` };
    }
    return { ok: true, value, valueType: "number", unit: definition?.unit };
  }
  if (expected === "boolean") {
    const lower = text.toLowerCase();
    if (["true", "yes", "1"].includes(lower)) return { ok: true, value: true, valueType: "boolean" };
    if (["false", "no", "0"].includes(lower)) return { ok: true, value: false, valueType: "boolean" };
    return { ok: false, error: `${attribute} must be true or false.` };
  }
  if (expected === "date") {
    if (!/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(text)) {
      return { ok: false, error: `${attribute} must use ISO date format YYYY-MM-DD.` };
    }
    return { ok: true, value: text.slice(0, 10), valueType: "string" };
  }
  return { ok: true, value: text, valueType: "string" };
}

export function normaliseCsvDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const text = raw.trim();
  if (!text) return undefined;
  return /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(text)
    ? text
    : undefined;
}

export function isIsoDate(raw: string | undefined): boolean {
  if (!raw) return false;
  return /^\d{4}-\d{2}-\d{2}/.test(raw) && !Number.isNaN(Date.parse(raw));
}

export function sourceClassFromProvider(providerId: string, sourceClass?: string): SourceClass {
  if (sourceClass && isSourceClass(sourceClass)) return sourceClass;
  if (["linz-data-service", "linz-landonline", "stats-nz", "nz-legislation", "nz-courts", "natural-hazards-nz", "nz-companies-office", "nsw-lrs", "nsw-spatial", "nsw-valuer-general", "vic-land-vic", "qld-titles", "landgate-wa", "land-services-sa", "thelist-tasmania", "actmapi"].includes(providerId)) {
    return "PRIMARY_OFFICIAL";
  }
  if (["psma-gnaf", "geoscape-buildings", "qv-nz", "corelogic-nz", "corelogic-au", "proptrack", "nsw-planning", "qld-planning", "abs"].includes(providerId)) {
    return "AUTHORITATIVE_DOCUMENT";
  }
  if (["nz-tenancy-services", "reinZ-reports", "realestate-co-nz"].includes(providerId)) {
    return "REPUTABLE_SECONDARY";
  }
  if (["trademe-property", "domain-au", "realestate-com-au", "homes-co-nz", "oneroof", "auckland-council-geomaps", "wellington-city-gis", "christchurch-city-gis"].includes(providerId)) {
    return "REPUTABLE_SECONDARY";
  }
  return "USER_ASSERTION";
}

export function isSourceClass(value: string): value is SourceClass {
  return [
    "PRIMARY_OFFICIAL",
    "AUTHORITATIVE_DOCUMENT",
    "REPUTABLE_SECONDARY",
    "MARKET_SIGNAL",
    "USER_ASSERTION",
  ].includes(value);
}

export function hasPrimaryDocument(classValue: SourceClass, providerId: string): boolean {
  return classValue === "PRIMARY_OFFICIAL" || ["official-document", "registry-extract", "council-notice", "signed-document"].includes(providerId);
}

export interface EvidenceClassification {
  level: EvidenceLevel;
  score: number;
  rationale: string;
}

export function freshnessStatus(date: string | undefined, now = new Date()): FreshnessStatus {
  if (!date) return "UNKNOWN";
  const timestamp = Date.parse(date);
  if (Number.isNaN(timestamp)) return "UNKNOWN";
  const days = Math.max(0, (now.getTime() - timestamp) / 86_400_000);
  if (days <= 45) return "CURRENT";
  if (days <= 120) return "RECENT";
  if (days <= 365) return "AGING";
  return "STALE";
}

export function freshnessPenalty(status: FreshnessStatus): number {
  if (status === "STALE") return 18;
  if (status === "AGING") return 9;
  if (status === "UNKNOWN") return 5;
  return 0;
}

export function classifyEvidence(input: {
  sourceClass: SourceClass;
  hasPrimaryDocument: boolean;
  independentAgreementCount: number;
  contradictoryCount: number;
  retrievedAt?: string;
  publishedAt?: string;
}, now = new Date()): EvidenceClassification {
  const freshness = freshnessStatus(input.retrievedAt ?? input.publishedAt, now);
  const baseByClass: Record<SourceClass, number> = {
    PRIMARY_OFFICIAL: 90,
    AUTHORITATIVE_DOCUMENT: 78,
    REPUTABLE_SECONDARY: 64,
    MARKET_SIGNAL: 50,
    USER_ASSERTION: 32,
  };
  let level: EvidenceLevel;
  let rationale: string;
  if (input.contradictoryCount > 0) {
    level = "INDICATIVE";
    rationale = "Retained as indicative because an open contradictory claim overlaps the same attribute and period. Neither value is silently preferred.";
  } else if (input.sourceClass === "PRIMARY_OFFICIAL" && input.hasPrimaryDocument) {
    level = "VERIFIED";
    rationale = "Directly evidenced by an identified primary official source with a retained document snapshot.";
  } else if (input.independentAgreementCount >= 1 && input.sourceClass !== "USER_ASSERTION") {
    level = input.sourceClass === "PRIMARY_OFFICIAL" || input.sourceClass === "AUTHORITATIVE_DOCUMENT" ? "CORROBORATED" : "CORROBORATED";
    rationale = `${input.independentAgreementCount + 1} independent sources agree. This is corroborated, not independently verified by TECTUM.`;
  } else if (input.sourceClass === "USER_ASSERTION") {
    level = "ASSUMED";
    rationale = "User-supplied assertion or estimate without an independent primary source.";
  } else if (
    input.sourceClass === "REPUTABLE_SECONDARY" ||
    input.sourceClass === "MARKET_SIGNAL" ||
    input.sourceClass === "PRIMARY_OFFICIAL" ||
    input.sourceClass === "AUTHORITATIVE_DOCUMENT"
  ) {
    level = "INDICATIVE";
    rationale = input.sourceClass === "MARKET_SIGNAL"
      ? "Marketplace or automated estimate is a market signal, not a verified fact."
      : "Single supporting source without the conditions required for verification or corroboration.";
  } else {
    level = "UNKNOWN";
    rationale = "Insufficient source or document evidence.";
  }

  let score = baseByClass[input.sourceClass];
  if (input.hasPrimaryDocument) score += 5;
  if (input.independentAgreementCount > 0) score += Math.min(15, input.independentAgreementCount * 7);
  if (input.contradictoryCount > 0) score -= Math.min(35, input.contradictoryCount * 18);
  score -= freshnessPenalty(freshness);
  score = Math.max(0, Math.min(100, Math.round(score)));
  return { level, score, rationale };
}

export function evidenceWeight(level: EvidenceLevel): number {
  switch (level) {
    case "VERIFIED": return 1;
    case "CORROBORATED": return 0.8;
    case "INDICATIVE": return 0.5;
    case "ASSUMED": return 0.2;
    case "UNKNOWN": return 0;
  }
}

export function valuesEqual(a: AttributeValue | undefined, b: AttributeValue | undefined): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return a === b;
  if (typeof a === "number" && typeof b === "number") {
    return Math.abs(a - b) < 1e-9;
  }
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

export function periodsOverlap(a: PropertyClaim, b: PropertyClaim): boolean {
  const aStart = a.effectiveFrom ? Date.parse(a.effectiveFrom) : -Infinity;
  const aEnd = a.effectiveTo ? Date.parse(a.effectiveTo) : Infinity;
  const bStart = b.effectiveFrom ? Date.parse(b.effectiveFrom) : -Infinity;
  const bEnd = b.effectiveTo ? Date.parse(b.effectiveTo) : Infinity;
  if ([aStart, aEnd, bStart, bEnd].some((value) => value !== -Infinity && value !== Infinity && Number.isNaN(value))) {
    return true;
  }
  return aStart <= bEnd && bStart <= aEnd;
}

export function compareClaims(
  a: PropertyClaim,
  b: PropertyClaim,
): { conflict: boolean; reason?: string } {
  if (a.propertyId !== b.propertyId || a.attribute !== b.attribute) {
    return { conflict: false };
  }
  if (a.status === "WITHDRAWN" || b.status === "WITHDRAWN") return { conflict: false };
  if (a.status === "SUPERSEDED" || b.status === "SUPERSEDED") return { conflict: false };
  if (valuesEqual(a.value, b.value)) return { conflict: false };
  if (a.currency && b.currency && a.currency !== b.currency) {
    return { conflict: false, reason: "Currencies differ; values are not directly comparable." };
  }
  if (a.unit && b.unit && a.unit !== b.unit) {
    return { conflict: false, reason: "Units differ; values are not directly comparable." };
  }
  if (a.asOf && b.asOf && a.asOf !== b.asOf) {
    return { conflict: false, reason: "Claims refer to different as-of dates and are retained as temporal versions." };
  }
  if (!periodsOverlap(a, b)) {
    return { conflict: false, reason: "Effective periods do not overlap." };
  }
  const temporalNote = a.asOf || b.asOf
    ? "One claim has no as-of date while the other is dated, so the temporal relationship is unresolved."
    : "No as-of dates separate the claims and their effective periods overlap.";
  return {
    conflict: true,
    reason: `Sources disagree for "${a.attribute}" (${formatClaimValue(a)} vs ${formatClaimValue(b)}). ${temporalNote}`,
  };
}

export function formatClaimValue(claim: Pick<PropertyClaim, "value" | "unit" | "currency"> | { value: AttributeValue; unit?: string; currency?: string }): string {
  if (claim.value === null || claim.value === undefined) return "UNKNOWN";
  if (typeof claim.value === "number") {
    const formatted = new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 2 }).format(claim.value);
    return [claim.currency, formatted, claim.unit].filter(Boolean).join(" ");
  }
  return String(claim.value);
}

const ADDRESS_ABBREVIATIONS: Record<string, string> = {
  rd: "road", st: "street", ave: "avenue", av: "avenue", dr: "drive", tce: "terrace",
  hwy: "highway", pde: "parade", pl: "place", blvd: "boulevard", crt: "court",
  ln: "lane", gr: "grove", cl: "close", esp: "esplanade", mt: "mount", nth: "north",
  sth: "south", gdns: "gardens", hts: "heights", sq: "square", cct: "circuit", rtt: "route",
};

export function normaliseAddress(address: string): string {
  return address
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\b(unit|apt|apartment|flat)\s*[0-9a-z/-]*\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => ADDRESS_ABBREVIATIONS[token] ?? token)
    .join(" ");
}

export function addressTokens(address: string): string[] {
  return normaliseAddress(address).split(" ").filter(Boolean);
}

export function tokenSimilarity(left: string, right: string): number {
  const a = new Set(addressTokens(left));
  const b = new Set(addressTokens(right));
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function normaliseJurisdiction(raw: string | undefined): TectumJurisdiction | null {
  if (!raw) return null;
  const value = raw.trim().toUpperCase();
  if (["NZ", "NEW ZEALAND", "NEW ZEALAND / AOTEAROA", "AOTEAROA"].includes(value)) return "NZ";
  if (["AU", "AUS", "AUSTRALIA"].includes(value)) return "AU";
  return null;
}

export function classifySourceKind(providerId: string, accessMethod: "MANUAL_CSV" | "API" | "RESEARCH" | "USER_ENTRY"): PropertyClaim["sourceClass"] extends never ? never : "STATUTORY_RECORD" | "REGISTER" | "OFFICIAL_DATASET" | "REGULATOR" | "PROFESSIONAL_DOCUMENT" | "MARKET_DATA" | "MARKETPLACE" | "UPLOADED_DOCUMENT" | "USER_NOTE" | "RESEARCH_SNIPPET" {
  if (accessMethod === "USER_ENTRY") return "USER_NOTE";
  if (accessMethod === "RESEARCH") return "RESEARCH_SNIPPET";
  if (["linz-landonline", "nsw-lrs", "qld-titles"].includes(providerId)) return "STATUTORY_RECORD";
  if (["nz-companies-office"].includes(providerId)) return "REGISTER";
  if (["stats-nz", "abs", "natural-hazards-nz", "nsw-planning", "qld-planning", "nz-legislation"].includes(providerId)) return "REGULATOR";
  if (["trademe-property", "domain-au", "realestate-com-au", "homes-co-nz", "oneroof", "realestate-co-nz"].includes(providerId)) return "MARKETPLACE";
  if (["qv-nz", "corelogic-nz", "corelogic-au", "proptrack", "reinZ-reports", "landchecker"].includes(providerId)) return "MARKET_DATA";
  if (providerId === "manual-upload" || providerId === "manual-correction") return "UPLOADED_DOCUMENT";
  return "OFFICIAL_DATASET";
}

export const CURRENT_LEVEL_ORDER: EvidenceLevel[] = ["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"];
