import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { EvidenceLevel } from "../../cortex/core";
import {
  createResearchAdapter,
  ensureApprovedSources,
  isResearchConfigured,
  researchMissingEnv,
  runResearch,
} from "../../cortex/server/research";
import {
  CortexKnowledgeEngine,
  InMemoryKnowledgeStorage,
} from "../../cortex/intelligence";
import type {
  Contradiction,
  IngestionJob,
  RawObservation,
  ResearchEvidenceItem,
  SourceClass,
  SourceRecord,
  TectumJurisdiction,
  TectumState,
} from "../types";
import { ProviderBlockedError } from "./errors";
import { clearJobInput, mutateTectumState, nowIso, recordAudit } from "./store";

function sourceClassFor(authority: string): SourceClass {
  if (["GOVERNMENT", "LOCAL_AUTHORITY", "REGULATOR"].includes(authority)) {
    return "PRIMARY_OFFICIAL";
  }
  if (authority === "PROFESSIONAL_BODY") return "AUTHORITATIVE_DOCUMENT";
  return "REPUTABLE_SECONDARY";
}

function setStage(
  job: IngestionJob,
  name: string,
  status: "RUNNING" | "COMPLETED" | "FAILED" | "BLOCKED",
  processed: number,
  total?: number,
  note?: string,
): void {
  let stage = job.stages.find((candidate) => candidate.name === name);
  if (!stage) {
    stage = { name, status: "PENDING", processed: 0 };
    job.stages.push(stage);
  }
  stage.status = status;
  stage.processed = processed;
  stage.total = total;
  stage.note = note;
}

/**
 * Executes an approved-source research job using the existing CORTEX research
 * stack. Retrieval is intentionally constrained to approved authoritative
 * domains by runResearch; this module records provenance and provenance-linked
 * evidence rather than presenting snippets as verified property facts.
 */
