import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { applyEnterpriseAction, EnterpriseError, getEnterpriseSnapshot } from "@/lib/enterprise/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(error: unknown): NextResponse {
  if (error instanceof EnterpriseError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  console.error("Enterprise API error", error instanceof Error ? error.message : "unknown");
  return NextResponse.json({ error: "The enterprise workspace request could not be completed." }, { status: 500 });
}

export async function GET(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) return NextResponse.json({ error: "Sign in to access the enterprise workspace." }, { status: 401 });
    const org = new URL(request.url).searchParams.get("orgId") ?? undefined;
    const snapshot = await getEnterpriseSnapshot(identity.userId, org);
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) return NextResponse.json({ error: "Sign in to access the enterprise workspace." }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "A JSON request body is required." }, { status: 400 });
    const result = await applyEnterpriseAction(identity.userId, body);
    return NextResponse.json(result.snapshot, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
