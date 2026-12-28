
/**
 * CORTEX AI — INTELLIGENCE ARCHITECTURE
 * File: src/lib/cortex/intelligence.ts
 *
 * Shared by CORTEX AI and CORTEX CONCIERGE.
 *
 * Provides:
 * 1. Knowledge-source registry
 * 2. Approved website/document ingestion
 * 3. Evidence and rule classification
 * 4. Knowledge freshness tracking
 * 5. Property listing intelligence
 * 6. Comparable-sales analysis
 * 7. Property value estimation
 * 8. Development feasibility calculations
 * 9. Target-profit purchase-price calculations
 * 10. Scenario and sensitivity analysis
 * 11. Feedback and evaluation records
 *
 * This is a server-side foundation.
 * Connect real data providers before relying on its outputs.
 */

// ============================================================
// 1. SHARED TYPES
// ============================================================

export type KnowledgeCategory =
  | "BUILDING_CODE"
  | "LEGISLATION"
  | "PLANNING"
  | "PROPERTY"
  | "VALUATION"
  | "TAX"
  | "FINANCE"
  | "CONSTRUCTION"
  | "INFRASTRUCTURE"
  | "MARKET"
  | "ENVIRONMENT"
  | "BUSINESS"
  | "OTHER";

export type KnowledgeStatus =
  | "VERIFIED"
  | "CORROBORATED"
  | "INDICATIVE"
  | "ASSUMED"
  | "UNKNOWN"
  | "SUPERSEDED";

export type SourceAuthority =
  | "GOVERNMENT"
  | "LOCAL_AUTHORITY"
  | "REGULATOR"
  | "PROFESSIONAL_BODY"
  | "DATA_PROVIDER"
  | "MARKETPLACE"
  | "RESEARCH"
  | "OTHER";

export interface KnowledgeSource {
  id: string;
  name: string;
  baseUrl?: string;
  authority: SourceAuthority;
  categories: KnowledgeCategory[];
  jurisdiction: string;
  approved: boolean;
  accessMethod:
    | "MANUAL"
    | "API"
    | "DOCUMENT"
    | "APPROVED_WEB";
  updateFrequencyDays: number;
  lastChecked?: string;
  notes?: string;
}

export interface KnowledgeDocument {
  id: string;
  sourceId: string;
  title: string;
  url?: string;
  category: KnowledgeCategory;
  jurisdiction: string;
  content: string;
  contentHash: string;
  publishedAt?: string;
  retrievedAt: string;
  reviewAfter?: string;
  status: KnowledgeStatus;
  version?: string;
  metadata: Record<string, unknown>;
}

export interface KnowledgeRule {
  id: string;
  documentId: string;
  title: string;
  ruleText: string;
  category: KnowledgeCategory;
  jurisdiction: string;
  status: KnowledgeStatus;
  effectiveFrom?: string;
  effectiveTo?: string;
  sourceUrl?: string;
  reviewedAt?: string;
  conditions: string[];
  exceptions: string[];
  relatedRules: string[];
}

export interface KnowledgeQuery {
  query: string;
  categories?: KnowledgeCategory[];
  jurisdiction?: string;
  includeSuperseded?: boolean;
  limit?: number;
}

export interface KnowledgeSearchResult {
  document: KnowledgeDocument;
  relevance: number;
}

export interface KnowledgeFeedback {
  id: string;
  userId: string;
  subjectId: string;
  type:
    | "CORRECTION"
    | "CONFIRMATION"
    | "MISSING_INFORMATION"
    | "OUTDATED_INFORMATION"
    | "USEFUL_RESULT";
  explanation: string;
  createdAt: string;
  reviewed: boolean;
}

// ============================================================
// 2. KNOWLEDGE STORAGE
// ============================================================

export interface CortexKnowledgeStorage {
  saveSource(source: KnowledgeSource): Promise<void>;

  getSources(): Promise<KnowledgeSource[]>;

  getSource(id: string): Promise<KnowledgeSource | undefined>;

  saveDocument(document: KnowledgeDocument): Promise<void>;

  getDocuments(): Promise<KnowledgeDocument[]>;

  saveRule(rule: KnowledgeRule): Promise<void>;