export async function runApprovedResearchJob(
  userId: string,
  jobId: string,
  initialJob: IngestionJob,
): Promise<void> {
  if (!isResearchConfigured()) {
    throw new ProviderBlockedError(
      `Live research is not configured. Add ${researchMissingEnv().join(", ")} in Settings → Environment variables.`,
      "RESEARCH_NOT_CONFIGURED",
      researchMissingEnv(),
    );
  }

  const query = initialJob.input?.query?.trim();
  if (!query) throw new Error("Research query is unavailable for this job.");
  const jurisdiction: TectumJurisdiction = initialJob.jurisdiction ?? "NZ";

  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job || job.status !== "RUNNING") return;
    setStage(job, "Retrieve approved sources", "RUNNING", 0, 1);
    job.checkpoint.stage = "Retrieve approved sources";
    job.progress = 12;
  });

  // The approved-source runner stores full retrieved pages in CORTEX
  // knowledge storage; TECTUM records the durable source, observation and
  // evidence provenance below without duplicating page bodies.
  const storage = new InMemoryKnowledgeStorage();
  await ensureApprovedSources(storage);
  const knowledge = new CortexKnowledgeEngine(storage, createResearchAdapter());
  const result = await runResearch({ query, jurisdiction, maxResults: 6, knowledge, storage });

  await mutateTectumState(userId, (state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job || job.status !== "RUNNING") return;

    const findingStages = [
      "Retrieve approved sources",
      "Classify evidence and record provenance",
      "Detect conflicts and unknown scope",
    ];
    setStage(job, findingStages[0], "COMPLETED", 1, 1);
    setStage(job, findingStages[1], "RUNNING", 0, result.findings.length);

    const sourceByUrl = new Map<string, SourceRecord>();
    const evidenceByUrl = new Map<string, ResearchEvidenceItem>();

    result.findings.forEach((finding, index) => {
      const checksum = createHash("sha256")
        .update(`${finding.url}|${finding.publishedAt ?? ""}|${finding.title}`)
        .digest("hex")
        .slice(0, 32);
      let source = state.sources.find(
        (candidate) => candidate.url === finding.url || candidate.checksum === checksum,
      );
      if (!source) {
        const cls = sourceClassFor(finding.authority);
        source = {
          id: randomUUID(),
          providerId: "approved-research",
          title: finding.title,
          publisher: finding.sourceName,
          url: finding.url,
          jurisdiction,
          sourceClass: cls,
          sourceKind: "RESEARCH_SNIPPET",
          hasPrimaryDocument: finding.fetched && cls === "PRIMARY_OFFICIAL",
          publishedAt: finding.publishedAt,
          retrievedAt: finding.retrievedAt,
          licence: "Source page terms apply; snippets are used for research provenance only.",
          checksum,
          accessMethod: "RESEARCH",
          excerpt: finding.snippet.slice(0, 360),
          notes: `Approved-source research via ${finding.domain}. ${finding.fetched ? "Full page retrieval attempted." : "Search snippet only."}`,
        };
        state.sources.push(source);
        job.coverage.sourcesRetrieved += 1;
      } else {
        job.coverage.duplicatesSkipped += 1;
      }
      sourceByUrl.set(finding.url, source);

      const observation: RawObservation = {
        id: randomUUID(),
        sourceId: source.id,
        jobId: job.id,
        jurisdiction,
        receivedAt: finding.retrievedAt,
        attributeCount: 1,
        rowNumber: index + 1,
        rawExcerpt: finding.snippet.slice(0, 360),
      };
      state.observations.push(observation);
      job.coverage.observationsStored += 1;

      const level: EvidenceLevel = finding.evidenceLevel;
      const qualityScore =
        level === "VERIFIED" ? 95 : level === "CORROBORATED" ? 82 : level === "INDICATIVE" ? 58 : 30;
      const evidence: ResearchEvidenceItem = {
        id: randomUUID(),
        claim: `${finding.title} — ${finding.snippet.slice(0, 280)}`,
        subjectType: "general",
        jurisdiction,
        domain: "general",
        sourceId: source.id,
        sourceClass: source.sourceClass,
        level,
        qualityScore,
        classificationRationale: `${finding.authority} source retrieved through the approved-domain research provider; ${finding.fetched ? "page retrieval attempted" : "search snippet only"}.`,
        recordedAt: nowIso(),
        freshness: "UNKNOWN",
        contradictionIds: [],
        independentSourceIds: [source.id],
        notes: finding.snippet.slice(0, 500),
      };
      state.evidence.push(evidence);
      evidenceByUrl.set(finding.url, evidence);
      job.coverage.claimsStored += 1;
    });

    setStage(job, findingStages[1], "COMPLETED", result.findings.length, result.findings.length);
    setStage(job, "Detect conflicts and unknown scope", "RUNNING", 0, result.conflicts.length);

    const now = nowIso();
    for (const conflict of result.conflicts) {
      const linkedEvidence = conflict.sourceUrls
        .map((url) => evidenceByUrl.get(url))
        .filter((item): item is ResearchEvidenceItem => Boolean(item));
      const valueA = conflict.values[0] ?? "Not reported";
      const valueB = conflict.values[1] ?? valueA;
      const sourceA = linkedEvidence[0]?.sourceId ?? sourceByUrl.values().next().value?.id ?? "unknown";
      const sourceB = linkedEvidence[1]?.sourceId ?? sourceA;
      const contradiction: Contradiction = {
        id: randomUUID(),
        evidenceIds: linkedEvidence.map((item) => item.id),
        attribute: `research:${conflict.topic.slice(0, 80)}`,
        domain: "general",
        jurisdiction,
        claimA: { id: linkedEvidence[0]?.id ?? randomUUID(), value: valueA, sourceId: sourceA, level: linkedEvidence[0]?.level ?? "UNKNOWN" },
        claimB: { id: linkedEvidence[1]?.id ?? randomUUID(), value: valueB, sourceId: sourceB, level: linkedEvidence[1]?.level ?? "UNKNOWN" },
        explanation: conflict.note,
        status: "OPEN",
        createdAt: now,
        updatedAt: now,
      };
      state.contradictions.push(contradiction);
      job.coverage.contradictionsOpened += 1;
    }

    for (const jobStage of findingStages) {
      setStage(job, jobStage, "COMPLETED", 1, 1);
    }
    if (result.limitations.length > 0) {
      setStage(
        job,
        "Detect conflicts and unknown scope",
        "COMPLETED",
        result.conflicts.length,
        result.conflicts.length,
        result.limitations.join(" "),
      );
    }

    job.coverage.rowsProcessed = 1;
    job.coverage.rowsPlanned = 1;
    job.status = "COMPLETED";
    job.progress = 100;
    job.completedAt = now;
    job.checkpoint.cursor = 1;
    job.checkpoint.total = 1;
    job.checkpoint.stage = "Completed";
    job.checkpoint.lastCheckpointAt = now;
    job.resultSummary = `${result.findings.length} approved-source finding(s) recorded, ${result.conflicts.length} potential conflict(s) opened. No property value was overwritten.`;
    clearJobInput(state, job.id);
    recordAudit(state, {
      type: "INGESTION",
      entityType: "job",
      entityId: job.id,
      actor: job.requestedBy,
      system: job.system,
      summary: job.resultSummary,
      details: { query, jurisdiction, evidenceLevel: result.evidenceLevel, limitations: result.limitations },
    });
  });
}
