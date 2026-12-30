import { NextResponse } from "next/server";
import { readJsonBody, optionalString, requiredString } from "@/lib/cortex/server/http";
import { queryKnowledge } from "@/lib/tectum/server/service";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const query = requiredString(body.query, "query", 500);
    const system = optionalString(body.system, "system", 60);
    const jurisdiction = optionalString(body.jurisdiction, "jurisdiction", 24);
    const result = await queryKnowledge(identity.userId, { query, system, jurisdiction });
    return NextResponse.json({ result }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
