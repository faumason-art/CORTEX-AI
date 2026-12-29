import "server-only";
import type { EvidenceLevel } from "../core";
import {
  ApprovedWebsiteAdapter,
  type CortexKnowledgeEngine,
  type CortexKnowledgeStorage,
  type KnowledgeCategory,
  type SourceAuthority,
} from "../intelligence";
import { CortexRuntimeError, ResearchNotConfiguredError } from "./errors";

/**
 * Guarded external research pipeline.
 *
 * - Uses Tavily search restricted to an approved list of authoritative
 *   property, legal, tax and accounting domains.
 * - Retrieves pages only through the existing ApprovedWebsiteAdapter.
 * - Records findings, dates, authority and evidence classifications.
 * - Stores fetched primary content in the CORTEX knowledge engine.
 * - Screens for differing figures with a conservative heuristic and labels
 *   them as potential conflicts requiring primary-source review.
 *
 * Required environment: TAVILY_API_KEY
 */

export const RESEARCH_REQUIRED_ENV = ["TAVILY_API_KEY"] as const;

const TAVILY_ENDPOINT = "https://api.tavily.com/search";
const SEARCH_TIMEOUT_MS = 20_000;
const MAX_FINDINGS = 8;
const MAX_FETCHED_DOCUMENTS = 4;
const MAX_DOCUMENT_CHARS = 12_000;

export interface ApprovedSourceDefinition {
  id: string;
  name: string;
  baseUrl: string;
  host: string;
  authority: SourceAuthority;
  categories: KnowledgeCategory[];
  jurisdiction: string;
}

function hostFromBaseUrl(baseUrl: string): string {
  return new URL(baseUrl).hostname.toLowerCase().replace(/^www\./, "");
}

function source(
  id: string,
  name: string,
  baseUrl: string,
  authority: SourceAuthority,
  categories: KnowledgeCategory[],
  jurisdiction: string,
): ApprovedSourceDefinition {
  return { id, name, baseUrl, host: hostFromBaseUrl(baseUrl), authority, categories, jurisdiction };
}

export const APPROVED_SOURCE_DEFS: ApprovedSourceDefinition[] = [
  source("source_ird", "Inland Revenue", "https://www.ird.govt.nz", "GOVERNMENT", ["TAX", "PROPERTY", "BUSINESS"], "NZ"),
  source("source_legislation", "New Zealand Legislation", "https://www.legislation.govt.nz", "GOVERNMENT", ["LEGISLATION", "PROPERTY", "TAX"], "NZ"),
  source("source_xrb", "External Reporting Board", "https://www.xrb.govt.nz", "REGULATOR", ["FINANCE", "BUSINESS"], "NZ"),
  source("source_linz", "Land Information New Zealand", "https://www.linz.govt.nz", "GOVERNMENT", ["PROPERTY", "VALUATION", "PLANNING"], "NZ"),
  source("source_mbie", "Ministry of Business, Innovation and Employment", "https://www.mbie.govt.nz", "GOVERNMENT", ["PLANNING", "PROPERTY", "CONSTRUCTION", "BUILDING_CODE"], "NZ"),
  source("source_hud", "Ministry of Housing and Urban Development", "https://www.hud.govt.nz", "GOVERNMENT", ["PROPERTY", "PLANNING"], "NZ"),
  source("source_rbnz", "Reserve Bank of New Zealand", "https://www.rbnz.govt.nz", "GOVERNMENT", ["FINANCE", "MARKET"], "NZ"),
  source("source_treasury", "New Zealand Treasury", "https://www.treasury.govt.nz", "GOVERNMENT", ["FINANCE", "MARKET"], "NZ"),
  source("source_stats", "Stats NZ", "https://www.stats.govt.nz", "GOVERNMENT", ["MARKET", "PROPERTY"], "NZ"),
  source("source_companies", "Companies Office", "https://companies-register.companiesoffice.govt.nz", "GOVERNMENT", ["BUSINESS"], "NZ"),
  source("source_fma", "Financial Markets Authority", "https://www.fma.govt.nz", "REGULATOR", ["FINANCE", "BUSINESS"], "NZ"),
  source("source_caanz", "Chartered Accountants Australia and New Zealand", "https://www.charteredaccountantsanz.com", "PROFESSIONAL_BODY", ["BUSINESS", "FINANCE", "TAX"], "NZ"),
  source("source_tenancy", "Tenancy Services", "https://www.tenancy.govt.nz", "GOVERNMENT", ["PROPERTY", "LEGISLATION"], "NZ"),
  source("source_consumer", "Consumer Protection", "https://www.consumerprotection.govt.nz", "GOVERNMENT", ["PROPERTY", "LEGISLATION"], "NZ"),
  source("source_ifrs", "IFRS Foundation", "https://www.ifrs.org", "PROFESSIONAL_BODY", ["FINANCE", "BUSINESS"], "INTERNATIONAL"),
  source("source_ifac", "International Federation of Accountants", "https://www.ifac.org", "PROFESSIONAL_BODY", ["FINANCE", "BUSINESS"], "INTERNATIONAL"),
  source("source_iaasb", "International Auditing and Assurance Standards Board", "https://www.iaasb.org", "PROFESSIONAL_BODY", ["FINANCE", "BUSINESS"], "INTERNATIONAL"),
  source("source_aasb", "Australian Accounting Standards Board", "https://www.aasb.gov.au", "PROFESSIONAL_BODY", ["FINANCE", "BUSINESS"], "AUSTRALIA"),
];

