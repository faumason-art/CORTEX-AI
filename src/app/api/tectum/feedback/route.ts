import { NextResponse } from "next/server";
import { readJsonBody, requiredString, optionalString } from "@/lib/cortex/server/http";
import {
  listFeedback,
  recordResearchFeedback,
} from "@/lib/tectum/server/service";
import { actorName, requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const feedback = await listFeedback(identity.userId);
    return NextResponse.json({ feedback }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const feedback = await recordResearchFeedback(identity.userId, actorName(identity), {
      system: requiredString(body.system, "system", 60),
      query: requiredString(body.query, "query", 500),
      targetType: (optionalString(body.targetType, "targetType", 30) ?? "general") as
        | "claim"
        | "hypothesis"
        | "property"
        | "provider"
        | "general",
      targetId: optionalString(body.targetId, "targetId", 120),
      outcome: requiredString(body.outcome, "outcome", 40) as
        | "CONFIRMED"
        | "REFUTED"
        | "MISSING_EVIDENCE"
        | "CORRECTION_ACCEPTED",
      jurisdiction: optionalString(body.jurisdiction, "jurisdiction", 24),
      notes: requiredString(body.notes, "notes", 2000),
      correctionId: optionalString(body.correctionId, "correctionId", 120),
      evidenceId: optionalString(body.evidenceId, "evidenceId", 120),
    });
    return NextResponse.json({ feedback }, { status: 201 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
