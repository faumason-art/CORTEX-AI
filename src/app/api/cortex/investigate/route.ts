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
import type { ResearchSnippet } from "@/lib/cortex/systems/types";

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
    let researchFailureReason: string | undefined;
    let researchLimitations: string[] = [];
    if (isResearchConfigured() && question.length >= 8 && question.length <= 400) {
      try {
        const runtime = await getCortexRuntime(identity);
        const result = await runtime.research(question, jurisdiction);
        research = result.findings.map((finding) => ({
          title: finding.title,
          url: finding.url,
          sourceName: finding.sourceName,
          authority: finding.authority,
          publishedDate: finding.publishedAt,
          snippet: finding.snippet,
          evidenceLevel: finding.evidenceLevel,
          domain: finding.domain,
          fromFixture: false,
        }));
        researchLimitations = result.limitations;
      } catch (error) {
        researchFailureReason =
          error instanceof Error && error.message
            ? `Live approved-source research could not be completed: ${error.message}`
            : "Live approved-source research could not be completed. Deterministic analysis ran without external research.";
      }
    }

    const input = {
      question: body.question,
      jurisdiction: body.jurisdiction,
      currency: body.currency,
      facts: body.facts,
      selectedSystems: body.selectedSystems,
      documents: body.documents,
      research,
      researchFailureReason,
      researchLimitations,
      userId: identity.userId,
    } as unknown as InvestigationRequestInput;

    let report;
    try {
      report = orchestrateInvestigation(input);
    } catch (error) {
      if (error instanceof Error) {
        throw badRequest("INVALID_INVESTIGATION_INPUT", error.message);
      }
      throw error;
    }

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
