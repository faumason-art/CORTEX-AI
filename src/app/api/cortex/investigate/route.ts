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
    const input = {
      question: body.question,
      jurisdiction: body.jurisdiction,
      currency: body.currency,
      facts: body.facts,
      selectedSystems: body.selectedSystems,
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