export const APPROVED_HOSTS = APPROVED_SOURCE_DEFS.map((item) => item.host);

const AUTHORITY_RANK: Record<SourceAuthority, number> = {
  GOVERNMENT: 5,
  LOCAL_AUTHORITY: 5,
  REGULATOR: 5,
  PROFESSIONAL_BODY: 4,
  RESEARCH: 3,
  DATA_PROVIDER: 3,
  MARKETPLACE: 2,
  OTHER: 1,
};

const PRIMARY_AUTHORITIES: SourceAuthority[] = [
  "GOVERNMENT",
  "LOCAL_AUTHORITY",
  "REGULATOR",
  "PROFESSIONAL_BODY",
];

export interface ResearchFinding {
  title: string;
  url: string;
  domain: string;
  sourceName: string;
  authority: SourceAuthority;
  publishedAt?: string;
  retrievedAt: string;
  snippet: string;
  fetched: boolean;
  evidenceLevel: EvidenceLevel;
}

export interface ResearchConflict {
  topic: string;
  values: string[];
  sourceUrls: string[];
  note: string;
}

export interface ResearchResult {
  query: string;
  jurisdiction: string;
  generatedAt: string;
  provider: "Tavily";
  approvedOnly: true;
  findings: ResearchFinding[];
  evidenceLevel: EvidenceLevel;
  conflicts: ResearchConflict[];
  limitations: string[];
  documentsStored: number;
}

export function isResearchConfigured(): boolean {
  return Boolean((process.env.TAVILY_API_KEY ?? "").trim());
}

export function researchMissingEnv(): string[] {
  return isResearchConfigured() ? [] : [...RESEARCH_REQUIRED_ENV];
}

export function createResearchAdapter(): ApprovedWebsiteAdapter {
  return new ApprovedWebsiteAdapter(APPROVED_HOSTS);
}

function matchApprovedSource(url: string): { definition: ApprovedSourceDefinition; host: string } | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const definition = APPROVED_SOURCE_DEFS.find(
      (item) => host === item.host || host.endsWith(`.${item.host}`),
    );
    return definition ? { definition, host } : null;
  } catch {
    return null;
  }
}

/**
 * Ensures every approved source exists in the knowledge storage.
 * Existing entries are preserved.
 */
export async function ensureApprovedSources(storage: CortexKnowledgeStorage): Promise<void> {
  for (const definition of APPROVED_SOURCE_DEFS) {
    const existing = await storage.getSource(definition.id);
    if (existing) continue;
    await storage.saveSource({
      id: definition.id,
      name: definition.name,
      baseUrl: definition.baseUrl,
      authority: definition.authority,
      categories: definition.categories,
      jurisdiction: definition.jurisdiction,
      approved: true,
      accessMethod: "APPROVED_WEB",
      updateFrequencyDays: 30,
      notes: `Approved authoritative source used by the CORTEX research pipeline (${definition.host}).`,
    });
  }
}

