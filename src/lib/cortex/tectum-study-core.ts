/**
 * TECTUM study planning and evidence-merging contracts.
 * Browser-safe pure logic; no model or search provider calls occur here.
 */
import type { EvidenceLevel } from "./core";
import type {
  TectumConflict,
  TectumFinding,
  TectumProgressStep,
  TectumResearchView,
} from "./systems/tectum";

export interface TectumStudyStep {
  id: string;
  query: string;
  purpose: string;
  focus: string;
  status: "pending" | "completed" | "failed";
  result?: TectumResearchView;
  error?: string;
}

export interface TectumStudyView {
  product: "TECTUM";
  mode: "STUDY";
  query: string;
  jurisdiction: string;
  generatedAt: string;
  searchProvider: string;
  approvedOnly: true;
  steps: TectumStudyStep[];
  findings: TectumFinding[];
  conflicts: TectumConflict[];
  evidenceLevel: EvidenceLevel;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  confidenceExplanation: string;
  summary: string;
  citations: string[];
  missingInformation: string[];
  limitations: string[];
  followUps: string[];
  progress: TectumProgressStep[];
}

const STUDY_PLAN_LIMIT = 3;

const EVIDENCE_ORDER: EvidenceLevel[] = [
  "VERIFIED",
  "CORROBORATED",
  "INDICATIVE",
  "ASSUMED",
  "UNKNOWN",
];

function compactQuestion(question: string): string {
  return question.replace(/\s+/g, " ").replace(/[?.\s]+$/g, "").trim().slice(0, 180);
}

/**
 * Builds a bounded multi-angle TECTUM research plan. Each planned query keeps
 * the original question intact and adds a focused evidence lens.
 */
