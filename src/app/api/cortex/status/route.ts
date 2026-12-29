import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { errorResponse, unauthorized } from "@/lib/cortex/server/http";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();
    const cortex = await getCortexRuntime(identity);
    const status = await cortex.getStatus();
    return NextResponse.json(status, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
