import { NextResponse } from "next/server";
import { readJsonBody, requiredString, optionalString } from "@/lib/cortex/server/http";
import {
  createHypothesis,
  listHypotheses,
  reviseHypothesis,
  updatePrediction,
} from "@/lib/tectum/server/service";
import { actorName, requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const hypotheses = await listHypotheses(identity.userId);
    return NextResponse.json({ hypotheses }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const result = await createHypothesis(identity.userId, actorName(identity), {
      title: requiredString(body.title, "title", 180),
      proposition: requiredString(body.proposition, "proposition", 4000),
      system: requiredString(body.system, "system", 60),
      kind: body.kind as "HYPOTHESIS" | "THEORY" | "ESTIMATE" | "PREDICTION" | undefined,
      jurisdiction: optionalString(body.jurisdiction, "jurisdiction", 24),
      propertyId: optionalString(body.propertyId, "propertyId", 120),
      assumptions: body.assumptions,
      supportingEvidenceIds: body.supportingEvidenceIds,
      contradictingEvidenceIds: body.contradictingEvidenceIds,
      predictions: body.predictions,
      nextTests: body.nextTests,
      rationale: optionalString(body.rationale, "rationale", 2000),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const hypothesisId = requiredString(body.hypothesisId, "hypothesisId", 120);
    if (body.predictionId) {
      const result = await updatePrediction(
        identity.userId,
        actorName(identity),
        hypothesisId,
        requiredString(body.predictionId, "predictionId", 120),
        {
          status: requiredString(body.status, "status", 24) as "UNTESTED" | "CONFIRMED" | "REFUTED" | "INCONCLUSIVE",
          note: optionalString(body.note, "note", 1000),
          evidenceIds: body.evidenceIds,
        },
      );
      return NextResponse.json(result, { status: 200 });
    }
    const result = await reviseHypothesis(identity.userId, actorName(identity), hypothesisId, {
      changeReason: requiredString(body.changeReason, "changeReason", 2000),
      status: body.status as "OPEN" | "ACCEPTED_FOR_TEST" | "SUPERSEDED" | "REJECTED" | undefined,
      proposition: optionalString(body.proposition, "proposition", 4000),
      assumptions: body.assumptions,
      supportingEvidenceIds: body.supportingEvidenceIds,
      contradictingEvidenceIds: body.contradictingEvidenceIds,
      predictions: body.predictions,
      nextTests: body.nextTests,
      rationale: optionalString(body.rationale, "rationale", 2000),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
