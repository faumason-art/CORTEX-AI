import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import {
  errorResponse,
  optionalString,
  readJsonBody,
  requiredString,
  unauthorized,
} from "@/lib/cortex/server/http";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();

    const body = await readJsonBody(request);
    const query = requiredString(body.query, "query", 400);
    const jurisdiction = (optionalString(body.jurisdiction, "jurisdiction", 24) ?? "NZ").toUpperCase();

    const cortex = await getCortexRuntime(identity);
    const result = await cortex.research(query, jurisdiction);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
