import { NextResponse } from "next/server";
import { readTectumState } from "@/lib/tectum/server/store";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  try {
    const identity = await requireTectumIdentity();
    const { jobId } = await context.params;
    const state = await readTectumState(identity.userId);
    const job = state.jobs.find((item) => item.id === jobId);
    if (!job) {
      return NextResponse.json(
        { error: { code: "JOB_NOT_FOUND", message: "Job not found in this workspace." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ job }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
