/**
 * CORTEX AI — ADVANCED REASONING LAYER
 *
 * Shared, server-safe intelligence capabilities used by the central engine:
 * - Problem decomposition and task planning
 * - Adaptive model routing with fallback
 * - Contradiction detection and source comparison
 * - Deterministic verification checks
 * - Structured long-term memory extraction
 */

import type {
  CortexConversation,
  CortexEvidence,
  CortexMemory,
  CortexMode,
  CortexProvider,
  CortexProviderRequest,
  CortexProviderResult,
  CortexToolDefinition,
} from "./core";

// ============================================================
// 1. TASK ANALYSIS AND PROBLEM DECOMPOSITION
// ============================================================

export type IntelligenceDomain =
  | "GENERAL"
  | "PROPERTY"
  | "FINANCE"
  | "ACCOUNTING"
  | "INVESTMENT"
  | "MARKET"
  | "LEGAL"
  | "DEVELOPMENT"
  | "RESEARCH"
  | "SOFTWARE"
  | "PLANNING";

export type TaskComplexity = 1 | 2 | 3;

export type PlanStepKind =
  | "CLARIFY"
  | "DECOMPOSE"
  | "RESEARCH"
  | "CALCULATE"
  | "ANALYSE"
  | "CHALLENGE"
  | "VERIFY"
  | "SYNTHESISE";

export interface TaskPlanStep {
  id: string;
  order: number;
  title: string;
  detail: string;
  kind: PlanStepKind;
  ownerAgentId: string;
  dependsOn: string[];
}

export interface TaskPlan {
  question: string;
  mode: CortexMode;
  complexity: TaskComplexity;
  strategy: TaskAnalysis["strategy"];
  objective: string;
  steps: TaskPlanStep[];
  createdAt: string;
}

export interface TaskAnalysis {
  complexity: TaskComplexity;
  complexityLabel: "simple" | "moderate" | "complex";
  domains: IntelligenceDomain[];
  subQuestions: string[];
  specialists: string[];
  primarySpecialist: string;
  requiresResearch: boolean;
  requiresCalculation: boolean;
  requiresVerification: boolean;
  ambiguitySignals: string[];
  missingInformation: string[];
  strategy: "direct" | "structured" | "multi-specialist";
  wordCount: number;
}

const DOMAIN_KEYWORDS: Record<Exclude<IntelligenceDomain, "GENERAL">, string[]> = {
  PROPERTY: [
    "property", "properties", "house", "rental", "tenant", "landlord", "apartment",
    "building", "site", "section", "zoning", "listing", "mortgage", "rates", "rent",
    "lease", "portfolio", "acquisition", "disposal", "subdivision", "dwelling",
  ],
  FINANCE: [
    "financial", "finance", "cash flow", "cashflow", "npv", "irr", "roi", "return",
    "yield", "profit", "loss", "revenue", "cost", "costs", "budget", "pricing",
    "loan", "interest", "wacc", "valuation", "funding", "equity", "debt", "margin",
    "viable", "viability", "affordable", "capital", "investment return",
  ],
  ACCOUNTING: [
    "accounting", "accountant", "ledger", "journal", "debit", "credit", "gst",
    "tax", "depreciation", "balance sheet", "income statement", "trial balance",
    "accrual", "ifrs", "reporting", "audit", "deductible", "taxable", "consolidation",
    "retained earnings", "amortisation schedule", "amortization", "working capital",
  ],
  INVESTMENT: [
    "invest", "investor", "investment", "opportunity", "opportunities", "return on",
    "cap rate", "capitalisation", "equity multiple", "deal", "portfolio strategy",
    "risk adjusted", "exit strategy", "value add", "due diligence", "underwrite",
  ],
  MARKET: [
    "market", "market conditions", "demand", "supply", "comparable", "comps",
    "sales trend", "rental market", "population", "economic", "inflation",
    "interest rate", "house prices", "median price", "vacancy", "competitor",
  ],
  LEGAL: [
    "legal", "law", "legislation", "regulation", "regulatory", "compliance",
    "contract", "clause", "consent", "permit", "statute", "act", "liability",
    "obligation", "dispute", "title", "easement", "covenant", "resource consent",
    "risk", "risks", "exposure", "warranty", "jurisdiction", "court",
  ],
  DEVELOPMENT: [
    "develop", "development", "developer", "construction", "build", "building consent",
    "feasibility", "project", "stage", "stages", "infrastructure", "contractor",
    "earthworks", "foundation", "dwelling", "units", "scheme plan", "programme",
    "site works", "subdivision",
  ],
  RESEARCH: [
    "research", "source", "sources", "evidence", "latest", "current", "today",
    "2024", "2025", "2026", "study", "according to", "verify", "look up",
  ],
  SOFTWARE: [
    "code", "typescript", "javascript", "react", "next.js", "api", "bug", "error",
    "function", "component", "build", "deploy", "database", "sql", "architecture",
  ],
  PLANNING: [
    "plan", "planning", "roadmap", "strategy", "steps", "timeline", "schedule",
    "should i", "how do i", "process", "method", "approach", "framework",
  ],
};

const MODE_DOMAIN: Record<CortexMode, IntelligenceDomain> = {
  GENERAL: "GENERAL",
  RESEARCH: "RESEARCH",
  REASONING: "GENERAL",
  PLANNING: "PLANNING",
  CODING: "SOFTWARE",
  PROPERTY: "PROPERTY",
  FINANCIAL: "FINANCE",
  LEGAL: "LEGAL",
  DEVELOPMENT: "DEVELOPMENT",
  AUTOMATION: "SOFTWARE",
};

const DOMAIN_SPECIALIST: Record<IntelligenceDomain, string | null> = {
  GENERAL: "cortex-prime",
  PROPERTY: "financial-intelligence",
  FINANCE: "financial-intelligence",
  ACCOUNTING: "financial-intelligence",
  INVESTMENT: "financial-intelligence",
  MARKET: "market-intelligence",
  LEGAL: "legal-intelligence",
  DEVELOPMENT: "development-intelligence",
  RESEARCH: "research-intelligence",
  SOFTWARE: "software-intelligence",
  PLANNING: "cortex-prime",
};

const DOMAIN_STEP: Partial<Record<IntelligenceDomain, string>> = {
  PROPERTY: "Evaluate the property economics, holding costs, rental evidence and operational constraints.",
  FINANCE: "Quantify the financial case with explicit inputs, formulas and sensitivity ranges.",
  ACCOUNTING: "Apply the appropriate accounting treatment and identify reporting or tax consequences.",
  INVESTMENT: "Assess risk-adjusted returns, capital requirements and exit assumptions.",
  MARKET: "Check supply, demand, comparable transactions and current market indicators.",
  LEGAL: "Identify legislation, contractual obligations, consents and legal review requirements.",
  DEVELOPMENT: "Assess feasibility, construction constraints, infrastructure and delivery risk.",
  RESEARCH: "Find dated, authoritative evidence and distinguish verified facts from indications.",
  SOFTWARE: "Examine the technical architecture, failure modes and implementable changes.",
  PLANNING: "Sequence work, dependencies, owners and review points.",
};

const CALCULATION_SIGNALS = [
  "calculate", "calculation", "how much", "npv", "irr", "roi", "return", "yield",
  "margin", "ratio", "amortisation", "amortization", "budget", "profit", "loss",
  "cost per", "per month", "per year", "percentage", "depreciation", "tax due",
  "afford", "feasibility", "feasible", "break even", "break-even", "wacc", "cash flow",
];

