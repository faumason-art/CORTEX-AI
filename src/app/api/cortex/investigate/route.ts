import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import {
  badRequest,
  errorResponse,
  readJsonBody,
  unauthorized,
} from "@/lib/cortex/server/http";
import {
  orchestrateInvestigation,
  type InvestigationRequestInput,
} from "@/lib/cortex/server/investigations";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";
import { isResearchConfigured } from "@/lib/cortex/server/research";
import { tectumToResearchSnippets } from "@/lib/cortex/server/tectum";
import { generateLiveSpecialistNarratives } from "@/lib/cortex/server/live-intelligence";
import type { TectumResearchView } from "@/lib/cortex/systems/tectum";
import type { PropertyFacts, ResearchSnippet } from "@/lib/cortex/systems/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Runs the seven deterministic specialist systems for an authenticated CORTEX
 * workspace identity. Caller-supplied research is deliberately ignored: web
 * research may only enter through the server-side approved-source pipeline.
 */
export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();

    const body = await readJsonBody(request);
    const question = typeof body.question === "string" ? body.question.trim() : "";
    const jurisdiction =
      typeof body.jurisdiction === "string" && body.jurisdiction.trim()
        ? body.jurisdiction.trim()
        : "NZ";

    let research: ResearchSnippet[] = [];
    let tectum: TectumResearchView | undefined;
    let researchFailureReason: string | undefined;
    let researchLimitations: string[] = [];
    if (isResearchConfigured() && question.length >= 8 && question.length <= 400) {
      try {
        const cortex = await getCortexRuntime(identity);
        const researchRun = await cortex.tectumResearch(question, jurisdiction);
        tectum = researchRun.view;
        research = tectumToResearchSnippets(tectum);
        researchLimitations = tectum.limitations;
      } catch (error) {
        researchFailureReason =
          error instanceof Error && error.message
            ? `TECTUM live research could not be completed: ${error.message}`
            : "TECTUM live research could not be completed. Deterministic analysis ran without external research.";
      }
    }

    const baseInput = {
      question: body.question,
      jurisdiction: body.jurisdiction,
      currency: body.currency,
      facts: body.facts,
      selectedSystems: body.selectedSystems,
      documents: body.documents,
      research,
      tectum,
      researchFailureReason,
      researchLimitations,
      userId: identity.userId,
    } as unknown as InvestigationRequestInput;

    let report;
    try {
      report = orchestrateInvestigation(baseInput);
    } catch (error) {
      if (error instanceof Error) {
        throw badRequest("INVALID_INVESTIGATION_INPUT", error.message);
      }
      throw error;
    }

    const live = await generateLiveSpecialistNarratives({
      question: report.question,
      jurisdiction: report.jurisdiction,
      currency: report.currency,
      facts: (body.facts ?? {}) as PropertyFacts,
      findings: report.findings,
      tectum,
    });
    const input = {
      ...baseInput,
      liveNarratives: live.narratives,
      liveModel: {
        connected: !live.error,
        model: live.model,
        structuredNarratives: Object.keys(live.narratives).length,
        ...(live.error ? { error: live.error } : {}),
      },
    };
    report = orchestrateInvestigation(input);

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
