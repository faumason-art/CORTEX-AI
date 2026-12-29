import "server-only";
import { randomUUID } from "node:crypto";
import type { EvidenceLevel } from "../core";
import type {
  DomainFinding,
  EvidenceRecord,
  InvestigationInput,
  InvestigationReport,
  InvestigationTask,
  PropertyFacts,
  ResearchSnippet,
} from "../systems/types";
import { INVESTIGATION_DISCLAIMER } from "../systems/types";
import { assumedInputEvidence, makeEvidence } from "../systems/evidence";
import { analysePropertyIncome, feasibilityFromFacts } from "../systems/finance";
import { buildMarketFinding } from "../systems/market";
import { buildLegalFinding } from "../systems/legal";
import { buildDevelopmentFinding } from "../systems/development";
import { buildMarketingFinding } from "../systems/marketing";
import { buildInvestmentFinding, validateInvestigationInput } from "../systems/investment";
import { buildChallengeFinding } from "../systems/challenge";
import {
  documentSupportForSystem,
  normaliseInvestigationDocuments,
} from "../systems/documents";
import { SPECIALIST_AGENTS, ALL_SYSTEM_IDS } from "../systems/agents";
import type { SystemId } from "@/lib/systems";
import type { TectumResearchView } from "../systems/tectum";

export interface InvestigationRequestInput extends InvestigationInput {
  userId?: string;
  research?: ResearchSnippet[];
  fixtureResearch?: ResearchSnippet[];
  researchFailureReason?: string;
  researchLimitations?: string[];
  tectum?: TectumResearchView;
  liveNarratives?: Partial<Record<SystemId, string>>;
  liveModel?: InvestigationReport["liveModel"];
}

function buildFinancialFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  research: ResearchSnippet[];
}): DomainFinding {
  const { facts, jurisdiction, currency, research, objective } = input;
  const evidence: EvidenceRecord[] = [];
  const calculations = analysePropertyIncome(facts, currency);
  const unknown: string[] = [];
  const insights: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const recommendations: string[] = [];
  if (typeof facts.annualRent !== "number" && typeof facts.weeklyRent !== "number") {
    unknown.push("Annual or weekly rent was not supplied; gross yield and rental income cannot be calculated.");
  }
  if (typeof facts.askingPrice !== "number") {
    unknown.push("Acquisition price was not supplied; yield and return on acquisition cannot be calculated.");
  }
  if (typeof facts.annualOperatingExpenses !== "number") {
    unknown.push("Annual operating expenses were not supplied; net operating income is incomplete.");
  }
  const feasibility = feasibilityFromFacts(facts);
  if (feasibility) {
    insights.push(`Development feasibility modelled: profit ${currency}${Math.round(feasibility.profit).toLocaleString()} on GDV, margin ${feasibility.marginOnGdvPct}%, return on cost ${feasibility.returnOnCostPct}%.`);
    if (feasibility.marginOnGdvPct < 15) {
      risks.push({ title: "Thin feasibility margin", severity: feasibility.marginOnGdvPct < 8 ? "HIGH" : "MEDIUM", explanation: `Feasibility margin is ${feasibility.marginOnGdvPct}% of GDV across the supplied development programme.`, mitigation: "Stress test build cost, finance and sales assumptions before committing." });
    }
  } else {
    unknown.push("Development feasibility requires acquisition price, GDV, build cost per m² and floor area or dwelling count.");
  }
  if (typeof facts.interestRatePct === "number") {
    insights.push(`Financing assumption recorded at ${facts.interestRatePct}% per annum; interest over the modelled term has not been verified against a lender quote.`);
  } else {
    unknown.push("Financing interest rate was not supplied; debt servicing and interest costs are unknown.");
  }
  for (const item of calculations) {
    evidence.push(makeEvidence({
      system: "financial",
      claim: `${item.title} computed deterministically from supplied inputs: ${JSON.stringify(item.outputs)}`,
      level: item.evidenceLevel as EvidenceLevel,
      jurisdiction,
      explanation: item.formula,
      confidence: "HIGH",
      limitations: ["Calculation validity depends on user-supplied inputs; CORTEX has not independently verified them."],
    }));
  }
  if (facts.annualRent || facts.weeklyRent) evidence.push(assumedInputEvidence("financial", "Rent supplied by user", jurisdiction, "Rent is a user-supplied assumption and not a signed tenancy."));
  if (facts.interestRatePct !== undefined) evidence.push(assumedInputEvidence("financial", `Interest rate ${facts.interestRatePct}%`, jurisdiction, "Rate is user-supplied and not a lender quote."));
  if (facts.annualOperatingExpenses !== undefined || facts.annualRent || facts.weeklyRent) evidence.push(assumedInputEvidence("financial", "Operating expenses and financial assumptions supplied by user", jurisdiction, "No independently verified accounts were provided."));
  if (research.length) evidence.push(makeEvidence({ system: "financial", claim: `Research context reviewed: ${research.map((r) => r.title).join("; ")}`, level: "INDICATIVE", jurisdiction, explanation: "Approved-source research snippets were supplied for context.", confidence: "MEDIUM", limitations: ["Research does not replace verified financial statements."] }));
  recommendations.push("Verify rent, operating expenses, interest rates and acquisition costs against primary documents.");
  return { system: "financial", agentName: "Financial Intelligence", objective, status: unknown.length && !calculations.length ? "limited" : calculations.length ? "completed" : "limited", summary: calculations.length ? `Produced ${calculations.length} deterministic financial calculation(s) with ${unknown.length} missing input(s).` : "Financial modelling is limited without price, rent and cost inputs.", insights, risks, unknowns: unknown, evidence, calculations, recommendations, dataSources: ["User-supplied property inputs", ...research.map((r) => `${r.sourceName} (${r.url})`)], handoffs: [{ to: "investment", question: "Use the financial outputs and unknowns when comparing investment scenarios." }, { to: "challenge", question: "Stress-test yield, cash flow and financing assumptions." }], confidence: calculations.length ? "MEDIUM" : "LOW", limitations: ["Deterministic model using user inputs; no verified financial statements were supplied.", "Not financial or tax advice."], generatedAt: new Date().toISOString() };
}

