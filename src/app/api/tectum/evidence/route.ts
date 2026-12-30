import { NextResponse } from "next/server";
import { listResearchEvidence } from "@/lib/tectum/server/service";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const evidence = await listResearchEvidence(identity.userId);
    return NextResponse.json({ evidence }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