const RESEARCH_SIGNALS = [
  "latest", "current", "today", "now", "2024", "2025", "2026", "according to",
  "research", "source", "sources", "legislation", "law", "tax rate", "gst rate",
  "market conditions", "what is", "who is", "when did", "regulatory",
];

const AMBIGUITY_WORDS = [
  "best", "should", "optimal", "good", "viable", "affordable", "soon", "reasonable",
  "significant", "better", "worth", "smart",
];

const JURISDICTION_SIGNALS = [
  "nz", "new zealand", "aotearoa", "auckland", "wellington", "christchurch",
  "queensland", "australia", "nsw", "uk", "united kingdom", "usa", "united states",
  "canada", "singapore", "ireland", "jurisdiction",
];

const LOCATION_SIGNALS = [
  "auckland", "wellington", "christchurch", "hamilton", "tauranga", "nz", "new zealand",
  "sydney", "melbourne", "brisbane", "london", "new york", "toronto", "singapore",
];

function normaliseText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function containsPhrase(haystack: string, phrase: string): boolean {
  if (phrase.includes(" ")) return haystack.includes(phrase);
  return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(haystack);
}

function splitSubQuestions(question: string): string[] {
  const cleaned = question.replace(/\r/g, "").trim();
  const parts = cleaned
    .split(/(?<=[?.!])\s+|\n+|;\s*/)
    .map((part) => part.trim())
    .filter((part) => countWords(part) >= 3);

  if (parts.length > 1) return parts.slice(0, 4);

  const clauseSplit = cleaned
    .split(/\s+(?:and also|and then|and determine|and assess|and advise|and what|and how|and is|and can|and should|and whether|as well as)\s+/i)
    .map((part) => part.trim())
    .filter((part) => countWords(part) >= 3);

  if (clauseSplit.length > 1) {
    const first = clauseSplit[0].endsWith("?") ? clauseSplit[0] : `${clauseSplit[0]}?`;
    return [first, ...clauseSplit.slice(1).map((part) => (part.endsWith("?") ? part : `${part}?`))].slice(0, 4);
  }

  return parts.length ? parts.slice(0, 1) : [];
}

function inferMissingInformation(
  question: string,
  domains: IntelligenceDomain[],
  requiresCalculation: boolean,
  labels: { legal: boolean; property: boolean; development: boolean },
): string[] {
  const containsNumber = /\b\d[\d,]*(?:\.\d+)?\b/.test(question);
  const text = normaliseText(question);
  const missing: string[] = [];

  if (requiresCalculation && !containsNumber) {
    missing.push("No figures or currency amounts were supplied for calculation; assumptions must be stated explicitly.");
  }
  if (labels.legal && !JURISDICTION_SIGNALS.some((signal) => containsPhrase(text, signal))) {
    missing.push("Jurisdiction is not specified for legal or tax analysis.");
  }
  if ((labels.property || labels.development) && !LOCATION_SIGNALS.some((signal) => containsPhrase(text, signal))) {
    missing.push("Location and property specifics are not supplied; market and feasibility conclusions are conditional.");
  }
  if (domains.includes("MARKET") && !/\b(20\d{2}|quarter|month|as at|as of)\b/i.test(question)) {
    missing.push("Analysis date or observation window is not specified for market evidence.");
  }
  return missing.slice(0, 4);
}

export function selectSpecialists(
  mode: CortexMode,
  requestedAgentId: string | undefined,
  analysis: Pick<TaskAnalysis, "domains" | "complexity" | "requiresResearch">,
  requestedCollaborators?: string[],
): { primary: string; specialists: string[] } {
  const matched = new Set<string>();
  for (const domain of analysis.domains) {
    const agent = DOMAIN_SPECIALIST[domain];
    if (agent) matched.add(agent);
  }
  if (analysis.requiresResearch) matched.add("research-intelligence");
  for (const id of requestedCollaborators ?? []) {
    if (id.trim()) matched.add(id.trim());
  }

  const primary = requestedAgentId || MODE_PRIMARY_AGENT[mode] || "cortex-prime";
  matched.add(primary);
  if (matched.size === 0) matched.add("cortex-prime");

  const ordered = Array.from(matched).sort((a, b) => {
    if (a === primary) return -1;
    if (b === primary) return 1;
    if (a === "cortex-prime") return -1;
    if (b === "cortex-prime") return 1;
    return a.localeCompare(b);
  });

  return {
    primary,
    specialists: ordered.slice(
      0,
      requestedCollaborators?.length
        ? Math.max(4, Math.min(6, matched.size))
        : analysis.complexity === 1
          ? 1
          : 4,
    ),
  };
}

const MODE_PRIMARY_AGENT: Record<CortexMode, string> = {
  GENERAL: "cortex-prime",
  RESEARCH: "research-intelligence",
  REASONING: "cortex-prime",
  PLANNING: "cortex-prime",
  CODING: "software-intelligence",
  PROPERTY: "financial-intelligence",
  FINANCIAL: "financial-intelligence",
  LEGAL: "legal-intelligence",
  DEVELOPMENT: "development-intelligence",
  AUTOMATION: "cortex-prime",
};

export function analyseTask(question: string, mode: CortexMode = "GENERAL"): TaskAnalysis {
  const text = normaliseText(question);
  const wordCount = countWords(question);

  const domains = new Set<IntelligenceDomain>();
  const modeDomain = MODE_DOMAIN[mode];
  if (modeDomain !== "GENERAL") domains.add(modeDomain);

  (Object.keys(DOMAIN_KEYWORDS) as Array<Exclude<IntelligenceDomain, "GENERAL">>).forEach((domain) => {
    const keywords = DOMAIN_KEYWORDS[domain];
    if (keywords.some((keyword) => containsPhrase(text, keyword))) {
      domains.add(domain);
    }
  });

  if (domains.size === 0) domains.add("GENERAL");

  const requiresCalculation =
    CALCULATION_SIGNALS.some((signal) => containsPhrase(text, signal)) ||
    /\b\d[\d,]*(?:\.\d+)?\s*(?:%|percent|nzd|aud|usd|\$|dollars)\b/i.test(question);
  const requiresResearch = RESEARCH_SIGNALS.some((signal) => containsPhrase(text, signal));
  const ambiguitySignals = AMBIGUITY_WORDS.filter((word) => containsPhrase(text, word));

  const rawSubQuestions = splitSubQuestions(question);
  const questionMarks = (question.match(/\?/g) || []).length;
  const listMarkers = /\n\s*(?:[-*]|\d+[.)])\s+/.test(question);
  const compound = rawSubQuestions.length > 1 || questionMarks > 1 || listMarkers || wordCount > 65;

  let score = 1;
  if (domains.size >= 2) score += 1;
  if (domains.size >= 3) score += 1;
  if (requiresCalculation) score += 1;
  if (requiresResearch) score += 1;
  if (compound) score += 1;
  if (wordCount > 90) score += 1;
  if (/\b(compare|evaluate|analyse|assess|challenge|stress test|viability|feasibility|trade-?off|alternatives|scenario)\b/i.test(question)) score += 1;
  const complexity: TaskComplexity = score >= 5 ? 3 : score >= 3 ? 2 : 1;

  const subQuestions =
    rawSubQuestions.length > 1
      ? rawSubQuestions
      : complexity === 1
        ? []
        : ["Break the question into its factual, quantitative and judgement components."];

  const labels = {
    legal: domains.has("LEGAL") || domains.has("ACCOUNTING"),
    property: domains.has("PROPERTY") || domains.has("INVESTMENT"),
    development: domains.has("DEVELOPMENT"),
  };

  const missingInformation = inferMissingInformation(question, Array.from(domains), requiresCalculation, labels);
  const primaryAgent = requestedAgentText(mode);
  const specialistSelection = selectSpecialists(mode, undefined, {
    domains: Array.from(domains) as TaskAnalysis["domains"],
    complexity,
    requiresResearch,
  });

  return {
    complexity,
    complexityLabel: complexity === 1 ? "simple" : complexity === 2 ? "moderate" : "complex",
    domains: Array.from(domains),
    subQuestions,
    specialists: specialistSelection.specialists,
    primarySpecialist: primaryAgent,
    requiresResearch,
    requiresCalculation,
    requiresVerification: complexity >= 2 || requiresCalculation || requiresResearch,
    ambiguitySignals,
    missingInformation,
    strategy: complexity === 3 ? "multi-specialist" : complexity === 2 ? "structured" : "direct",
    wordCount,
  };
}

