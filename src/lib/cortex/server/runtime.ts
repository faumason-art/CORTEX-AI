import { randomUUID } from "node:crypto";
import {
  CORTEX_AGENTS,
  CortexConcierge,
  CortexEngine,
  CortexToolRegistry,
  InMemoryCortexMemory,
  InMemoryCortexStorage,
  registerCortexExampleTools,
  type CortexConversation,
  type CortexEvidence,
  type CortexMemory,
  type CortexMemoryStore,
  type CortexMode,
  type CortexRequest,
  type CortexResponse,
  type CortexStorage,
  type CortexTool,
} from "../core";
import {
  analyseFinances,
  irrCalculation,
  npvCalculation,
  npvSensitivity,
  waccCalculation,
  type FinancialStatementInput,
} from "../finance";
import {
  calculatePropertyFeasibility,
  CortexKnowledgeEngine,
  CortexLearningSystem,
  InMemoryKnowledgeStorage,
  type CortexKnowledgeStorage,
  type KnowledgeFeedback,
  type PropertyFeasibilityInput,
  type PropertyProjectCosts,
} from "../intelligence";
import { validateCortexEnvironment, type CortexEnvironmentReport } from "./env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CortexRuntimeError, ModelNotConfiguredError } from "./errors";
import type { CortexIdentity } from "./identity";
import {
  SupabaseCortexMemory,
  SupabaseCortexStorage,
  SupabaseKnowledgeStorage,
} from "./supabase-storage";
import {
  MODEL_OPTIONAL_ENV,
  MODEL_REQUIRED_ENV,
  modelFailure,
  readModelEnv,
  readModelProviderConfig,
} from "./provider";
import { createProviderRegistry } from "./provider-registry";
import {
  listProviderProfiles,
  publicProviderProfile,
  selectProviderCandidates,
} from "../provider-catalog";
import {
  APPROVED_SOURCE_DEFS,
  createResearchAdapter,
  ensureApprovedSources,
  isResearchConfigured,
  RESEARCH_REQUIRED_ENV,
  researchSummary,
  runResearch,
  toEvidenceLevel,
} from "./research";
import { CortexModelRouter } from "../reasoning";
import { listTectumHistory, runTectumResearch } from "./tectum";
import { runTectumStudy } from "./tectum-study";

/**
 * CORTEX Intelligence Runtime.
 *
 * One shared runtime backs both CORTEX AI (text) and CORTEX Concierge
 * (voice/text), so both surfaces share the same model, conversation context,
 * memory, tools, specialist agents, research pipeline and knowledge engine.
 *
 * Storage is process-scoped and isolated per user identity. Conversations,
 * memory and knowledge reset when the server process restarts.
 */

export const CORTEX_MODES: CortexMode[] = [
  "GENERAL",
  "RESEARCH",
  "REASONING",
  "PLANNING",
  "CODING",
  "PROPERTY",
  "FINANCIAL",
  "LEGAL",
  "DEVELOPMENT",
  "AUTOMATION",
];

export const FEEDBACK_TYPES: KnowledgeFeedback["type"][] = [
  "CORRECTION",
  "CONFIRMATION",
  "MISSING_INFORMATION",
  "OUTDATED_INFORMATION",
  "USEFUL_RESULT",
];

const MEMORY_CATEGORIES: CortexMemory["category"][] = [
  "USER_PREFERENCE",
  "PROJECT",
  "PROPERTY",
  "BUSINESS",
  "GENERAL",
];

const COST_KEYS: (keyof PropertyProjectCosts)[] = [
  "construction",
  "professionalFees",
  "councilAndConsents",
  "infrastructure",
  "contingency",
  "finance",
  "holding",
  "marketingAndSales",
  "other",
];

/**
 * Resolves the active model route from the same provider catalog the registry
 * uses, so a configured additional endpoint works without an Openbase key.
 */
function readModelRouting(env: Record<string, string | undefined> = process.env) {
  const modelEnv = readModelEnv(env);
  const profiles = listProviderProfiles(env).map(publicProviderProfile);
  const candidates = selectProviderCandidates(profiles);
  const active = candidates[0] ?? profiles.find((profile) => profile.id === "primary") ?? profiles[0];
  return { modelEnv, profiles, candidates, active };
}

const MAX_MEMORIES_PER_USER = 60;
const MAX_EVIDENCE_PER_RESPONSE = 24;
const MAX_REQUESTS_PER_MINUTE = 24;
const MAX_MESSAGE_LENGTH = 8000;

interface CortexProcessState {
  conversationStorage: InMemoryCortexStorage;
  memoryStore: InMemoryCortexMemory;
  knowledgeStorages: Map<string, InMemoryKnowledgeStorage>;
  evidenceLedgers: Map<string, CortexEvidence[]>;
  rateBuckets: Map<string, number[]>;
}

// Next.js route handlers can be bundled separately; keep one process-scoped
// state object on globalThis so every /api/cortex route shares the same
// conversations, workspace memory, knowledge library and rate limits.
const globalRuntime = globalThis as typeof globalThis & {
  __cortexProcessState?: CortexProcessState;
};
const processState: CortexProcessState = (globalRuntime.__cortexProcessState ??= {
  conversationStorage: new InMemoryCortexStorage(),
  memoryStore: new InMemoryCortexMemory(),
  knowledgeStorages: new Map<string, InMemoryKnowledgeStorage>(),
  evidenceLedgers: new Map<string, CortexEvidence[]>(),
  rateBuckets: new Map<string, number[]>(),
});

