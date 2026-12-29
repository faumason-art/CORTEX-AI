import "server-only";
import { randomUUID } from "node:crypto";
import type { CortexKnowledgeEngine, CortexKnowledgeStorage } from "../intelligence";
import type { EvidenceLevel } from "../core";
import type { ResearchSnippet } from "../systems/types";
import type {
  TectumConflict,
  TectumCredibility,
  TectumFinding,
  TectumFreshness,
  TectumHistoryEntry,
  TectumProgressStep,
  TectumResearchView,
  TectumSourceComparison,
  TectumSystemUsage,
} from "../systems/tectum";
import { ALL_SYSTEM_IDS, SPECIALIST_AGENTS } from "../systems/agents";
import {
  runResearch,
  type ResearchConflict,
  type ResearchFinding,
  type ResearchResult,
} from "./research";

/**
 * TECTUM — CORTEX's shared live research subsystem.
 *
 * TECTUM wraps the guarded approved-source pipeline with credibility,
 * freshness, contradiction, citation, traceability, confidence and history
 * records. It never promotes a search snippet to VERIFIED evidence: the
 * highest automated classification remains CORROBORATED, and only when at
 * least two primary sources were actually retrieved.
 */

const HISTORY_LIMIT = 30;
const historyByUser = new Map<string, TectumHistoryEntry[]>();

const SYSTEM_FOCUS: Record<string, string> = {
  market: "Live property market, supply/demand, comparable sales and rental evidence",
  financial: "Market inputs supporting financial assumptions, finance and cost evidence",
  legal: "Official legislation, regulation and council requirements",
  development: "Zoning, planning, infrastructure and site development research",
  marketing: "Buyer demand, rental demand and positioning evidence",
  investment: "Combined investment opportunity and return evidence",
  challenge: "Counter-evidence, source verification and independent challenge",
};

function credibilityFor(finding: ResearchFinding): TectumCredibility {
  let tier: TectumCredibility["tier"] = "OTHER";
  let base = 48;
  switch (finding.authority) {
    case "GOVERNMENT":
    case "LOCAL_AUTHORITY":
      tier = "PRIMARY";
      base = 94;
      break;
    case "REGULATOR":
      tier = "REGULATOR";
      base = 92;
      break;
    case "PROFESSIONAL_BODY":
      tier = "PROFESSIONAL";
      base = 85;
      break;
    case "RESEARCH":
    case "DATA_PROVIDER":
      tier = "DATA";
      base = 68;
      break;
    case "MARKETPLACE":
      tier = "MARKETPLACE";
      base = 52;
      break;
    default:
      tier = "OTHER";
      base = 42;
  }
  const score = Math.max(10, Math.min(97, base - (finding.fetched ? 0 : 10)));
  const rationale = finding.fetched
    ? `${finding.sourceName} is classified as ${finding.authority}; the full source page was retrieved.`
    : `${finding.sourceName} is classified as ${finding.authority}; only a search-result snippet was available, so the score is reduced.`;
  return { tier, score, rationale };
}

function freshnessFor(publishedAt: string | undefined, now: Date): TectumFreshness {
  if (!publishedAt) {
    return { status: "UNKNOWN", ageDays: null, label: "Publication date not exposed by the source" };
  }
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) {
    return { status: "UNKNOWN", ageDays: null, label: "Publication date could not be interpreted" };
  }
  const ageDays = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86_400_000));
  if (ageDays <= 90) return { status: "CURRENT", ageDays, label: `${ageDays} day(s) old — current` };
  if (ageDays <= 365) return { status: "RECENT", ageDays, label: `${ageDays} day(s) old — recent` };
  if (ageDays <= 1095) return { status: "AGING", ageDays, label: `${ageDays} day(s) old — aging, check for updates` };
  return { status: "STALE", ageDays, label: `${ageDays} day(s) old — potentially stale, verify current status` };
}

function conflictSeverity(topic: string): TectumConflict["severity"] {
  return /tax|gst|interest|rate|price|yield|valuation|rent|levy|deposit|fee/i.test(topic)
    ? "HIGH"
    : "MEDIUM";
}

function enrichConflict(conflict: ResearchConflict): TectumConflict {
  const severity = conflictSeverity(conflict.topic);
  return {
    ...conflict,
    severity,
    resolution:
      severity === "HIGH"
        ? "Treat both figures as contested. Open each primary source, confirm the definition, jurisdiction and effective date, and prefer the official current source before relying on either figure."
        : "Compare the primary sources directly, checking jurisdiction, publication date and terminology before selecting a figure.",
  };
}