function requestedAgentText(mode: CortexMode): string {
  return MODE_PRIMARY_AGENT[mode] ?? "cortex-prime";
}

export function createPlan(analysis: TaskAnalysis, question: string, mode: CortexMode): TaskPlan {
  const steps: TaskPlanStep[] = [];
  const add = (step: Omit<TaskPlanStep, "id" | "order"> & { id?: string }): TaskPlanStep => {
    const created: TaskPlanStep = {
      ...step,
      id: step.id ?? `step_${steps.length + 1}`,
      order: steps.length + 1,
    };
    steps.push(created);
    return created;
  };

  const clarify = add({
    id: "step_clarify",
    title: "Clarify objective and constraints",
    detail: analysis.missingInformation.length
      ? `Identify the decision to be made and note missing inputs: ${analysis.missingInformation.join(" ")}`
      : "Restate the decision or explanation the user needs and the practical constraints.",
    kind: "CLARIFY",
    ownerAgentId: "cortex-prime",
    dependsOn: [],
  });

  let previous = clarify;
  if (analysis.subQuestions.length > 0) {
    previous = add({
      id: "step_decompose",
      title: "Decompose the problem into sub-questions",
      detail: analysis.subQuestions.map((item, index) => `(${index + 1}) ${item}`).join(" "),
      kind: "DECOMPOSE",
      ownerAgentId: "cortex-prime",
      dependsOn: [previous.id],
    });
  }

  if (analysis.requiresResearch) {
    previous = add({
      id: "step_research",
      title: "Collect dated evidence from approved sources",
      detail: "Use the guarded research or knowledge-search tools. Record source, date, jurisdiction and any conflicting findings. Treat unsupported topics as UNKNOWN.",
      kind: "RESEARCH",
      ownerAgentId: "research-intelligence",
      dependsOn: [previous.id],
    });
  }

  if (analysis.requiresCalculation) {
    previous = add({
      id: "step_calculate",
      title: "Quantify the financial position",
      detail: "Use deterministic calculation tools where inputs exist. Show formulas, inputs, units, assumptions and sensitivities. Never invent missing figures.",
      kind: "CALCULATE",
      ownerAgentId: "financial-intelligence",
      dependsOn: [previous.id],
    });
  }

  const analysedDomains = analysis.domains
    .filter((domain) => domain !== "GENERAL" && domain !== "RESEARCH" && domain !== "PLANNING")
    .slice(0, 3);

  for (const domain of analysedDomains) {
    const owner = DOMAIN_SPECIALIST[domain] ?? "cortex-prime";
    previous = add({
      id: `step_analyse_${domain.toLowerCase()}`,
      title: `Analyse from the ${domain.charAt(0)}${domain.slice(1).toLowerCase()} perspective`,
      detail: DOMAIN_STEP[domain] ?? "Assess the relevant facts, assumptions and risks.",
      kind: "ANALYSE",
      ownerAgentId: owner,
      dependsOn: [previous.id],
    });
  }

  previous = add({
    id: "step_challenge",
    title: "Challenge assumptions and check for contradictions",
    detail: "Look for conflicting figures, inconsistent statements, missing evidence and optimistic assumptions. Test the strongest counter-case.",
    kind: "CHALLENGE",
    ownerAgentId: "research-intelligence",
    dependsOn: [previous.id],
  });

  previous = add({
    id: "step_verify",
    title: "Verify claims against evidence and tool results",
    detail: "Check arithmetic, citations, evidence labels and that no tool or source is claimed without a successful result.",
    kind: "VERIFY",
    ownerAgentId: "cortex-prime",
    dependsOn: [previous.id],
  });

  add({
    id: "step_synthesise",
    title: "Synthesise the answer with evidence and next steps",
    detail: "Present the conclusion, supporting reasoning, evidence classification, unresolved limitations and what to investigate next.",
    kind: "SYNTHESISE",
    ownerAgentId: "cortex-prime",
    dependsOn: [previous.id],
  });

  return {
    question,
    mode,
    complexity: analysis.complexity,
    strategy: analysis.strategy,
    objective: "Resolve the user's question with evidence-aware reasoning, transparent calculations and explicit uncertainty.",
    steps,
    createdAt: new Date().toISOString(),
  };
}

export function formatPlanForPrompt(
  analysis: TaskAnalysis,
  plan: TaskPlan,
  specialistNotes: Array<{ agentName: string; note: string }> = [],
): string {
  const stepLines = plan.steps
    .map((step) => `${step.order}. [${step.kind}] ${step.title} — ${step.detail}`)
    .join("\n");

  const decomposition = analysis.subQuestions.length
    ? `\nSUB-QUESTIONS TO RESOLVE:\n${analysis.subQuestions.map((item, index) => `${index + 1}. ${item}`).join("\n")}`
    : "";

  const gaps = analysis.missingInformation.length
    ? `\nMISSING INFORMATION TO STATE EXPLICITLY:\n${analysis.missingInformation.map((item) => `- ${item}`).join("\n")}`
    : "";

  const notes = specialistNotes.length
    ? `\nSPECIALIST PERSPECTIVES (advisory contributions — they are not independent verified evidence; reconcile disagreements):\n${specialistNotes
        .map((item) => `--- ${item.agentName} ---\n${item.note.slice(0, 3500)}`)
        .join("\n")}`
    : "";

  return `
TASK COMPLEXITY: ${analysis.complexityLabel} (level ${analysis.complexity})
DOMAINS IN SCOPE: ${analysis.domains.join(", ")}
STRATEGY: ${analysis.strategy}

INTERNAL PLAN (follow it unless evidence requires a change):
${stepLines}
${decomposition}${gaps}${notes}

Before finishing:
- Address every sub-question or mark it UNKNOWN.
- State assumptions and missing information you could not resolve.
- If you used a tool, rely only on what it actually returned.
- Do not present specialist notes as verified facts.
`;
}

// ============================================================
// 2. ADAPTIVE MODEL ROUTING
// ============================================================

export type ModelTier = "fast" | "balanced" | "deep";

export type ModelPurpose = "plan" | "specialist" | "main" | "verify";

export interface RouterModelProfile {
  id: string;
  provider: CortexProvider;
  model: string;
  tier: ModelTier | "all";
  priority?: number;
  strengths?: CortexMode[];
  supportsTools?: boolean;
}

