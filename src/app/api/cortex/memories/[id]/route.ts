import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { errorResponse, unauthorized } from "@/lib/cortex/server/http";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();
    const { id } = await context.params;
    const cortex = await getCortexRuntime(identity);
    await cortex.deleteMemory(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
