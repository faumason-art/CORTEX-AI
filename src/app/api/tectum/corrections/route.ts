import { NextResponse } from "next/server";
import { readJsonBody, requiredString, optionalString } from "@/lib/cortex/server/http";
import {
  applyClaimCorrection,
  applyEvidenceCorrection,
  listCorrections,
} from "@/lib/tectum/server/service";
import { actorName, requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const corrections = await listCorrections(identity.userId);
    return NextResponse.json({ corrections }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const target = optionalString(body.target, "target", 20) ?? "claim";
    const system = optionalString(body.system, "system", 60);
    const reason = requiredString(body.reason, "reason", 2000);

    if (target === "evidence") {
      const result = await applyEvidenceCorrection(identity.userId, actorName(identity), {
        evidenceId: requiredString(body.evidenceId, "evidenceId", 120),
        correctedClaim: requiredString(body.correctedClaim, "correctedClaim", 4000),
        reason,
        system,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (target !== "claim") {
      return NextResponse.json(
        { error: { code: "INVALID_TARGET", message: "Correction target must be claim or evidence." } },
        { status: 400 },
      );
    }

    const result = await applyClaimCorrection(identity.userId, actorName(identity), {
      claimId: requiredString(body.claimId, "claimId", 120),
      correctedValue: body.correctedValue,
      reason,
      system,
      unit: optionalString(body.unit, "unit", 60),
      currency: optionalString(body.currency, "currency", 12),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