export interface ModelRoute {
  profileId: string;
  providerName: string;
  model: string;
  tier: ModelTier | "all";
  purpose: ModelPurpose;
  reason: string;
}

export interface RouteOptions {
  complexity: TaskComplexity;
  mode: CortexMode;
  purpose: ModelPurpose;
  needsTools?: boolean;
  preferredProfileId?: string;
}

const PURPOSE_TIER: Record<ModelPurpose, ModelTier> = {
  plan: "fast",
  specialist: "balanced",
  main: "balanced",
  verify: "balanced",
};

export class CortexModelRouter {
  private profiles: RouterModelProfile[] = [];

  register(profile: RouterModelProfile): this {
    if (!profile.id || !profile.model) {
      throw new Error("A model profile requires an id and model name.");
    }
    const existingIndex = this.profiles.findIndex((item) => item.id === profile.id);
    if (existingIndex >= 0) {
      this.profiles[existingIndex] = profile;
    } else {
      this.profiles.push(profile);
    }
    return this;
  }

  getProfiles(): readonly RouterModelProfile[] {
    return this.profiles;
  }

  private desiredTier(options: RouteOptions): ModelTier {
    if (options.preferredProfileId) {
      const preferred = this.profiles.find((profile) => profile.id === options.preferredProfileId);
      if (preferred) {
        return preferred.tier === "all" ? PURPOSE_TIER[options.purpose] : preferred.tier;
      }
    }
    if (options.purpose === "main") {
      return options.complexity >= 3 ? "deep" : options.complexity >= 2 ? "balanced" : "fast";
    }
    if (options.purpose === "verify") {
      return options.complexity >= 2 ? "deep" : "balanced";
    }
    if (options.purpose === "plan") return "fast";
    return PURPOSE_TIER[options.purpose];
  }

  candidates(options: RouteOptions): ModelRoute[] {
    if (!this.profiles.length) {
      throw new Error("No model profiles are registered with the CORTEX router.");
    }

    const desired = this.desiredTier(options);
    const tierRank: Record<ModelTier, number> = { fast: 0, balanced: 1, deep: 2 };
    const desiredRank = tierRank[desired];

    const score = (profile: RouterModelProfile): number => {
      let value = (profile.priority ?? 0) * 10;
      if (profile.id === options.preferredProfileId) value += 1000;
      if (profile.tier === desired) value += 120;
      else if (profile.tier === "all") value += 90;
      else {
        const diff = Math.abs(tierRank[profile.tier] - desiredRank);
        value += 70 - diff * 25;
      }
      if (profile.strengths?.includes(options.mode)) value += 35;
      if (profile.supportsTools !== false) value += 10;
      return value;
    };

    return [...this.profiles]
      .sort((a, b) => score(b) - score(a))
      .map((profile) => ({
        profileId: profile.id,
        providerName: profile.provider.name,
        model: profile.model,
        tier: profile.tier,
        purpose: options.purpose,
        reason:
          profile.tier === desired
            ? `Exact ${desired} tier for ${options.purpose}`
            : profile.tier === "all"
              ? `General model used for ${desired} ${options.purpose} work`
              : `Fallback from ${desired} to ${profile.tier} tier`,
      }));
  }

  route(options: RouteOptions): ModelRoute {
    return this.candidates(options)[0];
  }

  async complete(
    request: CortexProviderRequest,
    options: RouteOptions,
  ): Promise<{ result: CortexProviderResult; route: ModelRoute; failedAttempts: Array<{ profileId: string; model: string; reason: string }> }> {
    const routes = this.candidates(options);
    const failedAttempts: Array<{ profileId: string; model: string; reason: string }> = [];
    let lastError: unknown = null;

    for (const route of routes) {
      const profile = this.profiles.find((item) => item.id === route.profileId)!;
      try {
        const result = await profile.provider.complete({
          ...request,
          model: route.model,
        });
        return { result, route, failedAttempts };
      } catch (error) {
        lastError = error;
        failedAttempts.push({
          profileId: route.profileId,
          model: route.model,
          reason: error instanceof Error ? error.message : "Model call failed",
        });
      }
    }

    throw lastError instanceof Error ? lastError : new Error("All configured model routes failed.");
  }
}

// ============================================================
// 3. CONTRADICTION DETECTION AND SOURCE COMPARISON
// ============================================================

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "have", "has", "had", "was",
  "were", "are", "is", "will", "would", "could", "should", "been", "being", "into",
  "about", "than", "then", "them", "they", "their", "there", "here", "which", "while",
  "where", "when", "what", "who", "how", "its", "our", "your", "you", "but", "not",
  "may", "might", "must", "can", "also", "such", "more", "most", "less", "very",
  "each", "other", "some", "any", "all", "only", "just", "over", "under", "between",
  "using", "used", "use", "per", "based", "however", "therefore", "because", "does",
  "did", "doing", "one", "two", "new", "source", "says", "said", "according",
]);

const NEGATION_RE = /\b(not|no|never|none|cannot|can't|doesn't|don't|didn't|isn't|aren't|won't|without|prohibited|forbidden|exempt)\b/i;
const NUMBER_RE = /(-?\d[\d,]*(?:\.\d+)?)\s*(%|percent|million|billion|thousand|years?|months?|days?)?/gi;

export interface ContradictionClaim {
  id: string;
  text: string;
  source?: string;
  sourceUrl?: string;
  publishedAt?: string;
  jurisdiction?: string;
  authority?: string;
  retrievedAt?: string;
}

export type ContradictionType =
  | "NUMERIC"
  | "POLARITY"
  | "TEMPORAL"
  | "JURISDICTION"
  | "VERSION";

export interface Contradiction {
  type: ContradictionType;
  subject: string;
  claimIds: [string, string];
  sources: string[];
  sourceUrls?: string[];
  values?: string[];
  detail: string;
  severity: "error" | "warning";
  sharedTerms: string[];
}

interface SentenceClaim extends ContradictionClaim {
  sentence: string;
  tokens: Set<string>;
  numbers: Array<{ value: number; unit: string }>;
  negated: boolean;
  date: string | null;
}

function tokenise(text: string): string[] {
  return normaliseText(text)
    .replace(/[^a-z0-9%\s.-]/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^[.]+|[.]+$/g, ""))
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token) && !/^\d+$/.test(token));
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => countWords(item) >= 4);
}

function extractNumbers(text: string): Array<{ value: number; unit: string }> {
  const results: Array<{ value: number; unit: string }> = [];
  NUMBER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NUMBER_RE.exec(text)) !== null) {
    const raw = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(raw)) continue;
    let unit = (match[2] ?? "").toLowerCase();
    if (unit === "percent") unit = "%";
    if (unit.startsWith("year")) unit = "years";
    if (unit.startsWith("month")) unit = "months";
    if (unit.startsWith("day")) unit = "days";
    // Ignore isolated years and plain list numbers when no unit is present.
    if (!unit && raw >= 1900 && raw <= 2100) continue;
    if (!unit && !/[%$]|percent|million|billion|thousand/i.test(match[0])) {
      const after = text.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 10);
      if (/^\s*(?:-|–|to)\s*\d/.test(after)) continue;
    }
    results.push({ value: raw, unit: unit || "number" });
    if (results.length >= 8) break;
  }
  return results;
}

function parseDate(text: string | undefined): string | null {
  if (!text) return null;
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  const year = text.match(/\b(19|20)\d{2}\b/);
  return year ? `${year[0]}-01-01` : null;
}

