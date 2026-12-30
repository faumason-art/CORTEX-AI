import { NextResponse } from "next/server";
import { readJsonBody, requiredString } from "@/lib/cortex/server/http";
import { listContradictions, resolveContradiction } from "@/lib/tectum/server/service";
import { actorName, requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const contradictions = await listContradictions(identity.userId);
    return NextResponse.json({ contradictions }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const contradiction = await resolveContradiction(
      identity.userId,
      actorName(identity),
      requiredString(body.contradictionId, "contradictionId", 120),
      {
        status: body.status === "REVIEWED" ? "REVIEWED" : "RESOLVED",
        resolution: requiredString(body.resolution, "resolution", 2000),
        preferredClaimId: typeof body.preferredClaimId === "string" ? body.preferredClaimId : undefined,
      },
    );
    return NextResponse.json({ contradiction }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
