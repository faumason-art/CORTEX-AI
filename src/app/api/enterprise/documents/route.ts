import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import { buildEnterpriseSnapshot, EnterpriseError } from "@/lib/enterprise/engine";
import { ingestDocument, MAX_DOCUMENT_BYTES } from "@/lib/enterprise/documents";
import type { DivisionId } from "@/lib/enterprise/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) return NextResponse.json({ error: "Sign in to upload documents." }, { status: 401 });
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") return NextResponse.json({ error: "Select a document to upload." }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > MAX_DOCUMENT_BYTES) return NextResponse.json({ error: "Documents are limited to 6 MB." }, { status: 413 });
    const orgId = form?.get("orgId");
    const divisionRaw = form?.get("division");
    const requestedDivision = typeof divisionRaw === "string" && divisionRaw !== "auto" ? divisionRaw as DivisionId : undefined;
    const result = await ingestDocument(identity, {
      organisationId: typeof orgId === "string" && orgId ? orgId : undefined,
      requestedDivision,
      filename: typeof file.name === "string" ? file.name : "document",
      mimeType: file.type || "application/octet-stream",
      bytes,
    });
    return NextResponse.json(
      { document: result.document, snapshot: buildEnterpriseSnapshot(result.state, identity.userId, result.orgId) },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof EnterpriseError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    console.error("Enterprise document upload error", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "The document could not be processed." }, { status: 500 });
  }
}