function buildSentenceClaims(claims: ContradictionClaim[]): SentenceClaim[] {
  const output: SentenceClaim[] = [];
  for (const claim of claims) {
    const sentences = splitSentences(claim.text).slice(0, 10);
    for (let index = 0; index < sentences.length; index += 1) {
      const sentence = sentences[index];
      const tokens = tokenise(sentence);
      if (tokens.length < 2) continue;
      output.push({
        ...claim,
        id: `${claim.id}#${index + 1}`,
        sentence,
        tokens: new Set(tokens),
        numbers: extractNumbers(sentence),
        negated: NEGATION_RE.test(sentence),
        date: parseDate(claim.publishedAt) ?? parseDate(sentence),
      });
      if (output.length >= 160) return output;
    }
  }
  return output;
}

function sharedTerms(a: SentenceClaim, b: SentenceClaim): string[] {
  return Array.from(a.tokens).filter((token) => b.tokens.has(token));
}

function subjectLabel(a: SentenceClaim, b: SentenceClaim, shared: string[]): string {
  return shared.slice(0, 4).join(" ") || "related statements";
}

export function detectContradictions(claims: ContradictionClaim[]): Contradiction[] {
  const sentences = buildSentenceClaims(claims);
  const results: Contradiction[] = [];
  const seen = new Set<string>();
  const maxPairs = 4_000;

  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      if (i * sentences.length + j > maxPairs) break;
      const a = sentences[i];
      const b = sentences[j];
      if (a.source && b.source && a.source === b.source && a.sourceUrl === b.sourceUrl) continue;

      const shared = sharedTerms(a, b);
      if (shared.length < 2) continue;
      const smaller = Math.min(a.tokens.size, b.tokens.size);
      const overlap = shared.length / Math.max(1, smaller);
      if (overlap < 0.34) continue;

      const key = `${[a.id, b.id].sort().join("|")}`;
      if (seen.has(key)) continue;
      const sources = [a.source ?? a.sourceUrl ?? a.id, b.source ?? b.sourceUrl ?? b.id].filter(Boolean) as string[];
      const sourceUrls = [a.sourceUrl, b.sourceUrl].filter(Boolean) as string[];
      const subject = subjectLabel(a, b, shared);
      const add = (
        type: ContradictionType,
        detail: string,
        severity: "error" | "warning",
        values?: string[],
      ): void => {
        if (results.length >= 24) return;
        seen.add(key);
        results.push({
          type,
          subject,
          claimIds: [a.id, b.id],
          sources: Array.from(new Set(sources)),
          sourceUrls: sourceUrls.length ? Array.from(new Set(sourceUrls)) : undefined,
          values,
          detail,
          severity,
          sharedTerms: shared.slice(0, 6),
        });
      };

      // Numeric disagreement on the same subject and unit.
      const numericMatch = a.numbers.find((left) =>
        b.numbers.some((right) => right.unit === left.unit && right.unit !== "number" && Math.abs(right.value - left.value) > 1e-9),
      );
      if (numericMatch) {
        const other = b.numbers.find((right) => right.unit === numericMatch.unit && Math.abs(right.value - numericMatch.value) > 1e-9)!;
        const tolerance = Math.max(0.01, Math.abs(numericMatch.value) * 0.001);
        if (Math.abs(other.value - numericMatch.value) > tolerance) {
          add(
            "NUMERIC",
            `Differing ${numericMatch.unit === "%" ? "percentage" : numericMatch.unit} figures for "${subject}": ${numericMatch.value}${numericMatch.unit === "number" ? "" : numericMatch.unit === "%" ? "%" : ` ${numericMatch.unit}`} versus ${other.value}${other.unit === "number" ? "" : other.unit === "%" ? "%" : ` ${other.unit}`}. Verify the primary source and reporting date.`,
            "error",
            [`${numericMatch.value} ${numericMatch.unit}`, `${other.value} ${other.unit}`],
          );
          continue;
        }
      }

      // Direct polarity contradiction.
      if (a.negated !== b.negated && overlap >= 0.5) {
        add(
          "POLARITY",
          `Opposite statements on "${subject}": "${a.sentence.slice(0, 160)}" versus "${b.sentence.slice(0, 160)}". One source negates what the other affirms.`,
          "error",
        );
        continue;
      }

      // Jurisdiction mismatch.
      if (a.jurisdiction && b.jurisdiction && normaliseText(a.jurisdiction) !== normaliseText(b.jurisdiction) && overlap >= 0.5) {
        add(
          "JURISDICTION",
          `Statements on "${subject}" come from different jurisdictions (${a.jurisdiction} vs ${b.jurisdiction}); the rule may not be transferable.`,
          "warning",
        );
        continue;
      }

      // Temporal supersession for the same subject.
      if (a.date && b.date && a.date !== b.date && overlap >= 0.5) {
        const newer = a.date > b.date ? a : b;
        const older = newer === a ? b : a;
        add(
          "TEMPORAL",
          `Sources describe "${subject}" at different dates (${older.date} vs ${newer.date}). Prefer the newer ${newer.source ?? "source"} only after confirming it applies to the question's date.`,
          "warning",
        );
      }
    }
  }

  const rank: Record<ContradictionType, number> = {
    NUMERIC: 0,
    POLARITY: 1,
    VERSION: 2,
    JURISDICTION: 3,
    TEMPORAL: 4,
  };
  return results
    .sort((a, b) => rank[a.type] - rank[b.type] || (a.severity === "error" ? -1 : 1))
    .slice(0, 20);
}

export interface ComparableSource {
  id: string;
  title: string;
  content: string;
  source?: string;
  url?: string;
  publishedAt?: string;
  retrievedAt?: string;
  jurisdiction?: string;
  authority?: string;
}

export interface SourceFreshness {
  sourceId: string;
  title: string;
  date: string | null;
  ageDays: number | null;
  status: "current" | "aging" | "stale" | "undated";
}

export interface SourceComparison {
  sourceCount: number;
  agreements: Array<{ term: string; sourceIds: string[]; count: number }>;
  disagreements: Contradiction[];
  freshness: SourceFreshness[];
  newestSourceId: string | null;
  coverageGaps: string[];
  summary: string;
}

function findPhrase(text: string, phrase: string): boolean {
  if (phrase.includes(" ")) return text.includes(phrase);
  return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
}