function inferSystemUsage(query: string, findings: ResearchFinding[]): TectumSystemUsage[] {
  const text = `${query} ${findings.map((f) => `${f.title} ${f.snippet}`).join(" ")}`.toLowerCase();
  const patterns: Record<string, RegExp> = {
    market: /market|sale|sold|price|rent|median|demand|supply|suburb|vacan/i,
    financial: /finance|interest|rate|loan|lvr|cost|yield|gst|tax|budget|revenue/i,
    legal: /legal|legislation|act\b|regulation|consent|tenan|contract|compliance|rma/i,
    development: /development|zoning|plan\b|planning|building|infrastructure|site|land|dwelling/i,
    marketing: /marketing|buyer|tenant|demand|audience|campaign|positioning/i,
    investment: /invest|return|yield|roi|irr|npv|cashflow|opportunit/i,
    challenge: /risk|challenge|assumption|evidence|verify|conflict/i,
  };
  return ALL_SYSTEM_IDS.map((system) => ({
    system,
    used: patterns[system]?.test(text) ?? true,
    focus: SYSTEM_FOCUS[system] ?? "Shared TECTUM research evidence",
    findingCount: findings.length,
    conflictCount: 0,
  }));
}

export function enrichTectumResearch(
  result: ResearchResult,
  options: { systemUsage?: TectumSystemUsage[] } = {},
): TectumResearchView {
  const now = new Date(result.generatedAt);
  const findings: TectumFinding[] = result.findings.map((finding, index) => {
    const credibility = credibilityFor(finding);
    const freshness = freshnessFor(finding.publishedAt, now);
    return {
      ...finding,
      credibility,
      freshness,
      citation: `[${index + 1}] ${finding.sourceName} — ${finding.title} (${finding.publishedAt ? `published ${finding.publishedAt.slice(0, 10)}` : "publication date not stated"}; retrieved ${finding.retrievedAt.slice(0, 10)}). ${finding.url}`,
    };
  });

  const conflicts = result.conflicts.map(enrichConflict);
  const fetched = findings.filter((finding) => finding.fetched);
  const fetchedPrimaryDomains = new Set(
    fetched
      .filter((finding) => finding.credibility.tier === "PRIMARY" || finding.credibility.tier === "REGULATOR")
      .map((finding) => finding.domain),
  );
  const authoritative = findings.filter(
    (finding) =>
      finding.authority === "GOVERNMENT" ||
      finding.authority === "LOCAL_AUTHORITY" ||
      finding.authority === "REGULATOR",
  );

  const missingInformation: string[] = [];
  if (!findings.length) {
    missingInformation.push(
      "No approved-source results were returned for this query; the topic remains UNKNOWN until authoritative evidence is retrieved.",
    );
  }
  if (findings.length && !fetched.length) {
    missingInformation.push(
      "Full source pages could not be retrieved; all findings are indicative search-result snippets only.",
    );
  }
  if (findings.length) {
    const undated = findings.filter((finding) => !finding.publishedAt).length;
    if (undated) {
      missingInformation.push(
        `${undated} of ${findings.length} source(s) did not expose a publication date, so currency cannot be confirmed.`,
      );
    }
  }
  if (/compar|sale|rent|market value|valuation/i.test(result.query) && !/comparable|sale|rent|median/i.test(result.query + " " + findings.map((f) => f.title + " " + f.snippet).join(" "))) {
    missingInformation.push(
      "No accessible comparable-sales or rental evidence was found in the approved results; request council or valuer records directly.",
    );
  }
  if (/legal|planning|consent|zoning|council/i.test(result.query) && !authoritative.some((finding) => finding.fetched)) {
    missingInformation.push(
      "No official government, regulator or council page was fully retrieved; verify the current legislation or plan directly.",
    );
  }

  let confidence: TectumResearchView["confidence"] = "LOW";
  if (fetchedPrimaryDomains.size >= 2 && !conflicts.some((conflict) => conflict.severity === "HIGH")) {
    confidence = "HIGH";
  } else if (fetched.some((finding) => finding.credibility.tier !== "OTHER")) {
    confidence = "MEDIUM";
  }

  const confidenceExplanation =
    confidence === "HIGH"
      ? `HIGH: at least two distinct primary or regulator domains were actually retrieved (${Array.from(fetchedPrimaryDomains).join(", ")}) without a high-severity figure conflict.`
      : confidence === "MEDIUM"
        ? `MEDIUM: ${fetched.length} full source page(s) were retrieved, but independent primary-domain corroboration or conflict clearance is incomplete.`
        : `LOW: ${findings.length} approved result(s) were returned with ${fetched.length} full retrieval(s); claims remain indicative or unknown until primary sources are verified.`;

  const summary = !findings.length
    ? `TECTUM searched approved authoritative sources for "${result.query}" in ${result.jurisdiction} and retrieved no usable results. The question remains UNKNOWN.`
    : `TECTUM retrieved ${findings.length} approved source result(s) for "${result.query}" in ${result.jurisdiction}: ${fetched.length} full page(s) were fetched and ${findings.length - fetched.length} snippet-only result(s) were recorded. Automated evidence classification is ${result.evidenceLevel}; ${conflicts.length} potential figure conflict(s) were screened. This summary reports retrieved metadata only and does not assert unverified facts.`;

  const sourceComparison: TectumSourceComparison[] = findings.map((finding) => ({
    sourceName: finding.sourceName,
    domain: finding.domain,
    authority: finding.authority,
    fetched: finding.fetched,
    publishedAt: finding.publishedAt ?? null,
    evidenceLevel: finding.evidenceLevel,
    credibilityScore: finding.credibility.score,
    position: finding.fetched
      ? `Primary page retrieved. Extract: ${finding.snippet.slice(0, 220)}`
      : `Search-result snippet only; page not accessed. Snippet: ${finding.snippet.slice(0, 220)}`,
  }));

  const baseMs = now.getTime();
  const at = (offset: number) => new Date(baseMs + offset).toISOString();
  const progress: TectumProgressStep[] = [
    { stage: "query", label: "Research question scoped", status: "completed", at: at(0), detail: `${result.jurisdiction} · ${result.query}` },
    { stage: "search", label: "Approved-source discovery", status: "completed", at: at(1), detail: `${findings.length} approved result(s) returned via ${result.provider}` },
    { stage: "retrieve", label: "Primary page retrieval", status: fetched.length ? "completed" : "skipped", at: at(2), detail: fetched.length ? `${fetched.length} full page(s) retrieved and ingested` : "No full page could be retrieved; snippets remain indicative" },
    { stage: "verify", label: "Credibility and conflict screening", status: findings.length ? "completed" : "skipped", at: at(3), detail: `${conflicts.length} potential conflict(s); evidence classification ${result.evidenceLevel}` },
    { stage: "analyse", label: "Freshness and missing-information analysis", status: "completed", at: at(4), detail: `${missingInformation.length} missing-information note(s); confidence ${confidence}` },
    { stage: "synthesise", label: "Citations and follow-ups prepared", status: "completed", at: at(5), detail: `${findings.length} citation(s) generated without promoting snippets to VERIFIED` },
  ];

  const followUps = [
    `Verify the current effective date and jurisdiction of the top ${result.jurisdiction} primary source for this query.`,
    `Search for a second independent authoritative source to corroborate or challenge the ${conflicts.length ? "conflicting figures" : "current indicative findings"}.`,
    `Check whether ${result.jurisdiction} council, legislation or regulator records contain property-specific evidence for this question.`,
  ];

  const systemUsage = (options.systemUsage ?? inferSystemUsage(result.query, result.findings)).map((usage) => ({
    ...usage,
    findingCount: findings.length,
    conflictCount: conflicts.length,
  }));

  return {
    product: "TECTUM",
    query: result.query,
    jurisdiction: result.jurisdiction,
    generatedAt: result.generatedAt,
    searchProvider: result.provider,
    approvedOnly: true,
    findings,
    evidenceLevel: result.evidenceLevel,
    conflicts,
    limitations: result.limitations,
    documentsStored: result.documentsStored,
    summary,
    missingInformation,
    confidence,
    confidenceExplanation,
    sourceComparison,
    followUps,
    progress,
    citations: findings.map((finding) => finding.citation),
    systemUsage,
  };
}

