import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { EnterpriseError } from "@/lib/enterprise/engine";
import { documentForOrganisation } from "@/lib/enterprise/documents";
import { readEnterpriseState, readOriginalDocument } from "@/lib/enterprise/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) return NextResponse.json({ error: "Sign in to access documents." }, { status: 401 });
    const { id } = await context.params;
    const orgId = new URL(request.url).searchParams.get("orgId") ?? undefined;
    const state = await readEnterpriseState(identity.userId);
    const doc = documentForOrganisation(state, identity, id, orgId);
    const bytes = await readOriginalDocument(identity.userId, doc.id);
    const safeName = doc.filename.replace(/["\r\n]/g, "_");
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof EnterpriseError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "The original document could not be retrieved." }, { status: 404 });
  }
}