export function compareSources(
  sources: ComparableSource[],
  asOf: Date = new Date(),
): SourceComparison {
  const claims: ContradictionClaim[] = sources.map((source) => ({
    id: source.id,
    text: `${source.title}. ${source.content}`,
    source: source.source ?? source.title,
    sourceUrl: source.url,
    publishedAt: source.publishedAt,
    retrievedAt: source.retrievedAt,
    jurisdiction: source.jurisdiction,
    authority: source.authority,
  }));

  const disagreements = detectContradictions(claims);

  const termSources = new Map<string, Set<string>>();
  for (const source of sources) {
    const tokens = new Set(tokenise(`${source.title} ${source.content.slice(0, 4_000)}`));
    for (const token of tokens) {
      if (!termSources.has(token)) termSources.set(token, new Set());
      termSources.get(token)!.add(source.id);
    }
  }
  const agreements = Array.from(termSources.entries())
    .filter(([, ids]) => ids.size >= 2)
    .map(([term, ids]) => ({ term, sourceIds: Array.from(ids), count: ids.size }))
    .sort((a, b) => b.count - a.count || b.term.length - a.term.length)
    .slice(0, 12);

  const freshness: SourceFreshness[] = sources.map((source) => {
    const date = parseDate(source.publishedAt) ?? parseDate(source.retrievedAt);
    if (!date) {
      return { sourceId: source.id, title: source.title, date: null, ageDays: null, status: "undated" };
    }
    const ageDays = Math.max(0, Math.round((asOf.getTime() - new Date(date).getTime()) / 86_400_000));
    return {
      sourceId: source.id,
      title: source.title,
      date,
      ageDays,
      status: ageDays <= 180 ? "current" : ageDays <= 365 ? "aging" : "stale",
    };
  });

  const dated = freshness
    .filter((item) => item.date !== null)
    .sort((a, b) => (b.date! > a.date! ? 1 : b.date! < a.date! ? -1 : 0));
  const newestSourceId = dated.length ? dated[0].sourceId : null;

  const coverageGaps: string[] = [];
  if (sources.length === 0) coverageGaps.push("No evidence sources were available for comparison.");
  if (sources.length === 1) coverageGaps.push("Only one source was available; corroboration is not possible from this evidence alone.");
  if (freshness.some((item) => item.status === "undated")) coverageGaps.push("Some sources have no publication date; recency cannot be verified.");
  if (freshness.some((item) => item.status === "stale")) coverageGaps.push("At least one source is older than 365 days; check for a newer authoritative source.");
  if (disagreements.some((item) => item.type === "NUMERIC" || item.type === "POLARITY")) {
    coverageGaps.push("Conflicting claims require primary-source review before reliance.");
  }
  if (sources.length > 0 && sources.every((source) => !source.jurisdiction)) {
    coverageGaps.push("Jurisdiction is not recorded for the sources.");
  }

  const summary = `${agreements.length ? `Shared topics across sources: ${agreements.slice(0, 5).map((item) => item.term).join(", ")}. ` : "No shared topical terms were identified. "}${
    disagreements.length ? `${disagreements.length} potential disagreement(s) or temporal/jurisdictional differences detected. ` : "No numeric or polarity disagreements were detected by the heuristic screen. "
  }${freshness.filter((item) => item.status === "current").length}/${sources.length} sources are current (≤180 days).`;

  return {
    sourceCount: sources.length,
    agreements,
    disagreements,
    freshness,
    newestSourceId,
    coverageGaps,
    summary,
  };
}

// ============================================================
// 4. DETERMINISTIC VERIFICATION
// ============================================================

export interface VerificationIssue {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
  excerpt?: string;
}

export interface VerificationReport {
  status: "verified" | "issues_found" | "unverified";
  verified: boolean;
  deterministicPassed: boolean;
  modelReviewed: boolean;
  corrected: boolean;
  issues: VerificationIssue[];
  checksRun: string[];
  checkedAt: string;
}

export interface ToolExecutionRecord {
  name: string;
  status: string;
  result?: unknown;
  message?: string;
}

export interface ModelVerificationResult {
  supported: boolean;
  issues: string[];
  correctedAnswer: string | null;
}

// --- Safe arithmetic evaluator (recursive descent, no eval) ---

export function evaluateArithmetic(expression: string): number | null {
  const cleaned = expression.replace(/[$,]/g, "").replace(/\s+/g, "");
  if (!cleaned || !/^[0-9+\-*/().]+$/.test(cleaned)) return null;
  let position = 0;

  const peek = (): string => cleaned[position] ?? "";
  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === "+" || peek() === "-") {
      const op = peek();
      position += 1;
      const right = parseTerm();
      if (right === null) return null;
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };
  const parseTerm = (): number | null => {
    let value = parseFactor();
    if (value === null) return null;
    while (peek() === "*" || peek() === "/") {
      const op = peek();
      position += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (op === "/") {
        if (right === 0) return null;
        value = value / right;
      } else {
        value = value * right;
      }
    }
    return value;
  };
  const parseFactor = (): number | null => {
    if (peek() === "(") {
      position += 1;
      const value = parseExpression();
      if (value === null || peek() !== ")") return null;
      position += 1;
      return value;
    }
    if (peek() === "-") {
      position += 1;
      const value = parseFactor();
      return value === null ? null : -value;
    }
    if (peek() === "+") {
      position += 1;
      return parseFactor();
    }
    const match = cleaned.slice(position).match(/^(?:\d+\.?\d*|\.\d+)/);
    if (!match) return null;
    position += match[0].length;
    return Number(match[0]);
  };

  const result = parseExpression();
  if (result === null || position !== cleaned.length || !Number.isFinite(result)) return null;
  return result;
}

function extractEquations(text: string): Array<{ expression: string; claimed: number; raw: string }> {
  const equations: Array<{ expression: string; claimed: number; raw: string }> = [];
  const matches = text.matchAll(/=([^=]{1,80})/g);
  for (const match of matches) {
    const eqIndex = match.index ?? 0;
    const leftContext = text.slice(Math.max(0, eqIndex - 90), eqIndex);
    const rightSide = match[1];
    const claimedMatch = rightSide.match(/^\s*[$£€]?\s*(-?\d[\d,]*(?:\.\d+)?)/);
    if (!claimedMatch) continue;
    const claimed = Number(claimedMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(claimed)) continue;

    const tail = leftContext.match(
      /((?:\()?\s*[$\s]*\d[\d,]*(?:\.\d+)?\s*(?:\))?(?:\s*(?:[+\-*/])\s*\(?\s*[$\s]*\d[\d,]*(?:\.\d+)?\s*\)?)+\s*)$/,
    );
    if (!tail) continue;
    const expression = tail[1].trim().replace(/\s+/g, " ");
    if (!expression || (expression.match(/\d/g) || []).length > 30) continue;
    equations.push({ expression, claimed, raw: `${expression} = ${claimed}${rightSide.slice(claimedMatch[0].length).split(/[.,;!?]/)[0]}` });
    if (equations.length >= 10) break;
  }
  return equations;
}

function collectUrls(text: string): string[] {
  return Array.from(text.matchAll(/https?:\/\/[^\s)\]}>"']+/gi)).map((match) =>
    match[0].replace(/[.,;:)]+$/g, ""),
  );
}

function normaliseUrl(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, "").replace(/^www\./, "");
}

function stringifyForEvidence(value: unknown): string {
  try {
    return typeof value === "string" ? value : JSON.stringify(value ?? "");
  } catch {
    return "";
  }
}

export interface VerificationInput {
  question: string;
  answer: string;
  evidence?: CortexEvidence[];
  toolResults?: ToolExecutionRecord[];
}