export function tectumToResearchSnippets(view: TectumResearchView): ResearchSnippet[] {
  return view.findings.map((finding) => ({
    title: finding.title,
    url: finding.url,
    sourceName: finding.sourceName,
    authority: finding.authority,
    publishedDate: finding.publishedAt,
    snippet: finding.snippet,
    evidenceLevel: finding.evidenceLevel as EvidenceLevel,
    domain: finding.domain,
    fromFixture: false,
  }));
}

export function recordTectumHistory(
  userId: string,
  view: TectumResearchView,
): TectumHistoryEntry {
  const entry: TectumHistoryEntry = {
    id: `tectum-${randomUUID()}`,
    query: view.query,
    jurisdiction: view.jurisdiction,
    at: view.generatedAt,
    provider: "TECTUM",
    searchProvider: view.searchProvider,
    evidenceLevel: view.evidenceLevel,
    findings: view.findings.length,
    fetchedSources: view.findings.filter((finding) => finding.fetched).length,
    conflicts: view.conflicts.length,
    summary: view.summary,
  };
  const current = historyByUser.get(userId) ?? [];
  historyByUser.set(userId, [entry, ...current].slice(0, HISTORY_LIMIT));
  return entry;
}

export function listTectumHistory(userId: string): TectumHistoryEntry[] {
  return [...(historyByUser.get(userId) ?? [])];
}

export interface RunTectumResearchInput {
  query: string;
  jurisdiction?: string;
  userId?: string;
  maxResults?: number;
  knowledge: CortexKnowledgeEngine;
  storage: CortexKnowledgeStorage;
}

export async function runTectumResearch(
  input: RunTectumResearchInput,
): Promise<{ view: TectumResearchView; raw: ResearchResult }> {
  const raw = await runResearch({
    query: input.query,
    jurisdiction: input.jurisdiction,
    maxResults: input.maxResults,
    knowledge: input.knowledge,
    storage: input.storage,
  });
  const view = enrichTectumResearch(raw);
  if (input.userId) recordTectumHistory(input.userId, view);
  return { view, raw };
}

export function tectumSystemFocus(system: string): string {
  return SYSTEM_FOCUS[system] ?? SPECIALIST_AGENTS.find((agent) => agent.id === system)?.description ?? "Shared TECTUM research evidence";
}
