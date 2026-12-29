import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import {
  badRequest,
  errorResponse,
  optionalString,
  readJsonBody,
  requiredString,
  unauthorized,
} from "@/lib/cortex/server/http";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";
import { listTectumHistory } from "@/lib/cortex/server/tectum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();
    return NextResponse.json(
      { product: "TECTUM", history: listTectumHistory(identity.userId) },
      { status: 200 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();

    const body = await readJsonBody(request);
    const query = requiredString(body.query, "query", 400);
    const jurisdiction = (optionalString(body.jurisdiction, "jurisdiction", 24) ?? "NZ").toUpperCase();
    const mode = (optionalString(body.mode, "mode", 24) ?? "research").toLowerCase();
    if (mode !== "research" && mode !== "study") {
      throw badRequest("INVALID_FIELD", "mode must be research or study.");
    }

    const cortex = await getCortexRuntime(identity);
    if (mode === "study") {
      const study = await cortex.tectumStudy(query, jurisdiction);
      return NextResponse.json(study, { status: 200 });
    }
    const result = await cortex.tectumResearch(query, jurisdiction);
    return NextResponse.json(result.view, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