export function planTectumStudy(question: string, jurisdiction = "NZ"): TectumStudyStep[] {
  const base = compactQuestion(question);
  if (!base) return [];
  const lower = base.toLowerCase();
  const jurisdictionLabel = jurisdiction.toUpperCase().trim() || "NZ";
  const steps: Array<{ suffix: string; purpose: string; focus: string }> = [];

  const hasProperty =
    /\b(property|land|house|rental|lease|zoning|dwelling|development|acquisition|portfolio|site)\b/.test(
      lower,
    );
  const hasMoney =
    /\b(tax|gst|accounting|financial|income|cost|price|yield|roi|npv|irr|rent|interest|depreciation)\b/.test(
      lower,
    );
  const hasRisk =
    /\b(legal|law|risk|consent|compliance|regulation|audit|obligation|liability|assumption)\b/.test(
      lower,
    );

  steps.push({
    suffix: "current authoritative guidance",
    purpose: "Find the current primary guidance and dated official publications.",
    focus: hasProperty ? "Property context" : "Authoritative overview",
  });

  if (hasMoney) {
    steps.push({
      suffix: `${jurisdictionLabel} tax and accounting treatment`,
      purpose: "Check jurisdiction-specific tax, reporting and accounting treatment.",
      focus: "Financial and tax evidence",
    });
  }
  if (hasProperty) {
    steps.push({
      suffix: `${jurisdictionLabel} property market and regulatory context`,
      purpose: "Cross-check property market conditions, planning rules and constraints.",
      focus: "Market and regulatory evidence",
    });
  }
  if (hasRisk) {
    steps.push({
      suffix: "legislation, regulator and professional guidance",
      purpose: "Identify legal obligations, regulator guidance and review requirements.",
      focus: "Legal and verification evidence",
    });
  }

  if (steps.length < 2) {
    steps.push({
      suffix: "regulator and official data",
      purpose: "Cross-check the primary guidance against official data or regulator material.",
      focus: "Independent corroboration",
    });
  }
  if (steps.length < 2) {
    steps.push({
      suffix: `jurisdiction ${jurisdictionLabel}`,
      purpose: "Ensure jurisdictional context and effective dates are recorded.",
      focus: "Jurisdiction and date evidence",
    });
  }

  const seen = new Set<string>();
  const unique: typeof steps = [];
  for (const item of steps) {
    const query = `${base} ${item.suffix}`.replace(/\s+/g, " ").trim();
    const key = query.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  return unique.slice(0, STUDY_PLAN_LIMIT).map((item, index) => ({
    id: `tectum-step-${index + 1}`,
    query: `${base} ${item.suffix}`.replace(/\s+/g, " ").trim(),
    purpose: item.purpose,
    focus: item.focus,
    status: "pending",
  }));
}

export function strongestEvidenceLevel(levels: EvidenceLevel[]): EvidenceLevel {
  if (!levels.length) return "UNKNOWN";
  return levels
    .filter((level) => EVIDENCE_ORDER.includes(level))
    .sort((a, b) => EVIDENCE_ORDER.indexOf(a) - EVIDENCE_ORDER.indexOf(b))[0] ?? "UNKNOWN";
}

function authorityRank(authority: string): number {
  const value = authority.toLowerCase();
  if (value.includes("primary") && value.includes("legislation")) return 0;
  if (value.includes("primary")) return 1;
  if (value.includes("regulator")) return 2;
  if (value.includes("professional")) return 3;
  if (value.includes("data")) return 4;
  return 5;
}

function dedupeFindings(findings: TectumFinding[]): TectumFinding[] {
  const byUrl = new Map<string, TectumFinding>();
  for (const finding of findings) {
    if (!finding.url) continue;
    const key = finding.url.replace(/\/+$/, "").toLowerCase();
    const existing = byUrl.get(key);
    if (!existing) {
      byUrl.set(key, finding);
      continue;
    }
    if (
      finding.fetched && !existing.fetched ||
      (finding.fetched === existing.fetched &&
        finding.credibility.score > existing.credibility.score)
    ) {
      byUrl.set(key, finding);
    }
  }
  return Array.from(byUrl.values()).sort((a, b) => {
    if (a.fetched !== b.fetched) return a.fetched ? -1 : 1;
    return (
      authorityRank(a.authority) - authorityRank(b.authority) ||
      b.credibility.score - a.credibility.score
    );
  });
}

function dedupeConflicts(conflicts: TectumConflict[]): TectumConflict[] {
  const seen = new Set<string>();
  const output: TectumConflict[] = [];
  for (const conflict of conflicts) {
    const key = `${conflict.topic.toLowerCase()}|${conflict.values
      .map((value) => value.toLowerCase())
      .sort()
      .join("|")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(conflict);
  }
  return output;
}

function uniqueList(items: string[], limit = 10): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const item of items) {
    const cleaned = item.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(cleaned);
    if (output.length >= limit) break;
  }
  return output;
}

function reindexCitations(findings: TectumFinding[]): TectumFinding[] {
  return findings.map((finding, index) => ({
    ...finding,
    citation: `[${index + 1}]`,
  }));
}

export function mergeTectumStudy(
  steps: TectumStudyStep[],
  jurisdiction: string,
): TectumStudyView {
  const completed = steps.filter((step) => step.result);
  const rawFindings = completed.flatMap((step) => step.result?.findings ?? []);
  const findings = reindexCitations(dedupeFindings(rawFindings));
  const conflicts = dedupeConflicts(completed.flatMap((step) => step.result?.conflicts ?? []));
  const missingInformation = uniqueList(
    completed.flatMap((step) => step.result?.missingInformation ?? []),
  );
  const followUps = uniqueList(
    completed.flatMap((step) => step.result?.followUps ?? []),
    5,
  );
  const limitations = uniqueList(
    completed.flatMap((step) => step.result?.limitations ?? []),
  );
  const primaryDomains = new Set(
    findings
      .filter((finding) => finding.fetched && finding.credibility.tier === "PRIMARY")
      .map((finding) => finding.domain),
  );
  const fetchedCount = findings.filter((finding) => finding.fetched).length;
  const evidenceLevel: EvidenceLevel = completed.length
    ? primaryDomains.size >= 2
      ? "CORROBORATED"
      : fetchedCount > 0
        ? "INDICATIVE"
        : strongestEvidenceLevel(
            findings.map((finding) => finding.evidenceLevel),
          )
    : "UNKNOWN";

  const confidence: "LOW" | "MEDIUM" | "HIGH" =
    failedSteps(steps).length > 0
      ? findings.length
        ? "LOW"
        : "LOW"
      : primaryDomains.size >= 2 && conflicts.length === 0
        ? "HIGH"
        : findings.length >= 2
          ? "MEDIUM"
          : "LOW";

  const summary = findings.length
    ? `TECTUM completed ${completed.length} of ${steps.length} planned research legs and identified ${findings.length} distinct approved sources (${fetchedCount} full-page retrieved). Evidence is classified ${evidenceLevel.toLowerCase()}${
        conflicts.length ? ` with ${conflicts.length} conflict${conflicts.length === 1 ? "" : "s"} flagged for review` : ""
      }.`
    : "TECTUM did not return evidence from approved sources for this study.";

  const progress = completed.flatMap((step) => step.result?.progress ?? []);
  for (const step of steps) {
    progress.push({
      stage: step.status === "failed" ? "search" : "synthesise",
      label: `Study leg: ${step.focus}`,
      status: step.status === "failed" ? "failed" : "completed",
      at: new Date().toISOString(),
      detail: step.status === "failed" ? (step.error ?? "Research leg failed.") : step.purpose,
    });
  }

  return {
    product: "TECTUM",
    mode: "STUDY",
    query: steps[0]?.query ?? "",
    jurisdiction,
    generatedAt: new Date().toISOString(),
    searchProvider: completed[0]?.result?.searchProvider ?? "Tavily live search",
    approvedOnly: true,
    steps,
    findings,
    conflicts,
    evidenceLevel,
    confidence,
    confidenceExplanation:
      conflicts.length > 0
        ? "Approved sources disagree in at least one area; review the recorded conflicts before relying on the conclusion."
        : primaryDomains.size >= 2
          ? "At least two distinct primary-authority domains returned fetched evidence with no recorded conflict."
          : fetchedCount > 0
            ? "Evidence was retrieved, but not enough independent primary authorities were fetched to treat the findings as corroborated."
            : "Only search-level metadata or no approved evidence was available; treat conclusions as indicative.",
    summary,
    citations: findings.map(
      (finding) => `${finding.citation} ${finding.sourceName} — ${finding.title} (${finding.url})`,
    ),
    missingInformation,
    limitations,
    followUps,
    progress,
  };
}

export function failedSteps(steps: TectumStudyStep[]): TectumStudyStep[] {
  return steps.filter((step) => step.status === "failed");
}