const conversationStorage = processState.conversationStorage;
const memoryStore = processState.memoryStore;
const knowledgeStorages = processState.knowledgeStorages;
const evidenceLedgers = processState.evidenceLedgers;
const rateBuckets = processState.rateBuckets;

export type CortexSurface = "cortex" | "concierge";

export interface CortexAskInput {
  message: string;
  conversationId?: string;
  mode?: CortexMode;
  agentId?: string;
  collaboratorIds?: string[];
  enableVerification?: boolean;
  surface?: CortexSurface;
}

export type CortexAskResult = CortexResponse & {
  surface: CortexSurface;
  model: string | null;
};

export interface RuntimeStatus {
  runtime: string;
  shared: true;
  surfaces: CortexSurface[];
  identity: {
    mode: CortexIdentity["mode"];
    role: string;
    authenticated: boolean;
  };
  environment: CortexEnvironmentReport;
  auth: CortexEnvironmentReport["auth"];
  model: {
    configured: boolean;
    activeProviderId: string | null;
    provider: string;
    model: string | null;
    baseUrlHost: string | null;
    missing: string[];
    invalid: string[];
    warnings: string[];
    requiredEnv: string[];
    optionalEnv: string[];
  };
  research: {
    configured: boolean;
    provider: "TECTUM";
    approvedSources: number;
    approvedDomains: string[];
    missing: string[];
    invalid: string[];
    requiredEnv: string[];
  };
  knowledge: Awaited<ReturnType<CortexKnowledgeEngine["getKnowledgeCoverage"]>>;
  improvement: Awaited<ReturnType<CortexLearningSystem["getImprovementReport"]>>;
  persistence: {
    mode: "process-memory" | "supabase";
    userId: string;
    note: string;
  };
  capabilities: {
    agents: Array<{
      id: string;
      name: string;
      description: string;
      supportedModes: CortexMode[];
    }>;
    tools: Array<{ name: string; description: string }>;
    verification: boolean;
    challengeAssumptions: true;
    structuredAnswers: true;
    memory: true;
    research: boolean;
    planning: boolean;
    adaptiveModelRouting: {
      enabled: boolean;
      profiles: Array<{ id: string; model: string; tier: string; strengths: string[] }>;
    };
    specialistCollaboration: boolean;
    deterministicFinancialAnalysis: boolean;
    contradictionDetection: boolean;
    structuredMemory: boolean;
    toolReliability: {
      argumentValidation: boolean;
      retries: boolean;
      timeouts: boolean;
      deduplication: boolean;
    };
  };
}

function buildSystemInstruction(): string {
  const today = new Date().toISOString().slice(0, 10);
  return `You are CORTEX AI, the central intelligence of the CORTEX AI property intelligence operating system.

Current date (UTC): ${today}

Operating method:
1. Identify the user's actual objective, including the jurisdiction and dates that matter.
2. Break complex investigations into clear, manageable steps.
3. Select the appropriate specialist perspective (Market, Financial, Legal, Development, Research, Software Engineering) and state when you coordinate several.
4. Use the connected tools whenever research, saved workspace knowledge or a calculation would genuinely help. Do not describe yourself as having searched, retrieved or calculated anything unless the corresponding tool returned that result.
5. Distinguish verified facts, corroborated evidence, indicative evidence, assumptions and unknowns. Cite sources with their URLs and dates from tool results only.
6. Challenge assumptions, state what information is missing, and never fabricate sources, dates, figures or results.
7. Present a clear, well-structured answer with the reasoning, calculations (inputs, formulas and units) and limitations made explicit.
8. This is an intelligence and analysis system, not a substitute for professional legal, accounting, valuation or financial advice; mark where professional review is recommended.`;
}

function readNumberArg(value: unknown, label: string, required: boolean): number | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new Error(`${label} is required.`);
    return undefined;
  }
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    throw new Error(`${label} must be a valid number.`);
  }
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMode(value: unknown): value is CortexMode {
  return typeof value === "string" && (CORTEX_MODES as string[]).includes(value);
}

function isMemoryCategory(value: unknown): value is CortexMemory["category"] {
  return typeof value === "string" && (MEMORY_CATEGORIES as string[]).includes(value);
}

function validateConversationId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!/^[A-Za-z0-9_-]{4,96}$/.test(value)) {
    throw new CortexRuntimeError(
      "INVALID_CONVERSATION_ID",
      400,
      "The conversation reference is not valid.",
    );
  }
  return value;
}

