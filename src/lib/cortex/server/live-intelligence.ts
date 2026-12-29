import "server-only";
import type { DomainFinding, InvestigationReport, PropertyFacts } from "../systems/types";
import { SPECIALIST_AGENTS } from "../systems/agents";
import type { TectumResearchView } from "../systems/tectum";
import type { SystemId } from "@/lib/systems";
import { createCortexProvider, modelFailure, readModelEnv } from "./provider";
import { CortexRuntimeError } from "./errors";

/**
 * Live specialist reasoning for the seven CORTEX intelligence systems.
 *
 * One structured model call receives the deterministic calculations, evidence
 * records and TECTUM research metadata, and returns a short specialist
 * narrative for each requested system. The deterministic findings remain the
 * source of numbers and evidence levels; model text is clearly attached as a
 * live narrative and never replaces calculations or fabricates citations.
 */

export interface LiveSpecialistResult {
  narratives: Partial<Record<SystemId, string>>;
  model: string | null;
  error?: string;
}

function extractJson(content: string): unknown {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function compactFindings(findings: DomainFinding[]) {
  return findings.map((finding) => ({
    system: finding.system,
    agentName: finding.agentName,
    status: finding.status,
    confidence: finding.confidence,
    summary: finding.summary,
    insights: finding.insights.slice(0, 4),
    risks: finding.risks.slice(0, 3).map((risk) => `${risk.title}: ${risk.explanation}`),
    unknowns: finding.unknowns.slice(0, 4),
    calculations: finding.calculations.slice(0, 4).map((calc) => ({
      title: calc.title,
      outputs: calc.outputs,
      evidenceLevel: calc.evidenceLevel,
    })),
    dataSources: finding.dataSources.slice(0, 4),
  }));
}

export async function generateLiveSpecialistNarratives(input: {
  question: string;
  jurisdiction: string;
  currency: string;
  facts: PropertyFacts;
  findings: DomainFinding[];
  tectum?: TectumResearchView;
}): Promise<LiveSpecialistResult> {
  let modelName: string | null = null;
  try {
    const env = readModelEnv();
    if (!env.configured) {
      return {
        narratives: {},
        model: null,
        error: "Model provider is not configured; deterministic specialist findings were preserved without a live narrative.",
      };
    }
    modelName = env.model ?? null;
    const provider = createCortexProvider();
    const systems = input.findings.map((finding) => finding.system);
    const instructions = SPECIALIST_AGENTS.filter((agent) => systems.includes(agent.id))
      .map((agent) => `${agent.id} (${agent.name}): ${agent.systemInstruction}`)
      .join("\n");

    const payload = {
      question: input.question,
      jurisdiction: input.jurisdiction,
      currency: input.currency,
      suppliedFacts: input.facts,
      deterministicFindings: compactFindings(input.findings),
      tectum: input.tectum
        ? {
            evidenceLevel: input.tectum.evidenceLevel,
            confidence: input.tectum.confidence,
            findings: input.tectum.findings.slice(0, 8).map((finding) => ({
              title: finding.title,
              sourceName: finding.sourceName,
              authority: finding.authority,
              url: finding.url,
              publishedAt: finding.publishedAt ?? null,
              fetched: finding.fetched,
              evidenceLevel: finding.evidenceLevel,
              snippet: finding.snippet.slice(0, 400),
            })),
            conflicts: input.tectum.conflicts.map((conflict) => ({
              topic: conflict.topic,
              values: conflict.values,
              severity: conflict.severity,
            })),
            missingInformation: input.tectum.missingInformation,
          }
        : null,
    };

    const result = await provider.complete({
      model: modelName ?? "",
      temperature: 0.2,
      maxTokens: 1800,
      messages: [
        {
          role: "system",
          content: `You are CORTEX Prime coordinating seven specialist property intelligence systems.

Specialist perspectives:
${instructions}

Use ONLY the supplied facts, deterministic findings and TECTUM research metadata.
Do not invent figures, sources, URLs, dates, calculations, legal conclusions or approval claims.
Do not change any evidence level. If evidence is missing, say so.
Return STRICT JSON only with this shape:
{
  "narratives": {
    "market": "2-3 sentence specialist interpretation grounded in the supplied findings",
    "financial": "...",
    "legal": "...",
    "development": "...",
    "marketing": "...",
    "investment": "...",
    "challenge": "..."
  }
}
Include only requested systems: ${systems.join(", ")}. Each narrative must reference the deterministic evidence/unknowns and never claim the model accessed a webpage.`,
        },
        {
          role: "user",
          content: JSON.stringify(payload),
        },
      ],
    });

    const parsed = extractJson(result.content);
    if (!parsed || typeof parsed !== "object" || !("narratives" in parsed)) {
      return {
        narratives: {},
        model: modelName,
        error: "The live model returned an unstructured response; it was discarded rather than attached as specialist evidence.",
      };
    }
    const rawNarratives = (parsed as { narratives?: unknown }).narratives;
    if (!rawNarratives || typeof rawNarratives !== "object" || Array.isArray(rawNarratives)) {
      return {
        narratives: {},
        model: modelName,
        error: "The live model response did not contain specialist narratives; deterministic findings were preserved.",
      };
    }
    const narratives: Partial<Record<SystemId, string>> = {};
    for (const system of systems) {
      const value = (rawNarratives as Record<string, unknown>)[system];
      if (typeof value === "string" && value.trim()) {
        narratives[system] = value.trim().slice(0, 1200);
      }
    }
    if (!Object.keys(narratives).length) {
      return {
        narratives: {},
        model: modelName,
        error: "The live model returned no usable specialist narrative text.",
      };
    }
    return { narratives, model: modelName };
  } catch (error) {
    const failure =
      error instanceof CortexRuntimeError
        ? { message: error.message }
        : modelFailure(error);
    return {
      narratives: {},
      model: modelName,
      error: `${failure.message} Deterministic specialist findings were preserved.`,
    };
  }
}