export function verifyDeterministically(input: VerificationInput): VerificationReport {
  const issues: VerificationIssue[] = [];
  const checksRun = ["tool-claim-consistency", "evidence-classification", "citation-cross-check", "arithmetic-check", "internal-contradiction"];
  const answer = input.answer ?? "";
  const evidence = input.evidence ?? [];
  const toolResults = input.toolResults ?? [];

  // 1. Claims of research/tool success must match successful tool records.
  const claimsResearch = /\b(?:research|search|looked up|retrieved)\b[^.]{0,80}\b(?:found|confirmed|shows?|indicates?|returned)\b|according to (?:the )?(?:research|search|source results|retrieved)/i.test(answer);
  const hadResearchSuccess = toolResults.some(
    (result) => result.status === "success" && /research|search|knowledge|fetch|compare/i.test(result.name),
  );
  if (claimsResearch && !hadResearchSuccess) {
    issues.push({
      code: "UNSUPPORTED_TOOL_CLAIM",
      severity: "error",
      message: "The answer implies research or source retrieval but no successful research/search tool result was recorded in this turn.",
    });
  }

  // 2. VERIFIED classification needs verified evidence.
  if (/\bVERIFIED\b/.test(answer) && !evidence.some((item) => item.level === "VERIFIED")) {
    issues.push({
      code: "UNSUPPORTED_VERIFIED_CLASSIFICATION",
      severity: "error",
      message: "The answer uses the VERIFIED classification, but no VERIFIED evidence item supports it.",
      excerpt: "VERIFIED",
    });
  }

  // 3. Citations must resolve to recorded evidence or tool results.
  const knownSources = new Set<string>();
  for (const item of evidence) if (item.source) knownSources.add(normaliseUrl(item.source));
  for (const result of toolResults) {
    const serialised = stringifyForEvidence(result.result);
    for (const url of collectUrls(serialised)) knownSources.add(normaliseUrl(url));
  }
  const answerUrls = collectUrls(answer);
  const unknownUrls = answerUrls.filter((url) => !knownSources.has(normaliseUrl(url)));
  if (unknownUrls.length) {
    issues.push({
      code: "UNVERIFIED_CITATION",
      severity: "warning",
      message: `The answer cites ${unknownUrls.length} URL(s) that were not returned by evidence or tools in this turn: ${unknownUrls.slice(0, 3).join(", ")}. Confirm the source before relying on it.`,
    });
  }

  // 4. Arithmetic consistency.
  for (const equation of extractEquations(answer)) {
    const computed = evaluateArithmetic(equation.expression);
    if (computed === null) continue;
    const tolerance = Math.max(0.02, Math.abs(computed) * 0.005);
    if (Math.abs(computed - equation.claimed) > tolerance) {
      issues.push({
        code: "ARITHMETIC_MISMATCH",
        severity: "error",
        message: `Arithmetic check failed: ${equation.raw} — the expression evaluates to ${Number(computed.toFixed(6))}, not ${equation.claimed}.`,
        excerpt: equation.raw.slice(0, 120),
      });
    }
  }

  // 5. Internal contradictions between sentences (polarity).
  const sentenceContradictions = detectContradictions(
    splitSentences(answer).map((sentence, index) => ({ id: `answer-${index + 1}`, text: sentence })),
  ).filter((item) => item.type === "POLARITY");
  for (const contradiction of sentenceContradictions.slice(0, 4)) {
    issues.push({
      code: "INTERNAL_CONTRADICTION",
      severity: "error",
      message: contradiction.detail,
      excerpt: contradiction.subject,
    });
  }

  // 6. Conflicting evidence should be surfaced rather than silently resolved.
  const evidenceContradictions = detectContradictions(
    evidence
      .filter((item) => item.claim)
      .map((item) => ({ id: item.id, text: item.claim, source: item.source ?? item.id, publishedAt: item.sourceDate })),
  );
  for (const contradiction of evidenceContradictions.slice(0, 4)) {
    issues.push({
      code: "CONTRADICTORY_EVIDENCE",
      severity: contradiction.severity === "error" ? "warning" : "warning",
      message: contradiction.detail,
      excerpt: contradiction.subject,
    });
  }

  const deterministicPassed = !issues.some((issue) => issue.severity === "error");
  return {
    status: issues.length === 0 ? "verified" : deterministicPassed ? "issues_found" : "unverified",
    verified: issues.length === 0,
    deterministicPassed,
    modelReviewed: false,
    corrected: false,
    issues,
    checksRun,
    checkedAt: new Date().toISOString(),
  };
}

export function parseModelVerification(content: string): ModelVerificationResult | null {
  const trimmed = content.trim();
  if (!trimmed) return null;
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  const candidate = trimmed.slice(start, end + 1);
  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    if (typeof parsed.supported !== "boolean") return null;
    const issues = Array.isArray(parsed.issues)
      ? parsed.issues.filter((item): item is string => typeof item === "string")
      : [];
    const correctedAnswer =
      typeof parsed.correctedAnswer === "string" && parsed.correctedAnswer.trim()
        ? parsed.correctedAnswer.trim()
        : null;
    return { supported: parsed.supported, issues, correctedAnswer };
  } catch {
    return null;
  }
}

export function buildModelVerificationPrompt(question: string, answer: string): string {
  return `Independent verification task. Review the proposed answer against the question, any tool results present in the conversation, and its own internal consistency.

Look for:
- Unsupported factual claims or invented sources.
- Contradictions or statements that cannot both be true.
- Incorrect calculations (recompute them).
- Missing assumptions or misleading certainty.
- Claims that research or tools were used when they were not.

Return ONLY one JSON object with this exact shape:
{"supported": true|false, "issues": ["short issue description", ...], "correctedAnswer": "full corrected answer or null"}

Rules:
- Set supported to true only when the answer is accurate, internally consistent and appropriately hedged.
- If you can correct the answer without inventing evidence, put the full corrected answer in correctedAnswer.
- Otherwise set correctedAnswer to null and explain the issues.
- Do not wrap the JSON in commentary.

Question:
${question}

Proposed answer:
${answer}`;
}

