/**
 * TECTUM hypothesis and prediction logic.
 * Earlier versions are always retained; corrections produce new versions.
 */
import type { EvidenceLevel } from "../cortex/core";
import type {
  Contradiction,
  Hypothesis,
  HypothesisEvaluation,
  HypothesisVersion,
} from "./types";
import { evidenceWeight } from "./evidence";

export interface EvaluationEvidenceLookup {
  level?: EvidenceLevel;
  superseded?: boolean;
}

export function evaluateHypothesis(
  hypothesis: Hypothesis,
  version: HypothesisVersion,
  evidenceLookup: Map<string, EvaluationEvidenceLookup>,
  contradictions: Contradiction[] = [],
): HypothesisEvaluation {
  const supportingIds = Array.from(new Set(version.supportingEvidenceIds));
  const contradictingIds = Array.from(new Set(version.contradictingEvidenceIds));
  const referenced = new Set([...supportingIds, ...contradictingIds]);
  const missingIds: string[] = [];
  let supportingWeight = 0;
  let contradictingWeight = 0;

  for (const id of supportingIds) {
    const entry = evidenceLookup.get(id);
    if (!entry) {
      missingIds.push(id);
      continue;
    }
    if (entry.superseded) continue;
    supportingWeight += evidenceWeight(entry.level ?? "UNKNOWN");
  }
  for (const id of contradictingIds) {
    const entry = evidenceLookup.get(id);
    if (!entry) {
      missingIds.push(id);
      continue;
    }
    if (entry.superseded) continue;
    contradictingWeight += evidenceWeight(entry.level ?? "UNKNOWN");
  }

  const relevantContradictions = contradictions.filter(
    (contradiction) =>
      contradiction.status === "OPEN" &&
      contradiction.evidenceIds.some((id) => referenced.has(id)),
  );
  const conflictPenalty = relevantContradictions.length * 0.15;
  const numerator = Math.max(0, supportingWeight - 0.75 * contradictionWeightWithPenalty(contradictingWeight, conflictPenalty));
  const denominator = 1 + supportingWeight + 0.75 * contradictionWeightWithPenalty(contradictingWeight, conflictPenalty) + missingIds.length * 0.25;
  const strength = Math.max(0, Math.min(1, numerator / denominator));
  const label = strength >= 0.65 ? "STRONG" : strength >= 0.4 ? "MODERATE" : strength >= 0.15 ? "TENTATIVE" : "UNSUPPORTED";
  const parts = [
    `supportWeight=${supportingWeight.toFixed(2)} from ${supportingIds.length} supporting reference(s)`,
    `contradictionWeight=${contradictingWeight.toFixed(2)} from ${contradictingIds.length} contradicting reference(s)`,
    `openContradictions=${relevantContradictions.length}`,
  ];
  if (missingIds.length) parts.push(`${missingIds.length} referenced evidence item(s) not found or unresolved`);
  parts.push(`strength=(support−0.75×contradiction)÷(1+support+0.75×contradiction+missing penalty)=${strength.toFixed(2)}`);
  return {
    hypothesisId: hypothesis.id,
    version: version.version,
    strength: Math.round(strength * 100) / 100,
    label,
    supportingWeight: Math.round(supportingWeight * 100) / 100,
    contradictingWeight: Math.round(contradictingWeight * 100) / 100,
    openContradictions: relevantContradictions.length,
    explanation: parts.join("; "),
  };
}

function contradictionWeightWithPenalty(weight: number, penalty: number): number {
  return weight + penalty;
}

export function predictionAccuracy(hypotheses: Hypothesis[]): number | null {
  let confirmed = 0;
  let refuted = 0;
  for (const hypothesis of hypotheses) {
    for (const version of hypothesis.versions) {
      for (const prediction of version.predictions) {
        if (prediction.status === "CONFIRMED") confirmed += 1;
        if (prediction.status === "REFUTED") refuted += 1;
      }
    }
  }
  const total = confirmed + refuted;
  if (total === 0) return null;
  return Math.round((confirmed / total) * 1000) / 10;
}

export function nextVersion(
  hypothesis: Hypothesis,
  changes: Partial<Omit<HypothesisVersion, "version" | "createdAt" | "createdBy">> & { changeReason: string; createdBy: string },
): HypothesisVersion {
  const current = hypothesis.versions[hypothesis.versions.length - 1];
  const nextVersionNumber = hypothesis.currentVersion + 1;
  return {
    version: nextVersionNumber,
    proposition: changes.proposition?.trim() || current.proposition,
    assumptions: changes.assumptions ?? current.assumptions,
    supportingEvidenceIds: changes.supportingEvidenceIds ?? current.supportingEvidenceIds,
    contradictingEvidenceIds: changes.contradictingEvidenceIds ?? current.contradictingEvidenceIds,
    predictions: changes.predictions ?? current.predictions,
    nextTests: changes.nextTests ?? current.nextTests,
    rationale: changes.rationale ?? current.rationale,
    changeReason: changes.changeReason,
    createdBy: changes.createdBy,
    createdAt: new Date().toISOString(),
  };
}

export function buildSuggestedTests(input: {
  proposition: string;
  evidenceIds: string[];
  propertyMissingAttributes?: string[];
  predictions: HypothesisVersion["predictions"];
}): string[] {
  const tests: string[] = [];
  for (const missing of input.propertyMissingAttributes ?? []) {
    tests.push(`Retrieve primary evidence for missing attribute "${missing}" before relying on this hypothesis.`);
  }
  if (!input.evidenceIds.length) {
    tests.push("Attach at least one identified evidence item or treat the proposition as an assumption only.");
  }
  for (const prediction of input.predictions) {
    if (prediction.status === "UNTESTED") {
      tests.push(`Test prediction: ${prediction.statement}`);
    }
  }
  if (!input.proposition.trim()) {
    tests.push("State a falsifiable proposition and the conditions under which it would be rejected.");
  }
  if (!tests.length) {
    tests.push("Seek independent contradictory evidence and re-evaluate the strength score.");
  }
  return tests.slice(0, 6);
}
