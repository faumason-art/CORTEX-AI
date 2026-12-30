import { NextResponse } from "next/server";
import { readJsonBody, optionalString, requiredString } from "@/lib/cortex/server/http";
import {
  createCsvIngestionJob,
  createProviderSyncJob,
  createResearchJob,
} from "@/lib/tectum/server/ingestion";
import { readTectumState } from "@/lib/tectum/server/store";
import { isTectumSystem } from "@/lib/tectum/server/service";
import { requireTectumIdentity, tectumErrorResponse } from "@/lib/tectum/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireTectumIdentity();
    const state = await readTectumState(identity.userId);
    const jobs = [...state.jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ jobs }, { status: 200 });
  } catch (error) {
    return tectumErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireTectumIdentity();
    const body = await readJsonBody(request);
    const type = optionalString(body.type, "type", 40) ?? "csv";

    if (type === "csv") {
      const job = await createCsvIngestionJob(identity.userId, {
        csvText: requiredString(body.csvText, "csvText", 60_000),
        filename: optionalString(body.filename, "filename", 180),
        providerId: optionalString(body.providerId, "providerId", 120),
        jurisdiction: optionalString(body.jurisdiction, "jurisdiction", 10) as "NZ" | "AU" | undefined,
      });
      return NextResponse.json({ job }, { status: 201 });
    }

    if (type === "research") {
      const system = requiredString(body.system, "system", 40);
      if (!isTectumSystem(system)) {
        return NextResponse.json(
          { error: { code: "INVALID_SYSTEM", message: "A valid TECTUM system is required for research." } },
          { status: 400 },
        );
      }
      const job = await createResearchJob(identity.userId, {
        query: requiredString(body.query, "query", 500),
        system,
        jurisdiction: optionalString(body.jurisdiction, "jurisdiction", 10) as "NZ" | "AU" | undefined,
        title: optionalString(body.title, "title", 180),
      });
      return NextResponse.json({ job }, { status: 201 });
    }

    if (type === "provider") {
      const job = await createProviderSyncJob(
        identity.userId,
        requiredString(body.providerId, "providerId", 120),
      );
      return NextResponse.json({ job }, { status: 201 });
    }

    return NextResponse.json(
      { error: { code: "INVALID_JOB_TYPE", message: "Job type must be csv, research or provider." } },
      { status: 400 },
    );
  } catch (error) {
    return tectumErrorResponse(error);
  }
}