export function mergeVerification(params: {
  deterministic: VerificationReport;
  modelReview?: ModelVerificationResult | null;
  modelSubstitutedText?: string | null;
  modelError?: string | null;
  corrected: boolean;
}): VerificationReport {
  const { deterministic, modelReview, modelSubstitutedText, modelError, corrected } = params;
  const issues = [...deterministic.issues];
  let modelReviewed = false;

  if (modelReview) {
    modelReviewed = true;
    for (const issue of modelReview.issues.slice(0, 8)) {
      issues.push({
        code: "INDEPENDENT_REVIEW_ISSUE",
        severity: "warning",
        message: issue,
      });
    }
    if (!modelReview.supported) {
      issues.push({
        code: "INDEPENDENT_REVIEW_NOT_SUPPORTED",
        severity: "error",
        message: "The independent verification pass did not support the proposed answer.",
      });
    }
  } else if (modelSubstitutedText) {
    modelReviewed = true;
    issues.push({
      code: "UNSTRUCTURED_VERIFICATION_RESPONSE",
      severity: "warning",
      message: "The verification pass did not return the requested structured report; its reviewed text was used as the answer.",
    });
  } else if (modelError) {
    issues.push({
      code: "VERIFICATION_UNAVAILABLE",
      severity: "warning",
      message: `Independent model verification could not complete: ${modelError}`,
    });
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");
  const verified = modelReviewed && !hasErrors && issues.length === 0;
  return {
    ...deterministic,
    status: verified ? "verified" : hasErrors ? "unverified" : "issues_found",
    verified,
    modelReviewed,
    corrected,
    issues,
  };
}

// ============================================================
// 5. TOOL ARGUMENT VALIDATION
// ============================================================

export function validateToolArguments(
  schema: Record<string, unknown>,
  args: Record<string, unknown>,
): string[] {
  const errors: string[] = [];
  if (!schema || typeof schema !== "object") return errors;
  if (schema.type && schema.type !== "object") {
    errors.push(`Tool schema must describe an object; received ${String(schema.type)}.`);
    return errors;
  }
  const properties = (schema.properties && typeof schema.properties === "object"
    ? schema.properties
    : {}) as Record<string, Record<string, unknown>>;
  const required = Array.isArray(schema.required) ? schema.required.filter((item): item is string => typeof item === "string") : [];

  for (const key of required) {
    if (!(key in args) || args[key] === undefined || args[key] === null) {
      errors.push(`Missing required argument: ${key}.`);
    }
  }

  if (schema.additionalProperties === false) {
    for (const key of Object.keys(args)) {
      if (!(key in properties)) errors.push(`Unexpected argument: ${key}.`);
    }
  }

  for (const [key, value] of Object.entries(args)) {
    const rule = properties[key];
    if (!rule) continue;
    const expected = rule.type;
    const matches =
      expected === undefined ||
      (expected === "string" && typeof value === "string") ||
      (expected === "number" && typeof value === "number" && Number.isFinite(value)) ||
      (expected === "integer" && typeof value === "number" && Number.isInteger(value)) ||
      (expected === "boolean" && typeof value === "boolean") ||
      (expected === "array" && Array.isArray(value)) ||
      (expected === "object" && typeof value === "object" && value !== null && !Array.isArray(value)) ||
      (expected === "null" && value === null);
    if (!matches) {
      errors.push(`Argument "${key}" must be of type ${String(expected)}.`);
      continue;
    }
    if (Array.isArray(rule.enum) && !rule.enum.includes(value as never)) {
      errors.push(`Argument "${key}" must be one of: ${rule.enum.map(String).join(", ")}.`);
    }
    if (typeof value === "number") {
      if (typeof rule.minimum === "number" && value < rule.minimum) {
        errors.push(`Argument "${key}" must be at least ${rule.minimum}.`);
      }
      if (typeof rule.maximum === "number" && value > rule.maximum) {
        errors.push(`Argument "${key}" must be at most ${rule.maximum}.`);
      }
    }
    if (typeof value === "string") {
      if (typeof rule.minLength === "number" && value.length < rule.minLength) {
        errors.push(`Argument "${key}" must contain at least ${rule.minLength} character(s).`);
      }
      if (typeof rule.maxLength === "number" && value.length > rule.maxLength) {
        errors.push(`Argument "${key}" must contain at most ${rule.maxLength} characters.`);
      }
    }
  }
  return errors;
}

// ============================================================
// 6. STRUCTURED LONG-TERM MEMORY
// ============================================================

export interface ExtractedMemoryInput {
  userId: string;
  conversationId: string;
  message: string;
}

const SENSITIVE_RE = /\b(?:password|passcode|api[-_ ]?key|secret|access token|refresh token|credit card|cvv|private key|recovery code)\b/i;

function createMemoryId(): string {
  return `memory_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function cleanMemoryText(value: string): string {
  return value.replace(/\s+/g, " ").replace(/^[\s:,"'-]+|[\s.?!,"'-]+$/g, "").slice(0, 240);
}

export function extractStructuredMemories(input: ExtractedMemoryInput): CortexMemory[] {
  const message = input.message.trim();
  if (!message || message.length > 8000) return [];
  if (SENSITIVE_RE.test(message)) return [];

  const found: Array<{ content: string; category: CortexMemory["category"]; key: string; importance: number; tags: string[] }> = [];
  const push = (
    content: string,
    category: CortexMemory["category"],
    key: string,
    importance: number,
    tags: string[],
  ): void => {
    const cleaned = cleanMemoryText(content);
    if (cleaned.length < 3) return;
    if (found.some((item) => item.key === key && item.content.toLowerCase() === cleaned.toLowerCase())) return;
    if (found.length >= 4) return;
    found.push({ content: cleaned, category, key, importance, tags: [`key:${key}`, ...tags] });
  };

  const explicit = message.match(/\bremember(?:\s+that|\s+this)?[:\s]+(.{3,240})/i);
  if (explicit) {
    push(explicit[1], "GENERAL", "explicit-note", 4, ["explicit"]);
  }

  const name = message.match(/\b(?:my name is|i am called|call me)\s+([A-Za-z][A-Za-z' -]{1,60})/i);
  if (name) {
    push(`User's name is ${name[1]}`, "USER_PREFERENCE", "user-name", 5, ["identity"]);
  }

  const preference = message.match(/\b(?:i prefer|we prefer|please use|always use)\s+(.{4,180})/i);
  if (preference && !/^(?:to know|to understand|to see|to ask|to find out)\b/i.test(preference[1].trim())) {
    const content = preference[1].replace(/\b(?:for|in)\s+(?:my|our|this)\b.*$/i, "").trim();
    if (content.length >= 4) {
      push(`User preference: ${content}`, "USER_PREFERENCE", "general-preference", 4, ["preference"]);
    }
  }

  const currencyBudget = message.match(
    /\b(?:budget|purchase price|asking price|maximum price|spending limit|target price)\s*(?:is|of|:|=)?\s*(NZ\$|A\$|US\$|\$|£|€)?\s*([\d,.]+)\s*(million|m|k)?\b/i,
  );
  if (currencyBudget && !/\?\s*$/.test(message)) {
    const symbol = currencyBudget[1] ?? "";
    const amount = currencyBudget[2];
    const suffix = currencyBudget[3] ? ` ${currencyBudget[3]}` : "";
    push(`User's stated budget or price reference: ${symbol}${amount}${suffix}`, "PROJECT", "budget", 4, ["figure"]);
  }

  const jurisdiction = message.match(
    /\b(?:i(?:'m| am) based in|operating in|investing in|located in|jurisdiction is|in)\s+(New Zealand|NZ|Australia|Queensland|NSW|Victoria|United Kingdom|UK|United States|USA|Canada|Singapore)\b/i,
  );
  if (jurisdiction && !/\?\s*$/.test(message)) {
    const place = jurisdiction[1]
      .replace(/\bnz\b/i, "New Zealand")
      .replace(/\busa\b/i, "United States")
      .replace(/\buk\b/i, "United Kingdom");
    push(`User's jurisdiction or operating market: ${place}`, "BUSINESS", "jurisdiction", 4, ["location"]);
  }

  const asset = message.match(
    /\b(?:my|our)\s+(property|portfolio|company|business|project)\s+(?:is|has|was|at|of|in)\s+(.{3,160})/i,
  );
  if (asset) {
    const kind = asset[1].toLowerCase();
    const category: CortexMemory["category"] =
      kind === "property" ? "PROPERTY" : kind === "company" || kind === "business" ? "BUSINESS" : "PROJECT";
    push(`User's ${kind}: ${asset[2]}`, category, `${kind}-details`, 3, ["entity"]);
  }

  const timestamp = new Date().toISOString();
  return found.map((item) => ({
    id: createMemoryId(),
    content: item.content,
    category: item.category,
    importance: item.importance,
    createdAt: timestamp,
    updatedAt: timestamp,
    tags: item.tags,
    source: `conversation:${input.conversationId}`,
    status: "ACTIVE",
  }));
}

export function formatMemoryContext(memories: CortexMemory[]): string {
  const active = memories.filter((memory) => (memory.status ?? "ACTIVE") !== "SUPERSEDED");
  if (!active.length) return "No relevant saved memories.";
  return active
    .map((memory) => {
      const tags = memory.tags?.length ? ` tags=${memory.tags.join(",")}` : "";
      const source = memory.source ? ` source=${memory.source}` : "";
      return `- ${memory.content} [${memory.category}; importance ${memory.importance}${tags}${source}]`;
    })
    .join("\n");
}