function cleanSnippet(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function inferCategories(query: string, definition: ApprovedSourceDefinition): KnowledgeCategory[] {
  const normalized = query.toLowerCase();
  const matched: KnowledgeCategory[] = [];
  const rules: Array<[RegExp, KnowledgeCategory]> = [
    [/\b(tax|gst|income tax|deduct|depreciat|brightline)/, "TAX"],
    [/\b(planning|consent|zoning|district plan|resource consent)/, "PLANNING"],
    [/\b(legal|act|legislation|contract|tenant|lease)/, "LEGISLATION"],
    [/\b(rent|yield|valuation|value|sale|market|house price)/, "MARKET"],
    [/\b(build|construction|code|cost to build)/, "CONSTRUCTION"],
    [/\b(interest|rate|finance|lending|inflation|economy)/, "FINANCE"],
    [/\b(property|land|development|investment)/, "PROPERTY"],
  ];
  for (const [pattern, category] of rules) {
    if (pattern.test(normalized) && definition.categories.includes(category)) {
      matched.push(category);
    }
  }
  return matched.length ? matched : [definition.categories[0]];
}

function normalisePublishedDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

interface FigureClaim {
  key: string;
  value: string;
}

const PERCENT_RE = /([A-Za-z][A-Za-z\s-]{2,60}?)\s*(?:is|of|at|rate of|around|about|approximately|:)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/gi;
const CURRENCY_RE = /([A-Za-z][A-Za-z\s-]{2,60}?)\s*(?:is|of|at|around|about|approximately|costs?|totals?|:)?\s*(?:NZ\$|\$)\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s?(million|billion|m|bn)\b)?/gi;

text;

function normaliseFigureKey(phrase: string): string {
  return phrase
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .slice(-3)
    .join(" ")
    .replace(/[^a-z\s-]/g, "");
}

text;

function extractFigureClaims(source: string): FigureClaim[] {
  const claims: FigureClaim[] = [];
  const slice = source.slice(0, 4_000);
  let match: RegExpExecArray | null;

  PERCENT_RE.lastIndex = 0;
  while ((match = PERCENT_RE.exec(slice)) !== null) {
    const key = normaliseFigureKey(match[1]);
    const numeric = Number(match[2]);
    if (key && Number.isFinite(numeric)) {
      claims.push({ key, value: `${numeric}%` });
    }
    if (claims.length >= 12) break;
  }

  CURRENCY_RE.lastIndex = 0;
  while ((match = CURRENCY_RE.exec(slice)) !== null) {
    const key = normaliseFigureKey(match[1]);
    const numeric = Number(match[2].replace(/,/g, ""));
    const scale = (match[3] ?? "").toLowerCase();
    if (!key || !Number.isFinite(numeric)) continue;
    const amount =
      scale === "m" || scale.startsWith("million")
        ? numeric * 1_000_000
        : scale === "bn" || scale.startsWith("billion")
          ? numeric * 1_000_000_000
          : numeric;
    // Only compare amounts expressed at the same scale to avoid false
    // conflicts such as "$1.2 million" versus "$1,200,000".
    claims.push({ key: `currency: ${key}`, value: `$${amount.toFixed(0)}` });
    if (claims.length >= 24) break;
  }

  return claims;
}

export function detectPotentialConflicts(findings: ResearchFinding[]): ResearchConflict[] {
  const byKey = new Map<string, Map<string, Set<string>>>();

  for (const finding of findings) {
    const claims = extractFigureClaims(`${finding.title}. ${finding.snippet}`);
    for (const claim of claims) {
      if (!byKey.has(claim.key)) byKey.set(claim.key, new Map());
      const values = byKey.get(claim.key)!;
      if (!values.has(claim.value)) values.set(claim.value, new Set());
      values.get(claim.value)!.add(finding.url);
    }
  }

  const conflicts: ResearchConflict[] = [];
  for (const [key, values] of byKey) {
    if (values.size < 2) continue;
    const sourceUrls = new Set<string>();
    for (const urls of values.values()) {
      for (const url of urls) sourceUrls.add(url);
    }
    if (sourceUrls.size < 2) continue;
    conflicts.push({
      topic: key,
      values: Array.from(values.keys()).slice(0, 4),
      sourceUrls: Array.from(sourceUrls).slice(0, 4),
      note: "Automated screening found differing figures in similar wording. Verify against the primary source before relying on either figure.",
    });
    if (conflicts.length >= 4) break;
  }
  return conflicts;
}