function depsFor(system: SystemId): SystemId[] {
  return SPECIALIST_AGENTS.find((a) => a.id === system)?.dependsOn ?? [];
}

export function orchestrateInvestigation(rawInput: InvestigationRequestInput): InvestigationReport {
  const validation = validateInvestigationInput(rawInput);
  if (validation.errors.length) throw new Error(validation.errors.join(" "));
  const validated = validation.input;
  const rawValidation = rawInput as InvestigationRequestInput;
  const requested = validated.selectedSystems?.length ? validated.selectedSystems : [...ALL_SYSTEM_IDS];
  const expanded = new Set<SystemId>(requested);
  for (const id of requested) for (const dep of depsFor(id)) expanded.add(dep);
  const order: SystemId[] = ["market", "financial", "legal", "development", "marketing", "investment", "challenge"];
  const systemsRequested = order.filter((id) => expanded.has(id));
  const facts: PropertyFacts = validated.facts ?? {};
  const jurisdiction = validated.jurisdiction ?? "NZ";
  const currency = validated.currency ?? (jurisdiction === "NZ" ? "NZD" : "USD");
  const research = [...(rawValidation.research ?? []), ...(validated.fixtureResearch ?? [])];
  const documents = normaliseInvestigationDocuments(rawValidation.documents);
  const createdAt = new Date().toISOString();
  const tasks: InvestigationTask[] = systemsRequested.map((system) => ({ id: `task-${randomUUID().slice(0, 8)}`, system, title: SPECIALIST_AGENTS.find((a) => a.id === system)?.name ?? system, status: "queued", dependsOn: depsFor(system) }));
  const findings: DomainFinding[] = [];
  const run = (system: SystemId): DomainFinding => {
    const agent = SPECIALIST_AGENTS.find((item) => item.id === system);
    if (!agent) throw new Error(`Unknown intelligence system: ${system}`);
    try {
      switch (system) {
        case "market": return buildMarketFinding({ objective: validated.question, facts, jurisdiction, currency, research });
        case "financial": return buildFinancialFinding({ objective: validated.question, facts, jurisdiction, currency, research });
        case "legal": return buildLegalFinding({ objective: validated.question, facts, jurisdiction, research });
        case "development": return buildDevelopmentFinding({ objective: validated.question, facts, jurisdiction, currency, research });
        case "marketing": return buildMarketingFinding({ objective: validated.question, facts, jurisdiction, currency, research });
        case "investment": return buildInvestmentFinding({ objective: validated.question, facts, jurisdiction, currency, priorFindings: findings, selectedSystems: systemsRequested });
        case "challenge": {
          return buildChallengeFinding({ objective: validated.question, facts, jurisdiction, currency, findings, disagreements: [] });
        }
      }
    } catch (error) {
      return { system, agentName: agent.name, objective: validated.question, status: "failed", summary: `Specialist execution failed: ${error instanceof Error ? error.message : "Unknown error"}`, insights: [], risks: [], unknowns: ["System execution failed; no conclusion can be drawn."], evidence: [], calculations: [], recommendations: ["Retry the investigation or inspect the specialist module."], dataSources: [], handoffs: [], confidence: "LOW", limitations: ["Failed specialist output is excluded from conclusions."], generatedAt: new Date().toISOString() };
    }
  };
  for (const task of tasks) {
    task.status = "running"; task.startedAt = new Date().toISOString();
    let finding = run(task.system);
    if (documents.length && finding.status !== "failed") {
      const support = documentSupportForSystem(task.system, documents, jurisdiction);
      finding = {
        ...finding,
        status: finding.status === "completed" && !support.hasReadableContent ? "limited" : finding.status,
        evidence: [...finding.evidence, ...support.evidence],
        insights: [...finding.insights, ...support.insights],
        unknowns: Array.from(new Set([...finding.unknowns, ...support.unknowns])),
        risks: [...finding.risks, ...support.risks],
        limitations: Array.from(new Set([...finding.limitations, ...support.limitations])),
        dataSources: Array.from(new Set([...finding.dataSources, ...support.dataSources])),
        confidence: support.hasReadableContent ? finding.confidence : "LOW",
      };
    }
    findings.push(finding);
    task.status = finding.status === "failed" ? "failed" : "completed";
    task.completedAt = new Date().toISOString(); task.error = finding.status === "failed" ? finding.summary : undefined;
  }
  if (rawValidation.liveNarratives) {
    for (let index = 0; index < findings.length; index += 1) {
      const narrative = rawValidation.liveNarratives[findings[index].system];
      if (narrative && findings[index].status !== "failed") {
        findings[index] = {
          ...findings[index],
          providerNarrative: narrative,
          providerNarrativeError: undefined,
          liveModel: true,
        };
      }
    }
  }
  const evidence = findings.flatMap((f) => f.evidence);
  const calculations = findings.flatMap((f) => f.calculations);
  const disagreements: InvestigationReport["disagreements"] = [];
  const challengeFinding = findings.find((f) => f.system === "challenge");
  
  const missingInformation = Array.from(new Set(findings.flatMap((f) => f.unknowns)));
  const handoffs = findings.flatMap((f) => f.handoffs.map((h) => ({ from: f.system, to: h.to, question: h.question })));
  const unavailableServices: InvestigationReport["unavailableServices"] = [];
  const modelConfigured = Boolean((process.env.OPENBASE_API_KEY ?? "").trim() || (process.env.OPENAI_API_KEY ?? "").trim() || (process.env.CORTEX_MODEL_API_KEY ?? "").trim());
  if (!modelConfigured) {
    unavailableServices.push({ service: "Model provider", requiredEnv: ["OPENBASE_API_KEY"], reason: "No live model narrative provider is configured; deterministic specialist logic ran without fabricating AI output." });
  } else if (rawValidation.liveModel && !rawValidation.liveModel.connected) {
    unavailableServices.push({ service: "Model provider", requiredEnv: ["OPENBASE_API_KEY"], reason: rawValidation.liveModel.error ?? "The live model specialist narrative could not be completed; deterministic specialist findings were preserved." });
  }
  if (!(process.env.TAVILY_API_KEY ?? "").trim()) {
    unavailableServices.push({ service: "TECTUM research", requiredEnv: ["TAVILY_API_KEY"], reason: "No live approved-source research back-end is configured for TECTUM; research-based claims are marked as unknowns." });
  } else if (rawValidation.researchFailureReason) {
    unavailableServices.push({ service: "TECTUM research", requiredEnv: ["TAVILY_API_KEY"], reason: rawValidation.researchFailureReason });
  }
  const hasLiveResearch = research.some((snippet) => !snippet.fromFixture);
  const failed = findings.filter((f) => f.status === "failed").length;
  const status = failed === findings.length ? "failed" : failed > 0 || missingInformation.length > 0 ? "partial" : "completed";
  const report = [
    `# CORTEX Investigation — ${validated.question}`,
    `Jurisdiction: ${jurisdiction} · Currency: ${currency}`,
    "",
    `**Status:** ${status.toUpperCase()} · **Systems:** ${findings.length} · **Calculations:** ${calculations.length} · **Evidence records:** ${evidence.length}`,
    "",
    ...findings.map((finding) => [
      `## ${finding.agentName} — ${finding.status}`,
      finding.summary,
      ...(finding.providerNarrative ? [`**Live specialist reasoning (model-generated from supplied evidence):** ${finding.providerNarrative}`] : []),
      ...finding.insights.slice(0, 4).map((i) => `- ${i}`),
      ...(finding.calculations.length ? [`Calculations: ${finding.calculations.map((c) => c.title).join("; ")}`] : []),
      ...(finding.unknowns.length ? [`Unknowns: ${finding.unknowns.slice(0, 3).map((u) => String(u)).join("; ")}`] : []),
      "",
    ].join("\n")),
    `## Missing information\n${missingInformation.length ? missingInformation.map((item) => `- ${item}`).join("\n") : "None recorded."}`,
    "",
    ...(rawValidation.tectum
      ? [
          `## TECTUM Live Research — ${rawValidation.tectum.evidenceLevel} · confidence ${rawValidation.tectum.confidence}`,
          rawValidation.tectum.summary,
          ...rawValidation.tectum.citations.slice(0, 12).map((citation) => `- ${citation}`),
          ...(rawValidation.tectum.conflicts.length
            ? [
                "Conflicting evidence:",
                ...rawValidation.tectum.conflicts.map(
                  (conflict) =>
                    `- ${conflict.severity} · ${conflict.topic}: ${conflict.values.map((value) => `${value.source}: ${value.value}`).join(" vs ")}. ${conflict.resolution}`,
                ),
              ]
            : []),
          "",
        ]
      : []),
    ...(challengeFinding ? [`## Challenge Intelligence\n${challengeFinding.insights.map((item) => `- ${item}`).join("\n")}`] : []),
    "",
    `_${INVESTIGATION_DISCLAIMER}_`,
  ].filter(Boolean).join("\n");
  const partialReport: InvestigationReport = {
    id: `inv-${randomUUID()}`,
    userId: rawValidation.userId ?? "local",
    question: validated.question,
    jurisdiction,
    currency,
    status,
    createdAt,
    completedAt: new Date().toISOString(),
    systemsRequested,
    tasks,
    findings,
    evidence,
    calculations,
    disagreements,
    challenge: findings.find((finding) => finding.system === "challenge")?.challengeReport,
    report,
    missingInformation,
    handoffs,
    limitationNotes: Array.from(new Set([
      ...findings.flatMap((f) => f.limitations),
      ...(rawValidation.researchLimitations ?? []),
    ])),
    unavailableServices,
    researchProvider: rawValidation.tectum ? "TECTUM approved sources" : hasLiveResearch ? "approved sources" : research.length ? "fixture" : "none",
    tectum: rawValidation.tectum,
    systemResearch: rawValidation.tectum?.systemUsage,
    liveModel: rawValidation.liveModel,
    fixtureResearch: Boolean(validated.fixtureResearch?.length || validated.testFixture || (research.length > 0 && !hasLiveResearch)),
    audit: [{ at: createdAt, actor: "CORTEX Orchestrator", action: "Investigation started", detail: `Systems: ${systemsRequested.join(", ")}` }, { at: new Date().toISOString(), actor: "CORTEX Orchestrator", action: "Investigation completed", detail: `Status ${status}; ${findings.length} findings` }],
    engine: { modelProvider: modelConfigured, researchProvider: Boolean((process.env.TAVILY_API_KEY ?? "").trim()), persistence: rawValidation.userId ? "server runtime" : "local session" },
    disclaimer: INVESTIGATION_DISCLAIMER,
  };
  return partialReport;
}