function dedupeEvidence(entries: CortexEvidence[]): CortexEvidence[] {
  const seen = new Set<string>();
  const result: CortexEvidence[] = [];
  for (const entry of entries) {
    const key = `${entry.level}|${entry.claim}|${entry.source ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result.slice(-MAX_EVIDENCE_PER_RESPONSE);
}

function getKnowledgeStorage(userId: string): InMemoryKnowledgeStorage {
  let storage = knowledgeStorages.get(userId);
  if (!storage) {
    storage = new InMemoryKnowledgeStorage();
    knowledgeStorages.set(userId, storage);
  }
  return storage;
}

export class CortexRuntime {
  readonly identity: CortexIdentity;

  private readonly knowledgeStorage: CortexKnowledgeStorage;
  private readonly knowledgeEngine: CortexKnowledgeEngine;
  private readonly learning: CortexLearningSystem;
  private readonly conversationStorage: CortexStorage;
  private readonly memoryStore: CortexMemoryStore;
  private readonly persistenceMode: "process-memory" | "supabase";
  private concierge: CortexConcierge | null = null;
  private configuredModel: string | null = null;

  constructor(
    identity: CortexIdentity,
    knowledgeStorage: CortexKnowledgeStorage,
    options?: {
      conversationStorage?: CortexStorage;
      memoryStore?: CortexMemoryStore;
      persistenceMode?: "process-memory" | "supabase";
    },
  ) {
    this.identity = identity;
    this.knowledgeStorage = knowledgeStorage;
    this.knowledgeEngine = new CortexKnowledgeEngine(knowledgeStorage, createResearchAdapter());
    this.learning = new CortexLearningSystem(knowledgeStorage);
    this.conversationStorage = options?.conversationStorage ?? conversationStorage;
    this.memoryStore = options?.memoryStore ?? memoryStore;
    this.persistenceMode = options?.persistenceMode ?? "process-memory";
  }

  get userId(): string {
    return this.identity.userId;
  }

  private ensureConcierge(): CortexConcierge {
    if (this.concierge) return this.concierge;

    const routing = readModelRouting();
    if (!routing.candidates.length || !routing.active?.model) {
      const { modelEnv, profiles } = routing;
      const additionalMissing = profiles
        .filter((profile) => profile.role === "additional" && !profile.configured)
        .flatMap((profile) => profile.missing);
      const missing = Array.from(new Set([...modelEnv.missing, ...additionalMissing]));
      throw new ModelNotConfiguredError(missing, modelEnv.invalid, modelEnv.warnings);
    }

    const provider = createProviderRegistry();
    const router = new CortexModelRouter();
    const modelName = routing.active.model;
    const isPrimary = routing.active.role === "primary";
    const fastModel = (isPrimary && (process.env.CORTEX_MODEL_FAST_NAME ?? "").trim()) || modelName;
    const deepModel = (isPrimary && (process.env.CORTEX_MODEL_DEEP_NAME ?? "").trim()) || modelName;
    const verifyModel =
      (isPrimary && (process.env.CORTEX_MODEL_VERIFY_NAME ?? "").trim()) || deepModel;
    const primaryModes: CortexMode[] = [
      "PROPERTY",
      "FINANCIAL",
      "LEGAL",
      "DEVELOPMENT",
      "RESEARCH",
      "REASONING",
      "PLANNING",
      "GENERAL",
    ];
    router.register({
      id: "cortex-fast",
      provider,
      model: fastModel,
      tier: "fast",
      priority: 1,
      supportsTools: true,
    });
    router.register({
      id: "cortex-balanced",
      provider,
      model: modelName,
      tier: "balanced",
      priority: 2,
      strengths: primaryModes,
      supportsTools: true,
    });
    router.register({
      id: "cortex-deep",
      provider,
      model: deepModel,
      tier: "deep",
      priority: 3,
      strengths: primaryModes,
      supportsTools: true,
    });
    if (verifyModel !== deepModel) {
      router.register({
        id: "cortex-verify",
        provider,
        model: verifyModel,
        tier: "deep",
        priority: 4,
        strengths: primaryModes,
        supportsTools: false,
      });
    }
    const registry = new CortexToolRegistry();
    registerCortexExampleTools(registry);
    for (const tool of this.buildTools()) {
      registry.register(tool);
    }

    const engine = new CortexEngine({
      provider,
      storage: this.conversationStorage,
      memory: this.memoryStore,
      tools: registry,
      defaultModel: modelName,
      maxContextMessages: 30,
      maxToolCalls: 6,
      systemInstruction: buildSystemInstruction(),
      router,
      collaboration: true,
    });

    this.configuredModel = modelName;
    this.concierge = new CortexConcierge(engine);
    return this.concierge;
  }

  private assertWithinRateLimit(): void {
    const now = Date.now();
    const timestamps = (rateBuckets.get(this.userId) ?? []).filter((stamp) => stamp > now - 60_000);
    if (timestamps.length >= MAX_REQUESTS_PER_MINUTE) {
      rateBuckets.set(this.userId, timestamps);
      throw new CortexRuntimeError(
        "RATE_LIMITED",
        429,
        "Too many requests. Wait a moment before trying again.",
      );
    }
    timestamps.push(now);
    rateBuckets.set(this.userId, timestamps);
  }

  private recordEvidence(conversationId: string, entries: CortexEvidence[]): void {
    if (!entries.length) return;
    const current = evidenceLedgers.get(conversationId) ?? [];
    evidenceLedgers.set(conversationId, [...current, ...entries].slice(-MAX_EVIDENCE_PER_RESPONSE));
  }

  private async addMemory(
    content: string,
    category: CortexMemory["category"],
    importance: number,
  ): Promise<CortexMemory> {
    const trimmed = content.trim().slice(0, 500);
    const existing = await this.memoryStore.list(this.userId);
    const duplicate = existing.find(
      (item) => item.content.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) return duplicate;

    const timestamp = new Date().toISOString();
    const memory: CortexMemory = {
      id: `memory_${randomUUID()}`,
      content: trimmed,
      category,
      importance,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    if (existing.length >= MAX_MEMORIES_PER_USER) {
      const removable = [...existing]
        .sort(
          (a, b) => a.importance - b.importance || a.createdAt.localeCompare(b.createdAt),
        )
        .slice(0, existing.length - MAX_MEMORIES_PER_USER + 1);
      for (const item of removable) {
        await this.memoryStore.delete(this.userId, item.id);
      }
    }

    await this.memoryStore.add(this.userId, memory);
    return memory;
  }

  private buildTools(): CortexTool[] {
    const tools: CortexTool[] = [
      {
        name: "research_approved_sources",
        description:
          "Use TECTUM approved-source research to search authoritative property, legal, tax and accounting domains (Tavily underlying provider restricted to approved hosts), fetch primary pages, store their content in the CORTEX knowledge engine, and return dated, source-classified findings with any potential conflicts.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "The specific research question or search terms.",
            },
            jurisdiction: {
              type: "string",
              description: "Jurisdiction code such as NZ, AU or INTERNATIONAL.",
            },
          },
          required: ["query"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        execute: async (args, context) => {
          const query = typeof args.query === "string" ? args.query.trim() : "";
          if (!query) throw new Error("A research query is required.");
          if (query.length > 400) throw new Error("The research query must be 400 characters or fewer.");
          const jurisdiction =
            typeof args.jurisdiction === "string" && args.jurisdiction.trim()
              ? args.jurisdiction.trim()
              : "NZ";
          try {
            const result = await runResearch({
              query,
              jurisdiction,
              knowledge: this.knowledgeEngine,
              storage: this.knowledgeStorage,
            });
            this.recordEvidence(
              context.conversationId,
              result.findings.slice(0, 8).map((finding) => ({
                id: `evidence_${randomUUID()}`,
                claim: `${finding.sourceName}: ${finding.title}`,
                level: finding.evidenceLevel,
                source: finding.url,
                sourceDate: finding.publishedAt ?? undefined,
                explanation: `${finding.snippet.slice(0, 240)} (retrieved ${finding.retrievedAt}; authority: ${finding.authority}; page ${finding.fetched ? "retrieved" : "not retrieved"}).`,
              })),
            );
            return { status: "ok", ...researchSummary(result) };
          } catch (error) {
            if (error instanceof CortexRuntimeError) {
              return {
                status: "unavailable",
                code: error.code,
                message: error.message,
                details: error.details ?? null,
              };
            }
            return {
              status: "error",
              message: "Research could not be completed.",
            };
          }
        },
      },
      {
        name: "search_cortex_knowledge",
        description:
          "Search documents already stored in this user's CORTEX knowledge library (from earlier approved research or ingestion). Returns titles, source URLs, dates, evidence classifications and excerpts.",
        parameters: {
          type: "object",
          properties: {
            query: { type: "string", description: "What to look for in the knowledge library." },
            jurisdiction: {
              type: "string",
              description: "Optional jurisdiction filter such as NZ.",
            },
          },
          required: ["query"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        execute: async (args, context) => {
          const query = typeof args.query === "string" ? args.query.trim() : "";
          if (!query) throw new Error("A knowledge search query is required.");
          if (query.length > 300) throw new Error("The knowledge query must be 300 characters or fewer.");
          const jurisdiction =
            typeof args.jurisdiction === "string" && args.jurisdiction.trim()
              ? args.jurisdiction.trim().toUpperCase().slice(0, 24)
              : undefined;
          const results = await this.knowledgeEngine.search({
            query,
            jurisdiction,
            includeSuperseded: false,
            limit: 6,
          });
          this.recordEvidence(
            context.conversationId,
            results.map(({ document }) => ({
              id: `evidence_${randomUUID()}`,
              claim: `${document.title} (stored knowledge, category: ${document.category}, jurisdiction: ${document.jurisdiction})`,
              level: toEvidenceLevel(document.status),
              source: document.url,
              sourceDate: document.publishedAt,
              explanation: `Stored in this workspace's knowledge library on ${document.retrievedAt}. Status: ${document.status}. Excerpt: ${document.content.slice(0, 240)}`,
            })),
          );
          return {
            status: "ok",
            count: results.length,
            results: results.map(({ document, relevance }) => ({
              id: document.id,
              title: document.title,
              category: document.category,
              jurisdiction: document.jurisdiction,
              source: document.sourceId,
              url: document.url ?? null,
              publishedAt: document.publishedAt ?? null,
              retrievedAt: document.retrievedAt,
              status: document.status,
              relevance,
              excerpt: document.content.slice(0, 700),
            })),
          };
        },
      },
      {
        name: "calculate_property_feasibility",
        description:
          "Run the deterministic CORTEX project feasibility calculation. Shows the calculated purchase price, total project costs, projected profit, return metrics and assumptions from the supplied inputs. All monetary values are in the same currency; percentages are 0-1 fractions (for example 0.10 for 10%).",
        parameters: {
          type: "object",
          properties: {
            expectedGrossDevelopmentValue: { type: "number" },
            targetProfit: { type: "number" },
            askingPrice: { type: "number" },
            acquisition: {
              type: "object",
              properties: {
                fixed: { type: "number" },
                percentageOfPurchasePrice: { type: "number" },
              },
              required: ["fixed", "percentageOfPurchasePrice"],
            },
            costs: {
              type: "object",
              properties: {
                construction: { type: "number" },
                professionalFees: { type: "number" },
                councilAndConsents: { type: "number" },
                infrastructure: { type: "number" },
                contingency: { type: "number" },
                finance: { type: "number" },
                holding: { type: "number" },
                marketingAndSales: { type: "number" },
                other: { type: "number" },
              },
            },
          },
          required: ["expectedGrossDevelopmentValue", "targetProfit", "acquisition"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        execute: async (args, context) => {
          const costArgs = isRecord(args.costs) ? args.costs : {};
          const acquisitionArgs = isRecord(args.acquisition) ? args.acquisition : {};
          const costs = {} as PropertyProjectCosts;
          for (const key of COST_KEYS) {
            costs[key] = readNumberArg(costArgs[key], `costs.${key}`, false) ?? 0;
          }
          const acquisition = {
            fixed: readNumberArg(acquisitionArgs.fixed, "acquisition.fixed", true) as number,
            percentageOfPurchasePrice: readNumberArg(
              acquisitionArgs.percentageOfPurchasePrice,
              "acquisition.percentageOfPurchasePrice",
              true,
            ) as number,
          };
          const expectedGrossDevelopmentValue = readNumberArg(
            args.expectedGrossDevelopmentValue,
            "expectedGrossDevelopmentValue",
            true,
          ) as number;
          const targetProfit = readNumberArg(args.targetProfit, "targetProfit", true) as number;
          const askingPrice = readNumberArg(args.askingPrice, "askingPrice", false);
          if (askingPrice !== undefined && askingPrice < 0) {
            throw new Error("askingPrice cannot be negative.");
          }

          const input: PropertyFeasibilityInput = {
            expectedGrossDevelopmentValue,
            costs,
            acquisition,
            targetProfit,
            ...(askingPrice !== undefined ? { askingPrice } : {}),
          };
          const result = calculatePropertyFeasibility(input);

          this.recordEvidence(context.conversationId, [
            {
              id: `evidence_${randomUUID()}`,
              claim: `Feasibility calculation result (projected profit ${result.projectedProfit.toFixed(0)}; purchase price ${result.purchasePrice.toFixed(0)})`,
              level: "ASSUMED",
              explanation:
                "Deterministic CORTEX calculation using the inputs supplied to the tool. Inputs are assumptions unless independently verified.",
            },
          ]);

          return {
            status: "ok",
            currencyNote:
              "All monetary inputs and outputs use one currency. Percentages are fractions (0.10 = 10%).",
            input,
            result,
          };
        },
      },
      {
        name: "analyse_financial_statements",
        description:
          "Deterministically analyse a financial statement: liquidity, solvency, profitability and working-capital ratios with transparent formulas and limitations.",
        parameters: {
          type: "object",
          properties: {
            statement: {
              type: "object",
              description:
                "Statement values in one currency. Required: currentAssets, currentLiabilities, totalAssets, totalLiabilities, totalEquity, revenue, netIncome.",
              properties: {
                currentAssets: { type: "number" },
                inventory: { type: "number" },
                currentLiabilities: { type: "number" },
                totalAssets: { type: "number" },
                totalLiabilities: { type: "number" },
                totalEquity: { type: "number" },
                revenue: { type: "number" },
                costOfSales: { type: "number" },
                operatingProfit: { type: "number" },
                netIncome: { type: "number" },
                interestExpense: { type: "number" },
                averageInventory: { type: "number" },
                averageReceivables: { type: "number" },
                averageAssets: { type: "number" },
                averageEquity: { type: "number" },
              },
              required: [
                "currentAssets",
                "currentLiabilities",
                "totalAssets",
                "totalLiabilities",
                "totalEquity",
                "revenue",
                "netIncome",
              ],
            },
          },
          required: ["statement"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        retryable: true,
        execute: async (args, context) => {
          if (!isRecord(args.statement)) {
            throw new Error("statement must be an object of financial statement values.");
          }
          const statement = args.statement;
          const requiredKeys = [
            "currentAssets",
            "currentLiabilities",
            "totalAssets",
            "totalLiabilities",
            "totalEquity",
            "revenue",
            "netIncome",
          ] as const;
          const optionalKeys = [
            "inventory",
            "costOfSales",
            "operatingProfit",
            "interestExpense",
            "averageInventory",
            "averageReceivables",
            "averageAssets",
            "averageEquity",
          ] as const;

          const input: FinancialStatementInput = {
            currentAssets: readNumberArg(statement.currentAssets, "currentAssets", true) as number,
            currentLiabilities: readNumberArg(
              statement.currentLiabilities,
              "currentLiabilities",
              true,
            ) as number,
            totalAssets: readNumberArg(statement.totalAssets, "totalAssets", true) as number,
            totalLiabilities: readNumberArg(statement.totalLiabilities, "totalLiabilities", true) as number,
            totalEquity: readNumberArg(statement.totalEquity, "totalEquity", true) as number,
            revenue: readNumberArg(statement.revenue, "revenue", true) as number,
            netIncome: readNumberArg(statement.netIncome, "netIncome", true) as number,
          };
          for (const key of optionalKeys) {
            const value = readNumberArg(statement[key], key, false);
            if (value !== undefined) input[key] = value;
          }
          if (requiredKeys.some((key) => input[key] === undefined)) {
            throw new Error("One or more required financial statement values are missing.");
          }

          const result = analyseFinances(input);
          this.recordEvidence(context.conversationId, [
            {
              id: `evidence_${randomUUID()}`,
              claim: `Deterministic financial statement analysis (current ratio ${String(result.result.currentRatio ?? "not calculable")})`,
              level: "ASSUMED",
              explanation:
                "Ratios were calculated deterministically from the supplied statement values. The values are assumptions unless independently verified.",
            },
          ]);
          return { status: "ok", input, result };
        },
      },
      {
        name: "evaluate_investment_cashflow",
        description:
          "Deterministically calculate NPV and IRR for a cash-flow series and optional discount-rate sensitivity analysis. Cash flows are periodic; the first value is usually the initial outlay.",
        parameters: {
          type: "object",
          properties: {
            discountRate: {
              type: "number",
              description: "Decimal discount rate, e.g. 0.08 for 8%.",
            },
            cashFlows: {
              type: "array",
              items: { type: "number" },
              description: "Periodic cash flows starting at period 0.",
            },
            deltasPct: {
              type: "array",
              items: { type: "number" },
              description: "Optional percentage-point shifts for sensitivity analysis, e.g. [-2, -1, 0, 1, 2].",
            },
          },
          required: ["discountRate", "cashFlows"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        retryable: true,
        execute: async (args, context) => {
          const discountRate = readNumberArg(args.discountRate, "discountRate", true) as number;
          if (!Array.isArray(args.cashFlows) || args.cashFlows.length < 2) {
            throw new Error("cashFlows must be an array with at least two numeric values.");
          }
          const cashFlows = args.cashFlows.map((value, index) => {
            const parsed = typeof value === "number" ? value : Number(value);
            if (!Number.isFinite(parsed)) throw new Error(`cashFlows[${index}] must be a finite number.`);
            return parsed;
          });
          const npv = npvCalculation(discountRate, cashFlows);
          const irr = irrCalculation(cashFlows);
          let sensitivity: ReturnType<typeof npvSensitivity> | undefined;
          if (args.deltasPct !== undefined) {
            if (!Array.isArray(args.deltasPct) || args.deltasPct.length > 41) {
              throw new Error("deltasPct must be an array of at most 41 numbers.");
            }
            const deltas = args.deltasPct.map((value, index) => {
              const parsed = typeof value === "number" ? value : Number(value);
              if (!Number.isFinite(parsed)) throw new Error(`deltasPct[${index}] must be a finite number.`);
              return parsed;
            });
            sensitivity = npvSensitivity(cashFlows, discountRate, deltas);
          }
          this.recordEvidence(context.conversationId, [
            {
              id: `evidence_${randomUUID()}`,
              claim: `Deterministic investment appraisal (NPV ${npv.result.npv}, IRR ${irr.result.irrPct ?? "not solved"}%)`,
              level: "ASSUMED",
              explanation:
                "NPV and IRR were calculated from the supplied cash-flow assumptions. Projected cash flows are assumptions unless independently verified.",
            },
          ]);
          return {
            status: "ok",
            assumptions: [
              "Cash flows occur at the end of each period except period 0.",
              "A constant discount rate is applied.",
            ],
            npv,
            irr,
            ...(sensitivity ? { sensitivity } : {}),
          };
        },
      },
      {
        name: "calculate_wacc",
        description:
          "Deterministically calculate the weighted average cost of capital from equity value, debt value, cost of equity, cost of debt and the tax rate.",
        parameters: {
          type: "object",
          properties: {
            equityValue: { type: "number" },
            costOfEquityPct: { type: "number" },
            debtValue: { type: "number" },
            costOfDebtPct: { type: "number" },
            taxRatePct: { type: "number" },
          },
          required: [
            "equityValue",
            "costOfEquityPct",
            "debtValue",
            "costOfDebtPct",
            "taxRatePct",
          ],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        retryable: true,
        execute: async (args) => {
          const equityValue = readNumberArg(args.equityValue, "equityValue", true) as number;
          const costOfEquityPct = readNumberArg(args.costOfEquityPct, "costOfEquityPct", true) as number;
          const debtValue = readNumberArg(args.debtValue, "debtValue", true) as number;
          const costOfDebtPct = readNumberArg(args.costOfDebtPct, "costOfDebtPct", true) as number;
          const taxRatePct = readNumberArg(args.taxRatePct, "taxRatePct", true) as number;
          return {
            status: "ok",
            result: waccCalculation({
              equityValue,
              costOfEquityPct,
              debtValue,
              costOfDebtPct,
              taxRatePct,
            }),
          };
        },
      },
      {
        name: "remember_workspace_fact",
        description:
          "Save a durable, useful fact for this user's CORTEX workspace memory (for example confirmed project assumptions, preferences or investigation findings the user wants carried forward). Do not store secrets, credentials or passwords.",
        parameters: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "The fact to remember, concise and self-contained (maximum 500 characters).",
            },
            category: {
              type: "string",
              enum: MEMORY_CATEGORIES,
            },
            importance: {
              type: "number",
              description: "1 (minor) to 5 (critical).",
            },
          },
          required: ["content"],
        },
        requiresApproval: false,
        allowedRoles: ["*"],
        execute: async (args) => {
          const content = typeof args.content === "string" ? args.content.trim() : "";
          if (!content) throw new Error("Memory content is required.");
          if (content.length > 500) throw new Error("Memory content must be 500 characters or fewer.");
          if (/password|api[_\s-]?key|secret|bearer\s/i.test(content)) {
            throw new Error("Refusing to store credential-like content in workspace memory.");
          }
          const category = isMemoryCategory(args.category) ? args.category : "GENERAL";
          const importance = Math.min(
            5,
            Math.max(1, Math.round(readNumberArg(args.importance, "importance", false) ?? 3)),
          );
          const memory = await this.addMemory(content, category, importance);
          return {
            saved: true,
            memoryId: memory.id,
            category: memory.category,
            importance: memory.importance,
          };
        },
      },
    ];
    return tools;
  }

  async ask(input: CortexAskInput): Promise<CortexAskResult> {
    const message = input.message.trim();
    if (!message) {
      throw new CortexRuntimeError("EMPTY_MESSAGE", 400, "Enter a question for CORTEX.");
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      throw new CortexRuntimeError(
        "MESSAGE_TOO_LONG",
        400,
        `Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      );
    }
    if (input.mode !== undefined && !isMode(input.mode)) {
      throw new CortexRuntimeError("INVALID_MODE", 400, "The selected reasoning mode is not supported.");
    }

    const conversationId = validateConversationId(input.conversationId);
    if (conversationId) {
      const existing = await conversationStorage.getConversation(conversationId);
      if (!existing || existing.metadata?.userId !== this.userId) {
        throw new CortexRuntimeError(
          "CONVERSATION_NOT_FOUND",
          404,
          "That conversation could not be found in this workspace.",
        );
      }
    }

    this.assertWithinRateLimit();

    const routing = readModelRouting();
    if (!routing.candidates.length || !routing.active?.model) {
      const { modelEnv, profiles } = routing;
      const additionalMissing = profiles
        .filter((profile) => profile.role === "additional" && !profile.configured)
        .flatMap((profile) => profile.missing);
      throw new ModelNotConfiguredError(
        Array.from(new Set([...modelEnv.missing, ...additionalMissing])),
        modelEnv.invalid,
        modelEnv.warnings,
      );
    }

    const concierge = this.ensureConcierge();
    this.configuredModel = routing.active.model;

    const request: CortexRequest = {
      userId: this.userId,
      role: this.identity.role,
      message,
      ...(conversationId ? { conversationId } : {}),
      ...(input.mode ? { mode: input.mode } : {}),
      ...(input.agentId ? { agentId: input.agentId } : {}),
      ...(input.collaboratorIds?.length ? { collaboratorIds: input.collaboratorIds } : {}),
      enableVerification: input.enableVerification ?? true,
      surface: input.surface ?? "cortex",
    };

    if (conversationId) evidenceLedgers.delete(conversationId);

    let activeConversationId = conversationId;
    try {
      const response =
        input.surface === "concierge"
          ? await concierge.listenAndRespond(request)
          : await concierge.ask(request);
      activeConversationId = response.conversationId;

      const collected = evidenceLedgers.get(response.conversationId) ?? [];
      response.evidence = dedupeEvidence(collected);

      if (response.answer.trim()) {
        await this.addMemory(
          `Investigation: ${message.slice(0, 120)} — finding: ${response.answer.slice(0, 200)}`,
          "GENERAL",
          2,
        ).catch(() => undefined);
      }

      return {
        ...response,
        surface: input.surface ?? "cortex",
        model: this.configuredModel,
      };
    } catch (error) {
      if (error instanceof CortexRuntimeError) throw error;
      const failure = modelFailure(error);
      throw new CortexRuntimeError(failure.code, failure.status, failure.message);
    } finally {
      if (activeConversationId) evidenceLedgers.delete(activeConversationId);
    }
  }

  async tectumResearch(query: string, jurisdiction = "NZ") {
    const trimmed = query.trim();
    if (!trimmed) {
      throw new CortexRuntimeError(
        "INVALID_RESEARCH_QUERY",
        400,
        "Enter a research question for CORTEX.",
      );
    }
    if (trimmed.length > 400) {
      throw new CortexRuntimeError(
        "INVALID_RESEARCH_QUERY",
        400,
        "Research queries must be 400 characters or fewer.",
      );
    }
    this.assertWithinRateLimit();
    return runTectumResearch({
      query: trimmed,
      jurisdiction,
      userId: this.userId,
      knowledge: this.knowledgeEngine,
      storage: this.knowledgeStorage,
    });
  }

  async tectumStudy(query: string, jurisdiction = "NZ") {
    const trimmed = query.trim();
    if (!trimmed) {
      throw new CortexRuntimeError(
        "INVALID_RESEARCH_QUERY",
        400,
        "Enter a research question for CORTEX.",
      );
    }
    if (trimmed.length > 400) {
      throw new CortexRuntimeError(
        "INVALID_RESEARCH_QUERY",
        400,
        "Research queries must be 400 characters or fewer.",
      );
    }
    this.assertWithinRateLimit();
    return runTectumStudy({
      query: trimmed,
      jurisdiction,
      userId: this.userId,
      knowledge: this.knowledgeEngine,
      storage: this.knowledgeStorage,
    });
  }

  async research(query: string, jurisdiction = "NZ") {
    const run = await this.tectumResearch(query, jurisdiction);
    return run.raw;
  }

  getResearchHistory() {
    return listTectumHistory(this.userId);
  }

  async getStatus(): Promise<RuntimeStatus> {
    const { modelEnv, active, candidates } = readModelRouting();
    const [knowledge, improvement] = await Promise.all([
      this.knowledgeEngine.getKnowledgeCoverage(),
      this.learning.getImprovementReport(),
    ]);

    const toolNames = [
      { name: "research_approved_sources", description: "Guarded approved-source research" },
      { name: "search_cortex_knowledge", description: "Workspace knowledge search" },
      { name: "calculate_property_feasibility", description: "Deterministic feasibility calculation" },
      { name: "analyse_financial_statements", description: "Deterministic financial statement ratio analysis" },
      { name: "evaluate_investment_cashflow", description: "Deterministic NPV, IRR and sensitivity analysis" },
      { name: "calculate_wacc", description: "Deterministic weighted average cost of capital" },
      { name: "remember_workspace_fact", description: "Workspace memory storage" },
    ];

    const environment = validateCortexEnvironment();
    const modelName = active?.model ?? modelEnv.model;
    const isPrimary = active?.role === "primary";
    const fastModel = (isPrimary && (process.env.CORTEX_MODEL_FAST_NAME ?? "").trim()) || modelName;
    const deepModel = (isPrimary && (process.env.CORTEX_MODEL_DEEP_NAME ?? "").trim()) || modelName;
    const verifyModel = (isPrimary && (process.env.CORTEX_MODEL_VERIFY_NAME ?? "").trim()) || deepModel;
    const displayModel = modelName ?? "unconfigured";
    const routerProfiles = [
      { id: "cortex-fast", model: fastModel ?? "unconfigured", tier: "fast", strengths: ["PLANNING", "GENERAL"] },
      {
        id: "cortex-balanced",
        model: displayModel,
        tier: "balanced",
        strengths: ["PROPERTY", "FINANCIAL", "LEGAL", "DEVELOPMENT", "RESEARCH", "REASONING"],
      },
      {
        id: "cortex-deep",
        model: deepModel ?? "unconfigured",
        tier: "deep",
        strengths: ["PROPERTY", "FINANCIAL", "LEGAL", "DEVELOPMENT", "RESEARCH", "REASONING"],
      },
      ...(verifyModel !== deepModel
        ? [
            {
              id: "cortex-verify",
              model: verifyModel ?? "unconfigured",
              tier: "deep",
              strengths: ["REASONING", "RESEARCH"],
            },
          ]
        : []),
    ];

    return {
      runtime: "CORTEX Intelligence Runtime",
      shared: true,
      surfaces: ["cortex", "concierge"],
      environment,
      auth: environment.auth,
      identity: {
        mode: this.identity.mode,
        role: this.identity.role,
        authenticated: this.identity.authenticated,
      },
      model: {
        configured: candidates.length > 0,
        provider: active?.provider ?? modelEnv.provider,
        model: active?.model ?? modelEnv.model,
        baseUrlHost: active?.baseUrlHost ?? modelEnv.baseUrlHost,
        missing: candidates.length > 0 ? [] : modelEnv.missing,
        invalid: candidates.length > 0 ? [] : modelEnv.invalid,
        warnings: modelEnv.warnings,
        requiredEnv: [...MODEL_REQUIRED_ENV],
        optionalEnv: [...MODEL_OPTIONAL_ENV],
        activeProviderId: active?.id ?? "primary",
      },
      research: {
        configured: isResearchConfigured(),
        provider: "TECTUM",
        approvedSources: APPROVED_SOURCE_DEFS.length,
        approvedDomains: APPROVED_SOURCE_DEFS.map((source) => source.host),
        missing: isResearchConfigured() ? [] : [...RESEARCH_REQUIRED_ENV],
        invalid: [],
        requiredEnv: [...RESEARCH_REQUIRED_ENV],
      },
      knowledge,
      improvement,
      persistence: {
        mode: this.persistenceMode,
        userId: this.userId,
        note:
          this.persistenceMode === "supabase"
            ? "Conversations, workspace memory and ingested knowledge persist in your authenticated Supabase workspace, isolated per user by row-level security."
            : "Local preview mode: conversations, workspace memory and ingested knowledge are isolated per local identity in server process memory and reset when the server restarts. Connect Supabase for authenticated persistent storage.",
      },
      capabilities: {
        agents: CORTEX_AGENTS.map((agent) => ({
          id: agent.id,
          name: agent.name,
          description: agent.description,
          supportedModes: agent.supportedModes,
        })),
        tools: toolNames,
        verification: true,
        challengeAssumptions: true,
        structuredAnswers: true,
        memory: true,
        research: isResearchConfigured(),
        planning: true,
        adaptiveModelRouting: {
          enabled: true,
          profiles: routerProfiles,
        },
        specialistCollaboration: true,
        deterministicFinancialAnalysis: true,
        contradictionDetection: true,
        structuredMemory: true,
        toolReliability: {
          argumentValidation: true,
          retries: true,
          timeouts: true,
          deduplication: true,
        },
      },
    };
  }

  async listConversations(): Promise<CortexConversation[]> {
    return conversationStorage.listConversations(this.userId);
  }

  async getConversation(id: string): Promise<CortexConversation> {
    const valid = validateConversationId(id);
    if (!valid) {
      throw new CortexRuntimeError("CONVERSATION_NOT_FOUND", 404, "That conversation could not be found.");
    }
    const conversation = await conversationStorage.getConversation(valid);
    if (!conversation || conversation.metadata?.userId !== this.userId) {
      throw new CortexRuntimeError("CONVERSATION_NOT_FOUND", 404, "That conversation could not be found.");
    }
    return conversation;
  }

  async deleteConversation(id: string): Promise<void> {
    await this.getConversation(id);
    await conversationStorage.deleteConversation(id);
    evidenceLedgers.delete(id);
  }

  async listMemories(): Promise<CortexMemory[]> {
    return this.memoryStore.list(this.userId);
  }

  async deleteMemory(id: string): Promise<void> {
    const memories = await this.memoryStore.list(this.userId);
    if (!memories.some((memory) => memory.id === id)) {
      throw new CortexRuntimeError("MEMORY_NOT_FOUND", 404, "That memory could not be found.");
    }
    await this.memoryStore.delete(this.userId, id);
  }

  async submitFeedback(input: {
    subjectId: string;
    type: KnowledgeFeedback["type"];
    explanation: string;
  }): Promise<KnowledgeFeedback> {
    return this.learning.recordFeedback({
      userId: this.userId,
      subjectId: input.subjectId,
      type: input.type,
      explanation: input.explanation,
    });
  }
}

export async function getCortexRuntime(identity: CortexIdentity): Promise<CortexRuntime> {
  if (identity.mode === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new CortexRuntimeError(
        "AUTH_NOT_CONFIGURED",
        503,
        "Supabase authentication is unavailable for this request.",
      );
    }
    const knowledgeStorage = new SupabaseKnowledgeStorage(supabase, identity.userId);
    await ensureApprovedSources(knowledgeStorage);
    return new CortexRuntime(identity, knowledgeStorage, {
      conversationStorage: new SupabaseCortexStorage(supabase, identity.userId),
      memoryStore: new SupabaseCortexMemory(supabase, identity.userId),
      persistenceMode: "supabase",
    });
  }

  const storage = getKnowledgeStorage(identity.userId);
  await ensureApprovedSources(storage);
  return new CortexRuntime(identity, storage);
}
