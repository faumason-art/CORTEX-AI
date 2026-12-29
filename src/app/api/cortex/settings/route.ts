import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { errorResponse, unauthorized } from "@/lib/cortex/server/http";
import { getProviderRegistryStatus } from "@/lib/cortex/server/provider-registry";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authenticated, read-only settings snapshot.
 *
 * Returns environment readiness, capability descriptors and sanitized provider
 * health. Provider secrets and credential values are never included.
 */
export async function GET() {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();
    const cortex = await getCortexRuntime(identity);
    const status = await cortex.getStatus();
    return NextResponse.json(
      { status, providers: getProviderRegistryStatus() },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