  getRules(): Promise<KnowledgeRule[]>;

  saveFeedback(feedback: KnowledgeFeedback): Promise<void>;

  getFeedback(): Promise<KnowledgeFeedback[]>;
}

/**
 * Temporary storage for development.
 *
 * Replace with Supabase or another persistent database
 * before production use.
 */
export class InMemoryKnowledgeStorage
  implements CortexKnowledgeStorage
{
  private sources = new Map<string, KnowledgeSource>();
  private documents = new Map<string, KnowledgeDocument>();
  private rules = new Map<string, KnowledgeRule>();
  private feedback = new Map<string, KnowledgeFeedback>();

  async saveSource(source: KnowledgeSource) {
    this.sources.set(source.id, source);
  }

  async getSources() {
    return Array.from(this.sources.values());
  }

  async getSource(id: string) {
    return this.sources.get(id);
  }

  async saveDocument(document: KnowledgeDocument) {
    this.documents.set(document.id, document);
  }

  async getDocuments() {
    return Array.from(this.documents.values());
  }

  async saveRule(rule: KnowledgeRule) {
    this.rules.set(rule.id, rule);
  }

  async getRules() {
    return Array.from(this.rules.values());
  }

  async saveFeedback(feedback: KnowledgeFeedback) {
    this.feedback.set(feedback.id, feedback);
  }

  async getFeedback() {
    return Array.from(this.feedback.values());
  }
}

// ============================================================
// 3. UTILITIES
// ============================================================

