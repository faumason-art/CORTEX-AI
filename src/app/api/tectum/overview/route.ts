import { NextResponse } from "next/server";
import { getWorkspaceOverview } from "@/lib/tectum/server/service";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const overview = await getWorkspaceOverview(identity.userId);
    return NextResponse.json({ overview }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
