import { NextResponse } from "next/server";
import { getPropertyView } from "@/lib/tectum/server/service";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ propertyId: string }> },
) {
  try {
    const identity = await requireTectumIdentity();
    const { propertyId } = await context.params;
    const view = await getPropertyView(identity.userId, propertyId);
    if (!view) {
      return NextResponse.json(
        { error: { code: "PROPERTY_NOT_FOUND", message: "Property not found in this workspace." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ view }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