function id(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function timestamp(): string {
  return new Date().toISOString();
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function hashText(text: string): string {
  let hash = 2166136261;

  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(16);
}

function cleanHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// ============================================================
// 4. KNOWLEDGE SOURCE REGISTRY
// ============================================================

export class CortexSourceRegistry {
  constructor(
    private storage: CortexKnowledgeStorage
  ) {}

  async register(
    source: Omit<KnowledgeSource, "id">
  ): Promise<KnowledgeSource> {
    const existing = await this.storage.getSources();

    const duplicate = existing.find(
      (item) =>
        item.name.toLowerCase() ===
        source.name.toLowerCase()
    );

    if (duplicate) {
      throw new Error("This source is already registered.");
    }

    const record: KnowledgeSource = {
      ...source,
      id: id("source"),
    };

    await this.storage.saveSource(record);

    return record;
  }

  async approve(id: string): Promise<void> {
    const source = await this.storage.getSource(id);

    if (!source) {
      throw new Error("Knowledge source not found.");
    }

    await this.storage.saveSource({
      ...source,
      approved: true,
    });
  }

  async getApproved(): Promise<KnowledgeSource[]> {
    const sources = await this.storage.getSources();

    return sources.filter((source) => source.approved);
  }

  async dueForReview(): Promise<KnowledgeSource[]> {
    const sources = await this.storage.getSources();

    return sources.filter((source) => {
      if (!source.approved) return false;
      if (!source.lastChecked) return true;

      const lastChecked = new Date(
        source.lastChecked
      ).getTime();

      const days =
        (Date.now() - lastChecked) /
        (1000 * 60 * 60 * 24);

      return days >= source.updateFrequencyDays;
    });
  }
}

// ============================================================
// 5. APPROVED WEBSITE INGESTION
// ============================================================

export interface WebsiteFetchResult {
  title: string;
  content: string;
  finalUrl: string;
  publishedAt?: string;
  version?: string;
}

export interface CortexWebsiteAdapter {
  fetchPage(
    url: string
  ): Promise<WebsiteFetchResult>;
}

/**
 * Basic approved-domain website adapter.
 *
 * It does not crawl the entire internet.
 * It only fetches explicitly approved URLs on approved domains.
 *
 * For production, use dedicated source connectors and respect
 * robots.txt, site terms, copyright, authentication and API limits.
 */
export class ApprovedWebsiteAdapter
  implements CortexWebsiteAdapter
{
  constructor(
    private allowedHosts: string[]
  ) {}

  async fetchPage(
    url: string
  ): Promise<WebsiteFetchResult> {
    const parsed = new URL(url);

    if (parsed.protocol !== "https:") {
      throw new Error("Only HTTPS sources are permitted.");
    }

    const host = parsed.hostname.toLowerCase();

    const approved = this.allowedHosts.some(
      (allowed) =>
        host === allowed ||
        host.endsWith(`.${allowed}`)
    );

    if (!approved) {
      throw new Error(
        "This website domain has not been approved."
      );
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "CORTEX-Knowledge-Research/1.0",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(
        `Website request failed: ${response.status}`
      );
    }

    const contentType =
      response.headers.get("content-type") ?? "";

    if (!contentType.includes("text/html")) {
      throw new Error(
        "This adapter currently supports HTML pages only."
      );
    }

    const html = await response.text();

    if (html.length > 5_000_000) {
      throw new Error("Source page exceeds the size limit.");
    }

    const title =
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim() ?? parsed.hostname;

    return {
      title,
      content: cleanHtml(html),
      finalUrl: response.url,
      publishedAt:
        response.headers.get("last-modified") ?? undefined,
    };
  }
}

// ============================================================
// 6. KNOWLEDGE INGESTION ENGINE
// ============================================================

export class CortexKnowledgeEngine {
  private registry: CortexSourceRegistry;

  constructor(
    private storage: CortexKnowledgeStorage,
    private websiteAdapter?: CortexWebsiteAdapter
  ) {
    this.registry = new CortexSourceRegistry(storage);
  }

  get sourceRegistry() {
    return this.registry;
  }

  async ingestWebsite(
    sourceId: string,
    url: string,
    category: KnowledgeCategory,
    jurisdiction: string
  ): Promise<KnowledgeDocument> {
    if (!this.websiteAdapter) {
      throw new Error(
        "No approved website adapter is configured."
      );
    }

    const source = await this.storage.getSource(sourceId);

    if (!source || !source.approved) {
      throw new Error(
        "This knowledge source has not been approved."
      );
    }

    const result =
      await this.websiteAdapter.fetchPage(url);

    const contentHash = hashText(result.content);

    const documents = await this.storage.getDocuments();

    const existing = documents.find(
      (document) =>
        document.sourceId === sourceId &&
        document.url === result.finalUrl &&
        document.contentHash === contentHash
    );

    if (existing) {
      return existing;
    }

    const document: KnowledgeDocument = {
      id: id("document"),
      sourceId,
      title: result.title,
      url: result.finalUrl,
      category,
      jurisdiction,
      content: result.content,
      contentHash,
      publishedAt: result.publishedAt,
      retrievedAt: timestamp(),
      status: "INDICATIVE",
      version: result.version,
      metadata: {
        ingestionMethod: "APPROVED_WEB",
      },
    };

    await this.storage.saveDocument(document);

    await this.storage.saveSource({
      ...source,
      lastChecked: timestamp(),
    });

    return document;
  }

  async ingestDocument(
    sourceId: string,
    title: string,
    content: string,
    category: KnowledgeCategory,
    jurisdiction: string,
    metadata: Record<string, unknown> = {}
  ): Promise<KnowledgeDocument> {
    const source = await this.storage.getSource(sourceId);

    if (!source || !source.approved) {
      throw new Error(
        "This document source has not been approved."
      );
    }

    if (!content.trim()) {
      throw new Error("Document content is empty.");
    }

    const document: KnowledgeDocument = {
      id: id("document"),
      sourceId,
      title,
      category,
      jurisdiction,
      content,
      contentHash: hashText(content),
      retrievedAt: timestamp(),
      status: "INDICATIVE",
      metadata: {
        ...metadata,
        ingestionMethod: "DOCUMENT",
      },
    };

    await this.storage.saveDocument(document);

    return document;
  }

  async search(
    query: KnowledgeQuery
  ): Promise<KnowledgeSearchResult[]> {
    const documents = await this.storage.getDocuments();

    const terms = normalise(query.query)
      .split(" ")
      .filter((term) => term.length > 2);

    return documents
      .filter((document) => {
        if (
          query.jurisdiction &&
          document.jurisdiction !== query.jurisdiction
        ) {
          return false;
        }

        if (
          query.categories?.length &&
          !query.categories.includes(document.category)
        ) {
          return false;
        }

        if (
          !query.includeSuperseded &&
          document.status === "SUPERSEDED"
        ) {
          return false;
        }

        return true;
      })
      .map((document) => {
        const haystack = normalise(
          `${document.title} ${document.content}`
        );

        const matches = terms.filter((term) =>
          haystack.includes(term)
        ).length;

        const relevance =
          terms.length > 0 ? matches / terms.length : 0;

        return { document, relevance };
      })
      .filter((item) => item.relevance > 0)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, query.limit ?? 15);
  }

  async markSuperseded(
    documentId: string
  ): Promise<void> {
    const documents = await this.storage.getDocuments();

    const document = documents.find(
      (item) => item.id === documentId
    );

    if (!document) {
      throw new Error("Document not found.");
    }

    await this.storage.saveDocument({
      ...document,
      status: "SUPERSEDED",
    });
  }

  async getKnowledgeCoverage() {
    const [sources, documents, rules] =
      await Promise.all([
        this.storage.getSources(),
        this.storage.getDocuments(),
        this.storage.getRules(),
      ]);

    return {
      registeredSources: sources.length,
      approvedSources: sources.filter(
        (source) => source.approved
      ).length,
      documents: documents.length,
      rules: rules.length,
      categories: Array.from(
        new Set(documents.map((doc) => doc.category))
      ),
      jurisdictions: Array.from(
        new Set(documents.map((doc) => doc.jurisdiction))
      ),
      lastUpdated:
        documents
          .map((doc) => doc.retrievedAt)
          .sort()
          .at(-1) ?? null,
    };
  }
}

// ============================================================
// 7. RULE EXTRACTION AND MANAGEMENT
// ============================================================

export class CortexRuleEngine {
  constructor(
    private storage: CortexKnowledgeStorage
  ) {}

  /**
   * Rules must be reviewed before being classified as verified.
   * This method stores a proposed rule, not an automatic legal
   * determination.
   */
  async addProposedRule(
    input: Omit<
      KnowledgeRule,
      "id" | "status" | "reviewedAt"
    >
  ): Promise<KnowledgeRule> {
    const rule: KnowledgeRule = {
      ...input,
      id: id("rule"),
      status: "INDICATIVE",
    };

    await this.storage.saveRule(rule);

    return rule;
  }

  async reviewRule(
    ruleId: string,
    status: "VERIFIED" | "CORROBORATED" | "UNKNOWN"
  ): Promise<void> {
    const rules = await this.storage.getRules();

    const rule = rules.find(
      (item) => item.id === ruleId
    );

    if (!rule) {
      throw new Error("Rule not found.");
    }

    await this.storage.saveRule({
      ...rule,
      status,
      reviewedAt: timestamp(),
    });
  }

  async findApplicableRules(
    query: string,
    jurisdiction: string
  ): Promise<KnowledgeRule[]> {
    const rules = await this.storage.getRules();

    const terms = normalise(query)
      .split(" ")
      .filter((term) => term.length > 2);

    return rules
      .filter(
        (rule) =>
          rule.jurisdiction === jurisdiction &&
          rule.status !== "SUPERSEDED"
      )
      .map((rule) => {
        const content = normalise(
          `${rule.title} ${rule.ruleText} ${rule.conditions.join(" ")}`
        );

        const score = terms.filter((term) =>
          content.includes(term)
        ).length;

        return { rule, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        const verificationWeight = (status: KnowledgeStatus) =>
          status === "VERIFIED" ? 3 :
          status === "CORROBORATED" ? 2 :
          status === "INDICATIVE" ? 1 : 0;

        return (
          b.score - a.score ||
          verificationWeight(b.rule.status) -
            verificationWeight(a.rule.status)
        );
      })
      .map((item) => item.rule);
  }
}

// ============================================================
// 8. PROPERTY LISTING INTELLIGENCE
// ============================================================

export interface PropertyListing {
  id: string;
  address: string;
  suburb: string;
  city: string;
  region: string;
  country: string;
  listingUrl?: string;
  askingPrice?: number;
  landAreaSqm?: number;
  floorAreaSqm?: number;
  bedrooms?: number;
  bathrooms?: number;
  propertyType?: string;
  zoning?: string;
  description?: string;
  sourceName: string;
  retrievedAt: string;
  features: string[];
  knownIssues: string[];
}

export interface ComparableSale {
  id: string;
  address: string;
  salePrice: number;
  saleDate: string;
  landAreaSqm?: number;
  floorAreaSqm?: number;
  propertyType: string;
  suburb: string;
  source: string;
  verified: boolean;
}

export interface ListingConnector {
  name: string;

  searchListings(
    criteria: Record<string, unknown>
  ): Promise<PropertyListing[]>;

  getListing(
    listingId: string
  ): Promise<PropertyListing | undefined>;
}

/**
 * CORTEX does not scrape every property website.
 * Connect licensed APIs, authorised feeds and permitted sources
 * through ListingConnector implementations.
 */
export class CortexListingRegistry {
  private connectors =
    new Map<string, ListingConnector>();

  register(connector: ListingConnector): void {
    if (this.connectors.has(connector.name)) {
      throw new Error("Listing connector already exists.");
    }

    this.connectors.set(connector.name, connector);
  }

  async searchAll(
    criteria: Record<string, unknown>
  ): Promise<PropertyListing[]> {
    const results = await Promise.allSettled(
      Array.from(this.connectors.values()).map(
        (connector) =>
          connector.searchListings(criteria)
      )
    );

    return results.flatMap((result) =>
      result.status === "fulfilled"
        ? result.value
        : []
    );
  }

  getConnectedSources(): string[] {
    return Array.from(this.connectors.keys());
  }
}

// ============================================================
// 9. PROPERTY VALUE ANALYSIS
// ============================================================

export interface ValuationAssumptions {
  adjustmentPercentage?: number;
  minimumComparableCount?: number;
}

export interface PropertyValueAnalysis {
  estimatedValue: number | null;
  lowerRange: number | null;
  upperRange: number | null;
  comparableCount: number;
  verifiedComparableCount: number;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  methodology: string;
  comparableEvidence: ComparableSale[];
  limitations: string[];
}

function median(values: number[]): number {
  if (!values.length) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

export function estimatePropertyValue(
  listing: PropertyListing,
  comparables: ComparableSale[],
  assumptions: ValuationAssumptions = {}
): PropertyValueAnalysis {
  const relevant = comparables.filter((sale) => {
    if (
      sale.suburb.toLowerCase() !==
      listing.suburb.toLowerCase()
    ) {
      return false;
    }

    if (
      listing.propertyType &&
      sale.propertyType.toLowerCase() !==
        listing.propertyType.toLowerCase()
    ) {
      return false;
    }

    const saleDate = new Date(sale.saleDate).getTime();

    if (!Number.isFinite(saleDate)) return false;

    const ageDays =
      (Date.now() - saleDate) / (1000 * 60 * 60 * 24);

    return ageDays >= 0 && ageDays <= 730;
  });

  const limitations: string[] = [];

  if (relevant.length < 3) {
    limitations.push(
      "Fewer than three recent comparable sales were found."
    );
  }

  const verified = relevant.filter(
    (sale) => sale.verified
  );

  if (!verified.length) {
    limitations.push(
      "No comparable sale has been marked as verified."
    );
  }

  const prices = relevant.map((sale) => sale.salePrice);

  if (!prices.length) {
    return {
      estimatedValue: null,
      lowerRange: null,
      upperRange: null,
      comparableCount: 0,
      verifiedComparableCount: 0,
      confidence: "LOW",
      methodology:
        "Comparable-sales analysis could not be completed.",
      comparableEvidence: [],
      limitations: [
        ...limitations,
        "No suitable comparable sales were supplied.",
      ],
    };
  }

  const adjustment =
    1 + (assumptions.adjustmentPercentage ?? 0) / 100;

  const estimated = median(prices) * adjustment;

  const confidence =
    relevant.length >= 5 && verified.length >= 3
      ? "HIGH"
      : relevant.length >= 3 && verified.length >= 1
        ? "MEDIUM"
        : "LOW";

  return {
    estimatedValue: Math.round(estimated),
    lowerRange: Math.round(estimated * 0.9),
    upperRange: Math.round(estimated * 1.1),
    comparableCount: relevant.length,
    verifiedComparableCount: verified.length,
    confidence,
    methodology:
      "Median of supplied recent comparable sales, with an optional explicit adjustment.",
    comparableEvidence: relevant,
    limitations,
  };
}

// ============================================================
// 10. DEVELOPMENT AND INVESTMENT FEASIBILITY
// ============================================================

export interface PropertyProjectCosts {
  construction: number;
  professionalFees: number;
  councilAndConsents: number;
  infrastructure: number;
  contingency: number;
  finance: number;
  holding: number;
  marketingAndSales: number;
  other: number;
}

export interface AcquisitionCosts {
  fixed: number;
  percentageOfPurchasePrice: number;
}

export interface PropertyFeasibilityInput {
  expectedGrossDevelopmentValue: number;
  costs: PropertyProjectCosts;
  acquisition: AcquisitionCosts;
  targetProfit: number;
  askingPrice?: number;
}

export interface PropertyFeasibilityResult {
  grossDevelopmentValue: number;
  totalProjectCostsExcludingPurchase: number;
  purchasePrice: number;
  acquisitionCosts: number;
  totalCost: number;
  projectedProfit: number;
  profitMargin: number;
  returnOnCost: number;
  maximumPurchasePrice: number;
  askingPrice?: number;
  askingPriceProfit?: number;
  askingPriceMeetsTarget?: boolean;
  assumptions: string[];
  warnings: string[];
}

function sumProjectCosts(
  costs: PropertyProjectCosts
): number {
  return (
    costs.construction +
    costs.professionalFees +
    costs.councilAndConsents +
    costs.infrastructure +
    costs.contingency +
    costs.finance +
    costs.holding +
    costs.marketingAndSales +
    costs.other
  );
}

export function calculatePropertyFeasibility(
  input: PropertyFeasibilityInput
): PropertyFeasibilityResult {
  const {
    expectedGrossDevelopmentValue: gdv,
    costs,
    acquisition,
    targetProfit,
    askingPrice,
  } = input;

  const values = [
    gdv,
    targetProfit,
    acquisition.fixed,
    acquisition.percentageOfPurchasePrice,
    ...Object.values(costs),
  ];

  if (
    values.some(
      (value) => !Number.isFinite(value) || value < 0
    )
  ) {
    throw new Error(
      "Financial inputs must be valid non-negative numbers."
    );
  }

  if (acquisition.percentageOfPurchasePrice >= 100) {
    throw new Error(
      "Acquisition percentage must be below 100%."
    );
  }

  const projectCosts = sumProjectCosts(costs);

  const fixedCosts =
    projectCosts + acquisition.fixed;

  const purchaseCostMultiplier =
    1 + acquisition.percentageOfPurchasePrice / 100;

  const maximumPurchasePrice = Math.max(
    0,
    (gdv - fixedCosts - targetProfit) /
      purchaseCostMultiplier
  );

  const purchasePrice = askingPrice ?? maximumPurchasePrice;

  const acquisitionCosts =
    acquisition.fixed +
    purchasePrice *
      acquisition.percentageOfPurchasePrice / 100;

  const totalCost =
    projectCosts + purchasePrice + acquisitionCosts;

  const projectedProfit = gdv - totalCost;

  const profitMargin =
    gdv > 0 ? (projectedProfit / gdv) * 100 : 0;

  const returnOnCost =
    totalCost > 0
      ? (projectedProfit / totalCost) * 100
      : 0;

  const askingPriceProfit =
    askingPrice === undefined
      ? undefined
      : gdv -
        projectCosts -
        askingPrice -
        acquisition.fixed -
        askingPrice *
          acquisition.percentageOfPurchasePrice / 100;

  const warnings: string[] = [];

  if (gdv === 0) {
    warnings.push(
      "Gross development value is zero."
    );
  }

  if (projectedProfit < 0) {
    warnings.push(
      "The scenario produces a projected loss."
    );
  }

  if (
    askingPrice !== undefined &&
    askingPrice > maximumPurchasePrice
  ) {
    warnings.push(
      "The asking price exceeds the calculated maximum purchase price for the stated target profit."
    );
  }

  return {
    grossDevelopmentValue: gdv,
    totalProjectCostsExcludingPurchase: projectCosts,
    purchasePrice,
    acquisitionCosts,
    totalCost,
    projectedProfit,
    profitMargin,
    returnOnCost,
    maximumPurchasePrice: Math.round(
      maximumPurchasePrice
    ),
    askingPrice,
    askingPriceProfit,
    askingPriceMeetsTarget:
      askingPrice === undefined
        ? undefined
        : askingPrice <= maximumPurchasePrice,
    assumptions: [
      "All supplied costs and revenue estimates are assumed to be accurate.",
      "The gross development value is an estimate, not a guaranteed sale price.",
      "Tax, GST, financing and transaction treatment must be checked for the actual project.",
      "The acquisition percentage is applied to the purchase price.",
      "The target profit is measured in currency units, not as a percentage.",
    ],
    warnings,
  };
}

// ============================================================
// 11. SENSITIVITY ANALYSIS
// ============================================================

export interface SensitivityScenario {
  label: string;
  gdvChangePercentage: number;
  costChangePercentage: number;
  result: PropertyFeasibilityResult;
}

export function runSensitivityAnalysis(
  input: PropertyFeasibilityInput
): SensitivityScenario[] {
  const scenarios = [
    {
      label: "Downside",
      gdv: -10,
      costs: 15,
    },
    {
      label: "Moderate downside",
      gdv: -5,
      costs: 10,
    },
    {
      label: "Base case",
      gdv: 0,
      costs: 0,
    },
    {
      label: "Moderate upside",
      gdv: 5,
      costs: -3,
    },
    {
      label: "Upside",
      gdv: 10,
      costs: -5,
    },
  ];

  return scenarios.map((scenario) => {
    const adjustedCosts = Object.fromEntries(
      Object.entries(input.costs).map(
        ([key, value]) => [
          key,
          value *
            (1 + scenario.costs / 100),
        ]
      )
    ) as unknown as PropertyProjectCosts;

    const result = calculatePropertyFeasibility({
      ...input,
      expectedGrossDevelopmentValue:
        input.expectedGrossDevelopmentValue *
        (1 + scenario.gdv / 100),
      costs: adjustedCosts,
    });

    return {
      label: scenario.label,
      gdvChangePercentage: scenario.gdv,
      costChangePercentage: scenario.costs,
      result,
    };
  });
}

// ============================================================
// 12. LISTING ANALYSIS REPORT
// ============================================================

export interface ListingAnalysisReport {
  listing: PropertyListing;
  valuation: PropertyValueAnalysis;
  feasibility?: PropertyFeasibilityResult;
  sensitivity?: SensitivityScenario[];
  valueDrivers: string[];
  risks: string[];
  missingInformation: string[];
  nextResearchTasks: string[];
  disclaimer: string;
}

export function analysePropertyListing(
  listing: PropertyListing,
  comparables: ComparableSale[],
  feasibilityInput?: PropertyFeasibilityInput
): ListingAnalysisReport {
  const valuation = estimatePropertyValue(
    listing,
    comparables
  );

  const valueDrivers: string[] = [];
  const risks: string[] = [];
  const missingInformation: string[] = [];
  const nextResearchTasks: string[] = [];

  if (listing.landAreaSqm) {
    valueDrivers.push(
      `Land area recorded: ${listing.landAreaSqm} m².`
    );
  } else {
    missingInformation.push("Land area is unknown.");
  }

  if (listing.floorAreaSqm) {
    valueDrivers.push(
      `Floor area recorded: ${listing.floorAreaSqm} m².`
    );
  } else {
    missingInformation.push("Floor area is unknown.");
  }

  if (listing.zoning) {
    valueDrivers.push(
      `Listing zoning information: ${listing.zoning}. This requires confirmation with the relevant council.`
    );
  } else {
    missingInformation.push(
      "Zoning has not been established."
    );

    nextResearchTasks.push(
      "Obtain the applicable council planning-zone information."
    );
  }

  if (listing.knownIssues.length) {
    risks.push(...listing.knownIssues);
  }

  if (!listing.askingPrice) {
    missingInformation.push(
      "The asking price is not recorded."
    );
  }

  nextResearchTasks.push(
    "Verify title, ownership and registered interests.",
    "Check the current planning rules and applicable overlays.",
    "Check building consent and property compliance records.",
    "Obtain relevant comparable sales and confirm sale dates.",
    "Review physical condition and likely repair costs.",
    "Check flood, natural hazard and infrastructure information where relevant."
  );

  const feasibility = feasibilityInput
    ? calculatePropertyFeasibility(feasibilityInput)
    : undefined;

  const sensitivity = feasibilityInput
    ? runSensitivityAnalysis(feasibilityInput)
    : undefined;

  return {
    listing,
    valuation,
    feasibility,
    sensitivity,
    valueDrivers,
    risks,
    missingInformation,
    nextResearchTasks,
    disclaimer:
      "This is preliminary analytical output based on supplied information. It is not a registered valuation, legal opinion, planning approval or guarantee of profit.",
  };
}

// ============================================================
// 13. SELF-IMPROVEMENT AND FEEDBACK
// ============================================================

export class CortexLearningSystem {
  constructor(
    private storage: CortexKnowledgeStorage
  ) {}

  async recordFeedback(
    input: Omit<
      KnowledgeFeedback,
      "id" | "createdAt" | "reviewed"
    >
  ): Promise<KnowledgeFeedback> {
    const feedback: KnowledgeFeedback = {
      ...input,
      id: id("feedback"),
      createdAt: timestamp(),
      reviewed: false,
    };

    await this.storage.saveFeedback(feedback);

    return feedback;
  }

  async getImprovementReport() {
    const feedback = await this.storage.getFeedback();

    const byType = feedback.reduce(
      (result, item) => {
        result[item.type] =
          (result[item.type] ?? 0) + 1;

        return result;
      },
      {} as Record<string, number>
    );

    return {
      totalFeedback: feedback.length,
      reviewed: feedback.filter(
        (item) => item.reviewed
      ).length,
      awaitingReview: feedback.filter(
        (item) => !item.reviewed
      ).length,
      byType,
      generatedAt: timestamp(),
    };
  }

  /**
   * Feedback is stored for review.
   * It does not automatically rewrite legal rules,
   * system instructions or model weights.
   */
}

// ============================================================
// 14. CENTRAL INTELLIGENCE FACTORY
// ============================================================

export interface CortexIntelligenceConfig {
  storage: CortexKnowledgeStorage;
  websiteAdapter?: CortexWebsiteAdapter;
}

export class CortexIntelligence {
  readonly knowledge: CortexKnowledgeEngine;
  readonly rules: CortexRuleEngine;
  readonly listings: CortexListingRegistry;
  readonly learning: CortexLearningSystem;

  constructor(config: CortexIntelligenceConfig) {
    this.knowledge = new CortexKnowledgeEngine(
      config.storage,
      config.websiteAdapter
    );

    this.rules = new CortexRuleEngine(
      config.storage
    );

    this.listings = new CortexListingRegistry();

    this.learning = new CortexLearningSystem(
      config.storage
    );
  }

  async getSystemOverview() {
    const [coverage, improvements] =
      await Promise.all([
        this.knowledge.getKnowledgeCoverage(),
        this.learning.getImprovementReport(),
      ]);

    return {
      name: "CORTEX Intelligence Architecture",
      version: "1.0.0-foundation",
      knowledge: coverage,
      improvement: improvements,
      connectedListingSources:
        this.listings.getConnectedSources(),
      capabilities: [
        "Knowledge ingestion",
        "Evidence management",
        "Rule management",
        "Property listing analysis",
        "Comparable-sales valuation",
        "Development feasibility",
        "Target-profit purchase calculations",
        "Sensitivity analysis",
        "Feedback evaluation",
      ],
      limitations: [
        "Only configured and approved sources are accessible.",
        "Not every website or listing service is connected.",
        "Knowledge requires verification and freshness checks.",
        "Property estimates depend on supplied data quality.",
        "Feedback does not automatically retrain the underlying AI model.",
      ],
    };
  }
}

// ============================================================
// 15. INITIALISATION
// ============================================================

export function createCortexIntelligence(
  config: CortexIntelligenceConfig
): CortexIntelligence {
  return new CortexIntelligence(config);
}
