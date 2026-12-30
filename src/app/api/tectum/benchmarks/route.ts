import { NextResponse } from "next/server";
import { listBenchmarks, runBenchmark } from "@/lib/tectum/server/service";
import { actorName, requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const benchmarks = await listBenchmarks(identity.userId);
    return NextResponse.json({ benchmarks }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function POST() {
  try {
    const identity = await requireTectumIdentity();
    const benchmark = await runBenchmark(identity.userId, actorName(identity));
    return NextResponse.json({ benchmark }, { status: 201 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