interface TavilyResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  published_date?: unknown;
  score?: unknown;
}

interface TavilyResponse {
  results?: TavilyResult[];
}

function providerError(status: number): CortexRuntimeError {
  if (status === 401 || status === 403) {
    return new CortexRuntimeError(
      "RESEARCH_PROVIDER_AUTH",
      502,
      "The research provider rejected the configured credentials. Check TAVILY_API_KEY in Settings → Environment variables. See README.md for setup instructions.",
    );
  }
  if (status === 429) {
    return new CortexRuntimeError(
      "RESEARCH_PROVIDER_RATE_LIMITED",
      503,
      "The research provider rate-limited the request. Try again shortly or narrow the research question.",
    );
  }
  return new CortexRuntimeError(
    "RESEARCH_PROVIDER_ERROR",
    502,
    `The research provider returned an error (${status}). Research was not completed.`,
  );
}

export interface RunResearchInput {
  query: string;
  jurisdiction?: string;
  maxResults?: number;
  knowledge: CortexKnowledgeEngine;
  storage: CortexKnowledgeStorage;
}

export async function runResearch(input: RunResearchInput): Promise<ResearchResult> {
  const apiKey = (process.env.TAVILY_API_KEY ?? "").trim();
  if (!apiKey) throw new ResearchNotConfiguredError([...RESEARCH_REQUIRED_ENV]);

  const query = input.query.trim();
  if (!query) {
    throw new CortexRuntimeError("INVALID_RESEARCH_QUERY", 400, "A research query is required.");
  }

  const jurisdiction = (input.jurisdiction ?? "NZ").trim().toUpperCase().slice(0, 24) || "NZ";
  const maxResults = Math.min(MAX_FINDINGS, Math.max(3, Math.floor(input.maxResults ?? 6)));
  const retrievedAt = new Date().toISOString();

  let response: Response;
  try {
    response = await fetch(TAVILY_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query,
        topic: "general",
        search_depth: "advanced",
        max_results: maxResults,
        include_answer: false,
        include_raw_content: false,
        include_domains: APPROVED_HOSTS,
      }),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && /abort|timeout/i.test(error.name + error.message);
    throw new CortexRuntimeError(
      timedOut ? "RESEARCH_TIMEOUT" : "RESEARCH_UNAVAILABLE",
      timedOut ? 504 : 502,
      timedOut
        ? "The research provider did not respond in time."
        : "The research provider could not be reached. Research was not completed.",
    );
  }

  if (!response.ok) throw providerError(response.status);

  let payload: TavilyResponse;
  try {
    payload = (await response.json()) as TavilyResponse;
  } catch {
    throw new CortexRuntimeError(
      "RESEARCH_PROVIDER_ERROR",
      502,
      "The research provider returned an unreadable response.",
    );
  }

  const rawResults = Array.isArray(payload.results) ? payload.results : [];
  const candidates: Array<{ result: TavilyResult; matched: { definition: ApprovedSourceDefinition; host: string } }> = [];

  for (const result of rawResults) {
    if (typeof result.url !== "string") continue;
    const matched = matchApprovedSource(result.url);
    if (!matched) continue;
    candidates.push({ result, matched });
  }

  candidates.sort((a, b) => {
    const rank = AUTHORITY_RANK[b.matched.definition.authority] - AUTHORITY_RANK[a.matched.definition.authority];
    if (rank !== 0) return rank;
    return Number(b.result.score ?? 0) - Number(a.result.score ?? 0);
  });

  const adapter = createResearchAdapter();
  const findings: ResearchFinding[] = [];
  let documentsStored = 0;

  for (const candidate of candidates.slice(0, maxResults)) {
    const { result, matched } = candidate;
    const url = String(result.url);
    const title = cleanSnippet(result.title, 180) || matched.definition.name;
    const searchSnippet = cleanSnippet(result.content, 900);
    const publishedFromSearch = normalisePublishedDate(result.published_date);
    let snippet = searchSnippet;
    let publishedAt = publishedFromSearch;
    let fetched = false;

    if (findings.filter((item) => item.fetched).length < MAX_FETCHED_DOCUMENTS) {
      try {
        const page = await adapter.fetchPage(url);
        const finalMatch = matchApprovedSource(page.finalUrl);
        if (!finalMatch || finalMatch.definition.id !== matched.definition.id) {
          throw new Error("Research fetch redirected outside the approved source.");
        }
        fetched = true;
        snippet = cleanSnippet(page.content, 900) || snippet;
        publishedAt = publishedAt ?? normalisePublishedDate(page.publishedAt);

        if (page.content.trim()) {
          const categories = inferCategories(query, matched.definition);
          await input.knowledge.ingestDocument(
            matched.definition.id,
            cleanSnippet(page.title, 180) || title,
            page.content.slice(0, MAX_DOCUMENT_CHARS),
            categories[0],
            jurisdiction === "NZ" ? "NZ" : matched.definition.jurisdiction,
            {
              url: page.finalUrl,
              query,
              publishedAt: publishedAt ?? null,
              retrievedAt,
              authority: matched.definition.authority,
              evidenceLevel: "INDICATIVE",
              sourceName: matched.definition.name,
            },
          );
          documentsStored += 1;
        }
      } catch {
        fetched = false;
      }
    }

    const authoritative = PRIMARY_AUTHORITIES.includes(matched.definition.authority);
    const evidenceLevel: EvidenceLevel = fetched && authoritative ? "CORROBORATED" : "INDICATIVE";

    findings.push({
      title,
      url,
      domain: matched.host,
      sourceName: matched.definition.name,
      authority: matched.definition.authority,
      publishedAt,
      retrievedAt,
      snippet,
      fetched,
      evidenceLevel,
    });
  }

  const limitations: string[] = [
    "Research is restricted to the approved authoritative domains configured for CORTEX.",
    "Automated conflict screening is a heuristic and does not replace reviewing the primary sources.",
    "Last-updated dates are recorded only where the source or search provider exposes them.",
  ];
  if (!findings.length) {
    limitations.push("No approved authoritative results were returned for this query. Treat the topic as UNKNOWN unless other evidence exists.");
  }
  if (findings.length > 0 && findings.every((finding) => !finding.fetched)) {
    limitations.push("Search snippets were returned, but full source pages could not be retrieved. Evidence is indicative only.");
  }

  const fetchedPrimaryDomains = new Set(
    findings
      .filter((finding) => finding.fetched && PRIMARY_AUTHORITIES.includes(finding.authority))
      .map((finding) => finding.domain),
  );

  const overall: EvidenceLevel =
    findings.length === 0
      ? "UNKNOWN"
      : fetchedPrimaryDomains.size >= 2
        ? "CORROBORATED"
        : "INDICATIVE";

  return {
    query,
    jurisdiction,
    generatedAt: retrievedAt,
    provider: "Tavily",
    approvedOnly: true,
    findings,
    evidenceLevel: overall,
    conflicts: detectPotentialConflicts(findings),
    limitations,
    documentsStored,
  };
}

export function researchSummary(result: ResearchResult) {
  return {
    query: result.query,
    jurisdiction: result.jurisdiction,
    retrievedAt: result.generatedAt,
    evidenceLevel: result.evidenceLevel,
    findings: result.findings.map((finding) => ({
      title: finding.title,
      url: finding.url,
      domain: finding.domain,
      sourceName: finding.sourceName,
      authority: finding.authority,
      publishedAt: finding.publishedAt ?? null,
      snippet: finding.snippet.slice(0, 600),
      fetched: finding.fetched,
      evidenceLevel: finding.evidenceLevel,
    })),
    conflicts: result.conflicts,
    limitations: result.limitations,
    documentsStored: result.documentsStored,
  };
}

export function toEvidenceLevel(value: string): EvidenceLevel {
  switch (value) {
    case "VERIFIED":
    case "CORROBORATED":
    case "INDICATIVE":
    case "ASSUMED":
    case "UNKNOWN":
      return value;
    default:
      return "INDICATIVE";
  }
}
